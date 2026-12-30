import {
  type PatternPixel,
  type PatternPoint,
  getPatternPixels
} from "@/utils/PlantPattern";
import { createRandom } from "@/utils/PlantShapes";

/**
 * Fills a contour drawn by hand with foliage or wood. The shades follow the
 * traced shape, as if it were round and lit from the top left.
 */

export type FillMaterial = "leaves" | "masses" | "grass" | "wood" | "rock";

type Region = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  pixels: PatternPoint[];
  has: (x: number, y: number) => boolean;
};

const LIGHT = { x: -0.55, y: -0.83 };
const OUTLINE = -4;

/** The pixels inside of a closed line, its own pixels included. */
export function getContourRegion(contour: PatternPoint[]): Region {
  const keys = new Set<string>();
  const pixels: PatternPoint[] = [];
  const add = (x: number, y: number) => {
    const key = x + "," + y;
    if (!keys.has(key)) {
      keys.add(key);
      pixels.push({ x, y });
    }
  };
  const xs = contour.map((p) => p.x);
  const ys = contour.map((p) => p.y);
  const left = Math.round(Math.min(...xs));
  const right = Math.round(Math.max(...xs));
  const top = Math.round(Math.min(...ys));
  const bottom = Math.round(Math.max(...ys));
  contour.forEach((p) => add(Math.round(p.x), Math.round(p.y)));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      // Turns of the line around the pixel: a line that crosses itself does
      // not leave holes.
      let turns = 0;
      contour.forEach((a, i) => {
        const b = contour[(i + 1) % contour.length];
        const cross = (b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y);
        if (a.y <= y && b.y > y && cross > 0) {
          turns++;
        } else if (a.y > y && b.y <= y && cross < 0) {
          turns--;
        }
      });
      if (turns) {
        add(x, y);
      }
    }
  }
  return {
    left,
    top,
    right,
    bottom,
    pixels,
    has: (x, y) => keys.has(Math.round(x) + "," + Math.round(y))
  };
}

/** Points spread over a region, never closer than the gap. */
function spread(
  pixels: PatternPoint[],
  gap: number,
  random: () => number
): PatternPoint[] {
  const order = pixels
    .map((pixel) => ({ pixel, rank: random() }))
    .sort((a, b) => a.rank - b.rank);
  const points: PatternPoint[] = [];
  order.forEach(({ pixel }) => {
    if (points.every((p) => Math.hypot(p.x - pixel.x, p.y - pixel.y) >= gap)) {
      points.push(pixel);
    }
  });
  return points;
}

/** Distance and direction of the border, for each pixel of a region. */
function getBorders(region: Region) {
  const border = region.pixels.filter(
    ({ x, y }) =>
      !region.has(x - 1, y) ||
      !region.has(x + 1, y) ||
      !region.has(x, y - 1) ||
      !region.has(x, y + 1)
  );
  const pixels = region.pixels.map((pixel) => {
    let distance = Infinity;
    let outX = 0;
    let outY = 0;
    border.forEach((p) => {
      const dx = p.x - pixel.x;
      const dy = p.y - pixel.y;
      const d = Math.hypot(dx, dy);
      if (d < distance) {
        distance = d;
        outX = d ? dx / d : 0;
        outY = d ? dy / d : 0;
      }
    });
    return { ...pixel, distance, outX, outY };
  });
  // Averaged around each pixel, for clean limits between light and shadow.
  const known = new Map(pixels.map((p) => [p.x + "," + p.y, p] as const));
  return pixels.map((pixel) => {
    let outX = 0;
    let outY = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const p = known.get(pixel.x + dx + "," + (pixel.y + dy));
        outX += p ? p.outX : 0;
        outY += p ? p.outY : 0;
      }
    }
    const length = Math.hypot(outX, outY) || 1;
    return { ...pixel, outX: outX / length, outY: outY / length };
  });
}

function addOutline(pixels: Map<string, PatternPixel>, shade = OUTLINE): void {
  const line: PatternPixel[] = [];
  pixels.forEach(({ x, y, color }) => {
    [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1]
    ].forEach(([col, row]) => {
      if (!pixels.has(col + "," + row)) {
        line.push({ x: col, y: row, shade, color });
      }
    });
  });
  line.forEach((p) => pixels.set(p.x + "," + p.y, p));
}

