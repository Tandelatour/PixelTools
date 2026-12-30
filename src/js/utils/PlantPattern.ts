import {
  PLANT_SHAPES,
  type PlantShapeId,
  type ShapeTone,
  createRandom,
  getPlantShapePixels
} from "@/utils/PlantShapes";

/**
 * Foliage painted as one mass. The brush only collects points; the leaves are
 * then laid out together, so that the whole has a volume: they point outward,
 * those facing the light are bright and on top, the others stay dark behind.
 */

export type PatternPoint = { x: number; y: number };

export type PatternPixel = {
  x: number;
  y: number;
  /** Steps along the palette row: negative is darker, 0 the chosen color. */
  shade: number;
  color: "main" | "second";
};

export type PatternOptions = {
  shape: PlantShapeId;
  size: number;
  seed: number;
  isMixed: boolean;
  /** Separate shapes, rather than one dense foliage. */
  isSparse: boolean;
};

type Leaf = {
  x: number;
  y: number;
  /** Direction toward the outside of the mass, 0 in its middle. */
  outX: number;
  outY: number;
  light: number;
  isSecond: boolean;
  variant: number;
};

const LIGHT = { x: -0.5, y: -0.87 };
const DEEP = -3;

/*
 * Leaves drawn by hand, tip at the top, or at the top right for the diagonal:
 * l and r are the two halves, v the vein. Bigger ones are computed.
 */
const LEAF_DRAWINGS: {
  size: number;
  straight: string[];
  diagonal: string[];
}[] = [
  {
    size: 4,
    straight: [".v.", "lvr", "lvr", ".v."],
    diagonal: [".lv", "lvr", "vr."]
  },
  {
    size: 6,
    straight: ["..v..", ".lvr.", "llvrr", "llvrr", ".lvr.", "..v.."],
    diagonal: ["...lv", ".llvr", ".lvr.", "lvrr.", "vr..."]
  },
  {
    size: 9,
    straight: [
      "...v...",
      "..lvr..",
      ".llvrr.",
      "lllvrrr",
      "lllvrrr",
      "lllvrrr",
      ".llvrr.",
      "..lvr..",
      "...v..."
    ],
    diagonal: [
      "......lv",
      "...lllvr",
      "..lllvr.",
      "..llvrr.",
      ".llvrrr.",
      ".lvrrr..",
      "lvrr....",
      "vr......"
    ]
  }
];

type LeafPixel = { x: number; y: number; part: string };

/** The drawing of a leaf turned to one of 8 directions, around its center. */
function getLeafPixels(size: number, direction: number): LeafPixel[] {
  const drawing = LEAF_DRAWINGS.find((d) => d.size >= size) || LEAF_DRAWINGS[2];
  const rows = direction % 2 ? drawing.diagonal : drawing.straight;
  const pixels: LeafPixel[] = [];
  const cx = (rows[0].length - 1) / 2;
  const cy = (rows.length - 1) / 2;
  rows.forEach((row, y) => {
    [...row].forEach((part, x) => {
      if (part === ".") {
        return;
      }
      let dx = x - cx;
      let dy = y - cy;
      for (let i = 0; i < Math.floor(direction / 2); i++) {
        [dx, dy] = [-dy, dx];
      }
      pixels.push({ x: Math.floor(dx + 0.5), y: Math.floor(dy + 0.5), part });
    });
  });
  return pixels;
}

const TONE_SHADES: Record<ShapeTone, number> = {
  outline: -1,
  dark: 0,
  base: 1,
  light: 2,
  accent: 1
};

/** Smooth noise between 0 and 1, for patches of the second color. */
function getNoise(x: number, y: number, seed: number): number {
  const at = (i: number, j: number) =>
    createRandom(seed + i * 7919 + j * 104729)();
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
  const bottom = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Thin shapes, that need more of them to fill the same area. */
const NARROW_SHAPES: PlantShapeId[] = ["blade", "stem", "branch"];

/** Tries a few points around the brush; keeps those far enough from others. */
export function addPatternPoints(
  points: PatternPoint[],
  center: PatternPoint,
  { shape, size, isSparse }: PatternOptions,
  random: () => number
): void {
  const spread = size * (isSparse ? 1.3 : 0.9);
  const isNarrow = NARROW_SHAPES.includes(shape);
  const gap =
    size * (isSparse ? 1.25 : isNarrow ? 0.36 : size > 9 ? 0.44 : 0.52);
  for (let i = 0; i < 14; i++) {
    const angle = random() * 2 * Math.PI;
    const radius = i === 0 ? 0 : Math.sqrt(random()) * spread;
    const x = center.x + Math.cos(angle) * radius;
    const y = center.y + Math.sin(angle) * radius;
    if (points.every((p) => Math.hypot(p.x - x, p.y - y) >= gap)) {
      points.push({ x, y });
    }
  }
}

function getLeaves(points: PatternPoint[], options: PatternOptions): Leaf[] {
  const reach = options.size * 2.6;
  return points.map((point, index) => {
    const random = createRandom(options.seed + index * 31);
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    points.forEach((other) => {
      const dx = other.x - point.x;
      const dy = other.y - point.y;
      if (dx * dx + dy * dy < reach * reach) {
        sumX += dx;
        sumY += dy;
        count++;
      }
    });
    // The neighbors are on the inner side: outside is the other way.
    const outX = (-sumX / count / reach) * 2.4;
    const outY = (-sumY / count / reach) * 2.4;
    const noise = getNoise(
      point.x / (options.size * 2.2),
      point.y / (options.size * 2.2),
      options.seed
    );
    return {
      x: point.x,
      y: point.y,
      outX,
      outY,
      light:
        outX * LIGHT.x +
        outY * LIGHT.y +
        (noise - 0.5) * 0.9 +
        (random() - 0.5) * 0.25,
      isSecond:
        options.isMixed &&
        getNoise(
          point.x / options.size + 50,
          point.y / options.size,
          options.seed
        ) > 0.62,
      variant: random()
    };
  });
}

/** Fills the pinholes: empty pixels with foliage on three sides or more. */
function fillGaps(pixels: Map<string, PatternPixel>): void {
  const get = (x: number, y: number) => pixels.get(x + "," + y);
  for (let pass = 0; pass < 2; pass++) {
    const gaps = new Map<string, PatternPixel>();
    pixels.forEach(({ x, y }) => {
      [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1]
      ].forEach(([col, row]) => {
        const sides = [
          get(col + 1, row),
          get(col - 1, row),
          get(col, row + 1),
          get(col, row - 1)
        ].filter((side) => side !== undefined);
        if (!get(col, row) && sides.length >= 3) {
          const { color } = sides[0];
          gaps.set(col + "," + row, { x: col, y: row, shade: DEEP, color });
        }
      });
    });
    gaps.forEach((gap, key) => pixels.set(key, gap));
  }
}

