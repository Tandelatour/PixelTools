import {
  CharacterLibrary,
  LIBRARY_HEIGHT,
  LIBRARY_WIDTH,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "./CharacterLibrary";
import { mirrored } from "./CharacterLibraryClothes";
import { GOWNS } from "./CharacterLibraryGowns";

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
  /** Arms free of a cape: sleeves as drawn, hands seen from the back too. */
  sleeves?: boolean;
  /** Worn with its hood up when it is chosen. */
  hooded?: boolean;
  /** Drawn on the feminine body. */
  feminine?: boolean;
};

/** An outfit drawn from every side: from the side, standing then walking. */
export type OutfitDrawing = {
  name: string;
  /** First row of the drawings. */
  top: number;
  colors: Record<string, string>;
  front: string[];
  back: string[];
  side: [string[], string[]];
};

const CAPE = "Aventurier";
const MAGE = "Mage";
const HERMIT = "Ermite";

/** Violet cloth, glowing runes (x). */
const MAGE_LEGEND: Record<string, string> = {
  a: "#030408",
  t: "#310D4F",
  m: "#5F267A",
  l: "#9547A1",
  x: "#02D6F5"
};
/** Homespun cloth, a rope belt (x y). */
const HERMIT_LEGEND: Record<string, string> = {
  a: "#030408",
  t: "#322421",
  m: "#5C4942",
  l: "#857065",
  x: "#D8CAA4",
  y: "#AEA378"
};
const ROBE_LEGS = {
  leather: LEGEND.b,
  leatherShade: LEGEND.c,
  sleeves: true,
  hooded: true
};

