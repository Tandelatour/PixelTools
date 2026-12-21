import { Palette } from "@/model/Palette";

/**
 * Version 3 of the CosyRPG palette: 126 colors in 21 ramps of six, from dark
 * to light. Each column has the same lightness in every ramp (OKLab), so a
 * tone step means the same thing whatever the hue. Ramps go grays first,
 * then around the color wheel, then the earthy ramps. It keeps the #030408
 * outline ink and white. It is shown six colors per row, so Palette shade
 * moves along a ramp of six.
 *
 * The id is the one of V2, which V3 replaces, so the palette chosen and its
 * ramp size in the user settings carry over.
 */
export const COSYRPG_V3_PALETTE_ID = "__cosyrpg_v2";

export const COSYRPG_V3_RAMP_SIZE = 6;

export const COSYRPG_V3_COLORS: string[] = [
  // Gris froid
  "#030408",
  "#424951",
  "#646D78",
  "#8A949F",
  "#B4BEC7",
  "#FFFFFF",
  // Gris chaud
  "#342E2A",
  "#5A514B",
  "#80756D",
  "#A79C94",
  "#CEC5BD",
  "#EDE8E3",
  // Rouge
  "#5E0A1B",
  "#9D1E2B",
  "#D63D38",
  "#FE7065",
  "#FFB6A6",
  "#FEE4DC",
  // Orange
  "#592101",
  "#954400",
  "#C76600",
  "#F78D38",
  "#FEC594",
  "#FFE9D5",
  // Jaune or
  "#4B3001",
  "#815B05",
  "#AC8104",
  "#DCA81B",
  "#F4D371",
  "#FEEFB6",
  // Olive et jaune vert
  "#303C01",
  "#5E6A04",
  "#8B9003",
  "#B3B842",
  "#DFDA7E",
  "#F7F1BB",
  // Vert tendre
  "#263D18",
  "#4F6B2E",
  "#779243",
  "#9EBA6B",
  "#CDDD99",
  "#ECF3C9",
  // Vert prairie
  "#004015",
  "#227022",
  "#4D992E",
  "#75C259",
  "#B1E387",
  "#DDF8BF",
  // Vert sauge
  "#24352A",
  "#455D4A",
  "#698369",
  "#8FAB8F",
  "#BDD1B7",
  "#E3EEDE",
  // Vert forêt
  "#063B2C",
  "#1F674B",
  "#429067",
  "#6BB88D",
  "#A4DCB2",
  "#D5F5D9",
  // Turquoise
  "#023734",
  "#046056",
  "#158A77",
  "#4CB29E",
  "#8DD8C0",
  "#CAF4E2",
  // Cyan
  "#013043",
  "#02526B",
  "#087B97",
  "#0DA5CB",
  "#62D0EB",
  "#B6F2FE",
  // Bleu
  "#182653",
  "#244487",
  "#336ABB",
  "#5992E7",
  "#8AC1FE",
  "#D2E8FE",
  // Violet lavande
  "#262647",
  "#464073",
  "#6E61A1",
  "#9487CB",
  "#C3B2EC",
  "#EADFFE",
  // Prune
  "#34233F",
  "#5B3D66",
  "#885D8E",
  "#B083B7",
  "#DAAFD8",
  "#F9DCF4",
  // Rose
  "#49173B",
  "#7C2B5E",
  "#B0477F",
  "#DC6FA7",
  "#FEA3C5",
  "#FFDDE6",
  // Terre
  "#4C2522",
  "#82463C",
  "#B26855",
  "#DD8F7B",
  "#FCBCA4",
  "#FFE5DA",
  // Peau et crème
  "#462A21",
  "#784E3C",
  "#A47157",
  "#CE997D",
  "#EEC3A8",
  "#FFE6D5",
  // Bois
  "#442D1E",
  "#745339",
  "#9E7854",
  "#C8A07A",
  "#E7C9A7",
  "#FAE9D3",
  // Sable
  "#41311A",
  "#6F5935",
  "#968051",
  "#BFA777",
  "#DED0A6",
  "#F4EDD3",
  // Pierre chaude
  "#323225",
  "#5A5744",
  "#827C64",
  "#A9A38B",
  "#D0CBB6",
  "#EEEADE"
];

/**
 * Each color of CosyRPG V2 (96 colors, 16 ramps of six) with its V3
 * replacement, to bring V2 drawings over: the closest color of the same ramp
 * (OKLab, lightness counted twice). V2 lightness was uneven, so two close V2
 * tones can share a V3 one. "Bois" and "Peau et crème", which the character
 * library is drawn with, keep their place in the ramp so hair and skin keep
 * their three tones.
 */
