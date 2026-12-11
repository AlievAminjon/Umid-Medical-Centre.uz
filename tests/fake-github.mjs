/* ============================================================
   Фейковый GitHub для тестов админки.
   ------------------------------------------------------------
   Хранит git-объекты в памяти и отвечает на те же запросы REST
   API, что использует server/admin/github.js: refs, commits,
   trees, blobs, список коммитов, статусы, compare.
   Работает как подмена fetch (unit-тесты) и как HTTP-сервер
   (проверка интерфейса в браузере: GITHUB_API_URL=http://…).
   ============================================================ */
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const sha1 = (...parts) => { const h = createHash('sha1'); parts.forEach((p) => h.update(p)); return h.digest('hex'); };
export const gitBlobSha = (buf) => sha1(`blob ${buf.length}\0`, buf);

export function createFakeGitHub({ repo = 'owner/site', branch = 'main', token = 'test-token', files = {} } = {}) {
  const blobs = new Map();      /* sha → Buffer */
  const trees = new Map();      /* sha → Map(path → {mode, sha}) */
  const commits = new Map();    /* sha → { tree, parents, message, date } */
  const refs = new Map();       /* ветка → sha */
  const statuses = new Map();   /* коммит → [{context, state, target_url, description}] */
  const failures = [];          /* { method, re, status, message, times } */
  let raceHook = null;
  let clock = Date.parse('2026-01-01T00:00:00Z');
  const calls = [];

  const putBlob = (buf) => { const sha = gitBlobSha(buf); blobs.set(sha, Buffer.from(buf)); return sha; };
  const putTree = (map) => {
    const sorted = [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
    const sha = sha1('tree\0', JSON.stringify(sorted));
    trees.set(sha, new Map(sorted));
    return sha;
  };
  const putCommit = (tree, parents, message) => {
    clock += 60000;
    const date = new Date(clock).toISOString();
    const sha = sha1('commit\0', tree, parents.join(','), message, date);
    commits.set(sha, { tree, parents, message, date });
    return sha;
  };

  /* Начальное состояние: файлы → дерево → первый коммит */
  const initial = new Map();
  for (const [path, content] of Object.entries(files)) {
    initial.set(path, { mode: '100644', sha: putBlob(Buffer.isBuffer(content) ? content : Buffer.from(content)) });
  }
  refs.set(branch, putCommit(putTree(initial), [], 'Начальная версия'));

  const isAncestor = (anc, desc) => {
    const stack = [desc];
    const seen = new Set();
    while (stack.length) {
      const c = stack.pop();
      if (c === anc) return true;
      if (seen.has(c)) continue;
      seen.add(c);
      const obj = commits.get(c);
      if (obj) stack.push(...obj.parents);
    }
    return false;
  };

  function treeJson(sha) {
    const t = trees.get(sha);
    return { sha, truncated: false, tree: [...t.entries()].map(([path, e]) => ({ path, mode: e.mode, type: 'blob', sha: e.sha, size: blobs.get(e.sha).length })) };
  }

  /** Обработка запроса API: { status, json } или { status, raw } */
  function handle(method, url, body, headers = {}) {
    const u = new URL(url, 'http://fake');
    const p = u.pathname;
    calls.push(`${method} ${p}${u.search}`);
    const auth = headers.authorization || headers.Authorization || '';
    if (auth !== `Bearer ${token}`) return { status: 401, json: { message: 'Bad credentials' } };
    for (const f of failures) {
      if (f.times > 0 && f.method === method && f.re.test(p)) { f.times--; return { status: f.status, json: { message: f.message || 'fail' } }; }
    }
    const base = `/repos/${repo}`;
    if (!p.startsWith(base + '/')) return { status: 404, json: { message: 'Not Found' } };
    const rest = p.slice(base.length);
    let m;

    if (method === 'GET' && (m = rest.match(/^\/git\/ref\/heads\/(.+)$/))) {
      const sha = refs.get(decodeURIComponent(m[1]));
      return sha ? { status: 200, json: { ref: `refs/heads/${m[1]}`, object: { sha, type: 'commit' } } } : { status: 404, json: { message: 'Not Found' } };
    }
    if (method === 'PATCH' && (m = rest.match(/^\/git\/refs\/heads\/(.+)$/))) {
      const name = decodeURIComponent(m[1]);
      if (raceHook) { const h = raceHook; raceHook = null; h(); }
      const cur = refs.get(name);
      if (!commits.has(body.sha)) return { status: 422, json: { message: 'Object does not exist' } };
      if (!body.force && cur && !isAncestor(cur, body.sha)) return { status: 422, json: { message: 'Update is not a fast forward' } };
      refs.set(name, body.sha);
      return { status: 200, json: { object: { sha: body.sha } } };
    }
    if (method === 'GET' && (m = rest.match(/^\/git\/commits\/([0-9a-f]{40})$/))) {
      const c = commits.get(m[1]);
      if (!c) return { status: 404, json: { message: 'Not Found' } };
      return { status: 200, json: { sha: m[1], tree: { sha: c.tree }, parents: c.parents.map((sha) => ({ sha })), message: c.message, committer: { date: c.date }, author: { name: 'Admin', date: c.date } } };
    }
    if (method === 'POST' && rest === '/git/commits') {
      if (!trees.has(body.tree) || !body.parents.every((x) => commits.has(x))) return { status: 422, json: { message: 'Invalid tree or parents' } };
      return { status: 201, json: { sha: putCommit(body.tree, body.parents, body.message) } };
    }
    if (method === 'GET' && (m = rest.match(/^\/git\/trees\/([0-9a-f]{40})$/))) {
      return trees.has(m[1]) ? { status: 200, json: treeJson(m[1]) } : { status: 404, json: { message: 'Not Found' } };
    }
    if (method === 'POST' && rest === '/git/trees') {
      const baseTree = trees.get(body.base_tree);
      if (!baseTree) return { status: 422, json: { message: 'base_tree not found' } };
      const map = new Map(baseTree);
      for (const e of body.tree) {
        if (e.sha === null) {
          if (!map.has(e.path)) return { status: 422, json: { message: `path ${e.path} not found` } };
          map.delete(e.path);
        } else {
          if (!blobs.has(e.sha)) return { status: 422, json: { message: `blob ${e.sha} not found` } };
          map.set(e.path, { mode: e.mode, sha: e.sha });
        }
      }
      return { status: 201, json: { sha: putTree(map) } };
    }
    if (method === 'GET' && (m = rest.match(/^\/git\/blobs\/([0-9a-f]{40})$/))) {
      const b = blobs.get(m[1]);
      if (!b) return { status: 404, json: { message: 'Not Found' } };
      if (/raw/.test(headers.accept || headers.Accept || '')) return { status: 200, raw: b };
      return { status: 200, json: { sha: m[1], size: b.length, encoding: 'base64', content: b.toString('base64') } };
    }
    if (method === 'POST' && rest === '/git/blobs') {
      if (body.encoding !== 'base64') return { status: 422, json: { message: 'encoding' } };
      return { status: 201, json: { sha: putBlob(Buffer.from(body.content, 'base64')) } };
    }
    if (method === 'GET' && rest === '/commits') {
      const path = u.searchParams.get('path');
      const per = Number(u.searchParams.get('per_page') || 30);
      let c = refs.get(u.searchParams.get('sha') || branch);
      const out = [];
      while (c && out.length < per) {
        const obj = commits.get(c);
        const parent = obj.parents[0];
        const now = trees.get(obj.tree).get(path);
        const before = parent ? trees.get(commits.get(parent).tree).get(path) : null;
        if ((now && now.sha) !== (before && before.sha)) {
          out.push({ sha: c, commit: { message: obj.message, committer: { date: obj.date }, author: { name: 'Admin', date: obj.date } } });
        }
        c = parent;
      }
      return { status: 200, json: out };
    }
    if (method === 'GET' && (m = rest.match(/^\/commits\/([0-9a-f]{40})\/status$/))) {
      const list = statuses.get(m[1]) || [];
      const state = list.some((s) => s.state === 'failure' || s.state === 'error') ? 'failure' : list.length && list.every((s) => s.state === 'success') ? 'success' : 'pending';
      return { status: 200, json: { state, statuses: list, total_count: list.length } };
    }
    if (method === 'GET' && (m = rest.match(/^\/compare\/([0-9a-f]{40})\.\.\.([0-9a-f]{40})$/))) {
      const [, a, b] = m;
      if (!commits.has(a) || !commits.has(b)) return { status: 404, json: { message: 'Not Found' } };
      const status = a === b ? 'identical' : isAncestor(a, b) ? 'ahead' : isAncestor(b, a) ? 'behind' : 'diverged';
      return { status: 200, json: { status } };
    }
    return { status: 404, json: { message: `Fake: нет обработчика для ${method} ${p}` } };
  }

  /** Подмена fetch: запросы к apiBase уходят в фейк, остальные — дальше */
  function fetchFor(apiBase, next = globalThis.fetch) {
    return async (url, init = {}) => {
      const s = String(url);
      if (!s.startsWith(apiBase)) return next(url, init);
      const r = handle(init.method || 'GET', s.slice(apiBase.length), init.body ? JSON.parse(init.body) : null, init.headers || {});
      const bodyOut = r.raw ? r.raw : JSON.stringify(r.json);
      return new Response(bodyOut, { status: r.status, headers: { 'Content-Type': r.raw ? 'application/octet-stream' : 'application/json' } });
    };
  }

  /** HTTP-сервер с тем же API — для проверки интерфейса в браузере */
  function listen(port = 0) {
    const server = createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        let body = null;
        try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null; } catch { /* не JSON */ }
        const r = handle(req.method, req.url, body, req.headers);
        res.statusCode = r.status;
        res.setHeader('Content-Type', r.raw ? 'application/octet-stream' : 'application/json');
        res.end(r.raw ? r.raw : JSON.stringify(r.json));
      });
    });
    return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
  }

  return {
    repo, branch, token, calls, handle, fetchFor, listen,
    head: () => refs.get(branch),
    /** Файлы ветки (или коммита): { path: Buffer } */
    files(commitSha = refs.get(branch)) {
      const t = trees.get(commits.get(commitSha).tree);
      return Object.fromEntries([...t.entries()].map(([path, e]) => [path, blobs.get(e.sha)]));
    },
    commit: (sha) => commits.get(sha),
    hasBlob: (sha) => blobs.has(sha),
    /** Чужой коммит в ветку (будто кто-то запушил код) */
    pushOther(path, content, message = 'Чужой коммит') {
      const head = refs.get(branch);
      const map = new Map(trees.get(commits.get(head).tree));
      map.set(path, { mode: '100644', sha: putBlob(Buffer.from(content)) });
      const sha = putCommit(putTree(map), [head], message);
      refs.set(branch, sha);
      return sha;
    },
    /** Выполнить hook прямо перед следующим сдвигом ветки — имитация гонки */
    onNextRefUpdate(fn) { raceHook = fn; },
    failNext(method, re, status, message, times = 1) { failures.push({ method, re, status, message, times }); },
    setStatus(sha, list) { statuses.set(sha, list); }
  };
}

/** Начальные файлы из рабочей копии: content/site.json и медиа, которыми управляет админка.
    Для ручной проверки интерфейса на текущих данных; npm run qa:admin сюда не смотрит —
    у него своя фикстура (tests/fixtures/repo.mjs), не зависящая от правок в админке. */
export function filesFromDisk(root, dirs = ['content', 'src/assets/photos', 'src/assets/videos', 'src/assets/docs']) {
  const out = {};
  const walk = (rel) => {
    const abs = join(root, rel);
    if (!existsSync(abs)) return;
    for (const name of readdirSync(abs)) {
      const r = `${rel}/${name}`;
      if (statSync(join(root, r)).isDirectory()) { if (name !== '_sample') walk(r); continue; }
      out[r] = readFileSync(join(root, r));
    }
  };
  dirs.forEach(walk);
  /* Файлы кода — чтобы проверять, что админка их не трогает */
  out['src/app.js'] = readFileSync(join(root, 'src/app.js'));
  out['package.json'] = readFileSync(join(root, 'package.json'));
  return out;
}
