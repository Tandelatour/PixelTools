import { DecorDatabase } from "@/database/DecorDatabase";
import { Frame } from "@/model/Frame";
import {
  DECOR_CATEGORIES,
  type DecorDrawing,
  DecorLibrary,
  type DecorSource,
  DRAWING_LAYER_NAME,
  MODEL_LAYER_NAME
} from "@/model/library/DecorLibrary";
import { DECOR_SOURCES } from "@/model/library/DecorLibraryDefaults";
import { MAP_GROUNDS, MAP_PLACES } from "@/model/library/MapLegend";
import { createDecorPiskel } from "@/model/library/DecorPiskel";
import {
  DECOR_PALETTE,
  DecorLibraryService,
  frameToDataUrl,
  loadFrames
} from "@/service/DecorLibraryService";
import { COSYRPG_OLD_TO_V4 } from "@/service/palette/CosyRpgPaletteV4";
import { describe, expect, it } from "vitest";

const RED = "#ff0000";

const source = (ppu: number, frames = 1): DecorSource => ({
  id: "essai/carre",
  category: "Essai",
  name: "Carré",
  ppu,
  width: 2,
  height: 3,
  frames: new Array(frames).fill("")
});

/** The database, in memory. */
class MemoryDatabase extends DecorDatabase {
  store = new Map<string, DecorDrawing>();

  init(): Promise<void> {
    return Promise.resolve();
  }

  list(): Promise<DecorDrawing[]> {
    return Promise.resolve([...this.store.values()]);
  }

  put(drawing: DecorDrawing): Promise<IDBValidKey> {
    this.store.set(drawing.id, structuredClone(drawing));
    return Promise.resolve(drawing.id);
  }

  delete(id: string): Promise<undefined> {
    this.store.delete(id);
    return Promise.resolve(undefined);
  }
}