/** Outfits with trousers and boots, by id. The others leave the legs bare. */
export const OUTFIT_LEGS: Record<string, OutfitLegs> = {
  [CharacterLibrary.elementId(OUTFIT_CATEGORY, CAPE)]: {
    cloth: LEGEND.m,
    clothShade: LEGEND.t,
    leather: LEGEND.b,
    leatherShade: LEGEND.c
  },
  [CharacterLibrary.elementId(OUTFIT_CATEGORY, MAGE)]: {
    cloth: MAGE_LEGEND.m,
    clothShade: MAGE_LEGEND.t,
    ...ROBE_LEGS
  },
  [CharacterLibrary.elementId(OUTFIT_CATEGORY, HERMIT)]: {
    cloth: HERMIT_LEGEND.m,
    clothShade: HERMIT_LEGEND.t,
    ...ROBE_LEGS
  },
  // Under a gown, the legs are in its shade, in boots.
  ...Object.fromEntries(
    GOWNS.map(({ name, colors }) => [
      CharacterLibrary.elementId(OUTFIT_CATEGORY, name),
      {
        cloth: colors.t,
        clothShade: colors.t,
        leather: LEGEND.b,
        leatherShade: LEGEND.c,
        sleeves: true,
        feminine: true
      }
    ])
  )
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

const MAGE_FRONT = mirrored([
  "........aaa.....",
  ".......aammmaaaa",
  "......aammmllmmm",
  "......attmmmmlll",
  ".....ammattmmmmm",
  ".....ammmaatttmm",
  ".....ammmmmaaatt",
  ".....atmmattmmaa",
  ".....atmmattmmml",
  "....attmmattmmmm",
  "....attmmattmmmm",
  "....axtxmattmmml",
  "....atxmxattmmmm",
  "....aaaaaattmmmm",
  "........attmmtmm",
  "........attmmtmm",
  ".......attmmmtmm",
  ".......attmmmtmm",
  "......attmmmmtmm",
  "......atxmmmxtmx",
  "......axtmxmxmxx",
  "......axxmxxmxmx",
  "......aattttttmm",
  "........aaaaaaaa"
]);
const MAGE_BACK = mirrored([
  "........aaa.....",
  ".......aammmaaaa",
  "......aammmllmmm",
  "......attmmmmlll",
  ".....ammattmmmmm",
  ".....ammmaatttmm",
  ".....ammmmmaaatt",
  ".....atmmattmmmm",
  ".....atmmattmmmm",
  "....attmmattmmmm",
  "....attmmattmmmx",
  "....axtxmattmmmx",
  "....atxmxattmmxm",
  "....aaaaaattmmmx",
  "........attmmtxm",
  "........attmmtmx",
  ".......attmmmtmx",
  ".......attmmmtmm",
  "......attmmmmtmm",
  "......atxmmmxtmx",
  "......axtmxmxmxx",
  "......axxmxxmxmx",
  "......aattttttmm",
  "........aaaaaaaa"
]);
const MAGE_SIDE = [
  ".........aa",
  ".........aammmmaa",
  "........ammmmllmma",
  "........atttmmmmmma",
  "........aattttmmmta",
  "........ammaaaattaa",
  "........ammmmmmaama",
  ".......attmatmmammla",
  ".......attmatmmammla",
  ".......attmatmmammla",
  ".......attattmmmamla",
  ".......attaxtxmxamla",
  ".......attatxmxmamla",
  "......attmaaaaaaammla",
  "......attmaaaaaaammla",
  "......attmaaaaaaammla",
  "......attmmaaaaatmmla",
  ".....attmmmttmmmtmmla",
  ".....attmmmttmmmtmmmla",
  "....attxmmxttmmxmtmxla",
  "....axtmxmxtxmxmxtxmxa",
  "....axxmxxmxmxxmxmxxma",
  "....aattttttttttttmmaa",
  "......aaaaaaaaaaaaaa"
];
const HERMIT_FRONT = mirrored([
  "........aaa.....",
  ".......aammmaaaa",
  "......aammmllmmm",
  "......attmmmmlll",
  ".....ammattmmmmm",
  ".....ammmaatttmm",
  ".....ammmmmaaatt",
  ".....atmmattmmmt",
  ".....atmmattmmtm",
  "....attmmattmtmm",
  "....attmmaxyxyxx",
  "....attmmattmmyx",
  "....atttmattmmxm",
  "....aaaaaattmmxm",
  "........attmmmym",
  "........attmmmxm",
  ".......attmmmmxm",
  ".......attmmmmym",
  "......attmmtmmmm",
  "......attmmtmmmm",
  "......attmmtmmtm",
  "......attmttmmtm",
  "......aattttttmm",
  "........aaaaaaaa"
]);
const HERMIT_BACK = mirrored([
  "........aaa.....",
  ".......aammmaaaa",
  "......aammmllmmm",
  "......attmmmmlll",
  ".....ammattmmmmm",
  ".....ammmaatttmm",
  ".....ammmmmaaatt",
  ".....atmmattmmmm",
  ".....atmmattmmmm",
  "....attmmattmmmm",
  "....attmmaxyxyxx",
  "....attmmattmmmm",
  "....atttmattmmmm",
  "....aaaaaattmmmm",
  "........attmmmmm",
  "........attmmmmm",
  ".......attmmmmmm",
  ".......attmmmmmm",
  "......attmmtmmmm",
  "......attmmtmmmm",
  "......attmmtmmtm",
  "......attmttmmtm",
  "......aattttttmm",
  "........aaaaaaaa"
]);
const HERMIT_SIDE = [
  ".........aa",
  ".........aammmmaa",
  "........ammmmllmma",
  "........atttmmmmmma",
  "........aattttmmmta",
  "........ammaaaattaa",
  "........ammmmmmaama",
  ".......attmatmmammla",
  ".......attmatmmammla",
  ".......attmatmmammla",
  ".......axyattmmmaxya",
  ".......attamtmmmamya",
  ".......attatmmmmamxa",
  "......attmaaaaaaamyla",
  "......attmaaaaaaamxla",
  "......attmaaaaaaamyla",
  "......attmmaaaaatmxla",
  ".....attmmmttmmmtmmla",
  ".....attmmmttmmmtmmmla",
  "....attmmmmttmmmmtmmla",
  "....amtmmmmtmmmmmtmmma",
  "....ammmmmmmmmmmmmmmma",
  "....aattttttttttttmmaa",
  "......aaaaaaaaaaaaaa"
];

/** Rows and columns of the arm on the side of a robe. */
const ROBE_ARM = { top: 27, bottom: 36, left: 10, right: 16 };

/** The side of a robe without its arm, for the walk. */
const withoutArm = (rows: string[]): string[] =>
  rows.map((row, i) => {
    const y = TOP + i;
    if (y < ROBE_ARM.top || y > ROBE_ARM.bottom) {
      return row;
    }
    const belt = "xy".includes(row[8]) ? "xyxyxyx" : "mttmmmm";
    return row.slice(0, ROBE_ARM.left) + belt + row.slice(ROBE_ARM.right + 1);
  });

const outfit = function (
  name: string,
  drawings: string[][],
  colors: Record<string, string> = LEGEND,
  top = TOP
): LibraryElement {
  const empty = TRANSPARENT_CHAR.repeat(LIBRARY_WIDTH);
  const frames = drawings.map((rows) =>
    Array.from({ length: LIBRARY_HEIGHT }, (_, y) =>
      (rows[y - top] ?? empty).padEnd(LIBRARY_WIDTH, TRANSPARENT_CHAR)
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
      Object.entries(colors).filter(([letter]) => used.has(letter))
    ),
    frames
  };
};

export const getOutfits = (): LibraryElement[] => [
  outfit(CAPE, [FRONT]),
  outfit(CAPE + " (dos)", [BACK]),
  outfit(CAPE + " (côté)", [SIDE, SIDE_WALKING]),
  outfit(MAGE, [MAGE_FRONT], MAGE_LEGEND),
  outfit(MAGE + " (dos)", [MAGE_BACK], MAGE_LEGEND),
  outfit(MAGE + " (côté)", [MAGE_SIDE, withoutArm(MAGE_SIDE)], MAGE_LEGEND),
  outfit(HERMIT, [HERMIT_FRONT], HERMIT_LEGEND),
  outfit(HERMIT + " (dos)", [HERMIT_BACK], HERMIT_LEGEND),
  outfit(
    HERMIT + " (côté)",
    [HERMIT_SIDE, withoutArm(HERMIT_SIDE)],
    HERMIT_LEGEND
  ),
  ...GOWNS.flatMap(({ name, top, colors, front, back, side }) => [
    outfit(name, [front], colors, top),
    outfit(name + " (dos)", [back], colors, top),
    outfit(name + " (côté)", side, colors, top)
  ])
];
