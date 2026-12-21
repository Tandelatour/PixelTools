import { LibraryDatabase } from "@/database/LibraryDatabase";
import type { LibraryElement } from "@/model/library/CharacterLibrary";
import {
  CHARACTER_ROLE_COLORS,
  getDefaultElements,
  getDrawnOrigins
} from "@/model/library/CharacterLibraryDefaults";
import { CharacterLibraryService } from "@/service/CharacterLibraryService";
import { COSYRPG_OLD_TO_V4 } from "@/service/palette/CosyRpgPaletteV4";
import { beforeEach, describe, expect, it } from "vitest";

const original = (id: string): LibraryElement => {
  const element = getDefaultElements().find((el) => el.id === id);
  if (!element) {
    throw new Error("missing " + id);
  }
  return element;
};

/** The database, in memory. */
class MemoryDatabase extends LibraryDatabase {
  store = new Map<string, LibraryElement>();

  init(): Promise<void> {
    return Promise.resolve();
  }

  list(): Promise<LibraryElement[]> {
    return Promise.resolve([...this.store.values()]);
  }

  put(el: LibraryElement): Promise<IDBValidKey> {
    this.store.set(el.id, structuredClone(el));
    return Promise.resolve(el.id);
  }

  delete(id: string): Promise<undefined> {
    this.store.delete(id);
    return Promise.resolve(undefined);
  }
}

const memoryDatabase = (): MemoryDatabase => new MemoryDatabase();

const retouched = (): LibraryElement => {
  const hair = structuredClone(original("cheveux/courts"));
  hair.frames[0][0] = "a" + hair.frames[0][0].slice(1);
  hair.legend.a = "#2E1816";
  return hair;
};

const mouth: LibraryElement = {
  id: "bouches-rigolotes/langue",
  category: "Bouches rigolotes",
  name: "Langue",
  width: 32,
  height: 48,
  legend: { b: "#FF0000" },
  frames: [
    Array.from({ length: 48 }, (_, y) => (y === 16 ? "b" : ".").padEnd(32, "."))
  ]
};

