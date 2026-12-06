import { Constants } from "@/Constants";
import { I18n } from "@/i18n/I18n";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { UserSettings } from "@/utils/UserSettings";
import { Descriptor } from "./Descriptor";

/**
 * A ready-made sprite size for a game built on 32px tiles. The grid spacing is
 * chosen so its lines show useful subdivisions: half a tile on small sprites,
 * whole tiles on big ones.
 */
export type SpritePreset = {
  id: string;
  /** English label, translated with I18n. */
  label: string;
  width: number;
  height: number;
  gridSpacing: number;
  /** English layer names, translated with I18n, bottom layer first. */
  layers: string[];
  /** Palette selected when a new sprite is created from this preset. */
  palette?: string;
};

export const SPRITE_PRESETS: SpritePreset[] = [
  {
    id: "item",
    label: "Small item",
    width: 16,
    height: 16,
    gridSpacing: 8,
    layers: ["Item", "Outline"]
  },
  {
    id: "tile",
    label: "Tile",
    width: 32,
    height: 32,
    gridSpacing: 16,
    layers: ["Base", "Details"]
  },
  {
    id: "icon",
    label: "UI icon",
    width: 32,
    height: 32,
    gridSpacing: 8,
    layers: ["Icon", "Outline"]
  },
  {
    id: "character",
    label: "Character",
    width: 32,
    height: 48,
    gridSpacing: 16,
    layers: ["Body", "Clothes", "Hair", "Details", "Outline"],
    palette: "__character-2d"
  },
  {
    id: "tree",
    label: "Tree / big prop",
    width: 64,
    height: 96,
    gridSpacing: 32,
    layers: ["Shadow", "Trunk", "Foliage", "Outline"]
  },
  {
    id: "building",
    label: "Building",
    width: 96,
    height: 96,
    gridSpacing: 32,
    layers: ["Walls", "Roof", "Details"]
  }
];

export const SpritePresets = {
  /** "light-gray" in the grid preferences. */
  GRID_COLOR: "#C2C3C7",

  get(id: string): SpritePreset | undefined {
    return SPRITE_PRESETS.find((preset) => preset.id === id);
  },

  /** "Character (32×48)", in the current language. */
  getDisplayLabel(preset: SpritePreset): string {
    return `${I18n.t(preset.label)} (${preset.width}×${preset.height})`;
  },

  /** A new sprite at the preset's size, with its layers and one empty frame. */
  createPiskel(preset: SpritePreset): Piskel {
    const piskel = new Piskel(
      preset.width,
      preset.height,
      Constants.DEFAULT.FPS,
      new Descriptor(I18n.t(preset.label), "")
    );

    preset.layers.forEach((layerName) => {
      const layer = new Layer(I18n.t(layerName));
      layer.addFrame(new Frame(preset.width, preset.height));
      piskel.addLayer(layer);
    });

    return piskel;
  },

  /**
   * Turn the grid on with the preset's spacing. The default grid color is
   * transparent, so it gets a visible one unless the user picked a color.
   */
  applyGrid(preset: SpritePreset): void {
    if (
      UserSettings.get(UserSettings.GRID_COLOR) === Constants.TRANSPARENT_COLOR
    ) {
      UserSettings.set(UserSettings.GRID_COLOR, SpritePresets.GRID_COLOR);
    }
    UserSettings.set(UserSettings.GRID_SPACING, preset.gridSpacing);
    UserSettings.set(UserSettings.GRID_ENABLED, true);
  }
};
