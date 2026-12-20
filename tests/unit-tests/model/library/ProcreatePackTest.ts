import { getDefaultElements } from "@/model/library/CharacterLibraryDefaults";
import {
  DECOR_GAP,
  layoutDecorSheets,
  PACK_LABEL_CELLS,
  layoutProcreateSheets,
  procreateSwatches
} from "@/model/library/ProcreatePack";
import { describe, expect, it } from "vitest";

describe("ProcreatePack", () => {
  const sheets = layoutProcreateSheets(getDefaultElements());

  it("makes one sheet per category, cells of 32×48 after the names", () => {
    expect(sheets[0].category).toBe("Corps");
    expect(sheets[0].file).toBe("01-corps");
    for (const sheet of sheets) {
      expect(sheet.width % 32).toBe(0);
      expect(sheet.height % 48).toBe(0);
      expect(sheet.layers.length).toBe(sheet.cells.length);
      for (const cell of sheet.cells) {
        expect(cell.x % 32).toBe(0);
        expect(cell.y % 48).toBe(0);
        expect(cell.x).toBeGreaterThanOrEqual(PACK_LABEL_CELLS * 32);
        expect(cell.y).toBeGreaterThanOrEqual(48);
      }
    }
  });

  it("has the side and back views, drawn or made by the creator", () => {
    const hair = sheets.find((sheet) => sheet.category === "Cheveux");
    const short = hair?.cells.filter(
      (cell) => cell.frontId === "cheveux/courts"
    );
    expect(short?.map((cell) => cell.view)).toEqual(["face", "cote", "dos"]);
    expect(short?.every((cell) => cell.drawn)).toBe(true);
    const eyes = sheets.find((sheet) => sheet.category === "Yeux");
    expect(
      eyes?.layers.some((layer) => layer.name.endsWith("Face fermés"))
    ).toBe(true);
  });

  it("writes Procreate swatches in hue, saturation and brightness", () => {
    const [palette] = JSON.parse(
      procreateSwatches("Test", ["#FF0000", "#000000"])
    );
    expect(palette.name).toBe("Test");
    expect(palette.swatches[0]).toEqual({
      hue: 0,
      saturation: 1,
      brightness: 1,
      alpha: 1,
      colorSpace: 0
    });
    expect(palette.swatches[1].brightness).toBe(0);
  });

  it("puts each decor on its own row, its images side by side", () => {
    const image = (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4).fill(255)
    });
    const [water] = layoutDecorSheets([
      {
        id: "eau/ondulations",
        category: "Eau",
        name: "Ondulations",
        width: 32,
        height: 32,
        models: [image(32, 32), image(32, 32)],
        drawings: [image(32, 32)]
      },
      {
        id: "eau/eau-unie",
        category: "Eau",
        name: "Eau unie",
        width: 32,
        height: 64,
        models: [image(32, 64)],
        drawings: null
      }
    ]);
    expect(water.file).toBe("01-decors-eau");
    expect(water.layers.map((layer) => layer.name)).toEqual([
      "Ondulations – image 1 (dessin)",
      "Ondulations – image 2 (dessin)",
      "Eau unie (dessin)"
    ]);
    const [first, second, third] = water.cells;
    expect(second.x).toBe(first.x + 32 + DECOR_GAP);
    expect(second.y).toBe(first.y);
    expect(first.drawn).toBe(true);
    expect(second.drawn).toBe(false);
    expect(third.y).toBe(first.y + 32 + 2 * DECOR_GAP);
    expect(water.height).toBe(third.y + 64 + DECOR_GAP);
  });
});
