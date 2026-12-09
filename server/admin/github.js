/* ============================================================
   Клиент GitHub REST API для админки.
   ------------------------------------------------------------
   Админка хранит данные сайта в этом же репозитории: content/
   site.json и файлы в src/assets/. Публикация — обычный коммит
   в ветку main (через Git Data API), после него Vercel сам
   пересобирает сайт.

   Переменные окружения на Vercel:
     GITHUB_TOKEN   токен с правом «Contents: Read and write» на этот
                    репозиторий (fine-grained personal access token);
                    для статуса публикации — ещё «Commit statuses: Read»
     GITHUB_REPO    «владелец/репозиторий», если отличается от того,
                    из которого собран сайт (необязательно)
     GITHUB_BRANCH  ветка для публикации, по умолчанию main
   ============================================================ */

export class GitHubError extends Error {
  constructor(status, message) {
    super(message || `GitHub ответил ${status}`);
    this.status = status;
  }
}

export function githubConfig(env = process.env) {
  const fromVercel = env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG
    ? `${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}` : '';
  return {
    token: env.GITHUB_TOKEN || '',
    repo: env.GITHUB_REPO || fromVercel || 'AlievAminjon/Umid-Medical-Centre.uz',
    branch: env.GITHUB_BRANCH || 'main',
    api: (env.GITHUB_API_URL || 'https://api.github.com').replace(/\/+$/, ''),
    get configured() { return !!this.token; }
  };
}

const enc = (s) => String(s).split('/').map(encodeURIComponent).join('/');

export function createGitHub(cfg = githubConfig(), fetchImpl = (...a) => globalThis.fetch(...a)) {
  const repo = `/repos/${enc(cfg.repo)}`;
  const ref = `heads/${enc(cfg.branch)}`;

  async function call(method, path, body, { raw = false, timeout = 30000 } = {}) {
    let res;
    try {
      res = await fetchImpl(cfg.api + path, {
        method,
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'umid-site-admin',
          ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeout)
      });
    } catch (e) {
      throw new GitHubError(0, `GitHub недоступен: ${e.name === 'TimeoutError' ? 'нет ответа' : e.message}`);
    }
    if (!res.ok) {
      let msg = '';
      try { msg = (await res.json()).message || ''; } catch { /* не JSON */ }
      throw new GitHubError(res.status, msg);
    }
    if (raw) return Buffer.from(await res.arrayBuffer());
    if (res.status === 204) return null;
    return res.json();
  }

  return {
    cfg,
    /** sha последнего коммита ветки */
    getHead: async () => (await call('GET', `${repo}/git/ref/${ref}`)).object.sha,
    /** Сдвигает ветку на новый коммит; не-fast-forward → 422 */
    updateHead: (sha) => call('PATCH', `${repo}/git/refs/${ref}`, { sha, force: false }),
    getCommit: (sha) => call('GET', `${repo}/git/commits/${sha}`),
    createCommit: (message, tree, parents) => call('POST', `${repo}/git/commits`, { message, tree, parents }),
    getTree: (sha) => call('GET', `${repo}/git/trees/${sha}?recursive=1`),
    createTree: (baseTree, tree) => call('POST', `${repo}/git/trees`, { base_tree: baseTree, tree }),
    getBlob: (sha) => call('GET', `${repo}/git/blobs/${sha}`, null, { raw: true, timeout: 45000 }),
    createBlob: async (buffer) => (await call('POST', `${repo}/git/blobs`, { content: buffer.toString('base64'), encoding: 'base64' }, { timeout: 55000 })).sha,
    listCommits: (path, perPage = 20) => call('GET', `${repo}/commits?sha=${encodeURIComponent(cfg.branch)}&path=${encodeURIComponent(path)}&per_page=${perPage}`),
    getStatus: (sha) => call('GET', `${repo}/commits/${sha}/status`),
    compare: (base, head) => call('GET', `${repo}/compare/${base}...${head}`)
  };
}
