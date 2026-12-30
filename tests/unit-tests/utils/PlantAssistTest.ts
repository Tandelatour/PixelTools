import {
  type BranchPoint,
  getBranchPixels,
  graftBranch
} from "@/utils/BranchBrush";
import { type FillMaterial, getContourFill } from "@/utils/ContourFill";
import { describe, expect, it } from "vitest";

const LINE: BranchPoint[] = Array.from({ length: 30 }, (_, i) => ({
  x: 20,
  y: 50 - i
}));
const SQUARE: BranchPoint[] = [
  { x: 5, y: 5 },
  { x: 40, y: 5 },
  { x: 40, y: 40 },
  { x: 5, y: 40 }
];

const MATERIALS: FillMaterial[] = ["masses", "leaves", "grass", "wood", "rock"];

describe("Plant drawing assistant", function () {
  it("makes a branch that gets thinner, lit on its left", function () {
    const pixels = getBranchPixels(LINE, 9, 1);
    const getWidth = (row: number) =>
      pixels.filter(({ y, isOutline }) => y === row && !isOutline).length;
    expect(getWidth(47)).toBeGreaterThanOrEqual(8);
    expect(getWidth(23)).toBeLessThan(getWidth(47) - 2);
    const row = pixels.filter((p) => p.y === 45 && !p.isOutline);
    row.sort((a, b) => a.x - b.x);
    expect(row[2].shade).toBeGreaterThan(row[row.length - 1].shade);
  });

  it("gives roots to a trunk, not to a branch on it", function () {
    const getFootWidth = (isGrafted: boolean) =>
      getBranchPixels(LINE, 9, 1, isGrafted).filter(({ y }) => y === 49).length;
    expect(getFootWidth(false)).toBeGreaterThan(getFootWidth(true) + 3);
  });

  it("accepts a simple click", function () {
    expect(getBranchPixels([{ x: 3, y: 3 }], 6, 1).length).toBeGreaterThan(0);
    MATERIALS.forEach((material) => {
      const dot = getContourFill([{ x: 3, y: 3 }], material, 6, 1, false);
      expect(dot.length, material).toBeLessThan(80);
    });
  });

  it("shades the foliage around what stands in front of it", function () {
    const fill = (isCovered: (x: number, y: number) => boolean) =>
      getContourFill(SQUARE, "masses", 6, 1, false, isCovered).filter(
        ({ x, y, shade }) => shade === 0 && y > 7 && y < 20 && x > 7 && x < 38
      ).length;
    expect(fill(() => false)).toBe(0);
    expect(fill((x, y) => x === 20 && y > 12)).toBeGreaterThan(10);
  });

  it("does not cut the trunk where a branch starts", function () {
    const pixels = getBranchPixels(LINE, 6, 1);
    const grafted = graftBranch(pixels, 6, () => "bark");
    expect(grafted.some((p) => p.isOutline && p.distance < 8)).toBe(false);
    expect(graftBranch(pixels, 6, () => "other")).toEqual(pixels);
  });

  it("uses the chosen number of shades, one level at a time", function () {
    [3, 4, 5, 6].forEach((count) => {
      const pixels = getContourFill(
        SQUARE,
        "masses",
        6,
        1,
        false,
        undefined,
        count
      );
      const levels = new Set(pixels.map(({ shade }) => shade));
      expect(Math.min(...levels)).toBe(-1);
      expect(levels.size).toBe(count + 1);
    });
  });

  it("fills a contour, lighter at the top left", function () {
    MATERIALS.filter((material) => material !== "grass").forEach((material) => {
      const inside = getContourFill(SQUARE, material, 6, 1, false).filter(
        ({ x, y }) => x > 7 && x < 38 && y > 7 && y < 38
      );
      expect(inside.length, material).toBe(900);
      const getShade = (isLit: boolean) => {
        const side = inside.filter(({ x, y }) =>
          isLit ? x + y < 32 : x + y > 58
        );
        return side.reduce((sum, { shade }) => sum + shade, 0) / side.length;
      };
      expect(getShade(true), material).toBeGreaterThan(getShade(false) + 0.5);
    });
  });
});
