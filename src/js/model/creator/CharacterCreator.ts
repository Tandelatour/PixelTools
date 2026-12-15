import {
  BODY_CATEGORY,
  CharacterLibrary,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "@/model/library/CharacterLibrary";
import {
  CHARACTER_ROLE_COLORS,
  GOBLIN_HEAD_DROP,
  OLD_ROLE_COLORS
} from "@/model/library/CharacterLibraryDefaults";

/**
 * The character creator: a character is built from the pieces of the
 * character library (body, hair, eyes...), recolored with the chosen skin,
 * hair and cloth colors, and animated on 8 frames of 32×48 (breathing and
 * blinking, or a walk seen from the front, P180 of CosyRPG).
 *
 * Every pixel remembers the layer it comes from, so the character can be
 * opened in the editor with one layer per piece.
 */

export const CREATOR_WIDTH = 32;
export const CREATOR_HEIGHT = 48;
export const CREATOR_FRAMES = 8;
/** Value of a piece slot left empty. */
export const NONE = "";

/** One pixel: a role letter (see CHARACTER_ROLE_COLORS) or a "#rrggbb". */
type Pixel = { c: string; layer: string };
/** The pixels stacked on one spot, the visible one last. */
type Cell = Pixel[];
export type LayeredGrid = Cell[][];

export type CreatorPiece = {
  id: string;
  name: string;
  element: LibraryElement;
};
export type CreatorCategory = {
  slug: string;
  name: string;
  pieces: CreatorPiece[];
};
/** The library, by category slug. */
export type CreatorLibrary = Map<string, CreatorCategory>;

/** The choices, by group key. Pieces hold an element id, or NONE. */
export type CreatorState = Record<string, string>;

export type CreatorChoice = {
  value: string;
  label: string;
  /** Color of a swatch choice. */
  color?: string;
};
export type CreatorGroup = {
  key: string;
  label: string;
  kind: "chips" | "swatches" | "pieces";
  /** Pieces: the library category shown. */
  category?: string;
  choices: CreatorChoice[];
};

/* ---------- Colors ---------- */

const OUTLINE = "#2e1816";
const WHITE = "#fffaf0";
const CHEEKS = "#f2987f";

const SKINS: Record<string, [string, string, string]> = {
  clair: ["#fcd9bd", "#eab494", "#c98a6c"],
  peche: ["#f8c098", "#dc9e7a", "#b27458"],
  dore: ["#e8b07a", "#c98e5c", "#a06a40"],
  brun: ["#b87a50", "#96603c", "#74462a"],
  fonce: ["#7c4e34", "#5f3926", "#43261a"],
  vert_clair: ["#b4dc84", "#90bf62", "#689a44"],
  vert: ["#86c45e", "#66a244", "#467c2e"],
  vert_fonce: ["#5e9a4a", "#477a37", "#305626"]
};
const SKIN_LABELS: Record<string, string> = {
  clair: "Light",
  peche: "Peach",
  dore: "Golden",
  brun: "Brown",
  fonce: "Dark",
  vert_clair: "Light green",
  vert: "Green",
  vert_fonce: "Dark green"
};
const GREEN_SKINS = ["vert_clair", "vert", "vert_fonce"];
/** Skins on which the mouth is drawn darker, to stay visible. */
const DARK_SKINS = ["fonce", "brun", "vert_fonce"];

const HAIR_COLORS: Record<string, [string, string, string]> = {
  brun: ["#6b4636", "#4f3226", "#2a1912"],
  noir: ["#3a3340", "#29232e", "#141018"],
  chatain: ["#a0704a", "#7e5436", "#3e2518"],
  blond: ["#f0c66a", "#d0a04a", "#6e4a20"],
  roux: ["#d8703a", "#b0522a", "#5a2210"],
  gris: ["#c4c0c8", "#9a96a2", "#4a4652"],
  rose: ["#f29ab8", "#d07898", "#6a2a44"],
  bleu: ["#6aa0e0", "#4a7cc0", "#203a6a"]
};
const HAIR_LABELS: Record<string, string> = {
  brun: "Brown",
  noir: "Black",
  chatain: "Chestnut",
  blond: "Blond",
  roux: "Red",
  gris: "Grey",
  rose: "Pink",
  bleu: "Blue"
};

const CLOTHS: Record<string, [string, string]> = {
  bleu: ["#6e80a0", "#505e7c"],
  sauge: ["#7fa07a", "#5e7c5a"],
  beige: ["#d8c4a0", "#b4a07c"],
  rouge: ["#c05a50", "#984038"],
  blanc: ["#eae6e0", "#c4beb4"]
};
const CLOTH_LABELS: Record<string, string> = {
  bleu: "Blue",
  sauge: "Sage",
  beige: "Beige",
  rouge: "Brick red",
  blanc: "White"
};

/** The role of each color the library is drawn with. */
const ROLE_OF_COLOR: Record<string, string> = (() => {
  const roles: Record<string, string> = {};
  for (const [letter, color] of Object.entries(CHARACTER_ROLE_COLORS)) {
    roles[color.toUpperCase()] = letter;
  }
  for (const [old, current] of Object.entries(OLD_ROLE_COLORS)) {
    const letter = roles[current.toUpperCase()];
    if (letter) {
      roles[old.toUpperCase()] = letter;
    }
  }
  return roles;
})();

/* ---------- Library ---------- */

/** The first row under the chin, on the normal body. */
const BEARD_CHIN = 23;
/** Piece categories, in drawing order, and the label of their empty choice. */
const FACE_BEFORE_EYES = ["cheveux", "barbe", "oreilles", "sourcils"];
// The nose comes after the mouth: a witch's nose goes over it.
const FACE_AFTER_EYES = ["joues", "bouche", "nez", "lunettes"];
const UNDERWEAR = "sous-vetements";
const BODY = CharacterLibrary.slug(BODY_CATEGORY);
const KNOWN_CATEGORIES = [
  BODY,
  ...FACE_BEFORE_EYES,
  "yeux",
  ...FACE_AFTER_EYES,
  UNDERWEAR
];

/** Index the library by category slug, in the library's order. */
export const indexLibrary = function (
  elements: LibraryElement[]
): CreatorLibrary {
  const library: CreatorLibrary = new Map();
  for (const element of elements) {
    const slug = CharacterLibrary.slug(element.category);
    let category = library.get(slug);
    if (!category) {
      category = { slug, name: element.category, pieces: [] };
      library.set(slug, category);
    }
    category.pieces.push({ id: element.id, name: element.name, element });
  }
  return library;
};

const pieceOf = function (
  library: CreatorLibrary,
  id: string
): LibraryElement | undefined {
  if (id === NONE) {
    return undefined;
  }
  const slug = id.split("/")[0];
  return library.get(slug)?.pieces.find((piece) => piece.id === id)?.element;
};

/** Categories the user added to the library: each becomes one more layer. */
export const extraCategories = function (library: CreatorLibrary): string[] {
  return [...library.keys()].filter((slug) => !KNOWN_CATEGORIES.includes(slug));
};

/* ---------- Choices ---------- */

const chips = (pairs: [string, string][]): CreatorChoice[] =>
  pairs.map(([value, label]) => ({ value, label }));
const swatches = (
  colors: Record<string, string[]>,
  labels: Record<string, string>
): CreatorChoice[] =>
  Object.keys(colors).map((value) => ({
    value,
    label: labels[value],
    color: colors[value][0]
  }));

const piecesGroup = function (
  library: CreatorLibrary,
  key: string,
  label: string,
  noneLabel: string | null
): CreatorGroup {
  const pieces = library.get(key)?.pieces ?? [];
  return {
    key,
    label,
    kind: "pieces",
    category: key,
    choices: [
      ...(noneLabel === null ? [] : [{ value: NONE, label: noneLabel }]),
      ...pieces.map((piece) => ({ value: piece.id, label: piece.name }))
    ]
  };
};

/** Every group of choices, in display order. Labels are in English. */
export const creatorGroups = function (
  library: CreatorLibrary
): CreatorGroup[] {
  return [
    {
      key: "race",
      label: "Race",
      kind: "chips",
      choices: chips([
        ["humain", "Human"],
        ["nain", "Dwarf"],
        ["gobelin", "Goblin"]
      ])
    },
    {
      key: "epaules",
      label: "Shoulders",
      kind: "chips",
      choices: chips([
        ["larges", "Broad"],
        ["etroites", "Narrow"]
      ])
    },
    {
      key: "taille",
      label: "Build (human)",
      kind: "chips",
      choices: chips([
        ["normal", "Normal"],
        ["petit", "Short"],
        ["gros", "Wide"],
        ["trapu", "Short and wide"]
      ])
    },
    {
      key: "poitrine",
      label: "Chest",
      kind: "chips",
      choices: chips([
        ["0", "None"],
        ["1", "1"],
        ["2", "2"],
        ["3", "3"]
      ])
    },
    {
      key: "peau",
      label: "Skin",
      kind: "swatches",
      choices: swatches(SKINS, SKIN_LABELS)
    },
    piecesGroup(library, "cheveux", "Hair", "Bald"),
    {
      key: "couleur",
      label: "Hair and eyebrow color",
      kind: "swatches",
      choices: swatches(HAIR_COLORS, HAIR_LABELS)
    },
    piecesGroup(library, "yeux", "Eyes", null),
    piecesGroup(library, "sourcils", "Eyebrows", "None"),
    piecesGroup(library, "bouche", "Mouth", null),
    piecesGroup(library, "barbe", "Beard", "None"),
    piecesGroup(library, "oreilles", "Ears", "Normal"),
    piecesGroup(library, "nez", "Nose", "None"),
    piecesGroup(library, "joues", "Cheeks", "None"),
    piecesGroup(library, "lunettes", "Glasses", "None"),
    ...extraCategories(library).map((slug) =>
      piecesGroup(library, slug, library.get(slug)?.name ?? slug, "None")
    ),
    {
      key: "linge",
      label: "Underwear",
      kind: "swatches",
      choices: swatches(CLOTHS, CLOTH_LABELS)
    },
    {
      key: "anim",
      label: "Animation",
      kind: "chips",
      choices: chips([
        ["attente", "Idle"],
        ["marche", "Walk (front)"]
      ])
    },
    {
      key: "respiration",
      label: "Breathing (idle)",
      kind: "chips",
      choices: chips([
        ["aucune", "None"],
        ["douce", "Soft"],
        ["marquee", "Strong"]
      ])
    }
  ];
};

export const DEFAULT_STATE: CreatorState = {
  race: "humain",
  epaules: "larges",
  taille: "normal",
  poitrine: "0",
  peau: "peche",
  cheveux: NONE,
  couleur: "brun",
  yeux: "yeux/ronds",
  sourcils: "sourcils/normaux",
  bouche: "bouche/petite",
  barbe: NONE,
  oreilles: NONE,
  nez: NONE,
  joues: "joues/legeres",
  lunettes: NONE,
  linge: "bleu",
  anim: "attente",
  respiration: "douce"
};

/**
 * A character saved before the body choices were split: "sexe" (h or f)
 * becomes the shoulders, and only the f bodies kept their chest.
 */
export const upgradeState = function (state: CreatorState): CreatorState {
  if (state.sexe === undefined) {
    return state;
  }
  const { sexe, ...rest } = state;
  return {
    ...rest,
    epaules: sexe === "f" ? "etroites" : "larges",
    poitrine: sexe === "f" ? (rest.poitrine ?? "2") : "0"
  };
};

/**
 * A state where every choice exists: unknown keys are dropped, and a choice
 * missing from the groups (an element deleted from the library) goes back to
 * the default, or the first choice.
 */
export const fixState = function (
  state: CreatorState,
  groups: CreatorGroup[]
): CreatorState {
  const fixed: CreatorState = {};
  for (const group of groups) {
    const values = group.choices.map((choice) => choice.value);
    const wanted = state[group.key];
    const fallback = DEFAULT_STATE[group.key];
    if (wanted !== undefined && values.includes(wanted)) {
      fixed[group.key] = wanted;
    } else if (fallback !== undefined && values.includes(fallback)) {
      fixed[group.key] = fallback;
    } else {
      fixed[group.key] = values[0] ?? NONE;
    }
  }
  return fixed;
};

const isGoblinPiece = (id: string) => id.split("/")[1]?.startsWith("gobelin");

/**
 * Change one choice. Choosing a race also fits the skin (goblins are green),
 * the ears and the nose.
 */
export const chooseInState = function (
  state: CreatorState,
  groups: CreatorGroup[],
  key: string,
  value: string
): CreatorState {
  const next = { ...state, [key]: value };
  if (key === "race") {
    const goblin = value === "gobelin";
    const green = GREEN_SKINS.includes(next.peau);
    if (goblin && !green) {
      next.peau = "vert";
    } else if (!goblin && green) {
      next.peau = "peche";
    }
    for (const slot of ["oreilles", "nez"]) {
      const isGoblin = isGoblinPiece(next[slot] ?? NONE);
      if (goblin && !isGoblin) {
        next[slot] = slot + "/gobelin";
      } else if (!goblin && isGoblin) {
        next[slot] = NONE;
      }
    }
  }
  return fixState(next, groups);
};

/** A random character. `random` returns a number in [0, 1). */
export const randomState = function (
  state: CreatorState,
  groups: CreatorGroup[],
  random: () => number
): CreatorState {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const next = { ...state };
  for (const group of groups) {
    if (["anim", "respiration"].includes(group.key)) {
      continue;
    }
    next[group.key] = pick(group.choices).value;
  }
  const goblin = next.race === "gobelin";
  next.peau = pick(
    Object.keys(SKINS).filter((skin) => GREEN_SKINS.includes(skin) === goblin)
  );
  const pieces = (key: string) =>
    (groups.find((g) => g.key === key)?.choices ?? [])
      .map((choice) => choice.value)
      .filter((value) => value !== NONE);
  const goblinEars = pieces("oreilles").filter(isGoblinPiece);
  next.oreilles = goblin && goblinEars.length ? pick(goblinEars) : NONE;
  const goblinNoses = pieces("nez").filter(isGoblinPiece);
  next.nez =
    goblin && goblinNoses.length
      ? pick(goblinNoses)
      : pick([NONE, ...pieces("nez").filter((id) => !isGoblinPiece(id))]);
  if (random() < 0.5) {
    next.barbe = NONE;
  }
  if (random() < 0.6) {
    next.lunettes = NONE;
  }
  return fixState(next, groups);
};

/** The colors of the roles for this character. */
export const creatorPalette = function (
  state: CreatorState
): Record<string, string> {
  const skin = SKINS[state.peau] ?? SKINS.peche;
  const hair = HAIR_COLORS[state.couleur] ?? HAIR_COLORS.brun;
  const cloth = CLOTHS[state.linge] ?? CLOTHS.bleu;
  return {
    a: OUTLINE,
    w: WHITE,
    u: skin[0],
    j: skin[1],
    k: skin[2],
    r: CHEEKS,
    p: DARK_SKINS.includes(state.peau) ? "#3e1c16" : "#96504a",
    s: cloth[0],
    z: cloth[1],
    H: hair[0],
    h: hair[1],
    o: hair[2],
    q: half(skin[2])
  };
};

/** A color twice as dark: "#a06a40" -> "#503520". */
const half = (hex: string): string =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) / 2)
        .toString(16)
        .padStart(2, "0")
    )
    .join("");

