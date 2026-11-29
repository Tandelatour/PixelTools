import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import type { BaseSelection, SelectionPixel } from "@/selection/BaseSelection";
import { HistoryService } from "@/service/HistoryService";
import { FunctionUtils } from "@/utils/FunctionUtils";
import type { TooltipDescriptor } from "@/utils/TooltipFormatter";
import { assertInitialized, intToColor } from "@/utils/core";
import { BaseTool } from "@/tools/drawing/BaseTool";
import { Move } from "@/tools/drawing/Move";

type SelectionBounds = {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
};

type ResizeHandle =
  | "top-left"
  | "top"
  | "top-right"
  | "right"
  | "bottom-right"
  | "bottom"
  | "bottom-left"
  | "left";

const transparentVariantMemo = FunctionUtils.memo(function (colorStr: string) {
  let color = window.tinycolor(colorStr);
  color = window.tinycolor.lighten(color, 10);
  color.setAlpha(0.5);
  return color.toRgbString();
}, {});

export class BaseSelect extends BaseTool {
  secondaryToolId: string;
  startCol: number | null;
  startRow: number | null;
  lastMoveCol: number | null;
  lastMoveRow: number | null;
  selection: BaseSelection | null;
  hasSelection: boolean;
  tooltipDescriptors: TooltipDescriptor[];
  mode: string | undefined;
  isMovingContent_: boolean | undefined;
  resizeHandle_: ResizeHandle | null;
  resizeStartBounds_: SelectionBounds | null;
  resizeStartPixels_: SelectionPixel[];
  isPastedSelection_: boolean;
  moveContentOnDrag_: boolean;
  originalContentPixels_: SelectionPixel[];

  constructor() {
    super();
    this.secondaryToolId = Move.TOOL_ID;

    // Select's first point coordinates (set in applyToolAt)
    this.startCol = null;
    this.startRow = null;

    this.lastMoveCol = null;
    this.lastMoveRow = null;

    this.selection = null;
    this.hasSelection = false;
    this.resizeHandle_ = null;
    this.resizeStartBounds_ = null;
    this.resizeStartPixels_ = [];
    this.isPastedSelection_ = false;
    this.moveContentOnDrag_ = false;
    this.originalContentPixels_ = [];

    this.tooltipDescriptors = [
      {
        description:
          "Drag the selection to move it, or drag a white handle to resize it. You may switch to other layers and frames."
      },
      { key: "ctrl+c", description: "Copy the selected area" },
      { key: "ctrl+v", description: "Paste the copied area" },
      { key: "alt", description: "Hold to move only the selection outline" }
    ];

    $.subscribe(
      Events.SELECTION_DISMISSED,
      this.onSelectionDismissed_.bind(this)
    );
  }

  /** @override */
  supportsAlt(): boolean {
    return true;
  }

  /**
   * @override
   */
  applyToolAt(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    this.startCol = col;
    this.startRow = row;

    this.lastMoveCol = col;
    this.lastMoveRow = row;

    // The select tool can be in two different state.
    // If the initial click of the tool is not on a selection, we go in 'select'
    // mode to create a selection.
    // If the initial click is on a previous selection, we go in 'moveSelection'
    // mode to allow to move the selection by drag'n dropping it.
    // Alt explicitly means "move the outline", including when the pointer is
    // over a resize handle.
    const resizeHandle = event.altKey ? null : this.getResizeHandle_(col, row);
    if (resizeHandle) {
      this.mode = "resizeSelection";
      this.startResize_(resizeHandle, frame, overlay);
    } else if (!this.isInSelection(col, row)) {
      this.mode = "select";
      this.onSelectStart_(col, row, frame, overlay);
    } else {
      this.mode = "moveSelection";
      // Moving pixels is the common action.  Alt keeps the older, useful
      // operation of repositioning only the selection boundary.
      this.moveContentOnDrag_ = !event.altKey;
      this.onSelectionMoveStart_();
    }
  }

