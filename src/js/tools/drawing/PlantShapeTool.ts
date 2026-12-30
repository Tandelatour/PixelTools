import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import { type ShadeTones, getShadeTones } from "@/service/palette/ShadeTones";
import {
  PLANT_SHAPES,
  type PlantShapeId,
  type ShapeDrag,
  type ShapeTone,
  getPlantShapePixels,
  getShapeContour
} from "@/utils/PlantShapes";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { BaseTool } from "./BaseTool";

export type PlantShapeStyle = "shaded" | "filled" | "contour";

type PlantShapeColors = Record<ShapeTone, string>;

export type PlantShapeReplayData = {
  shape: PlantShapeId;
  style: PlantShapeStyle;
  drag: ShapeDrag;
  thickness: number;
  seed: number;
  colors: PlantShapeColors;
};

/** Draws a leaf, a flower, foliage... sized and turned by the drag. */
export class PlantShapeTool extends BaseTool {
  startCol = 0;
  startRow = 0;
  /** Changes after each shape, so that two bushes in a row are different. */
  seed = 1;

  constructor() {
    super();
    this.toolId = "tool-plant-shape";
    this.helpText = "Plant shapes";
    this.shortcut = Shortcuts.TOOL.PLANT_SHAPE;
    this.tooltipDescriptors = [
      { description: "Drag a leaf or a stem from its base to its tip" },
      { key: "shift", description: "Steps of 45°, or 1 to 1 ratio" }
    ];
  }

  getShape(): PlantShapeId {
    const id = UserSettings.get(UserSettings.PLANT_SHAPE);
    return PLANT_SHAPES.some((shape) => shape.id === id) ? id : "leaf";
  }

  /** The pen size is the thickness of the stems. */
  supportsDynamicPenSize(): boolean {
    return ["stem", "branch"].includes(this.getShape());
  }

  supportsPenShape(): boolean {
    return false;
  }

  /**
   * @override
   */
  applyToolAt(col: number, row: number, _frame: Frame, overlay: Frame): void {
    $.publish(Events.DRAG_START, [col, row]);
    this.startCol = col;
    this.startRow = row;
    this.preview_(col, row, overlay);
  }

  moveToolAt(
    col: number,
    row: number,
    _frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    const end = this.getEnd_(col, row, event);
    $.publish(Events.CURSOR_MOVED, [end.col, end.row]);
    this.preview_(end.col, end.row, overlay);
  }

  /**
   * @override
   */
  releaseToolAt(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    overlay.clear();
    const end = this.getEnd_(col, row, event);
    const data = this.getData_(end.col, end.row);
    this.draw_(frame, data);
    this.seed++;
    $.publish(Events.DRAG_END);
    this.raiseSaveStateEvent(data);
  }

  replay(frame: Frame, replayData: PlantShapeReplayData): void {
    this.draw_(frame, replayData);
  }

  preview_(col: number, row: number, overlay: Frame): void {
    overlay.clear();
    const data = this.getData_(col, row);
    if (data.colors.base === Constants.TRANSPARENT_COLOR) {
      data.colors = this.getFlatColors_(Constants.SELECTION_TRANSPARENT_COLOR);
    }
    this.draw_(overlay, data);
  }

  getData_(col: number, row: number): PlantShapeReplayData {
    const style = UserSettings.get(UserSettings.PLANT_SHAPE_STYLE);
    return {
      shape: this.getShape(),
      style,
      drag: { x0: this.startCol, y0: this.startRow, x1: col, y1: row },
      thickness: assertInitialized(
        app.penSizeService,
        "penSizeService"
      ).getPenSize(),
      seed: this.seed,
      colors: this.getColors_(style)
    };
  }

  getFlatColors_(color: string): PlantShapeColors {
    return {
      outline: color,
      dark: color,
      base: color,
      light: color,
      accent: color
    };
  }

  getColors_(style: PlantShapeStyle): PlantShapeColors {
    const color = this.getToolColor();
    if (color === Constants.TRANSPARENT_COLOR || style === "contour") {
      return this.getFlatColors_(color);
    }
    const colors: ShadeTones =
      style === "shaded" ? getShadeTones(color) : this.getFlatColors_(color);
    const otherColor = this.getOtherColor_(color);
    return {
      ...colors,
      accent:
        otherColor === Constants.TRANSPARENT_COLOR ? colors.outline : otherColor
    };
  }

  /** The color of the other mouse button, for hearts and trunks. */
  getOtherColor_(color: string): string {
    const service = assertInitialized(
      app.selectedColorsService,
      "selectedColorsService"
    );
    const primary = service.getPrimaryColor();
    return primary === color ? service.getSecondaryColor() : primary;
  }

  draw_(frame: Frame, data: PlantShapeReplayData): void {
    let pixels = getPlantShapePixels(
      data.shape,
      data.drag,
      data.thickness,
      data.seed
    );
    if (data.style === "contour") {
      pixels = getShapeContour(pixels);
    }
    pixels.forEach(({ x, y, tone }) => {
      frame.setPixel(x, y, data.colors[tone]);
    });
  }

  /** With shift: a multiple of 45° for a leaf or stem, a square for a box. */
  getEnd_(
    col: number,
    row: number,
    event: MouseEvent
  ): { col: number; row: number } {
    if (!event.shiftKey) {
      return { col, row };
    }
    const dx = col - this.startCol;
    const dy = row - this.startRow;
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    const shape = this.getShape();
    const isAlong = PLANT_SHAPES.some((s) => s.id === shape && s.isAlong);
    if (!isAlong) {
      return {
        col: this.startCol + (dx < 0 ? -size : size),
        row: this.startRow + (dy < 0 ? -size : size)
      };
    }
    const step = Math.PI / 4;
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;
    return {
      col: this.startCol + Math.round(Math.cos(angle)) * size,
      row: this.startRow + Math.round(Math.sin(angle)) * size
    };
  }
}
