import {
  PLANT_SHAPES,
  type PlantShapeId,
  createRandom,
  getPatternDrag,
  getPlantShapePixels
} from "@/utils/PlantShapes";
import { describe, expect, it } from "vitest";

const box = (width: number, height: number) => ({
  x0: 0,
  y0: height - 1,
  x1: width - 1,
  y1: 0
});

const getPixels = (id: PlantShapeId, width: number, height: number, seed = 1) =>
  getPlantShapePixels(id, box(width, height), 1, seed);

describe("Plant shapes", function () {
  it("draws something for any drag, on whole pixels", function () {
    PLANT_SHAPES.forEach(({ id }) => {
      [
        [1, 1],
        [1, 9],
        [9, 1],
        [2, 3],
        [32, 48]
      ].forEach(([width, height]) => {
        const pixels = getPixels(id, width, height);
        expect(pixels.length, `${id} ${width}x${height}`).toBeGreaterThan(0);
        expect(
          pixels.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y))
        ).toBe(true);
      });
    });
  });

  it("reaches both ends of the drag with a leaf or a stem", function () {
    PLANT_SHAPES.filter((shape) => shape.isAlong).forEach(({ id }) => {
      const keys = getPixels(id, 12, 20).map(({ x, y }) => `${x},${y}`);
      expect(keys, id).toContain("0,19");
      expect(keys, id).toContain("11,0");
    });
  });

  it("keeps the other shapes inside the dragged box", function () {
    PLANT_SHAPES.filter((shape) => !shape.isAlong).forEach(({ id }) => {
      getPixels(id, 20, 14).forEach(({ x, y }) => {
        expect(x >= 0 && x < 20 && y >= 0 && y < 14, id).toBe(true);
      });
    });
  });

  it("gives the same bush for the same seed only", function () {
    expect(getPixels("bush", 24, 20, 3)).toEqual(getPixels("bush", 24, 20, 3));
    expect(getPixels("bush", 24, 20, 3)).not.toEqual(
      getPixels("bush", 24, 20, 4)
    );
  });

  it("turns the leaves of a pattern, but keeps flowers upright", function () {
    const random = createRandom(1);
    let previous = 0;
    for (let i = 0; i < 50; i++) {
      const center = { x: 20, y: 20 };
      const leaf = getPatternDrag("leaf", center, 9, previous, random);
      expect(Math.cos(leaf.angle - previous)).toBeLessThan(0.51);
      previous = leaf.angle;
      const { drag } = getPatternDrag("flower", center, 9, 0, random);
      expect(drag.y1).toBeGreaterThan(drag.y0);
      expect(drag.x1 - drag.x0).toBe(drag.y1 - drag.y0);
    }
  });
});
