import { createRandom } from "@/utils/PlantShapes";

/**
 * Draws a whole tree or bush: calm leafy masses in a few flat shades, lit from
 * the top left, over a trunk that forks into the foliage. Pixels carry a
 * material and a shade, the colors come later.
 */

export type PlantMaterial = "leaf" | "bark" | "detail" | "shadow";

export type PlantPixel = {
  x: number;
  y: number;
  material: PlantMaterial;
  /** Place in the row of six shades of the material: 0 is the darkest. */
  shade: number;
};

export type PlantKind =
  | "oak"
  | "round"
  | "poplar"
  | "birch"
  | "willow"
  | "fir"
  | "bush"
  | "hedge";

export type PlantParams = {
  kind: PlantKind;
  width: number;
  height: number;
  seed: number;
  /** Fruits or flowers, from 0 (none) to 1. */
  details: number;
  hasShadow: boolean;
};

type Random = () => number;
type Lump = { x: number; y: number; rx: number; ry: number; z: number };
type Crown = { x: number; y: number; rx: number; ry: number; lumps: Lump[] };
type Cell = { x: number; y: number; shade: number };
type Limb = { points: { x: number; y: number }[]; from: number; to: number };

const LIGHT = { x: -0.55, y: -0.83 };

class Canvas {
  pixels = new Map<string, PlantPixel>();
  /** Foliage covered by a branch: it stays on its own layer. */
  covered: PlantPixel[] = [];
  details: PlantPixel[] = [];

  get(x: number, y: number): PlantPixel | undefined {
    return this.pixels.get(x + "," + y);
  }

