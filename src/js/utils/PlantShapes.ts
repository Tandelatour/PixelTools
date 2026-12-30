/**
 * Plant shapes as lists of toned pixels, without any drawing or color.
 *
 * Shapes "along" a drag grow from its start (the base) to its end (the tip).
 * Shapes "in the box" fill the rectangle of the drag, standing on its bottom.
 */

export type ShapeTone =
  | "outline"
  | "dark"
  | "base"
  | "light"
  /** The second color: heart of a flower, trunk of a fir. */
  | "accent";

export type PlantShapeId =
  | "leaf"
  | "blade"
  | "petal"
  | "stem"
  | "branch"
  | "grass"
  | "flower"
  | "foliage"
  | "bush"
  | "fir"
  | "rock";

export type PlantShapeInfo = {
  id: PlantShapeId;
  label: string;
  /** Drawn from base to tip, rather than in the dragged box. */
  isAlong: boolean;
};

export const PLANT_SHAPES: PlantShapeInfo[] = [
  { id: "leaf", label: "Leaf", isAlong: true },
  { id: "blade", label: "Long leaf", isAlong: true },
  { id: "petal", label: "Petal", isAlong: true },
  { id: "stem", label: "Stem", isAlong: true },
  { id: "branch", label: "Branch", isAlong: true },
  { id: "grass", label: "Grass", isAlong: false },
  { id: "flower", label: "Flower", isAlong: false },
  { id: "foliage", label: "Foliage", isAlong: false },
  { id: "bush", label: "Bush", isAlong: false },
  { id: "fir", label: "Fir tree", isAlong: false },
  { id: "rock", label: "Rock", isAlong: false }
];

export type ShapeDrag = { x0: number; y0: number; x1: number; y1: number };
export type TonedPixel = { x: number; y: number; tone: ShapeTone };

type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

/** The pixels of a shape: a later part covers the earlier ones. */
class Tones {
  pixels = new Map<string, TonedPixel>();

  set(x: number, y: number, tone: ShapeTone): void {
    this.pixels.set(x + "," + y, { x, y, tone });
  }

  has(x: number, y: number): boolean {
    return this.pixels.has(x + "," + y);
  }

  isEdge(x: number, y: number): boolean {
    return (
      !this.has(x - 1, y) ||
      !this.has(x + 1, y) ||
      !this.has(x, y - 1) ||
      !this.has(x, y + 1)
    );
  }

  /** Darkens the border, inside the shape so that it keeps its bounds. */
  outline(): void {
    this.pixels.forEach((pixel) => {
      if (this.isEdge(pixel.x, pixel.y)) {
        pixel.tone = "outline";
      }
    });
  }
}

/** Numbers between 0 and 1, always the same for the same seed. */
export function createRandom(seed: number): () => number {
  let state = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getBox(drag: ShapeDrag): Box {
  const left = Math.min(drag.x0, drag.x1);
  const right = Math.max(drag.x0, drag.x1);
  const top = Math.min(drag.y0, drag.y1);
  const bottom = Math.max(drag.y0, drag.y1);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left + 1,
    height: bottom - top + 1
  };
}

/** Half width of a leaf or petal, relative to its widest, from base to tip. */
function getLeafProfile(id: "leaf" | "blade" | "petal", t: number): number {
  if (id === "petal") {
    return t < 0.65
      ? Math.pow(Math.sin((Math.PI / 2) * (t / 0.65)), 1.2)
      : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.65) / 0.38, 2)));
  }
  return Math.sin(Math.PI * Math.pow(t, 0.8));
}

const LEAF_WIDTHS = { leaf: 0.27, blade: 0.12, petal: 0.3 };

