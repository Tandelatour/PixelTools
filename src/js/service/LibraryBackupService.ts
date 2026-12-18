import { Events } from "@/Events";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";

/**
 * Keeps a copy of the character library outside the browser, so that the
 * added and retouched elements survive clearing the site's data.
 *
 * Where the browser lets a page write a file (Chrome, Edge on a computer),
 * the user picks a file once and it is written again after each change. The
 * file is an export of the library, so the library window can import it.
 * Elsewhere, the date of the last export is kept, to remind the user.
 */

const DB_NAME = "PixelToolsLibraryBackup";
const STORE = "settings";
const HANDLE_KEY = "file";
const LAST_BACKUP_KEY = "pixeltools.library.lastBackup";
const LAST_CHANGE_KEY = "pixeltools.library.lastChange";
const WRITE_DELAY = 1000;
/** Days after which a library changed since its last export is flagged. */
export const REMIND_AFTER_DAYS = 7;
export const BACKUP_FILE_NAME = "bibliotheque-personnage-sauvegarde.json";

type PermissionMode = { mode: "readwrite" };
type BackupFileHandle = FileSystemFileHandle & {
  queryPermission?: (options: PermissionMode) => Promise<PermissionState>;
  requestPermission?: (options: PermissionMode) => Promise<PermissionState>;
};
type SavePickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<BackupFileHandle>;
};

export type BackupState =
  /** The browser can't write files: only exports. */
  | "unsupported"
  /** No file chosen yet. */
  | "off"
  /** A file is chosen but the browser asks again before writing to it. */
  | "paused"
  | "on";

export type BackupStatus = {
  state: BackupState;
  fileName: string | null;
  lastBackup: Date | null;
  /** Changed since the last backup, and that was long ago (or never). */
  overdue: boolean;
  error: string | null;
};

const requestPromise = function <T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
};

const readDate = (key: string): Date | null => {
  const value = window.localStorage.getItem(key);
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/** The library was saved outside the browser (a backup, or an export). */
export const markLibraryBackedUp = function (): void {
  window.localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  $.publish(Events.CHARACTER_LIBRARY_BACKUP_CHANGED);
};

/** Is a backup overdue, given the last change and the last backup? */
export const isOverdue = function (
  lastChange: Date | null,
  lastBackup: Date | null,
  now: Date
): boolean {
  if (!lastChange || (lastBackup && lastBackup >= lastChange)) {
    return false;
  }
  if (!lastBackup) {
    return true;
  }
  const days = (now.getTime() - lastBackup.getTime()) / 86400000;
  return days >= REMIND_AFTER_DAYS;
};

export class LibraryBackupService {
  library: CharacterLibraryService;
  handle: BackupFileHandle | null = null;
  permission: PermissionState | null = null;
  error: string | null = null;
  timer: number | undefined;
  ready: Promise<void> | null = null;
  /** The library is being written, or another write is waiting. */
  writing = false;
  pending = false;

  constructor(library: CharacterLibraryService) {
    this.library = library;
  }

  static isSupported(): boolean {
    return (
      typeof (window as SavePickerWindow).showSaveFilePicker === "function"
    );
  }

  /** Read the chosen file, and back up after each change of the library. */
  init(): Promise<void> {
    if (!this.ready) {
      $.subscribe(Events.CHARACTER_LIBRARY_CHANGED, () => this.onChange_());
      this.ready = this.loadHandle_();
    }
    return this.ready;
  }

  async loadHandle_(): Promise<void> {
    if (!LibraryBackupService.isSupported()) {
      return;
    }
    try {
      this.handle =
        (await this.settings_(
          "readonly",
          (store) => store.get(HANDLE_KEY) as IDBRequest<BackupFileHandle>
        )) ?? null;
      if (this.handle?.queryPermission) {
        this.permission = await this.handle.queryPermission({
          mode: "readwrite"
        });
      }
    } catch {
      this.handle = null;
    }
  }

  status(): BackupStatus {
    const lastBackup = readDate(LAST_BACKUP_KEY);
    let state: BackupState = "unsupported";
    if (LibraryBackupService.isSupported()) {
      state = !this.handle
        ? "off"
        : this.permission === "granted"
          ? "on"
          : "paused";
    }
    return {
      state,
      fileName: this.handle?.name ?? null,
      lastBackup,
      overdue:
        state !== "on" &&
        isOverdue(readDate(LAST_CHANGE_KEY), lastBackup, new Date()),
      error: this.error
    };
  }

  /**
   * Choose the backup file (from a click: the browser asks for one) and
   * write the library in it. Returns false if the user cancelled.
   */
  async chooseFile(): Promise<boolean> {
    const picker = (window as SavePickerWindow).showSaveFilePicker;
    if (!picker) {
      return false;
    }
    let handle: BackupFileHandle;
    try {
      handle = await picker.call(window, {
        suggestedName: BACKUP_FILE_NAME,
        types: [
          {
            description: "Bibliothèque PixelTools",
            accept: { "application/json": [".json"] }
          }
        ]
      });
    } catch {
      return false;
    }
    this.handle = handle;
    this.permission = "granted";
    await this.write_();
    try {
      await this.settings_("readwrite", (store) =>
        store.put(handle, HANDLE_KEY)
      );
    } catch {
      // Not kept for the next visit: the backup goes on during this one.
    }
    return true;
  }

  /** Ask again for the right to write the file (from a click). */
  async resume(): Promise<boolean> {
    if (!this.handle?.requestPermission) {
      return false;
    }
    try {
      this.permission = await this.handle.requestPermission({
        mode: "readwrite"
      });
    } catch {
      this.permission = "denied";
    }
    if (this.permission !== "granted") {
      return false;
    }
    await this.write_();
    return true;
  }

  /** Stop backing up: the file stays where it is. */
  async stop(): Promise<void> {
    this.handle = null;
    this.permission = null;
    this.error = null;
    await this.settings_("readwrite", (store) => store.delete(HANDLE_KEY));
    $.publish(Events.CHARACTER_LIBRARY_BACKUP_CHANGED);
  }

  onChange_(): void {
    window.localStorage.setItem(LAST_CHANGE_KEY, new Date().toISOString());
    if (this.handle && this.permission === "granted") {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => void this.write_(), WRITE_DELAY);
    }
    $.publish(Events.CHARACTER_LIBRARY_BACKUP_CHANGED);
  }

  async write_(): Promise<void> {
    if (this.writing) {
      this.pending = true;
      return;
    }
    const handle = this.handle;
    if (!handle) {
      return;
    }
    this.writing = true;
    try {
      const data = await this.library.exportLibrary();
      // Only what the user added or retouched: the rest is in the code.
      data.elements = data.elements.filter((el) => el.status !== "original");
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();
      this.error = null;
      this.markBackedUp_();
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      if (handle.queryPermission) {
        this.permission = await handle
          .queryPermission({ mode: "readwrite" })
          .catch(() => null);
      }
      $.publish(Events.CHARACTER_LIBRARY_BACKUP_CHANGED);
    } finally {
      this.writing = false;
    }
    if (this.pending) {
      this.pending = false;
      await this.write_();
    }
  }

  markBackedUp_(): void {
    markLibraryBackedUp();
  }

  /** Run one request on the settings store of the backup database. */
  async settings_<T>(
    mode: IDBTransactionMode,
    request: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const open = window.indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    const db = await requestPromise(open);
    try {
      return await requestPromise(
        request(db.transaction([STORE], mode).objectStore(STORE))
      );
    } finally {
      db.close();
    }
  }
}
