import type { Guide } from "@/utils/GuideUtils";

/**
 * Turns an image that only looks like pixel art, such as one made by an image
 * generator, into real pixels: one pixel per drawn block, colors from a
 * palette, fully opaque or fully transparent.
 *
 * Such images are drawn with blocks of about the same size (17.4 image pixels
 * for example), with soft edges, noise and colors close to each other. The
 * block size is found from where the colors change, then each block becomes
 * the most frequent palette color of its middle.
 */

export type RgbaImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
};

/** Pixels as palette colors ('#RRGGBB'), null for transparent, row by row. */
export type PixelGrid = {
  width: number;
  height: number;
  pixels: (string | null)[];
};

export type CleanupOptions = {
  /** Size of a drawn block in image pixels. Detected when not given. */
  pixelSize?: number;
  /** Turn the plain background around the drawing transparent. */
  removeBackground: boolean;
  /** Colors as '#RRGGBB'. Without colors, the image colors are kept. */
  palette: string[];
  /** The result is shrunk to fit this size, never enlarged. */
  maxWidth?: number;
  maxHeight?: number;
};

export type CleanupResult = PixelGrid & { pixelSize: number };

export type Box = { x: number; y: number; width: number; height: number };

/** A background pixel differs from the background color by at most this, on each channel. */
const BACKGROUND_TOLERANCE = 48;
const MIN_PIXEL_SIZE = 2;
const MAX_PIXEL_SIZE = 64;
const PIXEL_SIZE_STEP = 0.02;
/** How much more color change must sit on the grid lines than elsewhere. */
const MIN_GRID_SCORE = 1.5;
/**
 * A divisor of the best block size wins when the lines it adds score this
 * close to the best size's lines. The lines that half the true size adds fall
 * inside blocks and score far lower.
 */
const HARMONIC_TOLERANCE = 0.5;
const MAX_DIVISOR = 6;
const DIVISOR_WINDOW = 0.3;

type Rgb = [number, number, number];