  set(x: number, y: number, material: PlantMaterial, shade: number): void {
    this.pixels.set(x + "," + y, { x, y, material, shade });
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/* Foliage */

function createLumps(
  crown: Omit<Crown, "lumps">,
  count: number,
  size: number,
  random: Random
): Lump[] {
  const { x, y, rx, ry } = crown;
  const radius = Math.min(rx, ry);
  const lumps: Lump[] = [{ x, y, rx: rx * 0.74, ry: ry * 0.74, z: 0 }];
  const turn = random() * Math.PI;
  for (let i = 0; i < count; i++) {
    const angle = turn + ((i + (random() - 0.5) * 0.4) * 2 * Math.PI) / count;
    const r = radius * size * (0.85 + random() * 0.35);
    lumps.push({
      x: x + Math.cos(angle) * (rx - r * 1.1),
      y: y + Math.sin(angle) * (ry - r * 0.9),
      rx: r * 1.15,
      ry: r * 0.92,
      z: radius * 0.25 + random() * radius * 0.2
    });
  }
  // Clumps in front, in the middle.
  for (let i = 0; i < Math.round(count / 2); i++) {
    const r = radius * size * (0.8 + random() * 0.3);
    lumps.push({
      x: x + (random() - 0.5) * rx * 0.9,
      y: y + (random() - 0.5) * ry * 0.8,
      rx: r * 1.2,
      ry: r * 0.9,
      z: radius * 0.55 + random() * radius * 0.2
    });
  }
  return lumps;
}

/** Light received at a point of the crown, null outside of it. */
function getCrownLight(crown: Crown, x: number, y: number): number | null {
  let top = -Infinity;
  let light: number | null = null;
  crown.lumps.forEach((lump) => {
    const nx = (x - lump.x) / lump.rx;
    const ny = (y - lump.y) / lump.ry;
    const d = nx * nx + ny * ny;
    if (d > 1) {
      return;
    }
    const height = lump.z + Math.sqrt(1 - d) * lump.ry;
    if (height > top) {
      top = height;
      const gx = (x - crown.x) / crown.rx;
      const gy = (y - crown.y) / crown.ry;
      light =
        (nx * LIGHT.x + ny * LIGHT.y) * 0.72 +
        (gx * LIGHT.x + gy * LIGHT.y) * 0.62;
    }
  });
  return light;
}

function getLeafShade(light: number): number {
  return light > 0.52 ? 4 : light > 0.14 ? 3 : light > -0.3 ? 2 : 1;
}

/**
 * The foliage is made of small tufts of one shade each: this gives the masses
 * their leafy edges, without scattered pixels.
 */
function paintCrown(
  canvas: Canvas,
  crown: Crown,
  tuft: number,
  random: Random
) {
  const cells: Cell[] = [];
  const stepY = tuft * 0.8;
  let isOdd = false;
  for (
    let y = crown.y - crown.ry - tuft;
    y <= crown.y + crown.ry + tuft;
    y += stepY
  ) {
    isOdd = !isOdd;
    for (
      let x = crown.x - crown.rx - tuft + (isOdd ? tuft / 2 : 0);
      x <= crown.x + crown.rx + tuft;
      x += tuft
    ) {
      const cx = x + (random() - 0.5) * tuft * 0.9;
      const cy = y + (random() - 0.5) * tuft * 1.1;
      const light = getCrownLight(crown, cx, cy);
      cells.push({
        x: cx,
        y: cy,
        shade:
          light === null ? -1 : getLeafShade(light + (random() - 0.5) * 0.12)
      });
    }
  }
  const box = getBox(crown);
  for (let y = box.top; y <= box.bottom; y++) {
    for (let x = box.left; x <= box.right; x++) {
      let nearest = Infinity;
      let shade = -1;
      cells.forEach((cell) => {
        const dx = (cell.x - x) * 0.85;
        const dy = (cell.y - y) * 1.15;
        const distance = dx * dx + dy * dy;
        if (distance < nearest) {
          nearest = distance;
          shade = cell.shade;
        }
      });
      if (shade > 0) {
        canvas.set(x, y, "leaf", shade);
      }
    }
  }
}

function getBox(crown: Omit<Crown, "lumps">) {
  return {
    left: Math.floor(crown.x - crown.rx - 2),
    right: Math.ceil(crown.x + crown.rx + 2),
    top: Math.floor(crown.y - crown.ry - 2),
    bottom: Math.ceil(crown.y + crown.ry + 2)
  };
}

/* Trunk */

function paintLimbs(canvas: Canvas, limbs: Limb[]): void {
  limbs.forEach(({ points, from, to }) => {
    const steps = 60;
    const samples: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * (points.length - 1);
      const k = Math.min(points.length - 2, Math.floor(t));
      const u = t - k;
      samples.push({
        x: lerp(points[k].x, points[k + 1].x, u),
        y: lerp(points[k].y, points[k + 1].y, u),
        r: lerp(from, to, i / steps) / 2
      });
    }
    const drawn = new Map<string, { x: number; y: number; side: number }>();
    samples.forEach(({ x, y, r }) => {
      for (let py = Math.floor(y - r); py <= Math.ceil(y + r); py++) {
        for (let px = Math.floor(x - r); px <= Math.ceil(x + r); px++) {
          const d = Math.hypot(px - x, py - y);
          const key = px + "," + py;
          if (d <= Math.max(r, 0.6)) {
            drawn.set(key, { x: px, y: py, side: (px - x) / Math.max(r, 1) });
          }
        }
      }
    });
    drawn.forEach(({ x, y, side }) => {
      canvas.set(x, y, "bark", side < -0.25 ? 3 : side < 0.4 ? 2 : 1);
    });
  });
}

function createTrunk(
  x: number,
  top: number,
  bottom: number,
  width: number,
  crown: Crown,
  forks: number,
  random: Random
): Limb[] {
  const lean = (random() - 0.5) * width * 0.6;
  const limbs: Limb[] = [];
  for (let i = 0; i < forks; i++) {
    const side = forks === 1 ? 0 : (i / (forks - 1)) * 2 - 1;
    const reach = crown.rx * (0.36 + random() * 0.14);
    // A branch leaves the trunk sideways, then rises: the middle one is short.
    const rise = crown.ry * (0.42 + random() * 0.22) * (side ? 1 : 0.75);
    const start = { x: x + lean, y: top + width * 0.6 };
    const end = {
      x: start.x + side * reach + (side ? 0 : (random() - 0.5) * width),
      y: top - rise
    };
    limbs.push({
      points: [
        start,
        { x: lerp(start.x, end.x, 0.5), y: lerp(start.y, end.y, 0.36) },
        { x: lerp(start.x, end.x, 0.85), y: lerp(start.y, end.y, 0.72) },
        end
      ],
      from: width * 0.7,
      to: 1
    });
    if (side && width > 5) {
      // A twig on the inner side.
      const fork = {
        x: lerp(start.x, end.x, 0.5),
        y: lerp(start.y, end.y, 0.36)
      };
      limbs.push({
        points: [
          fork,
          { x: fork.x - side * reach * 0.12, y: fork.y - rise * 0.32 }
        ],
        from: width * 0.32,
        to: 1
      });
    }
  }
  limbs.push({
    points: [
      { x, y: bottom - 1 },
      { x: x + lean * 0.4, y: lerp(bottom, top, 0.5) },
      { x: x + lean, y: top }
    ],
    from: width * 1.05,
    to: width * 0.85
  });
  // Roots
  [-1, 1, 0.15].forEach((side) => {
    limbs.push({
      points: [
        { x: x + side * width * 0.2, y: bottom - width * 0.75 },
        { x: x + side * width * 0.7, y: bottom - width * 0.25 },
        { x: x + side * width * 1.15, y: bottom - (side === 0.15 ? -0.2 : 0.4) }
      ],
      from: width * 0.6,
      to: Math.max(1.2, width * 0.28)
    });
  });
  return limbs;
}

/** Shows the branches where the foliage is dark: the lit tufts are in front. */
function mergeTrunk(canvas: Canvas, trunk: Canvas): void {
  trunk.pixels.forEach((pixel) => {
    const leaf = canvas.get(pixel.x, pixel.y);
    if (!leaf || leaf.shade <= 2) {
      // The foliage shades the top of the trunk.
      if (leaf) {
        canvas.covered.push(leaf);
      }
      const above = canvas.get(pixel.x, pixel.y - 3);
      const isShaded = above?.material === "leaf" && !leaf;
      canvas.set(
        pixel.x,
        pixel.y,
        "bark",
        isShaded ? Math.max(1, pixel.shade - 1) : pixel.shade
      );
    }
  });
}

/* Finish */

/** Turns lone pixels into the shade around them. */
function clean(canvas: Canvas): void {
  const changes: PlantPixel[] = [];
  canvas.pixels.forEach((pixel) => {
    if (pixel.material !== "leaf") {
      return;
    }
    const around = [
      canvas.get(pixel.x - 1, pixel.y),
      canvas.get(pixel.x + 1, pixel.y),
      canvas.get(pixel.x, pixel.y - 1),
      canvas.get(pixel.x, pixel.y + 1)
    ].filter((p) => p?.material === "leaf");
    if (around.length > 1 && around.every((p) => p?.shade !== pixel.shade)) {
      changes.push({ ...pixel, shade: around[0]?.shade ?? pixel.shade });
    }
  });
  changes.forEach((p) => canvas.set(p.x, p.y, p.material, p.shade));
}

/** A dark line of the same hue around the plant, and around its branches. */
function outline(canvas: Canvas): void {
  const line: PlantPixel[] = [];
  canvas.pixels.forEach((pixel) => {
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ].forEach(([dx, dy]) => {
      const x = pixel.x + dx;
      const y = pixel.y + dy;
      const other = canvas.get(x, y);
      if (!other) {
        line.push({ x, y, material: pixel.material, shade: 0 });
      } else if (pixel.material === "bark" && other.material === "leaf") {
        line.push({ x, y, material: "leaf", shade: dy > 0 ? 1 : 0 });
      }
    });
  });
  line.forEach((p) => canvas.set(p.x, p.y, p.material, p.shade));
}

