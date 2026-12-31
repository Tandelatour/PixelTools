import type { LibraryLink } from "@/model/library/LibraryLink";
import { assertInitialized } from "@/utils/core";

const DB_NAME = "PixelToolsDrawings";
const DB_VERSION = 1;
const INFOS = "infos";
const CONTENTS = "contents";

/** What the home screen shows of a drawing, without loading its pixels. */
export type DrawingInfo = {
  id: string;
  name: string;
  /** Date of the last change. */
  date: number;
  width: number;
  height: number;
  frames: number;
  /** The first frame, as a PNG data URL at its real size. */
  thumbnail: string;
  /** The library piece or the decor it retouches. */
  link?: LibraryLink;
};

/** A drawing with its content, as in a .piskel file. */
export type Drawing = DrawingInfo & { serialized: string };

const requestPromise = function <T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

/** Resolves once the data is written, not only requested. */
const transactionPromise = function (tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

/**
 * The collection of drawings, saved on this device. The contents are apart
 * from the rest, so that listing the drawings stays fast.
 */
export class DrawingsDatabase {
  db: IDBDatabase | null = null;

  static DB_NAME: string = DB_NAME;

  async init(): Promise<void> {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(INFOS, { keyPath: "id" });
      request.result.createObjectStore(CONTENTS);
    };
    this.db = await requestPromise(request);
  }

  transaction_(mode: IDBTransactionMode): IDBTransaction {
    return assertInitialized(this.db, "db").transaction(
      [INFOS, CONTENTS],
      mode
    );
  }

  /** Every drawing without its content, the last changed first. */
  async list(): Promise<DrawingInfo[]> {
    const infos = await requestPromise(
      this.transaction_("readonly").objectStore(INFOS).getAll() as IDBRequest<
        DrawingInfo[]
      >
    );
    return infos.sort((a, b) => b.date - a.date);
  }

  async get(id: string): Promise<Drawing | undefined> {
    const tx = this.transaction_("readonly");
    const [info, serialized] = await Promise.all([
      requestPromise(
        tx.objectStore(INFOS).get(id) as IDBRequest<DrawingInfo | undefined>
      ),
      requestPromise(
        tx.objectStore(CONTENTS).get(id) as IDBRequest<string | undefined>
      )
    ]);
    return info && serialized !== undefined
      ? { ...info, serialized }
      : undefined;
  }

  put(drawing: Drawing): Promise<void> {
    const { serialized, ...info } = drawing;
    const tx = this.transaction_("readwrite");
    tx.objectStore(INFOS).put(info);
    tx.objectStore(CONTENTS).put(serialized, drawing.id);
    return transactionPromise(tx);
  }

  delete(id: string): Promise<void> {
    const tx = this.transaction_("readwrite");
    tx.objectStore(INFOS).delete(id);
    tx.objectStore(CONTENTS).delete(id);
    return transactionPromise(tx);
  }
}
