import type { OutfitDrawing } from "./CharacterLibraryOutfits";
import { mirrored } from "./CharacterLibraryClothes";

/**
 * Gowns: outfits of another time, drawn on the feminine body, from row 21
 * down (the other outfits are drawn on the masculine one). The creator widens
 * them on masculine bodies.
 *
 * Letters: a outline, t m l cloth (shade, base, light: what a dye changes),
 * n o linen (base, shade), b c leather, g e gold, x
 * lacing. A bare arm is left empty.
 */

const BALL_FRONT = mirrored([
  "................",
  "................",
  "........anno....",
  ".......annnnno..",
  ".......aoonnnnon",
  ".......aaaaonnng",
  "...........aooge",
  "...........atmmg",
  "...........atmlx",
  "...........atmmx",
  "..........attttm",
  ".........attmttm",
  "........atmttmtm",
  "........atmttmtm",
  ".......atltltltm",
  ".......atltltltm",
  "......atltltltmm",
  "......atltltltmm",
  ".....atmltltltmm",
  ".....atltmltltmm",
  ".....atltltmltmm",
  "....annnnnnnnnnn",
  "....anononononon",
  ".....aaaaaaaaaaa"
]);

const BALL_BACK = mirrored([
  "................",
  "................",
  "........anna....",
  ".......annnnnaaa",
  ".......aoonnnnnn",
  ".......aaaaooooo",
  "...........atmmx",
  "...........atmxm",
  "...........atmmx",
  "...........atmxm",
  "..........attmtt",
  ".........atmttmt",
  "........atmtmtmt",
  "........atmtmtmt",
  ".......atmltltlt",
  ".......atltmltlt",
  "......atmltmltlt",
  "......atmltltmlt",
  ".....atmltmltmlt",
  ".....atmltmltmlt",
  ".....atmltmltmlt",
  "....annnnnnnnnnn",
  "....anononononon",
  ".....aaaaaaaaaaa"
]);

const BALL_SIDE = [
  "",
  "",
  "",
  ".........annnnnnna",
  ".........annnnnnnna",
  ".........aoooooonna",
  ".........at.....mla",
  ".........at.....mma",
  ".........at.....mma",
  ".........at.....mma",
  ".........attmtmtmma",
  "........atmtmtmtmma",
  "........atmtmtmtmmma",
  ".......atmmtltltlmma",
  ".......atmtlmtlmtlma",
  "......atmmtlmtlmtlmma",
  "......atmmtlmtlmtlmma",
  ".....atmmmtlmtlmtlmma",
  ".....atmmtlmmtlmtlmmma",
  "....atmmmtlmtlmmtlmmma",
  "....atmmmtlmtlmmtlmmma",
  "....annnnnnnnnnnnnnnnna",
  "....aononononononononoa",
  ".....aaaaaaaaaaaaaaaaa"
];

/** Walking: the creator draws the swinging arm. */
const BALL_SIDE_WALKING = [
  "",
  "",
  "",
  ".........annnnnnna",
  ".........annnnnnnna",
  ".........aoooooonna",
  ".........attmmmmloa",
  ".........attmmmmmma",
  ".........attmmmmmma",
  ".........attmmmmmma",
  ...BALL_SIDE.slice(10)
];

const CAPE_FRONT = mirrored([
  "..........aatgag",
  "........aattmtgg",
  ".......atmmmmmta",
  "......atmmlmmtam",
  "......atmmlmmtam",
  ".....atmmlmmmtam",
  ".....atmmlmmtaml",
  ".....agggmggmaml",
  "......aaaaaaaamm",
  ".......almaatmmm",
  "..........attttm",
  ".........attmttm",
  "........atmttmtm",
  "........atmttmtm",
  ".......atmtltmtm",
  ".......atmtltmtm",
  "......atmtltmtmm",
  "......atmtltmtmm",
  ".....atmmtltmtmm",
  ".....atmtmltmtmm",
  ".....atmtltmmtmm",
  "....ammgggmmmggg",
  "....ammmmmmmmmmm",
  ".....aaaaaaaaaaa"
]);

const CAPE_BACK = mirrored([
  "..........aatggg",
  "........aattmttt",
  ".......atmmmmmmm",
  "......atmmlmmtmm",
  "......atmmlmmtmm",
  ".....atmmlmmtmmm",
  ".....atmmlmmtmmm",
  ".....agggmmgggmm",
  "......aaaaaaaaaa",
  ".......almaatmmm",
  "..........attmtt",
  ".........atmttmt",
  "........atmtmtmt",
  "........atmtmtmt",
  ".......atmmtltmt",
  ".......atmtmltmt",
  "......atmmtmltmt",
  "......atmmtltmmt",
  ".....atmmtmltmmt",
  ".....atmmtmltmmt",
  ".....atmmtmltmmt",
  "....ammgggmmmggg",
  "....ammmmmmmmmmm",
  ".....aaaaaaaaaaa"
]);

