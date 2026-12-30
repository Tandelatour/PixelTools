import { Descriptor } from "@/model/piskel/Descriptor";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import { Piskel } from "@/model/Piskel";
import {
  type PlantKind,
  type PlantMaterial,
  type PlantPixel,
  buildPlant
} from "@/model/plant/PlantBuilder";
import { COSYRPG_V4_COLORS } from "@/service/palette/CosyRpgPaletteV4";

/** What the plant creator can choose, and how a choice becomes a sprite. */

export type PlantColor = { id: string; label: string; colors: string[] };

const getRamp = (first: string): string[] => {
  const start = COSYRPG_V4_COLORS.indexOf(first);
  return COSYRPG_V4_COLORS.slice(start, start + 6);
};

const RAMPS = {
  tender: getRamp("#01390D"),
  meadow: getRamp("#01371D"),
  sage: getRamp("#013124"),
  forest: getRamp("#01322A"),
  olive: getRamp("#213600"),
  teal: getRamp("#012E2F"),
  blue: getRamp("#1E0268"),
  violet: getRamp("#220E5B"),
  red: getRamp("#53001E"),
  orange: getRamp("#531401"),
  gold: getRamp("#452700"),
  wood: getRamp("#4B1A01"),
  gray: getRamp("#322421"),
  stone: getRamp("#030408")
};
const PINK = getRamp("#45003D");
const WHITE = [
  "#3A4355",
  "#8494A9",
  "#ACBFD1",
  "#FFFFFF",
  "#FFFFFF",
  "#FFFFFF"
];

export const LEAF_COLORS: PlantColor[] = [
  { id: "tender", label: "Tender green", colors: RAMPS.tender },
  { id: "meadow", label: "Meadow green", colors: RAMPS.meadow },
  { id: "sage", label: "Sage green", colors: RAMPS.sage },
  { id: "forest", label: "Forest green", colors: RAMPS.forest },
  { id: "olive", label: "Olive", colors: RAMPS.olive },
  { id: "teal", label: "Turquoise", colors: RAMPS.teal },
  { id: "gold", label: "Gold", colors: RAMPS.gold },
  { id: "orange", label: "Orange", colors: RAMPS.orange },
  { id: "red", label: "Bright red", colors: RAMPS.red },
  { id: "pink", label: "Pink", colors: PINK },
  {
    id: "blossom",
    label: "Pale pink",
    colors: ["#810261", "#FF42A9", "#FFA4BF", "#FED9E0", "#FFFFFF", "#FFFFFF"]
  },
  { id: "violet", label: "Violet", colors: RAMPS.violet }
];

export const BARK_COLORS: PlantColor[] = [
  { id: "wood", label: "Wood", colors: RAMPS.wood },
  { id: "gray", label: "Gray", colors: RAMPS.gray },
  {
    id: "birch",
    label: "White",
    colors: ["#322421", "#B09A8F", "#D5C4B6", "#EFE3D9", "#EFE3D9", "#EFE3D9"]
  },
  { id: "dark", label: "Dark", colors: RAMPS.stone }
];

export const DETAIL_COLORS: PlantColor[] = [
  { id: "red", label: "Bright red", colors: RAMPS.red },
  { id: "orange", label: "Orange", colors: RAMPS.orange },
  { id: "gold", label: "Gold", colors: RAMPS.gold },
  { id: "pink", label: "Pink", colors: PINK },
  { id: "violet", label: "Violet", colors: RAMPS.violet },
  { id: "blue", label: "Blue", colors: RAMPS.blue },
  { id: "white", label: "White", colors: WHITE }
];

type Choice = { id: string; label: string };

export const DETAIL_AMOUNTS: (Choice & { value: number })[] = [
  { id: "none", label: "None", value: 0 },
  { id: "few", label: "A few", value: 0.2 },
  { id: "many", label: "Many", value: 0.9 }
];

export const PLANT_SIZES: Choice[] = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" }
];

type Size = [width: number, height: number];
const TREE_SIZES: Size[] = [
  [32, 48],
  [64, 64],
  [96, 96]
];
const BUSH_SIZES: Size[] = [
  [32, 32],
  [48, 48],
  [64, 64]
];
const HEDGE_SIZES: Size[] = [
  [48, 32],
  [64, 32],
  [96, 48]
];

export type PlantState = {
  model: string;
  leaf: string;
  bark: string;
  amount: string;
  detail: string;
  size: string;
  shadow: string;
  seed: number;
};

export type PlantModel = {
  id: string;
  label: string;
  kind: PlantKind;
  leaf: string;
  bark: string;
  amount: string;
  detail: string;
  seed: number;
};

const createModel = (
  id: string,
  label: string,
  kind: PlantKind,
  leaf: string,
  seed: number,
  options: Partial<PlantModel> = {}
): PlantModel => ({
  id,
  label,
  kind,
  leaf,
  seed,
  bark: "wood",
  amount: "none",
  detail: "red",
  ...options
});

