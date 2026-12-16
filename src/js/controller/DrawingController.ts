import { Constants } from "@/Constants";
import { Events } from "@/Events";
import { app } from "@/app";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import { Frame } from "@/model/Frame";
import { CompositeRenderer } from "@/rendering/CompositeRenderer";
import { OnionSkinRenderer } from "@/rendering/OnionSkinRenderer";
import { CachedFrameRenderer } from "@/rendering/frame/CachedFrameRenderer";
import { GuidesRenderer } from "@/rendering/GuidesRenderer";
import { LayersRenderer } from "@/rendering/layer/LayersRenderer";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import type { BaseTool } from "@/tools/drawing/BaseTool";
import { GuideTool } from "@/tools/drawing/GuideTool";
import { Dom } from "@/utils/Dom";
import { UserAgent } from "@/utils/UserAgent";
import { I18n } from "@/i18n/I18n";
import { UserSettings } from "@/utils/UserSettings";
import { assertInitialized, colorToInt, intToColor } from "@/utils/core";
import { MobileLayoutController } from "./MobileLayoutController";
import { DragHandler } from "./drawing/DragHandler";
import { TouchLoupe } from "./drawing/TouchLoupe";
import type { PublicPiskelController } from "./piskel/PublicPiskelController";

const computedLineheightForScrollEvents =
  parseFloat(getComputedStyle(document.documentElement).lineHeight) || 16;

/** Touch events go through the same handlers as mouse events. */
type DrawingEvent = MouseEvent & { changedTouches?: TouchList };

/** Milliseconds a first touch waits for a second finger before drawing. */
const TOUCH_DRAW_DELAY = 70;

/** A multi-finger tap shorter than this is a gesture (undo, redo). */
const TAP_GESTURE_DURATION = 300;

/** Screen pixels fingers may move during a tap gesture. */
const TAP_GESTURE_SLOP = 12;

/**
 * - pending: a finger is down, waiting to see if a second one comes.
 * - draw: a finger or a stylus draws.
 * - pinch: two fingers or more zoom and pan; a quick tap is a gesture.
 * - pan: one finger pans, once a stylus was used (the stylus draws).
 * - ignore: a touch to discard, such as a palm while a stylus draws.
 */
type TouchMode = "none" | "pending" | "draw" | "pinch" | "pan" | "ignore";

type PinchState = {
  distance: number;
  zoom: number;
  anchorX: number;
  anchorY: number;
  midX: number;
  midY: number;
};

/** A multi-finger touch that may turn out to be a tap gesture. */
type TapGesture = {
  startTime: number;
  maxTouches: number;
  moved: boolean;
  zoom: number;
  offset: { x: number; y: number };
};

type PanState = {
  clientX: number;
  clientY: number;
  offset: { x: number; y: number };
};

/** Safari reports Apple Pencil touches with touchType "stylus". */
type StylusTouch = Touch & { touchType?: string };

function distance_(a: Touch, b: Touch): number {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

function midpoint_(a: Touch, b: Touch): { x: number; y: number } {
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2
  };
}

export class DrawingController {
  piskelController: PublicPiskelController;
  dragHandler: DragHandler;
  overlayFrame: Frame;
  container: HTMLElement;
  overlayRenderer: CachedFrameRenderer;
  onionSkinRenderer: OnionSkinRenderer;
  layersRenderer: LayersRenderer;
  renderer: CachedFrameRenderer;
  compositeRenderer: CompositeRenderer;
  isClicked: boolean;
  previousMousemoveTime: number;
  currentToolBehavior: BaseTool | null;
  resizeObserver: ResizeObserver | null;
  resizeTimer: number | undefined;
  isPickingColor: boolean | undefined;
  _clientX: number | undefined;
  _clientY: number | undefined;
  flashColorPickerTimer: number | undefined;
  touchMode: TouchMode = "none";
  pendingTouchEvent: Event | null = null;
  pendingTouchTimer: number | undefined;
  pinch: PinchState | null = null;
  tapGesture: TapGesture | null = null;
  pan: PanState | null = null;
  /** The touch that draws, so that other fingers (a palm) are ignored. */
  drawTouchId: number | null = null;
  drawTouchIsStylus = false;
  /** Pointer type of the last pointerdown, which comes before touchstart. */
  lastPointerType = "";
  /** True while a stylus is on the screen. */
  penDown = false;
  /**
   * Once a stylus was used, it alone draws and a single finger pans, as in
   * most drawing apps for tablets.
   */
  penMode = false;
  /** Set by the "move" button of the zoom controls: one finger pans. */
  handMode = false;
  guidesRenderer: GuidesRenderer;
  touchLoupe: TouchLoupe | null = null;