const CAPE_SIDE = [
  "..........aagggaa",
  ".........atttttmga",
  "........atmmmlmmma",
  "........atmmmlmmmma",
  ".......attmmmlmtmma",
  ".......atmmmlmmtmma",
  ".......atmmmlmmtmma",
  ".......agggmmgggmma",
  "........aaaaaaaaaa",
  ".........atallmamma",
  ".........attmtmtmma",
  "........atmtmtmtmma",
  "........atmtmtmtmmma",
  ".......atmmtmtltmmma",
  ".......atmtmmtlmtmma",
  "......atmmtmmtlmtmmma",
  "......atmmtmmtlmtmmma",
  ".....atmmmtmmtlmtmmma",
  ".....atmmtmmmtlmtmmmma",
  "....atmmmtmmtlmmtmmmma",
  "....atmmmtmmtlmmtmmmma",
  "....amgggmmmgggmmmgggma",
  "....ammmmmmmmmmmmmmmmma",
  ".....aaaaaaaaaaaaaaaaa"
];

/** Walking: the creator draws the swinging arm. */
const CAPE_SIDE_WALKING = [
  "..........aagggaa",
  ".........atttttmga",
  "........atmmmlmmma",
  "........atmmmlmmmma",
  ".......attmmmlmtmma",
  ".......atmmmlmmtmma",
  ".......atmmmlmmtmma",
  ".......agggmmgggmma",
  "........aaaaaaaaaa",
  ".........attmmmmmma",
  ...CAPE_SIDE.slice(10)
];

const VILLAGE_FRONT = mirrored([
  "................",
  "..........aa....",
  "........aanna...",
  ".......annnnoa..",
  ".......annnoannn",
  ".......aonnoannn",
  ".......aooooabnn",
  "........aaaabbxb",
  "...........abbbx",
  "...........abbxb",
  "..........atttmm",
  ".........attonnn",
  ".........attonnn",
  "........atmonpnn",
  "........attonpnn",
  ".......atltonpnn",
  ".......atlonnpnn",
  ".......attonnpnn",
  "......atltonnpnn",
  "......atlttooooo",
  "......attltltmmm",
  "......attttttttt",
  ".......aaaaaaaaa"
]);

const VILLAGE_BACK = mirrored([
  "..........aaaaaa",
  "........aannnnnn",
  "........annnnnnn",
  ".......annnnnnnn",
  ".......annnoannn",
  ".......aonnoannn",
  ".......aooooabnn",
  "........aaaabbbb",
  "...........abbbb",
  "...........abbbb",
  "..........attmnn",
  ".........atmttnn",
  ".........atmttnn",
  "........atmtmtnn",
  "........atmtmtmt",
  ".......atmltltlt",
  ".......atmltltlt",
  ".......atltmltlt",
  "......atmltmltlt",
  "......atmltltmlt",
  "......atmltltmlt",
  "......attttttttt",
  ".......aaaaaaaaa"
]);

const VILLAGE_SIDE = [
  "",
  "..........aaaaa",
  ".........aannna",
  ".........annnnna",
  ".........annnnnanna",
  ".........aonnnoabba",
  ".........aboooaabba",
  ".........abaaaaabba",
  ".........ab.....bba",
  ".........ab.....bba",
  ".........attmtmtmma",
  "........atmtmtmonna",
  "........atmtmtmonna",
  "........atmtltltonna",
  ".......atmmtltltonna",
  ".......atmmtltltonna",
  ".......atmtlmtlmtonna",
  "......atmmtlmtlmtonna",
  "......atmmtlmtlmtonna",
  "......atmmtlmtlmtonna",
  "......atmmtlmtlmtlmmma",
  "......atttttttttttttta",
  ".......aaaaaaaaaaaaaa"
];

/** Walking: the creator draws the swinging arm. */
const VILLAGE_SIDE_WALKING = [
  "",
  "..........aaaaa",
  ".........aannna",
  ".........annnnna",
  ".........annnnnana",
  ".........aonnnnnnna",
  ".........abooonbbna",
  ".........abbbbbbbba",
  ".........abbbbbbbba",
  ".........abbbbbbbba",
  ...VILLAGE_SIDE.slice(10)
];

