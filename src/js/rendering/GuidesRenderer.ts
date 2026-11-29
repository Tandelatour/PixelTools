import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { type Guide, GuideUtils } from "@/utils/GuideUtils";

/** Where the sprite is drawn in the drawing area. */
export type GuidesView = {
  zoom: number;
  offset: { x: number; y: number };
  margin: { x: number; y: number };
  displayWidth: number;
  displayHeight: number;
};

/** The guide being dragged, highlighted with its position. */
export type ActiveGuide = {
  index: number;
  /** The guide will be deleted on release (dragged out of the sprite). */
  removing: boolean;
};

const SHADOW_COLOR = "rgba(0, 0, 0, 0.55)";
const REMOVING_COLOR = "#FF004D";
const LABEL_FONT = "bold 11px sans-serif";

/**
 * Draws the guides on their own canvas, above the sprite and the tools
 * overlay. The canvas ignores pointer events: the drawing area below handles
 * them. It only redraws when something it shows changed.
 */
export class GuidesRenderer {
  canvas: HTMLCanvasElement;
  lastKey = "";

  constructor(container: HTMLElement) {
    this.canvas = CanvasUtils.createCanvas(1, 1, ["canvas", "guides-canvas"]);
    this.canvas.setAttribute("data-test-id", "guides-canvas");
    container.appendChild(this.canvas);
  }

  render(
    guides: Guide[],
    view: GuidesView,
    color: string,
    active: ActiveGuide | null
  ): void {
    const key = JSON.stringify([guides, view, color, active]);
    if (key === this.lastKey) {
      return;
    }
    this.lastKey = key;
    // The guides as text, such as "x 6,y 3", for tools and tests.
    this.canvas.dataset.guides = guides.map(GuideUtils.describe).join(",");

    const width = Math.max(1, Math.round(view.displayWidth));
    const height = Math.max(1, Math.round(view.displayHeight));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    const context = Dom.getContext2d(this.canvas);
    context.clearRect(0, 0, width, height);

    guides.forEach((guide, index) => {
      const isActive = active !== null && active.index === index;
      const lineColor = isActive && active.removing ? REMOVING_COLOR : color;
      const screen = this.toScreen_(guide, view);
      // Snap to the device pixel grid so a 1px line stays crisp.
      const p = Math.round(screen) + 0.5;
      const lineWidth = isActive ? 2 : 1;

      context.beginPath();
      if (guide.orientation === "vertical") {
        context.moveTo(p, 0);
        context.lineTo(p, height);
      } else {
        context.moveTo(0, p);
        context.lineTo(width, p);
      }
      // A dark outline keeps the guide visible on light and dark pixels.
      context.strokeStyle = SHADOW_COLOR;
      context.lineWidth = lineWidth + 2;
      context.stroke();
      context.strokeStyle = lineColor;
      context.lineWidth = lineWidth;
      context.stroke();

      if (isActive) {
        this.drawLabel_(context, guide, p, lineColor);
      }
    });
  }

  /** Screen coordinate of the guide line in the drawing area canvas. */
  toScreen_(guide: Guide, view: GuidesView): number {
    if (guide.orientation === "vertical") {
      return view.margin.x + (guide.position - view.offset.x) * view.zoom;
    }
    return view.margin.y + (guide.position - view.offset.y) * view.zoom;
  }

  drawLabel_(
    context: CanvasRenderingContext2D,
    guide: Guide,
    p: number,
    color: string
  ): void {
    const text = GuideUtils.describe(guide);
    context.font = LABEL_FONT;
    const textWidth = context.measureText(text).width;
    const boxWidth = textWidth + 8;
    const boxHeight = 16;
    const x = guide.orientation === "vertical" ? p + 4 : 4;
    const y = guide.orientation === "vertical" ? 4 : p + 4;
    context.fillStyle = SHADOW_COLOR;
    context.fillRect(x, y, boxWidth, boxHeight);
    context.fillStyle = color;
    context.textBaseline = "middle";
    context.fillText(text, x + 4, y + boxHeight / 2);
  }

  clear(): void {
    this.lastKey = "";
    Dom.getContext2d(this.canvas).clearRect(
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
  }
}
