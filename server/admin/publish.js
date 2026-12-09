/* ============================================================
   Публикация из админки = один коммит в ветку main.
   ------------------------------------------------------------
   1. Файлы загружаются заранее, кусками до 3,5 МБ: каждый кусок
      становится git-объектом (blob) в репозитории, но ни в какой
      коммит пока не входит.
   2. «Опубликовать»: сервер проверяет данные, собирает большие
      файлы из кусков, строит новое дерево и коммит поверх свежего
      main и сдвигает ветку. Если кто-то успел запушить раньше —
      повторяет поверх нового состояния.
   3. Vercel видит коммит и пересобирает сайт (~1 минута).
   ============================================================ */
import { validateContent, serializeContent } from '../../src/data/validate.js';
import { HttpError } from './http.js';
import { CONTENT_PATH, CHUNK_BYTES, classifyPath, isManagedPath } from './media.js';

const SHA_RE = /^[0-9a-f]{40}$/;
const MAX_FILES = 120;
const MAX_CHUNKS = 24;          /* 24 × 3,5 МБ = 84 МБ — с запасом над лимитом видео */

/* ---------------- Состояние для админки ---------------- */

/** Последний коммит, данные сайта и все файлы, которыми управляет админка */
export async function loadState(gh) {
  const head = await gh.getHead();
  const commit = await gh.getCommit(head);
  const tree = await gh.getTree(commit.tree.sha);
  if (tree.truncated) throw new HttpError(500, 'tree_truncated', 'Репозиторий слишком большой для админки');
  const files = {};
  let contentSha = null;
  for (const e of tree.tree) {
    if (e.type !== 'blob') continue;
    if (e.path === CONTENT_PATH) contentSha = e.sha;
    else if (classifyPath(e.path)) files[e.path] = { sha: e.sha, size: e.size };
  }
  let content = null;
  if (contentSha) {
    try { content = JSON.parse((await gh.getBlob(contentSha)).toString('utf8')); }
    catch { throw new HttpError(500, 'bad_content_file', `${CONTENT_PATH} в репозитории повреждён — исправьте его вручную`); }
  }
  return {
    head,
    contentSha,
    content,
    files,
    updatedAt: (commit.committer && commit.committer.date) || null,
    message: (commit.message || '').split('\n')[0]
  };
}

/* ---------------- Загрузка куска файла ---------------- */

export async function uploadChunk(gh, buffer) {
  if (!buffer.length) throw new HttpError(400, 'empty', 'Пустой кусок файла');
  if (buffer.length > CHUNK_BYTES) throw new HttpError(413, 'too_large', 'Кусок файла больше 3,5 МБ');
  const sha = await gh.createBlob(buffer);
  return { sha, size: buffer.length };
}

/* ---------------- Публикация ---------------- */

/** Проверяет список файлов из запроса: что положить, что удалить */
function normalizeFiles(list) {
  if (list == null) return [];
  if (!Array.isArray(list)) throw new HttpError(400, 'bad_files', 'Ожидался список файлов');
  if (list.length > MAX_FILES) throw new HttpError(400, 'bad_files', `Слишком много файлов за раз (больше ${MAX_FILES})`);
  const seen = new Set();
  return list.map((f, i) => {
    if (!f || typeof f !== 'object') throw new HttpError(400, 'bad_files', `Файл №${i + 1}: неверное описание`);
    const info = classifyPath(f.path);
    if (!info) throw new HttpError(400, 'bad_path', `Админке нельзя менять файл ${String(f.path).slice(0, 120)}`);
    if (seen.has(f.path)) throw new HttpError(400, 'bad_files', `Файл ${f.path} указан дважды`);
    seen.add(f.path);
    if (f.delete === true) return { path: f.path, delete: true, info };
    if (info.deleteOnly) throw new HttpError(400, 'bad_path', `Файл ${f.path} можно только удалить`);
    const chunks = Array.isArray(f.chunks) ? f.chunks : (f.sha ? [f.sha] : []);
    if (!chunks.length || chunks.length > MAX_CHUNKS || !chunks.every((s) => SHA_RE.test(s))) {
      throw new HttpError(400, 'bad_files', `Файл ${f.path}: нет загруженных частей`);
    }
    return { path: f.path, chunks, info };
  });
}

