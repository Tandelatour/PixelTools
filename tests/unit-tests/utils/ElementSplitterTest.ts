import { describe, expect, it } from "vitest";
import { ElementSplitter } from "@/utils/ElementSplitter";
import type { RgbaImage } from "@/utils/PixelArtCleanup";

/** '#' is an opaque red pixel, '.' a transparent one. */
const toImage = function (rows: string[]): RgbaImage {
  const width = rows[0].length;
  const height = rows.length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) => {
    row.split("").forEach((c, x) => {
      if (c === "#") {
        data.set([255, 0, 0, 255], (y * width + x) * 4);
      }
    });
  });
  return { width, height, data };
};

describe("ElementSplitter", () => {
  it("cuts drawings on a regular grid with their whole cell", () => {
    // A 2x2 grid of 4x4 cells, the drawings separated by one empty row only.
    const result = ElementSplitter.split(
      toImage([
        "........",
        ".##..##.",
        "###..###",
        ".##..##.",
        "........",
        ".#....#.",
        "###..###",
        ".#....#."
      ])
    );
    expect(result.grid).toBe(true);
    expect(result.width).toBe(4);
    expect(result.height).toBe(4);
    expect(result.cells.map((c) => [c.x, c.y])).toEqual([
      [0, 0],
      [4, 0],
      [0, 4],
      [4, 4]
    ]);
  });

  it("keeps a detached part inside the box of a drawing with it", () => {
    const result = ElementSplitter.split(
      toImage(["#####", "#...#", "#.#.#", "#...#", "#####"])
    );
    expect(result.cells).toEqual([{ x: 0, y: 0, width: 5, height: 5 }]);
  });

  it("cuts drawings off a grid at the biggest size, standing on their bottom", () => {
    const result = ElementSplitter.split(
      toImage(["#......", "#..#...", "#..#..#"])
    );
    expect(result.grid).toBe(false);
    expect(result.width).toBe(1);
    expect(result.height).toBe(3);
    expect(result.cells).toEqual([
      { x: 0, y: 0, width: 1, height: 3 },
      { x: 3, y: 0, width: 1, height: 3 },
      { x: 6, y: 0, width: 1, height: 3 }
    ]);
  });

  it("finds nothing in a transparent image", () => {
    expect(ElementSplitter.split(toImage(["...", "..."])).cells).toEqual([]);
  });

  it("reads a cell as Piskel colors, transparent outside the image", () => {
    const pixels = ElementSplitter.readCell(toImage(["#."]), {
      x: -1,
      y: 0,
      width: 3,
      height: 1
    });
    expect(Array.from(pixels)).toEqual([0, 0xff0000ff, 0]);
  });
});
