import type { LibraryEntry } from "@/model/library/CharacterLibrary";
import { layoutLibrarySheet } from "@/model/library/LibrarySheet";
import { describe, expect, it } from "vitest";

const entry = (
  category: string,
  name: string,
  images: number
): LibraryEntry => ({
  id: category + "/" + name,
  category,
  name,
  width: 32,
  height: 48,
  legend: {},
  frames: Array.from({ length: images }, () => []),
  status: "original"
});

describe("Library sheet", () => {
  it("puts a row per category and a cell per image", () => {
    const sheet = layoutLibrarySheet(
      [
        entry("Corps", "A", 1),
        entry("Corps", "B", 1),
        entry("Yeux", "C", 2),
        entry("Yeux", "D", 2)
      ],
      "sheet.png"
    );
    expect(sheet.rows).toEqual(["Corps", "Yeux"]);
    expect(sheet.width).toBe(4 * 32);
    expect(sheet.height).toBe(2 * 48);
    expect(sheet.elements[1].frames).toEqual([{ x: 32, y: 0, w: 32, h: 48 }]);
    expect(sheet.elements[3].frames).toEqual([
      { x: 64, y: 48, w: 32, h: 48 },
      { x: 96, y: 48, w: 32, h: 48 }
    ]);
  });
});
