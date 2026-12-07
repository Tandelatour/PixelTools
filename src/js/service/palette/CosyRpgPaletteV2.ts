import { Palette } from "@/model/Palette";

/**
 * Version 2 of the CosyRPG palette: 96 colors in 16 ramps of six, from dark
 * to light. It keeps the #030408 outline ink. It is shown six colors per row,
 * so Palette shade moves along a ramp of six. Source: the "Direction
 * artistique" page of the game, section "Palette CosyRPG — V2".
 */
export const COSYRPG_V2_PALETTE_ID = "__cosyrpg_v2";

export const COSYRPG_V2_RAMP_SIZE = 6;

export const COSYRPG_V2_COLORS: string[] = [
  // Gris froid
  "#030408",
  "#30343C",
  "#626873",
  "#969CA6",
  "#C9CDD4",
  "#FFFFFF",
  // Rouge
  "#3F120D",
  "#782323",
  "#A22323",
  "#D83C2B",
  "#F76A48",
  "#FFA28A",
  // Orange
  "#4E281B",
  "#8B432B",
  "#CC6125",
  "#F68E2C",
  "#FEB52A",
  "#FFD4B7",
  // Jaune or
  "#584118",
  "#A17B3A",
  "#DAA926",
  "#F7B722",
  "#FFE56A",
  "#FCF197",
  // Olive et jaune vert
  "#484427",
  "#7B8717",
  "#B2BD23",
  "#C9D332",
  "#F2FA4C",
  "#F8F9A1",
  // Vert prairie
  "#284D22",
  "#3C8734",
  "#50B744",
  "#80DD47",
  "#ACF389",
  "#CDF6AA",
  // Vert foret
  "#0E3425",
  "#0D5233",
  "#116F3A",
  "#4E8A6E",
  "#77AD83",
  "#A2C08E",
  // Vert sauge
  "#213C35",
  "#3B6A58",
  "#568273",
  "#77A99E",
  "#A8D39D",
  "#D4E8C8",
  // Turquoise
  "#133E3D",
  "#376157",
  "#4B7E79",
  "#1DA5A1",
  "#79EAC1",
  "#BAF7EF",
  // Cyan
  "#18506B",
  "#0097C9",
  "#62D8FE",
  "#9BE2E6",
  "#BAF1F4",
  "#E5FEFA",
  // Bleu
  "#142744",
  "#34487D",
  "#126CBA",
  "#0B9AD4",
  "#71ABC1",
  "#AEEBEC",
  // Violet lavande
  "#252746",
  "#555A8C",
  "#8184B9",
  "#AFB4CA",
  "#CAB1F5",
  "#E9D8FA",
  // Rose
  "#50263B",
  "#93466E",
  "#D65C9A",
  "#F69AC3",
  "#FBD0EA",
  "#FFE8F4",
  // Bois
  "#332218",
  "#573529",
  "#744E29",
  "#A16E3F",
  "#BE9651",
  "#EEBC89",
  // Pierre chaude
  "#4C3E31",
  "#716346",
  "#9F9270",
  "#B8BA92",
  "#E2D7BB",
  "#F5EEDC",
  // Peau et creme
  "#56352C",
  "#856357",
  "#AF7659",
  "#D6A17E",
  "#FFCCB7",
  "#FAE8DA"
];

export const createCosyRpgV2Palette = function (): Palette {
  return new Palette(
    COSYRPG_V2_PALETTE_ID,
    "CosyRPG V2",
    COSYRPG_V2_COLORS.slice()
  );
};
