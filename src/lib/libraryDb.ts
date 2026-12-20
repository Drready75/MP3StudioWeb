import type { LibraryItem } from "../types";

const DB_NAME = "mp3studio-web";
const STORE_NAME = "library";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponible dans ce navigateur."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Ouverture du stockage impossible."));
    request.onblocked = () => reject(new Error("Le stockage local est bloqué par un autre onglet."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Lecture du stockage impossible."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("Écriture dans le stockage impossible."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("Écriture dans le stockage interrompue."));
  });
}

export async function listLibraryItems(): Promise<LibraryItem[]> {
  const db = await openDb();
  try {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const items = await requestResult(
      transaction.objectStore(STORE_NAME).getAll() as IDBRequest<LibraryItem[]>,
    );
    await done;
    return items
      .filter((item) => item instanceof Object && item.blob instanceof Blob)
      .sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    db.close();
  }
}

export async function putLibraryItem(item: LibraryItem): Promise<void> {
  const db = await openDb();
  try {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(STORE_NAME).put(item);
    await done;
  } finally {
    db.close();
  }
}

export async function deleteLibraryItemFromDb(id: string): Promise<void> {
  const db = await openDb();
  try {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(STORE_NAME).delete(id);
    await done;
  } finally {
    db.close();
  }
}

export async function clearLibraryInDb(): Promise<void> {
  const db = await openDb();
  try {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(STORE_NAME).clear();
    await done;
  } finally {
    db.close();
  }
}

