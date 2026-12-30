import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import {
  type ShadeTones,
  createLeafLevels,
  createLeafShader,
  createShader,
  getShadeTones
} from "@/service/palette/ShadeTones";
import {
  type BranchPoint,
  getBranchPixels,
  graftBranch
} from "@/utils/BranchBrush";
import { type FillMaterial, getContourFill } from "@/utils/ContourFill";
import {
  type PatternOptions,
  type PatternPixel,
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
import { PixelUtils } from "@/utils/PixelUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized, colorToInt } from "@/utils/core";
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
  /** Goes behind what is already drawn, except foliage of the same color. */
  isBehind: boolean;
};

/** A line drawn by hand: a branch, or a contour to fill. */
type DrawnLine = {
  path: BranchPoint[];
  /** What fills the contour; a branch when missing. */
  material?: FillMaterial;
  /** Width of the branch, or size of the leaves. */
  size: number;
  seed: number;
  /** How many shades a foliage has. */
  levels: number;
  isMixed: boolean;
  main: string;
  second: string;
  isBehind: boolean;
};

/** What a gesture drew: only one of them is set. */
export type PlantShapeReplayData = {
  shape?: DrawnShape;
  pattern?: DrawnPattern;
  line?: DrawnLine;
};

/** Distance between two dabs of the brush, relative to the leaf size. */
const PATTERN_STEP = 0.4;

/** Darkest and lightest steps that a plant uses along a palette row. */
const SHADES = [-4, -3, -2, -1, 0, 1, 2];
/** The numbers of shades to choose from, for a foliage. */
const LEVELS = [3, 4, 5, 6];

/**
 * Helps to draw plants, from the gesture of the user:
 * - a line becomes a trunk, a branch or a root;
 * - the brush lays a foliage of many leaves, lit as one volume;
 * - a contour gets filled with foliage or wood;
 * - a drag draws one leaf, flower, fir tree...
 */
export class PlantShapeTool extends BaseTool {
  startCol = 0;
  startRow = 0;
  /** Changes after each shape, so that two bushes in a row are different. */
  seed = 1;
  /** The pattern being drawn. */
  pattern: DrawnPattern | null = null;
  patternRandom: () => number = Math.random;
  /** The branch or contour being drawn. */
  line: DrawnLine | null = null;
  patternCol = 0;
  patternRow = 0;

  constructor() {
    super();
    this.toolId = "tool-plant-shape";
    this.helpText = "Plant shapes";
    this.shortcut = Shortcuts.TOOL.PLANT_SHAPE;
    this.tooltipDescriptors = [
      { description: "Draw branches, foliage, or a contour to fill" },
      { key: "shift", description: "Steps of 45°, or 1 to 1 ratio" }
    ];
  }

  getShape(): PlantShapeId {
    const id = UserSettings.get(UserSettings.PLANT_SHAPE);
    return PLANT_SHAPES.some((shape) => shape.id === id) ? id : "leaf";
  }

  getMode(): "branch" | "pattern" | "fill" | "single" {
    return UserSettings.get(UserSettings.PLANT_SHAPE_MODE);
  }

  /** The pen size is the thickness of the stems. */
  supportsDynamicPenSize(): boolean {
    return (
      this.getMode() === "single" &&
      ["stem", "branch"].includes(this.getShape())
    );
  }

  supportsPenShape(): boolean {
    return false;
  }

  /**
   * @override
   */
  applyToolAt(col: number, row: number, frame: Frame, overlay: Frame): void {
    $.publish(Events.DRAG_START, [col, row]);
    this.startCol = col;
    this.startRow = row;
    const mode = this.getMode();
    if (mode === "pattern") {
      this.startPattern_(col, row, frame, overlay);
      return;
    }
    if (mode !== "single") {
      this.line = this.createLine_(mode === "fill");
      this.extendLine_(this.line, col, row, frame, overlay);
      return;
    }
    this.preview_(col, row, overlay);
  }

