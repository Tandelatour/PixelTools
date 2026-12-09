import type { LibraryEntry } from "./CharacterLibrary";

export type SheetRect = { x: number; y: number; w: number; h: number };

export type SheetElement = {
  id: string;
  category: string;
  name: string;
  status: LibraryEntry["status"];
  anchor?: LibraryEntry["anchor"];
  anchors?: LibraryEntry["anchors"];
  /** Where each image of the element sits on the sheet. */
  frames: SheetRect[];
};

export type LibrarySheet = {
  image: string;
  width: number;
  height: number;
  cellWidth: number;
  cellHeight: number;
  /** Category of each row, top to bottom. */
  rows: string[];
  elements: SheetElement[];
};

/**
 * Lay out a library on one image: a row per category, in the given order,
 * and a cell per image of each element (eyes take two cells: open, closed).
 */
export const layoutLibrarySheet = function (
  entries: LibraryEntry[],
  image: string
): LibrarySheet {
  const cellWidth = Math.max(1, ...entries.map((entry) => entry.width));
  const cellHeight = Math.max(1, ...entries.map((entry) => entry.height));
  const rows = [...new Set(entries.map((entry) => entry.category))];
  let columns = 1;
  const elements: SheetElement[] = [];
  rows.forEach((category, row) => {
    let column = 0;
    entries
      .filter((entry) => entry.category === category)
      .forEach((entry) => {
        const frames = entry.frames.map(() => ({
          x: column++ * cellWidth,
          y: row * cellHeight,
          w: entry.width,
          h: entry.height
        }));
        const element: SheetElement = {
          id: entry.id,
          category: entry.category,
          name: entry.name,
          status: entry.status,
          frames
        };
        if (entry.anchor) {
          element.anchor = entry.anchor;
        }
        if (entry.anchors) {
          element.anchors = entry.anchors;
        }
        elements.push(element);
      });
    columns = Math.max(columns, column);
  });
  return {
    image,
    width: columns * cellWidth,
    height: Math.max(1, rows.length) * cellHeight,
    cellWidth,
    cellHeight,
    rows,
    elements
  };
};
