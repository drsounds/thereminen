// Everything the user makes or uploads stays on the device, in IndexedDB: samples, recorded takes
// and presets. Nothing is sent anywhere.

export type StoreName = "samples" | "takes" | "presets";
const DB_NAME = "thereminen";
const DB_VERSION = 1;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      for (const name of ["samples", "takes", "presets"] satisfies StoreName[])
        if (!req.result.objectStoreNames.contains(name))
          req.result.createObjectStore(name, { keyPath: "id" });
    };
    req.onsuccess = () => {
      // Another tab opening a newer version must not be blocked by this one.
      req.result.onversionchange = () => {
        req.result.close();
        opening = null;
      };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    // Wait for the transaction, not just the request: only then is a write really saved.
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error ?? req.error);
    tx.onabort = () => reject(tx.error ?? new Error("Storage write was aborted"));
  });
}

export const dbGet = <T>(store: StoreName, id: string) =>
  run<T | undefined>(store, "readonly", (s) => s.get(id) as IDBRequest<T | undefined>);
export const dbAll = <T>(store: StoreName) =>
  run<T[]>(store, "readonly", (s) => s.getAll() as IDBRequest<T[]>);
export const dbPut = <T>(store: StoreName, value: T) =>
  run(store, "readwrite", (s) => s.put(value)).then(() => undefined);
export const dbDelete = (store: StoreName, id: string) =>
  run(store, "readwrite", (s) => s.delete(id)).then(() => undefined);

/** Asks the browser not to evict the data when space runs low (best effort). */
export function requestPersistence() {
  void navigator.storage?.persist?.().catch(() => false);
}

/** randomUUID needs a secure context, which the dev server on a LAN address isn't. */
export const newId = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
