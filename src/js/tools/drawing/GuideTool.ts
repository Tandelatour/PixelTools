import { app } from "@/app";
import type { Frame } from "@/model/Frame";
import type { ActiveGuide } from "@/rendering/GuidesRenderer";
import type { Shortcut } from "@/service/keyboard/Shortcut";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import { type Guide, GuideUtils } from "@/utils/GuideUtils";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized } from "@/utils/core";
import { BaseTool } from "./BaseTool";

/** Screen pixels from a guide within which the pointer grabs it. */
const GRAB_DISTANCE = 10;
/** Fingers are less precise than a mouse. */
const TOUCH_GRAB_DISTANCE = 18;
/** Screen pixels to drag before a new guide is created. */
const CREATE_DISTANCE = 6;

type GuideDrag = {
  startX: number;
  startY: number;
  /** Working copy, committed to the sprite on release. */
  guides: Guide[];
  /** Index of the dragged guide in guides, -1 before one is created. */
  index: number;
  removing: boolean;
};

type Point = { x: number; y: number };

/**
 * Adds, moves and removes guides. Dragging on the sprite creates a guide:
 * a mostly horizontal drag makes a vertical guide that follows the pointer,
 * a mostly vertical drag a horizontal one. Dragging an existing guide moves
 * it; dragging it out of the sprite removes it. A plain click or tap does
 * nothing, so that a finger can't delete a guide by accident.
 */
export class GuideTool extends BaseTool {
  shortcut: Shortcut;
  drag: GuideDrag | null = null;
  hoverIndex = -1;

  constructor() {
    super();
    this.toolId = "tool-guide";
    this.helpText = "Guides";
    this.shortcut = Shortcuts.TOOL.GUIDE;
    this.tooltipDescriptors = [
      { description: "Drag across the sprite to add a guide" },
      { description: "Drag a guide to move it" },
      { description: "Drag a guide out of the sprite to remove it" }
    ];
  }

  /** Pointer position in sprite pixels, with fractions. */
  getPoint_(event: MouseEvent): Point {
    return assertInitialized(
      app.drawingController,
      "drawingController"
    ).getPreciseSpriteCoordinates(event);
  }

  getZoom_(): number {
    return assertInitialized(
      app.drawingController,
      "drawingController"
    ).renderer.getZoom();
  }

  getGrabTolerance_(event: MouseEvent): number {
    const isTouch = "changedTouches" in event;
    return (isTouch ? TOUCH_GRAB_DISTANCE : GRAB_DISTANCE) / this.getZoom_();
  }

  getSize_(): { width: number; height: number } {
    const piskelController = assertInitialized(
      app.piskelController,
      "piskelController"
    );
    return {
      width: piskelController.getWidth(),
      height: piskelController.getHeight()
    };
  }

  /** The guides to show: the working copy while dragging. */
  getDisplayedGuides(sprite: Guide[]): Guide[] {
    return this.drag ? this.drag.guides : sprite;
  }

  getActiveGuide(): ActiveGuide | null {
    if (this.drag && this.drag.index !== -1) {
      return { index: this.drag.index, removing: this.drag.removing };
    }
    if (this.hoverIndex !== -1) {
      return { index: this.hoverIndex, removing: false };
    }
    return null;
  }

  override applyToolAt(
    _col: number,
    _row: number,
    _frame: Frame,
    _overlay: Frame,
    event: MouseEvent
  ): void {
    if (!UserSettings.get(UserSettings.GUIDES_ENABLED)) {
      // Hidden guides can't be edited: show them first.
      UserSettings.set(UserSettings.GUIDES_ENABLED, true);
    }
    const point = this.getPoint_(event);
    const guides = GuideUtils.clone(
      assertInitialized(app.piskelController, "piskelController").getGuides()
    );
    this.hoverIndex = -1;
    this.drag = {
      startX: point.x,
      startY: point.y,
      guides,
      index: GuideUtils.findNear(
        guides,
        point.x,
        point.y,
        this.getGrabTolerance_(event)
      ),
      removing: false
    };
  }

  override moveToolAt(
    _col: number,
    _row: number,
    _frame: Frame,
    _overlay: Frame,
    event: MouseEvent
  ): void {
    const drag = this.drag;
    if (!drag) {
      return;
    }
    const point = this.getPoint_(event);
    const { width, height } = this.getSize_();

    if (drag.index === -1) {
      const dx = point.x - drag.startX;
      const dy = point.y - drag.startY;
      const screenDistance = Math.hypot(dx, dy) * this.getZoom_();
      if (screenDistance < CREATE_DISTANCE) {
        return;
      }
      const orientation =
        Math.abs(dx) >= Math.abs(dy) ? "vertical" : "horizontal";
      drag.index = GuideUtils.addTo(drag.guides, {
        orientation,
        position: GuideUtils.snapPosition(
          orientation,
          point.x,
          point.y,
          width,
          height
        )
      });
    }

    const guide = drag.guides[drag.index];
    drag.removing = GuideUtils.isOutside(
      guide.orientation,
      point.x,
      point.y,
      width,
      height,
      this.getGrabTolerance_(event)
    );
    if (!drag.removing) {
      guide.position = GuideUtils.snapPosition(
        guide.orientation,
        point.x,
        point.y,
        width,
        height
      );
    }
  }

  override releaseToolAt(
    col: number,
    row: number,
    frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    this.moveToolAt(col, row, frame, overlay, event);
    const drag = this.drag;
    this.drag = null;
    if (!drag || drag.index === -1) {
      return;
    }
    const guides = drag.removing
      ? drag.guides.filter((_guide, index) => index !== drag.index)
      : this.withoutDuplicates_(drag.guides);
    const piskelController = assertInitialized(
      app.piskelController,
      "piskelController"
    );
    if (
      JSON.stringify(guides) !== JSON.stringify(piskelController.getGuides())
    ) {
      piskelController.setGuides(guides);
    }
  }

  /** A guide dropped onto another one merges with it. */
  withoutDuplicates_(guides: Guide[]): Guide[] {
    const result: Guide[] = [];
    guides.forEach((guide) => GuideUtils.addTo(result, guide));
    return result;
  }

  override moveUnactiveToolAt(
    _col: number,
    _row: number,
    _frame: Frame,
    overlay: Frame,
    event: MouseEvent
  ): void {
    this.hideHighlightedPixel(overlay);
    if (!UserSettings.get(UserSettings.GUIDES_ENABLED)) {
      this.hoverIndex = -1;
      return;
    }
    const point = this.getPoint_(event);
    this.hoverIndex = GuideUtils.findNear(
      assertInitialized(app.piskelController, "piskelController").getGuides(),
      point.x,
      point.y,
      this.getGrabTolerance_(event)
    );
  }
}