/** Pieces where the dark brown is the hair shade; elsewhere it is a skin shadow. */
const HAIRY = ["cheveux", "barbe", "sourcils"];

/** The role of a pixel color: a role letter, or the color itself. */
const roleOf = (hex: string, element: LibraryElement): string => {
  const role = ROLE_OF_COLOR[hex];
  if (
    role === "h" &&
    !HAIRY.includes(CharacterLibrary.slug(element.category))
  ) {
    return "q";
  }
  return role ?? hex.toLowerCase();
};

/* ---------- Building a frame ---------- */

const blank = (): LayeredGrid =>
  Array.from({ length: CREATOR_HEIGHT }, () =>
    Array.from({ length: CREATOR_WIDTH }, (): Cell => [])
  );
const emptyRow = (): Cell[] =>
  Array.from({ length: CREATOR_WIDTH }, (): Cell => []);

/** The visible role on a spot, or "." when it is empty. */
const top = (cell: Cell): string =>
  cell.length ? cell[cell.length - 1].c : TRANSPARENT_CHAR;

/** Replace a spot with one pixel of the body, or empty it. */
const put = (g: LayeredGrid, y: number, x: number, c: string) => {
  g[y][x] = c === TRANSPARENT_CHAR ? [] : [{ c, layer: BODY }];
};