describe("Decor library", () => {
  it("provides the game's decors, in known categories, with unique ids", () => {
    expect(DECOR_SOURCES.length).toBeGreaterThan(40);
    const ids = DECOR_SOURCES.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    DECOR_SOURCES.forEach((decor) => {
      expect(DECOR_CATEGORIES).toContain(decor.category);
      expect(decor.frames.length).toBeGreaterThan(0);
      decor.frames.forEach((url) =>
        expect(url.startsWith("data:image/png;base64,")).toBe(true)
      );
    });
  });

  it("keeps the size in tiles at 32 px a tile", () => {
    expect(DecorLibrary.targetSize(source(16))).toEqual({
      width: 4,
      height: 6
    });
    expect(DecorLibrary.targetSize(source(32))).toEqual({
      width: 2,
      height: 3
    });
  });

  it("reads a provided decor at its size", async () => {
    const tent = DECOR_SOURCES.find((d) => d.id === "campement/tente");
    if (!tent) {
      throw new Error("missing campement/tente");
    }
    const [frame] = await loadFrames(tent.frames);
    expect(frame.getWidth()).toBe(tent.width);
    expect(frame.getHeight()).toBe(tent.height);
  });

  it("opens a decor over its enlarged, locked model", () => {
    const image = new Frame(2, 3);
    image.setPixel(1, 0, RED);
    const piskel = createDecorPiskel(source(16, 2), [image, image], null);
    expect(piskel.getWidth()).toBe(4);
    expect(piskel.getHeight()).toBe(6);
    const [model, drawing] = piskel.getLayers();
    expect(model.getName()).toBe(MODEL_LAYER_NAME);
    expect(model.isLocked()).toBe(true);
    expect(drawing.getName()).toBe(DRAWING_LAYER_NAME);
    expect(model.getFrames().length).toBe(2);
    expect(drawing.getFrames().length).toBe(2);
    const big = model.getFrameAt(0);
    expect(big.getPixel(2, 0)).toBe(image.getPixel(1, 0));
    expect(big.getPixel(3, 1)).toBe(image.getPixel(1, 0));
    expect(big.getPixel(1, 0)).toBe(image.getPixel(0, 0));
  });

  it("opens a map as an enlarged copy of its model", () => {
    const image = new Frame(2, 3);
    image.setPixel(1, 0, RED);
    const map = { ...source(32), map: 4 };
    const [, drawing] = createDecorPiskel(map, [image], null).getLayers();
    expect(drawing.getFrameAt(0).getWidth()).toBe(8);
    expect(drawing.getFrameAt(0).getHeight()).toBe(12);
    expect(drawing.getFrameAt(0).getPixel(7, 3)).toBe(image.getPixel(1, 0));
    expect(drawing.getFrameAt(0).getPixel(3, 3)).toBe(image.getPixel(0, 0));
    const [, redrawn] = createDecorPiskel(
      map,
      [image],
      [new Frame(8, 12)]
    ).getLayers();
    expect(redrawn.getFrameAt(0).getPixel(7, 3)).not.toBe(image.getPixel(1, 0));
  });

  it("keeps the new size of a map made smaller", () => {
    const small = new Frame(1, 2);
    small.setPixel(0, 1, RED);
    const piskel = createDecorPiskel(
      { ...source(32), map: 4 },
      [new Frame(2, 3)],
      [small]
    );
    expect(piskel.getWidth()).toBe(1);
    expect(piskel.getHeight()).toBe(2);
    const drawing = piskel.getLayers()[1].getFrameAt(0);
    expect(drawing.getPixel(0, 1)).toBe(small.getPixel(0, 1));
  });

  it("provides maps drawn only with the colors of the legend", async () => {
    const colors = [...MAP_GROUNDS, ...MAP_PLACES].map((c) => c.color);
    expect(new Set(colors).size).toBe(colors.length);
    const legend = new Frame(colors.length + 1, 1);
    colors.forEach((color, i) => legend.setPixel(i, 0, color));
    const known = new Set(Array.from(legend.pixels));
    const maps = DECOR_SOURCES.filter((d) => d.map);
    expect(maps.map((d) => d.id)).toContain("cartes/tutoriel");
    for (const map of maps) {
      const [frame] = await loadFrames(map.frames);
      expect(Array.from(frame.pixels).every((p) => known.has(p))).toBe(true);
    }
  });

  it("saves, lists and forgets a drawing", async () => {
    const tent = DECOR_SOURCES[0];
    const service = new DecorLibraryService(new MemoryDatabase());
    expect((await service.get(tent.id))?.status).toBe("todo");
    const { width, height } = DecorLibrary.targetSize(tent);
    const frame = new Frame(width, height);
    frame.setPixel(0, 0, RED);
    await service.save(tent.id, [frame]);
    const saved = await service.get(tent.id);
    expect(saved?.status).toBe("done");
    expect(saved?.drawing?.width).toBe(width);
    const [back] = await loadFrames(saved?.drawing?.frames ?? []);
    expect(back.getPixel(0, 0)).toBe(frame.getPixel(0, 0));
    await service.remove(tent.id);
    expect((await service.get(tent.id))?.status).toBe("todo");
  });

  it("brings drawings saved in CosyRPG V2 over to V4", async () => {
    const tent = DECOR_SOURCES[0];
    const database = new MemoryDatabase();
    const frame = new Frame(2, 1);
    frame.setPixel(0, 0, "#62D8FE");
    frame.setPixel(1, 0, RED);
    database.store.set(tent.id, {
      id: tent.id,
      width: 2,
      height: 1,
      frames: [frameToDataUrl(frame)],
      date: "2026-12-20T00:00:00.000Z"
    });
    const service = new DecorLibraryService(database);
    const saved = await service.get(tent.id);
    expect(database.store.get(tent.id)?.palette).toBe(DECOR_PALETTE);
    const [back] = await loadFrames(saved?.drawing?.frames ?? []);
    const expected = new Frame(1, 1);
    expected.setPixel(0, 0, COSYRPG_OLD_TO_V4["#62D8FE"]);
    expect(back.getPixel(0, 0)).toBe(expected.getPixel(0, 0));
    expect(back.getPixel(1, 0)).toBe(frame.getPixel(1, 0));
  });
});
