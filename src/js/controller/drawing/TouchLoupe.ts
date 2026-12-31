import { Theme } from "@/utils/Theme";
import { Constants } from "@/Constants";
import type { Frame } from "@/model/Frame";
import type { Layer } from "@/model/Layer";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { colorToInt } from "@/utils/core";

/** Sprite pixels shown on each side of the pixel under the finger. */
const RADIUS = 4;
const CELL = 12;
const SIZE = (RADIUS * 2 + 1) * CELL;
/** Screen pixels between the finger and the loupe, which sits above it. */
const GAP = 48;

const CHECKER_LIGHT = "#d5d5d5";
const CHECKER_DARK = "#b0b0b0";

/** Unpacks the 0xAABBGGRR integers that frames store. */
const unpack = function (color: number): [number, number, number, number] {
  return [
    color & 0xff,
    (color >>> 8) & 0xff,
    (color >>> 16) & 0xff,
    ((color >>> 24) & 0xff) / 255
  ];
};

/**
 * A magnifier shown above the finger while drawing on a touch screen, where
 * the finger hides the pixels it draws. It shows the pixels around the touch
 * point, all visible layers merged, with the tool preview on top and the
 * target pixel outlined.
 */
export class TouchLoupe {
  canvas: HTMLCanvasElement;
  transparent: number;

  constructor() {
    this.canvas = CanvasUtils.createCanvas(SIZE, SIZE, "touch-loupe");
    this.canvas.setAttribute("data-test-id", "touch-loupe");
    this.canvas.setAttribute("aria-hidden", "true");
    this.transparent = colorToInt(Constants.TRANSPARENT_COLOR);
    document.body.appendChild(this.canvas);
  }

  show(
    clientX: number,
    clientY: number,
    col: number,
    row: number,
    layers: Layer[],
    frameIndex: number,
    overlay: Frame
  ): void {
    this.draw_(col, row, layers, frameIndex, overlay);

    // Above the finger, or below it near the top of the screen.
    let top = clientY - GAP - SIZE;
    if (top < 4) {
      top = clientY + GAP;
    }
    const left = Math.min(
      window.innerWidth - SIZE - 4,
      Math.max(4, clientX - SIZE / 2)
    );
    this.canvas.style.left = left + "px";
    this.canvas.style.top = top + "px";
    this.canvas.classList.add("visible");
  }

  hide(): void {
    this.canvas.classList.remove("visible");
  }

  draw_(
    col: number,
    row: number,
    layers: Layer[],
    frameIndex: number,
    overlay: Frame
  ): void {
    const context = Dom.getContext2d(this.canvas);
    for (let dy = -RADIUS; dy <= RADIUS; dy++) {
      for (let dx = -RADIUS; dx <= RADIUS; dx++) {
        const x = (dx + RADIUS) * CELL;
        const y = (dy + RADIUS) * CELL;
        const c = col + dx;
        const r = row + dy;
        const inside = overlay.containsPixel(c, r);
        // Checkerboard for transparency, dark outside the sprite.
        if (!inside) {
          context.fillStyle = Theme.getCanvasColor();
          context.fillRect(x, y, CELL, CELL);
          continue;
        }
        const half = CELL / 2;
        context.fillStyle = CHECKER_LIGHT;
        context.fillRect(x, y, CELL, CELL);
        context.fillStyle = CHECKER_DARK;
        context.fillRect(x, y, half, half);
        context.fillRect(x + half, y + half, half, half);

        const color = this.getMergedColor_(c, r, layers, frameIndex, overlay);
        if (color) {
          context.fillStyle = color;
          context.fillRect(x, y, CELL, CELL);
        }
      }
    }

    // Outline the target pixel.
    const center = RADIUS * CELL;
    context.lineWidth = 2;
    context.strokeStyle = "#000000";
    context.strokeRect(center - 1, center - 1, CELL + 2, CELL + 2);
    context.strokeStyle = "#ffffff";
    context.strokeRect(center + 1, center + 1, CELL - 2, CELL - 2);
  }

  /** The color of a pixel as displayed: layers blended, then the overlay. */
  getMergedColor_(
    col: number,
    row: number,
    layers: Layer[],
    frameIndex: number,
    overlay: Frame
  ): string | null {
    let red = 0;
    let green = 0;
    let blue = 0;
    let alpha = 0;
    const blend = (color: number | null, opacity: number) => {
      if (color === null || color === this.transparent) {
        return;
      }
      const [r, g, b, a] = unpack(color);
      const top = a * opacity;
      const outAlpha = top + alpha * (1 - top);
      if (outAlpha <= 0) {
        return;
      }
      red = (r * top + red * alpha * (1 - top)) / outAlpha;
      green = (g * top + green * alpha * (1 - top)) / outAlpha;
      blue = (b * top + blue * alpha * (1 - top)) / outAlpha;
      alpha = outAlpha;
    };

    for (const layer of layers) {
      const frame = layer.getFrameAt(frameIndex);
      if (frame) {
        blend(frame.getPixel(col, row), layer.getOpacity());
      }
    }
    blend(overlay.getPixel(col, row), 1);

    if (alpha <= 0) {
      return null;
    }
    return (
      "rgba(" +
      Math.round(red) +
      "," +
      Math.round(green) +
      "," +
      Math.round(blue) +
      "," +
      alpha.toFixed(3) +
      ")"
    );
  }
}
