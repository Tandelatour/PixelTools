import { DecorDatabase } from "@/database/DecorDatabase";
import type { Frame } from "@/model/Frame";
import {
  type DecorDrawing,
  type DecorEntry,
  DecorLibrary,
  type DecorSource
} from "@/model/library/DecorLibrary";
import { DECOR_SOURCES } from "@/model/library/DecorLibraryDefaults";
import { COSYRPG_OLD_TO_V4 } from "@/service/palette/CosyRpgPaletteV4";
import { colorToInt } from "@/utils/core";
import { FrameUtils } from "@/utils/FrameUtils";

/** The palette the drawings are saved in; older ones are in CosyRPG V2 or V3. */
export const DECOR_PALETTE = "cosyrpg-v4";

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
 * Give a frame's CosyRPG V2 and V3 colors their CosyRPG V4 replacement. Returns
 * whether a pixel changed.
 */
export const recolorToV4 = function (frame: Frame): boolean {
  const replacements = new Map<number, number>();
  for (const [old, current] of Object.entries(COSYRPG_OLD_TO_V4)) {
    replacements.set(colorToInt(old), colorToInt(current));
  }
  const pixels = frame.getPixels();
  let changed = false;
  for (let i = 0; i < pixels.length; i++) {
    const current = replacements.get(pixels[i]);
    if (current !== undefined) {
      pixels[i] = current;
      changed = true;
    }
  }
  if (changed) {
    frame.setPixels(pixels);
  }
  return changed;
};

/**
 * The decor library: the game's decors, each with the user's drawing when
 * it was redrawn (stored in the browser).
 */
export class DecorLibraryService {
  database: DecorDatabase;
  sources: DecorSource[];
  ready_: Promise<void> | null = null;
  /** Told when the user saves or forgets a drawing. */
  onChange: ((id: string, removed: boolean) => void) | null = null;

  constructor(
    database: DecorDatabase = new DecorDatabase(),
    sources: DecorSource[] = DECOR_SOURCES
  ) {
    this.database = database;
    this.sources = sources;
  }

  init(): Promise<void> {
    if (!this.ready_) {
      this.ready_ = this.database.init().then(() => this.migrate_());
    }
    return this.ready_;
  }

  /** Bring the drawings saved in CosyRPG V2 or V3 over to CosyRPG V4. */
  async migrate_(): Promise<void> {
    for (const drawing of await this.database.list()) {
      if (drawing.palette === DECOR_PALETTE) {
        continue;
      }
      const frames = await loadFrames(drawing.frames);
      frames.forEach(recolorToV4);
      await this.database.put({
        ...drawing,
        frames: frames.map(frameToDataUrl),
        palette: DECOR_PALETTE
      });
    }
  }

  async list(): Promise<DecorEntry[]> {
    await this.init();
    return DecorLibrary.entries(this.sources, await this.database.list());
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
      date: new Date().toISOString(),
      palette: DECOR_PALETTE
    };
    await this.init();
    await this.database.put(drawing);
    this.onChange?.(id, false);
    return drawing;
  }

  /** Forget the drawing of a decor: it is to redraw again. */
  async remove(id: string): Promise<void> {
    await this.init();
    await this.database.delete(id);
    this.onChange?.(id, true);
  }
}
