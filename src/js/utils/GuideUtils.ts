/**
 * A guide is a straight line over the drawing area that helps align pixels.
 * It sits on a pixel boundary: a vertical guide at position 3 runs along the
 * left edge of column 3. Center guides of odd sizes sit half way, at .5.
 * Guides are part of the sprite (saved in the .piskel file) but are never
 * drawn into frames or exports.
 */
export type GuideOrientation = "vertical" | "horizontal";

export type Guide = {
  orientation: GuideOrientation;
  position: number;
};

/** Positions are stored as multiples of a half pixel. */
const roundToHalf = function (value: number): number {
  return Math.round(value * 2) / 2;
};

export const GuideUtils = {
  /** The size of the sprite along the axis a guide moves on. */
  getAxisLength(
    orientation: GuideOrientation,
    width: number,
    height: number
  ): number {
    return orientation === "vertical" ? width : height;
  },

  clone(guides: Guide[]): Guide[] {
    return guides.map((guide) => ({
      orientation: guide.orientation,
      position: guide.position
    }));
  },

  /**
   * Keeps the valid guides of untrusted data, such as a .piskel file: known
   * orientation, finite position inside the sprite, no duplicates.
   */
  sanitize(data: unknown, width: number, height: number): Guide[] {
    if (!Array.isArray(data)) {
      return [];
    }
    const guides: Guide[] = [];
    for (const item of data) {
      if (typeof item !== "object" || item === null) {
        continue;
      }
      const orientation: unknown = Reflect.get(item, "orientation");
      const position: unknown = Reflect.get(item, "position");
      if (
        (orientation !== "vertical" && orientation !== "horizontal") ||
        typeof position !== "number" ||
        !Number.isFinite(position)
      ) {
        continue;
      }
      const max = GuideUtils.getAxisLength(orientation, width, height);
      const rounded = roundToHalf(position);
      if (rounded < 0 || rounded > max) {
        continue;
      }
      GuideUtils.addTo(guides, { orientation, position: rounded });
    }
    return guides;
  },

  /** Adds the guide unless an identical one exists. Returns its index. */
  addTo(guides: Guide[], guide: Guide): number {
    const existing = guides.findIndex(
      (g) =>
        g.orientation === guide.orientation && g.position === guide.position
    );
    if (existing !== -1) {
      return existing;
    }
    guides.push(guide);
    return guides.length - 1;
  },

  /**
   * Index of the guide closest to the point (in sprite pixels, with
   * fractions), if it is within tolerance pixels. -1 otherwise.
   */
  findNear(guides: Guide[], x: number, y: number, tolerance: number): number {
    let best = -1;
    let bestDistance = tolerance;
    guides.forEach((guide, index) => {
      const value = guide.orientation === "vertical" ? x : y;
      const distance = Math.abs(value - guide.position);
      if (distance <= bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    return best;
  },

  /** Position a guide snaps to when dragged to a point: the nearest boundary. */
  snapPosition(
    orientation: GuideOrientation,
    x: number,
    y: number,
    width: number,
    height: number
  ): number {
    const value = orientation === "vertical" ? x : y;
    const max = GuideUtils.getAxisLength(orientation, width, height);
    return Math.min(max, Math.max(0, Math.round(value)));
  },

  /** True when the point is far enough outside the sprite to drop a guide. */
  isOutside(
    orientation: GuideOrientation,
    x: number,
    y: number,
    width: number,
    height: number,
    margin: number
  ): boolean {
    const value = orientation === "vertical" ? x : y;
    const max = GuideUtils.getAxisLength(orientation, width, height);
    return value < -margin || value > max + margin;
  },

  /** One vertical and one horizontal guide through the middle of the sprite. */
  createCenterGuides(width: number, height: number): Guide[] {
    return [
      { orientation: "vertical", position: roundToHalf(width / 2) },
      { orientation: "horizontal", position: roundToHalf(height / 2) }
    ];
  },

  /** A short text for the guide position, such as "x 12" or "y 7.5". */
  describe(guide: Guide): string {
    return (guide.orientation === "vertical" ? "x " : "y ") + guide.position;
  }
};