/** Склеивает файл из кусков в один git-объект; проверяет размер */
async function assemble(gh, f) {
  if (f.chunks.length === 1) return f.chunks[0];
  const parts = [];
  let total = 0;
  /* По 4 куска параллельно: быстрее, но без лишней нагрузки на API */
  for (let i = 0; i < f.chunks.length; i += 4) {
    const batch = await Promise.all(f.chunks.slice(i, i + 4).map((sha) => gh.getBlob(sha)));
    for (const b of batch) {
      total += b.length;
      if (total > f.info.limit) throw new HttpError(413, 'file_too_large', `Файл ${f.path} больше допустимых ${Math.round(f.info.limit / 1048576)} МБ`);
      parts.push(b);
    }
  }
  return gh.createBlob(Buffer.concat(parts));
}

/** Строка коммита: «Админка: …», одна строка, без управляющих символов */
function commitMessage(msg) {
  const s = String(msg || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!s) return 'Админка: обновление сайта';
  return /^Админка:/.test(s) ? s : `Админка: ${s}`;
}

/** Сдвигает ветку; если её успели обновить — пробует ещё раз поверх нового состояния */
async function commitWithRetry(gh, build, { dryRun = false, attempts = 3 } = {}) {
  for (let attempt = 1; ; attempt++) {
    const head = await gh.getHead();
    const commit = await gh.getCommit(head);
    const tree = await gh.getTree(commit.tree.sha);
    if (tree.truncated) throw new HttpError(500, 'tree_truncated', 'Репозиторий слишком большой для админки');
    const byPath = new Map(tree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e]));
    const plan = await build({ head, byPath });
    if (!plan.entries.length) return { unchanged: true, head };
    const newTree = await gh.createTree(commit.tree.sha, plan.entries);
    const newCommit = await gh.createCommit(plan.message, newTree.sha, [head]);
    if (dryRun) return { commit: newCommit.sha, tree: newTree.sha, parent: head, dryRun: true, changed: plan.entries.length };
    try {
      await gh.updateHead(newCommit.sha);
      return { commit: newCommit.sha, parent: head, changed: plan.entries.length };
    } catch (e) {
      /* 422 «not a fast forward» — ветка ушла вперёд между чтением и записью:
         строим коммит заново. Защита ветки (protected/rules) — не повторяем. */
      if (e.status === 422 && !/protected|rule/i.test(e.message || '') && attempt < attempts) continue;
      throw e;
    }
  }
}

/**
 * Публикует черновик из админки.
 * @param input { content, files: [{path, chunks}|{path, delete: true}], baseContentSha, force, message }
 */
export async function publish(gh, input, opts = {}) {
  const checked = validateContent(input.content);
  if (!checked.ok) throw new HttpError(400, 'invalid_content', 'Данные не прошли проверку', { errors: checked.errors });
  const value = checked.value;
  value.updatedAt = (opts.now ? new Date(opts.now) : new Date()).toISOString();

  const files = normalizeFiles(input.files);
  for (const f of files) if (f.chunks) f.sha = await assemble(gh, f);
  const contentSha = await gh.createBlob(Buffer.from(serializeContent(value), 'utf8'));
  const message = commitMessage(input.message);

  const result = await commitWithRetry(gh, async ({ byPath }) => {
    const current = byPath.get(CONTENT_PATH);
    const currentSha = current ? current.sha : null;
    /* Данные изменились с тех пор, как админка их загрузила (другое окно
       или другой человек) — не затираем молча, спрашиваем */
    if (!input.force && input.baseContentSha !== undefined && input.baseContentSha !== currentSha) {
      throw new HttpError(409, 'conflict', 'Данные сайта изменились после того, как вы открыли админку', { currentContentSha: currentSha });
    }
    const entries = [];
    if (currentSha !== contentSha) entries.push({ path: CONTENT_PATH, mode: '100644', type: 'blob', sha: contentSha });
    for (const f of files) {
      const existing = byPath.get(f.path);
      if (f.delete) {
        if (existing) entries.push({ path: f.path, mode: existing.mode, type: 'blob', sha: null });
      } else if (!existing || existing.sha !== f.sha) {
        entries.push({ path: f.path, mode: '100644', type: 'blob', sha: f.sha });
      }
    }
    return { entries, message };
  }, opts);
  return { ...result, contentSha, content: value };
}

