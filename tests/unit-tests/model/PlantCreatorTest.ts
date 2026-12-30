import {
  PLANT_MODELS,
  PLANT_SIZES,
  createPlantPiskel,
  drawPlant,
  fixPlant,
  getPlantSize,
  pickModel
} from "@/model/plant/PlantCreator";
import { describe, expect, it } from "vitest";

const LAYERS = { shadow: "s", leaf: "l", bark: "b", detail: "d" };

describe("Plant creator", function () {
  it("draws every model at every size, with room for its outline", function () {
    PLANT_MODELS.forEach((model) => {
      PLANT_SIZES.forEach(({ id }) => {
        [1, 2, 3].forEach((seed) => {
          const state = {
            ...pickModel({ size: id, shadow: "no" }, model),
            seed
          };
          const [width, height] = getPlantSize(state);
          const pixels = drawPlant(state);
          expect(pixels.length).toBeGreaterThan(width * height * 0.2);
          expect(pixels.every(({ color }) => !!color)).toBe(true);
          // Only the outline may touch the edges: nothing is cut.
          const cut = pixels.filter(
            ({ x, y, shade }) =>
              shade > 0 && (!x || !y || x === width - 1 || y === height - 1)
          );
          expect(cut.length, `${model.id} ${id} ${seed}`).toBe(0);
        });
      });
    });
  });

  it("gives the same plant for the same seed only", function () {
    const state = pickModel({ size: "medium", shadow: "yes" }, PLANT_MODELS[0]);
    expect(drawPlant(state)).toEqual(drawPlant(state));
    expect(drawPlant(state)).not.toEqual(drawPlant({ ...state, seed: 99 }));
  });

  it("makes one layer per part", function () {
    const getLayers = (id: string) => {
      const model = PLANT_MODELS.find((m) => m.id === id) || PLANT_MODELS[0];
      const state = pickModel({ size: "medium", shadow: "yes" }, model);
      return createPlantPiskel(state, id, LAYERS)
        .getLayers()
        .map((layer) => layer.getName());
    };
    expect(getLayers("apple")).toEqual(["s", "l", "b", "d"]);
    expect(getLayers("bush")).toEqual(["s", "l"]);
  });

  it("repairs a saved plant", function () {
    const plant = fixPlant({ model: "fir", leaf: "nope", size: "large" });
    expect(plant.leaf).toBe("forest");
    expect(plant.size).toBe("large");
    expect(fixPlant({ model: "unknown" }).model).toBe("oak");
  });
});