function addLeaf(
  tones: Tones,
  id: "leaf" | "blade" | "petal",
  drag: ShapeDrag,
  outlinedLength = 10
): void {
  const dx = drag.x1 - drag.x0;
  const dy = drag.y1 - drag.y0;
  const length = Math.hypot(dx, dy);
  if (length < 1) {
    tones.set(drag.x0, drag.y0, "base");
    return;
  }
  const ux = dx / length;
  const uy = dy / length;
  const halfWidth = Math.max(length * LEAF_WIDTHS[id], 0.6);
  // The side of the axis that faces the light, which comes from the top left.
  const litSide = uy - ux * 1.01 < 0 ? 1 : -1;

  const leaf = new Tones();
  const margin = Math.ceil(halfWidth) + 1;
  const box = getBox(drag);
  for (let y = box.top - margin; y <= box.bottom + margin; y++) {
    for (let x = box.left - margin; x <= box.right + margin; x++) {
      const t = ((x - drag.x0) * ux + (y - drag.y0) * uy) / length;
      if (t < 0 || t > 1) {
        continue;
      }
      const side = ((x - drag.x0) * uy - (y - drag.y0) * ux) * litSide;
      const width = halfWidth * getLeafProfile(id, t);
      if (Math.abs(side) > width + 0.05) {
        continue;
      }
      let tone: ShapeTone = side < -0.5 ? "dark" : "base";
      if (side > width * 0.35 && t > 0.2 && t < 0.85 && halfWidth > 1.5) {
        tone = "light";
      }
      leaf.set(x, y, tone);
    }
  }

  // The axis keeps the pointed ends in one piece, and draws the vein.
  const isLarge = length >= outlinedLength && halfWidth >= 2.5;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const axis: [number, number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(drag.x0 + (dx * i) / steps);
    const y = Math.round(drag.y0 + (dy * i) / steps);
    axis.push([x, y, i / steps]);
    if (!leaf.has(x, y)) {
      leaf.set(x, y, "base");
    }
  }
  if (isLarge) {
    leaf.outline();
    if (id !== "petal") {
      axis.forEach(([x, y, t]) => {
        if (t < 0.8) {
          leaf.set(x, y, "outline");
        }
      });
    }
  }
  leaf.pixels.forEach((pixel) => tones.set(pixel.x, pixel.y, pixel.tone));
}

/** Points of a stem that leaves the ground upright, then leans to the tip. */
function getStemPoints(drag: ShapeDrag): { x: number; y: number }[] {
  const dx = drag.x1 - drag.x0;
  const dy = drag.y1 - drag.y0;
  const isUpright = Math.abs(dy) >= Math.abs(dx) * 0.4;
  const controlX = drag.x0 + dx * (isUpright ? 0.1 : 0.5);
  const controlY = drag.y0 + dy * (isUpright ? 0.6 : 0.5);
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 3));
  const points: { x: number; y: number }[] = [];
  const add = (x: number, y: number) => {
    const last = points[points.length - 1];
    if (last && last.x === x && last.y === y) {
      return;
    }
    // Two steps around a corner: drop the corner, for a clean diagonal line.
    const previous = points[points.length - 2];
    if (
      previous &&
      Math.abs(previous.x - x) === 1 &&
      Math.abs(previous.y - y) === 1
    ) {
      points.pop();
    }
    points.push({ x, y });
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = 1 - t;
    add(
      Math.round(s * s * drag.x0 + 2 * s * t * controlX + t * t * drag.x1),
      Math.round(s * s * drag.y0 + 2 * s * t * controlY + t * t * drag.y1)
    );
  }
  return points;
}

function addStem(tones: Tones, drag: ShapeDrag, thickness: number): void {
  const stem = new Tones();
  getStemPoints(drag).forEach(({ x, y }) => {
    const offset = Math.floor(thickness / 2);
    const radius = thickness / 2;
    for (let i = 0; i < thickness; i++) {
      for (let j = 0; j < thickness; j++) {
        const distance = Math.hypot(i + 0.5 - radius, j + 0.5 - radius);
        if (thickness < 3 || distance <= radius) {
          stem.set(x - offset + i, y - offset + j, "base");
        }
      }
    }
  });
  if (thickness >= 5) {
    stem.outline();
  }
  // Light on the left or top edge, shadow on the opposite one.
  const inner = [...stem.pixels.values()].filter((p) => p.tone === "base");
  const edge = thickness >= 5 ? 2 : 1;
  inner.forEach((pixel) => {
    if (thickness < 2) {
      return;
    }
    if (
      !stem.has(pixel.x + edge, pixel.y) ||
      !stem.has(pixel.x, pixel.y + edge)
    ) {
      pixel.tone = "dark";
    } else if (thickness >= 3 && !stem.has(pixel.x - edge, pixel.y)) {
      pixel.tone = "light";
    }
  });
  stem.pixels.forEach((pixel) => tones.set(pixel.x, pixel.y, pixel.tone));
}

/** Small leaves of a branch are clearer without an outline. */
const BRANCH_OUTLINED_LEAF = 16;