export const COSYRPG_V2_TO_V3: Record<string, string> = {
  "#30343C": "#424951",
  "#626873": "#646D78",
  "#969CA6": "#8A949F",
  "#C9CDD4": "#B4BEC7",
  "#3F120D": "#5E0A1B",
  "#782323": "#9D1E2B",
  "#A22323": "#9D1E2B",
  "#D83C2B": "#D63D38",
  "#F76A48": "#FE7065",
  "#FFA28A": "#FFB6A6",
  "#4E281B": "#592101",
  "#8B432B": "#954400",
  "#CC6125": "#C76600",
  "#F68E2C": "#F78D38",
  "#FEB52A": "#FEC594",
  "#FFD4B7": "#FEC594",
  "#584118": "#4B3001",
  "#A17B3A": "#AC8104",
  "#DAA926": "#DCA81B",
  "#F7B722": "#DCA81B",
  "#FFE56A": "#F4D371",
  "#FCF197": "#FEEFB6",
  "#484427": "#303C01",
  "#7B8717": "#8B9003",
  "#B2BD23": "#B3B842",
  "#C9D332": "#DFDA7E",
  "#F2FA4C": "#F7F1BB",
  "#F8F9A1": "#F7F1BB",
  "#284D22": "#004015",
  "#3C8734": "#4D992E",
  "#50B744": "#75C259",
  "#80DD47": "#B1E387",
  "#ACF389": "#B1E387",
  "#CDF6AA": "#DDF8BF",
  "#0E3425": "#063B2C",
  "#0D5233": "#1F674B",
  "#116F3A": "#1F674B",
  "#4E8A6E": "#429067",
  "#77AD83": "#6BB88D",
  "#A2C08E": "#6BB88D",
  "#213C35": "#24352A",
  "#3B6A58": "#455D4A",
  "#568273": "#698369",
  "#77A99E": "#8FAB8F",
  "#A8D39D": "#BDD1B7",
  "#D4E8C8": "#E3EEDE",
  "#133E3D": "#023734",
  "#376157": "#046056",
  "#4B7E79": "#158A77",
  "#1DA5A1": "#4CB29E",
  "#79EAC1": "#8DD8C0",
  "#BAF7EF": "#CAF4E2",
  "#18506B": "#02526B",
  "#0097C9": "#0DA5CB",
  "#62D8FE": "#62D0EB",
  "#9BE2E6": "#B6F2FE",
  "#BAF1F4": "#B6F2FE",
  "#E5FEFA": "#B6F2FE",
  "#142744": "#182653",
  "#34487D": "#244487",
  "#126CBA": "#336ABB",
  "#0B9AD4": "#5992E7",
  "#71ABC1": "#5992E7",
  "#AEEBEC": "#D2E8FE",
  "#252746": "#262647",
  "#555A8C": "#6E61A1",
  "#8184B9": "#9487CB",
  "#AFB4CA": "#C3B2EC",
  "#CAB1F5": "#C3B2EC",
  "#E9D8FA": "#EADFFE",
  "#50263B": "#49173B",
  "#93466E": "#B0477F",
  "#D65C9A": "#DC6FA7",
  "#F69AC3": "#FEA3C5",
  "#FBD0EA": "#FFDDE6",
  "#FFE8F4": "#FFDDE6",
  "#332218": "#442D1E",
  "#573529": "#745339",
  "#744E29": "#9E7854",
  "#A16E3F": "#C8A07A",
  "#BE9651": "#E7C9A7",
  "#EEBC89": "#FAE9D3",
  "#4C3E31": "#323225",
  "#716346": "#5A5744",
  "#9F9270": "#A9A38B",
  "#B8BA92": "#A9A38B",
  "#E2D7BB": "#D0CBB6",
  "#F5EEDC": "#EEEADE",
  "#56352C": "#462A21",
  "#856357": "#784E3C",
  "#AF7659": "#A47157",
  "#D6A17E": "#CE997D",
  "#FFCCB7": "#EEC3A8",
  "#FAE8DA": "#FFE6D5"
};

export const createCosyRpgV3Palette = function (): Palette {
  return new Palette(
    COSYRPG_V3_PALETTE_ID,
    "CosyRPG V3",
    COSYRPG_V3_COLORS.slice()
  );
};