const parseHex = function (hex: string): Rgb {
  const value = parseInt(hex.slice(1, 7), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const toHex = function (r: number, g: number, b: number): string {
  return (
    "#" +
    ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()
  );
};

/** "Redmean" distance, close to how the eye compares colors. */
const colorDistance = function (a: Rgb, b: Rgb): number {
  const rMean = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return (
    (2 + rMean / 256) * dr * dr +
    4 * dg * dg +
    (2 + (255 - rMean) / 256) * db * db
  );
};

const luminance = function (hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

/** Maps image colors to the nearest palette color, remembering the answers. */
const createColorSnapper = function (palette: string[]) {
  const colors = palette.map((hex) => ({
    hex: hex.toUpperCase(),
    rgb: parseHex(hex)
  }));
  const cache = new Map<number, string>();
  return function (r: number, g: number, b: number): string {
    if (colors.length === 0) {
      return toHex(r, g, b);
    }
    const key = (r << 16) | (g << 8) | b;
    let hex = cache.get(key);
    if (hex === undefined) {
      let best = Infinity;
      hex = colors[0].hex;
      for (const color of colors) {
        const distance = colorDistance([r, g, b], color.rgb);
        if (distance < best) {
          best = distance;
          hex = color.hex;
        }
      }
      cache.set(key, hex);
    }
    return hex;
  };
};

const mostFrequent = function (counts: Map<string, number>): string {
  let best = "";
  let bestCount = -1;
  counts.forEach((count, hex) => {
    // On a tie, the darker color wins, so outlines survive.
    if (
      count > bestCount ||
      (count === bestCount && luminance(hex) < luminance(best))
    ) {
      best = hex;
      bestCount = count;
    }
  });
  return best;
};

export const PixelArtCleanup = {
  /**
   * 1 for the pixels of the drawing, 0 for the others. An image with
   * transparent pixels on its border keeps its transparency. Otherwise, with
   * removeBackground, the color of the border is removed wherever it touches
   * the border, so the same color inside the drawing stays.
   */
  findDrawingMask(image: RgbaImage, removeBackground: boolean): Uint8Array {
    const { width, height, data } = image;
    const mask = new Uint8Array(width * height);
    for (let i = 0; i < mask.length; i++) {
      mask[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
    }

    const border: number[] = [];
    for (let x = 0; x < width; x++) {
      border.push(x, (height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      border.push(y * width, y * width + width - 1);
    }
    const transparentBorder = border.filter((i) => !mask[i]).length;
    if (!removeBackground || transparentBorder > 0) {
      return mask;
    }

    // The background is the most frequent border color, roughly.
    const buckets = new Map<number, { count: number; sum: Rgb }>();
    border.forEach((i) => {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key) || { count: 0, sum: [0, 0, 0] };
      bucket.count++;
      bucket.sum[0] += r;
      bucket.sum[1] += g;
      bucket.sum[2] += b;
      buckets.set(key, bucket);
    });
    let background = { count: 0, sum: [0, 0, 0] as Rgb };
    buckets.forEach((bucket) => {
      if (bucket.count > background.count) {
        background = bucket;
      }
    });
    const bg = background.sum.map((v) => v / background.count);
    const isBackground = (i: number) =>
      mask[i] === 1 &&
      Math.abs(data[i * 4] - bg[0]) <= BACKGROUND_TOLERANCE &&
      Math.abs(data[i * 4 + 1] - bg[1]) <= BACKGROUND_TOLERANCE &&
      Math.abs(data[i * 4 + 2] - bg[2]) <= BACKGROUND_TOLERANCE;

    const stack = border.filter(isBackground);
    stack.forEach((i) => {
      mask[i] = 0;
    });
    while (stack.length) {
      const i = stack.pop() as number;
      const x = i % width;
      const neighbors = [
        x > 0 ? i - 1 : -1,
        x < width - 1 ? i + 1 : -1,
        i - width,
        i + width
      ];
      for (const n of neighbors) {
        if (n >= 0 && n < mask.length && isBackground(n)) {
          mask[n] = 0;
          stack.push(n);
        }
      }
    }
    return mask;
  },

  /**
   * How much the colors change between each column and the previous one
   * (horizontal) or each row and the previous one, smoothed over 3 lines.
   */
  getChangeProfile(
    image: RgbaImage,
    mask: Uint8Array,
    horizontal: boolean
  ): Float64Array {
    const { width, height, data } = image;
    const length = horizontal ? width : height;
    const across = horizontal ? height : width;
    const raw = new Float64Array(length);
    for (let a = 1; a < length; a++) {
      let sum = 0;
      for (let b = 0; b < across; b++) {
        const i = horizontal ? b * width + a : a * width + b;
        const previous = horizontal ? i - 1 : i - width;
        if (mask[i] !== mask[previous]) {
          sum += 255;
        } else if (mask[i]) {
          sum +=
            (Math.abs(data[i * 4] - data[previous * 4]) +
              Math.abs(data[i * 4 + 1] - data[previous * 4 + 1]) +
              Math.abs(data[i * 4 + 2] - data[previous * 4 + 2])) /
            3;
        }
      }
      raw[a] = sum;
    }
    const smooth = new Float64Array(length);
    for (let a = 0; a < length; a++) {
      smooth[a] =
        (raw[Math.max(0, a - 1)] +
          2 * raw[a] +
          raw[Math.min(length - 1, a + 1)]) /
        4;
    }
    return smooth;
  },

  /**
   * How well lines every `size` pixels fall on color changes, at the best
   * offset: 1 for a grid that matches nothing in particular.
   */
  scoreGrid(
    profile: Float64Array,
    size: number
  ): { score: number; offset: number } {
    let total = 0;
    for (let a = 0; a < profile.length; a++) {
      total += profile[a];
    }
    const mean = total / profile.length;
    let best = { score: 0, offset: 0 };
    if (mean === 0) {
      return best;
    }
    for (let offset = 0; offset < size; offset++) {
      let sum = 0;
      let count = 0;
      for (let a = offset; a < profile.length - 0.5; a += size) {
        // The image edge has no previous line to change from.
        if (Math.round(a) > 0) {
          sum += profile[Math.round(a)];
          count++;
        }
      }
      const score = count ? sum / count / mean : 0;
      if (score > best.score) {
        best = { score, offset };
      }
    }
    return best;
  },

  /** The size of a drawn block, in image pixels: 1 when the image has no visible grid. */
  detectPixelSize(image: RgbaImage, mask: Uint8Array): number {
    const columns = PixelArtCleanup.getChangeProfile(image, mask, true);
    const rows = PixelArtCleanup.getChangeProfile(image, mask, false);
    const maxSize = Math.min(MAX_PIXEL_SIZE, image.width / 3, image.height / 3);
    const scores: { size: number; score: number }[] = [];
    for (let size = MIN_PIXEL_SIZE; size <= maxSize; size += PIXEL_SIZE_STEP) {
      const score =
        (PixelArtCleanup.scoreGrid(columns, size).score +
          PixelArtCleanup.scoreGrid(rows, size).score) /
        2;
      scores.push({ size, score });
    }
    if (scores.length === 0) {
      return 1;
    }
    const best = scores.reduce((a, b) => (b.score > a.score ? b : a));
    if (best.score < MIN_GRID_SCORE) {
      return 1;
    }
    // A multiple of the block size scores as well as the block size itself,
    // often better, because its lines can pick the strongest edges. A divisor
    // is the true size when the lines it adds fall on color changes too, as
    // strongly as the lines of the best size. Scores peak sharply, so each
    // divisor takes the best size around it.
    // Sizes a little apart score the same on a small image: a whole size
    // that scores as well is the likely one.
    const finish = (size: number): number => {
      const whole = Math.round(size);
      const scoreAt = (s: number) =>
        (PixelArtCleanup.scoreGrid(columns, s).score +
          PixelArtCleanup.scoreGrid(rows, s).score) /
        2;
      if (
        whole >= MIN_PIXEL_SIZE &&
        Math.abs(size - whole) <= 0.1 &&
        scoreAt(whole) >= scoreAt(size) * 0.97
      ) {
        return whole;
      }
      return Math.round(size * 100) / 100;
    };
    const bestColumns = PixelArtCleanup.scoreGrid(columns, best.size);
    const bestRows = PixelArtCleanup.scoreGrid(rows, best.size);
    for (let divisor = MAX_DIVISOR; divisor >= 2; divisor--) {
      const target = best.size / divisor;
      if (target < MIN_PIXEL_SIZE) {
        continue;
      }
      const around = scores.filter(
        (s) => Math.abs(s.size - target) <= DIVISOR_WINDOW
      );
      if (around.length === 0) {
        continue;
      }
      const peak = around.reduce((a, b) => (b.score > a.score ? b : a));
      const added =
        (PixelArtCleanup.scoreAddedLines(
          columns,
          peak.size,
          best.size,
          bestColumns.offset
        ) +
          PixelArtCleanup.scoreAddedLines(
            rows,
            peak.size,
            best.size,
            bestRows.offset
          )) /
        2;
      if (added >= best.score * HARMONIC_TOLERANCE) {
        return finish(peak.size);
      }
    }
    return finish(best.size);
  },

  /**
   * Like scoreGrid for a finer grid, counting only the lines it adds to a
   * coarser one (lines more than 1 pixel away from the coarse lines).
   */
  scoreAddedLines(
    profile: Float64Array,
    size: number,
    coarseSize: number,
    coarseOffset: number
  ): number {
    let total = 0;
    for (let a = 0; a < profile.length; a++) {
      total += profile[a];
    }
    const mean = total / profile.length;
    if (mean === 0) {
      return 0;
    }
    const coarse = new Set<number>();
    for (let a = coarseOffset; a < profile.length - 0.5; a += coarseSize) {
      coarse.add(Math.round(a));
    }
    // The finer grid's lines meet the coarse ones: start from one of them.
    const start = coarseOffset - Math.floor(coarseOffset / size) * size;
    let sum = 0;
    let count = 0;
    for (let a = start; a < profile.length - 0.5; a += size) {
      const position = Math.round(a);
      if (
        position === 0 ||
        coarse.has(position) ||
        coarse.has(position - 1) ||
        coarse.has(position + 1)
      ) {
        continue;
      }
      // Big blocks drift a little from the coarse grid: take the best nearby.
      // Small blocks don't, and a nearby line would be the next block's.
      const drift = size >= 8 ? 1 : 0;
      sum += Math.max(
        profile[position],
        profile[Math.max(0, position - drift)],
        profile[Math.min(profile.length - 1, position + drift)]
      );
      count++;
    }
    return count ? sum / count / mean : 0;
  },

  /**
   * One pixel per block of the grid, cropped to the drawing. A block is
   * transparent when less than half of its middle belongs to the drawing.
   */
  extractPixels(
    image: RgbaImage,
    mask: Uint8Array,
    pixelSize: number,
    palette: string[]
  ): PixelGrid {
    const { width, height, data } = image;
    const snap = createColorSnapper(palette);
    const columns = PixelArtCleanup.getChangeProfile(image, mask, true);
    const rows = PixelArtCleanup.getChangeProfile(image, mask, false);
    const offsetX =
      pixelSize > 1 ? PixelArtCleanup.scoreGrid(columns, pixelSize).offset : 0;
    const offsetY =
      pixelSize > 1 ? PixelArtCleanup.scoreGrid(rows, pixelSize).offset : 0;
    // Blocks start before the first grid line, to cover the image edge.
    const startX = offsetX - Math.ceil(offsetX / pixelSize) * pixelSize;
    const startY = offsetY - Math.ceil(offsetY / pixelSize) * pixelSize;
    const gridWidth = Math.ceil((width - startX) / pixelSize);
    const gridHeight = Math.ceil((height - startY) / pixelSize);

    const all: (string | null)[] = [];
    // The middle half of a block, away from its soft edges.
    const margin = pixelSize >= 4 ? pixelSize / 4 : 0;
    for (let row = 0; row < gridHeight; row++) {
      const y0 = Math.max(0, Math.ceil(startY + row * pixelSize + margin));
      const y1 = Math.min(
        height,
        Math.ceil(startY + (row + 1) * pixelSize - margin)
      );
      for (let col = 0; col < gridWidth; col++) {
        const x0 = Math.max(0, Math.ceil(startX + col * pixelSize + margin));
        const x1 = Math.min(
          width,
          Math.ceil(startX + (col + 1) * pixelSize - margin)
        );
        const counts = new Map<string, number>();
        let drawn = 0;
        let total = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = y * width + x;
            total++;
            if (mask[i]) {
              drawn++;
              const hex = snap(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
              counts.set(hex, (counts.get(hex) || 0) + 1);
            }
          }
        }
        all.push(total > 0 && drawn * 2 >= total ? mostFrequent(counts) : null);
      }
    }
    return PixelArtCleanup.crop({
      width: gridWidth,
      height: gridHeight,
      pixels: all
    });
  },

  /** The grid cropped to its non transparent pixels, 0x0 when there are none. */
  crop(grid: PixelGrid): PixelGrid {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        if (grid.pixels[y * grid.width + x] !== null) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (maxX < 0) {
      return { width: 0, height: 0, pixels: [] };
    }
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    const pixels: (string | null)[] = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        pixels.push(grid.pixels[y * grid.width + x]);
      }
    }
    return { width, height, pixels };
  },

  /**
   * Shrinks the grid to fit maxWidth x maxHeight, keeping its proportions.
   * Each new pixel takes the most frequent color of the pixels it covers, the
   * darker one on a tie, and is transparent only when most of them are.
   */
  shrinkToFit(grid: PixelGrid, maxWidth: number, maxHeight: number): PixelGrid {
    if (grid.width <= maxWidth && grid.height <= maxHeight) {
      return grid;
    }
    const scale = Math.min(maxWidth / grid.width, maxHeight / grid.height);
    const width = Math.max(
      1,
      Math.min(maxWidth, Math.round(grid.width * scale))
    );
    const height = Math.max(
      1,
      Math.min(maxHeight, Math.round(grid.height * scale))
    );
    const pixels: (string | null)[] = [];
    for (let y = 0; y < height; y++) {
      const y0 = Math.floor((y * grid.height) / height);
      const y1 = Math.max(y0 + 1, Math.ceil(((y + 1) * grid.height) / height));
      for (let x = 0; x < width; x++) {
        const x0 = Math.floor((x * grid.width) / width);
        const x1 = Math.max(x0 + 1, Math.ceil(((x + 1) * grid.width) / width));
        const counts = new Map<string, number>();
        let empty = 0;
        let drawn = 0;
        for (let sy = y0; sy < y1; sy++) {
          for (let sx = x0; sx < x1; sx++) {
            const hex = grid.pixels[sy * grid.width + sx];
            if (hex === null) {
              empty++;
            } else {
              drawn++;
              counts.set(hex, (counts.get(hex) || 0) + 1);
            }
          }
        }
        pixels.push(drawn >= empty ? mostFrequent(counts) : null);
      }
    }
    return PixelArtCleanup.crop({ width, height, pixels });
  },

  cleanup(image: RgbaImage, options: CleanupOptions): CleanupResult {
    const mask = PixelArtCleanup.findDrawingMask(
      image,
      options.removeBackground
    );
    const pixelSize =
      options.pixelSize && options.pixelSize >= 1
        ? options.pixelSize
        : PixelArtCleanup.detectPixelSize(image, mask);
    let grid = PixelArtCleanup.extractPixels(
      image,
      mask,
      pixelSize,
      options.palette
    );
    if (options.maxWidth && options.maxHeight && grid.width > 0) {
      grid = PixelArtCleanup.shrinkToFit(
        grid,
        options.maxWidth,
        options.maxHeight
      );
    }
    return { ...grid, pixelSize };
  },

  /**
   * The area framed by the guides: between the outermost vertical guides and
   * the outermost horizontal ones. The whole sprite without such a frame.
   */
  getGuidesBox(width: number, height: number, guides: Guide[]): Box | null {
    const vertical = guides
      .filter((g) => g.orientation === "vertical")
      .map((g) => g.position);
    const horizontal = guides
      .filter((g) => g.orientation === "horizontal")
      .map((g) => g.position);
    if (vertical.length < 2 || horizontal.length < 2) {
      return null;
    }
    const x = Math.ceil(Math.min(...vertical));
    const y = Math.ceil(Math.min(...horizontal));
    const right = Math.floor(Math.max(...vertical));
    const bottom = Math.floor(Math.max(...horizontal));
    if (right - x < 1 || bottom - y < 1 || right > width || bottom > height) {
      return null;
    }
    return { x, y, width: right - x, height: bottom - y };
  },

  /**
   * Where the drawing goes: centered in the guides box and standing on its
   * bottom, or centered in the sprite when there is no box.
   */
  placeInSprite(
    grid: PixelGrid,
    width: number,
    height: number,
    box: Box | null
  ): { x: number; y: number } {
    if (box) {
      return {
        x: box.x + Math.floor((box.width - grid.width) / 2),
        y: box.y + box.height - grid.height
      };
    }
    return {
      x: Math.floor((width - grid.width) / 2),
      y: Math.floor((height - grid.height) / 2)
    };
  }
};