  /**
   * @override
   */
  moveToolAt(col: number, row: number, frame: Frame, overlay: Frame): void {
    if (this.mode == "select") {
      this.onSelect_(col, row, frame, overlay);
    } else if (this.mode == "moveSelection") {
      this.onSelectionMove_(col, row, frame, overlay);
    } else if (this.mode == "resizeSelection") {
      this.resizeSelection_(
        col,
        row,
        overlay,
        Boolean((event as MouseEvent | undefined)?.shiftKey)
      );
    }
  }

  /**
   * @override
   */
  releaseToolAt(col: number, row: number, frame: Frame, overlay: Frame): void {
    if (this.mode == "select") {
      this.onSelectEnd_(col, row, frame, overlay);
    } else if (this.mode == "moveSelection") {
      this.onSelectionMoveEnd_(col, row, frame, overlay);
    } else if (this.mode == "resizeSelection") {
      this.resizeSelection_(
        col,
        row,
        overlay,
        Boolean((event as MouseEvent | undefined)?.shiftKey)
      );
      this.commitResize_();
    }
  }

  /**
   * If we mouseover the selection draw inside the overlay frame, show the 'move' cursor
   * instead of the 'select' one. It indicates that we can move the selection by dragndroping it.
   * @override
   */
  moveUnactiveToolAt(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    if (overlay.containsPixel(col, row)) {
      if (this.isInSelection(col, row)) {
        // We're hovering the selection, show the move tool:
        document.body.classList.add(this.secondaryToolId);
        document.body.classList.remove(
          assertInitialized(this.toolId, "toolId")
        );
      } else {
        // We're not hovering the selection, show create selection tool:
        document.body.classList.add(assertInitialized(this.toolId, "toolId"));
        document.body.classList.remove(this.secondaryToolId);
      }
    }

    if (!this.hasSelection) {
      super.moveUnactiveToolAt(col, row, frame, overlay, event);
    }
  }

  isInSelection(col: number, row: number): boolean | null {
    return (
      this.selection &&
      this.selection.pixels.some(function (pixel: SelectionPixel) {
        return pixel.col === col && pixel.row === row;
      })
    );
  }

  /**
   * Protected method, should be called when the selection is committed,
   * typically by clicking outside of the selected area.
   */
  commitSelection(): void {
    if (this.isMovingContent_) {
      $.publish(Events.CLIPBOARD_PASTE);
      this.isMovingContent_ = false;
    }

    // Clean previous selection:
    $.publish(Events.SELECTION_DISMISSED);
  }

  /**
   * Starts a non-destructive pasted selection. Its pixels only reach the
   * current frame when the user confirms with Enter or clicks outside it.
   */
  startPastedSelection(selection: BaseSelection): void {
    this.selection = selection;
    this.hasSelection = true;
    this.isMovingContent_ = true;
    this.isPastedSelection_ = true;
    selection.hasPastedContent = true;
    selection.time = Date.now();
    const overlay = assertInitialized(
      app.drawingController,
      "drawingController"
    ).overlayFrame;
    overlay.clear();
    this.drawSelectionOnOverlay_(overlay);
    $.publish(Events.SELECTION_CREATED, [selection]);
  }

  /**
   * Protected method, should be called when the selection is dismissed.
   */
  onSelectionDismissed_(): void {
    const overlay = assertInitialized(
      app.drawingController,
      "drawingController"
    ).overlayFrame;
    overlay.clear();
    this.hasSelection = false;
    this.resizeHandle_ = null;
    this.resizeStartBounds_ = null;
    this.resizeStartPixels_ = [];
    this.isPastedSelection_ = false;
    this.moveContentOnDrag_ = false;
    this.originalContentPixels_ = [];
  }

  /**
   * For each pixel in the selection draw it in white transparent on the tool overlay
   * @protected
   */
  drawSelectionOnOverlay_(overlay: Frame): void {
    const pixels = assertInitialized(this.selection, "selection").pixels;
    for (let i = 0, l = pixels.length; i < l; i++) {
      const pixel = pixels[i];
      const hasColor =
        pixel.color && pixel.color !== Constants.TRANSPARENT_COLOR;
      const color = hasColor
        ? this.getTransparentVariant_(
            intToColor(assertInitialized(pixel.color, "color"))
          )
        : Constants.SELECTION_TRANSPARENT_COLOR;

      overlay.setPixel(pixels[i].col, pixels[i].row, color);
    }
    this.drawResizeHandles_(overlay);
  }

