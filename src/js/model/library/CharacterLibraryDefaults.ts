import { DRAWN_HAIR_VIEWS } from "./CharacterLibraryHairViews";
import {
  CharacterLibrary,
  LIBRARY_HEIGHT,
  LIBRARY_WIDTH,
  type LibraryAnchor,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "./CharacterLibrary";
import { getClothes } from "./CharacterLibraryClothes";
import { DRAWN_PIECES, type DrawnPiece } from "./CharacterLibraryDrawn";
import { getOutfits } from "./CharacterLibraryOutfits";
import { SIDE_WALK, SIDE_WALK_ARMS } from "./CharacterSideWalk";

/**
 * The library provided with PixelTools: the pieces of the CosyRPG character
 * creator, cut into elements. The body outline was drawn by hand in
 * PixelTools; the other pieces are drawn here as rows of letters. Only the
 * left half of symmetric pieces is written, the right half is its mirror.
 * Pieces drawn by hand in PixelTools come from CharacterLibraryDrawn.
 *
 * Letters, in the "role" colors (see CHARACTER_ROLE_COLORS):
 * a outline, u j k skin (base, shade, dark), r cheeks, p mouth, w white,
 * s z cloth (base, shade), H h o L hair (base, shade, dark, light). Hair and beards
 * get the outline on their outer edge (see outlined).
 */

/**
 * Colors the library is drawn with, so a character editor can recolor it.
 * All taken from the CosyRPG V4 palette: outline ink, "Peau et crème" skin,
 * "Bois" hair, "Violet lavande" cloth.
 */
export const CHARACTER_ROLE_COLORS: Record<string, string> = {
  a: "#030408",
  u: "#FEBD8E",
  j: "#E18F65",
  k: "#B36439",
  r: "#FEB7A3",
  p: "#833C24",
  w: "#FFFFFF",
  s: "#9C79EF",
  z: "#744DC2",
  H: "#AF6B26",
  h: "#82420F",
  o: "#4B1A01",
  L: "#DC9757"
};

/**
 * The role colors of the first library (before CosyRPG V2), with their
 * current replacement. A body saved with them is dropped (see
 * CharacterLibraryService).
 */
export const FIRST_ROLE_COLORS: Record<string, string> = {
  "#2E1816": "#030408",
  "#F8C098": "#FEBD8E",
  "#DC9E7A": "#E18F65",
  "#B27458": "#B36439",
  "#F2987F": "#FEB7A3",
  "#96504A": "#833C24",
  "#FFFAF0": "#FFFFFF",
  "#6E80A0": "#9C79EF",
  "#505E7C": "#744DC2",
  "#6B4636": "#AF6B26",
  "#4F3226": "#82420F",
  "#2A1912": "#4B1A01"
};

/**
 * Every role color used before, with its current replacement: the first
 * library's, the CosyRPG V2 ones and the CosyRPG V3 ones. Elements saved in
 * the browser with them are recolored.
 */
export const OLD_ROLE_COLORS: Record<string, string> = {
  ...FIRST_ROLE_COLORS,
  "#FFCCB7": "#FEBD8E",
  "#D6A17E": "#E18F65",
  "#AF7659": "#B36439",
  "#FFA28A": "#FEB7A3",
  "#856357": "#833C24",
  "#8184B9": "#9C79EF",
  "#555A8C": "#744DC2",
  "#744E29": "#AF6B26",
  "#573529": "#82420F",
  "#332218": "#4B1A01",
  "#EEC3A8": "#FEBD8E",
  "#CE997D": "#E18F65",
  "#A47157": "#B36439",
  "#FFB6A6": "#FEB7A3",
  "#784E3C": "#833C24",
  "#9487CB": "#9C79EF",
  "#6E61A1": "#744DC2",
  "#9E7854": "#AF6B26",
  "#745339": "#82420F",
  "#442D1E": "#4B1A01"
};

type Grid = string[][];
/**
 * Rows of letters from row y. A row of 16 letters is the left half, mirrored
 * to the right; a row of 32 letters is the whole width (asymmetric pieces).
 */
export type Mask = { y: number; r: string[] };

// The body outline drawn in PixelTools, 32×48, "a" is the outline. The legs
// stand a little apart, each with its own outline, and the feet are seen from
// the front: one pixel wider than the leg on each side.
const BASE = [
  "................................",
  "................................",
  "................................",
  "............aaaaaaaa............",
  "...........aa......aa...........",
  "..........aa........aa..........",
  ".........aa..........aa.........",
  "........aa............aa........",
  "........a..............a........",
  "........a..............a........",
  "........a..............a........",
  "........a..............a........",
  ".......aa..............aa.......",
  ".......a................a.......",
  ".......a................a.......",
  ".......aa..............aa.......",
  "........aa............aa........",
  ".........aa..........aa.........",
  "..........a..........a..........",
  "..........aa........aa..........",
  "...........aaa....aaa...........",
  ".........aaa.aaaaaa.aaa.........",
  "........aa............aa........",
  ".......aa..............aa.......",
  "......aa................aa......",
  "......a...a..........a...a......",
  "......a...a..........a...a......",
  "......a..aa..........aa..a......",
  "......a..aa..........aa..a......",
  "......a..aa..........aa..a......",
  "......a..aa..........aa..a......",
  "......a..aa..........aa..a......",
  "......a..aa..........aa..a......",
  ".....a...aa..........aa...a.....",
  ".....a...aa..........aa...a.....",
  "......aaaaa...aaaa...aaaaa......",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  "..........a...a..a...a..........",
  ".........a....a..a....a.........",
  ".........a....a..a....a.........",
  ".........aaaaaa..aaaaaa.........",
  "................................"
];
// The body seen from the side, facing right (the left side is its mirror),
// drawn by Tan, with its colors: the ear in the middle of the head, the
// nose on the right, the arm hanging at the back of the torso with the
// chest in front of it, and the near leg hiding the far one.
const SIDE_BASE = [
  "................................",
  "................................",
  "................................",
  "............aaaaaaa.............",
  "..........aajuuuuujaa...........",
  ".........ajuuuuuuuuuja..........",
  "........ajuuuuuuuuuuuja.........",
  "........ajuuuuuuuuuuuja.........",
  ".......ajuuuuuuuuuuuuja.........",
  ".......ajuuuuuuuuuuuuja.........",
  ".......ajuuuuuuuuuuuuja.........",
  ".......ajuuujjuuuuuuuja.........",
  ".......ajuujaajuuuuuuja.........",
  ".......ajujauuuuuuuuuuja........",
  ".......ajujajkuuuuuuuuja........",
  ".......ajujaukuuuuuuuja.........",
  "........ajjajjuuuuuuuja.........",
  ".........ajjaajuuuuuuja.........",
  "..........ajuuuuuuuuuja.........",
  "...........ajjjjjjjjja..........",
  "...........ajujaaaaaa...........",
  "...........ajuuja...............",
  "..........ajjjjuja..............",
  "..........ajaaajuua.............",
  ".........ajajujajua.............",
  ".........ajajujajua.............",
  ".........ajajujajua.............",
  ".........ajajujajua.............",
  ".........ajajujajua.............",
  "..........aajujajua.............",
  "..........aajujajua.............",
  "..........aaaajajua.............",
  ".........ajajuaaaaa.............",
  ".........ajajuujaja.............",
  ".........ajajuujaja.............",
  ".........ajajjjjaja.............",
  "..........aaaaaaaaa.............",
  "............auuuua..............",
  "............auuuua..............",
  "............auuuua..............",
  "............auuuua..............",
  "............auuuua..............",
  "............auuuua..............",
  "............auuuuaa.............",
  "............auuuuuaaa...........",
  "............ajjjjjjja...........",
  "............aaaaaaaaa...........",
  "................................"
];
// The feminine body, rows 3 to 46 (left half, mirrored), drawn by Tan: a
// smaller head with a pointed chin, round narrow shoulders, slim arms off the
// torso, a waist and hips.
const FEMALE_BODY: Mask = {
  y: 3,
  r: [
    "................",
    "............aaaa",
    "...........aa...",
    "..........a.....",
    ".........a......",
    ".........a......",
    ".........a......",
    ".........a......",
    "........aa......",
    "........a.......",
    "........a.......",
    "........a.......",
    ".........a......",
    ".........a......",
    "..........a.....",
    "...........a....",
    "............a...",
    "...........aaa..",
    "..........aa..aa",
    ".........a......",
    "........a.......",
    "........a..a....",
    ".......a..aa....",
    ".......a..aa....",
    ".......a..aa....",
    ".......a..aa....",
    ".......a..aa....",
    ".......a..aa....",
    ".......a..a.....",
    "......a..a......",
    ".....a...a......",
    "......a..a......",
    ".......aaa....aa",
    ".........a....a.",
    "..........a...a.",
    "..........a...a.",
    "..........a...a.",
    "..........a...a.",
    "..........a...a.",
    "..........a...a.",
    "..........a...a.",
    ".........a....a.",
    ".........a....a.",
    ".........aaaaaa."
  ]
};
// The feminine head from the side, down to the neck, drawn by Tan: the rest of
// the side body is the shared one.
const FEMALE_SIDE_HEAD: Mask = {
  y: 3,
  r: [
    "...........aaaaaaaaa............",
    "..........ajuuuuuuujaa..........",
    ".........ajuuuuuuuuujja.........",
    "........ajuuuuuuuuuuuja.........",
    "........ajuuuuuuuuuuuja.........",
    "........ajuuuuuuuuuuuja.........",
    "........ajuuuuuuuuuuuja.........",
    "........ajuuuuuuuuuuuja.........",
    "........ajuujjuuuuuuuja.........",
    "........ajujaajuuuuuuuja........",
    "........ajjauuuuuuuuuuja........",
    "........ajjajkuuuuuuuja.........",
    "........ajjaukuuuuuuuja.........",
    ".........ajajjuuuuuuuja.........",
    ".........ajjaajuuuuuuja.........",
    "..........ajjjjuuuuuua..........",
    "...........ajujjjjjja...........",
    "...........ajujaaaaa............"
  ]
};
// Both bodies from the back, rows 3 to 46 (left half, mirrored), drawn by Tan:
// no line between the head and the neck, shoulder blades and a spine.
const BACK_BODY: Record<"male" | "female", Mask> = {
  male: {
    y: 3,
    r: [
      "............aaaa",
      "...........aajuu",
      "..........aajuuu",
      ".........aajuuuu",
      "........aajuuuuu",
      "........ajuuuuuu",
      "........ajuuuuuu",
      "........ajuuuuuu",
      "........ajuuuuuu",
      ".......aajuuuuuu",
      ".......ajjuuuuuu",
      ".......ajjuuuuuu",
      ".......aajjuuuuu",
      "........aajuuuuu",
      ".........aajuuuu",
      "..........ajjjuu",
      "..........aajjjj",
      "...........aajjj",
      ".........aaajjuu",
      "........aajjjuuu",
      ".......aajuuuuuu",
      "......aajujuuuuu",
      "......ajujajjuuu",
      "......ajujajjuuj",
      "......ajjaajuuuj",
      "......ajjaajuuuj",
      "......ajjaajuuuj",
      "......ajjaajuuuu",
      "......ajjaajuuuu",
      "......ajjaajuuuu",
      ".....ajujaajuuuk",
      ".....ajjjaajuuuk",
      "......aaaaajukaa",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      ".........ajuuja.",
      ".........ajuuja.",
      ".........aaaaaa."
    ]
  },
  female: {
    y: 3,
    r: [
      "................",
      "............aaaa",
      "...........aajuu",
      "..........ajuuuu",
      ".........ajuuuuu",
      ".........ajuuuuu",
      ".........ajuuuuu",
      ".........ajuuuuu",
      "........aajuuuuu",
      "........ajuuuuuu",
      "........ajuuuuuu",
      "........ajuuuuuu",
      ".........ajuuuuu",
      ".........ajuuuuu",
      "..........ajuuuu",
      "...........ajuuu",
      "............ajju",
      "...........aaajj",
      "..........aajjjj",
      ".........ajuuuuu",
      "........ajujuuuu",
      "........ajuajuuu",
      ".......ajuaajjuu",
      ".......ajuaajjuu",
      ".......ajuaajuuj",
      ".......ajuaajuuj",
      ".......ajuaajuuj",
      ".......ajuaajuuj",
      ".......ajuajuuuu",
      "......ajjajuuuuk",
      ".....ajujajuuuuk",
      "......ajjajuuukk",
      ".......aaajuukaa",
      ".........ajuuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      "..........ajuja.",
      ".........ajuuja.",
      ".........ajuuja.",
      ".........aaaaaa."
    ]
  }
};
// Row 21 of a widened body, which closes the shoulders around the neck.
const WIDE_ROW_21 = {
  male: ".......aaaaa.aaaaaa.aaaaa.......",
  female: "........aaaa.aaaaaa.aaaa........"
};
const WIDE_BACK_ROW_21 = {
  male: ".......aaaaajjuuuujjaaaaa.......",
  female: "........aaaajjjjjjjjaaaa........"
};
// Rows removed to make a short body: two belly rows, two leg rows. The head
// and chest then sit 4 rows lower, the hips 2 rows lower.
const SHORT_REMOVED_ROWS = [42, 41, 31, 30];
const SHORT_ANCHORS: Record<LibraryAnchor, [number, number]> = {
  head: [0, 4],
  hips: [0, 2]
};

// The goblin's head, drawn in PixelTools: 2 rows lower than on the other
// short bodies, sitting on the shoulders without a neck. Rows 9 to 27 of the
// short body; rows 7 and 8 become empty.
const GOBLIN_HEAD_Y = 9;
const GOBLIN_HEAD = [
  "............aaaaaaaa............",
  "...........aajuuuujaa...........",
  "..........aajuuuuuujaa..........",
  ".........aajuuuuuuuujaa.........",
  "........aajuuuuuuuuuujaa........",
  "........ajuuuuuuuuuuuuja........",
  "........ajuuuuuuuuuuuuja........",
  "........ajuuuuuuuuuuuuja........",
  "........ajuuuuuuuuuuuuja........",
  ".......aajuuuuuuuuuuuujaa.......",
  ".......ajuuuuuuuuuuuuuuja.......",
  ".......ajuuuuuuuuuuuuuuja.......",
  ".......aajuuuuuuuuuuuujaa.......",
  "........aajuuuuuuuuuujaa........",
  ".........aajuuuuuuuujaa.........",
  "..........ajuuuuuuuuja..........",
  ".........aaajjuuuujjaaa.........",
  "........aajaaakkkkaaajaa........",
  ".......aajuujaaaaaajuujaa......."
];
const GOBLIN_ANCHORS: Record<LibraryAnchor, [number, number]> = {
  head: [0, 6],
  hips: [0, 2]
};
/** How much lower the goblin's head sits than on the other short bodies. */
export const GOBLIN_HEAD_DROP: number =
  GOBLIN_ANCHORS.head[1] - SHORT_ANCHORS.head[1];
// The goblin head's last rows on the narrow shoulders: the jaw closes on
// the shoulders one pixel in from the broad ones.
const GOBLIN_NARROW_SHOULDERS = [
  ".........ajaaakkkkaaaja.........",
  "........ajuujaaaaaajuuja........"
];

// The same from the back, without a line under the head: its last two rows on
// the broad and on the narrow shoulders.
const GOBLIN_BACK_SHOULDERS = {
  male: [
    "........aajaajjjjjjaajaa........",
    ".......aajuujjuuuujjuujaa......."
  ],
  female: [
    ".........ajaajjjjjjaaja.........",
    "........ajuujjjjjjjjuuja........"
  ]
};

const HAIR: Record<string, Mask> = {
  Rasés: {
    y: 3,
    r: [
      "............oooo",
      "...........oHHHH",
      "..........oHHHHH",
      ".........oHHHHHH",
      "........oHHHHHHH"
    ]
  },
  Courts: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHH",
      "........oHHHHHHH",
      ".......oHHHHHHHH",
      ".......oHHHHHHHH",
      ".......oHHhHHHhH",
      ".......oHhoooooo",
      ".......oHo......",
      ".......oho......"
    ]
  },
  Longs: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHH",
      "........oHHHHHHH",
      ".......oHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHhoooo",
      "......oHHHo.....",
      ".....oHHHo......",
      ".....oHHo.......",
      "....oHHHo.......",
      "....oHHo........",
      "....oHHo........",
      "....oHHo........",
      "....ohHo........",
      ".....oho........",
      "......o........."
    ]
  },
  Bouclés: {
    y: 0,
    r: [
      "..........oooooo",
      "........ooHHHHHH",
      "......ooHHHHHHHH",
      ".....oHHHHHHHHHH",
      "....oHHHHHHHHHHH",
      "....oHHHHHHHHHHH",
      "...oHHHhHHHHHhHH",
      "...oHHHHHHHHHHHH",
      "...oHHHHhooooooo",
      "...oHHHHo.......",
      "....oHHHo.......",
      "....ohHo........",
      ".....oo........."
    ]
  },
  Carré: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHH",
      "........oHHHHHHH",
      ".......oHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHhHHHhHH",
      "......oHHooooooo",
      ".....oHHHo......",
      ".....oHHHo......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHhHo.......",
      "....ohhho.......",
      ".....ooo........"
    ]
  },
  Macarons: {
    y: 0,
    r: [
      "....oooo........",
      "...oHHHHo.......",
      "..oHHHHhHo.ooooo",
      "..oHHHHHhoohHHHH",
      "..oHHHHhhoHHHHHH",
      "...ohhhhoHHHHHHH",
      "....ooooHHHHHHHH",
      ".......oHHhHHHhH",
      ".......oHhoooooo",
      ".......oHo......",
      ".......oho......"
    ]
  },
  Chignon: {
    y: 0,
    r: [
      ".............ooo",
      "............oHHH",
      "...........oHHHH",
      ".........oooHHHH",
      "........oHHHohhh",
      ".......oHHHHHooo",
      "......oHHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHHhooo",
      "......oHHHoo....",
      "......oHHo......",
      "......oHo.......",
      "......oho.......",
      ".......o........"
    ]
  },
  Couettes: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHh",
      "........oHHHHHHh",
      ".......oHHHHHHHh",
      ".......oHHHHHHHH",
      ".......oHHhHHHhH",
      ".......oHhoooooo",
      "...ooo.oHo......",
      "..oHHHsoho......",
      ".oHHHhzo........",
      ".oHHhho.........",
      ".oHHho..........",
      "..oHHo..........",
      "..oHho..........",
      "...oHo..........",
      "...oho..........",
      "....o..........."
    ]
  },
  Tresses: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHh",
      "........oHHHHHHh",
      ".......oHHHHHHHh",
      "......oHHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHhoooo",
      "......oHHHo.....",
      "......oHHo......",
      "......oHHo......",
      ".....oHHHo......",
      ".....oHHHo......",
      ".....oHHho......",
      ".....oHHho......",
      ".....ohHHo......",
      "......oHo.......",
      ".....oHHho......",
      ".....ohHHo......",
      "......oHo.......",
      ".....oHHho......",
      ".....ohHHo......",
      "......oso.......",
      "......oHo.......",
      ".....oHHHo......",
      "......ooo......."
    ]
  },
  "Longs à frange": {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHH",
      "........oHHHHHHH",
      ".......oHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHhHHHhHH",
      "......oHHooooooo",
      ".....oHHHo......",
      ".....oHHHo......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHHHo.......",
      "....oHhHo.......",
      "....oHhHo.......",
      "....oHhho.......",
      "....ohoho.......",
      ".....o.o........"
    ]
  },
  Ébouriffés: {
    y: 0,
    r: [
      ".........o....o.",
      "........oHo..oHo",
      "......o.oHHooHHH",
      ".....oHoHHHHHHHH",
      "......oHHHHHHHHH",
      ".....oHHHHhHHHHH",
      "......oHHHHHHhHH",
      ".......oHHhHHHhH",
      ".......oHhHohHoh",
      ".......oHo..o...",
      ".......oho......"
    ]
  },
  "Raie sur le côté": {
    y: 2,
    r: [
      "...........oooooooooo...........",
      ".........ooHhHHHHHHHHoo.........",
      "........oHHhHHHHHHHHHHHo........",
      ".......oHHHohHHHHHHHHHHHo.......",
      ".......oHHHohHHHHHHHHHHHo.......",
      ".......oHHHoohhHHHHHHHHHo.......",
      ".......oHho..oohhHHHHHHHo.......",
      ".......oHo.....oohhHHHHHo.......",
      ".......oho.......oohHHHHo.......",
      "......................oho......."
    ]
  },
  Bol: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHH",
      "........oHHHHHHH",
      ".......oHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHhHHHhHH",
      "......ohHhHhHhHh",
      "......oooooooooo",
      "......oHo.......",
      "......oho......."
    ]
  },
  "En pics": {
    y: 0,
    r: [
      "...........o...o",
      "........o.oHo.oH",
      ".......oHooHHooH",
      ".......oHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHhHHHhHH",
      ".......oHHHHHHHH",
      ".......oHHhHHHhH",
      ".......oHhoooooo",
      ".......oHo......",
      ".......oho......"
    ]
  },
  Raides: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHh",
      "........oHHHHHHh",
      ".......oHHHHHHHh",
      "......oHHHHHHHHh",
      "......oHHHHHHo..",
      "......oHHHHo....",
      "......oHHHo.....",
      "......oHHo......",
      "......oHHo......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHHo.......",
      ".....oHho.......",
      ".....oHho.......",
      ".....ohHo.......",
      ".....ohho.......",
      "......oo........"
    ]
  },
  Ondulés: {
    y: 2,
    r: [
      "...........ooooo",
      ".........ooHHHHH",
      "........oHHHHHHH",
      ".......oHHHHHHHH",
      "......oHHHHHHHHH",
      "......oHHhHHHhHH",
      "......oHHhoooooo",
      ".....oHHho......",
      "....oHHHo.......",
      "....oHHho.......",
      "...oHHHo........",
      "..oHHHho........",
      "..ohHHHo........",
      "...oHHHo........",
      "...ohHHHo.......",
      "....oHHHo.......",
      "...oHHHho.......",
      "..oHHHHo........",
      "..ohHHHHo.......",
      "...oHhHHo.......",
      "....ohHho.......",
      "....ohho........",
      ".....oo........."
    ]
  },
  "Tresse sur le côté": {
    y: 2,
    r: [
      "...........oooooooooo...........",
      ".........ooHHHHHHHHHHoo.........",
      "........oHHHHHHHHHHHHHHo........",
      ".......oHHHHHHHHHHHHHHHHo.......",
      "......oHHHHHHHHHHHHHHHHHo.......",
      "......oHHhHHHhHHhHHHhHHHo.......",
      "......oHHhoooooooooohHHHo.......",
      ".....oHHHo...........oHHo.......",
      ".....oHHHo............oHo.......",
      "....oHHHo.............oho.......",
      "...oHHho........................",
      "...ohHHo........................",
      "....oHo.........................",
      "...oHHho........................",
      "...ohHHo........................",
      "....oHo.........................",
      "...oHHho........................",
      "...ohHHo........................",
      "....oso.........................",
      "....oHo.........................",
      "...oHHHo........................",
      "....ooo........................."
    ]
  },
  "Chignon et mèches": {
    y: 0,
    r: [
      ".............ooo",
      "............oHHH",
      "...........oHHHH",
      ".........oooHHHH",
      "........oHHHohhh",
      ".......oHHHHHooo",
      ".......oHHHhHHHh",
      ".......oHHHHhHHH",
      ".......oHhoooooo",
      "......oHo.......",
      "......oHo.......",
      ".....oHo........",
      ".....oHo........",
      "....oHo.........",
      ".....oHo........",
      ".....oHo........",
      "......oho.......",
      ".......o........"
    ]
  },
  "En bataille": {
    y: 0,
    r: [
      "..........o.o..o",
      "........ooHoHooH",
      "......ooHHHHHHHH",
      ".....oHHHHHHHHHH",
      "....oHHHHhHHHHHH",
      "...oHHHHHHHhHHHH",
      "....oHHhHHHHHhHH",
      "...oHHHHHhHHHHHh",
      "....oHHhoHhohHoh",
      "....oHHo.oh..o..",
      "...oHHHo........",
      "....oHho........",
      "...oHHo.........",
      "....oho.........",
      ".....o.........."
    ]
  },
  "Queue haute": {
    y: 1,
    r: [
      "............oooooooo............",
      "..........ooHHHHHHHHoo..........",
      "...ooo...oHHHHhHHHHHHHo.........",
      "..oHHHooooHHHhHHHHHHHHHo........",
      ".oHHHHHhszHHhHHHHHHHHHHHo.......",
      ".oHHhHHHszHhHHHHHHHHhHHHo.......",
      "oHHHhHHhoohHHHHHHHhhHHHHHo......",
      "oHHhHHHooHHHHHhhhoooohHHHo......",
      "oHHhHHo.oHHHhooo.....oohHo......",
      "oHHhHHo.oHHo...........oHo......",
      "oHHhHHo.oHo............oHo......",
      "oHhHHHo.oho............oho......",
      "oHhHHHo.oo..............o.......",
      "oHhHHo..........................",
      ".oHhHHo.........................",
      ".oHhHHo.........................",
      ".oHHhHo.........................",
      "..oHhHo.........................",
      "..oHhHo.........................",
      "..ohHHo.........................",
      "...oHo..........................",
      "...oho..........................",
      "....o..........................."
    ]
  },
  "Grande mèche": {
    y: 2,
    r: [
      "............aaaaaaaa............",
      "..........aaHHHHHHHHaa..........",
      ".........aHHHHHHHHHHHHa.........",
      "........aHHHHHHHHHHHHHHa........",
      ".......aHHLLLHHHHHHooHHHa.......",
      ".......aHLLLLHLHHHo..ohHa.......",
      "......aHHHHHHHHHHo....oHHa......",
      "......aHHHHHHHHHo.....oHHa......",
      "......aHHHHHHHHo......oHHa......",
      ".....ahHHHHHHHo.......oHHa......",
      "....aHHHHHHHoo........oHHa......",
      ".....ahHHhoo..........oHHa......",
      "......aaoo............oHHa......",
      "......ahHo............ohHa......",
      ".....ahHHo............oHHa......",
      "....ahHHHo............oHHa......",
      "....aaahHo............oHHHa.....",
      "......ahHhoo........oohHHHa.....",
      "......ahHHhoo......oohhHHHa.....",
      ".....ahHHHhaa......aahhHHHHa....",
      "....ahHHhHa..........ahHHaaa....",
      "....aaahHa............ahHHa.....",
      "......ahHa............ahHHa.....",
      "......ahHHa..........ahhHa......",
      "......ahhHa..........ahHHa......",
      ".......ahHa..........ahha.......",
      "........aa............aa........"
    ]
  },
  "Longue crinière": {
    y: 2,
    r: [
      "............aaaaaaaa............",
      "..........aaHHHHHHHHaa..........",
      ".........aHHHHHHHHHHHHa.........",
      "........aHHHHHHHHHHHHHHa........",
      ".......aHHhLLHHHHHHooHHHa.......",
      ".......aHHHLLLHHHHo..ohHHa......",
      "......aHHhHHHHHHHo....oHHa......",
      "......aHhHHHHHHHo.....oHHa......",
      ".....ahHhHHHHHHo......oHHHa.....",
      ".....aHhHHHHHoo.......ohHHa.....",
      "....ahHhHHhoo.........ohHHa.....",
      "....aHHhoo............ohHHa.....",
      "....aHHho.............ohHHa.....",
      "....ahHHo.............ohHHHa....",
      ".....ahHo.............oohHHa....",
      ".....ahHHo............oohHHHa...",
      ".....aHHHoo..........oohHHHHa...",
      "....ahHHhhoo........oohhHhHHa...",
      "....aHHHhhhoo......oohhhHhHa....",
      "...ahHHahhhaa......aahhaHHa.....",
      "...aHHHahhha........ahhahHHa....",
      "...aHHhahha..........ahhahHHa...",
      "...ahHHHaa............aahHHHa...",
      "....ahHhha............ahHhHHa...",
      ".....aHHha............ahhHHha...",
      ".....ahHha............ahHHha....",
      "....ahHHa..............ahHha....",
      "....ahHha..............ahha.....",
      ".....ahha...............aa......",
      "......aa........................"
    ]
  }
};

