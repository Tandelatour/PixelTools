import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import {
  type ShadeTones,
  createShader,
  getShadeTones
} from "@/service/palette/ShadeTones";
import {
  type PatternOptions,
  type PatternPoint,
  addPatternPoints,
  getPatternPixels
} from "@/utils/PlantPattern";
import {
  PLANT_SHAPES,
  type PlantShapeId,
  type ShapeDrag,
  type ShapeTone,
  createRandom,
  getPlantShapePixels,
  getShapeContour
} from "@/utils/PlantShapes";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { BaseTool } from "./BaseTool";

export type PlantShapeStyle = "shaded" | "filled" | "contour";

type PlantShapeColors = Record<ShapeTone, string>;

type DrawnShape = {
  shape: PlantShapeId;
  style: PlantShapeStyle;
  drag: ShapeDrag;
  thickness: number;
  seed: number;
  colors: PlantShapeColors;
};

type DrawnPattern = {
  points: PatternPoint[];
  options: PatternOptions;
  main: string;
  second: string;
};

/** What a gesture drew: one shape, or a pattern. */
export type PlantShapeReplayData = {
  shape?: DrawnShape;
  pattern?: DrawnPattern;
};

/** Distance between two dabs of the brush, relative to the leaf size. */
const PATTERN_STEP = 0.4;

/**
 * Draws a leaf, a flower, foliage... Either one shape, sized and turned by the
 * drag, or a pattern: a foliage of many small ones, in various directions and
 * colors, lit as one volume.
 */
export class PlantShapeTool extends BaseTool {
  startCol = 0;
  startRow = 0;
  /** Changes after each shape, so that two bushes in a row are different. */
  seed = 1;
  /** The pattern being drawn. */
  pattern: DrawnPattern | null = null;
  patternRandom: () => number = Math.random;
  patternCol = 0;
  patternRow = 0;

  constructor() {
    super();
    this.toolId = "tool-plant-shape";
    this.helpText = "Plant shapes";
    this.shortcut = Shortcuts.TOOL.PLANT_SHAPE;
    this.tooltipDescriptors = [
      { description: "Pattern: draw to scatter the shape" },
      { description: "Drag a leaf or a stem from its base to its tip" },
      { key: "shift", description: "Steps of 45°, or 1 to 1 ratio" }
    ];
  }

  getShape(): PlantShapeId {
    const id = UserSettings.get(UserSettings.PLANT_SHAPE);
    return PLANT_SHAPES.some((shape) => shape.id === id) ? id : "leaf";
  }

  isPattern(): boolean {
    return UserSettings.get(UserSettings.PLANT_SHAPE_MODE) === "pattern";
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
    if (this.isPattern()) {
      this.startPattern_(col, row, overlay);
      return;
    }
    this.preview_(col, row, overlay);
  }

  moveToolAt(
    col: number,
    row: number,
    _frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    if (this.isPattern()) {
      $.publish(Events.CURSOR_MOVED, [col, row]);
      this.extendPattern_(col, row, overlay);
      return;
    }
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
    const data: PlantShapeReplayData = this.pattern
      ? { pattern: this.pattern }
      : { shape: this.getData_(end.col, end.row) };
    this.pattern = null;
    this.replay(frame, data);
    this.seed++;
    $.publish(Events.DRAG_END);
    this.raiseSaveStateEvent(data);
  }

  replay(frame: Frame, { shape, pattern }: PlantShapeReplayData): void {
    if (shape) {
      this.draw_(frame, shape);
    }
    if (pattern) {
      this.drawPattern_(frame, pattern);
    }
  }

  startPattern_(col: number, row: number, overlay: Frame): void {
    this.pattern = {
      points: [],
      options: {
        shape: this.getShape(),
        size: UserSettings.get(UserSettings.PLANT_PATTERN_SIZE),
        seed: this.seed,
        isMixed:
          UserSettings.get(UserSettings.PLANT_PATTERN_COLORS) === "mixed",
        isSparse:
          UserSettings.get(UserSettings.PLANT_PATTERN_DENSITY) === "sparse"
      },
      main: this.getToolColor(),
      second: this.getOtherColor_()
    };
    this.patternRandom = createRandom(this.seed);
    this.patternCol = col;
    this.patternRow = row;
    this.dab_(this.pattern);
    this.previewPattern_(this.pattern, overlay);
  }

  /** Dabs the brush at regular steps up to the pointer. */
  extendPattern_(col: number, row: number, overlay: Frame): void {
    const pattern = this.pattern;
    if (!pattern) {
      return;
    }
    const step = Math.max(1, pattern.options.size * PATTERN_STEP);
    const dx = col - this.patternCol;
    const dy = row - this.patternRow;
    const distance = Math.hypot(dx, dy);
    const count = Math.floor(distance / step);
    if (count === 0) {
      return;
    }
    for (let i = 1; i <= count; i++) {
      this.patternCol += (dx / distance) * step;
      this.patternRow += (dy / distance) * step;
      this.dab_(pattern);
    }
    this.previewPattern_(pattern, overlay);
  }

  dab_({ points, options }: DrawnPattern): void {
    const center = { x: this.patternCol, y: this.patternRow };
    addPatternPoints(points, center, options, this.patternRandom);
  }

  previewPattern_(pattern: DrawnPattern, overlay: Frame): void {
    overlay.clear();
    const isErasing = pattern.main === Constants.TRANSPARENT_COLOR;
    this.drawPattern_(
      overlay,
      pattern,
      isErasing ? Constants.SELECTION_TRANSPARENT_COLOR : null
    );
  }

  drawPattern_(
    frame: Frame,
    { points, options, main, second }: DrawnPattern,
    flatColor: string | null = null
  ): void {
    const isErasing = main === Constants.TRANSPARENT_COLOR;
    const flat = flatColor || (isErasing ? main : null);
    const getMain = createShader(main);
    const getSecond =
      second === Constants.TRANSPARENT_COLOR ? getMain : createShader(second);
    getPatternPixels(points, options).forEach(({ x, y, shade, color }) => {
      const getColor = color === "main" ? getMain : getSecond;
      frame.setPixel(x, y, flat || getColor(shade));
    });
  }

  preview_(col: number, row: number, overlay: Frame): void {
    overlay.clear();
    this.draw_(overlay, this.toPreview_(this.getData_(col, row)));
  }

  /** Erasing shows as a light veil. */
  toPreview_(data: DrawnShape): DrawnShape {
    if (data.colors.base !== Constants.TRANSPARENT_COLOR) {
      return data;
    }
    return {
      ...data,
      colors: this.getFlatColors_(Constants.SELECTION_TRANSPARENT_COLOR)
    };
  }

  getData_(col: number, row: number): DrawnShape {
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
    const otherColor = this.getOtherColor_();
    return {
      ...colors,
      accent:
        otherColor === Constants.TRANSPARENT_COLOR ? colors.outline : otherColor
    };
  }

  /** The color of the other mouse button, for hearts and trunks. */
  getOtherColor_(): string {
    const service = assertInitialized(
      app.selectedColorsService,
      "selectedColorsService"
    );
    const primary = service.getPrimaryColor();
    return primary === this.getToolColor()
      ? service.getSecondaryColor()
      : primary;
  }

  draw_(frame: Frame, data: DrawnShape): void {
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
