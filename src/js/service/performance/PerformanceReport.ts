import type { Piskel } from "@/model/Piskel";

/**
 * Recommended limits for a sprite. Piskel's original limits (512×512,
 * 25 layers, 100 frames, 256 colors) dated from 2016 and fired on ordinary
 * PixelTools work, so they were raised for today's browsers.
 */
export const PERFORMANCE_LIMITS: {
  pixels: number;
  layers: number;
  frames: number;
  colors: number;
  overall: number;
} = {
  /** Width × height. */
  pixels: 1048576,
  layers: 50,
  frames: 250,
  /** Distinct colors used by the sprite (not the size of the palette). */
  colors: 1024,
  /**
   * The sprite is also flagged when its factors, each divided by its limit,
   * add up to more than this (several factors close to their limit).
   */
  overall: 2
};

/**
 * Checks whether a sprite might be slow to edit or save.
 *
 * @param piskel the sprite to analyze
 * @param colorsCount number of colors used by the sprite
 *        (not part of the piskel model so has to be provided separately).
 */
export class PerformanceReport {
  width: number;
  height: number;
  layersCount: number;
  framesCount: number;
  colorsCount: number;
  overallScore: number;

  resolution: boolean;
  layers: boolean;
  frames: boolean;
  colors: boolean;
  overall: boolean;

  constructor(piskel: Piskel, colorsCount: number) {
    this.width = piskel.getWidth();
    this.height = piskel.getHeight();
    this.layersCount = piskel.getLayers().length;
    this.framesCount = piskel.getLayerAt(0).size();
    this.colorsCount = colorsCount;

    const pixels = this.width * this.height;
    this.resolution = pixels > PERFORMANCE_LIMITS.pixels;
    this.layers = this.layersCount > PERFORMANCE_LIMITS.layers;
    this.frames = this.framesCount > PERFORMANCE_LIMITS.frames;
    this.colors = colorsCount > PERFORMANCE_LIMITS.colors;

    this.overallScore =
      pixels / PERFORMANCE_LIMITS.pixels +
      this.layersCount / PERFORMANCE_LIMITS.layers +
      this.framesCount / PERFORMANCE_LIMITS.frames +
      colorsCount / PERFORMANCE_LIMITS.colors;
    this.overall = this.overallScore > PERFORMANCE_LIMITS.overall;
  }

  equals(report: PerformanceReport | null): boolean {
    return (
      report instanceof PerformanceReport &&
      this.resolution == report.resolution &&
      this.layers == report.layers &&
      this.frames == report.frames &&
      this.colors == report.colors &&
      this.overall == report.overall
    );
  }

  hasProblem(): boolean {
    return (
      this.resolution ||
      this.layers ||
      this.frames ||
      this.colors ||
      this.overall
    );
  }
}