/** Rows shifted by `dy`, or a function giving the shift of each row (null drops it). */
type Shift = number | ((y: number) => number | null);

const paint = function (
  g: LayeredGrid,
  element: LibraryElement | undefined,
  layer: string,
  frameIndex: number,
  dx: number,
  dy: Shift
): void {
  if (!element) {
    return;
  }
  const rows =
    element.frames[Math.min(frameIndex, element.frames.length - 1)] ?? [];
  rows.forEach((line, y) => {
    const shift = typeof dy === "function" ? dy(y) : dy;
    if (shift === null) {
      return;
    }
    const Y = y + shift;
    if (Y < 0 || Y >= CREATOR_HEIGHT) {
      return;
    }
    for (let x = 0; x < line.length; x++) {
      const X = x + dx;
      const color = element.legend[line[x]];
      if (
        line[x] === TRANSPARENT_CHAR ||
        !color ||
        X < 0 ||
        X >= CREATOR_WIDTH
      ) {
        continue;
      }
      const c = roleOf(color.toUpperCase(), element);
      // A layer keeps one pixel per spot: its last one.
      g[Y][X] = [...g[Y][X].filter((p) => p.layer !== layer), { c, layer }];
    }
  });
};

/** Lowest row holding a pixel. */
const bottomRow = (g: LayeredGrid): number => {
  let y = CREATOR_HEIGHT - 1;
  while (y > 0 && !g[y].some((cell) => cell.length)) {
    y--;
  }
  return y;
};

