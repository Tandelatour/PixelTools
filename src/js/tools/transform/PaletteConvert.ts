import { Events } from "@/Events";
import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import { Tool } from "@/tools/Tool";
import {
  convertFrameToPalette,
  createPixelConverter
} from "@/utils/PaletteConversion";
import { assertInitialized } from "@/utils/core";

/**
 * Where the conversion applies: the current layer in the current frame, every
 * layer of the current frame, or the whole drawing.
 */
export type PaletteConvertScope = "layer" | "frame" | "all";

type ReplayData = { scope: PaletteConvertScope; palette: string[] };

/**
 * Gives every pixel the nearest color of a palette ("Convertir à la
 * palette"). It is recorded in the history, so it can be undone.
 */
export class PaletteConvert extends Tool {
  constructor() {
    super();
    this.toolId = "tool-palette-convert";
    this.helpText = "Convert to the palette";
  }

  /** Converts and records the change. Returns how many pixels changed. */
  apply(scope: PaletteConvertScope, palette: string[]): number {
    const changed = this.convert_(scope, palette);
    if (changed > 0) {
      $.publish(Events.PISKEL_RESET);
      this.raiseSaveStateEvent({ scope, palette } satisfies ReplayData);
    }
    return changed;
  }

  replay(_frame: Frame, replayData: ReplayData): void {
    this.convert_(replayData.scope, replayData.palette);
  }

  convert_(scope: PaletteConvertScope, palette: string[]): number {
    const piskelController = assertInitialized(
      app.piskelController,
      "piskelController"
    );
    const frameIndex = piskelController.getCurrentFrameIndex();
    const layers =
      scope === "layer"
        ? [piskelController.getCurrentLayer()]
        : piskelController.getLayers();
    const frames = layers.flatMap((layer) =>
      scope === "all" ? layer.getFrames() : [layer.getFrameAt(frameIndex)]
    );
    const convert = createPixelConverter(palette);
    return frames.reduce(
      (changed, frame) => changed + convertFrameToPalette(frame, convert),
      0
    );
  }
}
