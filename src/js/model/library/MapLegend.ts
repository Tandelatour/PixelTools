/**
 * What a color means on a map: the grounds say what the land is, the places
 * mark where something happens. The user draws freely over them, details
 * included; the drawing is then interpreted to build the map of the game. The
 * colors come from the CosyRPG V4 palette. scripts/game-maps.js reads this
 * list to draw the models, one pixel per tile.
 */
export type MapColor = { name: string; color: string };

export const MAP_GROUNDS: MapColor[] = [
  { name: "Mer", color: "#1A5CDF" },
  { name: "Rivière, lac", color: "#0CA5CB" },
  { name: "Plage", color: "#EACE80" },
  { name: "Herbe", color: "#5CC926" },
  { name: "Forêt", color: "#05614A" },
  { name: "Falaise", color: "#5B6B7F" },
  { name: "Chemin", color: "#DC9757" },
  { name: "Pavés", color: "#ACBFD1" },
  { name: "Champ", color: "#764F01" },
  { name: "Pont", color: "#82420F" }
];

export const MAP_PLACES: MapColor[] = [
  { name: "Départ", color: "#FFFFFF" },
  { name: "Camp du guide", color: "#FFD03F" },
  { name: "Établi", color: "#FE881A" },
  { name: "Ressources", color: "#AAE851" },
  { name: "Chien", color: "#E2051A" },
  { name: "Petit monstre", color: "#9B002A" },
  { name: "Coin secret", color: "#C7037E" },
  { name: "Passage caché", color: "#FFA4BF" },
  { name: "Pierre gravée", color: "#CFA9FF" },
  { name: "Sortie", color: "#030408" },
  { name: "Autre lieu", color: "#744DC2" }
];