/**
 * Legs apart, each with its own outline, and feet seen from the front, one
 * pixel wider than the leg on each side. Returns the row of the soles.
 */
const feet = function (g: LayeredGrid): number {
  const yb = bottomRow(g);
  const leg = g[yb - 4];
  let L = 0;
  while (L < 15 && top(leg[L]) !== "a") {
    L++;
  }
  const shade = top(leg[L + 1]);
  const base = top(leg[L + 2]);
  for (let y = 30; y <= yb - 3; y++) {
    const r = g[y].map(top);
    if (
      r[15] === "a" &&
      r[16] === "a" &&
      !"a.sz".includes(r[14]) &&
      !"a.sz".includes(r[17])
    ) {
      put(g, y, 13, shade);
      put(g, y, 18, shade);
      put(g, y, 14, "a");
      put(g, y, 17, "a");
      put(g, y, 15, TRANSPARENT_CHAR);
      put(g, y, 16, TRANSPARENT_CHAR);
    }
  }
  for (let y = yb - 2; y <= yb; y++) {
    for (let x = 0; x < 16; x++) {
      const c =
        x < L - 1 || x > 14
          ? TRANSPARENT_CHAR
          : y === yb || x === L - 1 || x === 14
            ? "a"
            : x === L || x === 13
              ? shade
              : base;
      put(g, y, x, c);
      put(g, y, CREATOR_WIDTH - 1 - x, c);
    }
  }
  return yb;
};

