const DB_NAME = 'nicemob_apk_store';
const STORE_NAME = 'apks';
const DB_VERSION = 1;

// Keeps live File handles in memory for very large files (including >1000 GB)
// during the active session without exhausting IndexedDB quota.
const memoryApkMap = new Map<string, File>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB'));
  });
}

export async function saveApkFile(
  appId: string,
  file: File,
): Promise<'indexeddb' | 'memory'> {
  memoryApkMap.set(appId, file);
  try {
    // Only attempt IndexedDB persistence if browser disk quota can hold it
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const free = (est.quota || 0) - (est.usage || 0);
      if (free > 0 && file.size > free * 0.9) {
        return 'memory';
      }
    }
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(file, appId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Espacio insuficiente en el navegador'));
      tx.onabort = () => reject(tx.error || new Error('Operación cancelada'));
    });
    db.close();
    return 'indexeddb';
  } catch {
    return 'memory';
  }
}

export async function getApkFile(appId: string): Promise<File | null> {
  const inMemory = memoryApkMap.get(appId);
  if (inMemory) return inMemory;
  try {
    const db = await openDb();
    const record = await new Promise<File | Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(appId);
      req.onsuccess = () => resolve(req.result as File | Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record) return null;
    if (record instanceof File) return record;
    return new File([record], `${appId}.apk`, {
      type: 'application/vnd.android.package-archive',
    });
  } catch {
    return null;
  }
}

export async function deleteApkFile(appId: string): Promise<void> {
  memoryApkMap.delete(appId);
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(appId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore cleanup errors
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.apk') ? filename : `${filename}.apk`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
