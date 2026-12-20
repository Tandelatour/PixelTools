import { indexLibrary, pieceInView } from "@/model/creator/CharacterCreator";
import type { View } from "@/model/creator/CharacterViews";
import {
  BODY_CATEGORY,
  CharacterLibrary,
  LIBRARY_CATEGORIES,
  LIBRARY_HEIGHT,
  LIBRARY_WIDTH,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "./CharacterLibrary";

/**
 * Sheets of the library to retouch in Procreate: one per category, a row per
 * element and a column per view, each cell the size of an element (32×48).
 * Two cells on the left hold the names, the top row the views.
 */

export const PACK_LABEL_CELLS = 2;
export const PACK_SHEET_FORMAT = "pixeltools-procreate-sheet";

export type PackImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type PackCell = {
  x: number;
  y: number;
  view: View;
  frame: number;
  /** Id and name of the element for that view: "cheveux/courts-cote". */
  id: string;
  name: string;
  frontId: string;
  frontName: string;
  category: string;
  /** False when the view is made by the creator from the front element. */
  drawn: boolean;
};

export type PackLayer = {
  name: string;
  x: number;
  y: number;
  image: PackImage;
};

export type PackSheet = {
  file: string;
  category: string;
  width: number;
  height: number;
  grid: PackImage;
  /** The normal body under each cell, to place the pieces. */
  reference?: PackImage;
  labels: PackImage;
  /** All the elements, flat. */
  elements: PackImage;
  layers: PackLayer[];
  cells: PackCell[];
};

type Column = { view: View; frame: number; label: string };

const COLUMNS: Column[] = [
  { view: "face", frame: 0, label: "Face" },
  { view: "face", frame: 1, label: "Face fermés" },
  { view: "cote", frame: 0, label: "Côté" },
  { view: "cote", frame: 1, label: "Côté fermés" },
  { view: "dos", frame: 0, label: "Dos" },
  { view: "dos", frame: 1, label: "Dos fermés" }
];

/** 3×5 capitals, row by row. */
const FONT: Record<string, string> = {
  A: "010101111101101",
  B: "110101110101110",
  C: "011100100100011",
  D: "110101101101110",
  E: "111100110100111",
  F: "111100110100100",
  G: "011100101101011",
  H: "101101111101101",
  I: "111010010010111",
  J: "001001001101010",
  K: "101101110101101",
  L: "100100100100111",
  M: "101111111101101",
  N: "110101101101101",
  O: "010101101101010",
  P: "110101110100100",
  Q: "010101101110011",
  R: "110101110101101",
  S: "011100010001110",
  T: "111010010010010",
  U: "101101101101111",
  V: "101101101101010",
  W: "101101111111101",
  X: "101101010101101",
  Y: "101101010010010",
  Z: "111001010100111",
  "0": "111101101101111",
  "1": "010110010010111",
  "2": "110001010100111",
  "3": "110001010001110",
  "4": "101101111001001",
  "5": "111100110001110",
  "6": "011100111101111",
  "7": "111001010010010",
  "8": "111101111101111",
  "9": "111101111001110",
  "(": "010100100100010",
  ")": "010001001001010",
  "-": "000000111000000",
  ".": "000000000000010",
  "'": "010010000000000",
  "/": "001001010100100"
};

const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

const wrap = function (text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of plain(text).split(/\s+/).filter(Boolean)) {
    while (word.length > width) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (!line) {
      line = word;
    } else if (line.length + 1 + word.length <= width) {
      line += " " + word;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
};

const newImage = (width: number, height: number): PackImage => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4)
});

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16)
];

const setPixel = function (
  image: PackImage,
  x: number,
  y: number,
  [r, g, b]: [number, number, number],
  a = 255
) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) {
    return;
  }
  const i = (y * image.width + x) * 4;
  image.data[i] = r;
  image.data[i + 1] = g;
  image.data[i + 2] = b;
  image.data[i + 3] = a;
};

const fillRect = function (
  image: PackImage,
  x0: number,
  y0: number,
  w: number,
  h: number,
  color: [number, number, number]
) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      setPixel(image, x, y, color);
    }
  }
};

