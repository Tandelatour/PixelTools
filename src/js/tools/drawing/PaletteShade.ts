import { Constants } from "@/Constants";
import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import { getPaletteRampSize } from "@/service/palette/PaletteRampSize";
import { PixelUtils } from "@/utils/PixelUtils";
import type { TooltipDescriptor } from "@/utils/TooltipFormatter";
import { UserAgent } from "@/utils/UserAgent";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized, colorToInt } from "@/utils/core";
import { SimplePen } from "./SimplePen";

/** Moves a pixel one position through the row that contains it in a palette. */
export class PaletteShade extends SimplePen {
  tooltipDescriptors: TooltipDescriptor[];
  darkenMode: boolean;

  constructor() {
    super();

    this.toolId = "tool-palette-shade";
    this.helpText = "Palette shade";
    this.shortcut = Shortcuts.TOOL.PALETTE_SHADE;
    this.tooltipDescriptors = [
      { key: "click again", description: "Darken" },
      { key: "alt / ctrl", description: "Darken" },
      { key: "palette", description: "Saved palette required" }
    ];
    this.darkenMode = false;
  }

  toggleDirection(): void {
    this.darkenMode = !this.darkenMode;
  }

  resetDirection(): void {
    this.darkenMode = false;
  }

  applyToolAt(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    this.previousCol = col;
    this.previousRow = row;

    const penSize = assertInitialized(
      app.penSizeService,
      "penSizeService"
    ).getPenSize();
    PixelUtils.resizePixel(col, row, penSize).forEach((point) => {
      const modifiedColor = this.getModifiedColor_(
        point[0],
        point[1],
        frame,
        overlay,
        event
      );
      if (modifiedColor !== null) {
        this.draw(modifiedColor, point[0], point[1], frame, overlay);
      }
    });
  }

  getModifiedColor_(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): string | number | null {
    const overlayColor = overlay.getPixel(col, row);
    const frameColor = frame.getPixel(col, row);
    const isPixelModified =
      overlayColor !== colorToInt(Constants.TRANSPARENT_COLOR);
    const pixelColor = isPixelModified ? overlayColor : frameColor;

    // Each stroke is one shade layer, even when a path revisits a pixel.
    if (
      pixelColor === colorToInt(Constants.TRANSPARENT_COLOR) ||
      isPixelModified
    ) {
      return null;
    }

    const paletteColors = this.getSavedPaletteColors_();
    if (!paletteColors) {
      return null;
    }

    const colorIndex = paletteColors.findIndex(
      (color) => colorToInt(color) === pixelColor
    );
    if (colorIndex === -1) {
      return null;
    }

    const isDarken =
      this.darkenMode ||
      event.altKey ||
      (UserAgent.isMac ? event.metaKey : event.ctrlKey);
    const offset = isDarken ? -1 : 1;
    const nextIndex = colorIndex + offset;
    const rampSize = getPaletteRampSize(
      UserSettings.get(UserSettings.SELECTED_PALETTE)
    );
    const crossesRampBoundary =
      nextIndex < 0 ||
      Math.floor(nextIndex / rampSize) !== Math.floor(colorIndex / rampSize);

    if (crossesRampBoundary || !paletteColors[nextIndex]) {
      return null;
    }

    return paletteColors[nextIndex];
  }

  getSavedPaletteColors_(): string[] | null {
    const paletteId = UserSettings.get(UserSettings.SELECTED_PALETTE);
    if (paletteId === Constants.CURRENT_COLORS_PALETTE_ID) {
      return null;
    }

    const palette = assertInitialized(
      app.paletteService,
      "paletteService"
    ).getPaletteById(paletteId);
    return palette ? palette.getColors() : null;
  }
}