function addBranch(tones: Tones, drag: ShapeDrag, thickness: number): void {
  addStem(tones, drag, thickness);
  const points = getStemPoints(drag);
  const length = points.length;
  const leafLength = Math.max(3, length * 0.32);
  const gap = Math.max(3, Math.round(leafLength * 0.5));
  let side = 1;
  for (
    let i = Math.round(length * 0.25);
    i < length - leafLength * 0.75;
    i += gap
  ) {
    const point = points[i];
    const before = points[Math.max(0, i - 3)];
    const after = points[Math.min(length - 1, i + 3)];
    const angle =
      Math.atan2(after.y - before.y, after.x - before.x) + side * 0.95;
    const size = leafLength * (1.1 - (0.55 * i) / length);
    addLeaf(
      tones,
      "leaf",
      {
        x0: point.x,
        y0: point.y,
        x1: Math.round(point.x + Math.cos(angle) * size),
        y1: Math.round(point.y + Math.sin(angle) * size)
      },
      BRANCH_OUTLINED_LEAF
    );
    side = -side;
  }
  // The last leaf ends the branch, at the tip of the drag.
  const start = points[Math.max(0, Math.round(length - 1 - leafLength * 0.7))];
  addLeaf(
    tones,
    "leaf",
    { x0: start.x, y0: start.y, x1: drag.x1, y1: drag.y1 },
    BRANCH_OUTLINED_LEAF
  );
}

function addGrass(tones: Tones, box: Box, random: () => number): void {
  const count = Math.max(1, Math.min(24, Math.round(box.width / 2.4)));
  const blades = [];
  for (let i = 0; i < count; i++) {
    const position = count === 1 ? 0.5 : i / (count - 1);
    const center = 1 - Math.abs(position - 0.5) * 2;
    // The middle blade is the tallest: it reaches the top of the box.
    const isTallest = i === Math.floor(count / 2);
    blades.push({
      position,
      height: isTallest
        ? 1
        : Math.min(1, 0.4 + center * 0.4 + (random() - 0.3) * 0.3),
      tone: (["dark", "base", "light"] as const)[
        isTallest ? 1 : Math.floor(random() * 3)
      ]
    });
  }
  // The dark blades are behind, the light ones in front.
  const order = { dark: 0, base: 1, light: 2 };
  blades.sort((a, b) => order[a.tone] - order[b.tone]);

  const thickness = Math.max(1, Math.round(Math.min(box.width, 60) / 18));
  blades.forEach((blade) => {
    const span = box.width - 1;
    const tipX = box.left + blade.position * span;
    const baseX = box.left + (0.5 + (blade.position - 0.5) * 0.6) * span;
    const rows = Math.max(1, Math.round(blade.height * box.height));
    for (let i = 0; i < rows; i++) {
      const t = rows === 1 ? 0 : i / (rows - 1);
      const x = Math.round(baseX + (tipX - baseX) * t * t);
      const width = Math.max(1, Math.round(thickness * (1 - t) + 0.5));
      for (let j = 0; j < width; j++) {
        const col = x - Math.floor(width / 2) + j;
        if (col >= box.left && col <= box.right) {
          tones.set(col, box.bottom - i, blade.tone);
        }
      }
    }
  });
}

function addFlower(tones: Tones, box: Box): void {
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const rx = box.width / 2;
  const ry = box.height / 2;
  const size = Math.min(box.width, box.height);
  // Four petals fit a small grid better than five.
  const count = size < 12 ? 4 : 5;
  const petals = Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
    return { x: Math.cos(angle) * 0.56, y: Math.sin(angle) * 0.56 };
  });
  const petalRadius = count === 4 ? 0.45 : 0.43;
  const heart = size < 5 ? 0.35 : 0.27;

  for (let y = box.top; y <= box.bottom; y++) {
    for (let x = box.left; x <= box.right; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const distances = petals
        .map((petal) => Math.hypot(nx - petal.x, ny - petal.y))
        .sort((a, b) => a - b);
      const radius = Math.hypot(nx, ny);
      if (distances[0] > petalRadius && radius > 0.4) {
        continue;
      }
      let tone: ShapeTone = "base";
      if (size >= 9 && (distances[1] - distances[0]) * size < 1.6) {
        tone = "dark";
      } else if (nx + ny > 0.75 || radius < heart + 0.12) {
        tone = "dark";
      } else if (nx + ny < -0.45) {
        tone = "light";
      }
      tones.set(x, y, tone);
    }
  }
  if (size >= 12) {
    tones.outline();
  }
  for (let y = box.top; y <= box.bottom; y++) {
    for (let x = box.left; x <= box.right; x++) {
      if (Math.hypot((x - cx) / rx, (y - cy) / ry) <= heart) {
        tones.set(x, y, "accent");
      }
    }
  }
}

