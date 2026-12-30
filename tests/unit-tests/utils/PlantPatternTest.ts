import {
  type PatternOptions,
  type PatternPoint,
  addPatternPoints,
  getPatternPixels
} from "@/utils/PlantPattern";
import { PLANT_SHAPES, createRandom } from "@/utils/PlantShapes";
import { describe, expect, it } from "vitest";

const OPTIONS: PatternOptions = {
  shape: "leaf",
  size: 6,
  seed: 1,
  isMixed: false,
  isSparse: false
};

/** Paints a 40 pixels wide square. */
function paint(options: PatternOptions) {
  const points: PatternPoint[] = [];
  const random = createRandom(options.seed);
  for (let y = 0; y < 40; y += 4) {
    for (let x = 0; x < 40; x += 3) {
      addPatternPoints(points, { x, y }, options, random);
    }
  }
  return getPatternPixels(points, options);
}

describe("Plant pattern", function () {
  it("draws every shape at every size", function () {
    PLANT_SHAPES.forEach(({ id }) => {
      [4, 6, 9, 14].forEach((size) => {
        const pixels = paint({ ...OPTIONS, shape: id, size });
        expect(pixels.length, id).toBeGreaterThan(0);
        expect(
          pixels.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y))
        ).toBe(true);
      });
    });
  });

  it("fills the painted area, unless it is sparse", function () {
    const count = (isSparse: boolean) =>
      paint({ ...OPTIONS, isSparse }).filter(
        ({ x, y }) => x >= 5 && x < 35 && y >= 5 && y < 35
      ).length;
    expect(count(false)).toBeGreaterThan(890);
    expect(count(true)).toBeLessThan(600);
  });

  it("is lighter at the top left than at the bottom right", function () {
    const pixels = paint(OPTIONS);
    const getShade = (isLit: boolean) => {
      const side = pixels.filter(({ x, y }) =>
        isLit ? x + y < 25 : x + y > 53
      );
      return side.reduce((sum, { shade }) => sum + shade, 0) / side.length;
    };
    expect(getShade(true)).toBeGreaterThan(getShade(false) + 0.5);
  });

  it("uses the second color only when asked", function () {
    const hasSecond = (isMixed: boolean) =>
      paint({ ...OPTIONS, isMixed }).some(({ color }) => color === "second");
    expect(hasSecond(false)).toBe(false);
    expect(hasSecond(true)).toBe(true);
  });
});
