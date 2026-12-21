import { Frame } from "@/model/Frame";
import { intToHex } from "@/utils/core";

/**
 * A character library holds the pieces a character is made of (bodies, ears,
 * hair, eyes, mouths...). Each piece is one element, drawn on a full 32×48
 * canvas so that it lands in place when stacked on a body. Pixels are stored
 * as rows of letters with a legend, the format of scripts/cosy-sprite.js, so
 * an exported library stays readable.
 */

export const LIBRARY_WIDTH = 32;
export const LIBRARY_HEIGHT = 48;
/** The game's art direction allows 12 colors per image. */
export const LIBRARY_MAX_COLORS = 12;
export const LIBRARY_FORMAT = "pixeltools-character-library";
export const LIBRARY_VERSION = 1;
/** Layer under the element when it is opened, never saved back. */
export const REFERENCE_LAYER_NAME = "Reference";

export const TRANSPARENT_CHAR = ".";
const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Which point of the body an element follows. */
export type LibraryAnchor = "head" | "hips";

export type LibraryElement = {
  /** "cheveux/courts": slug of the category, slash, slug of the name. */
  id: string;
  category: string;
  name: string;
  width: number;
  height: number;
  /** Letter -> "#RRGGBB". */
  legend: Record<string, string>;
  /** One image, or more (eyes have open and closed). Rows of letters. */
  frames: string[][];
  /** Body elements: how far the head and the hips sit from the normal body. */
  anchors?: Partial<Record<LibraryAnchor, [number, number]>>;
  /** Other elements: the body point they follow. Default: head. */
  anchor?: LibraryAnchor;
};

export type LibraryStatus = "original" | "modified" | "new";

export type LibraryEntry = LibraryElement & { status: LibraryStatus };

export type LibraryExport = {
  format: string;
  version: number;
  date: string;
  elements: LibraryEntry[];
};

/** Categories of the provided library, in display order. */
export const LIBRARY_CATEGORIES: string[] = [
  "Corps",
  "Oreilles",
  "Cheveux",
  "Barbe",
  "Yeux",
  "Sourcils",
  "Bouche",
  "Nez",
  "Joues",
  "Lunettes",
  "Sous-vêtements",
  "Tenue",
  "Haut",
  "Pantalon",
  "Capuche"
];
export const BODY_CATEGORY = "Corps";

export const CharacterLibrary = {
  /** "Sous-vêtements" -> "sous-vetements". */
  slug(text: string): string {
    return text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  },

  elementId(category: string, name: string): string {
    return CharacterLibrary.slug(category) + "/" + CharacterLibrary.slug(name);
  },

  /** The body point an element follows: underwear follows the hips. */
  anchorOf(element: LibraryElement): LibraryAnchor {
    return element.anchor ?? "head";
  },

  /**
   * Read the pixels of frames into rows of letters. Returns null when the
   * frames use more than LIBRARY_MAX_COLORS colors.
   */
  fromFrames(
    frames: Frame[]
  ): Pick<LibraryElement, "legend" | "frames" | "width" | "height"> | null {
    const letterOf: Record<string, string> = {};
    const legend: Record<string, string> = {};
    let count = 0;
    const width = frames[0].getWidth();
    const height = frames[0].getHeight();

    const rows = frames.map((frame) => {
      const lines: string[] = [];
      for (let y = 0; y < height; y++) {
        let line = "";
        for (let x = 0; x < width; x++) {
          const pixel = frame.getPixel(x, y) ?? 0;
          if (((pixel >>> 24) & 0xff) === 0) {
            line += TRANSPARENT_CHAR;
            continue;
          }
          const hex = intToHex(pixel).toUpperCase();
          if (!letterOf[hex]) {
            if (count >= LETTERS.length) {
              return null;
            }
            letterOf[hex] = LETTERS[count++];
            legend[letterOf[hex]] = hex;
          }
          line += letterOf[hex];
        }
        lines.push(line);
      }
      return lines;
    });

    if (count > LIBRARY_MAX_COLORS || rows.some((r) => r === null)) {
      return null;
    }
    return { legend, frames: rows as string[][], width, height };
  },

  /** Paint one image of an element onto a frame, shifted by (dx, dy). */
  drawOnto(
    frame: Frame,
    element: LibraryElement,
    frameIndex: number,
    dx = 0,
    dy = 0
  ): void {
    const rows =
      element.frames[Math.min(frameIndex, element.frames.length - 1)];
    rows.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        const color = element.legend[line[x]];
        if (line[x] !== TRANSPARENT_CHAR && color) {
          frame.setPixel(x + dx, y + dy, color);
        }
      }
    });
  },

  /** A new frame holding one image of the element. */
  toFrame(element: LibraryElement, frameIndex = 0): Frame {
    const frame = new Frame(element.width, element.height);
    CharacterLibrary.drawOnto(frame, element, frameIndex);
    return frame;
  },

  isEmpty(element: Pick<LibraryElement, "frames">): boolean {
    return element.frames.every((rows) =>
      rows.every((line) => /^\.*$/.test(line))
    );
  },

  /**
   * Check an element read from a file: size, row lengths, letters known by
   * the legend, at most 12 colors. Returns an error message, or null.
   */
  validate(element: LibraryElement): string | null {
    if (!element || typeof element.id !== "string" || !element.id) {
      return "missing id";
    }
    if (!element.category || !element.name) {
      return element.id + ": missing category or name";
    }
    if (!Array.isArray(element.frames) || element.frames.length === 0) {
      return element.id + ": no frames";
    }
    if (Object.keys(element.legend ?? {}).length > LIBRARY_MAX_COLORS) {
      return element.id + ": more than " + LIBRARY_MAX_COLORS + " colors";
    }
    for (const rows of element.frames) {
      if (rows.length !== element.height) {
        return element.id + ": wrong number of rows";
      }
      for (const line of rows) {
        if (line.length !== element.width) {
          return element.id + ": wrong row length";
        }
        for (const char of line) {
          if (char !== TRANSPARENT_CHAR && !element.legend[char]) {
            return element.id + ": unknown letter " + char;
          }
        }
      }
    }
    return null;
  },

  /** Same pixels and placement, whatever the letters chosen. */
  isSameDrawing(a: LibraryElement, b: LibraryElement): boolean {
    if (
      a.frames.length !== b.frames.length ||
      JSON.stringify(a.anchors ?? {}) !== JSON.stringify(b.anchors ?? {}) ||
      CharacterLibrary.anchorOf(a) !== CharacterLibrary.anchorOf(b)
    ) {
      return false;
    }
    const color = (el: LibraryElement, char: string) =>
      char === TRANSPARENT_CHAR ? "" : el.legend[char];
    return a.frames.every((rows, f) =>
      rows.every((line, y) =>
        [...line].every(
          (char, x) => color(a, char) === color(b, b.frames[f][y][x])
        )
      )
    );
  }
};

/**
 * Where an element is drawn on top of a body: the body's anchor for the
 * point the element follows. Elements are drawn on the normal body.
 */
export const anchorShift = function (
  body: LibraryElement | undefined,
  element: LibraryElement
): [number, number] {
  if (!body || element.category === BODY_CATEGORY) {
    return [0, 0];
  }
  return body.anchors?.[CharacterLibrary.anchorOf(element)] ?? [0, 0];
};
