import { Constants } from "@/Constants";
import { I18n } from "@/i18n/I18n";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import { COSYRPG_V2_PALETTE_ID } from "@/service/palette/CosyRpgPaletteV2";
import type { Guide } from "@/utils/GuideUtils";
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
  /**
   * Palette selected when a new sprite is created from this preset. Its first
   * color becomes the primary color.
   */
  palette?: string;
  /**
   * Size of the creature inside the canvas, framed by guides: centered
   * horizontally, standing near the bottom. See SpritePresets.getGuides.
   */
  visible?: { width: number; height: number };
};

const HUMANOID_LAYERS = ["Body", "Clothes", "Hair", "Details", "Outline"];
const ANIMAL_LAYERS = ["Body", "Details", "Outline"];

const creature = function (
  id: string,
  label: string,
  size: [number, number],
  visible: [number, number],
  humanoid: boolean
): SpritePreset {
  return {
    id,
    label,
    width: size[0],
    height: size[1],
    gridSpacing: size[0] / 2,
    layers: humanoid ? HUMANOID_LAYERS : ANIMAL_LAYERS,
    palette: humanoid ? COSYRPG_V2_PALETTE_ID : undefined,
    visible: { width: visible[0], height: visible[1] }
  };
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
    palette: COSYRPG_V2_PALETTE_ID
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
  },
  creature("cat", "Cat", [32, 32], [24, 20], false),
  creature("dog", "Dog", [32, 32], [30, 26], false),
  creature("horse", "Horse", [64, 64], [60, 56], false),
  creature("goblin", "Goblin", [32, 32], [24, 30], true),
  creature("dwarf", "Dwarf", [32, 48], [30, 36], true),
  creature("human", "Human", [32, 48], [28, 44], true),
  creature("elf", "Elf", [32, 48], [26, 48], true),
  creature("ogre", "Ogre", [64, 64], [56, 60], true)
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
    piskel.guides = SpritePresets.getGuides(preset);

    return piskel;
  },

  /**
   * Guides around the visible area of a creature preset. The area is centered
   * horizontally and stands on the bottom of the canvas, with the same margin
   * as on the sides when the height allows it. Guides that would sit on an
   * edge of the canvas are left out.
   */
  getGuides(preset: SpritePreset): Guide[] {
    const visible = preset.visible;
    if (!visible) {
      return [];
    }
    const side = (preset.width - visible.width) / 2;
    const bottom = Math.min(side, preset.height - visible.height);
    const guides: Guide[] = [
      { orientation: "vertical", position: side },
      { orientation: "vertical", position: side + visible.width },
      {
        orientation: "horizontal",
        position: preset.height - bottom - visible.height
      },
      { orientation: "horizontal", position: preset.height - bottom }
    ];
    return guides.filter((guide) => {
      const max =
        guide.orientation === "vertical" ? preset.width : preset.height;
      return guide.position > 0 && guide.position < max;
    });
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
    if (preset.visible) {
      UserSettings.set(UserSettings.GUIDES_ENABLED, true);
    }
  }
};