/** Round clumps of leaves, lit from the top left. */
function addFoliage(
  tones: Tones,
  box: Box,
  random: () => number,
  isBush: boolean
): void {
  const cx = (box.left + box.right) / 2;
  const rx = box.width / 2;
  // A bush is the top half of a foliage, cut by the ground.
  const ry = isBush ? box.height / 1.45 : box.height / 2;
  const cy = box.top - 0.5 + ry;
  const size = Math.min(box.width, box.height);
  const clumpSize = size < 14 ? 0.5 : 0.4;
  const count = size < 14 ? 5 : 7;

  const clumps = [{ x: 0.05, y: 0.1, r: 0.55 }];
  const shift = random();
  for (let i = 0; i < count; i++) {
    const angle = ((i + shift + random() * 0.35) * 2 * Math.PI) / count;
    const r = clumpSize * (0.85 + random() * 0.3);
    clumps.push({
      x: Math.cos(angle) * (1 - r),
      y: Math.sin(angle) * (1 - r),
      r
    });
  }
  // Every clump is a dark disc, with a smaller one inside it, then a light
  // spot, both moved toward the light. Merged, they make chunky clusters.
  const isInside = (gx: number, gy: number, shift: number, scale: number) =>
    clumps.some(
      (clump) =>
        Math.hypot(
          gx - clump.x + clump.r * shift * 0.6,
          gy - clump.y + clump.r * shift
        ) <=
        clump.r * scale
    );
  for (let y = box.top; y <= box.bottom; y++) {
    for (let x = box.left; x <= box.right; x++) {
      const gx = (x - cx) / rx;
      const gy = (y - cy) / ry;
      if (!isInside(gx, gy, 0, 1)) {
        continue;
      }
      // The clumps far from the light get smaller spots, then none.
      const shade = Math.max(0, gx * 0.6 + gy + 0.15);
      let tone: ShapeTone = "dark";
      if (isInside(gx, gy, 0.35, 0.45 - shade * 0.5)) {
        tone = "light";
      } else if (isInside(gx, gy, 0.2, 0.76 - shade * 0.35)) {
        tone = "base";
      }
      tones.set(x, y, tone);
    }
  }
  if (size >= 9) {
    tones.outline();
  }
}

function addFir(tones: Tones, box: Box): void {
  const cx = (box.left + box.right) / 2;
  const trunkHeight = box.height < 6 ? 0 : Math.round(box.height * 0.14);
  const treeHeight = box.height - trunkHeight;
  const treeBottom = box.bottom - trunkHeight;
  const tierCount = treeHeight < 10 ? 2 : treeHeight < 40 ? 3 : 4;
  const half = (box.width - 1) / 2;

  // From the bottom up: each tier covers the top of the one below it.
  for (let tier = tierCount - 1; tier >= 0; tier--) {
    const bottom =
      box.top + Math.round((treeHeight * (tier + 1)) / tierCount) - 1;
    const top = Math.max(
      box.top,
      Math.round(bottom - (treeHeight / tierCount) * 1.7)
    );
    const tierHalf = half * (0.5 + (0.5 * (tier + 1)) / tierCount);
    const rows = Math.max(1, bottom - top);
    for (let y = top; y <= bottom; y++) {
      const width = (tierHalf * (y - top)) / rows;
      for (let x = box.left; x <= box.right; x++) {
        const side = x - cx;
        if (Math.abs(side) > Math.max(width, box.width % 2 ? 0 : 0.5)) {
          continue;
        }
        // The lower edge rises between the tips of the branches.
        const isNotch =
          y === bottom &&
          tierHalf > 3 &&
          Math.abs(side) < width - 1.5 &&
          Math.abs(Math.round(side)) % 4 === 2;
        if (isNotch) {
          continue;
        }
        let tone: ShapeTone = "base";
        if (side > width * 0.3) {
          tone = "dark";
        } else if (side < -width * 0.3 && y > top + 1) {
          tone = "light";
        }
        if (y >= bottom - Math.floor(rows / 6) && rows > 4) {
          tone = "dark";
        }
        tones.set(x, y, tone);
      }
    }
  }
  if (Math.min(box.width, box.height) >= 12) {
    tones.outline();
  }

  const trunkHalf = Math.max(box.width % 2 ? 0 : 0.5, box.width * 0.07);
  for (let y = treeBottom + 1 - (trunkHeight ? 1 : 0); y <= box.bottom; y++) {
    for (let x = box.left; x <= box.right; x++) {
      if (Math.abs(x - cx) <= trunkHalf && !tones.has(x, y)) {
        tones.set(x, y, "accent");
      }
    }
  }
}