/* ---------------- История и возврат версии ---------------- */

/** Последние публикации (коммиты, менявшие content/site.json) */
export async function history(gh, perPage = 25) {
  const list = await gh.listCommits(CONTENT_PATH, perPage);
  return list.map((c) => ({
    sha: c.sha,
    message: String((c.commit && c.commit.message) || '').split('\n')[0],
    date: (c.commit && ((c.commit.committer && c.commit.committer.date) || (c.commit.author && c.commit.author.date))) || null,
    author: (c.commit && c.commit.author && c.commit.author.name) || ''
  }));
}

/**
 * Возвращает данные и файлы сайта к состоянию после коммита sha.
 * Код сайта не трогается — только то, чем управляет админка.
 */
export async function restore(gh, sha, opts = {}) {
  if (!SHA_RE.test(String(sha || ''))) throw new HttpError(400, 'bad_sha', 'Неверный идентификатор версии');
  const head = await gh.getHead();
  const cmp = await gh.compare(sha, head);
  if (!['ahead', 'identical'].includes(cmp.status)) throw new HttpError(400, 'not_in_history', 'Эта версия не из истории сайта');

  const target = await gh.getCommit(sha);
  const targetTree = await gh.getTree(target.tree.sha);
  const targetFiles = new Map(targetTree.tree.filter((e) => e.type === 'blob' && isManagedPath(e.path)).map((e) => [e.path, e]));
  const content = targetFiles.get(CONTENT_PATH);
  if (!content) throw new HttpError(400, 'no_content', 'В этой версии ещё не было данных админки');
  const checked = validateContent(JSON.parse((await gh.getBlob(content.sha)).toString('utf8')));
  if (!checked.ok) throw new HttpError(400, 'invalid_content', 'Данные этой версии не проходят проверку — вернуть её нельзя', { errors: checked.errors });

  const when = target.committer && target.committer.date ? new Date(target.committer.date) : null;
  const label = when ? when.toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : sha.slice(0, 7);
  return commitWithRetry(gh, async ({ byPath }) => {
    const entries = [];
    for (const [path, e] of targetFiles) {
      const cur = byPath.get(path);
      if (!cur || cur.sha !== e.sha) entries.push({ path, mode: e.mode, type: 'blob', sha: e.sha });
    }
    for (const [path, e] of byPath) {
      if (isManagedPath(path) && !targetFiles.has(path)) entries.push({ path, mode: e.mode, type: 'blob', sha: null });
    }
    return { entries, message: `Админка: возврат к версии от ${label}` };
  }, opts);
}

/* ---------------- Статус публикации ---------------- */

/** Что Vercel сообщил о сборке коммита: pending | success | failure | unknown */
export async function deployStatus(gh, sha) {
  if (!SHA_RE.test(String(sha || ''))) throw new HttpError(400, 'bad_sha', 'Неверный идентификатор версии');
  try {
    const s = await gh.getStatus(sha);
    const list = Array.isArray(s.statuses) ? s.statuses : [];
    const vercel = list.find((x) => /vercel/i.test(x.context || '')) || null;
    if (!list.length) return { state: 'unknown' };
    const raw = (vercel || s).state;
    const state = raw === 'success' ? 'success' : (raw === 'failure' || raw === 'error') ? 'failure' : 'pending';
    return { state, url: vercel ? vercel.target_url || null : null, description: vercel ? vercel.description || '' : '' };
  } catch (e) {
    /* Нет права «Commit statuses: Read» — не страшно, админка узнает о публикации по version.json */
    if (e.status === 403 || e.status === 404) return { state: 'unknown' };
    throw e;
  }
}
