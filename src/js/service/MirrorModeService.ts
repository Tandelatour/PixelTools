import { Events, type SaveStateInfo } from "@/Events";
import { app } from "@/app";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import { Frame } from "@/model/Frame";
import { HistoryService } from "@/service/HistoryService";
import { BaseSelect } from "@/tools/drawing/selection/BaseSelect";
import { Move } from "@/tools/drawing/Move";

/** Applies a left/right mirror to every pixel changed by a drawing gesture. */
export class MirrorModeService {
  enabled: boolean;
  frameBeforeStroke_: Frame | null;

  constructor() {
    this.enabled = false;
    this.frameBeforeStroke_ = null;
  }

  init(): void {
    $.subscribe(Events.TOOL_PRESSED, this.onToolPressed_.bind(this));
    $.subscribe(Events.PISKEL_SAVE_STATE, this.onSaveState_.bind(this));
  }

  toggle(): void {
    this.enabled = !this.enabled;
    $.publish(Events.MIRROR_MODE_CHANGED, [this.enabled]);
  }

  onToolPressed_(): void {
    if (!this.isApplyingToCurrentTool()) {
      this.frameBeforeStroke_ = null;
      return;
    }
    this.frameBeforeStroke_ =
      app.piskelController?.getCurrentFrame().clone() ?? null;
  }

  onSaveState_(_event: JQueryEvent, action: SaveStateInfo): void {
    const before = this.frameBeforeStroke_;
    this.frameBeforeStroke_ = null;
    if (!before || !this.enabled) {
      return;
    }

    const frame = app.piskelController?.getCurrentFrame();
    if (!frame) {
      return;
    }

    for (let row = 0; row < frame.getHeight(); row++) {
      for (let col = 0; col < frame.getWidth(); col++) {
        const color = frame.getPixel(col, row);
        if (color !== before.getPixel(col, row)) {
          frame.setPixel(frame.getWidth() - col - 1, row, color ?? 0);
        }
      }
    }

    // The mirrored pixels are part of the same user gesture. Record one
    // snapshot so undo/redo restores the complete symmetric result.
    action.type = HistoryService.SNAPSHOT;
    delete action.scope;
    delete action.replay;
  }

  canMirrorCurrentTool_(): boolean {
    const tool = app.drawingController?.currentToolBehavior;
    return (
      Boolean(tool) && !(tool instanceof BaseSelect) && !(tool instanceof Move)
    );
  }

  isApplyingToCurrentTool(): boolean {
    return this.enabled && this.canMirrorCurrentTool_();
  }
}