  getSelectionBounds_(): SelectionBounds | null {
    const pixels = this.selection?.pixels;
    if (!pixels || pixels.length === 0) {
      return null;
    }

    return {
      minCol: Math.min(...pixels.map((pixel) => pixel.col)),
      maxCol: Math.max(...pixels.map((pixel) => pixel.col)),
      minRow: Math.min(...pixels.map((pixel) => pixel.row)),
      maxRow: Math.max(...pixels.map((pixel) => pixel.row))
    };
  }

  getResizeHandle_(col: number, row: number): ResizeHandle | null {
    const bounds = this.getSelectionBounds_();
    if (!bounds) {
      return null;
    }

    const middleCol = Math.floor((bounds.minCol + bounds.maxCol) / 2);
    const middleRow = Math.floor((bounds.minRow + bounds.maxRow) / 2);
    const handles: Array<[ResizeHandle, number, number]> = [
      ["top-left", bounds.minCol, bounds.minRow],
      ["top", middleCol, bounds.minRow],
      ["top-right", bounds.maxCol, bounds.minRow],
      ["right", bounds.maxCol, middleRow],
      ["bottom-right", bounds.maxCol, bounds.maxRow],
      ["bottom", middleCol, bounds.maxRow],
      ["bottom-left", bounds.minCol, bounds.maxRow],
      ["left", bounds.minCol, middleRow]
    ];

    // A one-pixel target is much too precise on a zoomed-out canvas.  Pick the
    // closest handle in a 3x3 pixel hit area, keeping the traditional exact
    // hit as the first tie-breaker.
    const nearby = handles
      .map(([name, handleCol, handleRow]) => ({
        name,
        distance: Math.abs(handleCol - col) + Math.abs(handleRow - row)
      }))
      .filter(({ distance }) => distance <= 1)
      .sort((a, b) => a.distance - b.distance);
    return nearby[0]?.name ?? null;
  }

  drawResizeHandles_(overlay: Frame): void {
    const bounds = this.getSelectionBounds_();
    if (!bounds) {
      return;
    }

    const middleCol = Math.floor((bounds.minCol + bounds.maxCol) / 2);
    const middleRow = Math.floor((bounds.minRow + bounds.maxRow) / 2);
    [
      [bounds.minCol, bounds.minRow],
      [middleCol, bounds.minRow],
      [bounds.maxCol, bounds.minRow],
      [bounds.maxCol, middleRow],
      [bounds.maxCol, bounds.maxRow],
      [middleCol, bounds.maxRow],
      [bounds.minCol, bounds.maxRow],
      [bounds.minCol, middleRow]
    ].forEach(([col, row]) => overlay.setPixel(col, row, "#ffffff"));
  }

  startResize_(handle: ResizeHandle, frame: Frame, overlay: Frame): void {
    const selection = assertInitialized(this.selection, "selection");
    const bounds = assertInitialized(
      this.getSelectionBounds_(),
      "selectionBounds"
    );
    if (!selection.hasPastedContent) {
      selection.fillSelectionFromFrame(frame);
    }

    this.resizeHandle_ = handle;
    this.resizeStartBounds_ = bounds;
    this.resizeStartPixels_ = selection.pixels.map((pixel) => ({ ...pixel }));

    // Lift the original pixels so the overlay is a real-time preview rather
    // than a second image drawn over the source.
    if (!this.isPastedSelection_) {
      selection.pixels.forEach((pixel) => {
        frame.setPixel(pixel.col, pixel.row, Constants.TRANSPARENT_COLOR);
      });
    }
    overlay.clear();
    this.drawSelectionOnOverlay_(overlay);
  }

