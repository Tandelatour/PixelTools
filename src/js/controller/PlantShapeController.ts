import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import type { BaseTool } from "@/tools/drawing/BaseTool";
import { PlantShapeTool } from "@/tools/drawing/PlantShapeTool";
import { I18n } from "@/i18n/I18n";
import { Dom } from "@/utils/Dom";
import {
  PLANT_SHAPES,
  type PlantShapeInfo,
  getPlantShapePixels
} from "@/utils/PlantShapes";
import { UserSettings } from "@/utils/UserSettings";

type Choice = { value: string; label: string; help?: string };
type ChoiceGroup = {
  key:
    | "PLANT_SHAPE_MODE"
    | "PLANT_SHAPE_STYLE"
    | "PLANT_BRANCH_WIDTH"
    | "PLANT_FILL_MATERIAL"
    | "PLANT_DEPTH"
    | "PLANT_SHADE_COUNT"
    | "PLANT_PATTERN_SIZE"
    | "PLANT_PATTERN_COLORS"
    | "PLANT_PATTERN_DENSITY";
  /** The modes where it is useful, all of them when missing. */
  modes?: string[];
  isRow?: boolean;
  choices: Choice[];
};

const MODES: ChoiceGroup = {
  key: "PLANT_SHAPE_MODE",
  choices: [
    {
      value: "branch",
      label: "Branch",
      help: "A line becomes a trunk, a branch or a root"
    },
    {
      value: "pattern",
      label: "Leaves",
      help: "The brush lays leaves with light and shadow"
    },
    {
      value: "fill",
      label: "Fill",
      help: "Draw a contour: it gets filled with foliage or wood"
    },
    { value: "single", label: "One shape", help: "Draw one shape by dragging" }
  ]
};

const createSizes = (sizes: number[], help: string): Choice[] =>
  sizes.map((size) => ({ value: String(size), label: String(size), help }));

const OPTIONS: ChoiceGroup[] = [
  {
    key: "PLANT_FILL_MATERIAL",
    modes: ["fill"],
    choices: [
      { value: "masses", label: "Foliage", help: "Crown of a tree, or bush" },
      { value: "leaves", label: "Leaves", help: "Leaves one by one" },
      { value: "grass", label: "Grass", help: "Tuft of wide blades" },
      { value: "wood", label: "Wood", help: "Bark, for a trunk or a stump" },
      { value: "rock", label: "Rock", help: "Stone with flat facets" }
    ]
  },
  {
    key: "PLANT_SHADE_COUNT",
    modes: ["fill-masses"],
    isRow: true,
    choices: createSizes([3, 4, 5, 6], "Number of shades: more is softer")
  },
  {
    key: "PLANT_BRANCH_WIDTH",
    modes: ["branch"],
    isRow: true,
    choices: createSizes([3, 6, 9, 14], "Width of the branch, in pixels")
  },
  {
    key: "PLANT_PATTERN_SIZE",
    modes: ["pattern", "fill-leaves"],
    isRow: true,
    choices: createSizes([4, 6, 9, 14], "Size of the shapes, in pixels")
  },
  {
    key: "PLANT_DEPTH",
    modes: ["pattern", "fill-masses", "fill-leaves", "fill-grass"],
    choices: [
      { value: "front", label: "In front", help: "Covers the drawing" },
      { value: "behind", label: "Behind", help: "Goes behind the drawing" }
    ]
  },
  {
    key: "PLANT_PATTERN_DENSITY",
    modes: ["pattern"],
    choices: [
      { value: "dense", label: "Dense", help: "One foliage with a volume" },
      { value: "sparse", label: "Sparse", help: "Separate shapes" }
    ]
  },
  {
    key: "PLANT_PATTERN_COLORS",
    modes: ["pattern", "fill-leaves"],
    choices: [
      {
        value: "shades",
        label: "Shades",
        help: "Shades of the current color"
      },
      {
        value: "mixed",
        label: "2 colors",
        help: "Shades of the primary and secondary colors"
      }
    ]
  },
  {
    key: "PLANT_SHAPE_STYLE",
    modes: ["single"],
    choices: [
      { value: "shaded", label: "Shaded" },
      { value: "filled", label: "Filled" },
      { value: "contour", label: "Contour" }
    ]
  }
];

type ColorKey = "PLANT_WOOD_COLOR" | "PLANT_LEAF_COLOR" | "PLANT_ROCK_COLOR";

const THUMBNAIL_SIZE = 16;
const THUMBNAIL_COLORS = {
  outline: "#1f5a44",
  dark: "#2f8a4c",
  base: "#5cb84f",
  light: "#a5de62",
  accent: "#f5c04a"
};

/** The choice of a shape and a style, shown while the plant tool is active. */
export class PlantShapeController {
  container: HTMLElement | undefined;

