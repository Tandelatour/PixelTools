import { Frame } from "@/model/Frame";

/**
 * The decor library: every decor image CosyRPG uses today (water, grounds,
 * cliffs, trees, the tent...), kept as a model to redraw on the 32 px grid
 * of the game (decision P181 of the game). Each decor keeps its game image
 * and, once redrawn, the user's drawing.
 */

/** Pixels of a game tile, once everything is redrawn. */
export const DECOR_TILE_PX = 32;
/** Opacity of the model layer, so the drawing stands out on it. */
export const MODEL_OPACITY = 0.35;
export const MODEL_LAYER_NAME = "Modèle";
export const DRAWING_LAYER_NAME = "Dessin";

/** Categories in display order. */
export const DECOR_CATEGORIES: string[] = [
  "Cartes",
  "Eau",
  "Sols",
  "Falaises",
  "Arbres",
  "Plantes",
  "Rochers",
  "Campement",
  "Objets du monde",
  "Objets du sac",
  "Outils et armes",
  "Créatures",
  "Interface"
];

/** A decor as the game draws it today. */
export type DecorSource = {
  /** "eau/ondulations": slug of the category, slash, slug of the name. */
  id: string;
  category: string;
  name: string;
  /** Pixels of a game tile in this image today (16 for most). */
  ppu: number;
  /**
   * For a map: pixels per tile in the drawing. Its model has one pixel per
   * tile, in the colors of MapLegend.
   */
  map?: number;
  /** No longer in the game: shown only when it was redrawn. */
  old?: boolean;
  width: number;
  height: number;
  /** One PNG data URL per image of the animation. */
  frames: string[];
};

/** The user's drawing of a decor, at its 32 px size. */
export type DecorDrawing = {
  id: string;
  width: number;
  height: number;
  /** One PNG data URL per image. */
  frames: string[];
  /** ISO date of the last save. */
  date: string;
  /** "cosyrpg-v4" once in CosyRPG V4; older drawings are V2 (none) or V3. */
  palette?: string;
};

export type DecorStatus = "todo" | "done";

export type DecorEntry = DecorSource & {
  status: DecorStatus;
  drawing: DecorDrawing | null;
};

export const DecorLibrary = {
  /** How much bigger the decor gets on the 32 px grid (2 for 16 px images). */
  scale(source: DecorSource): number {
    return source.map ?? DECOR_TILE_PX / source.ppu;
  },

  /** Size of the redrawn decor: the same size in tiles, at 32 px a tile. */
  targetSize(source: DecorSource): { width: number; height: number } {
    const scale = DecorLibrary.scale(source);
    return {
      width: Math.round(source.width * scale),
      height: Math.round(source.height * scale)
    };
  },

  /**
   * Size of the decor today: a map keeps the size the user gave its drawing,
   * the others have the size of their target.
   */
  currentSize(entry: DecorEntry): { width: number; height: number } {
    return entry.map && entry.drawing
      ? { width: entry.drawing.width, height: entry.drawing.height }
      : DecorLibrary.targetSize(entry);
  },

  /** Each decor, with the user's drawing when there is one, in category order. */
  entries(sources: DecorSource[], drawings: DecorDrawing[]): DecorEntry[] {
    const order = (category: string) => {
      const index = DECOR_CATEGORIES.indexOf(category);
      return index < 0 ? DECOR_CATEGORIES.length : index;
    };
    return sources
      .map((source, index) => {
        const drawing = drawings.find((d) => d.id === source.id) ?? null;
        const entry: DecorEntry = {
          ...source,
          status: drawing ? "done" : "todo",
          drawing
        };
        return { entry, index };
      })
      .filter(({ entry }) => !entry.old || entry.drawing)
      .sort(
        (a, b) =>
          order(a.entry.category) - order(b.entry.category) || a.index - b.index
      )
      .map(({ entry }) => entry);
  },

  /**
   * A frame enlarged to `width`×`height`, each pixel taken from the source
   * pixel under it (no smoothing), so a 16 px image fills its 32 px canvas.
   */
  enlarge(frame: Frame, width: number, height: number): Frame {
    const out = new Frame(width, height);
    const sx = frame.getWidth() / width;
    const sy = frame.getHeight() / height;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = frame.getPixel(Math.floor(x * sx), Math.floor(y * sy));
        if (color !== null) {
          out.setPixel(x, y, color);
        }
      }
    }
    return out;
  }
};
