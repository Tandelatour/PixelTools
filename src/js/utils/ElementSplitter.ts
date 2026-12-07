import type { Box, RgbaImage } from "@/utils/PixelArtCleanup";

/**
 * Finds the separate drawings of an image, such as the sprites of a sheet,
 * so each one can become its own frame or layer.
 *
 * A drawing is a group of touching visible pixels (corners count). A group
 * inside the box of another one, or crossing it, belongs to it. When the
 * drawings sit on a regular grid that divides the image, each one is cut with
 * its whole grid cell, so they keep their place in the cell, which matters
 * for animations. Otherwise all are cut at the size of the biggest one,
 * centered and standing on their bottom.
 */

export type SplitResult = {
  /** The areas to cut, all the same size, in reading order. */
  cells: Box[];
  width: number;
  height: number;
  /** The drawings sit on a regular grid of the image. */
  grid: boolean;
};

const isVisible = function (image: RgbaImage, index: number): boolean {
  return image.data[index * 4 + 3] > 0;
};

/** The boxes of the groups of touching visible pixels. */
const findGroups = function (image: RgbaImage): Box[] {
  const { width, height } = image;
  const seen = new Uint8Array(width * height);
  const boxes: Box[] = [];
  const stack: number[] = [];
  for (let start = 0; start < width * height; start++) {
    if (seen[start] || !isVisible(image, start)) {
      continue;
    }
    seen[start] = 1;
    stack.push(start);
    let left = width;
    let top = height;
    let right = -1;
    let bottom = -1;
    while (stack.length) {
      const index = stack.pop() as number;
      const x = index % width;
      const y = (index - x) / width;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            continue;
          }
          const next = ny * width + nx;
          if (!seen[next] && isVisible(image, next)) {
            seen[next] = 1;
            stack.push(next);
          }
        }
      }
    }
    boxes.push({
      x: left,
      y: top,
      width: right - left + 1,
      height: bottom - top + 1
    });
  }
  return boxes;
};

const overlaps = function (a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
};

const union = function (a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y
  };
};

/** Groups whose boxes cross are one drawing, until no boxes cross. */
const mergeOverlapping = function (boxes: Box[]): Box[] {
  const result = boxes.slice();
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < result.length && !merged; i++) {
      for (let j = i + 1; j < result.length; j++) {
        if (overlaps(result[i], result[j])) {
          result[i] = union(result[i], result[j]);
          result.splice(j, 1);
          merged = true;
          break;
        }
      }
    }
  }
  return result;
};

/**
 * Splits [start, start + size) ranges into bands: ranges that cross each
 * other, directly or through others, share a band. Returns the band of each
 * range, bands numbered from the lowest.
 */
const toBands = function (ranges: { start: number; size: number }[]): number[] {
  const order = ranges
    .map((_r, i) => i)
    .sort((a, b) => ranges[a].start - ranges[b].start);
  const bands: number[] = new Array(ranges.length);
  let band = -1;
  let end = -Infinity;
  for (const i of order) {
    if (ranges[i].start >= end) {
      band++;
    }
    end = Math.max(end, ranges[i].start + ranges[i].size);
    bands[i] = band;
  }
  return bands;
};

/** Reading order: by row of drawings, then left to right. */
const sortByReadingOrder = function (boxes: Box[]): Box[] {
  const rows = toBands(boxes.map((b) => ({ start: b.y, size: b.height })));
  return boxes
    .map((box, i) => ({ box, row: rows[i] }))
    .sort((a, b) => a.row - b.row || a.box.x - b.box.x)
    .map((item) => item.box);
};

/** The grid cells holding the drawings, or null without a regular grid. */
const findGridCells = function (
  boxes: Box[],
  width: number,
  height: number
): SplitResult | null {
  const rowCount =
    Math.max(...toBands(boxes.map((b) => ({ start: b.y, size: b.height })))) +
    1;
  const columnCount =
    Math.max(...toBands(boxes.map((b) => ({ start: b.x, size: b.width })))) + 1;
  if (width % columnCount !== 0 || height % rowCount !== 0) {
    return null;
  }
  const cellWidth = width / columnCount;
  const cellHeight = height / rowCount;
  const cells: Box[] = [];
  const used = new Set<number>();
  for (const box of sortByReadingOrder(boxes)) {
    const column = Math.floor(box.x / cellWidth);
    const row = Math.floor(box.y / cellHeight);
    const fits =
      Math.floor((box.x + box.width - 1) / cellWidth) === column &&
      Math.floor((box.y + box.height - 1) / cellHeight) === row;
    if (!fits) {
      return null;
    }
    // Two drawings of one cell, such as a sprite and its spark, stay together.
    const key = row * columnCount + column;
    if (!used.has(key)) {
      used.add(key);
      cells.push({
        x: column * cellWidth,
        y: row * cellHeight,
        width: cellWidth,
        height: cellHeight
      });
    }
  }
  // Cells in reading order of the grid, whatever the drawings' heights.
  cells.sort((a, b) => a.y - b.y || a.x - b.x);
  return { cells, width: cellWidth, height: cellHeight, grid: true };
};

export const ElementSplitter = {
  split(image: RgbaImage): SplitResult {
    const boxes = mergeOverlapping(findGroups(image));
    if (boxes.length === 0) {
      return { cells: [], width: 0, height: 0, grid: false };
    }
    const grid = findGridCells(boxes, image.width, image.height);
    if (grid) {
      return grid;
    }
    const width = Math.max(...boxes.map((b) => b.width));
    const height = Math.max(...boxes.map((b) => b.height));
    const cells = sortByReadingOrder(boxes).map((box) => ({
      x: box.x - Math.floor((width - box.width) / 2),
      y: box.y + box.height - height,
      width,
      height
    }));
    return { cells, width, height, grid: false };
  },

  /**
   * The pixels of a cell as Piskel colors (ABGR integers), row by row, 0 for
   * transparent and outside the image.
   */
  readCell(image: RgbaImage, cell: Box): Uint32Array {
    const pixels = new Uint32Array(cell.width * cell.height);
    for (let row = 0; row < cell.height; row++) {
      for (let col = 0; col < cell.width; col++) {
        const x = cell.x + col;
        const y = cell.y + row;
        if (x < 0 || y < 0 || x >= image.width || y >= image.height) {
          continue;
        }
        const i = (y * image.width + x) * 4;
        const alpha = image.data[i + 3];
        if (alpha > 0) {
          pixels[row * cell.width + col] =
            ((alpha << 24) |
              (image.data[i + 2] << 16) |
              (image.data[i + 1] << 8) |
              image.data[i]) >>>
            0;
        }
      }
    }
    return pixels;
  }
};