  constructor(
    piskelController: PublicPiskelController,
    container: HTMLElement
  ) {
    /**
     * @public
     */
    this.piskelController = piskelController;

    this.dragHandler = new DragHandler(this);

    /**
     * @public
     */
    this.overlayFrame = Frame.createEmptyFromFrame(
      piskelController.getCurrentFrame()
    );

    /**
     * @private
     */
    this.container = container;

    const cfg = {
      zoom: this.calculateZoom_(),
      supportGridRendering: false,
      height: this.getContainerHeight_(),
      width: this.getContainerWidth_(),
      xOffset: 0,
      yOffset: 0
    };

    this.overlayRenderer = new CachedFrameRenderer(this.container, cfg, [
      "canvas-overlay"
    ]);
    this.onionSkinRenderer = OnionSkinRenderer.createInContainer(
      this.container,
      cfg,
      piskelController
    );
    this.layersRenderer = new LayersRenderer(
      this.container,
      cfg,
      piskelController
    );
    cfg.supportGridRendering = true;
    this.renderer = new CachedFrameRenderer(this.container, cfg, [
      "drawing-canvas"
    ]);

    this.guidesRenderer = new GuidesRenderer(this.container);

    this.compositeRenderer = new CompositeRenderer();
    this.compositeRenderer
      .add(this.overlayRenderer)
      .add(this.renderer)
      .add(this.layersRenderer)
      .add(this.onionSkinRenderer);

    // State of drawing controller:
    this.isClicked = false;
    this.previousMousemoveTime = 0;
    this.currentToolBehavior = null;
    this.resizeObserver = null;
  }