/** Fruits or flowers, spread over the foliage, each with its light. */
function addDetails(canvas: Canvas, amount: number, random: Random): void {
  const leaves = [...canvas.pixels.values()].filter(
    (p) =>
      p.material === "leaf" &&
      p.shade > 1 &&
      [-2, 3].every((d) => canvas.get(p.x + d, p.y)?.material === "leaf") &&
      [-2, 3].every((d) => canvas.get(p.x, p.y + d)?.material === "leaf")
  );
  const gap = lerp(11, 5, amount);
  const placed: { x: number; y: number }[] = [];
  for (let i = 0; i < 400 && leaves.length; i++) {
    const p = leaves[Math.floor(random() * leaves.length)];
    if (placed.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= gap)) {
      placed.push({ x: p.x, y: p.y });
      const bright = p.shade > 2 ? 1 : 0;
      [
        [0, 0, 3],
        [1, 0, 2],
        [0, 1, 2],
        [1, 1, 1]
      ].forEach(([dx, dy, shade]) =>
        canvas.details.push({
          x: p.x + dx,
          y: p.y + dy,
          material: "detail",
          shade: shade + bright
        })
      );
      [0, 1].forEach((d) => {
        canvas.set(p.x + d, p.y + 2, "leaf", 1);
      });
    }
  }
}