/** The hand trembles: evens the contour out, and closes it. */
function smoothContour(contour: PatternPoint[], reach: number): PatternPoint[] {
  const line: PatternPoint[] = [];
  contour.forEach((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const steps = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y)));
    for (let k = 0; k < steps; k++) {
      line.push({
        x: a.x + ((b.x - a.x) * k) / steps,
        y: a.y + ((b.y - a.y) * k) / steps
      });
    }
  });
  const span = Math.min(reach, Math.floor(line.length / 12));
  return line.map((_, i) => {
    let x = 0;
    let y = 0;
    for (let k = -span; k <= span; k++) {
      const p = line[(i + k + line.length) % line.length];
      x += p.x;
      y += p.y;
    }
    return { x: x / (2 * span + 1), y: y / (2 * span + 1) };
  });
}

/** Small round bumps along the contour, as tufts of leaves would make. */
function addBumps(line: PatternPoint[], random: () => number): PatternPoint[] {
  const count = line.length;
  const cx = line.reduce((sum, p) => sum + p.x, 0) / count;
  const cy = line.reduce((sum, p) => sum + p.y, 0) / count;
  const height = Math.min(1.8, count / 90);
  const result: PatternPoint[] = [];
  let i = 0;
  while (i < count) {
    const width = Math.min(count - i, Math.round(6 + random() * 7));
    for (let k = 0; k < width; k++) {
      const p = line[i + k];
      const length = Math.hypot(p.x - cx, p.y - cy) || 1;
      const out = Math.sin((Math.PI * (k + 0.5)) / width) * height;
      result.push({
        x: p.x + ((p.x - cx) / length) * out,
        y: p.y + ((p.y - cy) / length) * out
      });
    }
    i += width;
  }
  return result;
}

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];

/** Gives stray groups of pixels the shade around them. */
function removeSpecks(shades: Map<string, number>, minimum: number): void {
  const seen = new Set<string>();
  [...shades.keys()].forEach((start) => {
    if (seen.has(start)) {
      return;
    }
    const shade = shades.get(start);
    const group = [start];
    const around = new Map<number, number>();
    seen.add(start);
    for (let i = 0; i < group.length; i++) {
      const [x, y] = group[i].split(",").map(Number);
      NEIGHBORS.forEach(([dx, dy]) => {
        const key = x + dx + "," + (y + dy);
        const other = shades.get(key);
        if (other === undefined) {
          return;
        }
        if (other !== shade) {
          around.set(other, (around.get(other) || 0) + 1);
        } else if (!seen.has(key)) {
          seen.add(key);
          group.push(key);
        }
      });
    }
    if (group.length < minimum && around.size) {
      const [most] = [...around].sort((a, b) => b[1] - a[1])[0];
      group.forEach((key) => shades.set(key, most));
    }
  });
}

/** Zigzags of uneven widths, from -1 to 1: the tips of the tufts. */
function createZigzag(width: number, random: () => number) {
  const tips: { x: number; y: number }[] = [];
  let x = -width * 2;
  for (let i = 0; i < 80; i++) {
    tips.push({ x, y: (i % 2 ? 1 : -1) * (0.45 + random() * 0.55) });
    x += width * (0.3 + random() * 0.55);
  }
  return (at: number): number => {
    const i = tips.findIndex((tip) => tip.x > at);
    if (i < 1) {
      return 0;
    }
    const a = tips[i - 1];
    const b = tips[i];
    return a.y + ((b.y - a.y) * (at - a.x)) / (b.x - a.x);
  };
}

/**
 * Calm masses in a few flat shades: a couple of big tufts, each lit from the
 * top left, whose shades meet in zigzags. What stands in front of the foliage
 * leaves a shadow in it.
 */
