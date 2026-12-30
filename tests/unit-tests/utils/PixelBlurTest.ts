import { describe, expect, it } from "vitest";
import { blurPixel } from "@/utils/PixelBlur";

const BLACK = 0xff000000;
const WHITE = 0xffffffff;

describe("PixelBlur", () => {
  it("leaves a flat color unchanged, also on the borders", () => {
    const pixels = new Uint32Array(9).fill(0xff336699);
    expect(blurPixel(pixels, 3, 3, 1, 1, false)).toBe(0xff336699);
    expect(blurPixel(pixels, 3, 3, 0, 0, true)).toBe(0xff336699);
  });

  it("mixes a pixel with its neighbors", () => {
    const pixels = new Uint32Array(9).fill(WHITE);
    pixels[4] = BLACK;
    expect(blurPixel(pixels, 3, 3, 1, 1, false)).toBe(0xffbfbfbf);
  });

  it("keeps the outline sharp and untinted by default", () => {
    const pixels = new Uint32Array([WHITE, 0, 0]);
    expect(blurPixel(pixels, 3, 1, 0, 0, false)).toBe(WHITE);
    expect(blurPixel(pixels, 3, 1, 1, 0, false)).toBe(0);
  });

  it("fades the edges when transparency is blurred", () => {
    const pixels = new Uint32Array([WHITE, 0, 0]);
    expect(blurPixel(pixels, 3, 1, 0, 0, true)).toBe(0xaaffffff);
    expect(blurPixel(pixels, 3, 1, 1, 0, true)).toBe(0x40ffffff);
    expect(blurPixel(pixels, 3, 1, 2, 0, true)).toBe(0);
  });
});
