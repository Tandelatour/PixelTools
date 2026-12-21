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
import {
  DECOR_DRAWINGS,
  DECOR_SOURCES
} from "@/model/library/DecorLibraryDefaults";
import { createDecorPiskel } from "@/model/library/DecorPiskel";
import { DecorLibraryService, loadFrames } from "@/service/DecorLibraryService";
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

  it("saves, lists and forgets a drawing", async () => {
    const tent = DECOR_SOURCES[0];
    const service = new DecorLibraryService(
      new MemoryDatabase(),
      DECOR_SOURCES,
      []
    );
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

  it("provides the water already redrawn, under the user's own drawing", async () => {
    const service = new DecorLibraryService(new MemoryDatabase());
    const ripples = await service.get("eau/ondulations");
    expect(ripples?.status).toBe("done");
    expect(ripples?.drawing?.frames.length).toBe(17);
    expect((await service.get("eau/eau-unie"))?.drawing?.frames.length).toBe(7);
    DECOR_DRAWINGS.forEach((drawing) => {
      const source = DECOR_SOURCES.find((d) => d.id === drawing.id);
      expect(source && DecorLibrary.targetSize(source)).toEqual({
        width: drawing.width,
        height: drawing.height
      });
    });
    const own = new Frame(32, 32);
    own.setPixel(0, 0, RED);
    await service.save("eau/ondulations", [own]);
    expect((await service.get("eau/ondulations"))?.drawing?.frames.length).toBe(
      1
    );
    await service.remove("eau/ondulations");
    expect((await service.get("eau/ondulations"))?.drawing?.frames.length).toBe(
      17
    );
  });
});