function fillMasses(
  region: Region,
  random: () => number,
  levels: number,
  isCovered: (x: number, y: number) => boolean
): PatternPixel[] {
  const scale = Math.sqrt(region.pixels.length);
  const width = region.right - region.left + 1;
  const height = region.bottom - region.top + 1;
  const radius = Math.max(4, scale * 0.3);
  const clumps = spread(region.pixels, radius * 1.05, random).map((p) => ({
    x: p.x,
    y: p.y,
    r: radius * (1.05 + random() * 0.3),
    z: random() * radius * 0.35
  }));
  const tip = Math.max(3, scale * 0.17);
  const zigzags = [0, 1, 2].map(() => createZigzag(tip, random));
  const reach = Math.min(3.4, tip * 0.36);
  const covered = region.pixels.filter(({ x, y }) => isCovered(x, y));

  const shades = new Map<string, number>();
  region.pixels.forEach(({ x, y }) => {
    const band = Math.floor((y - region.top) / (scale * 0.4));
    const wave = zigzags[band % 3](x - region.left);
    const py = y - wave * reach;
    // From -1 at the bottom right to 1 at the top left.
    const u = ((x - region.left) / width) * 2 - 1;
    const v = ((py - region.top) / height) * 2 - 1;
    const whole = -(u * 0.5 + v * 0.85);
    let top = -Infinity;
    let own = 0;
    clumps.forEach((clump) => {
      const nx = (x - clump.x) / clump.r;
      const ny = (py - clump.y) / clump.r;
      const z = clump.z + (1 - nx * nx - ny * ny) * clump.r;
      if (z > top) {
        top = z;
        own = Math.max(-1, Math.min(1, nx * LIGHT.x + ny * LIGHT.y));
      }
    });
    const light = whole * 0.68 + own * 0.62;
    // Even steps of light, from 0 in the dark to the lightest level.
    let level = Math.floor((light + 0.5) * (levels - 2) + 1);
    // Only what faces the sky gets the lightest one.
    const highest = whole > 0.3 ? levels - 1 : levels - 2;
    level = Math.max(0, Math.min(highest, level));
    if (level > 0 && covered.length) {
      const distance = Math.min(
        ...covered.map((p) => Math.hypot((p.x - x) * 0.8, p.y - y - 1))
      );
      // The shadow of the branches fades out, one level at a time.
      const reach = Math.min(4, scale * 0.05);
      const isolated = Math.floor((distance - wave * 1.8) / reach);
      level = Math.min(level, Math.max(0, isolated));
    }
    shades.set(x + "," + y, level);
  });
  removeSpecks(shades, Math.max(4, scale * 0.35));
  const pixels = new Map<string, PatternPixel>();
  region.pixels.forEach(({ x, y }) => {
    const shade = shades.get(x + "," + y) as number;
    pixels.set(x + "," + y, { x, y, shade, color: "main" });
  });
  addOutline(pixels, -1);
  return [...pixels.values()];
}

/** A tuft of wide blades that fan out to the contour, light at their tips. */
function fillGrass(region: Region, random: () => number): PatternPixel[] {
  const width = region.right - region.left + 1;
  const height = region.bottom - region.top + 1;
  const base = {
    x: (region.left + region.right) / 2,
    y: region.bottom - Math.max(1, height * 0.1)
  };
  const count = Math.max(5, Math.min(11, Math.round((width + height) / 7)));
  const thick = Math.max(1.5, Math.min(3.2, (width + height) / 26));
  const blades = Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
    const angle = t * 1.5 + (random() - 0.5) * 0.22;
    return { t, dx: Math.sin(angle), dy: -Math.cos(angle) };
  });
  // The tall ones of the middle are behind.
  blades.sort((a, b) => Math.abs(a.t) - Math.abs(b.t));
  // A few short ones in front hide where they all start.
  [-0.45, 0.4, 0].forEach((t) =>
    blades.push({ t: t + 2, dx: Math.sin(t * 2), dy: -Math.cos(t * 2) })
  );
  const pixels = new Map<string, PatternPixel>();
  blades.forEach(({ t, dx, dy }) => {
    let length = 1;
    while (region.has(base.x + dx * length, base.y + dy * length)) {
      length += 0.5;
    }
    length *= t > 1 ? 0.5 : 0.82 + random() * 0.18;
    const blade = new Map<string, PatternPixel>();
    const steps = Math.ceil(length * 2);
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      // The tip bends down, outward.
      const bend = s * s * length * 0.16;
      const x = base.x + dx * length * s + Math.sign(dx) * bend * 0.7;
      const y = base.y + dy * length * s + bend * (0.4 + Math.abs(dx));
      const r = Math.max(0.55, thick * Math.min(1, 0.55 + s, (1 - s) * 2.6));
      for (let py = Math.floor(y - r); py <= Math.ceil(y + r); py++) {
        for (let px = Math.floor(x - r); px <= Math.ceil(x + r); px++) {
          if (Math.hypot(px - x, py - y) <= r) {
            const lit = (px - x) * LIGHT.x + (py - y) * LIGHT.y;
            const shade =
              s > 0.62 && lit > 0 ? 2 : s < 0.3 || lit < -0.45 ? -1 : 0;
            blade.set(px + "," + py, { x: px, y: py, shade, color: "main" });
          }
        }
      }
    }
    addOutline(blade);
    blade.forEach((pixel, key) => pixels.set(key, pixel));
  });
  return [...pixels.values()].filter(({ y }) => y <= region.bottom + 1);
}