/** Write a label centered in a box, in 3×5 capitals. */
const label = function (
  image: PackImage,
  x0: number,
  y0: number,
  w: number,
  h: number,
  text: string,
  color: [number, number, number]
) {
  const lines = wrap(text, Math.floor(w / 4)).slice(0, Math.floor(h / 6));
  const top = y0 + Math.max(1, Math.floor((h - lines.length * 6) / 2));
  lines.forEach((line, row) => {
    [...line].forEach((char, i) => {
      const glyph = FONT[char];
      if (!glyph) {
        return;
      }
      for (let k = 0; k < 15; k++) {
        if (glyph[k] === "1") {
          setPixel(
            image,
            x0 + 2 + i * 4 + (k % 3),
            top + row * 6 + Math.floor(k / 3),
            color
          );
        }
      }
    });
  });
};

const draw = function (
  element: LibraryElement,
  frame: number,
  image: PackImage,
  x0: number,
  y0: number
) {
  element.frames[frame]?.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const color = element.legend[line[x]];
      if (line[x] !== TRANSPARENT_CHAR && color) {
        setPixel(image, x0 + x, y0 + y, rgb(color));
      }
    }
  });
};

const NORMAL_BODY_ID = "corps/normal-masculin";
const INK: [number, number, number] = [40, 40, 52];
const TITLE: [number, number, number] = [150, 40, 40];

/** The library's categories in display order, then the user's own. */
const orderedCategories = (elements: LibraryElement[]): string[] => {
  const present = [...new Set(elements.map((element) => element.category))];
  return [
    ...LIBRARY_CATEGORIES.filter((category) => present.includes(category)),
    ...present.filter((category) => !LIBRARY_CATEGORIES.includes(category))
  ];
};

/**
 * Lay out the library, as the creator sees it (with the views it makes
 * from the front elements), on one sheet per category.
 */
export const layoutProcreateSheets = function (
  elements: LibraryElement[]
): PackSheet[] {
  const library = indexLibrary(elements);
  const ids = new Set(elements.map((element) => element.id));
  const normal = library
    .get(CharacterLibrary.slug(BODY_CATEGORY))
    ?.pieces.find((piece) => piece.id === NORMAL_BODY_ID)?.element;
  const normalViews: Partial<Record<View, LibraryElement>> = normal
    ? {
        face: normal,
        cote: pieceInView(library, normal, "cote"),
        dos: pieceInView(library, normal, "dos")
      }
    : {};
  return orderedCategories(elements).map((category, index) => {
    const pieces = library.get(CharacterLibrary.slug(category))?.pieces ?? [];
    const rows = pieces.map((piece) => {
      const views: Partial<Record<View, LibraryElement>> = {
        face: piece.element
      };
      for (const view of ["cote", "dos"] as const) {
        views[view] = pieceInView(library, piece.element, view);
      }
      return { element: piece.element, views };
    });
    const columns = COLUMNS.filter((column) =>
      rows.some(
        (row) => (row.views[column.view]?.frames.length ?? 0) > column.frame
      )
    );
    const cw = LIBRARY_WIDTH;
    const ch = LIBRARY_HEIGHT;
    const width = (PACK_LABEL_CELLS + columns.length) * cw;
    const height = (1 + rows.length) * ch;
    const grid = newImage(width, height);
    for (let r = 0; r <= rows.length; r++) {
      for (let c = 0; c < PACK_LABEL_CELLS + columns.length; c++) {
        const color: [number, number, number] =
          r === 0 || c < PACK_LABEL_CELLS
            ? [236, 232, 224]
            : (r + c) % 2
              ? [250, 248, 244]
              : [232, 236, 242];
        fillRect(grid, c * cw, r * ch, cw, ch, color);
      }
    }
    const labels = newImage(width, height);
    label(labels, 0, 0, PACK_LABEL_CELLS * cw, ch, category, TITLE);
    columns.forEach((column, i) =>
      label(labels, (PACK_LABEL_CELLS + i) * cw, 0, cw, ch, column.label, INK)
    );
    const isBody = category === BODY_CATEGORY;
    const reference = isBody ? undefined : newImage(width, height);
    const flat = newImage(width, height);
    const layers: PackLayer[] = [];
    const cells: PackCell[] = [];
    rows.forEach((row, r) => {
      const y = (r + 1) * ch;
      label(labels, 0, y, PACK_LABEL_CELLS * cw, ch, row.element.name, INK);
      columns.forEach((column, i) => {
        const x = (PACK_LABEL_CELLS + i) * cw;
        const body = normalViews[column.view];
        if (reference && body) {
          draw(body, 0, reference, x, y);
        }
        const seen = row.views[column.view];
        if (!seen || column.frame >= seen.frames.length) {
          return;
        }
        draw(seen, column.frame, flat, x, y);
        const image = newImage(cw, ch);
        draw(seen, column.frame, image, 0, 0);
        layers.push({
          name: row.element.name + " – " + column.label,
          x,
          y,
          image
        });
        cells.push({
          x,
          y,
          view: column.view,
          frame: column.frame,
          id: seen.id,
          name: seen.name,
          frontId: row.element.id,
          frontName: row.element.name,
          category,
          drawn: column.view === "face" || ids.has(seen.id)
        });
      });
    });
    const number = String(index + 1).padStart(2, "0");
    return {
      file: number + "-" + CharacterLibrary.slug(category),
      category,
      width,
      height,
      grid,
      reference,
      labels,
      elements: flat,
      layers,
      cells
    };
  });
};