export const PLANT_MODELS: PlantModel[] = [
  createModel("oak", "Oak", "oak", "tender", 1),
  createModel("apple", "Apple tree", "round", "meadow", 2, { amount: "many" }),
  createModel("cherry", "Cherry blossom", "round", "blossom", 12),
  createModel("birch", "Birch", "birch", "tender", 3, { bark: "birch" }),
  createModel("willow", "Willow", "willow", "sage", 4),
  createModel("fir", "Fir tree", "fir", "forest", 5),
  createModel("poplar", "Poplar", "poplar", "meadow", 6),
  createModel("autumn", "Autumn tree", "oak", "orange", 11),
  createModel("bush", "Bush", "bush", "meadow", 7),
  createModel("flowers", "Flowering bush", "bush", "forest", 8, {
    amount: "many",
    detail: "pink"
  }),
  createModel("hedge", "Hedge", "hedge", "tender", 9, { amount: "few" })
];

export const getModel = (id: string): PlantModel =>
  PLANT_MODELS.find((model) => model.id === id) || PLANT_MODELS[0];

export const DEFAULT_PLANT: PlantState = {
  ...pickModel({ size: "medium", shadow: "yes" }, PLANT_MODELS[0])
};

/** A model brings its own colors; the size and the shadow stay. */
export function pickModel(
  { size, shadow }: { size: string; shadow: string },
  model: PlantModel
): PlantState {
  const { id, leaf, bark, amount, detail, seed } = model;
  return { model: id, leaf, bark, amount, detail, seed, size, shadow };
}

const has = (choices: { id: string }[], id: unknown): boolean =>
  choices.some((choice) => choice.id === id);

/** Replaces what is missing or unknown in a saved plant. */
export function fixPlant(saved: Partial<PlantState>): PlantState {
  const model = getModel(saved.model || "");
  const state = { ...pickModel(DEFAULT_PLANT, model), ...saved };
  return {
    model: model.id,
    leaf: has(LEAF_COLORS, state.leaf) ? state.leaf : model.leaf,
    bark: has(BARK_COLORS, state.bark) ? state.bark : model.bark,
    amount: has(DETAIL_AMOUNTS, state.amount) ? state.amount : model.amount,
    detail: has(DETAIL_COLORS, state.detail) ? state.detail : model.detail,
    size: has(PLANT_SIZES, state.size) ? state.size : DEFAULT_PLANT.size,
    shadow: state.shadow === "no" ? "no" : "yes",
    seed: Number.isInteger(state.seed) ? state.seed : model.seed
  };
}

export function getPlantSize(state: PlantState): Size {
  const { kind } = getModel(state.model);
  const sizes =
    kind === "bush" ? BUSH_SIZES : kind === "hedge" ? HEDGE_SIZES : TREE_SIZES;
  return sizes[
    Math.max(
      0,
      PLANT_SIZES.findIndex((s) => s.id === state.size)
    )
  ];
}

export type ColoredPixel = PlantPixel & { color: string };

export const SHADOW_COLOR = "rgba(3, 4, 8, 0.25)";

export function drawPlant(state: PlantState): ColoredPixel[] {
  const [width, height] = getPlantSize(state);
  const find = (choices: PlantColor[], id: string) =>
    (choices.find((choice) => choice.id === id) || choices[0]).colors;
  const colors: Record<PlantMaterial, string[]> = {
    leaf: find(LEAF_COLORS, state.leaf),
    bark: find(BARK_COLORS, state.bark),
    detail: find(DETAIL_COLORS, state.detail),
    shadow: [SHADOW_COLOR]
  };
  return buildPlant({
    kind: getModel(state.model).kind,
    width,
    height,
    seed: state.seed,
    details: DETAIL_AMOUNTS.find(({ id }) => id === state.amount)?.value || 0,
    hasShadow: state.shadow === "yes"
  }).map((pixel) => ({ ...pixel, color: colors[pixel.material][pixel.shade] }));
}

/** One layer per part, bottom first. */
export function createPlantPiskel(
  state: PlantState,
  name: string,
  layerNames: Record<PlantMaterial, string>
): Piskel {
  const [width, height] = getPlantSize(state);
  const pixels = drawPlant(state);
  const piskel = new Piskel(width, height, 12, new Descriptor(name, ""));
  const materials: PlantMaterial[] = ["shadow", "leaf", "bark", "detail"];
  materials.forEach((material) => {
    const own = pixels.filter((pixel) => pixel.material === material);
    if (!own.length) {
      return;
    }
    const frame = new Frame(width, height);
    own.forEach(({ x, y, color }) => frame.setPixel(x, y, color));
    const layer = new Layer(layerNames[material]);
    layer.addFrame(frame);
    piskel.addLayer(layer);
  });
  return piskel;
}
