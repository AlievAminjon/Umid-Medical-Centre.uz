/* ============================================================
   Мини-обёртка над IndexedDB: файлы черновика (чтобы загрузка
   пережила перезагрузку страницы) и снимок для предпросмотра.
   База та же, что читает сайт в режиме предпросмотра:
   umid-admin / хранилище kv (src/lib/preview.js).
   ============================================================ */
const DB = 'umid-admin';
const STORE = 'kv';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      let req;
      try { req = indexedDB.open(DB, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((e) => { dbPromise = null; throw e; });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = fn(store);
    t.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const idbGet = (key) => tx('readonly', (s) => s.get(key)).catch(() => undefined);
export const idbSet = (key, value) => tx('readwrite', (s) => s.put(value, key)).catch(() => undefined);
export const idbDel = (key) => tx('readwrite', (s) => s.delete(key)).catch(() => undefined);
export const idbKeys = () => tx('readonly', (s) => s.getAllKeys()).catch(() => []);