/** Round boulders piled up, in flat facets, dark at the bottom right. */
function fillRock(region: Region, random: () => number): PatternPixel[] {
  const scale = Math.sqrt(region.pixels.length);
  const width = region.right - region.left + 1;
  const height = region.bottom - region.top + 1;
  const lumps = spread(region.pixels, scale * 0.5, random).map((p) => ({
    ...p,
    r: scale * (0.42 + random() * 0.12)
  }));
  const shades = new Map<string, number>();
  region.pixels.forEach(({ x, y }) => {
    let top = -Infinity;
    let own = 0;
    lumps.forEach((lump) => {
      const nx = (x - lump.x) / lump.r;
      const ny = (y - lump.y) / lump.r;
      const z = 1 - nx * nx - ny * ny - (lump.y - region.top) / height / 3;
      if (z > top) {
        top = z;
        // Few directions: each one is a facet.
        const turn = Math.PI / 4;
        const angle = Math.round(Math.atan2(ny, nx) / turn) * turn;
        const slope = Math.min(1, Math.hypot(nx, ny));
        own =
          (Math.cos(angle) * LIGHT.x + Math.sin(angle) * LIGHT.y) *
          (slope > 0.3 ? 1 : 0.35);
      }
    });
    const u = ((x - region.left) / width) * 2 - 1;
    const v = ((y - region.top) / height) * 2 - 1;
    const light = -(u * 0.45 + v * 0.8) * 0.8 + own * 0.45;
    const shade = light > 0.72 ? 2 : light > 0.3 ? 1 : light > -0.25 ? 0 : -1;
    shades.set(x + "," + y, shade);
  });
  removeSpecks(shades, Math.max(3, scale * 0.3));
  const pixels = new Map<string, PatternPixel>();
  shades.forEach((shade, key) => {
    const [x, y] = key.split(",").map(Number);
    pixels.set(key, { x, y, shade, color: "main" });
  });
  // A black line would be too hard around a stone.
  addOutline(pixels, -1);
  return [...pixels.values()];
}

/** Bark, with a light side and a dark side. */
function fillWood(region: Region): PatternPixel[] {
  const borders = getBorders(region);
  const depths = new Map(
    borders.map((p) => [p.x + "," + p.y, p.distance] as const)
  );
  const pixels = new Map<string, PatternPixel>();
  borders.forEach((p) => {
    let half = 1;
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = Math.abs(dy) - 7; dx <= 7 - Math.abs(dy); dx++) {
        half = Math.max(half, depths.get(p.x + dx + "," + (p.y + dy)) || 0);
      }
    }
    const light =
      (p.outX * LIGHT.x + p.outY * LIGHT.y) * (1.15 - p.distance / half);
    const isEdge = p.distance === 0;
    let shade = light > 0.22 ? 1 : light > -0.18 ? 0 : -1;
    if (isEdge) {
      shade = OUTLINE;
    }
    pixels.set(p.x + "," + p.y, { x: p.x, y: p.y, shade, color: "main" });
  });
  return [...pixels.values()];
}

/**
 * The shades are steps along a palette row, except for "masses", where they are
 * levels: from 0, the darkest, with -1 for the outline.
 */
export function getContourFill(
  contour: PatternPoint[],
  material: FillMaterial,
  size: number,
  seed: number,
  isMixed: boolean,
  /** Where the drawing hides the fill. */
  isCovered: (x: number, y: number) => boolean = () => false,
  /** How many shades a foliage has. */
  levels = 5
): PatternPixel[] {
  if (!contour.length) {
    return [];
  }
  const random = createRandom(seed);
  const line = smoothContour(contour, material === "wood" ? 1 : 3);
  const region = getContourRegion(
    material === "masses" ? addBumps(line, random) : line
  );
  if (material === "wood") {
    return fillWood(region);
  }
  if (material === "masses") {
    return fillMasses(region, random, levels, isCovered);
  }
  if (material === "grass") {
    return fillGrass(region, random);
  }
  if (material === "rock") {
    return fillRock(region, random);
  }
  const inner = getBorders(region).filter((p) => p.distance >= size * 0.12);
  const points = spread(
    inner.length ? inner : region.pixels,
    size * (size > 9 ? 0.44 : 0.52),
    random
  );
  return getPatternPixels(points, {
    shape: "leaf",
    size,
    seed,
    isMixed,
    isSparse: false
  });
}
