import { Frame } from "@/model/Frame";
import {
  CharacterLibrary,
  LIBRARY_HEIGHT,
  LIBRARY_WIDTH,
  REFERENCE_LAYER_NAME
} from "@/model/library/CharacterLibrary";
import {
  CHARACTER_ROLE_COLORS,
  getDefaultElements,
  REFERENCE_PARTS
} from "@/model/library/CharacterLibraryDefaults";
import { createElementPiskel } from "@/model/library/ElementPiskel";
import { describe, expect, it } from "vitest";

const byId = (id: string) => {
  const element = getDefaultElements().find((el) => el.id === id);
  if (!element) {
    throw new Error("missing " + id);
  }
  return element;
};

describe("Character library", () => {
  it("provides valid 32×48 elements with unique ids", () => {
    const elements = getDefaultElements();
    expect(elements.length).toBeGreaterThan(40);
    elements.forEach((element) => {
      expect(CharacterLibrary.validate(element)).toBeNull();
      expect(element.width).toBe(LIBRARY_WIDTH);
      expect(element.height).toBe(LIBRARY_HEIGHT);
      expect(CharacterLibrary.isEmpty(element)).toBe(false);
      // Clothes keep their own colors: the creator must not recolor them.
      if (["Tenue", "Haut", "Pantalon", "Capuche"].includes(element.category)) {
        const roles: string[] = Object.values(CHARACTER_ROLE_COLORS);
        expect(
          Object.values(element.legend).filter(
            // A top without sleeves has no outline of its own.
            (color) => color !== "#030408" && roles.includes(color)
          )
        ).toEqual([]);
      } else {
        Object.values(element.legend).forEach((color) =>
          expect(Object.values(CHARACTER_ROLE_COLORS)).toContain(color)
        );
      }
    });
    const ids = elements.map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    REFERENCE_PARTS.forEach((id) => expect(ids).toContain(id));
  });

  it("gives eyes an open and a closed image", () => {
    const eyes = byId("yeux/ronds");
    expect(eyes.frames.length).toBe(2);
    expect(eyes.frames[0]).not.toEqual(eyes.frames[1]);
  });

  it("makes short bodies 4 rows lower at the head", () => {
    const normal = byId("corps/normal-masculin");
    const short = byId("corps/nain-masculin");
    const firstRow = (rows: string[]) => rows.findIndex((r) => r.includes("a"));
    expect(firstRow(short.frames[0]) - firstRow(normal.frames[0])).toBe(4);
    expect(short.anchors?.head).toEqual([0, 4]);
  });

  it("outlines the edge of drawn hair, keeps the line on the forehead", () => {
    const rows = byId("cheveux/courts").frames[0];
    const top = rows.find((r) => r.replace(/\./g, "") !== "");
    expect(top?.replace(/\./g, "")).toMatch(/^a+$/);
    expect(rows.some((r) => r.includes("o"))).toBe(true);
  });

  it("keeps every nose above the mouth, but the witch noses", () => {
    const noses = getDefaultElements().filter(
      (el) => el.category === "Nez" && !/sorcière/i.test(el.name)
    );
    expect(noses.length).toBeGreaterThan(5);
    noses.forEach((nose) => {
      const rows = nose.frames[0];
      const last =
        rows.length - 1 - [...rows].reverse().findIndex((r) => /[^.]/.test(r));
      // The mouth is on row 17.
      expect(last).toBeLessThanOrEqual(16);
    });
  });

  it("turns frames into rows and back", () => {
    const element = byId("cheveux/courts");
    const frame = CharacterLibrary.toFrame(element);
    const pixels = CharacterLibrary.fromFrames([frame]);
    if (!pixels) {
      throw new Error("no pixels");
    }
    const copy = { ...element, ...pixels };
    expect(CharacterLibrary.isSameDrawing(element, copy)).toBe(true);
  });

  it("refuses frames of more than 12 colors", () => {
    const frame = new Frame(LIBRARY_WIDTH, LIBRARY_HEIGHT);
    for (let i = 0; i < 13; i++) {
      frame.setPixel(i, 0, "#0000" + (16 + i).toString(16));
    }
    expect(CharacterLibrary.fromFrames([frame])).toBeNull();
  });

  it("opens an element over a locked, faded reference", () => {
    const eyes = byId("yeux/ronds");
    const piskel = createElementPiskel(
      eyes,
      REFERENCE_PARTS.map((id) => byId(id))
    );
    const [reference, own] = piskel.getLayers();
    expect(reference.getName()).toBe(REFERENCE_LAYER_NAME);
    expect(reference.isLocked()).toBe(true);
    expect(reference.getOpacity()).toBeLessThan(1);
    expect(own.getName()).toBe(eyes.name);
    expect(own.getFrames().length).toBe(2);
    expect(reference.getFrames().length).toBe(2);
  });
});