const ELF_FRONT = mirrored([
  "..........aa....",
  ".........atma...",
  "........atmmgg..",
  "........atmmmgg.",
  ".......atmtammgg",
  ".......atmaammmm",
  ".......atmaatmmm",
  ".......atmaatmmm",
  ".......atmaatmmm",
  ".......atmaaggmm",
  "......attmmattgg",
  "......atttmatmtg",
  ".........atttmgn",
  ".........atttgnn",
  ".........atmtgnn",
  "........attmtgnn",
  "........atttgnnn",
  "........atttgnnn",
  ".......attltgnnn",
  ".......attlgnnnn",
  ".......attlgnnnn",
  "......attltgnnnn",
  "......aggggggggg",
  ".......aaaaaaaaa"
]);

const ELF_BACK = mirrored([
  "..........aa....",
  ".........atmgg..",
  "........atmmmggg",
  "........atmmmmmm",
  ".......atmtammmm",
  ".......atmaammmt",
  ".......atmaatmmt",
  ".......atmaatmmt",
  ".......atmaatmmt",
  ".......atmaaggmm",
  "......attmmattgg",
  "......atttmatmtg",
  ".........atmttmt",
  ".........attmtmt",
  ".........attmtmt",
  "........atmtmtmt",
  "........atmtmtmt",
  "........atmtmtmt",
  ".......atltmltlt",
  ".......atltmltlt",
  ".......atltltmlt",
  "......atmltltmlt",
  "......aggggggggg",
  ".......aaaaaaaaa"
]);

const ELF_SIDE = [
  "...........aaa",
  "..........atmma",
  "..........atmmgga",
  ".........attmmmgga",
  ".........atatmmamga",
  ".........atatmmamma",
  ".........atatmmamma",
  ".........atatmmamma",
  ".........atatmmamma",
  ".........agatmmagga",
  "........aattmmaamma",
  "........aatttmmaama",
  "........atmtmtmtmma",
  "........atmtltltlma",
  "........attlmtltlmma",
  ".......atmtlmtltlmma",
  ".......atmtlmtlmtlma",
  ".......atmtlmtlmtlma",
  "......atmmtlmtlmtlmma",
  "......atmtlmmtlmtlmma",
  "......atmtlmmtlmtlmma",
  ".....atmmtlmmtlmtlmma",
  ".....agggggggggggggga",
  "......aaaaaaaaaaaaaa"
];

/** Walking: the creator draws the swinging arm. */
const ELF_SIDE_WALKING = [
  "...........aaa",
  "..........atmma",
  "..........atmmgga",
  ".........attmmmgga",
  ".........attmmmmmga",
  ".........attmmmmmma",
  ".........attmmmmmma",
  ".........attmmmmmma",
  ".........attmmmmmma",
  ".........agggmmmgga",
  ...ELF_SIDE.slice(10)
];

const LINEN = { n: "#EFE3D9", o: "#B09A8F" };
const OUTLINE = { a: "#030408" };

/** First row of the drawings. */
const TOP = 21;

export const GOWNS: OutfitDrawing[] = [
  {
    name: "Robe de bal",
    top: TOP,
    colors: {
      ...OUTLINE,
      ...LINEN,
      t: "#560015",
      m: "#942625",
      l: "#C94F31",
      g: "#FFD03F",
      e: "#A97E02",
      x: "#322421"
    },
    front: BALL_FRONT,
    back: BALL_BACK,
    side: [BALL_SIDE, BALL_SIDE_WALKING]
  },
  {
    name: "Robe à pèlerine",
    top: TOP,
    colors: {
      ...OUTLINE,
      t: "#1E0268",
      m: "#252BA4",
      l: "#1A5CDF",
      g: "#FFD03F"
    },
    front: CAPE_FRONT,
    back: CAPE_BACK,
    side: [CAPE_SIDE, CAPE_SIDE_WALKING]
  },
  {
    name: "Robe de village",
    top: TOP,
    colors: {
      ...OUTLINE,
      ...LINEN,
      p: "#D5C4B6",
      t: "#013124",
      m: "#1C5E3F",
      l: "#4C8759",
      b: "#913B01",
      c: "#531401",
      x: "#EACE80"
    },
    front: VILLAGE_FRONT,
    back: VILLAGE_BACK,
    side: [VILLAGE_SIDE, VILLAGE_SIDE_WALKING]
  },
  {
    name: "Robe elfique",
    top: TOP,
    colors: {
      ...OUTLINE,
      ...LINEN,
      t: "#045854",
      m: "#0A8675",
      l: "#0CB6A0",
      g: "#FFD03F"
    },
    front: ELF_FRONT,
    back: ELF_BACK,
    side: [ELF_SIDE, ELF_SIDE_WALKING]
  }
];
