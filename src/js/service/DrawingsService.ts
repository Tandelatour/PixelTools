import { Events } from "@/Events";
import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import {
  type Drawing,
  type DrawingInfo,
  DrawingsDatabase
} from "@/database/DrawingsDatabase";
import { I18n } from "@/i18n/I18n";
import type { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import { RenderedFrame } from "@/model/frame/RenderedFrame";
import type { LibraryExport } from "@/model/library/CharacterLibrary";
import type { DecorDrawing } from "@/model/library/DecorLibrary";
import {
  type LibraryLink,
  isDecor,
  readLink
} from "@/model/library/LibraryLink";
import type { LibrarySync } from "@/service/LibrarySync";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { DateUtils } from "@/utils/DateUtils";
import { FileUtils } from "@/utils/FileUtils";
import { FrameUtils } from "@/utils/FrameUtils";
import { LayerUtils } from "@/utils/LayerUtils";
import { Uuid } from "@/utils/Uuid";
import { assertInitialized } from "@/utils/core";
import { Deserializer } from "@/utils/serialization/Deserializer";
import { Serializer } from "@/utils/serialization/Serializer";

/** Time without a change before the drawing is saved. */
const SAVE_DELAY = 1000;

/** localStorage key set once the older browser saves joined the collection. */
const ADOPTED_KEY = "pixeltools.drawings.adopted";
const PALETTES_KEY = "piskel.palettes";

export const BACKUP_FORMAT = "pixeltools-sauvegarde";
const BACKUP_VERSION = 1;

/** Everything the user made on a device, in one file. */
type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: number;
  date: string;
  drawings: Drawing[];
  characterLibrary?: LibraryExport;
  decors?: DecorDrawing[];
  palettes?: unknown[];
};

/** "saved", "pending" (a save is coming) or "failed". */
export type DrawingStatus = "saved" | "pending" | "failed";

/**
 * The collection of drawings: the sprite in the editor is saved in it by
 * itself, shortly after each change. Opening or creating another drawing
 * never loses the current one.
 */
export class DrawingsService {
  piskelController: PublicPiskelController;
  database: DrawingsDatabase;
  /** Saves a retouched piece or decor in the library too. */
  library: LibrarySync;
  /** Id in the collection of the sprite in the editor. */
  currentId: string = Uuid.generate();
  status: DrawingStatus = "saved";
  ready: Promise<boolean> | null = null;
  /** The sprite as last saved, or as it was opened. */
  savedHash_: string;
  isStored_ = false;
  timer_: number | undefined;
  /** Saves run one after the other, so that an old one never comes last. */
  queue_: Promise<unknown> = Promise.resolve();
  hasReportedFailure_ = false;

  constructor(
    piskelController: PublicPiskelController,
    library: LibrarySync,
    database: DrawingsDatabase = new DrawingsDatabase()
  ) {
    this.piskelController = piskelController;
    this.library = library;
    this.database = database;
    this.savedHash_ = this.getHash_();
  }