/** Hair seen from the side (facing right) and the back, outline included. */
const HAIR_VIEWS: Record<string, Mask> = {
  ...DRAWN_HAIR_VIEWS,
  "Queue haute (côté)": {
    y: 1,
    r: [
      "...........aaaaaaaa.............",
      "..aaa....aaHHHHHhhHaa...........",
      ".aHHHaaaaHHHHHhhHHHHHa..........",
      "aHHHHHhszHHHhhHHHHHHHHa.........",
      "aHHhHHHszHHhHHHHHHHHHHa.........",
      "aHhHHhaahHhHHHHHHHHHooa.........",
      "aHhHHhaaHHhHHHHHHHoo............",
      "aHhHHhaaHHHhhHHHoo..............",
      "aHHhHhaaHHHHHHoo................",
      "aHHhHhaaHHHHoo..................",
      "aHHhHhaaHHoo....................",
      ".ahHhHaaHo......................",
      ".aHhHHaaHo......................",
      ".aHhHHaaho......................",
      ".aHHhHaaho......................",
      "..aHhHa.ao......................",
      "..aHhHa..a......................",
      "..aHhHa.........................",
      "..ahHha.........................",
      "..ahHha.........................",
      "...aHa..........................",
      "...aha..........................",
      "....a..........................."
    ]
  },
  "Queue haute (dos)": {
    y: 1,
    r: [
      "................................",
      "............aaaaaaaa............",
      "..........aahHHHHHHhaa....aaa...",
      ".........ahHhHHHHHHhHhaaaaHHHa..",
      "........ahHHHHHHHHHHHHhshHHHHHa.",
      "........aHhHHHHHHHHHHhHsHHHhHHa.",
      "........aHHhHHHHHHHHhHHahHHhHHHa",
      ".......ahHHhhHHHHHHhhHHaaHHHhHHa",
      ".......ahhHHHhHHHHhHHHhaaaHHhHHa",
      ".......ahhHHHHhHHhHHHHhaaaHHhHHa",
      ".......ahhhHHHhHHhHHHhhaaaHHhHHa",
      ".......aahhhHHHhhHHHhhhaaaHHHhHa",
      ".........ahhHHHHHHHHhhaa.aHHHhHa",
      ".........ahhhhHHHHhhhha...aHHhHa",
      ".........ahhHhHHHHhHhha..aHHhHa.",
      ".........ahhhhhHHhhhhha..aHHhHa.",
      ".........aahhhhhhhhhhaa..aHhHHa.",
      "..........aahhhhhhhhaa...aHhHa..",
      "...........aahhhhhhaa....aHhHa..",
      "............a..HH..a.....aHHha..",
      "..........................aHa...",
      "..........................aha...",
      "...........................a...."
    ]
  },
  "Grande mèche (côté)": {
    y: 2,
    r: [
      "...........aaaaaaaa.............",
      ".........aaHHHHHHhhaa...........",
      ".......aaHHHHHHHhHHHHa..........",
      "......aHHHHHHHHhHHHHHHa.........",
      ".....aHHLLLLLHhHHHHHHHa.........",
      ".....aHHLLLLHhHHHHHHHoa.........",
      "....aHHHHHHHhHHHHHHoo...........",
      "....aHHhHHHhHHHHHoo.............",
      "....aHHhHHhHHHHoo...............",
      "...aHHhHHHhHHHo.................",
      "...aHHhHHhHHHo..................",
      "...aHhHHHhHHo...................",
      "..aHHhHHHhHHo...................",
      "..aHHhHHhHHHo...................",
      "..aHhHHHhHHHo...................",
      "...ahHHHhHHo....................",
      "...ahHHhHHHo....................",
      "...aHHhHHhHo....................",
      "...aHHhHHhHo....................",
      "..aHHhHHhHHo....................",
      "..aHHhHHhHHo....................",
      "..aHhHHhHHo.....................",
      "...ahHHhHHo.....................",
      "...aHHhHHa......................",
      "....ahHhHa......................",
      ".....aaaa......................."
    ]
  },
  "Grande mèche (dos)": {
    y: 2,
    r: [
      "............aaaaaaaa............",
      "..........aaHHHHHHHHaa..........",
      ".........aHHHHHHHHHHHHa.........",
      "........aHHHHHHHHHHHHHHa........",
      ".......aHHLLLLLHHHHHHHHHa.......",
      ".......aHHHLLLLHHHHHHHHHa.......",
      "......aHhHHhHHhHHHhHHhHHha......",
      "......aHhHHhHHhHHHhHHhHHha......",
      "......aHHhHHhHHhHHHhHHhHHa......",
      "......aHHhHHhHHhHHHhHHhHHha.....",
      "......ahHHhHHhHHhHHHhHHhHHha....",
      "......ahHHhHHhHHhHHHhHHhHHa.....",
      "......ahHHhHHhHHhHHHhHHhHa......",
      "......aHHhHHhHHhHHHhHHhHHa......",
      "......aHHhHHhHHhHHHhHHhHHha.....",
      "......aHhHHhHHhHHHhHHhHHhHHa....",
      ".....aHHhHHhHHhHHHhHHhHHhHaa....",
      ".....aHHhHHhHHhHHHhHHhHHha......",
      ".....ahHHhHHhHHhHHHhHHhHHa......",
      "....aHhHHhHHhHHhHHHhHHhHHha.....",
      "....aHHhHHhHHhHHhHHHhHHhHHha....",
      ".....aHhHHhHHhHHhHHHhHHhHHa.....",
      ".....aahHHhHHhHHhHHHhHHhHa......",
      ".......aahHHhHHhHHHhHHhaa.......",
      ".........aaahHHhHHHhaaa.........",
      "............aaaaaaaa............"
    ]
  },
  "Longue crinière (côté)": {
    y: 2,
    r: [
      "...........aaaaaaaa.............",
      ".........aaHHHHHHhhaa...........",
      ".......aaHHHHHHHhHHHHa..........",
      "......aHHHHHHHHhHHHHHHa.........",
      ".....aHHLLLLLHhHHHHHHHa.........",
      ".....aHHLLLLHhHHHHHHHoa.........",
      "....aHHHHHHHhHHHHHHoo...........",
      "....aHHhHHHhHHHHHoo.............",
      "....aHHhHHhHHHHoo...............",
      "...aHHhHHHhHHHo.................",
      "...aHHhHHhHHHo..................",
      "...aHhHHHhHHo...................",
      "..aHHhHHHhHHo...................",
      "..aHHhHHhHHHo...................",
      "..aHhHHHhHHHo...................",
      "...ahHHHhHHo....................",
      "...aHHhHHhHHo...................",
      "..aHHhHHHhHHo...................",
      "..aHHhHHhHHHo...................",
      "..aHhHHHhHHo....................",
      "...ahHHhHHHo....................",
      "...aHHhHHhHo....................",
      "..aHHhHHhHHo....................",
      "..aHHhHHhHHo....................",
      "..aHhHHhHHo.....................",
      "...ahHHhHHo.....................",
      "...aHHhHHa......................",
      "....ahHhHa......................",
      ".....aaaa......................."
    ]
  },
  "Longue crinière (dos)": {
    y: 2,
    r: [
      "............aaaaaaaa............",
      "..........aaHHHHHHHHaa..........",
      ".........aHHHHHHHHHHHHa.........",
      "........aHHHHHHHHHHHHHHa........",
      ".......aHHLLLLLHHHHHHHHHa.......",
      "......aHHHHLLLLHHHHHHHHHa.......",
      "......aHhHHhHHhHHHhHHhHHha......",
      "......aHhHHhHHhHHHhHHhHHha......",
      ".....ahHHhHHhHHhHHHhHHhHHha.....",
      ".....ahHHhHHhHHhHHHhHHhHHha.....",
      ".....aHhHHhHHhHHhHHHhHHhHHha....",
      ".....aHhHHhHHhHHhHHHhHHhHHha....",
      ".....aHhHHhHHhHHhHHHhHHhHHha....",
      "....aHhHHhHHhHHhHHHhHHhHHhHa....",
      "....aHhHHhHHhHHhHHHhHHhHHha.....",
      "...aHhHHhHHhHHhHHHhHHhHHhHa.....",
      "...aHhHHhHHhHHhHHHhHHhHHhHa.....",
      "...aHhHHhHHhHHhHHHhHHhHHhHHa....",
      "....aHhHHhHHhHHhHHHhHHhHHhHa....",
      ".....ahHHhHHhHHhHHHhHHhHHhHHa...",
      "....aHHhHHhHHhHHhHHHhHHhHHhHa...",
      "...aHHHhHHhHHhHHhHHHhHHhHHhHa...",
      "...aHHHhHHhHHhHHhHHHhHHhHHhHa...",
      "...aaHhHHhHHhHHhHHHhHHhHHhHa....",
      ".....ahHHhHHhHHhHHHhHHhHHha.....",
      ".....aaHhHHhHHhHHHhHHhHHhaa.....",
      ".......aaHHhHHhHHHhHHhHaa.......",
      ".........aaaHHhHHHhHaaa.........",
      "............aaaaaaaa............"
    ]
  }
};