export function getPatternPixels(
  points: PatternPoint[],
  options: PatternOptions
): PatternPixel[] {
  const { shape, size } = options;
  const pixels = new Map<string, PatternPixel>();
  const set = (pixel: PatternPixel) =>
    pixels.set(pixel.x + "," + pixel.y, pixel);
  const leaves = getLeaves(points, options);
  const isUpright = !PLANT_SHAPES.some((s) => s.id === shape && s.isAlong);

  // The dark inside of the foliage, seen between the leaves.
  const radius = size * 0.5;
  (options.isSparse ? [] : leaves).forEach((leaf) => {
    for (let dy = -Math.ceil(radius); dy <= radius; dy++) {
      for (let dx = -Math.ceil(radius); dx <= radius; dx++) {
        if (Math.hypot(dx, dy) <= radius) {
          set({
            x: Math.round(leaf.x - leaf.outX * size * 0.3) + dx,
            y: Math.round(leaf.y - leaf.outY * size * 0.3) + dy,
            shade: DEEP,
            color: leaf.isSecond ? "second" : "main"
          });
        }
      }
    }
  });

  leaves.sort((a, b) => a.light - b.light);
  leaves.forEach((leaf) => {
    const level = Math.max(-1, Math.min(1.4, leaf.light * 2.2 - 0.1));
    const base = Math.round(level);
    const color = leaf.isSecond ? "second" : "main";
    // Outward and a little down, as leaves hang, each with its own turn.
    const angle =
      Math.atan2(leaf.outY + 0.25, leaf.outX) + (leaf.variant - 0.5) * 2.2;
    const x = Math.round(leaf.x);
    const y = Math.round(leaf.y);
    const stamp: PatternPixel[] = [];
    if (shape === "leaf" && size <= 9) {
      const direction = (Math.round(angle / (Math.PI / 4)) + 2 + 16) % 8;
      // The half that faces the light, for a tip in this direction.
      const heading = ((direction - 2) * Math.PI) / 4;
      const isLeftLit =
        Math.sin(heading) * LIGHT.x - Math.cos(heading) * LIGHT.y > 0;
      getLeafPixels(size, direction).forEach((p) => {
        const isLit = p.part === "v" || (p.part === "l") === isLeftLit;
        stamp.push({
          x: x + p.x,
          y: y + p.y,
          shade: base + (isLit ? 1 : 0),
          color
        });
      });
    } else {
      const length = size * (0.9 + leaf.variant * 0.2) - 1;
      const dx = isUpright ? length / 2 : (Math.cos(angle) * length) / 2;
      const dy = isUpright ? length / 2 : (Math.sin(angle) * length) / 2;
      getPlantShapePixels(
        shape,
        {
          x0: Math.round(x - dx),
          y0: Math.round(y - dy),
          x1: Math.round(x + dx),
          y1: Math.round(y + dy)
        },
        1,
        options.seed + Math.floor(leaf.variant * 1000)
      ).forEach((p) =>
        stamp.push({
          x: p.x,
          y: p.y,
          shade: base + TONE_SHADES[p.tone],
          color: p.tone === "accent" ? "second" : color
        })
      );
    }
    // Its shadow detaches it from the leaves behind.
    stamp.forEach((p) => {
      [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 0]
      ].forEach(([dx, dy]) => {
        const behind = pixels.get(p.x + dx + "," + (p.y + dy));
        if (behind) {
          behind.shade = Math.min(behind.shade, base - 2);
        }
      });
    });
    stamp.forEach(set);
  });
  if (!options.isSparse) {
    fillGaps(pixels);
  }
  return [...pixels.values()];
}