  init(): void {
    this.ready = this.database
      .init()
      .then(() => this.adoptOlderSaves_())
      .then(
        () => true,
        (error) => {
          console.error(error);
          return false;
        }
      );

    $.subscribe(Events.BEFORE_NEW_DRAWING, () => this.leaveCurrent_());
    $.subscribe(Events.NEW_DRAWING, (_evt, storeNow) => {
      this.library.follow(null);
      this.savedHash_ = storeNow ? "" : this.getHash_();
      this.schedule_();
    });
    $.subscribe(Events.PISKEL_SAVE_STATE, () => this.schedule_());
    $.subscribe(Events.HISTORY_STATE_LOADED, () => this.schedule_());
    $.subscribe(Events.PISKEL_DESCRIPTOR_UPDATED, () => this.schedule_());
    $.subscribe(Events.FPS_CHANGED, () => this.schedule_());

    // A tablet closes hidden apps without warning.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void this.saveNow();
      }
    });
    window.addEventListener("pagehide", () => void this.saveNow());
  }

  list(): Promise<DrawingInfo[]> {
    return this.whenReady_().then(() => this.database.list());
  }

  /** Open a drawing of the collection in the editor. */
  async open(id: string): Promise<void> {
    if (id === this.currentId) {
      return;
    }
    await this.whenReady_();
    // Its last save may still be on its way.
    await this.queue_;
    const drawing = await this.database.get(id);
    if (!drawing) {
      throw new Error("Unknown drawing: " + id);
    }
    const piskel = await deserialize(drawing.serialized);
    this.piskelController.setPiskel(piskel, { newDrawing: "asIs" });
    this.currentId = id;
    this.isStored_ = true;
    this.library.follow(drawing.link ?? null);
  }

  /** Stop saving the sprite in the editor to the library. */
  async unlink(): Promise<void> {
    await this.saveNow();
    this.library.follow(null);
    if (this.isStored_) {
      this.savedHash_ = "";
      await this.saveNow();
    }
  }

  /**
   * Put the library back as it was when the sprite in the editor was opened
   * from it. The retouch stays in the collection, no longer tied to the
   * library. Returns what it retouched.
   */
  async restoreLibrary(): Promise<LibraryLink | null> {
    const { link } = this.library;
    if (link) {
      await this.unlink();
      await this.library.restore(link);
    }
    return link;
  }

  async duplicate(id: string): Promise<void> {
    await this.saveNow();
    const drawing = await this.database.get(id);
    if (!drawing) {
      return;
    }
    const name = drawing.name + " " + I18n.t("(copy)");
    // Only one of the two retouches the library.
    const { link: _link, ...content } = drawing;
    await this.database.put({
      ...content,
      id: Uuid.generate(),
      date: Date.now(),
      name,
      serialized: rename(drawing.serialized, name)
    });
  }

  async rename(id: string, name: string): Promise<void> {
    if (id === this.currentId) {
      this.renameCurrent(name);
      await this.saveNow();
      return;
    }
    const drawing = await this.database.get(id);
    if (drawing) {
      await this.database.put({
        ...drawing,
        name,
        serialized: rename(drawing.serialized, name)
      });
    }
  }

  /** Rename the sprite in the editor. */
  renameCurrent(name: string): void {
    const piskel = this.piskelController.getPiskel();
    const { description } = piskel.getDescriptor();
    piskel.setDescriptor(new Descriptor(name, description));
  }

  /**
   * Delete a drawing. The one in the editor stays open: it comes back to the
   * collection if it is changed.
   */
  async remove(id: string): Promise<void> {
    await this.whenReady_();
    await this.queue_;
    if (id === this.currentId) {
      window.clearTimeout(this.timer_);
      this.currentId = Uuid.generate();
      this.isStored_ = false;
      this.savedHash_ = this.getHash_();
      this.library.follow(null);
      this.setStatus_("saved");
    }
    await this.database.delete(id);
  }

  /** Save the sprite in the editor if it changed. Never rejects. */
  saveNow(): Promise<void> {
    window.clearTimeout(this.timer_);
    this.timer_ = undefined;
    const hash = this.getHash_();
    if (hash === this.savedHash_ || (!this.isStored_ && this.isBlank_())) {
      this.setStatus_("saved");
      return this.queue_.then(() => undefined);
    }

    // Read the sprite right away: it may be replaced or changed next.
    const id = this.currentId;
    const saveInLibrary = this.library.read();
    const drawing = this.toDrawing_(id);
    const previousHash = this.savedHash_;
    this.savedHash_ = hash;
    this.isStored_ = true;

    const save = this.queue_
      .then(() => this.whenReady_())
      .then(() => this.database.put(drawing))
      .then(
        () => {
          this.hasReportedFailure_ = false;
          if (this.currentId === id && this.getHash_() === hash) {
            this.setStatus_("saved");
          }
          keepStorage();
        },
        (error) => {
          console.error(error);
          if (this.currentId === id && this.savedHash_ === hash) {
            // Try again at the next change.
            this.savedHash_ = previousHash;
          }
          this.setStatus_("failed");
          this.reportFailure_();
        }
      )
      .then(async () => {
        await saveInLibrary?.();
      });
    this.queue_ = save;
    return save;
  }

  /** Every drawing, library piece, decor and palette of this device. */
  async exportAll(): Promise<void> {
    await this.saveNow();
    const infos = await this.list();
    const drawings: Drawing[] = [];
    for (const { id } of infos) {
      const drawing = await this.database.get(id);
      if (drawing) {
        drawings.push(drawing);
      }
    }
    const decorService = assertInitialized(
      app.decorLibraryService,
      "decorLibraryService"
    );
    await decorService.init();
    const backup: BackupFile = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      date: new Date().toISOString(),
      drawings,
      characterLibrary: await assertInitialized(
        app.characterLibraryService,
        "characterLibraryService"
      ).exportLibrary(),
      decors: await decorService.database.list(),
      palettes: readPalettes()
    };
    const day = DateUtils.format(new Date(), "{{Y}}-{{M}}-{{D}}");
    FileUtils.downloadAsFile(
      new Blob([JSON.stringify(backup)], { type: "application/json" }),
      `pixeltools-${day}.json`
    );
  }

  /**
   * Bring back a file made by exportAll. Of two versions of a drawing, the
   * last changed one stays. Library pieces and palettes of the file replace
   * the ones with the same name here. Returns the number of drawings added or
   * updated.
   */
  async importAll(json: string): Promise<number> {
    let backup: BackupFile;
    try {
      backup = JSON.parse(json);
    } catch {
      throw new Error("This file is not a PixelTools backup.");
    }
    if (
      !backup ||
      backup.format !== BACKUP_FORMAT ||
      !Array.isArray(backup.drawings) ||
      !backup.drawings.every(isDrawing)
    ) {
      throw new Error("This file is not a PixelTools backup.");
    }

    await this.saveNow();
    const known = new Map((await this.list()).map((d) => [d.id, d.date]));
    let count = 0;
    for (const { link, ...content } of backup.drawings) {
      const drawing: Drawing = content;
      const sound = readLink(link);
      if (sound) {
        drawing.link = sound;
      }
      const date = known.get(drawing.id);
      if (drawing.id === this.currentId) {
        // It is open in the editor: keep both.
        if (date !== drawing.date) {
          await this.database.put({ ...content, id: Uuid.generate() });
          count++;
        }
      } else if (date === undefined || date < drawing.date) {
        await this.database.put(drawing);
        count++;
      }
    }

    if (backup.characterLibrary) {
      await app.characterLibraryService?.importLibrary(
        JSON.stringify(backup.characterLibrary)
      );
    }
    if (Array.isArray(backup.decors) && app.decorLibraryService) {
      const service = app.decorLibraryService;
      await service.init();
      const own = new Map(
        (await service.database.list()).map((d) => [d.id, d.date])
      );
      for (const decor of backup.decors.filter(isDecor)) {
        if ((own.get(decor.id) ?? "") < decor.date) {
          await service.database.put(decor);
        }
      }
    }
    if (Array.isArray(backup.palettes)) {
      writePalettes(backup.palettes);
    }
    return count;
  }

  /** Save the current drawing, then give the next one its own id. */
  leaveCurrent_(): void {
    void this.saveNow();
    this.currentId = Uuid.generate();
    this.isStored_ = false;
    this.library.link = null;
  }

  schedule_(): void {
    window.clearTimeout(this.timer_);
    this.setStatus_("pending");
    this.timer_ = window.setTimeout(() => void this.saveNow(), SAVE_DELAY);
  }

  setStatus_(status: DrawingStatus): void {
    if (this.status !== status || status === "saved") {
      this.status = status;
      if (status === "saved") {
        $.publish(Events.PISKEL_SAVED);
      }
      $.publish(Events.DRAWING_STATUS_CHANGED, [status]);
    }
  }

  reportFailure_(): void {
    if (this.hasReportedFailure_) {
      return;
    }
    this.hasReportedFailure_ = true;
    $.publish(Events.SHOW_NOTIFICATION, [
      {
        content: I18n.t(
          "This drawing can't be saved on this device. Export it as a .piskel file to keep it."
        ),
        hideDelay: 10000
      }
    ]);
  }

  whenReady_(): Promise<void> {
    return assertInitialized(this.ready, "ready").then((isReady) => {
      if (!isReady) {
        throw new Error("The collection of drawings is unavailable");
      }
    });
  }

  toDrawing_(id: string): Drawing {
    const piskel = this.piskelController.getPiskel();
    const { link } = this.library;
    return {
      ...describe(piskel),
      id,
      date: Date.now(),
      serialized: Serializer.serialize(piskel),
      ...(link && { link: { ...link } })
    };
  }

  getHash_(): string {
    const piskel = this.piskelController.getPiskel();
    const { name, description } = piskel.getDescriptor();
    return JSON.stringify([
      piskel.getHash(),
      piskel
        .getLayers()
        .map((l) => [l.getName(), l.getOpacity(), l.isLocked()]),
      name,
      description,
      this.piskelController.getFPS(),
      piskel.hiddenFrames,
      piskel.frameDurations,
      piskel.guides,
      piskel.tags
    ]);
  }

  /** A sprite without a pixel is not worth a place in the collection. */
  isBlank_(): boolean {
    return this.piskelController
      .getPiskel()
      .getLayers()
      .every((layer) =>
        layer
          .getFrames()
          .every((frame) => frame.getPixels().every((pixel) => pixel === 0))
      );
  }

  /**
   * Once: the sprites saved in the browser before the collection existed, and
   * the last automatic backup, join it. The originals stay where they were.
   */
  async adoptOlderSaves_(): Promise<void> {
    if (localStorage.getItem(ADOPTED_KEY)) {
      return;
    }
    const older: { name: string; date: number; serialized: string }[] = [];
    const saves = assertInitialized(
      app.indexedDbStorageService,
      "indexedDbStorageService"
    ).piskelDatabase;
    await saves.init();
    for (const { name } of await saves.list()) {
      const save = await saves.get(name);
      if (save?.serialized) {
        older.push({ name, date: save.date, serialized: save.serialized });
      }
    }
    const backups = assertInitialized(
      app.backupService,
      "backupService"
    ).backupDatabase;
    await backups.init();
    const last = await backups.findLastSnapshot(() => true);
    if (last && !older.some((save) => save.serialized === last.serialized)) {
      older.push(last);
    }

    for (const { name, date, serialized } of older) {
      try {
        const piskel = await deserialize(serialized);
        await this.database.put({
          ...describe(piskel),
          id: Uuid.generate(),
          name,
          date,
          serialized
        });
      } catch (error) {
        console.error(error);
      }
    }
    localStorage.setItem(ADOPTED_KEY, "1");
  }
}

