// Files used to be kept only in this browser (IndexedDB). They are now saved to the organization:
// what remains here is reading the old copies once, to share or discard them.

const DB = "parkgrid-demo";
const STORE = "files";
const SITES_KEY = "parkgrid-sites";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function clearOldFiles(): Promise<void> {
  try {
    localStorage.removeItem(SITES_KEY);
    await tx("readwrite", (s) => s.clear());
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

export async function loadOldFiles(): Promise<File[]> {
  try {
    const all = await tx<unknown[]>("readonly", (s) => s.getAll());
    return all.filter((f): f is File => f instanceof File);
  } catch {
    return [];
  }
}

export function loadOldSites(): Record<string, { spaces?: number; overnight?: number }> {
  try {
    return JSON.parse(localStorage.getItem(SITES_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
