import { DecorDatabase } from "@/database/DecorDatabase";
import type { Frame } from "@/model/Frame";
import {
  type DecorDrawing,
  type DecorEntry,
  DecorLibrary,
  type DecorSource
} from "@/model/library/DecorLibrary";
import {
  DECOR_DRAWINGS,
  DECOR_SOURCES
} from "@/model/library/DecorLibraryDefaults";
import { FrameUtils } from "@/utils/FrameUtils";

/** Read PNG data URLs as frames, keeping full transparency only. */
export const loadFrames = function (urls: string[]): Promise<Frame[]> {
  return Promise.all(
    urls.map(
      (url) =>
        new Promise<Frame>((resolve) =>
          FrameUtils.createFromImageSrc(url, false, resolve)
        )
    )
  );
};

/** A frame as a PNG data URL. */
export const frameToDataUrl = function (frame: Frame): string {
  return FrameUtils.toImage(frame).toDataURL("image/png");
};

/**
 * The decor library: the game's decors, each with the user's drawing when
 * it was redrawn (stored in the browser).
 */
export class DecorLibraryService {
  database: DecorDatabase;
  sources: DecorSource[];
  /** Drawings provided with the library, under the user's own. */
  provided: DecorDrawing[];
  ready_: Promise<void> | null = null;
  /** The decor last opened in the editor, to save the drawing back. */
  opened: string | null = null;

  constructor(
    database: DecorDatabase = new DecorDatabase(),
    sources: DecorSource[] = DECOR_SOURCES,
    provided: DecorDrawing[] = DECOR_DRAWINGS
  ) {
    this.database = database;
    this.sources = sources;
    this.provided = provided;
  }

  init(): Promise<void> {
    if (!this.ready_) {
      this.ready_ = this.database.init();
    }
    return this.ready_;
  }

  async list(): Promise<DecorEntry[]> {
    await this.init();
    return DecorLibrary.entries(
      this.sources,
      await this.database.list(),
      this.provided
    );
  }

  async get(id: string): Promise<DecorEntry | undefined> {
    return (await this.list()).find((entry) => entry.id === id);
  }

  /** Keep the drawing of a decor: one frame per image. */
  async save(id: string, frames: Frame[]): Promise<DecorDrawing> {
    if (!this.sources.some((source) => source.id === id)) {
      throw new Error("Unknown decor: " + id);
    }
    if (frames.length === 0) {
      throw new Error("A drawing needs at least one image");
    }
    const drawing: DecorDrawing = {
      id,
      width: frames[0].getWidth(),
      height: frames[0].getHeight(),
      frames: frames.map(frameToDataUrl),
      date: new Date().toISOString()
    };
    await this.init();
    await this.database.put(drawing);
    return drawing;
  }

  /** Forget the drawing of a decor: it is to redraw again. */
  async remove(id: string): Promise<void> {
    await this.init();
    await this.database.delete(id);
  }
}
