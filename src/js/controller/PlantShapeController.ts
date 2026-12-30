import { Events } from "@/Events";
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
    | "PLANT_PATTERN_SIZE"
    | "PLANT_PATTERN_COLORS"
    | "PLANT_PATTERN_DENSITY";
  /** The mode where it is useful, both when missing. */
  mode?: "pattern" | "single";
  isRow?: boolean;
  choices: Choice[];
};

const MODES: ChoiceGroup = {
  key: "PLANT_SHAPE_MODE",
  choices: [
    { value: "pattern", label: "Pattern", help: "Scatter many shapes" },
    { value: "single", label: "One shape", help: "Draw one shape by dragging" }
  ]
};

const OPTIONS: ChoiceGroup[] = [
  {
    key: "PLANT_PATTERN_SIZE",
    mode: "pattern",
    isRow: true,
    choices: [4, 6, 9, 14].map((size) => ({
      value: String(size),
      label: String(size),
      help: "Size of the shapes, in pixels"
    }))
  },
  {
    key: "PLANT_PATTERN_DENSITY",
    mode: "pattern",
    choices: [
      { value: "dense", label: "Dense", help: "One foliage with a volume" },
      { value: "sparse", label: "Sparse", help: "Separate shapes" }
    ]
  },
  {
    key: "PLANT_PATTERN_COLORS",
    mode: "pattern",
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
    mode: "single",
    choices: [
      { value: "shaded", label: "Shaded" },
      { value: "filled", label: "Filled" },
      { value: "contour", label: "Contour" }
    ]
  }
];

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
    if (group.mode) {
      element.classList.add(group.mode + "-only");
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
      UserSettings.set(
        key,
        key === UserSettings.PLANT_PATTERN_SIZE ? Number(value) : value
      );
    }
    this.updateSelection_();
  }

  onToolSelected_(_event: JQueryEvent, tool: BaseTool): void {
    this.container?.classList.toggle("visible", tool instanceof PlantShapeTool);
  }

  updateSelection_(): void {
    const shape = UserSettings.get(UserSettings.PLANT_SHAPE);
    this.container?.classList.toggle(
      "is-pattern",
      UserSettings.get(UserSettings.PLANT_SHAPE_MODE) === "pattern"
    );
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
