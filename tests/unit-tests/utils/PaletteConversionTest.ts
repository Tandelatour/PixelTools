import { describe, expect, it } from "vitest";
import {
  convertFrameToPalette,
  createPixelConverter
} from "@/utils/PaletteConversion";

// Pixels are stored as 0xAABBGGRR.
const pixel = (r: number, g: number, b: number, a = 255) =>
  ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

describe("PaletteConversion", () => {
  const convert = createPixelConverter(["#030408", "#D63D38", "#4D992E"]);

  it("gives each pixel the nearest palette color", () => {
    expect(convert(pixel(200, 70, 60))).toBe(pixel(0xd6, 0x3d, 0x38));
    expect(convert(pixel(80, 160, 40))).toBe(pixel(0x4d, 0x99, 0x2e));
    expect(convert(pixel(10, 10, 10))).toBe(pixel(3, 4, 8));
  });

  it("keeps transparency", () => {
    expect(convert(0)).toBe(0);
    expect(convert(pixel(200, 70, 60, 128))).toBe(pixel(0xd6, 0x3d, 0x38, 128));
  });

  it("converts a frame in place and counts the changes", () => {
    let pixels = new Uint32Array([0, pixel(3, 4, 8), pixel(90, 150, 50)]);
    const frame = {
      getPixels: () => new Uint32Array(pixels),
      setPixels: (p: Uint32Array) => {
        pixels = new Uint32Array(p);
      }
    };
    expect(convertFrameToPalette(frame, convert)).toBe(1);
    expect(Array.from(pixels)).toEqual([
      0,
      pixel(3, 4, 8),
      pixel(0x4d, 0x99, 0x2e)
    ]);
  });
});
