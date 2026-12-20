import type { DecorDrawing } from "@/model/library/DecorLibrary";
import { assertInitialized } from "@/utils/core";

const DB_NAME = "PixelToolsDecorLibrary";
const DB_VERSION = 1;
const STORE = "drawings";

const requestPromise = function <T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

/**
 * The decors redrawn by the user, kept in the browser. The game images they
 * are drawn from are not stored: they come from the code.
 */
export class DecorDatabase {
  db: IDBDatabase | null = null;

  static DB_NAME: string = DB_NAME;

  init(): Promise<void> {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    return requestPromise(request).then((db) => {
      this.db = db;
    });
  }

  store_(mode: IDBTransactionMode): IDBObjectStore {
    return assertInitialized(this.db, "db")
      .transaction([STORE], mode)
      .objectStore(STORE);
  }

  list(): Promise<DecorDrawing[]> {
    return requestPromise(
      this.store_("readonly").getAll() as IDBRequest<DecorDrawing[]>
    );
  }

  put(drawing: DecorDrawing): Promise<IDBValidKey> {
    return requestPromise(this.store_("readwrite").put(drawing));
  }

  delete(id: string): Promise<undefined> {
    return requestPromise(this.store_("readwrite").delete(id));
  }

  clear(): Promise<undefined> {
    return requestPromise(this.store_("readwrite").clear());
  }
}