// One row lower than at first, with the mouths.
const BEARD: Record<string, Mask> = {
  Moustache: { y: 16, r: [".............HHH"] },
  Bouc: {
    y: 18,
    r: ["..............HH", "..............HH", "..............oo"]
  },
  Courte: {
    y: 15,
    r: [
      "........H.......",
      "........HH...HHH",
      "........HHH.....",
      ".........oHHHHHH",
      "..........oHHHHH",
      "..........ooHHHH",
      "...........ooooo"
    ]
  },
  Longue: {
    y: 15,
    r: [
      "........H.......",
      "........HH...HHH",
      "........HHH.....",
      ".........oHHHHHH",
      "..........oHHHHH",
      "..........ooHHHH",
      "...........oHHHH",
      "............oHHH",
      "............oHHH",
      ".............oHH",
      "..............oo"
    ]
  }
};

const GLASSES: Record<string, Mask> = {
  Rondes: {
    y: 11,
    r: [
      "...........aa...",
      "........aaa..aaa",
      "..........a..a..",
      "...........aa..."
    ]
  },
  Carrées: {
    y: 11,
    r: [
      "..........aaaa..",
      "........aaa..aaa",
      "..........a..a..",
      "..........aaaa.."
    ]
  },
  // Clear frames: a light rim on top, the skin shade below.
  Transparentes: {
    y: 11,
    r: [
      "..........wwww..",
      "........jjw..wjj",
      "..........j..j..",
      "..........jjjj.."
    ]
  }
};

