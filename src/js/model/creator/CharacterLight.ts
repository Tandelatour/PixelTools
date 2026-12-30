import {
  COSYRPG_V4_COLORS,
  COSYRPG_V4_RAMP_SIZE
} from "@/service/palette/CosyRpgPaletteV4";
import type { LayeredGrid } from "./CharacterCreator";
import type { View } from "./CharacterViews";

/**
 * The light on a character: it comes from the top left, or from where the
 * character looks when seen from the side (the left is the mirror of the
 * right). Only colors change, never the shape: every outline stays, but the
 * gap between the arms and the chest, which becomes a skin shadow.
 */

/** Steps of each material drawn with role letters, from dark to light. */
const SKIN = ["k", "j", "u", "U"];
const LINEN = ["Z", "z", "s", "S"];
const OUTLINE = "a";
/** What is drawn on the skin of the face. */
const FACE = ["yeux", "sourcils", "joues", "bouche", "nez", "lunettes"];
/** First row under the shoulders: the line under the chin stays above. */
const ARMPIT_ROW = 24;
/** The shine on the hair, from its third row; "M" then "N", brighter. */
const SHINE = ["..MMMM", ".MNNNM", "MNNMM.", "MMM..."];
/** Narrowest hair that gets a shine: not the tip of a spike or of a bun. */
const SHINE_WIDTH = 9;
/** First column of the shine, from the bright side. */
const SHINE_LEFT = 10;

/** Sum of the channels of the colors too dark to take the light. */
const DARKEST = 110;
/** Sum of the channels of the colors that turn white in the light. */
const PALE = 600;
/** Narrowest panel of another cloth that is lit on its own. */
const PANEL_WIDTH = 6;