  resizeSelection_(
    col: number,
    row: number,
    overlay: Frame,
    preserveAspectRatio: boolean
  ): void {
    const handle = assertInitialized(this.resizeHandle_, "resizeHandle");
    const startBounds = assertInitialized(
      this.resizeStartBounds_,
      "resizeStartBounds"
    );
    const bounds = { ...startBounds };

    if (handle.includes("left")) {
      bounds.minCol = Math.min(col, startBounds.maxCol);
    }
    if (handle.includes("right")) {
      bounds.maxCol = Math.max(col, startBounds.minCol);
    }
    if (handle.includes("top")) {
      bounds.minRow = Math.min(row, startBounds.maxRow);
    }
    if (handle.includes("bottom")) {
      bounds.maxRow = Math.max(row, startBounds.minRow);
    }

    if (preserveAspectRatio) {
      this.keepResizeAspectRatio_(bounds, startBounds, handle);
    }

    assertInitialized(this.selection, "selection").pixels = this.resizePixels_(
      this.resizeStartPixels_,
      startBounds,
      bounds
    );
    overlay.clear();
    this.drawSelectionOnOverlay_(overlay);
  }

  keepResizeAspectRatio_(
    bounds: SelectionBounds,
    startBounds: SelectionBounds,
    handle: ResizeHandle
  ): void {
    const sourceWidth = startBounds.maxCol - startBounds.minCol + 1;
    const sourceHeight = startBounds.maxRow - startBounds.minRow + 1;
    const targetWidth = bounds.maxCol - bounds.minCol + 1;
    const targetHeight = bounds.maxRow - bounds.minRow + 1;

    if (handle === "top" || handle === "bottom") {
      const width = Math.max(
        1,
        Math.round((targetHeight * sourceWidth) / sourceHeight)
      );
      const center = Math.floor((startBounds.minCol + startBounds.maxCol) / 2);
      bounds.minCol = center - Math.floor((width - 1) / 2);
      bounds.maxCol = bounds.minCol + width - 1;
    } else if (handle === "left" || handle === "right") {
      const height = Math.max(
        1,
        Math.round((targetWidth * sourceHeight) / sourceWidth)
      );
      const center = Math.floor((startBounds.minRow + startBounds.maxRow) / 2);
      bounds.minRow = center - Math.floor((height - 1) / 2);
      bounds.maxRow = bounds.minRow + height - 1;
    } else if (
      Math.abs(targetWidth - sourceWidth) >=
      Math.abs(targetHeight - sourceHeight)
    ) {
      const height = Math.max(
        1,
        Math.round((targetWidth * sourceHeight) / sourceWidth)
      );
      if (handle.includes("top")) {
        bounds.minRow = startBounds.maxRow - height + 1;
      } else {
        bounds.maxRow = startBounds.minRow + height - 1;
      }
    } else {
      const width = Math.max(
        1,
        Math.round((targetHeight * sourceWidth) / sourceHeight)
      );
      if (handle.includes("left")) {
        bounds.minCol = startBounds.maxCol - width + 1;
      } else {
        bounds.maxCol = startBounds.minCol + width - 1;
      }
    }
  }

  resizePixels_(
    sourcePixels: SelectionPixel[],
    source: SelectionBounds,
    target: SelectionBounds
  ): SelectionPixel[] {
    const byPosition = new Map(
      sourcePixels.map((pixel) => [`${pixel.col},${pixel.row}`, pixel])
    );
    const sourceWidth = source.maxCol - source.minCol + 1;
    const sourceHeight = source.maxRow - source.minRow + 1;
    const targetWidth = target.maxCol - target.minCol + 1;
    const targetHeight = target.maxRow - target.minRow + 1;
    const resized: SelectionPixel[] = [];

    for (let row = target.minRow; row <= target.maxRow; row++) {
      for (let col = target.minCol; col <= target.maxCol; col++) {
        const sourceCol =
          source.minCol +
          Math.floor(((col - target.minCol) * sourceWidth) / targetWidth);
        const sourceRow =
          source.minRow +
          Math.floor(((row - target.minRow) * sourceHeight) / targetHeight);
        const pixel = byPosition.get(`${sourceCol},${sourceRow}`);
        if (pixel) {
          resized.push({ col, row, color: pixel.color });
        }
      }
    }
    return resized;
  }

