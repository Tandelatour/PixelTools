import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Drawing, DrawingsDatabase } from "@/database/DrawingsDatabase";

const drawing = (id: string, date: number): Drawing => ({
  id,
  name: `Drawing ${id}`,
  date,
  width: 32,
  height: 48,
  frames: 1,
  thumbnail: "data:image/png;base64,",
  serialized: `content of ${id}`
});

describe("DrawingsDatabase", () => {
  let database: DrawingsDatabase;

  beforeEach(async () => {
    database = new DrawingsDatabase();
    await database.init();
  });

  afterEach(async () => {
    for (const { id } of await database.list()) {
      await database.delete(id);
    }
    database.db?.close();
  });

  it("lists the last changed drawing first, without its content", async () => {
    await database.put(drawing("old", 1));
    await database.put(drawing("new", 2));

    const list = await database.list();
    expect(list.map((info) => info.id)).toEqual(["new", "old"]);
    expect(list[0]).not.toHaveProperty("serialized");
  });

  it("gives back a drawing with its content", async () => {
    await database.put(drawing("a", 1));

    expect(await database.get("a")).toEqual(drawing("a", 1));
    expect(await database.get("unknown")).toBeUndefined();
  });

  it("replaces, then deletes a drawing", async () => {
    await database.put(drawing("a", 1));
    await database.put({ ...drawing("a", 2), serialized: "changed" });
    expect((await database.list()).length).toBe(1);
    expect((await database.get("a"))?.serialized).toBe("changed");

    await database.delete("a");
    expect(await database.list()).toEqual([]);
    expect(await database.get("a")).toBeUndefined();
  });
});
