import {
  BODY_CATEGORY,
  CharacterLibrary,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "@/model/library/CharacterLibrary";
import {
  CHARACTER_ROLE_COLORS,
  GOBLIN_HEAD_DROP,
  getDefaultElements,
  OLD_ROLE_COLORS
} from "@/model/library/CharacterLibraryDefaults";
import {
  HOOD_CATEGORY,
  HOOD_SHADOW_COLOR,
  MATCHED_HOOD,
  TOP_CATEGORY,
  TROUSERS_CATEGORY
} from "@/model/library/CharacterLibraryClothes";
import {
  OUTFIT_CATEGORY,
  OUTFIT_LEGS,
  type OutfitLegs
} from "@/model/library/CharacterLibraryOutfits";
import { SIDE_WALK_BOB } from "@/model/library/CharacterSideWalk";
import { lightCharacter, mixColors } from "./CharacterLight";
import {
  derivePiece,
  outlineRows,
  type View,
  viewId,
  viewName,
  viewOf
} from "./CharacterViews";

/**
 * The character creator: a character is built from the pieces of the
 * character library (body, hair, eyes...), recolored with the chosen skin,
 * hair and cloth colors, and animated on 8 frames of 32×48 (breathing and
 * blinking, or a walk, P180 of CosyRPG), seen from the front, the back, the
 * left or the right (see CharacterViews).
 *
 * Every pixel remembers the layer it comes from, so the character can be
 * opened in the editor with one layer per piece.
 */

export const CREATOR_WIDTH = 32;
export const CREATOR_HEIGHT = 48;
export const CREATOR_FRAMES = 8;
/** Frames per second: the walk at the pace of the game, and the idle pose. */
export const WALK_FPS = 13;
export const IDLE_FPS = 6;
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
  /** Pieces drawn for the back or the side, by id ("cheveux/courts-dos"). */
  views: Map<string, LibraryElement>;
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
  noir: ["#2e2834", "#201b25", "#0f0c12"],
  chatain: ["#a0704a", "#7e5436", "#3e2518"],
  blond: ["#f0c66a", "#d0a04a", "#6e4a20"],
  roux: ["#d8703a", "#b0522a", "#5a2210"],
  rouge_sombre: ["#8e2430", "#681822", "#330a10"],
  gris: ["#c4c0c8", "#9a96a2", "#4a4652"],
  rose: ["#f29ab8", "#d07898", "#6a2a44"],
  bleu: ["#6aa0e0", "#4a7cc0", "#203a6a"]
};
/** The shine at the top of the hair: around it, then its middle. */
const HAIR_SHINES: Record<string, [string, string]> = {
  brun: ["#8d5f45", "#b07c55"],
  noir: ["#474056", "#686080"],
  chatain: ["#b8885c", "#d0a67a"],
  blond: ["#f8dc8e", "#fff0b8"],
  roux: ["#ec9050", "#f8b878"],
  rouge_sombre: ["#b03c44", "#cc6060"],
  gris: ["#dcdae2", "#f4f2f8"],
  rose: ["#f8b8cc", "#fcd4e0"],
  bleu: ["#8cb8ec", "#b4d4f6"]
};
const HAIR_LABELS: Record<string, string> = {
  brun: "Brown",
  noir: "Black",
  chatain: "Chestnut",
  blond: "Blond",
  roux: "Red",
  rouge_sombre: "Dark red",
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

/** Colors for the clothes (shade, base, light), from CosyRPG V4 ramps. */
const DYES: Record<string, [string, string, string]> = {
  noir: ["#030408", "#322421", "#3a4355"],
  gris: ["#3a4355", "#5b6b7f", "#8494a9"],
  blanc: ["#b09a8f", "#efe3d9", "#ffffff"],
  beige: ["#84794e", "#aea378", "#d8caa4"],
  brun: ["#322421", "#5c4942", "#857065"],
  cuir: ["#531401", "#913b01", "#c26405"],
  rouge: ["#53001e", "#9b002a", "#e2051a"],
  orange: ["#913b01", "#c26405", "#fe881a"],
  or: ["#7d5404", "#a97e02", "#dda709"],
  vert: ["#01371d", "#006b24", "#3e9805"],
  sauge: ["#013124", "#1c5e3f", "#4c8759"],
  turquoise: ["#045854", "#0a8675", "#0cb6a0"],
  cyan: ["#034c67", "#037894", "#0ca5cb"],
  bleu: ["#1e0268", "#252ba4", "#1a5cdf"],
  violet: ["#310d4f", "#5f267a", "#9547a1"],
  rose: ["#810261", "#c7037e", "#ff42a9"]
};
const DYE_LABELS: Record<string, string> = {
  noir: "Black",
  gris: "Grey",
  blanc: "White",
  beige: "Beige",
  brun: "Brown",
  cuir: "Leather",
  rouge: "Crimson",
  orange: "Orange",
  or: "Gold",
  vert: "Green",
  sauge: "Sage",
  turquoise: "Turquoise",
  cyan: "Cyan",
  bleu: "Blue",
  violet: "Purple",
  rose: "Pink"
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
/** What goes a row down with the eyes, on a feminine face. */
const AROUND_EYES = ["yeux", "sourcils", "joues", "lunettes"];
const UNDERWEAR = "sous-vetements";
const OUTFIT = CharacterLibrary.slug(OUTFIT_CATEGORY);
const TOP = CharacterLibrary.slug(TOP_CATEGORY);
const TROUSERS = CharacterLibrary.slug(TROUSERS_CATEGORY);
const HOOD = CharacterLibrary.slug(HOOD_CATEGORY);
const MATCHED = CharacterLibrary.elementId(HOOD_CATEGORY, MATCHED_HOOD);
/** The choice holding the color of a garment. */
const dyeKey = (garment: string): string => garment + "-couleur";
/** What the hands come in front of. */
const GARMENTS = [TROUSERS, TOP, OUTFIT];
/** Everything that can be dyed. */
const DYED = [...GARMENTS, HOOD];
const BODY = CharacterLibrary.slug(BODY_CATEGORY);
const KNOWN_CATEGORIES = [
  BODY,
  ...FACE_BEFORE_EYES,
  "yeux",
  ...FACE_AFTER_EYES,
  UNDERWEAR,
  ...GARMENTS,
  HOOD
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
      category = { slug, name: element.category, pieces: [], views: new Map() };
      library.set(slug, category);
    }
    if (viewOf(element) === "face") {
      category.pieces.push({ id: element.id, name: element.name, element });
    } else {
      category.views.set(element.id, element);
    }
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

/* ---------- Views ---------- */

/** The view of a direction: the left side is the mirror of the right one. */
export const viewOfDirection = (direction: string | undefined): View =>
  direction === "dos"
    ? "dos"
    : direction === "gauche" || direction === "droite"
      ? "cote"
      : "face";

/** Directions in the order of a game's sprite sheet: down, left, right, up. */
export const DIRECTIONS: string[] = ["face", "gauche", "droite", "dos"];

const NORMAL_BODY = BODY + "/normal-masculin";

/** The piece drawn for a view, from the library, or none. */
const ownView = (
  library: CreatorLibrary,
  element: LibraryElement,
  view: Exclude<View, "face">
): LibraryElement | undefined =>
  library
    .get(CharacterLibrary.slug(element.category))
    ?.views.get(viewId(element, view)) ??
  getDefaultElements().find((el) => el.id === viewId(element, view));

/** The normal body, outline only, from the front and in a view. */
const normalBodies = function (
  library: CreatorLibrary,
  view: Exclude<View, "face">
): { body: string[]; face: string[] } | undefined {
  const front =
    pieceOf(library, NORMAL_BODY) ??
    getDefaultElements().find((el) => el.id === NORMAL_BODY);
  if (!front) {
    return undefined;
  }
  const seen = view === "dos" ? front : ownView(library, front, view);
  if (!seen) {
    return undefined;
  }
  return { body: outlineRows(seen), face: outlineRows(front) };
};

const derived = new WeakMap<
  LibraryElement,
  Map<string, LibraryElement | null>
>();

/**
 * A piece seen in a view: the one the library has for that view, or one
 * made from the front piece. Undefined when the piece is not seen.
 */
const inView = function (
  library: CreatorLibrary,
  element: LibraryElement | undefined,
  view: View
): LibraryElement | undefined {
  if (!element || view === "face") {
    return element;
  }
  const own = ownView(library, element, view);
  if (own) {
    return own;
  }
  const bodies = normalBodies(library, view);
  // The bodies are part of the key: a retouched normal body changes them.
  const key = view + (bodies ? bodies.body.join("") : "");
  let cache = derived.get(element);
  if (!cache) {
    cache = new Map();
    derived.set(element, cache);
  }
  if (!cache.has(key)) {
    cache.set(
      key,
      bodies
        ? (derivePiece(element, view, bodies.body, bodies.face) ?? null)
        : null
    );
  }
  return cache.get(key) ?? undefined;
};

/**
 * An element seen from the back or the side, to retouch it in the library:
 * the one drawn for that view, or one made from it. A body of the user's
 * starts from the normal body seen from the side. Undefined when the element
 * is not seen from there (eyes from the back).
 */
export const pieceInView = function (
  library: CreatorLibrary,
  element: LibraryElement,
  view: Exclude<View, "face">
): LibraryElement | undefined {
  const seen = inView(library, element, view);
  if (seen || CharacterLibrary.slug(element.category) !== BODY) {
    return seen;
  }
  const normal = inView(library, pieceOf(library, NORMAL_BODY), view);
  return normal
    ? {
        ...normal,
        id: viewId(element, view),
        name: viewName(element.name, view),
        anchors: element.anchors
      }
    : undefined;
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

/** A garment, then its color. */
const garmentGroups = (
  library: CreatorLibrary,
  key: string,
  label: string,
  colorLabel: string
): CreatorGroup[] => [
  piecesGroup(library, key, label, "None"),
  {
    key: dyeKey(key),
    label: colorLabel,
    kind: "swatches",
    choices: [
      { value: NONE, label: "Original colors" },
      ...Object.keys(DYES).map((value) => ({
        value,
        label: DYE_LABELS[value],
        color: DYES[value][1]
      }))
    ]
  }
];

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
      label: "Silhouette",
      kind: "chips",
      choices: chips([
        ["larges", "Masculine"],
        ["etroites", "Feminine"]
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
    ...garmentGroups(library, OUTFIT, "Full outfit", "Outfit color"),
    ...garmentGroups(library, TOP, "Top", "Top color"),
    ...garmentGroups(library, TROUSERS, "Trousers", "Trousers color"),
    ...garmentGroups(library, HOOD, "Hood", "Hood color"),
    {
      key: "linge",
      label: "Underwear",
      kind: "swatches",
      choices: swatches(CLOTHS, CLOTH_LABELS)
    },
    {
      key: "direction",
      label: "Facing",
      kind: "chips",
      choices: chips([
        ["face", "Front"],
        ["dos", "Back"],
        ["gauche", "Left"],
        ["droite", "Right"]
      ])
    },
    {
      key: "anim",
      label: "Animation",
      kind: "chips",
      choices: chips([
        ["attente", "Idle"],
        ["marche", "Walk"]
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
    },
    {
      key: "envoi",
      label: "To open or export",
      kind: "chips",
      choices: chips([
        ["une", "This direction"],
        ["toutes", "The 4 directions"]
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
  tenue: NONE,
  haut: NONE,
  pantalon: NONE,
  capuche: NONE,
  "tenue-couleur": NONE,
  "haut-couleur": NONE,
  "pantalon-couleur": NONE,
  "capuche-couleur": NONE,
  linge: "bleu",
  direction: "face",
  anim: "attente",
  respiration: "douce",
  envoi: "une"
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

/** What each silhouette starts with: the choice, masculine then feminine. */
const SILHOUETTE_LOOKS: [string, string, string][] = [
  ["yeux", "yeux/ronds", "yeux/longs-cils"],
  ["sourcils", "sourcils/normaux", "sourcils/fins"],
  ["bouche", "bouche/petite", "bouche/sourire"]
];

const isGoblinPiece = (id: string) => id.split("/")[1]?.startsWith("gobelin");

/**
 * Change one choice. Choosing a silhouette changes the face left as
 * the other one starts with; both start bare-chested. Choosing a race also fits the skin (goblins are green),
 * the ears and the nose. A full outfit takes the place of the top and the
 * trousers, and the other way round.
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
  if (key === "epaules" && value !== state.epaules) {
    // The default face of the other silhouette make way.
    const [from, to] = value === "etroites" ? [0, 1] : [1, 0];
    for (const [slot, ...looks] of SILHOUETTE_LOOKS) {
      if (next[slot] === looks[from]) {
        next[slot] = looks[to];
      }
    }
  }
  if (
    value === NONE &&
    key === OUTFIT &&
    next[HOOD] === MATCHED &&
    OUTFIT_LEGS[state[OUTFIT]]?.hooded
  ) {
    next[HOOD] = NONE;
  }
  if (value !== NONE && key === OUTFIT) {
    next[TOP] = NONE;
    next[TROUSERS] = NONE;
    // A robe with a hood comes with it up; it can then be taken off.
    if (OUTFIT_LEGS[value]?.hooded) {
      next[HOOD] = MATCHED;
    } else if (next[HOOD] === MATCHED && OUTFIT_LEGS[state[OUTFIT]]?.hooded) {
      next[HOOD] = NONE;
    }
  } else if (value !== NONE && (key === TOP || key === TROUSERS)) {
    next[OUTFIT] = NONE;
  }
  return fixState(next, groups);
};

/** The garment whose color a matching hood takes, if any is worn. */
const matchedGarment = (state: CreatorState): string | undefined =>
  state[HOOD] === MATCHED
    ? [OUTFIT, TOP].find((slug) => (state[slug] ?? NONE) !== NONE)
    : undefined;

/**
 * Whether a group has an effect: the color of a garment needs the garment,
 * and a matching hood takes the color of the clothes.
 */
export const isGroupUseful = function (
  state: CreatorState,
  key: string
): boolean {
  const garment = DYED.find((slug) => dyeKey(slug) === key);
  if (!garment) {
    return true;
  }
  return (
    (state[garment] ?? NONE) !== NONE &&
    !(garment === HOOD && matchedGarment(state))
  );
};

/** Choices a random character keeps. */
const RANDOM_KEEPS = ["direction", "anim", "respiration", "envoi"];

/** A random character. `random` returns a number in [0, 1). */
export const randomState = function (
  state: CreatorState,
  groups: CreatorGroup[],
  random: () => number
): CreatorState {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const next = { ...state };
  for (const group of groups) {
    if (RANDOM_KEEPS.includes(group.key)) {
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
  if (random() < 0.7) {
    next[HOOD] = NONE;
  }
  if (random() < 0.7) {
    next[OUTFIT] = NONE;
  } else if (next[OUTFIT] !== NONE) {
    next[TOP] = NONE;
    next[TROUSERS] = NONE;
  }
  return fixState(next, groups);
};

/** The mouth in a dark beard, and in a light one. */
const MOUTHS_ON_BEARD = ["#ff9e90", "#4a0f14"];

/**
 * In a black beard, an open mouth is pure black and a closed one is in the
 * color of the skin (see mouthRole).
 */
const BLACK_HAIR = "noir";
const BLACK_MOUTH = "#000000";

/** Relative luminance of a color, as in the WCAG contrast formula. */
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Contrast between two colors, from 1 (none) to 21. */
const contrast = (a: string, b: string): number => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

/** The mouth color easiest to see on a beard: light on dark, dark on light. */
const mouthOnBeard = (beard: string): string => {
  const [light, dark] = MOUTHS_ON_BEARD;
  return contrast(light, beard) > contrast(dark, beard) ? light : dark;
};

/** The colors of the roles for this character. */
export const creatorPalette = function (
  state: CreatorState
): Record<string, string> {
  const skin = SKINS[state.peau] ?? SKINS.peche;
  const hair = HAIR_COLORS[state.couleur] ?? HAIR_COLORS.brun;
  const shine = HAIR_SHINES[state.couleur] ?? HAIR_SHINES.brun;
  const cloth = CLOTHS[state.linge] ?? CLOTHS.bleu;
  return {
    a: OUTLINE,
    w: WHITE,
    u: skin[0],
    j: skin[1],
    k: skin[2],
    r: CHEEKS,
    p: DARK_SKINS.includes(state.peau) ? "#3e1c16" : "#96504a",
    P: state.couleur === BLACK_HAIR ? BLACK_MOUTH : mouthOnBeard(hair[0]),
    s: cloth[0],
    z: cloth[1],
    H: hair[0],
    h: hair[1],
    o: hair[2],
    L: lighter(hair[0]),
    M: shine[0],
    N: shine[1],
    q: half(skin[2]),
    U: mixColors(skin[0], "#fff0d7", 0.2 + 0.35 * luminance(skin[0])),
    b: mixColors(OUTLINE, skin[2], 0.5),
    S: mixColors(cloth[0], "#fffaf0", 0.28),
    Z: mixColors(cloth[1], "#1c1030", 0.3)
  };
};

/** A color a quarter of the way to a warm white. */
const lighter = (hex: string): string =>
  "#" +
  [255, 225, 190]
    .map((to, i) => {
      const from = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
      return Math.round(from + (to - from) / 4)
        .toString(16)
        .padStart(2, "0");
    })
    .join("");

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
/** On a row of the image, the column of the drawing seen in each column. */
type Fit = (y: number) => number[];

const paint = function (
  g: LayeredGrid,
  element: LibraryElement | undefined,
  layer: string,
  frameIndex: number,
  dx: number,
  dy: Shift,
  fit?: Fit
): void {
  if (!element) {
    return;
  }
  const rows =
    element.frames[Math.min(frameIndex, element.frames.length - 1)] ?? [];
  // The role of each letter, worked out once instead of for every pixel.
  const roles: Record<string, string> = {};
  for (const [letter, color] of Object.entries(element.legend)) {
    if (color) {
      roles[letter] = roleOf(color.toUpperCase(), element);
    }
  }
  rows.forEach((line, y) => {
    const shift = typeof dy === "function" ? dy(y) : dy;
    if (shift === null) {
      return;
    }
    const Y = y + shift;
    if (Y < 0 || Y >= CREATOR_HEIGHT) {
      return;
    }
    const columns = fit?.(Y);
    for (let i = 0; i < line.length; i++) {
      const X = i + dx;
      const x = columns ? columns[i] : i;
      const c = roles[line[x]];
      if (!c || X < 0 || X >= CREATOR_WIDTH) {
        continue;
      }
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

/** Body colors one shade darker: the far leg, in the shade of the near one. */
const DARKER: Record<string, string> = { u: "j", j: "k", s: "z" };

/**
 * Where the sole of a foot is on each of the 8 frames of a walk, in rows from
 * the ground when standing (more: lower on the image). On the ground, a foot
 * goes back steadily under the body, so that it does not slide; then it lifts
 * and comes forward. Forward is down from the front, up from the back. The
 * other leg is 4 frames away. The same steps as the hero of CosyRPG.
 */
const STEPS: Record<"face" | "dos", number[]> = {
  face: [1, -1, -2, -4, -5, -5, -3, 0],
  dos: [-4, -2, -1, 1, 0, -3, -5, -5]
};

/** Frames of `STEPS.dos` where the foot has just left the ground: its sole shows. */
const SOLE_FRAMES = [4, 5];

/** From this row up, a foot is the far one: its leg is in the shade. */
const FAR_STEP = -4;

/** The shade of each color on the legs, and the color of the soles. */
type ClothesShades = { darker: Record<string, string>; sole?: string };

/** Move one leg (left or right half of the image) to its place in a step. */
const stepLeg = function (
  g: LayeredGrid,
  left: boolean,
  legTop: number,
  soles: number,
  move: number,
  showSole: boolean,
  shades: ClothesShades
): void {
  const darker = { ...DARKER, ...shades.darker };
  const sole = (p: Pixel): string =>
    shades.sole && GARMENTS.includes(p.layer) ? shades.sole : "k";
  const from = left ? 0 : CREATOR_WIDTH / 2;
  const to = from + CREATOR_WIDTH / 2;
  const legs = g.map((row) => row.slice(from, to));
  // The top of the leg, under the hips, stays. The rest moves whole, its top
  // hidden: a boot keeps its shape. The last 3 rows are the foot.
  const hips = legTop + 2;
  const footTop = soles - 2 + move;
  for (let y = legTop; y < CREATOR_HEIGHT; y++) {
    const inFoot = y >= footTop;
    const source = y < hips ? y : Math.max(hips, y - move);
    for (let x = from; x < to; x++) {
      const cell = source <= soles ? legs[source][x - from] : [];
      g[y][x] = cell.map((p) => {
        if (p.c === "a") {
          return p;
        }
        if (showSole && inFoot) {
          return { ...p, c: sole(p) };
        }
        return move <= FAR_STEP ? { ...p, c: darker[p.c] ?? p.c } : p;
      });
    }
  }
};

/** While walking, the hand on one side goes up a pixel, the other down. */
const swing = function (g: LayeredGrid, limit: number, leftUp: boolean): void {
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

/* ---------- Feminine bodies ---------- */

/** First row of the hips, and last row kept in short legs, on the normal body. */
const HIPS_TOP = 32;
const LEGS_KEPT = 40;

/** The row of the normal body that a row of this body comes from. */
const normalRow = (y: number, chest: number, hips: number): number => {
  if (y - hips < HIPS_TOP) {
    return Math.min(y - chest, HIPS_TOP - 1);
  }
  // Short legs lose their rows 41 and 42.
  return hips > 0 && y - hips > LEGS_KEPT ? y : y - hips;
};

/**
 * Clothes are drawn on the masculine body. For each row where the feminine
 * one is narrower: the first column that moves, then the column of the
 * drawing that comes there and in the next ones. The columns before it move
 * as much; the ones after do not.
 */
const FEMININE_ROWS: Record<number, [number, number[]]> = {
  21: [10, [9, 10]],
  22: [9, [8]],
  23: [8, [7]],
  24: [8, [6, 8, 9, 10]],
  25: [7, [5, 7, 8, 9, 10, 11]],
  26: [7, [5, 7, 8, 9, 10, 11]],
  27: [7, [5, 7, 8, 9, 10, 11]],
  28: [7, [5, 7, 8, 9, 10, 11]],
  29: [7, [5, 7, 8, 9, 10, 11]],
  30: [7, [5, 7, 8, 9, 10, 11]],
  31: [7, [6, 7, 8, 9]],
  32: [9, [9, 11]],
  33: [9, [9, 11]],
  34: [6, [5, 7, 8, 9, 11]],
  35: [7, [7, 8, 9, 11]],
  36: [9, [10, 11]]
};
/** The column of the drawing that comes in a column of the left half. */
const feminineColumn = (row: number, x: number): number => {
  const [from, columns] = FEMININE_ROWS[row] ?? [0, []];
  if (!columns.length || x >= from + columns.length) {
    return x;
  }
  return x >= from ? columns[x - from] : x - (from - columns[0]);
};

const feminineFit =
  (chest: number, hips: number, wide: boolean): Fit =>
  (y) => {
    const row = normalRow(y, chest, hips);
    const half = Array.from({ length: CREATOR_WIDTH / 2 }, (_, x) =>
      feminineColumn(row, x)
    );
    // A wide body has column 12 three times, and starts on column 2.
    const left = wide
      ? [...half.slice(2, 13).map((x) => x - 2), 11, 12, ...half.slice(13)]
      : half;
    return [...left, ...left.map((x) => CREATOR_WIDTH - 1 - x).reverse()];
  };

/**
 * An outfit drawn on the feminine body, on the columns of the masculine one:
 * a column of the drawing goes everywhere `feminineColumn` takes it from, and
 * the columns that a feminine body loses repeat the next one.
 */
const masculineOutfit = function (element: LibraryElement): LibraryElement {
  const middle = CREATOR_WIDTH / 2;
  const columnsOf = (row: number): number[] => {
    const from = Array.from({ length: middle }, (_, x) =>
      feminineColumn(row, x)
    );
    const left = Array.from({ length: middle }, (_, x) => {
      const column = from.findIndex((source) => source >= x);
      return column < 0 ? x : column;
    });
    return [...left, ...left.map((x) => CREATOR_WIDTH - 1 - x).reverse()];
  };
  return {
    ...element,
    frames: element.frames.map((rows) =>
      rows.map((row, y) =>
        columnsOf(y)
          .map((x) => row[x])
          .join("")
      )
    )
  };
};

/**
 * Faces and hoods are drawn on the masculine head. On a feminine one they
 * lose rows of the crown and a column on each side, off the eyes, and go a
 * row up: the row under the mouth comes twice. Rows and columns are the ones
 * of the normal body. Hair keeps its whole shape, the same on every head.
 */
type HeadFit = {
  lost: number[];
  twice: number[];
  /** The face keeps its columns: only the back of the head is narrower. */
  keepsFront?: boolean;
};
const HEAD_FIT: HeadFit = { lost: [5, 7], twice: [19] };
/** From the side, the feminine head is as high as the masculine one. */
const SIDE_HEAD_FIT: HeadFit = { lost: [5], twice: [19], keepsFront: true };
/** The goblin's head has no feminine drawing: it gets smaller with the rest. */
const GOBLIN_HEAD_FIT: HeadFit = { lost: [5, 7, 15], twice: [] };
const HEAD_COLUMNS: Record<View, [number, number]> = {
  face: [13, 18],
  dos: [13, 18],
  cote: [9, 15]
};
/** First row of the shoulders, on the normal body. */
const SHOULDERS_ROW = 22;
/** First row of a feminine head, after `smallerHead`, where the jaw narrows. */
const FEMININE_JAW_ROW = 15;

/** What is worn on the shoulders or under them, not on the head. */
const TORSO_LAYERS = [BODY, UNDERWEAR, ...GARMENTS];

/**
 * A smaller head, with everything on it: face, hat or hood. The body, the
 * clothes and the hair stay as they are when the body is `drawn` with that
 * head.
 */
const smallerHead = function (
  g: LayeredGrid,
  dy: number,
  view: View,
  { lost, twice, keepsFront }: HeadFit,
  drawn: boolean
): void {
  const kept = (p: Pixel) =>
    drawn && (TORSO_LAYERS.includes(p.layer) || p.layer === "cheveux");
  const chin = CHIN.row + dy;
  const [left, right] = HEAD_COLUMNS[view];
  const head = g.slice(0, chin + 1).flatMap((cells, y) => {
    const row = cells.map((cell) => cell.filter((p) => !kept(p)));
    const narrow = [
      [],
      ...row.slice(0, left),
      ...(keepsFront
        ? row.slice(left + 1)
        : [...row.slice(left + 1, right), ...row.slice(right + 1), []])
    ];
    const copies = lost.includes(y - dy) ? 0 : twice.includes(y - dy) ? 2 : 1;
    return Array.from({ length: copies }, (_, copy) =>
      narrow.map((cell) =>
        // The shade under a jaw comes once, on its last row.
        cell.map((p) =>
          copy < copies - 1 && p.layer === BODY && p.c === "j"
            ? { ...p, c: "u" }
            : p
        )
      )
    );
  });
  while (head.length <= chin) {
    head.unshift(emptyRow());
  }
  head.splice(0, head.length - chin - 1);
  head.forEach((row, y) => {
    g[y] = row.map((cell, x) => {
      const all = [...g[y][x].filter(kept), ...cell];
      // The shadow of a hood needs a face under it.
      return all.every((p) => VEIL.test(p.c)) ? [] : all;
    });
  });
};

/**
 * Hair keeps the shape it has on a masculine head. Where it only followed the
 * edge of that head, wider than a feminine one, no lone pixel is left behind,
 * nor any hole between a lock and the temple.
 */
const trimHair = function (
  g: LayeredGrid,
  masculine: LibraryElement | undefined,
  dy: number
): void {
  const head = masculine?.frames[0] ?? [];
  const filled = (y: number, x: number) => (g[y]?.[x]?.length ? 1 : 0);
  for (let y = 0; y < SHOULDERS_ROW + dy; y++) {
    const lone = g[y].map(
      (cell, x) =>
        cell.length > 0 &&
        cell.every((p) => p.layer === "cheveux") &&
        (head[y - dy]?.[x] ?? ".") !== "." &&
        filled(y - 1, x) +
          filled(y + 1, x) +
          filled(y, x - 1) +
          filled(y, x + 1) <=
          1
    );
    const hole = g[y].map(
      (cell, x) =>
        y < FEMININE_JAW_ROW + dy &&
        !cell.length &&
        (head[y - dy]?.[x] ?? ".") !== "." &&
        filled(y, x - 1) + filled(y, x + 1) === 2
    );
    g[y] = g[y].map((cell, x) =>
      lone[x] ? [] : hole[x] ? [{ c: "a", layer: "cheveux" }] : cell
    );
  }
};

/** Long hair falls behind the shoulders and the arms, which stay visible. */
const hairBehindArms = function (g: LayeredGrid, chest: number): void {
  for (let y = SHOULDERS_ROW + chest; y < CREATOR_HEIGHT; y++) {
    g[y] = g[y].map((cell) =>
      cell.some((p) => TORSO_LAYERS.includes(p.layer))
        ? cell.filter((p) => p.layer !== "cheveux")
        : cell
    );
  }
};

/**
 * Hair falls behind a feminine jaw: what covers its sides would make it
 * square. The jaw keeps its own outline, down to the chin.
 */
const hairBehindJaw = function (g: LayeredGrid, dy: number): void {
  for (let y = FEMININE_JAW_ROW + dy; y <= CHIN.row + dy; y++) {
    g[y] = g[y].map((cell) =>
      cell.some((p) => p.layer === BODY)
        ? cell.filter((p) => p.layer !== "cheveux")
        : cell
    );
  }
};

/** A top without sleeves: nothing is drawn on the arms. */
const isSleeveless = (piece: LibraryElement): boolean =>
  piece.frames[0].every((row) => !/[^.]/.test(row.slice(0, 10)));

/* ---------- Seen from the side ---------- */

/** Rows of the briefs on the normal body, waistband first. */
const BRIEFS_ROWS: [number, number] = [32, 37];
/** First row of the legs that move when walking, on the normal body. */
const LEG_TOP = 36;

/** Add a pixel of a layer on top of a spot. */
const putOn = (
  g: LayeredGrid,
  y: number,
  x: number,
  c: string,
  layer: string
) => {
  if (y < 0 || y >= CREATOR_HEIGHT || x < 0 || x >= CREATOR_WIDTH) {
    return;
  }
  g[y][x] = [...g[y][x].filter((p) => p.layer !== layer), { c, layer }];
};

/**
 * The spots of the torso (and legs) between rows y0 and y1, inside its
 * outline: the arm in front of it has its own outline and stays out.
 */
const torsoCells = function (
  g: LayeredGrid,
  y0: number,
  y1: number
): [number, number][] {
  const inside = (y: number, x: number) =>
    y >= y0 &&
    y <= y1 &&
    x >= 0 &&
    x < CREATOR_WIDTH &&
    !"a.".includes(top(g[y][x]));
  // The torso behind the arm and in front of it: from its back and front
  // outlines, on its middle row.
  const ys = Math.floor((y0 + y1) / 2);
  const row = g[ys].map(top);
  const back = row.indexOf("a");
  const front = row.lastIndexOf("a");
  if (back < 0) {
    return [];
  }
  const seen = new Set<number>();
  const cells: [number, number][] = [];
  const stack: [number, number][] = [
    [ys, back + 1],
    [ys, front - 1]
  ];
  while (stack.length) {
    const [y, x] = stack.pop() as [number, number];
    if (!inside(y, x) || seen.has(y * CREATOR_WIDTH + x)) {
      continue;
    }
    seen.add(y * CREATOR_WIDTH + x);
    cells.push([y, x]);
    stack.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
  }
  return cells;
};

/** Briefs on a body seen from the side, behind its arm. */
const sideBriefs = function (g: LayeredGrid, py: number): void {
  const [y0, y1] = BRIEFS_ROWS;
  // The hips, and the top of the leg under the hand.
  const cells = [
    ...torsoCells(g, y0 + py, y1 + py),
    ...torsoCells(g, y1 + py, y1 + py)
  ];
  for (const [y, x] of cells) {
    const shaded = y === y0 + py || "jk".includes(top(g[y][x]));
    putOn(g, y, x, shaded ? "z" : "s", UNDERWEAR);
  }
};

/**
 * A bra on a body seen from the side: a band around the torso, behind the
 * arm, and the chest in front, one pixel deeper for each size.
 */
const sideBra = function (
  g: LayeredGrid,
  size: number,
  cy: number,
  feminine: boolean
): void {
  // The same rows as from the front, where the feminine chest is drawn apart.
  const [b0, b1] = size === 3 && !feminine ? [24, 28] : [25, 27];
  const [c0, c1] =
    size === 3 ? [23, feminine ? 28 : 29] : size === 2 ? [24, 28] : [b0, b1];
  const cells = torsoCells(g, c0 + cy, c1 + cy);
  const front: Record<number, number> = {};
  for (const [y, x] of cells) {
    front[y] = Math.max(front[y] ?? 0, x);
  }
  for (const [y, x] of cells) {
    const band = y >= b0 + cy && y <= b1 + cy;
    const cup = size > 1 && x >= front[y] - 1;
    if (band || cup) {
      putOn(g, y, x, y === c1 + cy || y === b1 + cy ? "z" : "s", UNDERWEAR);
    }
  }
  const depth = size - 1;
  for (let y = c0 + cy; y <= c1 + cy && depth > 0; y++) {
    const edge = front[y];
    if (edge === undefined) {
      continue;
    }
    // The first and last rows of the chest are rounder.
    const d = y === c0 + cy || y === c1 + cy ? depth - 1 : depth;
    for (let k = 1; k <= d; k++) {
      putOn(g, y, edge + k, y === c1 + cy ? "z" : "s", UNDERWEAR);
    }
    putOn(g, y, edge + d + 1, "a", UNDERWEAR);
    if (y === c0 + cy || y === c1 + cy) {
      for (let k = 1; k <= depth; k++) {
        putOn(g, y === c0 + cy ? y - 1 : y + 1, edge + k, "a", UNDERWEAR);
      }
    }
  }
};

/**
 * A top without sleeves seen from the side: it covers the torso behind the
 * arm, and the chest, in the colors the front has at the same height. `bare`
 * is the body before its chest: the outline of the chest would hide the torso.
 */
const sideSleeveless = function (
  g: LayeredGrid,
  piece: LibraryElement,
  shift: Shift,
  bare: LayeredGrid
): void {
  piece.frames[0].forEach((row, y) => {
    const dy = typeof shift === "function" ? shift(y) : shift;
    // The straps go over the shoulder, behind the arm.
    if (dy === null || !/[^.]/.test(row.slice(0, 12))) {
      return;
    }
    const Y = y + dy;
    const spots = torsoCells(bare, Y, Y).map(([, x]) => x);
    g[Y].forEach((cell, x) => {
      const chest = cell[cell.length - 1];
      if (chest?.layer === UNDERWEAR && chest.c !== "a") {
        spots.push(x);
      }
    });
    const back = Math.min(...spots);
    for (const x of spots) {
      putOn(g, Y, x, colorAt(piece, y, x === back ? 11 : 13), TOP);
    }
  });
};

/** A feminine chest under a top, by size: its first and last rows. */
const BUST_ROWS: Record<string, [number, number]> = {
  2: [25, 27],
  3: [24, 28]
};

/** The color under each kind of cloth: letters of the clothes. */
const UNDER_BUST: Record<string, string> = {
  l: "t",
  m: "t",
  n: "o",
  b: "c",
  r: "y"
};

/**
 * The chest under clothes, from the front: a light on it, a shade under it,
 * and between its two sides for the large one. The cloth then comes out of
 * the narrow torso of a feminine body. Braids, laces and buckles stay.
 */
const bustInClothes = function (
  g: LayeredGrid,
  piece: LibraryElement,
  layer: string,
  size: string,
  { wide, feminine, chest: cy }: Body
): void {
  const rows = BUST_ROWS[size];
  const cloth = clothOf(piece);
  if (!rows || !cloth) {
    return;
  }
  const [y0, y1] = [rows[0] + cy, rows[1] + cy];
  const role = (hex: string) => roleOf(hex.toUpperCase(), piece);
  const shades: Record<string, string> = {
    [role(cloth.l)]: role(cloth.t),
    [role(cloth.m)]: role(cloth.t)
  };
  for (const [letter, under] of Object.entries(UNDER_BUST)) {
    const [from, to] = [piece.legend[letter], piece.legend[under]];
    if (from && to) {
      shades[role(from)] = role(to);
    }
  }
  const colorOn = (y: number, x: number): string | undefined => {
    const pixel = g[y][x][g[y][x].length - 1];
    return pixel?.layer === layer ? pixel.c : undefined;
  };
  const change = (
    y: number,
    x: number,
    colors: Record<string, string>
  ): void => {
    for (const X of [x, CREATOR_WIDTH - 1 - x]) {
      const color = colors[colorOn(y, X) ?? ""];
      if (color) {
        putOn(g, y, X, color, layer);
      }
    }
  };
  const first = (wide ? 10 : 12) - (feminine ? 0 : 1);
  const large = size === "3";
  if (large && feminine) {
    for (let y = y0 + 1; y < y1; y++) {
      for (const [x, from] of [
        [first - 1, first],
        [CREATOR_WIDTH - first, CREATOR_WIDTH - 1 - first]
      ]) {
        const color = colorOn(y, from);
        if (color && color !== "a") {
          putOn(g, y, x, color, layer);
        }
      }
    }
  }
  for (let x = first; x <= 14; x++) {
    change(y1, x, shades);
  }
  if (large) {
    change(y1 - 1, 15, shades);
    change(y1 - 2, 15, shades);
  }
  // In an open neckline, the shade between the two sides.
  for (let y = y0 - 1; y < y0 + (large ? 1 : 0); y++) {
    for (const x of [15, 16]) {
      const pixel = g[y][x][g[y][x].length - 1];
      if (pixel?.layer === BODY && pixel.c === "j") {
        putOn(g, y, x, "k", layer);
      }
    }
  }
  const light = { [role(cloth.m)]: role(cloth.l) };
  for (let y = y0 + 1; y <= y0 + (large ? 2 : 1); y++) {
    change(y, 13, light);
    change(y, first, light);
  }
};

/** The chest under clothes with sleeves, from the side: it comes forward. */
const sideBustInClothes = function (
  g: LayeredGrid,
  layer: string,
  size: string,
  cy: number
): void {
  const rows = BUST_ROWS[size];
  if (!rows) {
    return;
  }
  const depth = Number(size) - 1;
  const [y0, y1] = [rows[0] + cy, rows[1] + cy];
  const frontOf = (y: number) =>
    g[y].reduce(
      (last, cell, x) => (cell.some((p) => p.layer === layer) ? x : last),
      -1
    );
  for (let y = y0; y <= y1; y++) {
    const edge = frontOf(y);
    if (edge < 2) {
      continue;
    }
    // The cloth, not the braid along its edge nor the outline of the arm.
    const inner = top(g[y][edge - 2]);
    const color = inner === "a" ? top(g[y][edge - 1]) : inner;
    // The first and last rows are rounder.
    const d = depth > 1 && (y === y0 || y === y1) ? depth - 1 : depth;
    for (let x = edge - 1; x < edge + d; x++) {
      putOn(g, y, x, color, layer);
    }
    putOn(g, y, edge + d, "a", layer);
  }
  // The outline over and under the chest.
  for (const [y, beside] of [
    [y0 - 1, y0],
    [y1 + 1, y1]
  ]) {
    // Over a low neckline there is no cloth: from the front of the body.
    const cloth = frontOf(y);
    const edge =
      cloth < 0 ? g[y].map((cell) => cell.length > 0).lastIndexOf(true) : cloth;
    for (let x = edge + 1; x < frontOf(beside); x++) {
      putOn(g, y, x, "a", layer);
    }
  }
};

/**
 * A walk seen from the side, on 8 frames: the near leg goes back while its
 * foot is on the ground and the far leg comes forward, then the other way
 * round. Each leg leans from the hip; the body goes up halfway.
 */
const sideWalk = function (
  g: LayeredGrid,
  f: number,
  legTop: number,
  soles: number
): void {
  const n = soles - legTop;
  if (n < 2) {
    return;
  }
  const legs = g.slice(legTop, soles + 1).map((row) => row.slice());
  for (let y = legTop; y <= soles; y++) {
    g[y] = emptyRow();
  }
  const stride = Math.max(1, Math.round(n / 2.5));
  const phase = [1, 0.5, 0, -0.5, -1, -0.5, 0, 0.5][f];
  const near = Math.sign(phase) * Math.round(Math.abs(phase) * stride);
  const draw = (dx: number, far: boolean) => {
    for (let i = 0; i <= n; i++) {
      const y = legTop + i;
      const shift = Math.round((dx * i) / n);
      legs[i].forEach((cell, x) => {
        const X = x + shift;
        if (!cell.length || X < 0 || X >= CREATOR_WIDTH) {
          return;
        }
        g[y][X] = far
          ? cell.map((p) => ({ ...p, c: DARKER[p.c] ?? p.c }))
          : cell;
      });
    }
  };
  draw(-near, true);
  draw(near, false);
};

/* ---------- Outfits ---------- */

/** Rows of a boot, from its top to its sole. */
const BOOT_ROWS = 6;
/** Rows of a hand with its outline, and the first one on the normal body. */
const HAND_ROWS = 3;
const HAND_TOP = 33;
/** Last row of the head, and the columns of the chin, on the normal body. */
const CHIN = { row: 20, left: 11, right: 20 };
/** Rows an outfit loses on a short body: two on the chest, one on the hem. */
const SHORT_ROWS = [23, 27];
const SHORT_HEM = 37;
/** The row an outfit loses when breathing in, above the belt. */
const OUTFIT_BREATH = 28;

const isSkin = (cell: Cell): boolean => "ujk".includes(top(cell) || " ");

/**
 * Trousers and boots, in the shape of the legs. The boots are measured along
 * the leg, from the hips, so that they stay in place on a bent leg.
 */
const dressLegs = function (
  g: LayeredGrid,
  legs: OutfitLegs,
  legTop: number,
  soles: number
): void {
  const distance = new Map<number, number>();
  const at = (y: number, x: number) => y * CREATOR_WIDTH + x;
  const inside = (y: number, x: number) =>
    y >= legTop &&
    y < CREATOR_HEIGHT &&
    x >= 0 &&
    x < CREATOR_WIDTH &&
    !"a.".includes(top(g[y][x]));
  let line: [number, number][] = [];
  for (let x = 0; x < CREATOR_WIDTH; x++) {
    if (inside(legTop, x)) {
      line.push([legTop, x]);
      distance.set(at(legTop, x), 0);
    }
  }
  for (let d = 1; line.length; d++) {
    const next: [number, number][] = [];
    for (const [y, x] of line) {
      for (const [dy, dx] of [-1, 0, 1].flatMap((i) =>
        [-1, 0, 1].map((j) => [i, j])
      )) {
        const [Y, X] = [y + dy, x + dx];
        if (inside(Y, X) && !distance.has(at(Y, X))) {
          distance.set(at(Y, X), d);
          next.push([Y, X]);
        }
      }
    }
    line = next;
  }
  const boot = soles - BOOT_ROWS + 1 - legTop;
  for (let y = legTop; y < CREATOR_HEIGHT; y++) {
    for (let x = 0; x < CREATOR_WIDTH; x++) {
      if (!inside(y, x)) {
        continue;
      }
      // A spot cut from the hips by an outline is the end of a foot.
      const d = distance.get(at(y, x)) ?? CREATOR_HEIGHT;
      const shaded = "jkz".includes(top(g[y][x]));
      const color =
        d < boot
          ? shaded
            ? legs.clothShade
            : legs.cloth
          : d === boot + 2
            ? "a"
            : shaded
              ? legs.leatherShade
              : legs.leather;
      putOn(g, y, x, color, OUTFIT);
    }
  }
};

/** Boots seen from the front or the back: as wide as the foot up to the top. */
const wideBoots = function (g: LayeredGrid, soles: number): void {
  const foot = g[soles - 1].map(top);
  for (let y = soles - BOOT_ROWS + 1; y < soles - 2; y++) {
    foot.forEach((c, x) => {
      if (c !== TRANSPARENT_CHAR) {
        putOn(g, y, x, c, BODY);
      }
    });
  }
};

/** Double the columns of a wide body, on each side of its middle. */
const widenOutfit = function (
  element: LibraryElement,
  view: View,
  // The same columns as the side body's; from the front, off the buckle.
  doubled = view === "cote" ? [13, 17] : [10, 12, 19, 21]
): LibraryElement {
  const half = doubled.length / 2;
  return {
    ...element,
    frames: element.frames.map((rows) =>
      rows.map((row) =>
        [...row]
          .map((c, x) => (doubled.includes(x) ? c + c : c))
          .join("")
          .slice(half, half + CREATOR_WIDTH)
      )
    )
  };
};

/** The rows of an outfit on a body: a short one loses a few. */
const outfitShift =
  (chest: number, hips: number): Shift =>
  (y) => {
    const lost = SHORT_ROWS.slice(0, Math.max(0, chest - hips));
    if (lost.includes(y) || (hips > 0 && y === SHORT_HEM)) {
      return null;
    }
    if (y > SHORT_HEM) {
      return hips > 0 ? hips - 1 : hips;
    }
    return chest - lost.filter((row) => row < y).length;
  };

/** Let the body show through the clothes. */
const reveal = (g: LayeredGrid, y: number, x: number) => {
  g[y][x] = g[y][x].filter((p) => !GARMENTS.includes(p.layer));
};

/** The color of a sleeve on a row of the frame, lit or in the shade. None: bare arm. */
type Sleeve = (y: number, shaded: boolean) => string | undefined;

/** The hands hanging on each side, in front of an outfit, under its sleeves. */
const showHands = function (
  g: LayeredGrid,
  bare: LayeredGrid,
  limit: number
): void {
  for (const left of [true, false]) {
    const xs = Array.from({ length: limit + 1 }, (_, i) =>
      left ? i : CREATOR_WIDTH - 1 - i
    );
    let bottom = 40;
    while (bottom > 20 && !xs.some((x) => bare[bottom][x].length)) {
      bottom--;
    }
    for (let y = bottom - HAND_ROWS + 1; y <= bottom; y++) {
      for (const x of xs) {
        if (bare[y][x].length) {
          reveal(g, y, x);
        }
      }
    }
  }
};

/** A swinging arm over an outfit: a sleeve down to the hand. */
const dressArm = function (
  g: LayeredGrid,
  arm: LibraryElement,
  frameIndex: number,
  layer: string,
  sleeve: Sleeve | undefined,
  capeBottom: number
): void {
  const rows = arm.frames[frameIndex];
  let bottom = rows.length - 1;
  while (bottom > 0 && !/[^.]/.test(rows[bottom])) {
    bottom--;
  }
  const hand = bottom - HAND_ROWS;
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      const covered = g[y][x].some((p) => p.layer === layer);
      // A cape goes over the shoulder.
      if (letter === TRANSPARENT_CHAR || (covered && y < capeBottom)) {
        return;
      }
      const c = roleOf(arm.legend[letter].toUpperCase(), arm);
      const color = y > hand ? undefined : sleeve?.(y, c !== "u");
      if (!color) {
        reveal(g, y, x);
        return;
      }
      putOn(g, y, x, y === hand || c === "a" ? "a" : color, layer);
    });
  });
};

/** The far arm, when it swings out of the outfit: a sleeve above the hand. */
const dressFarArm = function (
  g: LayeredGrid,
  layer: string,
  sleeve: Sleeve,
  from: number,
  to: number
): void {
  const spots: [number, number][] = [];
  for (let y = from; y < to; y++) {
    g[y].forEach((cell, x) => {
      if (isSkin(cell) && cell[cell.length - 1].layer === BODY) {
        spots.push([y, x]);
      }
    });
  }
  const last = Math.max(...spots.map(([y]) => y));
  for (const [y, x] of spots) {
    const color = sleeve(y, true);
    if (y <= last - HAND_ROWS && color) {
      putOn(g, y, x, color, layer);
    }
  }
};

/* ---------- Tops, trousers and hoods ---------- */

/** Rows trousers lose on a short body, in the legs above the boots. */
const TROUSERS_LOST = [37, 40];
/** On the normal body: first row of the legs, of the boots, and the soles. */
const TROUSERS_ROWS = { leg: 36, boot: 41, sole: 46 };
/** Columns of the lit and shaded parts of a leg, seen from the front. */
const LEG_COLUMNS = { lit: 12, shaded: 11 };
/** The same for the arm of a top seen from the side. */
const SLEEVE_COLUMNS = { lit: 13, shaded: 12 };

const trousersShift =
  (hips: number): Shift =>
  (y) => {
    const lost = TROUSERS_LOST.slice(0, Math.max(0, hips));
    return lost.includes(y)
      ? null
      : hips - lost.filter((row) => row < y).length;
  };

/** The color a piece has on a spot of its drawing, or the fallback. */
const colorAt = (
  element: LibraryElement,
  y: number,
  x: number,
  fallback = "a"
): string => {
  const color = element.legend[element.frames[0][y]?.[x] ?? ""];
  return color ? roleOf(color.toUpperCase(), element) : fallback;
};

/** Letters of the trousers' colors, with their shade. */
const SHADE_LETTERS: [string, string][] = [
  ["l", "m"],
  ["m", "t"],
  ["b", "c"],
  ["r", "y"]
];

/** The shades of the clothes on the legs: an outfit's, or trousers'. */
const clothesShades = function (
  legs: OutfitLegs | undefined,
  trousers: LibraryElement | undefined
): ClothesShades {
  if (legs) {
    return {
      darker: {
        [legs.cloth]: legs.clothShade,
        [legs.leather]: legs.leatherShade
      },
      sole: legs.leatherShade
    };
  }
  if (!trousers) {
    return { darker: {} };
  }
  const { legend } = trousers;
  return {
    darker: Object.fromEntries(
      SHADE_LETTERS.filter(([lit, shade]) => legend[lit] && legend[shade]).map(
        ([lit, shade]) => [
          legend[lit].toLowerCase(),
          legend[shade].toLowerCase()
        ]
      )
    ),
    sole: colorAt(trousers, 45, 10)
  };
};

/** The sleeves of a top, in the colors of the hanging arm it is drawn with. */
const sleeveOf = function (top: LibraryElement, shift: Shift): Sleeve {
  const rowOf = new Map<number, number>();
  for (let y = 0; y < CREATOR_HEIGHT; y++) {
    const dy = typeof shift === "function" ? shift(y) : shift;
    if (dy !== null) {
      rowOf.set(y + dy, y);
    }
  }
  return (y, shaded) =>
    colorAt(
      top,
      Math.min(HAND_TOP - 1, Math.max(24, rowOf.get(y) ?? 24)),
      shaded ? SLEEVE_COLUMNS.shaded : SLEEVE_COLUMNS.lit,
      ""
    );
};

/** How far each spot of the legs is from the hips, along the leg. */
const legDistances = function (
  g: LayeredGrid,
  legTop: number
): (number | undefined)[][] {
  const inside = (y: number, x: number) =>
    y >= legTop && y < CREATOR_HEIGHT && !"a.".includes(top(g[y][x] ?? []));
  const distances: (number | undefined)[][] = g.map((row) =>
    row.map(() => undefined)
  );
  let line: [number, number][] = [];
  g[legTop].forEach((_, x) => {
    if (inside(legTop, x)) {
      line.push([legTop, x]);
      distances[legTop][x] = 0;
    }
  });
  for (let d = 1; line.length; d++) {
    const next: [number, number][] = [];
    for (const [y, x] of line) {
      for (let Y = y - 1; Y <= y + 1; Y++) {
        for (let X = x - 1; X <= x + 1; X++) {
          if (inside(Y, X) && distances[Y][X] === undefined) {
            distances[Y][X] = d;
            next.push([Y, X]);
          }
        }
      }
    }
    line = next;
  }
  return distances;
};

/**
 * Trousers seen from the side, standing or walking: the shape of the hips
 * and the legs, with the colors the front has at the same height.
 */
const sideTrousers = function (
  g: LayeredGrid,
  trousers: LibraryElement,
  hips: number,
  soles: number
): void {
  const { leg, boot, sole: bottom } = TROUSERS_ROWS;
  const legTop = leg + 1 + hips;
  const length = soles - legTop;
  const color = (y: number, shaded: boolean) =>
    colorAt(trousers, y, shaded ? LEG_COLUMNS.shaded : LEG_COLUMNS.lit);
  const isShaded = (cell: Cell) => "jkz".includes(top(cell));
  const distances = legDistances(g, legTop);
  // Wide trousers puff out: one more pixel all around the thighs.
  const rows = trousers.frames[0];
  const puffed = (row: number) => rows[row]?.[8] !== TRANSPARENT_CHAR;
  const puffs: [number, number, string][] = [];
  for (let y = 0; y < CREATOR_HEIGHT; y++) {
    let run = 0;
    let last = -1;
    for (let x = 0; x < CREATOR_WIDTH; x++) {
      const cell = g[y][x];
      if (y < legTop) {
        // The briefs, not the bra.
        const isBriefs = y - hips >= BRIEFS_ROWS[0];
        if (isBriefs && cell[cell.length - 1]?.layer === UNDERWEAR) {
          putOn(g, y, x, color(y - hips, isShaded(cell)), TROUSERS);
        }
        continue;
      }
      if ("a.".includes(top(cell))) {
        continue;
      }
      // A spot cut from the hips by an outline is the end of a foot.
      const d = Math.min(distances[y][x] ?? length, length - 1);
      const fromSole = bottom - (length - d);
      const row = fromSole >= boot ? fromSole : Math.min(leg + d, boot - 1);
      let c = color(row, isShaded(cell));
      if (row < boot && puffed(row)) {
        // The stripes of the front, from the back of the leg.
        run = x - 1 === last ? run + 1 : 0;
        last = x;
        if (!isShaded(cell)) {
          c = colorAt(trousers, row, 9 + Math.min(run, 4));
        }
        puffs.push([y, x, c]);
      }
      putOn(g, y, x, c, TROUSERS);
    }
  }
  for (const [y, x, c] of puffs) {
    for (const dx of [-1, 1]) {
      if (top(g[y][x + dx] ?? []) === "a") {
        putOn(g, y, x + dx, c === "a" ? "a" : c, TROUSERS);
        if (g[y][x + 2 * dx]?.length === 0) {
          putOn(g, y, x + 2 * dx, "a", TROUSERS);
        }
      }
    }
  }
};

/** The hand hanging in front of the clothes, seen from the side. */
const showSideHand = function (g: LayeredGrid, hips: number, wide: boolean) {
  for (let y = HAND_TOP + hips; y <= HAND_TOP + HAND_ROWS + hips; y++) {
    for (let x = wide ? 10 : 11; x <= 16; x++) {
      reveal(g, y, x);
    }
  }
};

/**
 * How dark the shadow of a hood is on each row of the head, from the top of
 * the opening: black over the brow, gone under the nose.
 */
const HOOD_SHADOW: Record<number, number> = {
  9: 1,
  10: 1,
  11: 1,
  12: 0.85,
  13: 0.72,
  14: 0.6,
  15: 0.42,
  16: 0.1
};

/** A see-through color: "#102030", 0.5 -> "rgba(16, 32, 48, 0.5)". */
const veil = (hex: string, alpha: number): string =>
  `rgba(${channels(hex).join(", ")}, ${alpha})`;
const channels = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const VEIL = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/;

/** A color as seen through a pixel: the pixel itself, or a shadow on it. */
const seenThrough = function (over: string, under: string): string {
  // Nearly every color is opaque: the pattern is only for the others.
  const match = under && over.startsWith("rgba") ? VEIL.exec(over) : null;
  if (!match) {
    return over;
  }
  const alpha = Number(match[4]);
  const mixed = channels(under).map((c, i) =>
    Math.round(Number(match[i + 1]) * alpha + c * (1 - alpha))
  );
  return "#" + mixed.map((c) => c.toString(16).padStart(2, "0")).join("");
};

/**
 * The cloth of a garment: its shade, base and light colors. The letters say
 * it, but not in a piece the user drew: its three most used colors then.
 */
const clothOf = function (
  element: LibraryElement
): { t: string; m: string; l: string } | undefined {
  const { t, m, l } = element.legend;
  if (m) {
    return { t: t ?? m, m, l: l ?? m };
  }
  const counts = new Map<string, number>();
  for (const letter of element.frames[0].join("")) {
    const color = element.legend[letter];
    if (color && roleOf(color.toUpperCase(), element) !== "a") {
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
  }
  const light = (hex: string) =>
    channels(hex).reduce((sum, channel) => sum + channel, 0);
  const [dark, base, bright] = [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([color]) => color)
    .sort((a, b) => light(a) - light(b));
  return dark
    ? { t: dark, m: base ?? dark, l: bright ?? base ?? dark }
    : undefined;
};

/** Change the cloth of one layer to a color of DYES. */
const dye = function (
  g: LayeredGrid,
  element: LibraryElement | undefined,
  layer: string,
  color: string | undefined
): void {
  const ramp = DYES[color ?? NONE];
  const cloth = element && clothOf(element);
  if (!ramp || !cloth) {
    return;
  }
  const role = (hex: string) => roleOf(hex.toUpperCase(), element);
  // The base last: a piece without a shade or a light has it twice.
  const fold = element.legend.d;
  const dyed: Record<string, string> = {
    // The soft folds of a shirt, between its base and its shade.
    ...(fold ? { [role(fold)]: mixColors(ramp[1], ramp[0], 0.4) } : {}),
    [role(cloth.t)]: ramp[0],
    [role(cloth.l)]: ramp[2],
    [role(cloth.m)]: ramp[1]
  };
  for (const row of g) {
    row.forEach((cell, x) => {
      row[x] = cell.map((p) =>
        p.layer === layer && dyed[p.c] ? { ...p, c: dyed[p.c] } : p
      );
    });
  }
};

/** First row of the jaw, on the normal body: a beard gets wide there. */
const JAW_ROW = 18;

/**
 * A dark contour around a beard, where it leaves the face: over the clothes,
 * the hood, the chest and the background.
 */
const outlineBeard = function (g: LayeredGrid, from: number, dy: number): void {
  const isBeard = (cell: Cell | undefined) =>
    cell?.[cell.length - 1]?.layer === "barbe";
  const edge = new Set<Cell>();
  g.forEach((row, y) => {
    if (y < from + dy) {
      return;
    }
    row.forEach((cell, x) => {
      if (!isBeard(cell) || top(cell) === "a") {
        return;
      }
      for (const [Y, X] of [
        [y, x - 1],
        [y, x + 1],
        [y + 1, x]
      ]) {
        const next = g[Y]?.[X];
        const layer = next?.[next.length - 1]?.layer;
        // The shadow of a hood is see-through: the face is under it.
        const onFace =
          Y <= CHIN.row + dy && (layer === BODY || VEIL.test(top(next ?? [])));
        if (
          next &&
          !isBeard(next) &&
          !onFace &&
          top(next) !== OUTLINE &&
          !FACE_AFTER_EYES.includes(layer ?? "")
        ) {
          edge.add(next);
        }
      }
    });
  });
  for (const cell of edge) {
    cell.push({ c: "a", layer: "barbe" });
  }
};

/** An open mouth, from the front, is filled at least 2 pixels wide and high. */
const isOpenMouth = function (mouth: LibraryElement): boolean {
  const rows = mouth.frames[0] ?? [];
  const inside = (y: number, x: number) => {
    const color = mouth.legend[rows[y]?.[x]];
    return !!color && "paw".includes(roleOf(color.toUpperCase(), mouth));
  };
  return rows.some((row, y) =>
    [...row].some(
      (_, x) =>
        inside(y, x) &&
        inside(y, x + 1) &&
        inside(y + 1, x) &&
        inside(y + 1, x + 1)
    )
  );
};

/** The role of a mouth in a beard of this color. */
const mouthRole = (mouth: LibraryElement, hair: string): string =>
  hair === BLACK_HAIR && !isOpenMouth(mouth) ? "u" : "P";

/**
 * Make the mouth stand out from the beard around it: it takes a color that
 * contrasts with the hair (see mouthOnBeard and mouthRole), and the last spots of skin
 * around it, which blur its shape, are covered. A beard that does not
 * surround the mouth (goatee, moustache) changes nothing.
 */
const mouthInBeard = function (g: LayeredGrid, role: string): void {
  const has = (cell: Cell | undefined, layer: string) =>
    !!cell?.some((p) => p.layer === layer);
  const rows = g.flatMap((row, y) =>
    row.some((cell) => has(cell, "bouche")) ? [y] : []
  );
  if (!rows.some((y) => g[y].some((cell) => has(cell, "barbe")))) {
    return;
  }
  for (const y of rows) {
    g[y].forEach((cell, x) => {
      if (has(cell, "bouche")) {
        g[y][x] = cell.map((p) =>
          p.layer === "bouche" && "pa".includes(p.c) ? { ...p, c: role } : p
        );
      } else if (
        has(cell, BODY) &&
        !has(cell, "barbe") &&
        has(g[y - 1][x], "barbe")
      ) {
        // Under the pixels of the nose, if any.
        const body = cell.filter((p) => p.layer === BODY);
        const over = cell.filter((p) => p.layer !== BODY);
        g[y][x] = [...body, { c: "H", layer: "barbe" }, ...over];
      }
    });
  }
};

/** The hood in the colors of the clothes, when there are some. */
const matchHood = function (
  hood: LibraryElement,
  clothes: LibraryElement | undefined
): LibraryElement {
  const cloth = clothes && clothOf(clothes);
  if (!cloth || !hood.legend.t || !hood.legend.m) {
    return hood;
  }
  return { ...hood, legend: { ...hood.legend, ...cloth } };
};

/** How dark the inside of a hood is on the line that touches the face. */
const INNER_SHADOW = 0.75;

/** The eyes in a hood: black marks in the shadow, on these rows, columns. */
const HOODED_EYES = {
  rows: [13, 14],
  columns: { face: [12, 19], cote: [17], dos: [] } as Record<View, number[]>
};

/**
 * A full beard in a hood: as wide as the opening, straight on its sides,
 * with a moustache over the mouth, which keeps its shape and its color
 * (see mouthInBeard). Rows and columns on the normal body.
 */
const FULL_BEARD = {
  top: 17,
  /** A beard is a full one when it has this many pixels on this row. */
  row: 19,
  pixels: 7,
  face: { left: 10, right: 21 },
  cote: { left: 15, right: 22 },
  /** The moustache, just above the mouth, which must not touch the skin. */
  moustache: { row: 16, face: [13, 18], cote: [20, 22] } as {
    row: number;
    face: [number, number];
    cote: [number, number];
  }
};

const squareBeard = function (
  g: LayeredGrid,
  dx: number,
  dy: number,
  view: "face" | "cote"
): void {
  const isBeard = (p: Pixel) => p.layer === "barbe";
  const { top: first, row, pixels, moustache } = FULL_BEARD;
  const { left, right } = FULL_BEARD[view];
  const width = g[row + dy].filter((cell) => cell.some(isBeard)).length;
  if (width < (view === "face" ? pixels : pixels / 2)) {
    return;
  }
  for (let y = 0; y <= CHIN.row + dy; y++) {
    g[y] = g[y].map((cell, x) => {
      const own = cell.find(isBeard);
      const rest = cell.filter((p) => !isBeard(p));
      if (y < first + dy || x < left + dx || x > right + dx) {
        return rest;
      }
      const kept = y === CHIN.row + dy && own && own.c !== "a" ? own.c : "H";
      // The mouth and a witch's nose stay over the beard.
      const isOver = (p: Pixel) => p.layer === "bouche" || p.layer === "nez";
      return [
        ...rest.filter((p) => !isOver(p)),
        { c: kept, layer: "barbe" },
        ...rest.filter(isOver)
      ];
    });
  }
  const [from, to] = moustache[view];
  const lip = g[moustache.row + dy];
  for (let x = from + dx; x <= to + dx; x++) {
    if (lip[x].some((p) => p.layer === BODY)) {
      const nose = lip[x].filter((p) => p.layer === "nez");
      const under = lip[x].filter((p) => p.layer !== "nez");
      lip[x] = [...under, { c: "H", layer: "barbe" }, ...nose];
    }
  }
};

/**
 * Soften the dark inside of a hood along the face: its innermost line lets
 * the color beside it (skin or beard) show through.
 */
const softenHood = function (g: LayeredGrid, dy: number, dark: string): void {
  const soft: [number, number, Pixel][] = [];
  g.forEach((row, y) =>
    row.forEach((cell, x) => {
      if (y > CHIN.row + dy || top(cell) !== dark) {
        return;
      }
      for (const beside of [row[x - 1], row[x + 1], g[y + 1]?.[x]]) {
        const seen = beside?.filter((p) => p.layer !== HOOD) ?? [];
        const isFace = seen.length > 0 && top(beside) !== dark;
        const isCloth = beside?.some(
          (p) => p.layer === HOOD && !VEIL.test(p.c)
        );
        if (isFace && !isCloth) {
          soft.push([y, x, seen[seen.length - 1]]);
          return;
        }
      }
    })
  );
  for (const [y, x, under] of soft) {
    const light = (1 - INNER_SHADOW) * (1 - (HOOD_SHADOW[y - dy] ?? 0));
    const shadow = { c: veil(dark, 1 - light), layer: HOOD };
    g[y][x] = light > 0 ? [under, shadow] : g[y][x];
  }
};

/**
 * A hood over the head. The hair stays under it, on its own layer; what
 * would stick out is dropped. Its shadow fades on the face, down to the nose.
 * A beard comes out over the cowl, under the chin.
 */
const wearHood = function (
  g: LayeredGrid,
  hood: LibraryElement,
  dx: number,
  dy: number,
  view: View
): void {
  if (view !== "dos") {
    squareBeard(g, dx, dy, view);
  }
  paint(g, hood, HOOD, 0, dx, dy);
  // The inside is as dark as the outlines, not darker. It keeps its own
  // color here, not the outline's letter, to be told from the hood's edge.
  const dark = OUTLINE;
  const drawn = HOOD_SHADOW_COLOR.toLowerCase();
  g.forEach((row, y) => {
    g[y] = row.map((cell) =>
      cell.map((p) => (p.c === drawn ? { ...p, c: dark } : p))
    );
  });
  const chin = CHIN.row + dy;
  g.forEach((row, y) => {
    const inHood = row.map((cell) => cell.some((p) => p.layer === HOOD));
    const [first, last] = [inHood.indexOf(true), inHood.lastIndexOf(true)];
    row.forEach((cell, x) => {
      if (inHood[x]) {
        if (y > chin && cell.some((p) => p.layer === "barbe")) {
          row[x] = cell.filter((p) => p.layer !== HOOD);
        }
        return;
      }
      // From the side, only the tip of a long ear would show behind.
      row[x] = cell.filter(
        (p) =>
          p.layer !== "cheveux" &&
          p.layer !== "yeux" &&
          !(view === "cote" && p.layer === "oreilles")
      );
      const face = row[x][row[x].length - 1];
      const opening = y >= JAW_ROW + dy && x > first && x < last;
      if (view === "dos" || y > chin || (!face && !opening)) {
        return;
      }
      if (face?.layer === "oreilles" && !opening) {
        return;
      }
      if (!face || GARMENTS.includes(face.layer)) {
        // Beside the jaw, the dark inside of the hood.
        putOn(g, y, x, dark, HOOD);
        return;
      }
      const alpha = HOOD_SHADOW[y - dy] ?? 0;
      if (alpha > 0) {
        putOn(g, y, x, alpha === 1 ? dark : veil(dark, alpha), HOOD);
      }
    });
  });
  // No hair left under the cloth: a head made smaller would let it out.
  g.forEach((row, y) => {
    g[y] = row.map((cell) => cell.filter((p) => p.layer !== "cheveux"));
  });
  if (view !== "dos") {
    softenHood(g, dy, dark);
  }
  for (const y of HOODED_EYES.rows) {
    for (const x of HOODED_EYES.columns[view]) {
      if (top(g[y + dy][x + dx]) !== TRANSPARENT_CHAR) {
        putOn(g, y + dy, x + dx, dark, "yeux");
      }
    }
  }
};

/** Where the bodies seen from the side have their ear, on the normal body. */
const SIDE_BODY_EAR = { top: 11, bottom: 17, right: 15 };

/**
 * Side bodies are drawn with a round ear. Under other ears it goes away: the
 * side of the head becomes plain skin, but for the shade along its back.
 */
const removeBodyEar = function (g: LayeredGrid, dx: number, dy: number): void {
  for (let y = SIDE_BODY_EAR.top + dy; y <= SIDE_BODY_EAR.bottom + dy; y++) {
    const back = g[y].findIndex((cell) => cell.some((p) => p.layer === BODY));
    if (back < 0) {
      continue;
    }
    for (let x = back + 2; x <= SIDE_BODY_EAR.right + dx; x++) {
      g[y][x] = g[y][x].map((p) => (p.layer === BODY ? { ...p, c: "u" } : p));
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
  feminine: boolean;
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
  library: CreatorLibrary,
  view: View = "face"
): Body | undefined {
  const human = state.race === "humain";
  const key = human
    ? `humain-${state.epaules}-${state.taille}`
    : `${state.race}-${state.epaules}`;
  const front =
    pieceOf(library, BODY + "/" + (BODY_IDS[key] ?? "")) ??
    library.get(BODY)?.pieces[0]?.element;
  // A body of the user's without a side view: the normal one from the side.
  const element =
    view === "cote"
      ? (inView(library, front, view) ??
        inView(library, pieceOf(library, NORMAL_BODY), view) ??
        front)
      : inView(library, front, view);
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
    feminine: state.epaules === "etroites",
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
    ...GARMENTS,
    ...FACE_BEFORE_EYES,
    "yeux",
    ...FACE_AFTER_EYES,
    HOOD,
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
  const view = viewOfDirection(state.direction);
  const side = view === "cote";
  const body = bodyOf(state, library, view);
  if (!body) {
    return g;
  }
  const piece = (id: string) => inView(library, pieceOf(library, id), view);
  const walk = state.anim === "marche";
  const [hx, hy] = body.head;
  const [px, py] = body.hips;

  // A side body drawn walking: one frame of the body without its near arm
  // for each frame, then that arm alone, painted over the underwear.
  const drawnWalk =
    walk && side && body.element.frames.length > 2 * CREATOR_FRAMES;
  paint(g, body.element, BODY, drawnWalk ? f + 1 : 0, 0, 0);
  const soles = side ? bottomRow(g) : feet(g);
  // The last column of the left arm: feminine hips start a pixel sooner.
  const armLimit = (body.wide ? 7 : 9) - (body.feminine ? 1 : 0);
  const fit =
    body.feminine && !side ? feminineFit(body.chest, py, body.wide) : undefined;
  const large = body.wide ? "-large" : "";
  const outfitId = state[OUTFIT] ?? NONE;
  const drawnOutfit = piece(outfitId);
  const legs = OUTFIT_LEGS[outfitId];
  const isGown = !side && !!legs?.feminine;
  const outfit =
    drawnOutfit && isGown && !body.feminine
      ? masculineOutfit(drawnOutfit)
      : drawnOutfit;
  const topPiece = outfit ? undefined : piece(state[TOP] ?? NONE);
  // Trousers keep their front from every side: the legs take its colors.
  const trousers = outfit
    ? undefined
    : pieceOf(library, state[TROUSERS] ?? NONE);
  const legTop = LEG_TOP + (side ? 1 : 0) + py;
  const pants = piece(`${UNDERWEAR}/calecon${large}`);
  if (side && !pants) {
    sideBriefs(g, py);
  } else {
    paint(g, pants, UNDERWEAR, 0, px, py, fit);
  }
  // A short body lost two belly rows (30 and 31): the chest above them sits
  // lower than the hips under them.
  const cy = body.chest;
  const chest: Shift =
    cy === py ? cy : (y) => (y < 30 ? cy : y < 32 ? null : py);
  const torso = g.map((row) => row.slice());
  const sleeveless = topPiece && isSleeveless(topPiece) ? topPiece : undefined;
  // Any body can have a chest; clothes take its shape themselves.
  const covered = outfit || (side ? topPiece && !sleeveless : sleeveless);
  if (state.poitrine !== "0" && !covered) {
    const name = `${UNDERWEAR}/brassiere-${state.poitrine}`;
    // Drawn on the feminine body: nothing to fit.
    const own = fit && piece(`${name}-feminine${large}`);
    const bra = own ?? piece(name + large);
    if (side && !bra) {
      sideBra(g, Number(state.poitrine), cy, body.feminine);
    } else {
      paint(g, bra, UNDERWEAR, 0, hx, chest, own ? undefined : fit);
    }
  }

  if (side && sleeveless) {
    sideSleeveless(g, sleeveless, outfitShift(cy, py), torso);
  }

  // The hands first: they are found by looking up from the feet, before the
  // legs move or trousers hide them.
  if (walk && !side && f % 4) {
    swing(g, armLimit, f > 4);
  }
  const bareArms = g.map((row) => row.slice());
  if (trousers && !side) {
    paint(
      g,
      body.wide ? widenOutfit(trousers, view, [11, 12, 19, 20]) : trousers,
      TROUSERS,
      0,
      0,
      trousersShift(py),
      fit
    );
    showHands(g, bareArms, armLimit);
  }
  if (legs && !side) {
    // Before the walk, which then moves the boots with the feet.
    wideBoots(g, soles);
    dressLegs(g, legs, legTop, soles);
  }
  if (drawnWalk) {
    // The legs are in the drawing; the arm swings over the underwear.
    paint(g, body.element, BODY, 1 + CREATOR_FRAMES + f, 0, 0);
  } else if (walk && side) {
    sideWalk(g, f, LEG_TOP + py, soles);
  } else if (walk) {
    const steps = STEPS[view === "dos" ? "dos" : "face"];
    const shades = clothesShades(legs, trousers);
    for (const left of [true, false]) {
      const step = left ? (f + 4) % CREATOR_FRAMES : f;
      const showSole = view === "dos" && SOLE_FRAMES.includes(step);
      stepLeg(g, left, LEG_TOP + py, soles, steps[step], showSole, shades);
    }
  }
  if (legs && side) {
    dressLegs(g, legs, legTop, soles);
  }
  if (trousers && side) {
    sideTrousers(g, trousers, py, soles);
  }
  const worn = outfit ?? topPiece;
  if (worn && !(side && sleeveless)) {
    const layer = outfit ? OUTFIT : TOP;
    const bare = g.map((row) => row.slice());
    const chin = CHIN.row + hy;
    const isHead = (y: number, x: number) =>
      y <= chin && x >= CHIN.left && x <= CHIN.right && bare[y][x].length > 0;
    const shift = outfitShift(cy, py);
    // The columns that a wide feminine body has twice.
    const doubled = isGown && body.feminine ? [13, 14, 17, 18] : undefined;
    paint(
      g,
      body.wide ? widenOutfit(worn, view, doubled) : worn,
      layer,
      drawnWalk ? 1 : 0,
      0,
      shift,
      isGown ? undefined : fit
    );
    if (view === "face") {
      bustInClothes(g, worn, layer, state.poitrine, body);
    } else if (side) {
      sideBustInClothes(g, layer, state.poitrine, cy);
    }
    g.forEach((row, y) =>
      row.forEach((_, x) => {
        if (isHead(y, x)) {
          reveal(g, y, x);
        }
      })
    );
    // A cape hides the hands from the back, and the shoulders.
    const cape = outfit && !legs?.sleeves;
    if (view === "face" || (view === "dos" && !cape)) {
      showHands(g, bareArms, armLimit);
    } else if (drawnWalk) {
      const sleeve: Sleeve | undefined = !cape
        ? sleeveOf(worn, shift)
        : legs && ((_, shaded) => (shaded ? legs.clothShade : legs.cloth));
      if (sleeve) {
        dressFarArm(g, layer, sleeve, chin + 3, legTop);
      }
      const arm = 1 + CREATOR_FRAMES + f;
      const covered = cape ? 30 + py : outfit ? 27 + cy : 0;
      dressArm(g, body.element, arm, layer, sleeve, covered);
    } else if (side) {
      showSideHand(g, py, body.wide);
    }
  }

  // Under the chin, a beard follows the chest, in front of the body. A
  // longer beard loses rows in its middle, so that only the end of its tip
  // comes over the waistband: it is plainly in front of the underwear, and
  // the legs stay clear of it.
  const waist =
    py +
    (pants ? pants.frames[0].findIndex((r) => /[^.]/.test(r)) : BRIEFS_ROWS[0]);
  const onChest = (y: number): number | null =>
    y < BEARD_CHIN
      ? hy
      : y < BEARD_CHIN + hy - cy
        ? null
        : typeof chest === "number"
          ? chest
          : chest(y);
  const beardRows = piece(state.barbe ?? NONE)?.frames[0] ?? [];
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
  // `smallerHead` takes the face a row up: the eyes go back to the middle.
  const eyesY = hy + (body.feminine && state.race !== "gobelin" ? 1 : 0);
  const face = (slug: string, frameIndex = 0) =>
    paint(
      g,
      piece(state[slug] ?? NONE),
      slug,
      frameIndex,
      hx,
      slug === "barbe" ? beard : AROUND_EYES.includes(slug) ? eyesY : hy
    );
  if (side && piece(state.oreilles ?? NONE)) {
    removeBodyEar(g, hx, hy);
  }
  FACE_BEFORE_EYES.forEach((slug) => face(slug));
  // A lock of hair over the forehead hides the eyebrow under it.
  g.forEach((row, y) => {
    g[y] = row.map((cell) =>
      cell.some((p) => p.layer === "cheveux" && "Hh".includes(p.c))
        ? cell.filter((p) => p.layer !== "sourcils")
        : cell
    );
  });
  const eyes = piece(state.yeux ?? NONE);
  const closed = !walk && (f === 5 || f === 6);
  if (closed && eyes && eyes.frames.length < 2) {
    // Eyes drawn without a closed image blink like the round ones.
    paint(g, piece("yeux/ronds") ?? eyes, "yeux", 1, hx, eyesY);
  } else {
    face("yeux", closed ? 1 : 0);
  }
  FACE_AFTER_EYES.forEach((slug) => face(slug));
  const mouth = pieceOf(library, state.bouche ?? NONE);
  if (mouth) {
    mouthInBeard(g, mouthRole(mouth, state.couleur));
  }
  const hood = piece(state[HOOD] ?? NONE);
  if (hood) {
    const own = state[HOOD] === MATCHED ? matchHood(hood, worn) : hood;
    wearHood(g, own, hx, hy, view);
    dye(g, own, HOOD, state[dyeKey(matchedGarment(state) ?? HOOD)]);
  }
  if (view !== "dos") {
    outlineBeard(g, hood ? FULL_BEARD.top : JAW_ROW, hy);
  }
  dye(g, outfit, OUTFIT, state[dyeKey(OUTFIT)]);
  dye(g, topPiece, TOP, state[dyeKey(TOP)]);
  dye(g, trousers, TROUSERS, state[dyeKey(TROUSERS)]);
  for (const slug of extraCategories(library)) {
    const element = piece(state[slug] ?? NONE);
    const hips = element && CharacterLibrary.anchorOf(element) === "hips";
    paint(g, element, slug, 0, hips ? px : hx, hips ? py : hy);
  }

  if (body.feminine) {
    if (view === "face") {
      hairBehindArms(g, cy);
    }
    const goblin = state.race === "gobelin";
    smallerHead(
      g,
      hy,
      view,
      goblin ? GOBLIN_HEAD_FIT : side ? SIDE_HEAD_FIT : HEAD_FIT,
      !goblin
    );
    if (!goblin && view === "face") {
      hairBehindJaw(g, hy);
    }
    if (!goblin && !side) {
      trimHair(g, inView(library, pieceOf(library, NORMAL_BODY), view), hy);
    }
  }

  lightCharacter(g, view, {
    body: BODY,
    underwear: UNDERWEAR,
    clothes: [...GARMENTS, HOOD]
  });

  if (drawnWalk) {
    const bob = SIDE_WALK_BOB[f] ?? 0;
    if (bob > 0) {
      g.pop();
      g.unshift(emptyRow());
    } else if (bob < 0) {
      g.shift();
      g.push(emptyRow());
    }
  } else if (walk) {
    // The body goes up a pixel at the top of each step, not the feet: the
    // legs get a row longer, just under the hands.
    if (f === 2 || f === 6) {
      const thigh = LEG_TOP + py + 1;
      g.splice(thigh, 0, g[thigh].slice());
      g.shift();
    }
  } else {
    const breath = BREATHING[state.respiration] ?? [];
    if (breath.includes(f)) {
      // A belly row goes away: the top of the body comes down a pixel.
      g.splice((worn ? OUTFIT_BREATH : 30) + py, 1);
      g.unshift(emptyRow());
    }
  }
  if (state.direction === "gauche") {
    for (const row of g) {
      row.reverse();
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
      return cell.reduce(
        (under, { c }) => seenThrough(palette[c] ?? c, under),
        ""
      );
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