/** Where every cell sits, to bring a retouched sheet back. */
export type PackIndex = {
  format: string;
  version: number;
  date: string;
  cellWidth: number;
  cellHeight: number;
  sheets: {
    file: string;
    category: string;
    width: number;
    height: number;
    cells: PackCell[];
  }[];
};

export const procreateSheetIndex = (sheets: PackSheet[]): PackIndex => ({
  format: PACK_SHEET_FORMAT,
  version: 1,
  date: new Date().toISOString(),
  cellWidth: LIBRARY_WIDTH,
  cellHeight: LIBRARY_HEIGHT,
  sheets: sheets.map((sheet) => ({
    file: sheet.file + ".png",
    category: sheet.category,
    width: sheet.width,
    height: sheet.height,
    cells: sheet.cells
  }))
});

/** Procreate holds at most 30 colors in a palette. */
export const PROCREATE_PALETTE_SIZE = 30;

const hsb = function (hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let hue = 0;
  if (d) {
    hue =
      max === r
        ? ((g - b) / d) % 6
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
    hue = (hue < 0 ? hue + 6 : hue) / 6;
  }
  return {
    hue,
    saturation: max ? d / max : 0,
    brightness: max,
    alpha: 1,
    colorSpace: 0
  };
};

/** The Swatches.json of a Procreate .swatches file (a zip holding it). */
export const procreateSwatches = (name: string, colors: string[]): string =>
  JSON.stringify([
    {
      name,
      swatches: colors.slice(0, PROCREATE_PALETTE_SIZE).map(hsb)
    }
  ]);

/* ---------- Decors ---------- */

/** Space around and between the decors, and the height of their names. */
export const DECOR_GAP = 8;

export type DecorInput = {
  id: string;
  category: string;
  name: string;
  /** Size once redrawn (32 px a tile). */
  width: number;
  height: number;
  /** The game images, enlarged to that size. */
  models: PackImage[];
  /** The user's drawing, one image per frame, or none yet. */
  drawings: PackImage[] | null;
};

export type DecorCell = {
  x: number;
  y: number;
  width: number;
  height: number;
  id: string;
  name: string;
  category: string;
  frame: number;
  drawn: boolean;
};

export type DecorSheet = {
  file: string;
  category: string;
  width: number;
  height: number;
  grid: PackImage;
  /** The game images, to draw over. */
  models: PackImage;
  labels: PackImage;
  /** One layer per image of each decor: the drawing so far, or empty. */
  layers: PackLayer[];
  cells: DecorCell[];
};