/** A foot folded back at the top of a step: its sole shows. */
const sole = function (g: LayeredGrid, yb: number, left: boolean): void {
  const X = (x: number) => (left ? x : CREATOR_WIDTH - 1 - x);
  let lo = 0;
  while (lo < 16 && top(g[yb - 5][X(lo)]) !== "a") {
    lo++;
  }
  let hi = 15;
  while (hi > lo && top(g[yb - 5][X(hi)]) !== "a") {
    hi--;
  }
  for (let y = yb - 4; y <= yb; y++) {
    for (let x = 0; x < 16; x++) {
      if (x < lo || x > hi) {
        put(g, y, X(x), TRANSPARENT_CHAR);
      }
    }
  }
  for (let x = lo; x <= hi; x++) {
    put(g, yb - 4, X(x), "a");
    put(g, yb - 1, X(x), "a");
    put(g, yb, X(x), TRANSPARENT_CHAR);
    for (const y of [yb - 3, yb - 2]) {
      put(g, y, X(x), x === lo || x === hi ? "a" : "k");
    }
  }
};

/** Lift a foot by `n` pixels: a row of the leg (row 42) goes away. */
const liftLeg = function (g: LayeredGrid, left: boolean, n: number): void {
  for (let k = 0; k < n; k++) {
    for (let x = left ? 0 : 16; x < (left ? 16 : 32); x++) {
      for (let y = 42; y < CREATOR_HEIGHT - 1; y++) {
        g[y][x] = g[y + 1][x];
      }
      g[CREATOR_HEIGHT - 1][x] = [];
    }
  }
};

