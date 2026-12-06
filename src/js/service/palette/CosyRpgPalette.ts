import { Palette } from "@/model/Palette";

/**
 * The palette of the CosyRPG game: 64 colors in 16 ramps of four, from dark to
 * light, so Palette shade moves along a ramp. Same colors as
 * Clairiere-Aventure-64.gpl. It is the default palette.
 */
export const COSYRPG_PALETTE_ID = "__cosyrpg";

export const COSYRPG_COLORS: string[] = [
  // Encre et lumiere
  "#030408",
  "#6C757E",
  "#DCDDDD",
  "#FFFFFF",
  // Pierre et montagne
  "#263330",
  "#4C7E75",
  "#7AA9A1",
  "#BEE4ED",
  // Nuit et donjon
  "#1A1D46",
  "#343B74",
  "#6D8DD4",
  "#B4C3E8",
  // Bleu heros
  "#01225B",
  "#0F6BB6",
  "#009EDD",
  "#79BBE5",
  // Ciel
  "#5CA1C3",
  "#61D9FE",
  "#9CEAFE",
  "#D6F6FE",
  // Lagon et potions
  "#115A5C",
  "#02A38C",
  "#1ABCBB",
  "#9CF0E6",
  // Foret
  "#112822",
  "#045E32",
  "#399E34",
  "#65ED63",
  // Prairie
  "#44863F",
  "#6EC940",
  "#80DD47",
  "#9BE546",
  // Mousse et olive
  "#49441C",
  "#5C8827",
  "#A8D59E",
  "#C6DCB4",
  // Or et lumiere
  "#856C01",
  "#C5950B",
  "#F1CE02",
  "#FEF215",
  // Orange dore
  "#924D04",
  "#F68E2C",
  "#FBB724",
  "#FFD98A",
  // Rouge aventure
  "#330000",
  "#821519",
  "#E22526",
  "#FF8C6A",
  // Carnations
  "#9C6E6B",
  "#D18A86",
  "#F8AEAD",
  "#FBDDD5",
  // Bois et terre
  "#35211A",
  "#653C24",
  "#B45340",
  "#D49D63",
  // Parchemin et sable
  "#7D6B53",
  "#AC924A",
  "#CBB67A",
  "#E5DAAC",
  // Magie et gemmes
  "#46156B",
  "#79288F",
  "#B2006D",
  "#E07BC8"
];

export const createCosyRpgPalette = function (): Palette {
  return new Palette(COSYRPG_PALETTE_ID, "CosyRPG", COSYRPG_COLORS.slice());
};
