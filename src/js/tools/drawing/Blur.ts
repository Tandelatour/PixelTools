import { app } from "@/app";
import { I18n } from "@/i18n/I18n";
import type { Frame } from "@/model/Frame";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import { createPixelConverter } from "@/utils/PaletteConversion";
import { blurPixel } from "@/utils/PixelBlur";
import type { TooltipDescriptor } from "@/utils/TooltipFormatter";
import { UserAgent } from "@/utils/UserAgent";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { SimplePen } from "./SimplePen";

/** Softens the pixels under the pen by mixing them with their neighbors. */
export class Blur extends SimplePen {
  tooltipDescriptors: TooltipDescriptor[];
  /** The frame's pixels when the stroke started. */
  source_: Uint32Array | null;
  /** Indexes of the pixels already blurred by the stroke. */
  blurred_: Set<number>;
  toPalette_: ((pixel: number) => number) | null;

  constructor() {
    super();

    this.toolId = "tool-blur";
    this.helpText = I18n.t("Blur tool");
    this.shortcut = Shortcuts.TOOL.BLUR;
    this.tooltipDescriptors = [
      {
        key: "ctrl",
        description: I18n.t("Only use the colors of the palette")
      },
      { key: "shift", description: I18n.t("Blur the edges of the sprite too") }
    ];

    this.source_ = null;
    this.blurred_ = new Set();
    this.toPalette_ = null;
  }

  /**
   * Every pixel is computed from the sprite as it was before the stroke, and
   * only once per stroke: the result doesn't depend on the path of the pen,
   * and a new stroke blurs more.
   *
   * @override
   */
  applyToolAt(
    col: number,
    row: number,
    frame: Frame,
    _overlay: Frame,
    event: MouseEvent
  ): void {
    this.previousCol = col;
    this.previousRow = row;

    const source = (this.source_ ??= frame.getPixels());
    const width = frame.getWidth();
    const height = frame.getHeight();
    const usePalette = UserAgent.isMac ? event.metaKey : event.ctrlKey;

    assertInitialized(app.penSizeService, "penSizeService")
      .getPenPixels(col, row)
      .forEach(([x, y]) => {
        const index = y * width + x;
        if (!frame.containsPixel(x, y) || this.blurred_.has(index)) {
          return;
        }
        this.blurred_.add(index);

        let color = blurPixel(source, width, height, x, y, event.shiftKey);
        // Flat areas keep their color, even when it is not in the palette.
        if (usePalette && color !== source[index]) {
          color = this.convertToPalette_(color);
        }
        if (color !== source[index]) {
          // Drawn on the frame rather than on the overlay, which would show a
          // pixel that gets more transparent on top of the original one.
          frame.setPixel(x, y, color);
          this.pixels.push({ col: x, row: y, color });
        }
      });
  }

  /** @override */
  resetUsedPixels_(): void {
    super.resetUsedPixels_();
    this.source_ = null;
    this.blurred_.clear();
    this.toPalette_ = null;
  }

  convertToPalette_(pixel: number): number {
    if (!this.toPalette_) {
      const palette = assertInitialized(
        app.paletteService,
        "paletteService"
      ).getPaletteById(UserSettings.get(UserSettings.SELECTED_PALETTE));
      this.toPalette_ = createPixelConverter(palette?.getColors() ?? []);
    }
    return this.toPalette_(pixel);
  }
}