function addShadow(canvas: Canvas, x: number, y: number, rx: number): void {
  const ry = Math.max(1.5, rx * 0.22);
  for (let py = Math.floor(y - ry); py <= y + ry; py++) {
    for (let px = Math.floor(x - rx); px <= x + rx; px++) {
      const isInside = Math.hypot((px - x) / rx, (py - y) / ry) <= 1;
      if (isInside && !canvas.get(px, py)) {
        canvas.set(px, py, "shadow", 0);
      }
    }
  }
}

/* Kinds */

function buildFir(canvas: Canvas, params: PlantParams): void {
  const { width, height } = params;
  const cx = width / 2;
  const bottom = height - 4;
  const trunkTop = bottom - height * 0.14;
  const trunk = new Canvas();
  paintLimbs(trunk, [
    {
      points: [
        { x: cx, y: bottom },
        { x: cx, y: trunkTop - 4 }
      ],
      from: width * 0.13,
      to: width * 0.11
    }
  ]);
  const tiers = Math.max(3, Math.round(height / 15));
  for (let i = tiers - 1; i >= 0; i--) {
    const t = (i + 1) / tiers;
    const tierBottom = lerp(3, trunkTop, t) + 1;
    const tierTop = Math.max(2, tierBottom - (trunkTop / tiers) * 1.75);
    const half = (width / 2 - 3) * lerp(0.36, 1, (i + 0.35) / (tiers - 0.65));
    // The hem of a tier hangs in boughs.
    const boughs = Math.max(3, Math.round(half / 2.6));
    for (let x = Math.floor(cx - half); x <= cx + half; x++) {
      const u = (x - cx) / half;
      const wave = Math.abs(((((u + 1) / 2) * boughs + 0.5) % 1) - 0.5) * 2;
      const hem =
        tierBottom - u * u * -1.5 - (1 - wave) * 2.6 - Math.abs(u) * 1;
      for (let y = Math.floor(tierTop); y <= hem; y++) {
        const spread = Math.pow(
          Math.max(0, y - tierTop) / (tierBottom - tierTop),
          1.15
        );
        if (Math.abs(u) > spread + 0.02) {
          continue;
        }
        const down = (y - tierTop) / (tierBottom - tierTop);
        const side = u / Math.max(spread, 0.15);
        const light =
          -side * 0.55 - (down - 0.62) * 0.9 + (wave - 0.5) * 0.35 + 0.02;
        const isUnder = i > 0 && down < 0.42;
        canvas.set(x, y, "leaf", isUnder ? 1 : getLeafShade(light));
      }
    }
  }
  trunk.pixels.forEach((p) => {
    if (!canvas.get(p.x, p.y)) {
      canvas.set(
        p.x,
        p.y,
        "bark",
        Math.max(1, p.shade - (p.y < trunkTop + 3 ? 1 : 0))
      );
    }
  });
}

/** Hanging strands below the crown. */
function addStrands(
  canvas: Canvas,
  crown: Crown,
  bottom: number,
  random: Random
) {
  const box = getBox(crown);
  let x = box.left + 3;
  while (x < box.right - 3) {
    const u = (x - crown.x) / crown.rx;
    const start = crown.y + Math.sqrt(Math.max(0, 1 - u * u)) * crown.ry * 0.35;
    const length =
      (bottom - start) * (0.55 + Math.abs(u) * 0.25 + random() * 0.2);
    const width = 2 + Math.floor(random() * 2);
    const tone = random();
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const sway = Math.round(u * 2 * t);
      for (let j = 0; j < (t > 0.85 ? 1 : width); j++) {
        const light =
          -u * 0.45 - t * 0.75 + 0.35 + (tone - 0.5) * 0.5 - j * 0.22;
        canvas.set(
          x + sway + j,
          Math.round(start + i),
          "leaf",
          getLeafShade(light)
        );
      }
    }
    x += width + (random() < 0.3 ? 1 : 0);
  }
}

