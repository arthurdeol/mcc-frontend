// The site's IndexedDB on the device. Shared by the song list cache and the song cache.
//
// Every caller must treat errors as "nothing saved": IndexedDB can be missing (old
// browser, some private modes), full, or broken.

const DB_NAME = "mcc";
// 1: "cache" (song list). 2: + "songs" and "songMeta" (songs opened or in the service list).
// 3: + "songFiles" (sheet music, gestures... of those songs, downloaded on demand).
const DB_VERSION = 3;
export const STORES = ["cache", "songs", "songMeta", "songFiles"];

// A broken IndexedDB can hang instead of failing; never make the page wait on it.
const TIMEOUT_MS = 1500;

export function withTimeout(promise, fallback = null) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), TIMEOUT_MS)),
  ]);
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      for (const name of STORES) {
        if (!request.result.objectStoreNames.contains(name)) {
          request.result.createObjectStore(name);
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    // Another tab still has the old version open: give up (callers fall back to the API).
    request.onblocked = () => reject(new Error("IndexedDB upgrade blocked"));
  });
}

/**
 * Runs `action(stores)` in one transaction over `storeNames` and resolves with what
 * `action` returns once the transaction is complete. If `action` returns an
 * IDBRequest, resolves with its result.
 */
export function run(storeNames, mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        const stores = Object.fromEntries(
          storeNames.map((name) => [name, tx.objectStore(name)])
        );
        const result = action(stores);
        tx.oncomplete = () => {
          db.close();
          resolve(result instanceof IDBRequest ? result.result : result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      })
  );
}