/** While walking, the hand on one side goes up a pixel, the other down. */
const swing = function (g: LayeredGrid, wide: boolean, leftUp: boolean): void {
  const limit = wide ? 7 : 9;
  for (const left of [true, false]) {
    const xs = Array.from({ length: limit + 1 }, (_, i) =>
      left ? i : CREATOR_WIDTH - 1 - i
    );
    let hand = 40;
    while (hand > 20 && !xs.some((x) => g[hand][x].length)) {
      hand--;
    }
    const from = hand - 5;
    if (left === leftUp) {
      for (let y = from; y < hand; y++) {
        for (const x of xs) {
          g[y][x] = g[y + 1][x];
        }
      }
      for (const x of xs) {
        g[hand][x] = [];
      }
    } else {
      for (let y = hand + 1; y > from; y--) {
        for (const x of xs) {
          g[y][x] = g[y - 1][x];
        }
      }
    }
  }
};

/** Frames where the character breathes in, for each breathing choice. */
const BREATHING: Record<string, number[]> = {
  aucune: [],
  douce: [3, 4],
  marquee: [2, 3, 6, 7]
};

type Body = {
  element: LibraryElement;
  wide: boolean;
  short: boolean;
  head: [number, number];
  /** How many rows down the chest goes, above the hips (the head's shift,
   * but on a goblin, whose head sits lower than its shoulders). */
  chest: number;
  hips: [number, number];
};

/** The body of each race, shoulders and build (humans only). */
const BODY_IDS: Record<string, string> = {
  "humain-larges-normal": "normal-masculin",
  "humain-larges-petit": "petit-masculin",
  "humain-larges-gros": "gros-masculin",
  "humain-larges-trapu": "nain-masculin",
  "humain-etroites-normal": "normal-feminin",
  "humain-etroites-petit": "petit-feminin",
  "humain-etroites-gros": "gros-feminin",
  "humain-etroites-trapu": "nain-feminin",
  "nain-larges": "nain-masculin",
  "nain-etroites": "nain-feminin",
  "gobelin-larges": "gobelin-masculin",
  "gobelin-etroites": "gobelin-feminin"
};