describe("Character library service", () => {
  let database: MemoryDatabase;
  let service: CharacterLibraryService;

  beforeEach(() => {
    database = memoryDatabase();
    service = new CharacterLibraryService(database);
  });

  it("lists the provided elements as original", async () => {
    const entries = await service.list();
    expect(entries.length).toBe(getDefaultElements().length);
    expect(entries.every((entry) => entry.status === "original")).toBe(true);
    expect(entries[0].category).toBe("Corps");
  });

  it("marks retouched and new elements", async () => {
    await service.save(retouched());
    await service.save(mouth);
    const entries = await service.list();
    expect(entries.find((e) => e.id === "cheveux/courts")?.status).toBe(
      "modified"
    );
    expect(entries[entries.length - 1]?.id).toBe(mouth.id);
    expect(entries[entries.length - 1]?.status).toBe("new");
    expect(await service.categories()).toContain("Bouches rigolotes");
  });

  it("keeps an untouched element original", async () => {
    await service.save(structuredClone(original("cheveux/courts")));
    expect(database.store.size).toBe(0);
  });

  it("resets a retouched element to the original", async () => {
    await service.save(retouched());
    await service.remove("cheveux/courts");
    expect((await service.get("cheveux/courts"))?.status).toBe("original");
  });

  it("exports and imports the same library", async () => {
    await service.save(retouched());
    await service.save(mouth);
    const exported = JSON.stringify(await service.exportLibrary());

    const other = new CharacterLibraryService(memoryDatabase());
    expect(await other.importLibrary(exported)).toBe(2);
    expect(await other.list()).toEqual(await service.list());
  });

  it("refuses a file that is not a library", async () => {
    await expect(service.importLibrary("{}")).rejects.toThrow(
      "This file is not a character library."
    );
    const broken = JSON.stringify({
      format: "pixeltools-character-library",
      version: 1,
      elements: [{ ...mouth, frames: [["b"]] }]
    });
    await expect(service.importLibrary(broken)).rejects.toThrow(
      "Invalid element"
    );
    expect(database.store.size).toBe(0);
  });

  it("duplicates an element as a new one", async () => {
    const copy = await service.duplicate("cheveux/courts");
    expect(copy.name).toBe("Courts copie");
    expect(copy.id).toBe("cheveux/courts-copie");
    expect((await service.get(copy.id))?.status).toBe("new");
    expect((await service.get("cheveux/courts"))?.status).toBe("original");
    const second = await service.duplicate("cheveux/courts");
    expect(second.name).toBe("Courts copie 2");
  });

  it("recolors elements saved with the old colors, drops old bodies", async () => {
    const oldBody = structuredClone(original("corps/gobelin-masculin"));
    oldBody.legend = { ...oldBody.legend, a: "#2E1816" };
    oldBody.anchors = { head: [0, 4], hips: [0, 2] };
    database.store.set(oldBody.id, oldBody);
    const hair = retouched();
    database.store.set(hair.id, hair);
    const oldMouth = { ...structuredClone(mouth), legend: { b: "#96504A" } };
    database.store.set(oldMouth.id, oldMouth);

    const entries = await service.list();
    expect(database.store.has("corps/gobelin-masculin")).toBe(false);
    expect(entries.find((e) => e.id === "corps/gobelin-masculin")?.status).toBe(
      "original"
    );
    expect(database.store.get("cheveux/courts")?.legend.a).toBe("#030408");
    expect(database.store.get(mouth.id)?.legend.b).toBe(
      CHARACTER_ROLE_COLORS.p
    );
  });

  it("brings elements saved in CosyRPG V2 over to V4, keeping bodies", async () => {
    const body = structuredClone(original("corps/gobelin-masculin"));
    body.legend = { ...body.legend, u: "#FFCCB7" };
    body.anchors = { head: [0, 4], hips: [0, 2] };
    database.store.set(body.id, body);
    const v2Mouth = {
      ...structuredClone(mouth),
      legend: { b: "#856357", c: "#62D8FE", d: "#087B97" }
    };
    database.store.set(v2Mouth.id, v2Mouth);

    await service.list();
    expect(database.store.get(body.id)?.legend.u).toBe(CHARACTER_ROLE_COLORS.u);
    expect(database.store.get(mouth.id)?.legend).toEqual({
      b: CHARACTER_ROLE_COLORS.p,
      c: COSYRPG_OLD_TO_V4["#62D8FE"],
      d: COSYRPG_OLD_TO_V4["#087B97"]
    });
  });

  it("drops the browser copies of the pieces drawn for the library", async () => {
    const drawn = (from: string): LibraryElement => {
      const origin = getDrawnOrigins().find((o) => o.from === from);
      if (!origin) {
        throw new Error("missing " + from);
      }
      return { ...structuredClone(origin.drawing), id: from };
    };
    database.store.set("cheveux/courts", drawn("cheveux/courts"));
    database.store.set("cheveux/longs-copie", drawn("cheveux/longs-copie"));
    // The beard was drawn a row higher, where it sat at first.
    const beard = drawn("barbe/courte");
    beard.frames = beard.frames.map((rows) => [
      ...rows.slice(1),
      ".".repeat(beard.width)
    ]);
    database.store.set(beard.id, beard);

    const entries = await service.list();
    expect(database.store.size).toBe(0);
    expect(entries.find((e) => e.id === "cheveux/courts")?.status).toBe(
      "original"
    );
  });

  it("gives a body saved under its former name the new one", async () => {
    const body = structuredClone(original("corps/normal-feminin"));
    body.frames[0][0] = "a" + body.frames[0][0].slice(1);
    database.store.set("corps/femme-normale", {
      ...body,
      id: "corps/femme-normale",
      name: "Femme normale"
    });

    const entries = await service.list();
    expect(database.store.has("corps/femme-normale")).toBe(false);
    expect(database.store.get("corps/normal-feminin")?.name).toBe(
      "Normal féminin"
    );
    expect(entries.some((e) => e.id === "corps/femme-normale")).toBe(false);
  });
});
