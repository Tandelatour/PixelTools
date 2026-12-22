import {
  CharacterLibrary,
  LIBRARY_HEIGHT,
  LIBRARY_WIDTH,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "./CharacterLibrary";

/**
 * Clothes to combine: tops, trousers (with their shoes) and hoods, in the
 * spirit of the sheets Tan gave as references. They are drawn on the normal
 * body in CosyRPG V4 colors, the left half only: the right one is its mirror.
 * The back and side of a top are made from its front (see backOf, sideOf).
 * Trousers have no side view: the creator dresses the legs with the colors
 * of the front, so that they follow the walk.
 *
 * Letters: a outline, t m l cloth (shade, base, light), x y second cloth
 * (base, shade), r trim, c b leather (shade, base), g e metal (base, shade),
 * d the dark inside of a hood.
 */
export const TOP_CATEGORY = "Haut";
export const TROUSERS_CATEGORY = "Pantalon";
export const HOOD_CATEGORY = "Capuche";

const OUTLINE = "#030408";
const LEATHER = { c: "#452700", b: "#7D5404" };
const GOLD = { g: "#DDA709", e: "#A97E02" };

type Colors = Record<string, string>;
/** First row of the drawing, then its left half, row by row. */
type Half = { y: number; r: string[] };
type Garment = { name: string; colors: Colors; front: Half };
/** Tops without sleeves have their own back; the creator makes their side. */
type Sleeveless = Garment & { back: string[] };

const TOPS: Garment[] = [
  {
    name: "Chemise",
    colors: { t: "#AEA378", m: "#F1E6CB", l: "#FCE8B1" },
    front: {
      y: 21,
      r: [
        "........aamaa...",
        ".......aammmaa..",
        "......aammmmlaa.",
        ".....ammmmmmllaa",
        ".....ammmammmllt",
        ".....attmammmmla",
        ".....attmammmmlt",
        ".....attmattmmma",
        ".....attmattmmmt",
        ".....attmattmmmm",
        "......atmattmmmm",
        "......allattmmmm",
        ".....aaaaatmmmmm",
        ".........atmmmmm",
        ".........attmmmt",
        ".........aaaaaaa"
      ]
    }
  },
  {
    name: "Gilet",
    colors: {
      t: "#531401",
      m: "#913B01",
      l: "#C26405",
      x: "#EFE3D9",
      y: "#B09A8F",
      ...LEATHER,
      ...GOLD
    },
    front: {
      y: 21,
      r: [
        "........aaxaa...",
        ".......aammxaa..",
        "......aaammlxaa.",
        ".....axxammmlxxa",
        ".....axxxammmlxx",
        ".....ayyxatmmlxy",
        ".....ayyxatmmlxa",
        ".....ayyxatmmlxy",
        ".....ayyxatmmmla",
        ".....ayyxaccccgg",
        "......ayxaccccge",
        "......axxatmmmla",
        ".....aaaaattmmla",
        ".........attmmla",
        ".........aatmmaa",
        "..........aaaa.."
      ]
    }
  },
  {
    name: "Mailles",
    colors: {
      t: "#5B6B7F",
      m: "#8494A9",
      x: "#857065",
      y: "#5C4942",
      ...LEATHER,
      ...GOLD
    },
    front: {
      y: 21,
      r: [
        "........aaaaa...",
        ".......aatmaaa..",
        "......aatmtmtaaa",
        ".....atmtmtmtmta",
        ".....amtmatmtmtm",
        ".....atmtamtmtmt",
        ".....amtmatmtmtm",
        ".....atmtamtmtmt",
        ".....aaaaatmtmtm",
        "......axxaccccgg",
        "......ayxaccccge",
        "......ayxamtmtmt",
        ".....aaaaatmtmtm",
        ".........amtmtmt",
        ".........atmtmtm",
        ".........amtmtmt",
        ".........aaaaaaa"
      ]
    }
  },
  {
    name: "Armure",
    colors: { t: "#3A4355", m: "#5B6B7F", l: "#ACBFD1", ...GOLD },
    front: {
      y: 21,
      r: [
        "........aggaa...",
        ".....aagaammegga",
        "....allgammlmegg",
        "....alllgammllme",
        "....almmgamlllmt",
        "....atmmgammllmt",
        "....agggaatmmmmt",
        ".....atmattmmmtt",
        ".....aggaaaaaaaa",
        ".....atmattmmmmt",
        ".....almaaaaaaaa",
        ".....almatmmllmt",
        ".....aaaaammlmaa",
        "........atmmlmat",
        "........atmmmmat",
        "........aeggggaa",
        ".........aaaaa.."
      ]
    }
  },
  {
    name: "Robe",
    colors: {
      t: "#252BA4",
      m: "#1A5CDF",
      l: "#528DFE",
      x: "#CBE5FF",
      ...LEATHER,
      ...GOLD
    },
    front: {
      y: 21,
      r: [
        "........aaxaa...",
        ".......aammxaa..",
        "......aalmmmxaaa",
        ".....allammmmxxa",
        ".....almmammmmxx",
        ".....atmmatmmmmx",
        ".....atmmatmmmmx",
        ".....atmmattmmmx",
        ".....atmmattmmmx",
        ".....atmaccccccc",
        "....attmaccbbbbb",
        "....attmattmmlxx",
        "....aaaaattmmlxx",
        "........attmmlxx",
        "........attmmlxx",
        ".......atttmmlxx",
        ".......attmmmlxx",
        ".......attmmmlxx",
        ".......agggggggg",
        ".......aaaaaaaaa"
      ]
    }
  },
  {
    name: "Pourpoint",
    colors: {
      t: "#045854",
      m: "#0A8675",
      x: "#FE881A",
      r: "#9B002A",
      ...LEATHER
    },
    front: {
      y: 21,
      r: [
        "........arrra...",
        ".......aaxxrra..",
        "......aaxxxxxraa",
        ".....ammaxxxxxxx",
        ".....axmmamxxxxx",
        ".....amxmatmmxxx",
        ".....axmmatmmmmx",
        ".....amxmatmxmmm",
        ".....ammmatxxxmm",
        ".....axmmatmxmmm",
        "......arracccccc",
        "......arratmmmxm",
        ".....aaaaatmmxxx",
        ".........atmmmxm",
        ".........axxxxxx",
        ".........aaaaaaa"
      ]
    }
  }
];

const straight = (belt: string): Half => ({
  y: 32,
  r: [
    belt,
    "..........atmmmt",
    "..........atmmmt",
    "..........atmmma",
    ...Array.from({ length: 5 }, () => "..........atmma."),
    ".........acbbca.",
    ".........acbbca.",
    ".........aaaaaa.",
    ".........acbbca.",
    ".........acbbca.",
    ".........aaaaaa."
  ]
});

const TROUSERS: Garment[] = [
  {
    name: "Toile",
    colors: { t: "#84794E", m: "#AEA378", ...LEATHER, ...GOLD },
    front: straight("..........accccg")
  },
  {
    name: "Sombre",
    colors: {
      t: "#322421",
      m: "#5C4942",
      c: "#531401",
      b: "#913B01",
      g: "#ACBFD1"
    },
    front: straight("..........accccg")
  },
  {
    name: "Bouffant",
    colors: {
      t: "#531401",
      m: "#913B01",
      x: "#DDA709",
      r: "#9B002A",
      ...LEATHER
    },
    front: {
      y: 32,
      r: [
        "..........arrrrr",
        ".........axmmxmm",
        "........axmmxxmm",
        "........axmmxmma",
        ...Array.from({ length: 4 }, () => "........axmmxma."),
        ".........axmxma.",
        ".........aarraa.",
        "..........arrra.",
        "..........arrra.",
        ".........acbbca.",
        ".........acbbca.",
        ".........aaaaaa."
      ]
    }
  },
  {
    name: "Jupon",
    colors: {
      t: "#045854",
      m: "#0A8675",
      x: "#FE881A",
      y: "#53001E",
      r: "#9B002A"
    },
    front: {
      y: 32,
      r: [
        "..........arrrrr",
        ".........atmmxmr",
        ".........amxxxmr",
        "........atmmxmmr",
        "........axxxxxxx",
        "........aaaaaaaa",
        ...Array.from({ length: 6 }, () => "..........ayrra."),
        ".........ayrrya.",
        ".........ayrrya.",
        ".........aaaaaa."
      ]
    }
  }
];

const TANK_BODY = "...........tmmmm";
const SLEEVELESS: Sleeveless[] = [
  {
    name: "Débardeur court",
    colors: { t: "#3A4355", m: "#5B6B7F", l: "#8494A9" },
    front: {
      y: 22,
      r: [
        "............m...",
        "............m...",
        "............mm..",
        "...........tmmtt",
        "...........tmlmm",
        "...........tmmmm",
        "...........ttmmt",
        "...........ttttt"
      ]
    },
    back: [
      "............m...",
      "............m...",
      "............mmmm",
      ...Array.from({ length: 4 }, () => TANK_BODY),
      "...........ttttt"
    ]
  },
  {
    name: "Débardeur",
    colors: { t: "#322421", m: "#3A4355", l: "#5B6B7F" },
    front: {
      y: 22,
      r: [
        "............mm..",
        "............mm..",
        "............mmm.",
        TANK_BODY,
        "...........tmlmm",
        TANK_BODY,
        TANK_BODY,
        ...Array.from({ length: 4 }, () => TANK_BODY)
      ]
    },
    back: [
      "............mm..",
      "............mm..",
      "............mmmm",
      ...Array.from({ length: 8 }, () => TANK_BODY)
    ]
  }
];

/**
 * A hood with its cowl, draped on the shoulders. Its inside is black (d),
 * over the brow and on both sides of the face; the creator fades it on the
 * face, down to the nose.
 */
const HOOD_TOP = [
  "..............aa",
  "............aamm",
  "..........aammll",
  ".........ammmmll",
  "........ammmmlll",
  ".......ammmmmlll",
  ".......ammmmmmll"
];
const HOOD_FRONT = [
  ...HOOD_TOP,
  "......ammmmmmmmm",
  "......ammmmmmmmm",
  "......ammmmmdddd",
  ".....atmmmdddddd",
  ".....atmmdddd...",
  ".....atmddd.....",
  ".....atmdd......",
  ".....atmdd......",
  ".....atmdd......",
  ".....atmdd......",
  ".....atmdd......",
  ".....atmdd......",
  ".....attmd......",
  "......attttttttt",
  "......aammmmmmmm",
  ".....ammmllllmmm",
  ".....attmmmmllll",
  "......aattttmmmm",
  "........aaattttt",
  "...........aaaaa"
];
/** In one piece: its point falls back over the middle. */
const HOOD_BACK = [
  "..............aa",
  "............aamm",
  "..........aammll",
  ".........ammmlll",
  "........ammmllll",
  ".......ammmmllll",
  ".......ammmmmlll",
  "......ammmmmmlll",
  "......ammmmmmmll",
  "......ammmtmmmml",
  ".....ammmmttmmmm",
  ".....ammmmmttmmm",
  ".....attmmmmttmm",
  ".....attmmmmmtam",
  ".....atttmmmmmta",
  ".....attttmmmmtt",
  ".....atttttmmmmm",
  ".....attttttmmmm",
  ".....atttttttttt",
  "......aatttttttt",
  "......ammaaaaaaa",
  ".....ammmmmmmmmm",
  ".....ammmllllmmm",
  ".....attmmmmllll",
  "......aattttmmmm",
  "........aaattttt",
  "...........aaaaa"
];
const HOOD_SIDE = [
  "..........aaaaaaa",
  "........aammmmmllaa",
  "......aammmmmmmmmlaa",
  "...aammmmmmmmmmmmllaa",
  "..ammmmmmmmmmmmmmmllaa",
  ".attmmmmmmmmmmmmmmmlla",
  ".attaammmmmmmmmmmmmmma",
  ".aaaaammmmmmmmmmmmmmaa",
  "....attmmmmmmmmmmmmmma",
  "....attmmmmmmmmmmdddda",
  "....attmmmmmmmmdddddda",
  "....attmmmmmmmddd",
  "....attmmmmmmdd",
  "....attmmmmmmdd",
  "....attmmmmmmdd",
  "....attmmmmmmdd",
  "....attmmmmmmdd",
  ".....attmmmmmdd",
  ".....atttmmmmdd",
  ".....attttmmmmdd",
  ".....atttttttttttta",
  ".....aammmmmmmmmma",
  ".....ammmmllllllmma",
  ".....attmmmmmmllmma",
  "......attttmmmmmma",
  ".......aaatttttta",
  "..........aaaaaa"
];
const HOOD_Y = 1;

/** The hood that takes the colors of the clothes, as if it were sewn on. */
export const MATCHED_HOOD = "Assortie";
/** The dark inside of a hood; the creator fades it down to the nose. */
export const HOOD_SHADOW_COLOR = "#0A070C";

const HOODS: { name: string; colors: Colors }[] = [
  {
    name: MATCHED_HOOD,
    colors: { t: "#322421", m: "#3A4355", l: "#5B6B7F" }
  },
  {
    name: "Noire",
    colors: {
      t: "#322421",
      m: "#3A4355",
      l: "#5B6B7F"
    }
  },
  {
    name: "Crème",
    colors: {
      t: "#B09A8F",
      m: "#D8CAA4",
      l: "#F1E6CB"
    }
  },
  {
    name: "Verte",
    colors: {
      t: "#013124",
      m: "#1C5E3F",
      l: "#4C8759"
    }
  },
  {
    name: "Bleue",
    colors: {
      t: "#220E5B",
      m: "#252BA4",
      l: "#1A5CDF"
    }
  }
];

const isEmpty = (c: string | undefined) => !c || c === TRANSPARENT_CHAR;
const isCloth = (c: string | undefined): c is string =>
  !isEmpty(c) && c !== "a";

export const mirrored = (rows: string[]): string[] =>
  rows.map((r) => r + [...r].reverse().join(""));

/** The back of a top: no collar, laces or buckle, a seam down the middle. */
const backOf = (rows: string[]): string[] =>
  rows.map((row, i) => {
    const middle = [...row].slice(10);
    const line = middle.slice(1).every((c) => c === "a" || isEmpty(c));
    if (line && i > 3) {
      // A hem or a joint of the armor; an open hem is closed.
      return row.slice(0, 10) + "a".repeat(6);
    }
    const cloth = middle.find((c) => isCloth(c) && c !== "x") ?? "m";
    const flat = "cbg".includes(cloth);
    const back = middle.map((c, x) =>
      flat
        ? cloth
        : x === middle.length - 1
          ? "t"
          : x === 0 && c === "a"
            ? row[9] === "a"
              ? cloth
              : c
            : "tml".includes(c)
              ? c
              : cloth
    );
    return row.slice(0, 10) + back.join("");
  });

/** Columns of the arm hanging on the side, with its outline. */
const ARM = { left: 11, right: 15 };
/** First row of the arm, and the first one of the hand. */
const ARM_ROWS = { top: 23, hand: 33 };

/** The side of a top facing right, with or without its near arm. */
const sideOf = ({ y: top, r: rows }: Half, arm: boolean): string[] =>
  rows.map((row, i) => {
    const y = top + i;
    const torso = [...row].slice(10);
    const cloths = torso.filter(isCloth);
    const line = cloths.length === 0;
    const flared = !isEmpty(row[7]) && y > ARM_ROWS.hand;
    const [left, right] =
      y === top
        ? [10, 16]
        : y === top + 1
          ? [9, 17]
          : flared
            ? [7, 20]
            : [9, y < 24 ? 18 : 19];
    const sleeve = [row[6], row[7], row[8]].filter(isCloth);
    const out = [...TRANSPARENT_CHAR.repeat(LIBRARY_WIDTH)];
    const back = cloths[0] ?? "a";
    const front = cloths[Math.min(2, cloths.length - 1)] ?? "a";
    const edge = isCloth(torso[5]) ? torso[5] : front;
    for (let x = left; x <= right; x++) {
      const isArm =
        arm && y >= ARM_ROWS.top && y < ARM_ROWS.hand && x >= ARM.left;
      if (x === left || x === right || line) {
        out[x] = "a";
      } else if (isArm && x <= ARM.right) {
        const k = x - ARM.left - 1;
        out[x] =
          x === ARM.left || x === ARM.right || !sleeve.length
            ? "a"
            : sleeve[Math.min(k, sleeve.length - 1)];
      } else {
        out[x] = x < 12 ? back : x === right - 1 ? edge : front;
      }
    }
    return out.join("");
  });

const element = function (
  category: string,
  name: string,
  colors: Colors,
  y: number,
  drawings: string[][]
): LibraryElement {
  const empty = TRANSPARENT_CHAR.repeat(LIBRARY_WIDTH);
  const frames = drawings.map((rows) =>
    Array.from({ length: LIBRARY_HEIGHT }, (_, row) =>
      (rows[row - y] ?? empty).padEnd(LIBRARY_WIDTH, TRANSPARENT_CHAR)
    )
  );
  const used = new Set(frames.flat().join(""));
  return {
    id: CharacterLibrary.elementId(category, name),
    category,
    name,
    width: LIBRARY_WIDTH,
    height: LIBRARY_HEIGHT,
    legend: Object.fromEntries(
      Object.entries({ a: OUTLINE, ...colors }).filter(([letter]) =>
        used.has(letter)
      )
    ),
    frames
  };
};

export const getClothes = (): LibraryElement[] => [
  ...TOPS.flatMap(({ name, colors, front }) => [
    element(TOP_CATEGORY, name, colors, front.y, [mirrored(front.r)]),
    element(TOP_CATEGORY, name + " (dos)", colors, front.y, [
      mirrored(backOf(front.r))
    ]),
    // Standing, then walking: the creator draws the swinging arm.
    element(TOP_CATEGORY, name + " (côté)", colors, front.y, [
      sideOf(front, true),
      sideOf(front, false)
    ])
  ]),
  ...SLEEVELESS.flatMap(({ name, colors, front, back }) => [
    element(TOP_CATEGORY, name, colors, front.y, [mirrored(front.r)]),
    element(TOP_CATEGORY, name + " (dos)", colors, front.y, [mirrored(back)])
  ]),
  ...TROUSERS.map(({ name, colors, front }) =>
    element(TROUSERS_CATEGORY, name, colors, front.y, [mirrored(front.r)])
  ),
  ...HOODS.map(({ name, colors }) => ({
    name,
    colors: { ...colors, d: HOOD_SHADOW_COLOR }
  })).flatMap(({ name, colors }) => [
    element(HOOD_CATEGORY, name, colors, HOOD_Y, [mirrored(HOOD_FRONT)]),
    element(HOOD_CATEGORY, name + " (dos)", colors, HOOD_Y, [
      mirrored(HOOD_BACK)
    ]),
    element(HOOD_CATEGORY, name + " (côté)", colors, HOOD_Y, [HOOD_SIDE])
  ])
];