const bodyOf = function (
  state: CreatorState,
  library: CreatorLibrary
): Body | undefined {
  const human = state.race === "humain";
  const key = human
    ? `humain-${state.epaules}-${state.taille}`
    : `${state.race}-${state.epaules}`;
  const element =
    pieceOf(library, BODY + "/" + (BODY_IDS[key] ?? "")) ??
    library.get(BODY)?.pieces[0]?.element;
  if (!element) {
    return undefined;
  }
  // Bodies without anchors: the top of the head is on row 3 of the normal body.
  const headTop = element.frames[0].findIndex((line) => /[^.]/.test(line));
  return {
    element,
    wide:
      state.race === "nain" ||
      (human && ["gros", "trapu"].includes(state.taille)),
    short: !human || ["petit", "trapu"].includes(state.taille),
    head: element.anchors?.head ?? [0, Math.max(0, headTop - 3)],
    hips: element.anchors?.hips ?? [0, 0],
    chest:
      (element.anchors?.head?.[1] ?? Math.max(0, headTop - 3)) -
      (state.race === "gobelin" ? GOBLIN_HEAD_DROP : 0)
  };
};

/** The layer each piece goes on, bottom first. */
export const creatorLayers = function (library: CreatorLibrary): string[] {
  return [
    BODY,
    UNDERWEAR,
    ...FACE_BEFORE_EYES,
    "yeux",
    ...FACE_AFTER_EYES,
    ...extraCategories(library)
  ];
};