  moveToolAt(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    if (this.pattern || this.line) {
      $.publish(Events.CURSOR_MOVED, [col, row]);
      if (this.pattern) {
        this.extendPattern_(col, row, frame, overlay);
      } else if (this.line) {
        this.extendLine_(this.line, col, row, frame, overlay);
      }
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
      : this.line
        ? { line: this.line }
        : { shape: this.getData_(end.col, end.row) };
    this.pattern = null;
    this.line = null;
    this.replay(frame, data);
    this.seed++;
    $.publish(Events.DRAG_END);
    this.raiseSaveStateEvent(data);
  }

  replay(frame: Frame, { shape, pattern, line }: PlantShapeReplayData): void {
    if (shape) {
      this.draw_(frame, shape);
    }
    if (pattern) {
      this.drawPattern_(frame, pattern, frame);
    }
    if (line) {
      this.drawLine_(frame, line, frame);
    }
  }

  createLine_(isFill: boolean): DrawnLine {
    const material: FillMaterial | undefined = isFill
      ? UserSettings.get(UserSettings.PLANT_FILL_MATERIAL)
      : undefined;
    const isLeafy = !!material && material !== "wood" && material !== "rock";
    return {
      path: [],
      material,
      levels: UserSettings.get(UserSettings.PLANT_SHADE_COUNT),
      size: isFill
        ? UserSettings.get(UserSettings.PLANT_PATTERN_SIZE)
        : UserSettings.get(UserSettings.PLANT_BRANCH_WIDTH),
      seed: this.seed,
      isMixed: UserSettings.get(UserSettings.PLANT_PATTERN_COLORS) === "mixed",
      main: this.getToolColor(),
      second: this.getOtherColor_(),
      isBehind: isLeafy && this.isBehind_()
    };
  }

  isBehind_(): boolean {
    return UserSettings.get(UserSettings.PLANT_DEPTH) === "behind";
  }

  extendLine_(
    line: DrawnLine,
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame
  ): void {
    const last = line.path[line.path.length - 1];
    if (last && last.x === col && last.y === row) {
      return;
    }
    line.path.push({ x: col, y: row });
    overlay.clear();
    if (!line.material) {
      this.drawLine_(overlay, line, frame);
      return;
    }
    // The contour shows as a plain line, closed when it gets filled.
    const color =
      line.main === Constants.TRANSPARENT_COLOR
        ? Constants.SELECTION_TRANSPARENT_COLOR
        : line.main;
    line.path.forEach((point, i) => {
      const from = line.path[Math.max(0, i - 1)];
      PixelUtils.getLinePixels(from.x, point.x, from.y, point.y).forEach((p) =>
        overlay.setPixel(p.col, p.row, color)
      );
    });
  }

  drawLine_(target: Frame, line: DrawnLine, drawing: Frame): void {
    const { path, material, size, seed, isMixed, isBehind } = line;
    const { levels } = line;
    const getShade = this.createShader_(line.main, material || "wood", levels);
    if (material) {
      const own = this.getOwnColors_(line.main, material);
      const pixels = getContourFill(
        path,
        material,
        size,
        seed,
        isMixed,
        (x, y) => {
          const color = isBehind ? drawing.getPixel(x, y) : 0;
          return !!color && !own.has(colorToInt(color));
        },
        levels
      );
      this.paint_(target, pixels, line, drawing);
      return;
    }
    const outline = colorToInt(getShade(-4));
    const bark = [-1, 0, 1].map((shade) => colorToInt(getShade(shade)));
    const getExisting = (x: number, y: number) => {
      const color = drawing.getPixel(x, y);
      if (color === outline) {
        return "bark-outline";
      }
      return bark.includes(Number(color)) ? "bark" : "other";
    };
    const isGrafted = getExisting(path[0].x, path[0].y) !== "other";
    const pixels = graftBranch(
      getBranchPixels(path, size, seed, isGrafted),
      size,
      getExisting
    );
    this.paint_(
      target,
      pixels.map(({ x, y, shade }) => ({ x, y, shade, color: "main" })),
      { ...line, material: "wood" },
      drawing
    );
  }

  createShader_(
    color: string,
    material?: FillMaterial,
    levels = 5
  ): (steps: number) => string {
    if (material === "masses") {
      return createLeafLevels(color, levels);
    }
    if (material === "wood") {
      // Bark is dark: its shadows may be as dark as its outline.
      return createShader(color, 1);
    }
    return material === "rock" ? createShader(color) : createLeafShader(color);
  }

  /** All the colors that a plant of this color may have. */
  getOwnColors_(color: string, material?: FillMaterial): Set<number> {
    const getShade = this.createShader_(color, material);
    const own = SHADES.map((shade) => getShade(shade));
    LEVELS.forEach((count) => {
      const getLevel = createLeafLevels(color, count);
      own.push(...[-1, 0, 1, 2, 3, 4, 5].map((level) => getLevel(level)));
    });
    return new Set(own.map((shade) => colorToInt(shade)));
  }

  /** Colors the pixels of a plant, and hides those behind the drawing. */
  paint_(
    target: Frame,
    pixels: PatternPixel[],
    {
      main,
      second,
      material,
      levels,
      isBehind
    }: {
      main: string;
      second: string;
      material?: FillMaterial;
      levels?: number;
      isBehind: boolean;
    },
    drawing: Frame
  ): void {
    const isErasing = main === Constants.TRANSPARENT_COLOR;
    // Erasing shows as a light veil in the overlay.
    const flat = !isErasing
      ? null
      : target === drawing
        ? main
        : Constants.SELECTION_TRANSPARENT_COLOR;
    const getMain = this.createShader_(main, material, levels);
    const getSecond =
      second === Constants.TRANSPARENT_COLOR
        ? getMain
        : this.createShader_(second, material, levels);
    const own = this.getOwnColors_(main, material);
    const visible = pixels.filter(({ x, y }) => {
      const color = isBehind && !isErasing ? drawing.getPixel(x, y) : 0;
      return !color || own.has(colorToInt(color));
    });
    visible.forEach(({ x, y, shade, color }) => {
      const getColor = color === "main" ? getMain : getSecond;
      target.setPixel(x, y, flat || getColor(shade));
    });
  }

  startPattern_(col: number, row: number, frame: Frame, overlay: Frame): void {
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
      second: this.getOtherColor_(),
      isBehind: this.isBehind_()
    };
    this.patternRandom = createRandom(this.seed);
    this.patternCol = col;
    this.patternRow = row;
    this.dab_(this.pattern);
    overlay.clear();
    this.drawPattern_(overlay, this.pattern, frame);
  }

  /** Dabs the brush at regular steps up to the pointer. */
  extendPattern_(col: number, row: number, frame: Frame, overlay: Frame): void {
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
    overlay.clear();
    this.drawPattern_(overlay, pattern, frame);
  }

  dab_({ points, options }: DrawnPattern): void {
    const center = { x: this.patternCol, y: this.patternRow };
    addPatternPoints(points, center, options, this.patternRandom);
  }

  drawPattern_(target: Frame, pattern: DrawnPattern, drawing: Frame): void {
    const pixels = getPatternPixels(pattern.points, pattern.options);
    this.paint_(target, pixels, pattern, drawing);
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
