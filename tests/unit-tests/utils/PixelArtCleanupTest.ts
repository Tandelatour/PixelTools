import { describe, expect, it } from "vitest";
import {
  type PixelGrid,
  PixelArtCleanup,
  type RgbaImage
} from "@/utils/PixelArtCleanup";

const PALETTE = ["#030408", "#E22526", "#6C757E", "#E5DAAC", "#FFFFFF"];

const COLORS: Record<string, string> = {
  K: "#030408",
  R: "#E22526",
  G: "#6C757E",
  C: "#E5DAAC",
  W: "#FFFFFF"
};

/** A cat-like shape: outline, body, a white eye inside the outline. */
const SPRITE = [
  "..K...K.....",
  ".KCK.KCK..K.",
  ".KGGKGGK.KK.",
  "KGWKGGGGKGK.",
  "KCCGGRRGGGK.",
  "KCCGGRRGGGK.",
  ".KGGGGGGGGK.",
  "..KGK..KGK..",
  "..KKK..KKK..",
  "............"
];

const toGrid = function (rows: string[]): PixelGrid {
  const pixels = rows
    .join("")
    .split("")
    .map((c) => COLORS[c] ?? null);
  return { width: rows[0].length, height: rows.length, pixels };
};

const fromGrid = function (grid: PixelGrid): string[] {
  const letters = Object.fromEntries(
    Object.entries(COLORS).map(([letter, hex]) => [hex, letter])
  );
  const rows: string[] = [];
  for (let y = 0; y < grid.height; y++) {
    let row = "";
    for (let x = 0; x < grid.width; x++) {
      const hex = grid.pixels[y * grid.width + x];
      row += hex === null ? "." : letters[hex] || "?";
    }
    rows.push(row);
  }
  return rows;
};

/**
 * Draws the sprite the way an image generator does: blocks of a fractional
 * size, shifted, soft edges, noise, colors slightly off, on an off-white
 * background with a few specks.
 */
const drawLikeGenerator = function (
  rows: string[],
  blockSize: number
): RgbaImage {
  const offsetX = 41.3;
  const offsetY = 23.8;
  const width = Math.ceil(rows[0].length * blockSize + 2 * offsetX);
  const height = Math.ceil(rows.length * blockSize + 2 * offsetY);
  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const colorAt = (x: number, y: number): number[] => {
    const col = Math.floor((x - offsetX) / blockSize);
    const row = Math.floor((y - offsetY) / blockSize);
    const letter = rows[row]?.[col];
    const hex = letter ? COLORS[letter] : undefined;
    if (!hex) {
      return [250, 251, 248];
    }
    const value = parseInt(hex.slice(1), 16);
    return [
      ((value >> 16) & 255) + 10,
      ((value >> 8) & 255) + 5,
      (value & 255) - 6
    ];
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const around = [
        colorAt(x - 1, y),
        colorAt(x + 1, y),
        colorAt(x, y - 1),
        colorAt(x, y + 1)
      ];
      const center = colorAt(x, y);
      const i = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) {
        const blurred =
          (around.reduce((sum, c) => sum + c[k], 0) + 4 * center[k]) / 8;
        data[i + k] = blurred + (random() - 0.5) * 20;
      }
      data[i + 3] = 255;
    }
  }
  for (let n = 0; n < 30; n++) {
    const i =
      (Math.floor(random() * 20) * width + Math.floor(random() * width)) * 4;
    data[i] = data[i + 1] = data[i + 2] = 190;
  }
  return { width, height, data };
};