const channels = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** A color, part of the way to another. */
export const mixColors = (from: string, to: string, part: number): string => {
  const end = channels(to);
  return (
    "#" +
    channels(from)
      .map((c, i) =>
        Math.round(c + (end[i] - c) * part)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
};

const brightness = (hex: string): number =>
  channels(hex).reduce((sum, c) => sum + c, 0);

/** The color a step lighter or darker, in its CosyRPG ramp if it has one. */
const stepCloth = function (hex: string, up: boolean): string {
  // The inside of a hood and the inked lines stay as they are.
  if (brightness(hex) <= DARKEST) {
    return hex;
  }
  const at = COSYRPG_V4_COLORS.indexOf(hex.toUpperCase());
  const tone = at % COSYRPG_V4_RAMP_SIZE;
  if (at < 0 || tone === (up ? COSYRPG_V4_RAMP_SIZE - 1 : 0)) {
    const [red, , blue] = channels(hex);
    if (up && brightness(hex) >= PALE) {
      return mixColors(hex, "#fffdf8", 0.7);
    }
    const light = red > blue + 20 ? "#ffc88c" : "#fffaf0";
    return up ? mixColors(hex, light, 0.3) : mixColors(hex, "#1c1030", 0.3);
  }
  // The darkest tones are for the drawing, not for the light.
  if (!up && tone === 1) {
    return hex;
  }
  return COSYRPG_V4_COLORS[at + (up ? 1 : -1)].toLowerCase();
};

/** The ramp of a color, the same for all the shades of one cloth. */
const rampOf = (hex: string): number =>
  Math.floor(
    COSYRPG_V4_COLORS.indexOf(hex.toUpperCase()) / COSYRPG_V4_RAMP_SIZE
  );

const stepRole = function (c: string, up: boolean): string {
  for (const ramp of [SKIN, LINEN]) {
    const at = ramp.indexOf(c);
    if (at >= 0) {
      return ramp[Math.min(ramp.length - 1, Math.max(0, at + (up ? 1 : -1)))];
    }
  }
  return c.startsWith("#") ? stepCloth(c, up) : c;
};

export const lightCharacter = function (
  g: LayeredGrid,
  view: View,
  slugs: { body: string; underwear: string; clothes: string[] }
): void {
  const width = g[0].length;
  // From the side, the light comes from the right: columns are read from it.
  const column = (i: number) => (view === "cote" ? width - 1 - i : i);
  const top = (y: number, i: number) => {
    const cell = g[y]?.[column(i)];
    return cell?.[cell.length - 1];
  };
  const set = (y: number, i: number, c: string) => {
    const cell = g[y][column(i)];
    // Copied: a walk or a wide body can have the same cell twice.
    g[y][column(i)] = [...cell.slice(0, -1), { ...cell[cell.length - 1], c }];
  };
  const colors = g.map((_, y) =>
    Array.from({ length: width }, (_, i) => top(y, i))
  );
  /** Each run of a row that `wanted` holds for. */
  const runs = (
    wanted: (p: { c: string; layer: string }, y: number, i: number) => boolean,
    each: (y: number, from: number, to: number) => void
  ) => {
    colors.forEach((row, y) => {
      let from = -1;
      for (let i = 0; i <= width; i++) {
        const p = row[i];
        if (p && wanted(p, y, i)) {
          from = from < 0 ? i : from;
        } else if (from >= 0) {
          each(y, from, i);
          from = -1;
        }
      }
    });
  };
  const at = (y: number, i: number) => colors[y][i]?.c ?? "";

  // Skin: a bright edge on one side, a shaded one on the other.
  const isSkin = (p: { c: string; layer: string }) =>
    p.layer === slugs.body && "uj".includes(p.c);
  const paintSkin = (y: number, i: number, c: string) => {
    const p = colors[y][i];
    if (p && isSkin(p)) {
      set(y, i, c);
    }
  };
  // The eyes and the mouth do not cut a face in two.
  runs(
    (p) => isSkin(p) || FACE.includes(p.layer),
    (y, from, to) => {
      const size = to - from;
      if (size < 3) {
        return;
      }
      const large = size >= 8;
      paintSkin(y, from, large && at(y, from) === "j" ? "u" : "U");
      if (large) {
        paintSkin(y, from + 1, "U");
        if (at(y, to - 2) === "u") {
          paintSkin(y, to - 2, "j");
        }
      }
      paintSkin(y, to - 1, "j");
    }
  );
  // The hair's shadow on the forehead.
  colors.forEach((row, y) => {
    row.forEach((p, i) => {
      const above = y > 0 ? colors[y - 1][i] : undefined;
      if (
        p?.layer === slugs.body &&
        p.c === "u" &&
        above?.layer === "cheveux"
      ) {
        set(y, i, "j");
      }
    });
  });
  // The gap between an arm and the chest.
  if (view !== "cote") {
    const isGap = (y: number, i: number) => {
      const line = (x: number) =>
        colors[y]?.[x]?.layer === slugs.body && at(y, x) === OUTLINE;
      if (y < ARMPIT_ROW || !line(i)) {
        return false;
      }
      const from = line(i - 1) ? i - 1 : i;
      const to = line(i + 1) ? i + 1 : i;
      return [from - 1, to + 1].every(
        (x) => colors[y][x] && at(y, x) !== OUTLINE
      );
    };
    colors.forEach((row, y) => {
      row.forEach((_, i) => {
        if (
          isGap(y, i) &&
          ((isGap(y - 1, i) && (isGap(y + 1, i) || isGap(y - 2, i))) ||
            (isGap(y + 1, i) && isGap(y + 2, i)))
        ) {
          set(y, i, "b");
        }
      });
    });
  }

  // Cloth: a step lighter on the bright side, darker on the other.
  for (const layer of [slugs.underwear, ...slugs.clothes]) {
    const isCloth = (p: { c: string; layer: string }) =>
      p.layer === layer &&
      p.c !== OUTLINE &&
      (p.c.startsWith("#") || LINEN.includes(p.c));
    const middle = width / 2;
    const light = (y: number, from: number, to: number) => {
      const size = to - from;
      if (size < 2) {
        return;
      }
      const bright = Math.max(1, Math.round(size * 0.25));
      const shaded = size < 4 ? 1 : bright;
      for (let i = from; i < from + bright; i++) {
        set(y, i, stepRole(at(y, i), true));
      }
      // The cloth itself: the color seen most on this row.
      const seen = new Map<string, number>();
      for (let i = from; i < to; i++) {
        const c = at(y, i);
        if (c !== OUTLINE) {
          seen.set(c, (seen.get(c) ?? 0) + 1);
        }
      }
      const [[base]] = [...seen].sort((p, q) => q[1] - p[1]);
      for (let i = to - shaded; i < to; i++) {
        const c = at(y, i);
        const already =
          c === "z" ||
          (c.startsWith("#") &&
            base.startsWith("#") &&
            brightness(c) < brightness(base));
        if (!already) {
          set(y, i, stepRole(c, false));
        }
      }
    };
    // The laces in the middle of a shirt do not cut it in two.
    const isLace = (y: number, i: number) =>
      view !== "cote" &&
      (i === middle - 1 || i === middle) &&
      [middle - 2, middle + 1].every((x) => {
        const p = colors[y][x];
        return p && isCloth(p);
      });
    runs(
      (p, y, i) => isCloth(p) || isLace(y, i),
      (y, from, to) => {
        light(y, from, to);
        // An apron on a skirt has its own bright and shaded sides.
        let start = from;
        for (let i = from + 1; i <= to; i++) {
          if (i < to && rampOf(at(y, i)) === rampOf(at(y, start))) {
            continue;
          }
          if (i - start >= PANEL_WIDTH && i - start < to - from) {
            light(y, start, i);
          }
          start = i;
        }
      }
    );
  }

  // Hair: shaded on one side, with a shine at the top of the other.
  const isHair = (p: { c: string; layer: string }) =>
    p.layer === "cheveux" && "HhL".includes(p.c);
  let crown = -1;
  let start = 0;
  // The top of the head, under a bun: outlines count, a bun is narrower.
  runs(
    (p) => p.layer === "cheveux",
    (y, from, to) => {
      if (crown < 0 && to - from >= SHINE_WIDTH + 2) {
        crown = y;
        // Not on a bun beside the head.
        start = Math.max(from + 2, SHINE_LEFT);
      }
    }
  );
  runs(isHair, (y, from, to) => {
    for (let i = from; i < to; i++) {
      if (at(y, i) === "L") {
        set(y, i, "H");
      }
    }
    if (to - from >= 3) {
      set(y, to - 1, "h");
      if (to - from >= SHINE_WIDTH) {
        set(y, to - 2, "h");
      }
    }
  });
  if (crown >= 0) {
    SHINE.forEach((row, dy) => {
      const y = crown + 1 + dy;
      // Up to the first dark line: not over a bun or on another lock.
      for (let dx = 0; dx < row.length; dx++) {
        const p = colors[y]?.[start + dx];
        if (!p || (!isHair(p) && dx > 0)) {
          break;
        }
        if (row[dx] !== "." && isHair(p)) {
          set(y, start + dx, row[dx]);
        }
      }
    });
  }
};