const deserialize = (serialized: string): Promise<Piskel> =>
  new Promise((resolve, reject) =>
    Deserializer.deserialize(JSON.parse(serialized), resolve, reject)
  );

const describe = (piskel: Piskel): Omit<DrawingInfo, "id" | "date"> => {
  const frame = LayerUtils.mergeFrameAt(piskel.getLayers(), 0);
  const canvas =
    frame instanceof RenderedFrame
      ? CanvasUtils.createFromImage(frame.getRenderedFrame())
      : FrameUtils.toImage(frame);
  return {
    name: piskel.getDescriptor().name,
    width: piskel.getWidth(),
    height: piskel.getHeight(),
    frames: piskel.getFrameCount(),
    thumbnail: canvas.toDataURL("image/png")
  };
};

/** The content of a drawing under another name. */
const rename = (serialized: string, name: string): string => {
  const data = JSON.parse(serialized);
  data.piskel.name = name;
  return JSON.stringify(data);
};

/** Backups may come from anywhere: check what the home screen displays. */
const isDrawing = (value: unknown): value is Drawing => {
  const d = value as Partial<Drawing> | null;
  return (
    !!d &&
    typeof d.id === "string" &&
    typeof d.name === "string" &&
    typeof d.serialized === "string" &&
    typeof d.thumbnail === "string" &&
    d.thumbnail.startsWith("data:image/png;base64,") &&
    [d.date, d.width, d.height, d.frames].every(Number.isFinite)
  );
};

const readPalettes = (): unknown[] => {
  try {
    const palettes = JSON.parse(localStorage.getItem(PALETTES_KEY) ?? "[]");
    return Array.isArray(palettes) ? palettes : [];
  } catch {
    return [];
  }
};

/** Add palettes to the user's, replacing the ones with the same id. */
const writePalettes = (palettes: unknown[]): void => {
  const byId = new Map<string, unknown>();
  for (const palette of [...readPalettes(), ...palettes]) {
    const { id, name, colors } = (palette ?? {}) as Record<string, unknown>;
    if (
      typeof id === "string" &&
      typeof name === "string" &&
      Array.isArray(colors) &&
      colors.every((c) => typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c))
    ) {
      byId.set(id, palette);
    }
  }
  localStorage.setItem(PALETTES_KEY, JSON.stringify([...byId.values()]));
  $.publish(Events.PALETTE_LIST_UPDATED);
};

let hasAskedToKeep = false;

/** Ask the browser not to clear the drawings when it runs low on space. */
const keepStorage = (): void => {
  if (!hasAskedToKeep) {
    hasAskedToKeep = true;
    void navigator.storage?.persist?.().catch(() => false);
  }
};
