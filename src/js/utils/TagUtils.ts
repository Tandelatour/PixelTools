/**
 * A tag names a range of frames, such as "walk" or "jump", so that one sprite
 * can hold several animations. The preview can play a single tag, and the
 * spritesheet JSON export lists the tags for game engines.
 * Indexes are 0-based and inclusive: { from: 0, to: 3 } is frames 1 to 4.
 */
export type TagDirection = "forward" | "reverse" | "pingpong";

export type FrameTag = {
  name: string;
  from: number;
  to: number;
  direction: TagDirection;
  color: string;
};

export const TAG_DIRECTIONS: TagDirection[] = [
  "forward",
  "reverse",
  "pingpong"
];

/** Colors given to new tags, in turn. Readable on the dark UI. */
export const TAG_COLORS: string[] = [
  "#ffd700",
  "#4fc3f7",
  "#81c784",
  "#ff8a65",
  "#ba68c8",
  "#f06292"
];

const MAX_NAME_LENGTH = 64;

const isTagDirection = function (value: unknown): value is TagDirection {
  return value === "forward" || value === "reverse" || value === "pingpong";
};

const COLOR_RE = /^#[0-9a-f]{6}$/i;

export const TagUtils = {
  clone(tags: FrameTag[]): FrameTag[] {
    return tags.map((tag) => ({ ...tag }));
  },

  /**
   * Keeps the valid tags of untrusted data, such as a .piskel file, clamped
   * to the frames that exist.
   */
  sanitize(data: unknown, frameCount: number): FrameTag[] {
    if (!Array.isArray(data) || frameCount < 1) {
      return [];
    }
    const tags: FrameTag[] = [];
    for (const item of data) {
      if (typeof item !== "object" || item === null) {
        continue;
      }
      const name: unknown = Reflect.get(item, "name");
      const from: unknown = Reflect.get(item, "from");
      const to: unknown = Reflect.get(item, "to");
      const direction: unknown = Reflect.get(item, "direction");
      const color: unknown = Reflect.get(item, "color");
      if (
        typeof name !== "string" ||
        typeof from !== "number" ||
        typeof to !== "number" ||
        !Number.isInteger(from) ||
        !Number.isInteger(to)
      ) {
        continue;
      }
      const start = Math.max(0, Math.min(from, to));
      const end = Math.min(frameCount - 1, Math.max(from, to));
      if (start > end) {
        continue;
      }
      tags.push({
        name: TagUtils.cleanName(name) || "Tag",
        from: start,
        to: end,
        direction: isTagDirection(direction) ? direction : "forward",
        color:
          typeof color === "string" && COLOR_RE.test(color)
            ? color
            : TagUtils.nextColor(tags)
      });
    }
    return tags;
  },

  cleanName(name: string): string {
    return name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
  },

  /** The first palette color no tag uses yet, or the next one in turn. */
  nextColor(tags: FrameTag[]): string {
    const used = new Set(tags.map((tag) => tag.color));
    const free = TAG_COLORS.find((color) => !used.has(color));
    return free || TAG_COLORS[tags.length % TAG_COLORS.length];
  },

  /** A name not used by another tag: "Tag 1", "Tag 2"... */
  nextName(tags: FrameTag[], base: string): string {
    const names = new Set(tags.map((tag) => tag.name));
    let i = tags.length + 1;
    while (names.has(base + " " + i)) {
      i++;
    }
    return base + " " + i;
  },

  /**
   * Tags after a frame was inserted at index. A frame inserted inside a tag,
   * or a copy of one of its frames (sourceIndex), makes it one frame longer.
   */
  onFrameAdded(tags: FrameTag[], index: number, sourceIndex?: number): void {
    for (const tag of tags) {
      const growsFromCopy =
        sourceIndex !== undefined &&
        sourceIndex >= tag.from &&
        sourceIndex <= tag.to;
      if (index <= tag.from && !growsFromCopy) {
        tag.from++;
        tag.to++;
      } else if (index <= tag.to || growsFromCopy) {
        tag.to++;
      }
    }
  },

  /** Tags after the frame at index was removed. Empty tags go away. */
  onFrameRemoved(tags: FrameTag[], index: number): FrameTag[] {
    for (const tag of tags) {
      if (index < tag.from) {
        tag.from--;
        tag.to--;
      } else if (index <= tag.to) {
        tag.to--;
      }
    }
    return tags.filter((tag) => tag.to >= tag.from);
  },

  /**
   * Tags after the frame at fromIndex moved to toIndex. The frames of a tag
   * stay in it when they move inside it; a frame moved out of a tag leaves it,
   * and a frame moved between two of its frames joins it.
   */
  onFrameMoved(tags: FrameTag[], fromIndex: number, toIndex: number): void {
    if (fromIndex === toIndex) {
      return;
    }
    for (const tag of tags) {
      const wasInside = fromIndex >= tag.from && fromIndex <= tag.to;
      // Remove the frame, then insert it at its new place.
      if (fromIndex < tag.from) {
        tag.from--;
        tag.to--;
      } else if (fromIndex <= tag.to) {
        tag.to--;
      }
      const isEmpty = tag.to < tag.from;
      if (isEmpty) {
        // The tag only had the moved frame: it follows it.
        tag.from = toIndex;
        tag.to = toIndex;
        continue;
      }
      const joins = wasInside
        ? toIndex >= tag.from && toIndex <= tag.to + 1
        : toIndex > tag.from && toIndex <= tag.to;
      if (joins) {
        tag.to++;
      } else if (toIndex <= tag.from) {
        tag.from++;
        tag.to++;
      }
    }
  },

  /** Tags that include the frame at index. */
  getTagsAt(tags: FrameTag[], index: number): FrameTag[] {
    return tags.filter((tag) => index >= tag.from && index <= tag.to);
  },

  /**
   * The frame indexes the animation of a tag goes through, in order, for one
   * loop. Hidden frames are skipped. A ping-pong loop doesn't repeat its ends.
   */
  getPlaybackSequence(tag: FrameTag, visibleIndexes: number[]): number[] {
    const frames = visibleIndexes.filter(
      (index) => index >= tag.from && index <= tag.to
    );
    if (tag.direction === "reverse") {
      return frames.reverse();
    }
    if (tag.direction === "pingpong" && frames.length > 2) {
      return frames.concat(frames.slice(1, -1).reverse());
    }
    return frames;
  }
};