// The skin of the ears runs into the head: no outline where they meet.
const GOBLIN_EARS: Mask = {
  y: 9,
  r: [
    ".aa.............",
    ".ajaa...........",
    "..ajuaaa........",
    "..akjuuuu.......",
    "...akjuuu.......",
    "....aaaa........"
  ]
};

// Face pieces: [row, column] on the left half, mirrored to the right.
const BROWS: Record<string, [number, number][]> = {
  Normaux: [
    [10, 10],
    [10, 11],
    [10, 12]
  ],
  Fins: [
    [10, 11],
    [10, 12]
  ],
  Épais: [
    [9, 10],
    [9, 11],
    [9, 12],
    [10, 10],
    [10, 11],
    [10, 12]
  ],
  Froncés: [
    [10, 10],
    [10, 11],
    [11, 12]
  ],
  Tristes: [
    [9, 12],
    [10, 10],
    [10, 11]
  ]
};
// Row 17, one row lower than at first, so the goblin's nose does not touch it.
const MOUTHS: Record<string, [number, number][]> = {
  Petite: [[17, 15]],
  Sourire: [
    [17, 14],
    [18, 15]
  ],
  "Grand sourire": [
    [17, 14],
    [17, 15],
    [18, 15]
  ],
  Neutre: [
    [17, 14],
    [17, 15]
  ],
  Surprise: [
    [17, 15],
    [18, 15]
  ],
  Triste: [
    [17, 15],
    [18, 14]
  ]
};
/**
 * Noses, each dot [row, column, letter] on the left half (column 15 is the
 * middle), in skin shades, written a row higher than they are drawn (see
 * noseGrid): they stop just above the mouth, except the hanging ones, whose
 * tip comes down to the mouth, and the witch ones, which go over the mouth
 * (the nose is drawn above it).
 * Goblin noses are the ones named "Gobelin...".
 */