const copyInto = function (
  from: PackImage,
  to: PackImage,
  x0: number,
  y0: number
) {
  for (let y = 0; y < from.height; y++) {
    for (let x = 0; x < from.width; x++) {
      const i = (y * from.width + x) * 4;
      if (from.data[i + 3]) {
        setPixel(
          to,
          x0 + x,
          y0 + y,
          [from.data[i], from.data[i + 1], from.data[i + 2]],
          from.data[i + 3]
        );
      }
    }
  }
};

/** One line of 3×5 capitals, cut at the right edge of the sheet. */
const line = function (
  image: PackImage,
  x0: number,
  y0: number,
  text: string,
  color: [number, number, number]
) {
  [...plain(text)].forEach((char, i) => {
    const glyph = FONT[char];
    if (!glyph) {
      return;
    }
    for (let k = 0; k < 15; k++) {
      if (glyph[k] === "1") {
        setPixel(image, x0 + i * 4 + (k % 3), y0 + Math.floor(k / 3), color);
      }
    }
  });
};

/**
 * Lay out the decors on one sheet per category: each decor on its own row,
 * its images side by side at their redrawn size, its name above them.
 */
export const layoutDecorSheets = function (
  decors: DecorInput[],
  firstNumber = 1
): DecorSheet[] {
  const categories = [...new Set(decors.map((decor) => decor.category))];
  return categories.map((category, index) => {
    const rows = decors
      .filter((decor) => decor.category === category)
      .map((decor) => ({
        decor,
        count: Math.max(decor.models.length, decor.drawings?.length ?? 0)
      }));
    const width = Math.max(
      ...rows.map(
        ({ decor, count }) => DECOR_GAP + count * (decor.width + DECOR_GAP)
      ),
      DECOR_GAP * 2 + 4 * category.length
    );
    const height =
      DECOR_GAP * 2 +
      rows.reduce(
        (sum, { decor }) => sum + DECOR_GAP + decor.height + DECOR_GAP,
        0
      );
    const grid = newImage(width, height);
    fillRect(grid, 0, 0, width, height, [236, 232, 224]);
    const models = newImage(width, height);
    const labels = newImage(width, height);
    line(labels, DECOR_GAP, 2, category, TITLE);
    const layers: PackLayer[] = [];
    const cells: DecorCell[] = [];
    let y = DECOR_GAP * 2;
    for (const { decor, count } of rows) {
      line(
        labels,
        DECOR_GAP,
        y + 1,
        decor.name + " " + decor.width + "X" + decor.height,
        INK
      );
      y += DECOR_GAP;
      for (let i = 0; i < count; i++) {
        const x = DECOR_GAP + i * (decor.width + DECOR_GAP);
        // A tile-sized checker shows the 32 px grid.
        for (let ty = 0; ty < decor.height; ty += LIBRARY_WIDTH) {
          for (let tx = 0; tx < decor.width; tx += LIBRARY_WIDTH) {
            const even = (tx / LIBRARY_WIDTH + ty / LIBRARY_WIDTH) % 2 === 0;
            fillRect(
              grid,
              x + tx,
              y + ty,
              Math.min(LIBRARY_WIDTH, decor.width - tx),
              Math.min(LIBRARY_WIDTH, decor.height - ty),
              even ? [250, 248, 244] : [232, 236, 242]
            );
          }
        }
        const model = decor.models[Math.min(i, decor.models.length - 1)];
        if (model) {
          copyInto(model, models, x, y);
        }
        const drawn = decor.drawings?.[i];
        const usable =
          drawn && drawn.width === decor.width && drawn.height === decor.height;
        const image = newImage(decor.width, decor.height);
        if (usable) {
          copyInto(drawn, image, 0, 0);
        }
        layers.push({
          name:
            decor.name + (count > 1 ? " – image " + (i + 1) : "") + " (dessin)",
          x,
          y,
          image
        });
        cells.push({
          x,
          y,
          width: decor.width,
          height: decor.height,
          id: decor.id,
          name: decor.name,
          category,
          frame: i,
          drawn: Boolean(usable)
        });
      }
      y += decor.height + DECOR_GAP;
    }
    const number = String(firstNumber + index).padStart(2, "0");
    return {
      file: number + "-decors-" + CharacterLibrary.slug(category),
      category,
      width,
      height,
      grid,
      models,
      labels,
      layers,
      cells
    };
  });
};