describe("PixelArtCleanup", function () {
  it("finds the blocks of a generated image and gives back the sprite", function () {
    const image = drawLikeGenerator(SPRITE, 17.4);
    const result = PixelArtCleanup.cleanup(image, {
      removeBackground: true,
      palette: PALETTE
    });

    expect(result.pixelSize).toBeCloseTo(17.4, 1);
    // The empty last row and column are cropped.
    expect(fromGrid(result)).toEqual([
      "..K...K....",
      ".KCK.KCK..K",
      ".KGGKGGK.KK",
      "KGWKGGGGKGK",
      "KCCGGRRGGGK",
      "KCCGGRRGGGK",
      ".KGGGGGGGGK",
      "..KGK..KGK.",
      "..KKK..KKK."
    ]);
  });

  it("finds small blocks too", function () {
    const image = drawLikeGenerator(SPRITE, 6);
    const result = PixelArtCleanup.cleanup(image, {
      removeBackground: true,
      palette: PALETTE
    });

    expect(result.pixelSize).toBeCloseTo(6, 1);
    expect(result.width).toBe(11);
    expect(result.height).toBe(9);
  });

  it("keeps the background inside the drawing", function () {
    const image = drawLikeGenerator(SPRITE, 10);
    const mask = PixelArtCleanup.findDrawingMask(image, true);
    // The white eye (row 3, column 2) is surrounded by the outline.
    const eyeX = Math.round(41.3 + 2.5 * 10);
    const eyeY = Math.round(23.8 + 3.5 * 10);

    expect(mask[eyeY * image.width + eyeX]).toBe(1);
    expect(mask[0]).toBe(0);
  });

  it("keeps the background when asked to", function () {
    const image = drawLikeGenerator(SPRITE, 10);
    const result = PixelArtCleanup.cleanup(image, {
      pixelSize: 10,
      removeBackground: false,
      palette: PALETTE
    });

    expect(result.pixels.every((pixel) => pixel !== null)).toBe(true);
    expect(result.pixels[0]).toBe("#FFFFFF");
  });

  it("finds no grid in real pixel art", function () {
    const grid = toGrid(SPRITE);
    const data = new Uint8ClampedArray(grid.width * grid.height * 4);
    grid.pixels.forEach((hex, i) => {
      if (hex) {
        const value = parseInt(hex.slice(1), 16);
        data.set(
          [(value >> 16) & 255, (value >> 8) & 255, value & 255, 255],
          i * 4
        );
      }
    });
    const result = PixelArtCleanup.cleanup(
      { width: grid.width, height: grid.height, data },
      { removeBackground: true, palette: PALETTE }
    );

    expect(result.pixelSize).toBe(1);
    expect(fromGrid(result)).toEqual(
      SPRITE.slice(0, 9).map((row) => row.slice(0, 11))
    );
  });

  it("snaps the colors to the palette", function () {
    const data = new Uint8ClampedArray([250, 30, 20, 255, 10, 10, 10, 255]);
    const result = PixelArtCleanup.cleanup(
      { width: 2, height: 1, data },
      { pixelSize: 1, removeBackground: false, palette: PALETTE }
    );

    expect(result.pixels).toEqual(["#E22526", "#030408"]);
  });

  it("shrinks to fit, keeping the outline", function () {
    const grid = toGrid(["KKKK", "KRRK", "KRRK", "KKKK"]);

    // Each new pixel covers a 2x2 square: black wins its ties with red.
    expect(fromGrid(PixelArtCleanup.shrinkToFit(grid, 2, 2))).toEqual([
      "KK",
      "KK"
    ]);
    expect(PixelArtCleanup.shrinkToFit(grid, 8, 8)).toBe(grid);
  });

  it("shrinks transparent areas to transparent pixels", function () {
    // The bottom right square has 1 drawn pixel out of 4, the top right one 2.
    const grid = toGrid(["RR.R", "RR.R", "R...", "R..R"]);

    expect(fromGrid(PixelArtCleanup.shrinkToFit(grid, 2, 2))).toEqual([
      "RR",
      "R."
    ]);
  });

  it("frames the guides and places the drawing on the bottom of the frame", function () {
    const box = PixelArtCleanup.getGuidesBox(32, 32, [
      { orientation: "vertical", position: 4 },
      { orientation: "vertical", position: 28 },
      { orientation: "horizontal", position: 8 },
      { orientation: "horizontal", position: 28 }
    ]);
    expect(box).toEqual({ x: 4, y: 8, width: 24, height: 20 });

    const drawing = { width: 10, height: 6, pixels: [] };
    expect(PixelArtCleanup.placeInSprite(drawing, 32, 32, box)).toEqual({
      x: 11,
      y: 22
    });
  });

  it("centers the drawing without guides", function () {
    expect(
      PixelArtCleanup.getGuidesBox(32, 32, [
        { orientation: "vertical", position: 16 }
      ])
    ).toBeNull();

    const drawing = { width: 10, height: 6, pixels: [] };
    expect(PixelArtCleanup.placeInSprite(drawing, 32, 32, null)).toEqual({
      x: 11,
      y: 13
    });
  });
});