// A long bridge and a heavy, outlined tip hanging down to the mouth.
const HANGING_NOSE: [number, number, string][] = [
  [11, 15, "j"],
  [12, 15, "j"],
  [13, 14, "a"],
  [13, 15, "u"],
  [14, 13, "a"],
  [14, 14, "u"],
  [14, 15, "u"],
  [15, 13, "a"],
  [15, 14, "j"],
  [15, 15, "u"],
  [16, 14, "a"],
  [16, 15, "a"]
];

// A long, thin nose whose hooked tip comes down over the middle of the
// mouth; the wings and the tip are outlined.
const WITCH_NOSE: [number, number, string][] = [
  [11, 15, "j"],
  [12, 15, "j"],
  [13, 15, "j"],
  [14, 14, "j"],
  [14, 15, "u"],
  [15, 13, "a"],
  [15, 14, "j"],
  [15, 15, "u"],
  [16, 13, "a"],
  [16, 14, "k"],
  [16, 15, "j"],
  [17, 15, "j"],
  [18, 15, "a"]
];

const NOSES: Record<string, [number, number, string][]> = {
  Petit: [[14, 15, "j"]],
  Rond: [
    [13, 15, "j"],
    [14, 14, "j"],
    [14, 15, "j"]
  ],
  Pointu: [
    [12, 15, "j"],
    [13, 15, "j"],
    [14, 15, "k"]
  ],
  Retroussé: [
    [13, 15, "j"],
    [14, 14, "k"],
    [14, 15, "j"]
  ],
  Gros: [
    [13, 15, "j"],
    [14, 14, "j"],
    [14, 15, "j"],
    [15, 14, "k"],
    [15, 15, "j"]
  ],
  Pendant: HANGING_NOSE,
  Sorcière: WITCH_NOSE,
  Gobelin: [
    [13, 15, "j"],
    [14, 15, "j"],
    [15, 15, "k"]
  ],
  "Gobelin crochu": [
    [12, 15, "j"],
    [13, 15, "j"],
    [14, 15, "j"],
    [15, 14, "k"],
    [15, 15, "j"]
  ],
  "Gobelin rond": [
    [13, 15, "j"],
    [14, 14, "j"],
    [14, 15, "j"],
    [15, 15, "k"]
  ],
  "Gobelin pendant": HANGING_NOSE,
  "Gobelin sorcière": WITCH_NOSE
};