  commitResize_(): void {
    if (this.isPastedSelection_) {
      // Keep the pasted image floating after each resize. It is committed only
      // by Enter/clicking outside, just like a transform in Photoshop.
      this.resizeHandle_ = null;
      this.resizeStartBounds_ = null;
      this.resizeStartPixels_ = [];
      return;
    }
    const frame = assertInitialized(
      app.piskelController,
      "piskelController"
    ).getCurrentFrame();
    assertInitialized(this.selection, "selection").pixels.forEach((pixel) => {
      if (
        pixel.color !== Constants.TRANSPARENT_COLOR &&
        pixel.color !== null &&
        pixel.color !== undefined
      ) {
        frame.setPixel(pixel.col, pixel.row, pixel.color);
      }
    });

    // Store a complete post-transform state. A normal paste replay would not
    // know that the original pixels were lifted before the resize.
    $.publish(Events.PISKEL_RESET);
    $.publish(Events.PISKEL_SAVE_STATE, { type: HistoryService.SNAPSHOT });
    this.resizeHandle_ = null;
    this.resizeStartBounds_ = null;
    this.resizeStartPixels_ = [];
  }

  getTransparentVariant_(colorStr: string): string {
    return transparentVariantMemo(colorStr);
  }

  // The list of callbacks to implement by specialized tools to implement the selection creation behavior.
  /** @protected */
  onSelectStart_(
    _col: number,
    _row: number,
    _frame: Frame,
    _overlay: Frame
  ): void {}

  /** @protected */
  onSelect_(_col: number, _row: number, _frame: Frame, _overlay: Frame): void {}

  /** @protected */
  onSelectEnd_(
    _col: number,
    _row: number,
    _frame: Frame,
    _overlay: Frame
  ): void {}

  // The list of callbacks that define the drag'n drop behavior of the selection.
  /** @private */

  onSelectionMoveStart_(): void {}

  /** @private */
  startMovingContent_(_frame: Frame, overlay: Frame): void {
    if (this.isMovingContent_) {
      return;
    }
    this.originalContentPixels_ = assertInitialized(
      this.selection,
      "selection"
    ).pixels.map((pixel) => ({ ...pixel }));
    this.isMovingContent_ = true;
    $.publish(Events.CLIPBOARD_CUT);
    overlay.clear();
    this.drawSelectionOnOverlay_(overlay);
  }

  moveSelectionContentBy(colDiff: number, rowDiff: number, frame: Frame): void {
    if (colDiff === 0 && rowDiff === 0) {
      return;
    }
    const overlay = assertInitialized(
      app.drawingController,
      "drawingController"
    ).overlayFrame;
    this.startMovingContent_(frame, overlay);
    assertInitialized(this.selection, "selection").move(colDiff, rowDiff);
    overlay.clear();
    this.drawSelectionOnOverlay_(overlay);
  }

  cancelSelectionTransform(): void {
    if (this.isMovingContent_) {
      assertInitialized(this.selection, "selection").pixels =
        this.originalContentPixels_.map((pixel) => ({ ...pixel }));
      $.publish(Events.CLIPBOARD_PASTE);
    }
    $.publish(Events.SELECTION_DISMISSED);
  }

  onSelectionMove_(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame
  ): void {
    const deltaCol = col - Number(this.lastMoveCol);
    const deltaRow = row - Number(this.lastMoveRow);

    if (this.moveContentOnDrag_ && (deltaCol !== 0 || deltaRow !== 0)) {
      this.startMovingContent_(frame, overlay);
    }

    assertInitialized(this.selection, "selection").move(deltaCol, deltaRow);

    overlay.clear();
    this.drawSelectionOnOverlay_(overlay);

    this.lastMoveCol = col;
    this.lastMoveRow = row;
  }

  /** @private */
  onSelectionMoveEnd_(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame
  ): void {
    this.onSelectionMove_(col, row, frame, overlay);
  }
}