function addRock(tones: Tones, box: Box, random: () => number): void {
  const cx = (box.left + box.right) / 2;
  const rx = box.width / 2;
  const peak = -0.25 + random() * 0.4;
  const shoulderLeft = 0.18 + random() * 0.2;
  const shoulderRight = 0.22 + random() * 0.25;
  // Profile of the top, from left to right: [across, up].
  const profile = [
    [-1, 0.3],
    [-0.8, 1 - shoulderLeft],
    [peak - 0.25, 1],
    [peak + 0.25, 1],
    [0.78, 1 - shoulderRight],
    [1, 0.25]
  ];
  const getTop = (nx: number) => {
    for (let i = 1; i < profile.length; i++) {
      const [x0, y0] = profile[i - 1];
      const [x1, y1] = profile[i];
      if (nx <= x1) {
        return y0 + ((y1 - y0) * (nx - x0)) / (x1 - x0);
      }
    }
    return profile[profile.length - 1][1];
  };
  for (let x = box.left; x <= box.right; x++) {
    const nx = (x - cx) / rx;
    const rows = Math.max(1, Math.round(getTop(nx) * box.height));
    for (let i = 0; i < rows; i++) {
      const up = (i + 0.5) / box.height;
      let tone: ShapeTone = "base";
      // The ridge goes down from the peak, leaning to the right.
      const ridge = peak + 0.2 + (1 - up) * 0.35;
      if (nx > ridge || up < 0.12) {
        tone = "dark";
      } else if (up > 0.62 - (nx - peak) * 0.25) {
        tone = "light";
      }
      tones.set(x, box.bottom - i, tone);
    }
  }
  if (Math.min(box.width, box.height) >= 8) {
    tones.outline();
  }
}

/**
 * @param thickness of the stems, in pixels
 * @param seed picks one variant of the irregular shapes
 */
export function getPlantShapePixels(
  id: PlantShapeId,
  drag: ShapeDrag,
  thickness: number,
  seed: number
): TonedPixel[] {
  const tones = new Tones();
  const box = getBox(drag);
  switch (id) {
    case "leaf":
    case "blade":
    case "petal":
      addLeaf(tones, id, drag);
      break;
    case "stem":
      addStem(tones, drag, thickness);
      break;
    case "branch":
      addBranch(tones, drag, thickness);
      break;
    case "grass":
      addGrass(tones, box, createRandom(seed));
      break;
    case "flower":
      addFlower(tones, box);
      break;
    case "foliage":
      addFoliage(tones, box, createRandom(seed), false);
      break;
    case "bush":
      addFoliage(tones, box, createRandom(seed), true);
      break;
    case "fir":
      addFir(tones, box);
      break;
    case "rock":
      addRock(tones, box, createRandom(seed));
      break;
  }
  return [...tones.pixels.values()];
}

/** Smallest turn between two leaves in a row of a pattern. */
const MIN_TURN = Math.PI / 3;

/**
 * One shape of a pattern, around a point: leaves and stems take any direction,
 * the other shapes stay upright.
 */
export function getPatternDrag(
  id: PlantShapeId,
  center: { x: number; y: number },
  size: number,
  previousAngle: number,
  random: () => number
): { drag: ShapeDrag; angle: number } {
  const length = Math.max(1, size * (0.8 + random() * 0.4) - 1);
  const x = center.x + (random() - 0.5) * size * 0.7;
  const y = center.y + (random() - 0.5) * size * 0.7;
  const isAlong = PLANT_SHAPES.some(
    (shape) => shape.id === id && shape.isAlong
  );
  if (!isAlong) {
    const x0 = Math.round(x - length / 2);
    const y0 = Math.round(y - length / 2);
    const side = Math.round(length);
    return {
      drag: { x0, y0, x1: x0 + side, y1: y0 + side },
      angle: previousAngle
    };
  }
  const angle =
    previousAngle + MIN_TURN + random() * (2 * Math.PI - 2 * MIN_TURN);
  const dx = (Math.cos(angle) * length) / 2;
  const dy = (Math.sin(angle) * length) / 2;
  return {
    drag: {
      x0: Math.round(x - dx),
      y0: Math.round(y - dy),
      x1: Math.round(x + dx),
      y1: Math.round(y + dy)
    },
    angle
  };
}

/** Keeps only the border of a shape. */
export function getShapeContour(pixels: TonedPixel[]): TonedPixel[] {
  const tones = new Tones();
  pixels.forEach(({ x, y, tone }) => tones.set(x, y, tone));
  return pixels.filter(({ x, y }) => tones.isEdge(x, y));
}
