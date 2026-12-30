/** Weight of a neighbor, by its distance on each axis (3x3 gaussian). */
const WEIGHTS = [2, 1];

/**
 * Returns the pixel at (col, row), as stored in a frame (0xAABBGGRR), mixed
 * with its 8 neighbors. Neighbors out of the frame are ignored, and
 * transparent ones never tint the result.
 *
 * By default the pixel keeps its own transparency, so the outline of a sprite
 * stays sharp. With `blurAlpha`, transparency is mixed too and the edges fade.
 */
export const blurPixel = function (
  pixels: Uint32Array,
  width: number,
  height: number,
  col: number,
  row: number,
  blurAlpha: boolean
): number {
  const pixel = pixels[row * width + col];
  if (pixel >>> 24 === 0 && !blurAlpha) {
    return pixel;
  }

  let r = 0;
  let g = 0;
  let b = 0;
  let alphaSum = 0;
  let weightSum = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = col + dx;
      const y = row + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) {
        continue;
      }
      const neighbor = pixels[y * width + x];
      const weight = WEIGHTS[Math.abs(dx)] * WEIGHTS[Math.abs(dy)];
      const weightedAlpha = weight * (neighbor >>> 24);
      r += weightedAlpha * (neighbor & 255);
      g += weightedAlpha * ((neighbor >> 8) & 255);
      b += weightedAlpha * ((neighbor >> 16) & 255);
      alphaSum += weightedAlpha;
      weightSum += weight;
    }
  }

  const alpha = blurAlpha ? Math.round(alphaSum / weightSum) : pixel >>> 24;
  if (alpha === 0) {
    return 0;
  }
  return (
    ((alpha << 24) |
      (Math.round(b / alphaSum) << 16) |
      (Math.round(g / alphaSum) << 8) |
      Math.round(r / alphaSum)) >>>
    0
  );
};
