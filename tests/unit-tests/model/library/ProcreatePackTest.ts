import { getDefaultElements } from "@/model/library/CharacterLibraryDefaults";
import {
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
});
