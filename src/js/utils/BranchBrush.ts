import { createRandom } from "@/utils/PlantShapes";

/**
 * Turns a line drawn by hand into a trunk, a branch or a root: smooth, thinner
 * toward its end, round, with a dark outline. A thick upright one gets
 * roots at its foot.
 */

export type BranchPoint = { x: number; y: number };

export type BranchPixel = {
  x: number;
  y: number;
  /** Steps along the palette row: negative is darker, 0 the chosen color. */
  shade: number;
  isOutline: boolean;
  /** How far from the start of the line, in pixels. */
  distance: number;
};

type Sample = BranchPoint & { distance: number; radius: number };

const OUTLINE = -4;

/** Evens out the tremors of the hand, but keeps both ends. */
function smooth(points: BranchPoint[], reach: number): BranchPoint[] {
  return points.map((point, i) => {
    const span = Math.min(reach, i, points.length - 1 - i);
    if (span < 1) {
      return point;
    }
    let x = 0;
    let y = 0;
    for (let j = i - span; j <= i + span; j++) {
      x += points[j].x;
      y += points[j].y;
    }
    return { x: x / (2 * span + 1), y: y / (2 * span + 1) };
  });
}

/** Points at regular steps along the line. */
function resample(points: BranchPoint[], step: number): BranchPoint[] {
  const result = [points[0]];
  let last = points[0];
  points.forEach((point) => {
    let gap = Math.hypot(point.x - last.x, point.y - last.y);
    while (gap >= step) {
      last = {
        x: last.x + ((point.x - last.x) * step) / gap,
        y: last.y + ((point.y - last.y) * step) / gap
      };
      result.push(last);
      gap = Math.hypot(point.x - last.x, point.y - last.y);
    }
  });
  return result;
}

function getSamples(
  points: BranchPoint[],
  width: number,
  random: () => number
): Sample[] {
  const step = 0.5;
  const line = smooth(
    resample(points, step),
    Math.round(Math.max(4, width * 0.9) / step)
  );
  const phase = random() * 6;
  return line.map((point, i) => {
    const t = line.length > 1 ? i / (line.length - 1) : 0;
    // A short line has no room to get thin.
    const taper = Math.min(0.68, (line.length * step) / (width * 6));
    const bump = Math.sin(i * step * 0.42 + phase) * 0.05;
    return {
      ...point,
      distance: i * step,
      radius: Math.max(
        0.7,
        (width / 2) * (1 - taper * Math.pow(t, 1.15) + bump)
      )
    };
  });
}

/** The lower end of a trunk: thick, long enough, and rather upright. */
function getFoot(samples: Sample[], width: number): Sample | null {
  const first = samples[0];
  const last = samples[samples.length - 1];
  const rise = first.y - last.y;
  const isTrunk =
    width >= 9 &&
    Math.abs(rise) > width &&
    Math.abs(rise) > Math.abs(first.x - last.x);
  return isTrunk ? (rise > 0 ? first : last) : null;
}

/** The trunk gets wider at its foot, and splits into a few short roots. */
function addRoots(
  pixels: Map<string, BranchPixel>,
  foot: Sample,
  samples: Sample[],
  random: () => number
): void {
  const half = foot.radius;
  const height = Math.round(half * 1.9);
  const spread = half * 2.1;
  const bottom = Math.round(foot.y);
  // Where a root ends and the next one starts, from -1 to 1.
  const limits = [-1, -0.3, 0.32, 1].map((limit) =>
    Math.abs(limit) === 1 ? limit : limit + (random() - 0.5) * 0.24
  );
  pixels.forEach((pixel, key) => {
    if (pixel.y > bottom - 1) {
      pixels.delete(key);
    }
  });
  for (let y = bottom - height; y <= bottom + 2; y++) {
    const t = Math.min(1, (y - bottom + height) / height);
    // The foot follows a trunk that leans.
    const axis = samples.reduce((best, sample) =>
      Math.abs(sample.y - y) < Math.abs(best.y - y) ? sample : best
    );
    const reach = half + (spread - half) * Math.pow(t, 2.2);
    for (let x = Math.ceil(axis.x - reach); x <= axis.x + reach; x++) {
      const key = x + "," + y;
      const side = (x - axis.x) / reach;
      const next = limits.findIndex((limit, i) => i > 0 && side <= limit);
      const from = limits[Math.max(0, next - 1)];
      const middle = (from + limits[next]) / 2;
      const across = (side - middle) / ((limits[next] - from) / 2);
      // Each root ends in a round toe, the outer ones a little higher.
      const low = 2.4 * (1 - across * across) - 1.6 * middle * middle;
      if (y > bottom + low - 0.6) {
        pixels.delete(key);
        continue;
      }
      const isFold =
        side - from < 1 / reach && next > 1 && y > bottom - half * 0.55;
      const known = pixels.get(key);
      if (known && !isFold) {
        continue;
      }
      const isLit = side < -0.25 && side > -0.8 && y < bottom;
      pixels.set(key, {
        x,
        y,
        shade: isFold ? OUTLINE : isLit ? 1 : 0,
        isOutline: false,
        distance: foot.distance
      });
    }
  }
}

