import {
  CharacterLibrary,
  LIBRARY_HEIGHT,
  LIBRARY_WIDTH,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "./CharacterLibrary";

/**
 * Outfits: clothes worn over the underwear, drawn on the normal body from the
 * front, the back and the side. The character creator fits them to the other
 * bodies, lets the hands through and dresses the legs (see OUTFIT_LEGS).
 *
 * Letters: a outline, t m l cloth (shade, base, light), c b leather (shade,
 * base), g e buckle (base, shade). Hands and sleeves that move are outline
 * in the drawing: the body's hands show there.
 */
export const OUTFIT_CATEGORY = "Tenue";

const LEGEND: Record<string, string> = {
  a: "#030408",
  t: "#3B3542",
  m: "#58505F",
  l: "#716879",
  c: "#54301F",
  b: "#7A4A30",
  g: "#DDA709",
  e: "#A97E02"
};

/** Colors of the legs under an outfit: trousers and boots. */
export type OutfitLegs = {
  cloth: string;
  clothShade: string;
  leather: string;
  leatherShade: string;
};

const CAPE = "Aventurier";

/** Outfits with trousers and boots, by id. The others leave the legs bare. */
export const OUTFIT_LEGS: Record<string, OutfitLegs> = {
  [CharacterLibrary.elementId(OUTFIT_CATEGORY, CAPE)]: {
    cloth: LEGEND.m,
    clothShade: LEGEND.t,
    leather: LEGEND.b,
    leatherShade: LEGEND.c
  }
};

/** First row of the drawings below. */
const TOP = 20;

// The scarf's folds are not symmetric: whole rows.
const FRONT = [
  "........aaa..........aaa........",
  ".......aammmaaaaaaaammmaa.......",
  ".......allllmttaaammmllla.......",
  ".......aammlllttmmllmttaa.......",
  "......attaammmllttmmmaatta......",
  ".....attttaaammmmmmaaatttta.....",
  ".....atttmmmaaaaaaaammmttta.....",
  "....attmmmmaammttmmaammmmtta....",
  "....ammmaaammmmaammmmaaammma....",
  "....aaaattammmtaatmmmattaaaa....",
  ".....attttaaaaggggaaaatttta.....",
  ".....attttacbbgaaebbcatttta.....",
  "....aaaaaaaaaaggeeaaaaaaaaaa....",
  "....aaaaaatmmaaaaaammtaaaaaa....",
  "....aaaaaatmmattttammtaaaaaa....",
  "...ataaaattmmattttammttaaaata...",
  "...attaaattmmattttammttaaatta...",
  "...attaattmmmaaaaaammmttaatta...",
  "....ataatmmmmaaaaaammmmtaata....",
  ".....aaaaaaaaaaaaaaaaaaaaaa....."
];

const mirrored = (half: string[]): string[] =>
  half.map((r) => r + [...r].reverse().join(""));

const BACK = mirrored([
  "........aaa.....",
  ".......aammmaaaa",
  ".......ammmmmmmm",
  ".......aattmmmmm",
  "......attaattttt",
  ".....atttmaaaaaa",
  ".....atttttttttt",
  "....atttttmttttt",
  "....ammmmmmmmmmm",
  "....aaammmmmmmmm",
  ".....aaaaaaaammm",
  ".....atttttttaaa",
  "....attmmttmmttm",
  "....attmmttmmttm",
  "....attmmttmmttm",
  "...atttmmttmmttm",
  "...atttmmttmmttm",
  "...attmmmttmmttm",
  "....aammmttmmmtm",
  ".....aaaaaaaaaaa"
]);

const SIDE_CHEST = [
  ".........aa",
  "........aammmaaaaaa",
  "........ammmmmmtttaa",
  "........ammllmmmmmmma",
  "........aatttmmmmmtta",
  ".......attaatttttaaa",
  ".......attttaaaattta",
  "......attttttttttmma",
  "......attttttttmmmma",
  ".....attmmmmmmmmmaaa",
  ".....attaaaaaaaaaaga"
];
const SIDE_HEM = [
  "...attmmttammttttmmma",
  "....ammmttammmtttmmma",
  ".....aaaaaaaaaaaaaaa"
];
/** From the side, standing: the arm hangs along the coat. */
const SIDE = [
  ...SIDE_CHEST,
  ".....atmttaatttabbga",
  ".....atmttaatttaaaga",
  "....attmttaaaaaaatmma",
  "....attmttaaaaaaatmma",
  "....atmmttaaaaaaatmma",
  "...attmmttaaaaaattmma",
  ...SIDE_HEM
];
/** From the side, walking: no arm, the creator draws the swinging one. */
const SIDE_WALKING = [
  ...SIDE_CHEST,
  ".....atmttacbbbbbbga",
  ".....atmttaaaaaaaaga",
  "....attmttammtttttmma",
  "....attmttammtttttmma",
  "....atmmttammtttttmma",
  "...attmmttammttttmmma",
  ...SIDE_HEM
];

const outfit = function (name: string, drawings: string[][]): LibraryElement {
  const empty = TRANSPARENT_CHAR.repeat(LIBRARY_WIDTH);
  const frames = drawings.map((rows) =>
    Array.from({ length: LIBRARY_HEIGHT }, (_, y) =>
      (rows[y - TOP] ?? empty).padEnd(LIBRARY_WIDTH, TRANSPARENT_CHAR)
    )
  );
  const used = new Set(frames.flat().join(""));
  return {
    id: CharacterLibrary.elementId(OUTFIT_CATEGORY, name),
    category: OUTFIT_CATEGORY,
    name,
    width: LIBRARY_WIDTH,
    height: LIBRARY_HEIGHT,
    legend: Object.fromEntries(
      Object.entries(LEGEND).filter(([letter]) => used.has(letter))
    ),
    frames
  };
};

export const getOutfits = (): LibraryElement[] => [
  outfit(CAPE, [FRONT]),
  outfit(CAPE + " (dos)", [BACK]),
  outfit(CAPE + " (côté)", [SIDE, SIDE_WALKING])
];