const EYES = [
  "Ronds",
  "Grands",
  "Points",
  "Avec cils",
  "Longs cils",
  "Joyeux",
  "Fatigués"
];

const mirror = (half: string): string => half + [...half].reverse().join("");

// Copy column 12 and 19 twice: the body gets 2 pixels wider on each side.
const widen = (r: string): string =>
  r.slice(2, 13) +
  r[12] +
  r[12] +
  r.slice(13, 19) +
  r[19] +
  r[19] +
  r.slice(19, 30);

const emptyGrid = (): Grid =>
  Array.from({ length: LIBRARY_HEIGHT }, () =>
    Array<string>(LIBRARY_WIDTH).fill(TRANSPARENT_CHAR)
  );

const paint = (g: Grid, mask: Mask): Grid => {
  mask.r.forEach((half, i) => {
    const row = half.length === LIBRARY_WIDTH ? half : mirror(half);
    for (let x = 0; x < LIBRARY_WIDTH; x++) {
      if (row[x] !== TRANSPARENT_CHAR) {
        g[mask.y + i][x] = row[x];
      }
    }
  });
  return g;
};

/** The categories whose pieces get the outline on their outer edge. */
const OUTLINED_CATEGORIES = ["Cheveux", "Barbe"];

/**
 * Hair and beards worn on the normal body: their pixels on the edge of the
 * character (next to an empty pixel) become outline, so they get the same
 * dark contour as the body. The dark hair line over the face stays brown.
 */
const outlined = (g: Grid): Grid => {
  const body = bodyGrid(false, false);
  const empty = (y: number, x: number) =>
    y < 0 ||
    y >= LIBRARY_HEIGHT ||
    x < 0 ||
    x >= LIBRARY_WIDTH ||
    (g[y][x] === TRANSPARENT_CHAR && body[y][x] === TRANSPARENT_CHAR);
  const edge: [number, number][] = [];
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      if (
        c !== TRANSPARENT_CHAR &&
        c !== "s" &&
        (empty(y - 1, x) ||
          empty(y + 1, x) ||
          empty(y, x - 1) ||
          empty(y, x + 1))
      ) {
        edge.push([y, x]);
      }
    })
  );
  edge.forEach(([y, x]) => {
    g[y][x] = "a";
  });
  return g;
};

const both = (g: Grid, y: number, x: number, c: string): void => {
  g[y][x] = c;
  g[y][LIBRARY_WIDTH - 1 - x] = c;
};

/** Torso columns between the arms: wider on a wide body. */
const torso = (wide: boolean): [number, number] => (wide ? [9, 22] : [11, 20]);

/** An outline filled with skin, shaded along its edges. */
const fillOutline = function (rows: string[]): Grid {
  const g = rows.map((r) => [...r]);

  // Outside = flood fill from the edges; inside becomes skin.
  const outside = g.map((r) => r.map(() => false));
  const stack: [number, number][] = [];
  for (let x = 0; x < LIBRARY_WIDTH; x++) {
    stack.push([0, x], [LIBRARY_HEIGHT - 1, x]);
  }
  for (let y = 0; y < LIBRARY_HEIGHT; y++) {
    stack.push([y, 0], [y, LIBRARY_WIDTH - 1]);
  }
  while (stack.length) {
    const [y, x] = stack.pop() as [number, number];
    if (
      y < 0 ||
      y >= LIBRARY_HEIGHT ||
      x < 0 ||
      x >= LIBRARY_WIDTH ||
      outside[y][x] ||
      g[y][x] !== TRANSPARENT_CHAR
    ) {
      continue;
    }
    outside[y][x] = true;
    stack.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
  }
  for (let y = 0; y < LIBRARY_HEIGHT; y++) {
    for (let x = 0; x < LIBRARY_WIDTH; x++) {
      if (g[y][x] === TRANSPARENT_CHAR && !outside[y][x]) {
        g[y][x] = "u";
      }
    }
  }

  // Skin touching the outline on the left, the right or below is shaded.
  const shaded: [number, number][] = [];
  for (let y = 0; y < LIBRARY_HEIGHT - 1; y++) {
    for (let x = 1; x < LIBRARY_WIDTH - 1; x++) {
      if (
        g[y][x] === "u" &&
        (g[y + 1][x] === "a" || g[y][x - 1] === "a" || g[y][x + 1] === "a")
      ) {
        shaded.push([y, x]);
      }
    }
  }
  shaded.forEach(([y, x]) => {
    g[y][x] = "j";
  });
  return g;
};

/** The outline filled with skin, shaded along its edges. */
const bodyGrid = function (female: boolean, wide: boolean): Grid {
  const rows = BASE.slice();
  if (female) {
    rows.splice(
      FEMALE_BODY.y,
      FEMALE_BODY.r.length,
      ...FEMALE_BODY.r.map(mirror)
    );
  }
  if (wide) {
    for (let y = 21; y <= 46; y++) {
      rows[y] = widen(rows[y]);
    }
    rows[21] = female ? WIDE_ROW_21.female : WIDE_ROW_21.male;
  }
  const g = fillOutline(rows);
  // Shadow under the chin.
  for (let x = 12; x <= 19; x++) {
    if (g[20][x] !== "a") {
      g[20][x] = "k";
    }
  }
  if (female) {
    // Slim arms: the light on their inner side, or they would be all shade.
    for (let y = 24; y <= 31; y++) {
      const inner = g[y].indexOf("a", g[y].indexOf("a") + 1) - 1;
      for (const x of [inner, LIBRARY_WIDTH - 1 - inner]) {
        g[y][x] = "u";
      }
    }
  }
  const chest = female ? 25 : 26;
  const middle = LIBRARY_WIDTH / 2;
  const side = g[chest].lastIndexOf("a", middle);
  g[chest][side + 2] = "k";
  g[chest][LIBRARY_WIDTH - 3 - side] = "k";
  return g;
};

/** The body seen from the back. */
const backBodyGrid = function (female: boolean, wide: boolean): Grid {
  const sex = female ? "female" : "male";
  const g = paint(emptyGrid(), BACK_BODY[sex]);
  if (!wide) {
    return g;
  }
  return g.map((row, y) =>
    y < 21 || y > 46
      ? row
      : [...(y === 21 ? WIDE_BACK_ROW_21[sex] : widen(row.join("")))]
  );
};

/**
 * A wider side body: the back goes one pixel back, the chest one pixel
 * forward, and the arm and the legs one pixel wider.
 */
const widenSide = (rows: string[]): string[] =>
  rows.map((r, y) =>
    y < 21 || y > 46
      ? r
      : y > 36
        ? r.slice(1, 13) + r[13] + r.slice(13, 16) + r[16] + r.slice(16, 31)
        : r.slice(1, 13) + r[13] + r.slice(13, 17) + r[17] + r.slice(17, 31)
  );

/** The body seen from the side, facing right. */
const sideBodyGrid = (wide: boolean, rows: string[]): Grid =>
  (wide ? widenSide(rows) : rows).map((r) => [...r]);

/**
 * The still body from the side, then its 8 walk frames without the near
 * arm, then that arm alone on each of them.
 */