  init(): void {
    const container = Dom.getElement<HTMLElement>("#plant-shape-picker");
    this.container = container;
    const shapes = document.createElement("div");
    shapes.className = "plant-shape-list";
    shapes.dataset.modes = "pattern single";
    PLANT_SHAPES.forEach((shape) => {
      const button = this.createButton_("plant-shape-option", shape.label);
      button.dataset.plantShape = shape.id;
      button.appendChild(this.createThumbnail_(shape));
      shapes.appendChild(button);
    });
    container.append(
      this.createGroup_(MODES),
      shapes,
      ...OPTIONS.map((group) => this.createGroup_(group))
    );

    container.addEventListener("click", this.onClick_.bind(this));
    $.subscribe(Events.TOOL_SELECTED, this.onToolSelected_.bind(this));
    this.updateSelection_();
  }

  createGroup_(group: ChoiceGroup): HTMLElement {
    const element = document.createElement("div");
    element.className = "plant-shape-group";
    element.classList.toggle("plant-shape-row", !!group.isRow);
    if (group.modes) {
      element.dataset.modes = group.modes.join(" ");
    }
    group.choices.forEach(({ value, label, help }) => {
      const button = this.createButton_("plant-shape-choice", help || label);
      button.dataset.settingKey = group.key;
      button.dataset.settingValue = value;
      button.textContent = I18n.t(label);
      element.appendChild(button);
    });
    return element;
  }

  createButton_(className: string, label: string): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.title = I18n.t(label);
    button.setAttribute("aria-label", I18n.t(label));
    return button;
  }

  createThumbnail_(shape: PlantShapeInfo): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = THUMBNAIL_SIZE;
    canvas.height = THUMBNAIL_SIZE;
    const context = canvas.getContext("2d");
    const last = THUMBNAIL_SIZE - 1;
    // Leaves and stems lean to the right, the others fill the thumbnail.
    const drag = shape.isAlong
      ? { x0: 2, y0: last - 1, x1: last - 2, y1: 2 }
      : { x0: 0, y0: 1, x1: last - 1, y1: last };
    if (context) {
      const thickness = shape.id === "stem" ? 2 : 1;
      getPlantShapePixels(shape.id, drag, thickness, 1).forEach((pixel) => {
        context.fillStyle = THUMBNAIL_COLORS[pixel.tone];
        context.fillRect(pixel.x, pixel.y, 1, 1);
      });
    }
    return canvas;
  }

  onClick_(evt: Event): void {
    const button = (evt.target as HTMLElement).closest("button");
    // Without focus, the keys keep driving the editor.
    button?.blur();
    const shape = PLANT_SHAPES.find(
      ({ id }) => id === button?.dataset.plantShape
    );
    if (shape) {
      UserSettings.set(UserSettings.PLANT_SHAPE, shape.id);
    }
    const key = button?.dataset.settingKey;
    const value = button?.dataset.settingValue;
    if (key && value) {
      const before = this.getColorKey_();
      const isSize = /SIZE|WIDTH|COUNT/.test(key);
      UserSettings.set(key, isSize ? Number(value) : value);
      this.swapColor_(before, this.getColorKey_());
    }
    this.updateSelection_();
  }

  /** Wood, foliage and rock each keep their own color. */
  getColorKey_(): ColorKey {
    const mode = UserSettings.get(UserSettings.PLANT_SHAPE_MODE);
    const material = UserSettings.get(UserSettings.PLANT_FILL_MATERIAL);
    if (mode === "branch" || (mode === "fill" && material === "wood")) {
      return UserSettings.PLANT_WOOD_COLOR;
    }
    return mode === "fill" && material === "rock"
      ? UserSettings.PLANT_ROCK_COLOR
      : UserSettings.PLANT_LEAF_COLOR;
  }

  swapColor_(before: ColorKey, after: ColorKey): void {
    const color = app.selectedColorsService?.getPrimaryColor();
    if (before !== after && color) {
      if (color !== Constants.TRANSPARENT_COLOR) {
        UserSettings.set(before, color);
      }
      $.publish(Events.SELECT_PRIMARY_COLOR, [UserSettings.get(after)]);
    }
  }

  onToolSelected_(_event: JQueryEvent, tool: BaseTool): void {
    const isActive = tool instanceof PlantShapeTool;
    this.container?.classList.toggle("visible", isActive);
    // Nobody wants a black tree: start with the color of the wood or leaves.
    const color = app.selectedColorsService?.getPrimaryColor();
    if (isActive && color === Constants.DEFAULT_PEN_COLOR) {
      $.publish(Events.SELECT_PRIMARY_COLOR, [
        UserSettings.get(this.getColorKey_())
      ]);
    }
  }

  updateSelection_(): void {
    const shape = UserSettings.get(UserSettings.PLANT_SHAPE);
    const mode = UserSettings.get(UserSettings.PLANT_SHAPE_MODE);
    const material = UserSettings.get(UserSettings.PLANT_FILL_MATERIAL);
    this.container
      ?.querySelectorAll<HTMLElement>("[data-modes]")
      .forEach((element) => {
        const modes = (element.dataset.modes || "").split(" ");
        element.hidden =
          !modes.includes(mode) && !modes.includes(`${mode}-${material}`);
      });
    this.container
      ?.querySelectorAll<HTMLElement>("button")
      .forEach((button) => {
        const { plantShape, settingKey, settingValue } = button.dataset;
        const isSelected = settingKey
          ? String(UserSettings.get(settingKey)) === settingValue
          : plantShape === shape;
        button.classList.toggle("selected", isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
      });
  }
}
