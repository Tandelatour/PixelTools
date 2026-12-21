import { Events } from "@/Events";
import { app } from "@/app";
import { PixelUtils } from "@/utils/PixelUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { Shortcuts } from "@/service/keyboard/Shortcuts";

const MIN_PENSIZE = 1;

const MAX_PENSIZE = 32;

export type PenShape = "square" | "round";

/**
 * Service to retrieve and modify the current pen size and shape.
 */
export class PenSizeService {
  size: number;
  shape: PenShape;

  constructor() {
    this.size = MIN_PENSIZE;
    this.shape = "square";
  }

  init(): void {
    this.size = UserSettings.get(UserSettings.PEN_SIZE);
    this.shape =
      UserSettings.get(UserSettings.PEN_SHAPE) === "round" ? "round" : "square";

    const shortcuts = Shortcuts;
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.INCREASE_PENSIZE,
      this.increasePenSize_.bind(this)
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.DECREASE_PENSIZE,
      this.decreasePenSize_.bind(this)
    );
  }

  increasePenSize_(): void {
    this.setPenSize(this.size + 1);
  }

  decreasePenSize_(): void {
    this.setPenSize(this.size - 1);
  }

  getPenSize(): number {
    return this.size;
  }

  setPenSize(size: number): void {
    if (this.isPenSizeValid_(size) && size != this.size) {
      this.size = size;
      UserSettings.set(UserSettings.PEN_SIZE, size);
      $.publish(Events.PEN_SIZE_CHANGED);
    }
  }

  getPenShape(): PenShape {
    return this.shape;
  }

  setPenShape(shape: PenShape): void {
    if (shape !== this.shape) {
      this.shape = shape;
      UserSettings.set(UserSettings.PEN_SHAPE, shape);
      $.publish(Events.PEN_SIZE_CHANGED);
    }
  }

  /** The pixels covered by the current pen when it is at {col, row}. */
  getPenPixels(col: number, row: number): number[][] {
    return this.shape === "round"
      ? PixelUtils.resizePixelRound(col, row, this.size)
      : PixelUtils.resizePixel(col, row, this.size);
  }

  isPenSizeValid_(size: number): boolean {
    if (isNaN(size)) {
      return false;
    }

    return size >= MIN_PENSIZE && size <= MAX_PENSIZE;
  }
}