export function getBranchPixels(
  points: BranchPoint[],
  width: number,
  seed: number,
  /** Starts on wood already drawn: a branch, without roots of its own. */
  isGrafted = false
): BranchPixel[] {
  const random = createRandom(seed);
  const samples = getSamples(points, width, random);
  const foot = isGrafted ? null : getFoot(samples, width);
  const nearest = new Map<string, { depth: number; index: number }>();
  samples.forEach(({ x, y, radius }, index) => {
    for (let py = Math.floor(y - radius); py <= Math.ceil(y + radius); py++) {
      for (let px = Math.floor(x - radius); px <= Math.ceil(x + radius); px++) {
        const depth = Math.hypot(px - x, py - y) / radius;
        const key = px + "," + py;
        const known = nearest.get(key);
        if (depth <= 1 && (!known || depth < known.depth)) {
          nearest.set(key, { depth, index });
        }
      }
    }
  });

  const pixels = new Map<string, BranchPixel>();
  nearest.forEach(({ index }, key) => {
    const [x, y] = key.split(",").map(Number);
    const sample = samples[index];
    const before = samples[Math.max(0, index - 2)];
    const after = samples[Math.min(samples.length - 1, index + 2)];
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const tx = (after.x - before.x) / length;
    const ty = (after.y - before.y) / length;
    const dx = x - sample.x;
    const dy = y - sample.y;
    const side = (dx * ty - dy * tx) / sample.radius;
    // Only the side counts: the light does not change along a cylinder.
    // The left side is lit, or the upper one when the line lies down.
    const up = ty > 0 ? -1 : 1;
    const isLyingLeft = tx * up < 0 && Math.abs(ty) < 0.45;
    const light = side * 0.9 * (isLyingLeft ? -up : up);
    // The very edge stays in the shade of the bark.
    const shade = light > 0.24 && light < 0.8 ? 1 : light > -0.4 ? 0 : -1;
    pixels.set(key, {
      x,
      y,
      shade,
      isOutline: false,
      distance: sample.distance
    });
  });

  if (foot) {
    addRoots(pixels, foot, samples, random);
  }

  const outline = new Map<string, BranchPixel>();
  pixels.forEach(({ x, y, distance }) => {
    [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1]
    ].forEach(([col, row]) => {
      const key = col + "," + row;
      if (!pixels.has(key)) {
        outline.set(key, {
          x: col,
          y: row,
          shade: OUTLINE,
          isOutline: true,
          distance
        });
      }
    });
  });
  return [...outline.values(), ...pixels.values()];
}

export type ExistingPixel = "bark" | "bark-outline" | "other";

/**
 * Grafts a branch on the wood already drawn: where it starts, its outline does
 * not cut the trunk, and the bark of the trunk goes on into it.
 */
export function graftBranch(
  pixels: BranchPixel[],
  width: number,
  getExisting: (x: number, y: number) => ExistingPixel
): BranchPixel[] {
  return pixels.filter(({ x, y, isOutline, distance }) => {
    const existing = getExisting(x, y);
    if (existing === "other") {
      return true;
    }
    if (isOutline) {
      return distance > width * 1.4;
    }
    return existing === "bark-outline" || distance > width * 0.75;
  });
}