const sideBodyFrames = (wide: boolean, female = false): Grid[] => {
  const { y: top, r: head } = FEMALE_SIDE_HEAD;
  // The head is the same on every frame.
  const withHead = (rows: string[]) =>
    female
      ? [...rows.slice(0, top), ...head, ...rows.slice(top + head.length)]
      : rows;
  return [
    ...[SIDE_BASE, ...SIDE_WALK].map((rows) =>
      sideBodyGrid(wide, withHead(rows))
    ),
    ...SIDE_WALK_ARMS.map((rows) => sideBodyGrid(wide, rows))
  ];
};

/** The short side body with the goblin's head, two rows lower, without a neck. */
const goblinSideGrid = function (g0: Grid): Grid {
  const g = shorten(g0);
  const head = g.slice(7, 24).map((r) => r.slice());
  head.forEach((r, i) => {
    g[9 + i] = r;
  });
  g[7] = Array<string>(LIBRARY_WIDTH).fill(TRANSPARENT_CHAR);
  g[8] = Array<string>(LIBRARY_WIDTH).fill(TRANSPARENT_CHAR);
  return g;
};

const shorten = (g: Grid): Grid => {
  const out = g.map((r) => r.slice());
  SHORT_REMOVED_ROWS.forEach((y) => out.splice(y, 1));
  for (let i = 0; i < SHORT_REMOVED_ROWS.length; i++) {
    out.unshift(Array<string>(LIBRARY_WIDTH).fill(TRANSPARENT_CHAR));
  }
  return out;
};

/** Briefs on the skin of the body, rows 32 to 37, waistband on row 32. */
const briefsGrid = (wide: boolean): Grid => {
  const body = bodyGrid(false, wide);
  const [x0, x1] = torso(wide);
  const g = emptyGrid();
  for (let y = 32; y <= 37; y++) {
    for (let x = x0; x <= x1; x++) {
      const c = body[y][x];
      if (c === "u" || c === "j" || c === "k") {
        g[y][x] = y === 32 || c !== "u" ? "z" : "s";
      }
    }
  }
  return g;
};

/** 1 = flat band, 2 = medium, 3 = large: two cups split in the middle. */
const braGrid = (size: number, wide: boolean): Grid => {
  const [x0, x1] = torso(wide);
  const g = emptyGrid();
  const cups = (y: number, c: string) => {
    for (let x = x0 + 1; x <= 14; x++) {
      g[y][x] = c;
    }
    for (let x = 17; x <= x1 - 1; x++) {
      g[y][x] = c;
    }
  };
  const band = (y: number, middle: boolean) => {
    for (let x = x0; x <= x1; x++) {
      g[y][x] = x === x0 || x === x1 ? "z" : "s";
    }
    if (middle) {
      g[y][15] = "z";
      g[y][16] = "z";
    }
  };
  if (size === 1) {
    band(25, false);
    band(26, false);
    for (let x = x0; x <= x1; x++) {
      g[27][x] = "z";
    }
  } else if (size === 2) {
    cups(24, "s");
    for (let y = 25; y <= 27; y++) {
      band(y, true);
    }
    cups(28, "z");
  } else {
    cups(23, "s");
    for (let y = 24; y <= 28; y++) {
      band(y, true);
    }
    cups(29, "z");
  }
  return g;
};

/**
 * Bras drawn on the feminine body, by size, then on the wide one: the larger
 * one comes out of the chest's outline, on each side.
 */
const FEMININE_BRAS: Record<string, Mask> = {
  "Brassière 1 féminine": {
    y: 25,
    r: ["............ssss", "............ssss", "............zzzz"]
  },
  "Brassière 2 féminine": {
    y: 24,
    r: [
      ".............ss.",
      "............sssz",
      "............sssz",
      "............zssz",
      ".............zz."
    ]
  },
  "Brassière 3 féminine": {
    y: 23,
    r: [
      ".............ss.",
      "............sssz",
      "...........ssssz",
      "...........ssssz",
      "...........zsssz",
      "............zzz."
    ]
  },
  "Brassière 1 féminine large": {
    y: 25,
    r: ["..........ssssss", "..........ssssss", "..........zzzzzz"]
  },
  "Brassière 2 féminine large": {
    y: 24,
    r: [
      "...........sss..",
      "..........ssssss",
      "..........sssssz",
      "..........zssssz",
      "...........zzz.."
    ]
  },
  "Brassière 3 féminine large": {
    y: 23,
    r: [
      "...........sss..",
      "..........sssss.",
      ".........ssssssz",
      ".........ssssssz",
      ".........zssssz.",
      "..........zzzz.."
    ]
  }
};

/** Open eyes, or closed for the blink. */
const eyesGrid = (style: string, closed: boolean): Grid => {
  const g = emptyGrid();
  const L = 11;
  if (closed && style !== "Joyeux") {
    both(g, 13, L, "a");
    both(g, 13, L + 1, "a");
    if (style === "Longs cils") {
      both(g, 13, L - 1, "a");
      both(g, 12, L - 2, "a");
    }
    return g;
  }
  switch (style) {
    case "Grands":
      for (let y = 11; y <= 13; y++) {
        both(g, y, L, "a");
        both(g, y, L + 1, "a");
      }
      g[11][L] = "w";
      g[11][19] = "w";
      break;
    case "Points":
      both(g, 12, L + 1, "a");
      both(g, 13, L + 1, "a");
      break;
    case "Longs cils":
      // Large eyes: a thick line of lashes flicked up at the outer corner,
      // over the white and a tall pupil.
      both(g, 11, L - 2, "a");
      [L - 1, L, L + 1].forEach((x) => both(g, 12, x, "a"));
      [13, 14].forEach((y) => {
        both(g, y, L, "w");
        both(g, y, L + 1, "a");
      });
      break;
    case "Joyeux":
      both(g, 12, L, "a");
      both(g, 12, L + 1, "a");
      both(g, 13, L - 1, "a");
      both(g, 13, L + 2, "a");
      break;
    case "Fatigués":
      [L - 1, L, L + 1].forEach((x) => both(g, 12, x, "a"));
      both(g, 13, L, "a");
      both(g, 13, L + 1, "a");
      break;
    default:
      [12, 13].forEach((y) => {
        both(g, y, L, "a");
        both(g, y, L + 1, "a");
      });
      // Highlight on the same side for both eyes.
      g[12][L] = "w";
      g[12][19] = "w";
      if (style === "Avec cils") {
        both(g, 11, L - 1, "a");
      }
  }
  return g;
};

const dotsGrid = (dots: [number, number][], c: string): Grid => {
  const g = emptyGrid();
  dots.forEach(([y, x]) => both(g, y, x, c));
  return g;
};

/** Full lips: a dark line with its corners, over a pink lower lip. */
const lipsGrid = (): Grid => {
  const g = emptyGrid();
  both(g, 17, 14, "p");
  both(g, 17, 15, "p");
  both(g, 18, 15, "r");
  return g;
};

/** Noses come down a row, to the mouth, except the ones already reaching it. */
const noseGrid = (dots: [number, number, string][]): Grid => {
  const g = emptyGrid();
  const down = dots.some(([y]) => y > 15) ? 0 : 1;
  dots.forEach(([y, x, c]) => both(g, y + down, x, c));
  return g;
};

/** Rows of letters, with a legend holding only the letters used. */
const element = function (
  category: string,
  name: string,
  grids: Grid[],
  extra: Partial<LibraryElement> = {}
): LibraryElement {
  const frames = grids.map((g) => g.map((r) => r.join("")));
  const legend: Record<string, string> = {};
  frames.forEach((rows) =>
    rows.forEach((line) => {
      for (const c of line) {
        if (c !== TRANSPARENT_CHAR) {
          legend[c] = CHARACTER_ROLE_COLORS[c];
        }
      }
    })
  );
  return {
    id: CharacterLibrary.elementId(category, name),
    category,
    name,
    width: LIBRARY_WIDTH,
    height: LIBRARY_HEIGHT,
    legend,
    frames,
    ...extra
  };
};

const NORMAL_ANCHORS: Record<LibraryAnchor, [number, number]> = {
  head: [0, 0],
  hips: [0, 0]
};

const body = (name: string, female: boolean, wide: boolean, short: boolean) => {
  const g = bodyGrid(female, wide);
  return element("Corps", name, [short ? shorten(g) : g], {
    anchors: short ? SHORT_ANCHORS : NORMAL_ANCHORS
  });
};

/**
 * A short body with the goblin's lower head, on broad or narrow shoulders:
 * both goblins have the same height and the same head.
 */
