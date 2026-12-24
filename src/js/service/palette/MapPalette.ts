import { Palette } from "@/model/Palette";
import { MAP_GROUNDS, MAP_PLACES } from "@/model/library/MapLegend";

/** The colors of the maps, one per kind of tile, then one per place. */
export const MAP_PALETTE_ID = "__cosyrpg-map";

export const createMapPalette = function (): Palette {
  return new Palette(
    MAP_PALETTE_ID,
    "CosyRPG – carte",
    [...MAP_GROUNDS, ...MAP_PLACES].map(({ color }) => color)
  );
};
