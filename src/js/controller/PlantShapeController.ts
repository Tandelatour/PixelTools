import { Events } from "@/Events";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import type { BaseTool } from "@/tools/drawing/BaseTool";
import {
  type PlantShapeStyle,
  PlantShapeTool
} from "@/tools/drawing/PlantShapeTool";
import { I18n } from "@/i18n/I18n";
import { Dom } from "@/utils/Dom";
import {
  PLANT_SHAPES,
  type PlantShapeInfo,
  getPlantShapePixels
} from "@/utils/PlantShapes";
import { UserSettings } from "@/utils/UserSettings";

const STYLES: { id: PlantShapeStyle; label: string }[] = [
  { id: "shaded", label: "Shaded" },
  { id: "filled", label: "Filled" },
  { id: "contour", label: "Contour" }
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
    const styles = document.createElement("div");
    styles.className = "plant-shape-styles";
    STYLES.forEach((style) => {
      const button = this.createButton_("plant-shape-style", style.label);
      button.dataset.plantStyle = style.id;
      button.textContent = I18n.t(style.label);
      styles.appendChild(button);
    });
    container.append(shapes, styles);

    container.addEventListener("click", this.onClick_.bind(this));
    $.subscribe(Events.TOOL_SELECTED, this.onToolSelected_.bind(this));
    this.updateSelection_();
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
    const style = STYLES.find(({ id }) => id === button?.dataset.plantStyle);
    if (shape) {
      UserSettings.set(UserSettings.PLANT_SHAPE, shape.id);
    } else if (style) {
      UserSettings.set(UserSettings.PLANT_SHAPE_STYLE, style.id);
    }
    this.updateSelection_();
  }

  onToolSelected_(_event: JQueryEvent, tool: BaseTool): void {
    this.container?.classList.toggle("visible", tool instanceof PlantShapeTool);
  }

  updateSelection_(): void {
    const shape = UserSettings.get(UserSettings.PLANT_SHAPE);
    const style = UserSettings.get(UserSettings.PLANT_SHAPE_STYLE);
    this.container
      ?.querySelectorAll<HTMLElement>("button")
      .forEach((button) => {
        const isSelected =
          button.dataset.plantShape === shape ||
          button.dataset.plantStyle === style;
        button.classList.toggle("selected", isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
      });
  }
}