const goblinBody = (name: string, narrow: boolean, back = false) => {
  const g = shorten(
    back ? backBodyGrid(narrow, false) : bodyGrid(narrow, false)
  );
  g[GOBLIN_HEAD_Y - 2] = Array<string>(LIBRARY_WIDTH).fill(TRANSPARENT_CHAR);
  g[GOBLIN_HEAD_Y - 1] = Array<string>(LIBRARY_WIDTH).fill(TRANSPARENT_CHAR);
  const shoulders = back
    ? GOBLIN_BACK_SHOULDERS[narrow ? "female" : "male"]
    : narrow
      ? GOBLIN_NARROW_SHOULDERS
      : GOBLIN_HEAD.slice(-2);
  const rows = [...GOBLIN_HEAD.slice(0, -2), ...shoulders];
  rows.forEach((row, i) => {
    g[GOBLIN_HEAD_Y + i] = [...row];
  });
  return element("Corps", name, [g], { anchors: GOBLIN_ANCHORS });
};

/** The name of an element seen from the side: "Courts (côté)". */
export const SIDE_SUFFIX = " (côté)";
/** The name of an element seen from the back: "Courts (dos)". */
export const BACK_SUFFIX = " (dos)";

/** The human and dwarf bodies: name, feminine, wide, short. */
const BODIES: [string, boolean, boolean, boolean][] = [
  ["Normal masculin", false, false, false],
  ["Petit masculin", false, false, true],
  ["Gros masculin", false, true, false],
  ["Normal féminin", true, false, false],
  ["Petit féminin", true, false, true],
  ["Gros féminin", true, true, false],
  ["Nain masculin", false, true, true],
  ["Nain féminin", true, true, true]
];

/** Every body seen from the side. Chests come from the underwear. */
const sideBodies = (): LibraryElement[] => [
  ...BODIES.map(([name, female, wide, short]) => {
    const frames = sideBodyFrames(wide, female);
    return element(
      "Corps",
      name + SIDE_SUFFIX,
      short ? frames.map(shorten) : frames,
      { anchors: short ? SHORT_ANCHORS : NORMAL_ANCHORS }
    );
  }),
  ...["Gobelin masculin", "Gobelin féminin"].map((name) =>
    element(
      "Corps",
      name + SIDE_SUFFIX,
      sideBodyFrames(false).map(goblinSideGrid),
      { anchors: GOBLIN_ANCHORS }
    )
  )
];

/** Every body seen from the back. */
const backBodies = (): LibraryElement[] => [
  ...BODIES.map(([name, female, wide, short]) => {
    const g = backBodyGrid(female, wide);
    return element("Corps", name + BACK_SUFFIX, [short ? shorten(g) : g], {
      anchors: short ? SHORT_ANCHORS : NORMAL_ANCHORS
    });
  }),
  goblinBody("Gobelin masculin" + BACK_SUFFIX, false, true),
  goblinBody("Gobelin féminin" + BACK_SUFFIX, true, true)
];

const buildDefaults = (): LibraryElement[] => [
  ...BODIES.map((args) => body(...args)),
  goblinBody("Gobelin masculin", false),
  goblinBody("Gobelin féminin", true),
  ...sideBodies(),
  ...backBodies(),
  element("Oreilles", "Gobelin", [paint(emptyGrid(), GOBLIN_EARS)]),
  ...Object.keys(HAIR).map((name) =>
    element("Cheveux", name, [outlined(paint(emptyGrid(), HAIR[name]))])
  ),
  ...Object.keys(HAIR_VIEWS).map((name) =>
    element("Cheveux", name, [paint(emptyGrid(), HAIR_VIEWS[name])])
  ),
  ...Object.keys(BEARD).map((name) =>
    element("Barbe", name, [outlined(paint(emptyGrid(), BEARD[name]))])
  ),
  ...EYES.map((name) =>
    element("Yeux", name, [eyesGrid(name, false), eyesGrid(name, true)])
  ),
  ...Object.keys(BROWS).map((name) =>
    element("Sourcils", name, [dotsGrid(BROWS[name], "o")])
  ),
  ...Object.keys(MOUTHS).map((name) =>
    element("Bouche", name, [dotsGrid(MOUTHS[name], "p")])
  ),
  element("Bouche", "Lèvres", [lipsGrid()]),
  ...Object.keys(NOSES).map((name) =>
    element("Nez", name, [noseGrid(NOSES[name])])
  ),
  element("Joues", "Légères", [dotsGrid([[14, 10]], "r")]),
  element("Joues", "Marquées", [
    dotsGrid(
      [
        [14, 9],
        [14, 10]
      ],
      "r"
    )
  ]),
  ...Object.keys(GLASSES).map((name) =>
    element("Lunettes", name, [paint(emptyGrid(), GLASSES[name])])
  ),
  element("Sous-vêtements", "Caleçon", [briefsGrid(false)], { anchor: "hips" }),
  element("Sous-vêtements", "Caleçon large", [briefsGrid(true)], {
    anchor: "hips"
  }),
  ...[1, 2, 3].map((n) =>
    element("Sous-vêtements", "Brassière " + n, [braGrid(n, false)])
  ),
  ...[1, 2, 3].map((n) =>
    element("Sous-vêtements", "Brassière " + n + " large", [braGrid(n, true)])
  ),
  ...Object.keys(FEMININE_BRAS).flatMap((name) => [
    element("Sous-vêtements", name, [paint(emptyGrid(), FEMININE_BRAS[name])]),
    // From the back, the band only.
    element("Sous-vêtements", name + BACK_SUFFIX, [
      paint(
        emptyGrid(),
        FEMININE_BRAS[
          "Brassière 1 féminine" + (name.endsWith("large") ? " large" : "")
        ]
      )
    ])
  ]),
  ...getOutfits(),
  ...getClothes()
];

/**
 * A drawn piece as an element. Provided, drawn hair and beards get the
 * outline on their outer edge like the generated ones; as drawn, they are
 * the drawing kept in the browser library.
 */
const drawnElement = (piece: DrawnPiece, provided: boolean): LibraryElement =>
  element(
    piece.category,
    piece.name,
    piece.frames.map(({ y, r }) => {
      const g = emptyGrid();
      r.forEach((line, i) => {
        [...line].forEach((c, x) => {
          g[y + i][x] = c;
        });
      });
      return provided && OUTLINED_CATEGORIES.includes(piece.category)
        ? outlined(g)
        : g;
    })
  );

/**
 * The generated elements, with the drawn ones in their place (keeping the
 * generated anchors), or after the last element of their category.
 */
const withDrawn = (generated: LibraryElement[]): LibraryElement[] => {
  const drawn = DRAWN_PIECES.map((piece) => drawnElement(piece, true));
  const result = generated.map((el) => {
    const own = drawn.find((d) => d.id === el.id);
    return own ? { ...el, legend: own.legend, frames: own.frames } : el;
  });
  drawn
    .filter((d) => !generated.some((el) => el.id === d.id))
    .forEach((d) => {
      const last = result.map((el) => el.category).lastIndexOf(d.category);
      result.splice(last + 1, 0, d);
    });
  return result;
};

let defaults: LibraryElement[] | null = null;

/** The provided elements, built once. */
export const getDefaultElements = (): LibraryElement[] => {
  if (!defaults) {
    defaults = withDrawn(buildDefaults());
  }
  return defaults;
};

/**
 * The drawn pieces, by the id they had in the browser library where they
 * were drawn: the drawing as it was made (in its place now, before any
 * outline is added), and how many rows it went down since.
 */
export const getDrawnOrigins = (): {
  from: string;
  drawing: LibraryElement;
  shift: number;
}[] =>
  DRAWN_PIECES.map((piece) => ({
    from: piece.from,
    drawing: drawnElement(piece, false),
    shift: piece.shift
  }));

/**
 * The former names of the bodies, named after a man or a woman, and their
 * names now: masculine or feminine, like the rest of the body choices.
 */
export const RENAMED_BODIES: Record<string, string> = {
  "Homme normal": "Normal masculin",
  "Homme petit": "Petit masculin",
  "Homme gros": "Gros masculin",
  "Femme normale": "Normal féminin",
  "Femme petite": "Petit féminin",
  "Femme grosse": "Gros féminin",
  Nain: "Nain masculin",
  Naine: "Nain féminin",
  Gobelin: "Gobelin masculin",
  Gobeline: "Gobelin féminin"
};

/** What a face piece is shown on when opened: a dressed body with a face. */
export const REFERENCE_PARTS: string[] = [
  "corps/normal-masculin",
  "sous-vetements/calecon",
  "yeux/ronds",
  "sourcils/normaux",
  "bouche/petite"
];