/** The pixels of a plant, the ones on top last. */
export function buildPlant(params: PlantParams): PlantPixel[] {
  const pixels = drawPlant(params);
  const order = { shadow: 0, leaf: 1, bark: 2, detail: 3 };
  return pixels
    .filter(
      ({ x, y }) => x >= 0 && y >= 0 && x < params.width && y < params.height
    )
    .sort((a, b) => order[a.material] - order[b.material]);
}

/** Room left around the foliage for its tufts and its outline. */
function getMargin(tuft: number): number {
  return 1.5 + tuft * 0.75;
}

function drawPlant(params: PlantParams): PlantPixel[] {
  const { kind, width, height, details } = params;
  const random = createRandom(params.seed);
  const canvas = new Canvas();
  const cx = width / 2;
  const bottom = height - 4;
  const tuft = Math.max(2.4, Math.min(width, height) / 17);
  const margin = getMargin(tuft);

  if (kind === "fir") {
    buildFir(canvas, params);
  } else if (kind === "bush" || kind === "hedge") {
    // Wider than high, and cut by the ground.
    const ry = Math.min(height * 0.52, width * 0.38) - margin * 0.5;
    const crown = {
      x: cx,
      y: bottom - ry * 0.8,
      rx: width / 2 - margin,
      ry
    };
    const lumps = createLumps(crown, kind === "hedge" ? 9 : 7, 0.55, random);
    paintCrown(canvas, { ...crown, lumps }, tuft, random);
    // Flat on the ground
    [...canvas.pixels.values()].forEach((p) => {
      if (p.y > bottom - 1) {
        canvas.pixels.delete(p.x + "," + p.y);
      } else if (p.y > bottom - 3) {
        p.shade = Math.min(p.shade, 1);
      }
    });
  } else {
    const isTall = kind === "poplar" || kind === "birch";
    const crownBottom = height * (kind === "poplar" ? 0.84 : 0.7);
    const crownRx =
      (width / 2 - margin) *
      (kind === "poplar" ? 0.62 : kind === "birch" ? 0.78 : 1);
    const crown = {
      x: cx,
      y: (crownBottom + margin) / 2,
      rx: crownRx,
      ry: (crownBottom - margin) / 2
    };
    if (kind === "willow") {
      crown.y = height * 0.33;
      crown.ry = height * 0.33 - margin;
    }
    const lumps = createLumps(
      crown,
      kind === "round" ? 9 : isTall ? 8 : 7,
      kind === "round" ? 0.42 : isTall ? 0.62 : 0.52,
      random
    );
    const full = { ...crown, lumps };
    paintCrown(canvas, full, tuft, random);
    if (kind === "willow") {
      addStrands(canvas, full, bottom - 3, random);
    }
    const trunkWidth =
      width *
      (kind === "oak" ? 0.12 : kind === "willow" ? 0.12 : isTall ? 0.085 : 0.1);
    const trunk = new Canvas();
    const trunkTop =
      kind === "willow"
        ? height * 0.62
        : crownBottom + (kind === "oak" ? 2 : 0);
    paintLimbs(
      trunk,
      createTrunk(
        cx,
        trunkTop,
        bottom,
        trunkWidth,
        full,
        isTall ? 1 : kind === "oak" ? 2 : 3,
        random
      )
    );
    if (kind === "birch") {
      trunk.pixels.forEach((p) => {
        // Dark marks from one edge, then from the other.
        const isMarked =
          p.y % 6 === 0 ? p.shade > 1 : p.y % 6 === 3 && p.shade < 2;
        if (isMarked && p.y < bottom - 4) {
          p.shade = 0;
        }
      });
    }
    mergeTrunk(canvas, trunk);
  }

  // Keep a pixel all around for the outline.
  [...canvas.pixels].forEach(([key, { x, y }]) => {
    if (x < 1 || y < 1 || x > width - 2 || y > height - 2) {
      canvas.pixels.delete(key);
    }
  });
  clean(canvas);
  if (details > 0) {
    addDetails(canvas, details, random);
  }
  outline(canvas);
  if (params.hasShadow) {
    addShadow(
      canvas,
      cx + 1,
      bottom + 1,
      kind === "bush" || kind === "hedge" ? width * 0.45 : width * 0.32
    );
  }
  return [...canvas.covered, ...canvas.pixels.values(), ...canvas.details];
}