  init(): void {
    this.initMouseBehavior();

    $.subscribe(Events.TOOL_SELECTED, (_evt, toolBehavior) => {
      this.currentToolBehavior = toolBehavior;
      this.overlayFrame.clear();
    });

    $.subscribe(
      Events.USER_SETTINGS_CHANGED,
      this.onUserSettingsChange_.bind(this)
    );
    $.subscribe(Events.FRAME_SIZE_CHANGED, this.onFrameSizeChange_.bind(this));

    const shortcuts = Shortcuts;
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.RESET_ZOOM,
      this.resetZoom_.bind(this)
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.INCREASE_ZOOM,
      this.updateZoom_.bind(this, 1)
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.DECREASE_ZOOM,
      this.updateZoom_.bind(this, -1)
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.OFFSET_UP,
      this.updateOffset_.bind(this, "up")
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.OFFSET_RIGHT,
      this.updateOffset_.bind(this, "right")
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.OFFSET_DOWN,
      this.updateOffset_.bind(this, "down")
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.OFFSET_LEFT,
      this.updateOffset_.bind(this, "left")
    );
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      shortcuts.MISC.TOGGLE_GUIDES,
      () => {
        UserSettings.set(
          UserSettings.GUIDES_ENABLED,
          !UserSettings.get(UserSettings.GUIDES_ENABLED)
        );
      }
    );

    window.setTimeout(() => {
      this.relayout_();
      this.resetZoom_();
    }, 100);

    this.resizeObserver = new ResizeObserver(() => {
      this.requestRelayout_();
    });

    const container = Dom.getElement<HTMLElement>("#main-wrapper");
    this.resizeObserver.observe(container);
  }

  initMouseBehavior(): void {
    this.container.addEventListener("mousedown", this.onMousedown_.bind(this));

    this.container.addEventListener("wheel", this.onMousewheel_.bind(this));

    window.addEventListener("mouseup", this.onMouseup_.bind(this));
    window.addEventListener("mousemove", this.onMousemove_.bind(this));
    window.addEventListener("keyup", this.onKeyup_.bind(this));
    // Touches start on the drawing area only, so the rest of the page still
    // scrolls and takes taps. Not passive: drawing must not scroll the page.
    this.container.addEventListener(
      "touchstart",
      this.onTouchstart_.bind(this),
      { passive: false }
    );
    window.addEventListener("touchmove", this.onTouchmove_.bind(this), {
      passive: false
    });
    window.addEventListener("touchend", this.onTouchend_.bind(this));
    window.addEventListener("touchcancel", this.onTouchend_.bind(this));
    // Pointer events tell a stylus from a finger, and come before the touch
    // events of the same contact.
    this.container.addEventListener(
      "pointerdown",
      (event: PointerEvent) => {
        this.lastPointerType = event.pointerType;
        if (event.pointerType === "pen") {
          this.penDown = true;
          this.enterPenMode_();
        }
      },
      { capture: true }
    );
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType === "pen") {
        this.penDown = false;
      }
    };
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    // Deactivate right click:
    document.body.addEventListener(
      "contextmenu",
      this.onCanvasContextMenu_.bind(this)
    );
  }

  requestRelayout_(): void {
    if (this.resizeTimer) {
      window.clearInterval(this.resizeTimer);
    }
    this.resizeTimer = window.setTimeout(this.relayout_.bind(this), 200);
  }

  relayout_(): void {
    const initialWidth = this.compositeRenderer.getDisplaySize().width;

    this.compositeRenderer.setDisplaySize(
      this.getContainerWidth_(),
      this.getContainerHeight_()
    );
    const ratio = this.compositeRenderer.getDisplaySize().width / initialWidth;
    const newZoom = ratio * this.compositeRenderer.getZoom();
    this.compositeRenderer.setZoom(newZoom);

    $.publish(Events.ZOOM_CHANGED);
  }

  /**
   * @private
   */
  onUserSettingsChange_(_evt: JQueryEvent, settingsName: string): void {
    if (settingsName == "SHOW_GRID") {
      console.warn("DrawingController:onUserSettingsChange_ not implemented !");
    } else if (
      settingsName == UserSettings.ONION_SKIN ||
      settingsName == UserSettings.LAYER_PREVIEW
    ) {
      this.onionSkinRenderer.clear();
      this.onionSkinRenderer.flush();
      this.layersRenderer.clear();
      this.layersRenderer.flush();
      this.render();
    }
  }

  onFrameSizeChange_(): void {
    this.compositeRenderer.setDisplaySize(
      this.getContainerWidth_(),
      this.getContainerHeight_()
    );
    this.compositeRenderer.setZoom(this.calculateZoom_());
    this.compositeRenderer.setOffset(0, 0);
    $.publish(Events.ZOOM_CHANGED);
  }

  /**
   * One finger draws, two fingers pinch to zoom and pan. The first touch waits
   * TOUCH_DRAW_DELAY before drawing, so that a pinch whose second finger lands
   * a moment later doesn't leave a stray pixel. A quick tap with two fingers
   * undoes, with three fingers redoes.
   *
   * A stylus draws at once. After a stylus was used, a single finger pans
   * instead of drawing, and touches are ignored while the stylus is down
   * (palm rejection).
   */
  onTouchstart_(event: Event): void {
    const touchEvent = event as TouchEvent;
    const touches = touchEvent.touches;
    event.preventDefault();

    const newTouch = touchEvent.changedTouches[0] as StylusTouch | undefined;
    const isStylus =
      this.lastPointerType === "pen" || newTouch?.touchType === "stylus";
    if (isStylus) {
      this.enterPenMode_();
    }

    if (this.touchMode === "draw" || this.touchMode === "ignore") {
      // Another finger or a palm while drawing: keep drawing with the first.
      return;
    }

    if (this.penDown && !isStylus) {
      // A palm resting while the stylus draws (stylus as mouse events).
      this.touchMode = "ignore";
      return;
    }

    if (touches.length >= 2) {
      if (this.touchMode === "pending") {
        this.cancelPendingTouch_();
      }
      if (this.touchMode === "pan") {
        this.pan = null;
      }
      if (!this.tapGesture) {
        this.tapGesture = {
          startTime: Date.now(),
          maxTouches: touches.length,
          moved: false,
          zoom: this.renderer.getZoom(),
          offset: this.getOffset()
        };
      }
      this.tapGesture.maxTouches = Math.max(
        this.tapGesture.maxTouches,
        touches.length
      );
      this.startPinch_(touches[0], touches[1]);
      return;
    }

    if (!newTouch) {
      return;
    }

    if (isStylus) {
      this.drawTouchId = newTouch.identifier;
      this.drawTouchIsStylus = true;
      this.touchMode = "pending";
      this.pendingTouchEvent = event;
      this.startTouchDraw_();
      return;
    }

    if (this.penMode || this.handMode) {
      this.startPan_(newTouch);
      return;
    }

    this.drawTouchId = newTouch.identifier;
    this.drawTouchIsStylus = false;
    this.touchMode = "pending";
    this.pendingTouchEvent = event;
    this.pendingTouchTimer = window.setTimeout(
      () => this.startTouchDraw_(),
      TOUCH_DRAW_DELAY
    );
  }

  onTouchmove_(event: Event): void {
    const touchEvent = event as TouchEvent;
    const touches = touchEvent.touches;
    if (this.touchMode === "none") {
      return;
    }
    event.preventDefault();
    if (this.touchMode === "ignore") {
      return;
    }
    if (this.touchMode === "pinch") {
      if (touches.length >= 2) {
        this.updatePinch_(touches[0], touches[1]);
      }
      return;
    }
    if (this.touchMode === "pan") {
      this.updatePan_(touches[0]);
      return;
    }
    const drawTouch = this.findDrawTouch_(touchEvent.changedTouches);
    if (!drawTouch) {
      // Another finger moved, such as a palm: not the one that draws.
      return;
    }
    if (this.touchMode === "pending") {
      this.startTouchDraw_();
    }
    this.onMousemove_(event as DrawingEvent);
    this.updateLoupe_(drawTouch.clientX, drawTouch.clientY);
  }

  onTouchend_(event: Event): void {
    const touchEvent = event as TouchEvent;
    const touches = touchEvent.touches;
    if (this.touchMode === "pinch" || this.touchMode === "pan") {
      if (touches.length === 0) {
        this.endTapGesture_();
        this.touchMode = "none";
        this.pinch = null;
        this.pan = null;
      }
      return;
    }
    if (this.touchMode === "ignore") {
      if (touches.length === 0) {
        this.touchMode = "none";
      }
      return;
    }
    if (
      this.touchMode !== "none" &&
      !this.findDrawTouch_(touchEvent.changedTouches)
    ) {
      // Another finger lifted: the drawing one is still down.
      return;
    }
    if (this.touchMode === "pending") {
      // A quick tap: draw it now, then release it below.
      this.startTouchDraw_();
    }
    if (this.touchMode === "draw") {
      this.touchMode = "none";
      this.hideLoupe_();
      this.onMouseup_(event as DrawingEvent);
      this.drawTouchId = null;
    }
  }

  /** The touch that draws, among the changed touches of an event. */
  findDrawTouch_(touches: TouchList): Touch | null {
    for (let i = 0; i < touches.length; i++) {
      if (touches[i].identifier === this.drawTouchId) {
        return touches[i];
      }
    }
    return null;
  }

  startTouchDraw_(): void {
    const event = this.pendingTouchEvent;
    this.cancelPendingTouch_();
    if (event) {
      this.touchMode = "draw";
      this.onMousedown_(event as DrawingEvent);
      const touch = this.findDrawTouch_((event as TouchEvent).changedTouches);
      if (touch) {
        this.updateLoupe_(touch.clientX, touch.clientY);
      }
    }
  }

  cancelPendingTouch_(): void {
    window.clearTimeout(this.pendingTouchTimer);
    this.pendingTouchTimer = undefined;
    this.pendingTouchEvent = null;
    this.touchMode = "none";
  }

  startPinch_(a: Touch, b: Touch): void {
    const zoom = this.renderer.getZoom();
    const mid = midpoint_(a, b);
    const local = this.toLocalPoint_(mid);
    const offset = this.getOffset();
    this.touchMode = "pinch";
    this.pinch = {
      distance: Math.max(1, distance_(a, b)),
      zoom: zoom,
      // The sprite point under the fingers, which stays under them.
      anchorX: offset.x + local.x / zoom,
      anchorY: offset.y + local.y / zoom,
      midX: mid.x,
      midY: mid.y
    };
  }

  updatePinch_(a: Touch, b: Touch): void {
    const pinch = this.pinch;
    if (!pinch) {
      return;
    }
    const distance = distance_(a, b);
    const mid = midpoint_(a, b);
    if (
      this.tapGesture &&
      (Math.abs(distance - pinch.distance) > TAP_GESTURE_SLOP ||
        Math.hypot(mid.x - pinch.midX, mid.y - pinch.midY) > TAP_GESTURE_SLOP)
    ) {
      this.tapGesture.moved = true;
    }
    const zoom = (pinch.zoom * distance) / pinch.distance;
    this.compositeRenderer.setZoom(zoom);
    const newZoom = this.renderer.getZoom();
    const local = this.toLocalPoint_(mid);
    this.setOffset(
      pinch.anchorX - local.x / newZoom,
      pinch.anchorY - local.y / newZoom
    );
  }

  /**
   * After all fingers of a multi-finger touch lifted: a short touch that
   * barely moved is a tap, undo with two fingers, redo with three. The
   * small zoom change of the tap itself is reverted.
   */
  endTapGesture_(): void {
    const gesture = this.tapGesture;
    this.tapGesture = null;
    if (
      !gesture ||
      gesture.moved ||
      Date.now() - gesture.startTime > TAP_GESTURE_DURATION
    ) {
      return;
    }
    this.compositeRenderer.setZoom(gesture.zoom);
    this.setOffset(gesture.offset.x, gesture.offset.y);
    const historyService = assertInitialized(
      app.historyService,
      "historyService"
    );
    if (gesture.maxTouches === 2) {
      historyService.undo();
    } else if (gesture.maxTouches === 3) {
      historyService.redo();
    }
  }

  startPan_(touch: Touch): void {
    this.touchMode = "pan";
    this.pan = {
      clientX: touch.clientX,
      clientY: touch.clientY,
      offset: this.getOffset()
    };
  }

  updatePan_(touch: Touch | undefined): void {
    const pan = this.pan;
    if (!pan || !touch) {
      return;
    }
    const zoom = this.renderer.getZoom();
    this.setOffset(
      pan.offset.x - (touch.clientX - pan.clientX) / zoom,
      pan.offset.y - (touch.clientY - pan.clientY) / zoom
    );
  }

  enterPenMode_(): void {
    if (this.penMode) {
      return;
    }
    this.penMode = true;
    $.publish(Events.SHOW_NOTIFICATION, [
      {
        content: I18n.t(
          "Stylus detected: the stylus draws, one finger moves the drawing."
        ),
        hideDelay: 4000
      }
    ]);
  }

  /** Shows the loupe above the finger that draws (not for a stylus). */
  updateLoupe_(clientX: number, clientY: number): void {
    if (this.drawTouchIsStylus || !UserSettings.get(UserSettings.TOUCH_LOUPE)) {
      return;
    }
    if (!this.touchLoupe) {
      this.touchLoupe = new TouchLoupe();
    }
    const coords = this.getSpriteCoordinates(clientX, clientY);
    this.touchLoupe.show(
      clientX,
      clientY,
      coords.x,
      coords.y,
      this.piskelController.getLayers(),
      this.piskelController.getCurrentFrameIndex(),
      this.overlayFrame
    );
  }

  hideLoupe_(): void {
    if (this.touchLoupe) {
      this.touchLoupe.hide();
    }
  }

  /**
   * Screen point of a mouse event, or of the drawing touch of a touch event.
   */
  getClientPoint_(event: DrawingEvent): { x: number; y: number } {
    const touches = event.changedTouches;
    if (touches && touches.length) {
      const touch = this.findDrawTouch_(touches) || touches[0];
      return { x: touch.clientX, y: touch.clientY };
    }
    return { x: event.clientX, y: event.clientY };
  }

  /** Sprite coordinates of an event, with fractions: see GuideTool. */
  getPreciseSpriteCoordinates(event: DrawingEvent): { x: number; y: number } {
    const point = this.getClientPoint_(event);
    return this.renderer.getPreciseCoordinates(point.x, point.y);
  }

  /** Screen point to a point in the drawing area, past its margins. */
  toLocalPoint_(point: { x: number; y: number }): { x: number; y: number } {
    const rect = this.container.getBoundingClientRect();
    return {
      x: point.x - rect.left - this.renderer.margin.x,
      y: point.y - rect.top - this.renderer.margin.y
    };
  }

  /**
   * @private
   */
  onMousedown_(event: DrawingEvent): void {
    $.publish(Events.MOUSE_EVENT, [event, this]);
    if (this.piskelController.getCurrentLayer().isLocked()) {
      return;
    }
    const frame = this.piskelController.getCurrentFrame();
    const point = this.getClientPoint_(event);
    const coords = this.getSpriteCoordinates(point.x, point.y);

    this.isClicked = true;

    if (event.button === Constants.MIDDLE_BUTTON) {
      this.dragHandler.startDrag(event.clientX, event.clientY);
    } else if (
      event.altKey &&
      !assertInitialized(
        this.currentToolBehavior,
        "currentToolBehavior"
      ).supportsAlt()
    ) {
      assertInitialized(
        this.currentToolBehavior,
        "currentToolBehavior"
      ).hideHighlightedPixel(this.overlayFrame);
      this.isPickingColor = true;
    } else {
      assertInitialized(
        this.currentToolBehavior,
        "currentToolBehavior"
      ).hideHighlightedPixel(this.overlayFrame);
      $.publish(Events.TOOL_PRESSED);
      assertInitialized(
        this.currentToolBehavior,
        "currentToolBehavior"
      ).applyToolAt(coords.x, coords.y, frame, this.overlayFrame, event);
      this.drawMirrorPreview_();
    }
  }

  /**
   * @private
   */
  onMousemove_(event: DrawingEvent): void {
    const point = this.getClientPoint_(event);
    this._clientX = point.x;
    this._clientY = point.y;

    const currentTime = new Date().getTime();
    // Throttling of the mousemove event:

    if (
      currentTime - this.previousMousemoveTime >
      Constants.MOUSEMOVE_THROTTLING
    ) {
      this.moveTool_(Number(this._clientX), Number(this._clientY), event);
      this.previousMousemoveTime = currentTime;
    }
  }

  /**
   * @private
   */
  onKeyup_(event: Event): void {
    // moveTool_ only reads the modifier keys, available on both event types.
    this.moveTool_(
      Number(this._clientX),
      Number(this._clientY),
      event as MouseEvent
    );
  }

  moveTool_(x: number, y: number, event: MouseEvent): void {
    const coords = this.getSpriteCoordinates(x, y);
    const currentFrame = this.piskelController.getCurrentFrame();

    if (this.isClicked) {
      if (
        assertInitialized(
          app.mouseStateService,
          "mouseStateService"
        ).isMiddleButtonPressed()
      ) {
        this.dragHandler.updateDrag(x, y);
      } else if (this.isPickingColor) {
        // Nothing to do on mousemove when picking a color with ALT+click.
      } else {
        $.publish(Events.MOUSE_EVENT, [event, this]);
        assertInitialized(
          this.currentToolBehavior,
          "currentToolBehavior"
        ).moveToolAt(
          coords.x | 0,
          coords.y | 0,
          currentFrame,
          this.overlayFrame,
          event
        );
        this.drawMirrorPreview_();
      }
    } else {
      assertInitialized(
        this.currentToolBehavior,
        "currentToolBehavior"
      ).moveUnactiveToolAt(
        coords.x,
        coords.y,
        currentFrame,
        this.overlayFrame,
        event
      );
    }
    $.publish(Events.CURSOR_MOVED, [coords.x, coords.y]);
  }

  /** Draw the reflected half of an in-progress drawing operation. */
  drawMirrorPreview_(): void {
    if (!app.mirrorModeService?.isApplyingToCurrentTool()) {
      return;
    }

    const source = this.overlayFrame.clone();
    const transparent = colorToInt(Constants.TRANSPARENT_COLOR);
    source.forEachPixel((color, col, row) => {
      if (color !== transparent) {
        this.overlayFrame.setPixel(source.getWidth() - col - 1, row, color);
      }
    });
  }

  onMousewheel_(evt: WheelEvent): void {
    // Normalize mousewheel:
    let delta;
    if (evt.deltaMode === 2) {
      // DOM_DELTA_PAGE
      delta = -1 * evt.deltaY * window.innerHeight;
    } else if (evt.deltaMode === 1) {
      // DOM_DELTA_LINE
      delta = -1 * evt.deltaY * computedLineheightForScrollEvents; // Firefox uses line delta on desktop.
    } else {
      // DOM_DELTA_PIXEL
      delta = -1 * evt.deltaY; // Default and most common case.
    }

    delta = delta || 0;
    let modifier = delta / 120;

    if (UserAgent.isMac ? evt.metaKey : evt.ctrlKey) {
      modifier = modifier * 5;
      // prevent default to prevent the default browser UI resize
      evt.preventDefault();
    }

    const coords = this.getSpriteCoordinates(evt.clientX, evt.clientY);
    this.updateZoom_(modifier, coords);
  }

  /**
   * Update the current viewport offset of 1 pixel in the provided direction.
   * Direction can be one of 'up', 'right', 'down', 'left'.
   * Callback for the OFFSET_${DIR} shortcuts.
   */
  updateOffset_(direction: string): void {
    const off = this.getOffset();
    if (direction === "up") {
      off.y -= 1;
    } else if (direction === "right") {
      off.x += 1;
    } else if (direction === "down") {
      off.y += 1;
    } else if (direction === "left") {
      off.x -= 1;
    }

    this.setOffset(off.x, off.y);
  }

  /**
   * Update the current zoom level by a given multiplier.
   *
   * @param {Number} zoomMultiplier: factor by which the zoom should be modified. Negative
   *        values will decrease the zoom, positive values will increase it.
   * @param {Object} centerCoords, optional:
   *        - {Number} x: x coordinate of the desired center the zoomed canvas
   *        - {Number} y: y coordinate of the desired center the zoomed canvas
   */
  updateZoom_(
    zoomMultiplier: number,
    centerCoords?: { x: number; y: number } | string
  ): void {
    if (zoomMultiplier === 0) {
      return;
    }

    const off = this.getOffset();
    const oldWidth = this.getContainerWidth_() / this.renderer.getZoom();
    const oldHeight = this.getContainerHeight_() / this.renderer.getZoom();

    const step = zoomMultiplier * this.getZoomStep_();
    this.setZoom_(this.renderer.getZoom() + step);

    if (typeof centerCoords === "object") {
      const xRatio = (centerCoords.x - off.x) / oldWidth;
      const yRatio = (centerCoords.y - off.y) / oldHeight;
      const newWidth = this.getContainerWidth_() / this.renderer.getZoom();
      const newHeight = this.getContainerHeight_() / this.renderer.getZoom();
      this.setOffset(
        off.x - (newWidth - oldWidth) * xRatio,
        off.y - (newHeight - oldHeight) * yRatio
      );
    }
  }

  /**
   * @private
   */
  onMouseup_(event: DrawingEvent): void {
    if (!this.isClicked) {
      return;
    }

    const point = this.getClientPoint_(event);
    const coords = this.getSpriteCoordinates(point.x, point.y);

    // A mouse button was clicked on the drawing canvas before this mouseup event,
    // the user was probably drawing on the canvas.
    // Note: The mousemove movement (and the mouseup) may end up outside
    // of the drawing canvas.

    this.isClicked = false;

    const isMiddleButton = assertInitialized(
      app.mouseStateService,
      "mouseStateService"
    ).isMiddleButtonPressed();
    const isMiddleClick = isMiddleButton && !this.dragHandler.isDragging();
    const isMiddleDrag = isMiddleButton && this.dragHandler.isDragging();

    if (this.isPickingColor || isMiddleClick) {
      // Picking color after ALT+click or middle mouse button click.
      this.pickColorAt_(coords);
      this.isPickingColor = false;
      // Flash the cursor to briefly show the colorpicker cursor.
      this.flashColorPicker_();
    } else if (isMiddleDrag) {
      // Stop the drag handler after a middle button drag action.
      this.dragHandler.stopDrag();
    } else {
      // Regular tool click, release the current tool.
      assertInitialized(
        this.currentToolBehavior,
        "currentToolBehavior"
      ).releaseToolAt(
        coords.x,
        coords.y,
        this.piskelController.getCurrentFrame(),
        this.overlayFrame,
        event
      );
      $.publish(Events.TOOL_RELEASED);
    }

    $.publish(Events.MOUSE_EVENT, [event, this]);
  }

  /**
   * Send a COLOR selection event for the color contained at the provided coordinates.
   * No-op if the coordinate is outside of the drawing canvas.
   * @param  {Object} coords {x: Number, y: Number}
   */
  pickColorAt_(coords: { x: number; y: number }): void {
    const frame = this.piskelController.getCurrentFrame();
    if (!frame.containsPixel(coords.x, coords.y)) {
      return;
    }

    const color = intToColor(frame.getPixel(coords.x, coords.y));
    const isRightButton = assertInitialized(
      app.mouseStateService,
      "mouseStateService"
    ).isRightButtonPressed();
    const evt = isRightButton
      ? Events.SELECT_SECONDARY_COLOR
      : Events.SELECT_PRIMARY_COLOR;
    $.publish(evt, [color]);
  }

  flashColorPicker_(): void {
    document.body.classList.add("tool-colorpicker");
    document.body.classList.remove(
      assertInitialized(
        assertInitialized(this.currentToolBehavior, "currentToolBehavior")
          .toolId,
        "toolId"
      )
    );
    window.clearTimeout(this.flashColorPickerTimer);
    this.flashColorPickerTimer = window.setTimeout(() => {
      document.body.classList.remove("tool-colorpicker");
      document.body.classList.add(
        assertInitialized(
          assertInitialized(this.currentToolBehavior, "currentToolBehavior")
            .toolId,
          "toolId"
        )
      );
    }, 200);
  }

  /**
   * Translate absolute x,y screen coordinates into sprite coordinates
   * @param  {Number} screenX
   * @param  {Number} screenY
   * @return {Object} {x:Number, y:Number}
   */
  getSpriteCoordinates(
    screenX: number,
    screenY: number
  ): { x: number; y: number } {
    return this.renderer.getCoordinates(screenX, screenY);
  }

  getScreenCoordinates(
    spriteX: number,
    spriteY: number
  ): { x: number; y: number } {
    return this.renderer.reverseCoordinates(spriteX, spriteY);
  }

  /**
   * @private
   */
  onCanvasContextMenu_(event: Event): false | undefined {
    // closest() not really available everywhere yet, just skip if missing.
    if (
      (event.target as HTMLElement).closest &&
      (event.target as HTMLElement).closest("#drawing-canvas-container")
    ) {
      // Deactivate right click on drawing canvas only.
      event.preventDefault();
      event.stopPropagation();
      event.cancelBubble = true;
      return false;
    }
  }

  render(): void {
    const currentFrame = this.piskelController.getCurrentFrame();
    // Match the layer panel and the exported preview: the active layer must
    // keep its own opacity instead of becoming artificially opaque while edited.
    const drawingCanvas = assertInitialized(
      this.renderer.displayCanvas,
      "drawingCanvas"
    );
    drawingCanvas.style.opacity = String(
      this.piskelController.getCurrentLayer().getOpacity()
    );
    if (!currentFrame.isSameSize(this.overlayFrame)) {
      this.overlayFrame = Frame.createEmptyFromFrame(currentFrame);
    }

    if (UserSettings.get(UserSettings.ONION_SKIN)) {
      this.onionSkinRenderer.render();
    }

    if (UserSettings.get(UserSettings.LAYER_PREVIEW)) {
      this.layersRenderer.render();
    }

    this.renderer.render(currentFrame);
    this.overlayRenderer.render(this.overlayFrame);
    this.renderGuides_();
  }

  renderGuides_(): void {
    const tool = this.currentToolBehavior;
    const guideTool = tool instanceof GuideTool ? tool : null;
    const spriteGuides = this.piskelController.getGuides();
    let guides = spriteGuides;
    if (!UserSettings.get(UserSettings.GUIDES_ENABLED)) {
      guides = [];
    } else if (guideTool) {
      guides = guideTool.getDisplayedGuides(spriteGuides);
    }
    const size = this.renderer.getDisplaySize();
    this.guidesRenderer.render(
      guides,
      {
        zoom: this.renderer.getZoom(),
        offset: this.renderer.getOffset(),
        margin: { x: this.renderer.margin.x, y: this.renderer.margin.y },
        displayWidth: size.width,
        displayHeight: size.height
      },
      UserSettings.get(UserSettings.GUIDE_COLOR),
      guideTool ? guideTool.getActiveGuide() : null
    );
  }

  /**
   * @private
   */
  calculateZoom_(): number {
    const frameHeight = this.piskelController.getCurrentFrame().getHeight();
    const frameWidth = this.piskelController.getCurrentFrame().getWidth();

    return Math.min(
      this.getAvailableWidth_() / frameWidth,
      this.getAvailableHeight_() / frameHeight
    );
  }

  getAvailableHeight_(): number {
    return Dom.getElement<HTMLElement>("#main-wrapper").getBoundingClientRect()
      .height;
  }

  getSelectorWidth_(selector: string): number {
    return Dom.getElement<HTMLElement>(selector).getBoundingClientRect().width;
  }

  getAvailableWidth_(): number {
    const comfortMargin = 10;
    if (MobileLayoutController.isActive()) {
      // The columns are drawers over the drawing area: it gets the full width.
      return this.getSelectorWidth_("#main-wrapper") - comfortMargin;
    }

    const leftSectionWidth = this.getSelectorWidth_(".left-column");
    const rightSectionWidth = this.getSelectorWidth_(".right-column");
    const toolsContainerWidth = this.getSelectorWidth_("#tool-section");
    const settingsContainerWidth = this.getSelectorWidth_(
      "#application-action-section"
    );

    const usedWidth =
      leftSectionWidth +
      rightSectionWidth +
      toolsContainerWidth +
      settingsContainerWidth;
    const availableWidth = this.getSelectorWidth_("#main-wrapper") - usedWidth;

    return availableWidth - comfortMargin;
  }

  getContainerHeight_(): number {
    return this.getAvailableHeight_();
  }

  getContainerWidth_(): number {
    return this.getAvailableWidth_();
  }

  getRenderer(): CompositeRenderer {
    return this.compositeRenderer;
  }

  getOffset(): { x: number; y: number } {
    return this.compositeRenderer.getOffset();
  }

  setOffset(x: number, y: number): void {
    this.compositeRenderer.setOffset(x, y);
    $.publish(Events.ZOOM_CHANGED);
  }

  /** Zooms in (1) or out (-1) around the middle of the drawing area. */
  zoomAtCenter(direction: number): void {
    const off = this.getOffset();
    const zoom = this.renderer.getZoom();
    this.updateZoom_(direction * 3, {
      x: off.x + this.getContainerWidth_() / zoom / 2,
      y: off.y + this.getContainerHeight_() / zoom / 2
    });
  }

  /** Turns the "move" mode on or off: one finger then pans instead of drawing. */
  setHandMode(enabled: boolean): void {
    this.handMode = enabled;
    this.container.classList.toggle("hand-mode", enabled);
  }

  /** Fits the whole drawing in the drawing area, centered. */
  fitToScreen(): void {
    this.resetZoom_();
    this.setOffset(0, 0);
  }

  resetZoom_(): void {
    this.setZoom_(this.calculateZoom_());
  }

  getZoomStep_(): number {
    return Math.max(0.1, this.renderer.getZoom() / 15);
  }

  setZoom_(zoom: number): void {
    this.compositeRenderer.setZoom(zoom);
    $.publish(Events.ZOOM_CHANGED);
  }
}