/** One frame of the character (0 to 7), every pixel with its layer. */
export const buildFrame = function (
  state: CreatorState,
  library: CreatorLibrary,
  f: number
): LayeredGrid {
  const g = blank();
  const body = bodyOf(state, library);
  if (!body) {
    return g;
  }
  const walk = state.anim === "marche";
  const [hx, hy] = body.head;
  const [px, py] = body.hips;

  paint(g, body.element, BODY, 0, 0, 0);
  const soles = feet(g);
  const large = body.wide ? "-large" : "";
  const pants = pieceOf(library, `${UNDERWEAR}/calecon${large}`);
  paint(g, pants, UNDERWEAR, 0, px, py);
  // A short body lost two belly rows (30 and 31): the chest above them sits
  // lower than the hips under them.
  const cy = body.chest;
  const chest: Shift =
    cy === py ? cy : (y) => (y < 30 ? cy : y < 32 ? null : py);
  // Any body can have a chest.
  if (state.poitrine !== "0") {
    paint(
      g,
      pieceOf(library, `${UNDERWEAR}/brassiere-${state.poitrine}${large}`),
      UNDERWEAR,
      0,
      hx,
      chest
    );
  }

  if (walk) {
    // 0 and 4: both feet down; the foot lifts a pixel, shows its sole at the
    // top of the step, then comes down (P180).
    const lift = [0, 1, 2, 1, 0, 1, 2, 1][f];
    if (lift === 1) {
      liftLeg(g, f < 4, 1);
    } else if (lift === 2) {
      sole(g, soles, f < 4);
    }
    if (lift) {
      swing(g, body.wide, f > 4);
    }
  }

  // Under the chin, a beard follows the chest, in front of the body. A
  // longer beard loses rows in its middle, so that only the end of its tip
  // comes over the waistband: it is plainly in front of the underwear, and
  // the legs stay clear of it.
  const waist = py + (pants?.frames[0] ?? []).findIndex((r) => /[^.]/.test(r));
  const onChest = (y: number): number | null =>
    y < BEARD_CHIN
      ? hy
      : y < BEARD_CHIN + hy - cy
        ? null
        : typeof chest === "number"
          ? chest
          : chest(y);
  const beardRows = pieceOf(library, state.barbe ?? NONE)?.frames[0] ?? [];
  let tip = -1;
  beardRows.forEach((r, y) => {
    const dy = onChest(y);
    if (/[^.]/.test(r) && dy !== null) {
      tip = y + dy;
    }
  });
  const extra = Math.max(0, tip - waist - 1);
  const cutFrom = Math.max(
    BEARD_CHIN + hy - cy,
    Math.floor((BEARD_CHIN + tip) / 2) - Math.floor(extra / 2)
  );
  const beard: Shift = (y) => {
    const dy = onChest(y);
    if (dy === null || !extra || y < cutFrom) {
      return dy;
    }
    return y < cutFrom + extra ? null : dy - extra;
  };
  const face = (slug: string, frameIndex = 0) =>
    paint(
      g,
      pieceOf(library, state[slug] ?? NONE),
      slug,
      frameIndex,
      hx,
      slug === "barbe" ? beard : hy
    );
  FACE_BEFORE_EYES.forEach((slug) => face(slug));
  const eyes = pieceOf(library, state.yeux ?? NONE);
  const closed = !walk && (f === 5 || f === 6);
  if (closed && eyes && eyes.frames.length < 2) {
    // Eyes drawn without a closed image blink like the round ones.
    paint(g, pieceOf(library, "yeux/ronds") ?? eyes, "yeux", 1, hx, hy);
  } else {
    face("yeux", closed ? 1 : 0);
  }
  FACE_AFTER_EYES.forEach((slug) => face(slug));
  for (const slug of extraCategories(library)) {
    const element = pieceOf(library, state[slug] ?? NONE);
    const hips = element && CharacterLibrary.anchorOf(element) === "hips";
    paint(g, element, slug, 0, hips ? px : hx, hips ? py : hy);
  }

  if (walk) {
    // The body goes up a pixel at the top of each step.
    if (f === 2 || f === 6) {
      g.shift();
      g.push(emptyRow());
    }
  } else {
    const breath = BREATHING[state.respiration] ?? [];
    if (breath.includes(f)) {
      // A belly row goes away: the top of the body comes down a pixel.
      g.splice(30 + py, 1);
      g.unshift(emptyRow());
    }
  }
  return g;
};

/** The 8 frames of the character. */
export const buildFrames = function (
  state: CreatorState,
  library: CreatorLibrary
): LayeredGrid[] {
  return Array.from({ length: CREATOR_FRAMES }, (_, f) =>
    buildFrame(state, library, f)
  );
};

/** The visible color of each spot ("" when empty), all layers merged. */
export const mergedColors = function (
  g: LayeredGrid,
  palette: Record<string, string>
): string[][] {
  return g.map((row) =>
    row.map((cell) => {
      const c = top(cell);
      return c === TRANSPARENT_CHAR ? "" : (palette[c] ?? c);
    })
  );
};

/** The color of each spot on one layer only ("" when empty). */
export const layerColors = function (
  g: LayeredGrid,
  layer: string,
  palette: Record<string, string>
): string[][] {
  return g.map((row) =>
    row.map((cell) => {
      const pixel = cell.find((p) => p.layer === layer);
      return pixel ? (palette[pixel.c] ?? pixel.c) : "";
    })
  );
};

/** Name of a layer in the editor: "Corps – Nain", "Cheveux – Courts"... */
export const layerName = function (
  layer: string,
  state: CreatorState,
  library: CreatorLibrary
): string {
  if (layer === BODY) {
    const body = bodyOf(state, library);
    return body ? body.element.category + " – " + body.element.name : layer;
  }
  if (layer === UNDERWEAR) {
    return library.get(UNDERWEAR)?.name ?? layer;
  }
  const element = pieceOf(library, state[layer] ?? NONE);
  return element
    ? element.category + " – " + element.name
    : (library.get(layer)?.name ?? layer);
};
