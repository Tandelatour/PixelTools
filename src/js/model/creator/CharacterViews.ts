import {
  CharacterLibrary,
  type LibraryElement,
  TRANSPARENT_CHAR
} from "@/model/library/CharacterLibrary";
import {
  BACK_SUFFIX,
  CHARACTER_ROLE_COLORS,
  OLD_ROLE_COLORS,
  SIDE_SUFFIX
} from "@/model/library/CharacterLibraryDefaults";

/**
 * The character seen from the back and from the side. The library holds the
 * pieces seen from the front; a piece seen from another side is either an
 * element of its own, named after the front one ("Courts (dos)", "Courts
 * (côté)"), drawn or retouched by the user, or made here from the front
 * piece. The side view faces right; the left one is its mirror.
 */

export type View = "face" | "dos" | "cote";

const SUFFIXES: Record<Exclude<View, "face">, string> = {
  dos: BACK_SUFFIX,
  cote: SIDE_SUFFIX
};

/** The view an element is drawn for, from its name. */
export const viewOf = function (element: { name: string }): View {
  for (const [view, suffix] of Object.entries(SUFFIXES)) {
    if (element.name.endsWith(suffix)) {
      return view as View;
    }
  }
  return "face";
};

/** "cheveux/courts" -> "cheveux/courts-dos": the id of the piece in a view. */
export const viewId = function (
  element: Pick<LibraryElement, "category" | "name">,
  view: Exclude<View, "face">
): string {
  return CharacterLibrary.elementId(
    element.category,
    element.name + SUFFIXES[view]
  );
};

/** The name of the piece in a view: "Courts (dos)". */
export const viewName = (name: string, view: Exclude<View, "face">): string =>
  name + SUFFIXES[view];

type Grid = string[][];

const ROLE_OF_HEX: Record<string, string> = (() => {
  const roles: Record<string, string> = {};
  for (const [letter, color] of Object.entries(CHARACTER_ROLE_COLORS)) {
    roles[color.toUpperCase()] = letter;
  }
  for (const [old, current] of Object.entries(OLD_ROLE_COLORS)) {
    roles[old.toUpperCase()] = roles[current.toUpperCase()];
  }
  return roles;
})();

/** The letter of an element drawn in a role's color, added when missing. */
const letterFor = function (
  legend: Record<string, string>,
  role: string
): string {
  const found = Object.keys(legend).find(
    (letter) => ROLE_OF_HEX[legend[letter].toUpperCase()] === role
  );
  if (found) {
    return found;
  }
  const free = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"].find(
    (letter) => !legend[letter]
  ) as string;
  legend[free] = CHARACTER_ROLE_COLORS[role];
  return free;
};

/** The role of a letter of an element, or "" when it is not a role color. */
const roleIn = (legend: Record<string, string>, letter: string): string =>
  letter === TRANSPARENT_CHAR
    ? ""
    : (ROLE_OF_HEX[legend[letter]?.toUpperCase() ?? ""] ?? "");

const toGrid = (rows: string[]): Grid => rows.map((r) => [...r]);
const emptyLike = (rows: string[]): Grid =>
  rows.map((r) => Array<string>(r.length).fill(TRANSPARENT_CHAR));

/** The letter used most in a frame, outline excepted. */
const mainLetter = function (
  rows: string[],
  legend: Record<string, string>
): string | null {
  const count: Record<string, number> = {};
  rows.forEach((r) => {
    for (const c of r) {
      if (c !== TRANSPARENT_CHAR && roleIn(legend, c) !== "a") {
        count[c] = (count[c] ?? 0) + 1;
      }
    }
  });
  const letters = Object.keys(count).sort((a, b) => count[b] - count[a]);
  return letters[0] ?? null;
};

/** The base color of hair: its "H" role, or the color it uses most. */
const hairLetter = (rows: string[], legend: Record<string, string>): string =>
  Object.keys(legend).find((l) => roleIn(legend, l) === "H") ??
  mainLetter(rows, legend) ??
  letterFor(legend, "H");

/**
 * Pixels on the edge of the character (next to a spot empty on both the
 * piece and the body) become outline: hair seen from another side gets the
 * same dark contour as from the front.
 */
const outline = function (g: Grid, body: string[], letter: string): Grid {
  const H = g.length;
  const W = g[0]?.length ?? 0;
  const empty = (y: number, x: number) =>
    y < 0 ||
    y >= H ||
    x < 0 ||
    x >= W ||
    (g[y][x] === TRANSPARENT_CHAR && body[y]?.[x] === TRANSPARENT_CHAR);
  const edge: [number, number][] = [];
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      if (
        c !== TRANSPARENT_CHAR &&
        (empty(y - 1, x) ||
          empty(y + 1, x) ||
          empty(y, x - 1) ||
          empty(y, x + 1))
      ) {
        edge.push([y, x]);
      }
    })
  );
  edge.forEach(([y, x]) => {
    g[y][x] = letter;
  });
  return g;
};

const withFrames = (
  element: LibraryElement,
  view: Exclude<View, "face">,
  legend: Record<string, string>,
  frames: Grid[]
): LibraryElement => ({
  ...element,
  id: viewId(element, view),
  name: viewName(element.name, view),
  legend,
  frames: frames.map((g) => g.map((r) => r.join("")))
});

/* ---------- Seen from the back ---------- */

/** The last row of the back of the head, on the normal body. */
const NAPE = 17;
/** Locks of hair from the back, [row under the top, columns off the
 * middle], on the left; the right ones are their mirror. */
const BACK_LOCKS: [number, number][] = [
  [3, 5],
  [4, 5],
  [5, 4],
  [6, 3],
  [7, 3],
  [8, 2],
  [9, 1],
  [10, 0],
  [7, 6],
  [8, 6],
  [9, 5],
  [10, 4],
  [11, 3],
  [12, 2],
  [13, 1],
  [14, 0]
];
const range = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
/** The row above the ears on the body from the front. */
const BACK_EAR_TOP = 11;
/** Hair tied on the sides: seen from the back, the strands stay apart. */
const TIED_HAIR = ["couettes", "tresses", "macarons"];

/**
 * The body from the back: no shadow under the chin nor on the chest, but
 * shoulder blades, a spine, and heels instead of toes.
 */
const backBody = function (element: LibraryElement): LibraryElement {
  const legend = { ...element.legend };
  const skin = letterFor(legend, "u");
  const shade = letterFor(legend, "j");
  const ink = letterFor(legend, "a");
  const frames = element.frames.map((rows) => {
    const g = toGrid(rows).map((r) =>
      r.map((c) => (roleIn(legend, c) === "k" ? skin : c))
    );
    const W = g[0]?.length ?? 0;
    const mid = W / 2;
    const isSkin = (y: number, x: number) =>
      ["u", "j"].includes(roleIn(legend, g[y]?.[x] ?? TRANSPARENT_CHAR));
    const mark = (y: number, x: number) => {
      if (isSkin(y, x)) {
        g[y][x] = shade;
      }
    };
    // The shoulders: the first row under the head as wide as them.
    const shoulders = g.findIndex(
      (r, y) => y > NAPE && r.filter((c) => c === ink).length >= 10
    );
    if (shoulders > 0) {
      // The torso's sides, on the chest.
      const y = shoulders + 5;
      let x0 = mid - 1;
      while (x0 > 0 && g[y][x0] !== ink) {
        x0--;
      }
      let x1 = mid;
      while (x1 < W - 1 && g[y][x1] !== ink) {
        x1++;
      }
      // Shoulder blades, and the spine down the middle of the back.
      for (const [dy, dx] of [
        [4, 3],
        [5, 1],
        [5, 2],
        [5, 3],
        [6, 1],
        [6, 2]
      ]) {
        mark(shoulders + dy, x0 + dx);
        mark(shoulders + dy, x1 - dx);
      }
      for (let dy = 7; dy <= 10; dy++) {
        mark(shoulders + dy, mid - 1);
        mark(shoulders + dy, mid);
      }
    }
    // Heels: the feet as wide as the legs, shaded at the bottom.
    const bottom = g.reduce(
      (last, r, y) => (r.some((c) => c !== TRANSPARENT_CHAR) ? y : last),
      0
    );
    const leg = g[bottom - 3];
    if (leg) {
      for (let y = bottom - 2; y <= bottom; y++) {
        g[y] = leg.map((c) =>
          c === TRANSPARENT_CHAR
            ? c
            : y === bottom
              ? ink
              : y === bottom - 1 && c !== ink
                ? shade
                : c
        );
      }
    }
    return g;
  });
  return withFrames(element, "dos", legend, frames);
};

/** A bra from the back: only its band, closed in the middle. */
const backBra = function (element: LibraryElement): LibraryElement {
  const frames = element.frames.map((rows) => {
    const g = emptyLike(rows);
    rows.forEach((r, y) => {
      const mid = r.length / 2;
      if (r[mid - 1] === TRANSPARENT_CHAR && r[mid] === TRANSPARENT_CHAR) {
        return;
      }
      [...r].forEach((c, x) => {
        g[y][x] = x === mid - 1 || x === mid ? r[mid - 2] : c;
      });
    });
    return g;
  });
  return withFrames(element, "dos", { ...element.legend }, frames);
};

/**
 * Pants from the back: no fly, but a seam down the middle, from under the
 * waistband to the crotch.
 */
const backPants = function (element: LibraryElement): LibraryElement {
  const legend = { ...element.legend };
  const frames = element.frames.map((rows) => {
    const g = toGrid(rows);
    const top = rows.findIndex((r) => /[^.]/.test(r));
    const mid = (rows[0]?.length ?? 0) / 2;
    const seam = rows[top]?.[mid];
    rows.forEach((r, y) => {
      if (
        y <= top ||
        r[mid - 1] === TRANSPARENT_CHAR ||
        r[mid] === TRANSPARENT_CHAR
      ) {
        return;
      }
      const left = r.search(/[^.]/);
      const right = r.length - 1 - [...r].reverse().join("").search(/[^.]/);
      const cloth = r[left + 1];
      for (let x = left + 1; x < right; x++) {
        g[y][x] = x === mid - 1 || x === mid ? seam : cloth;
      }
    });
    return g;
  });
  return withFrames(element, "dos", legend, frames);
};

/**
 * Hair from the back: the same outline as from the front, and the whole
 * back of the head covered down to the nape. Long hair falls between its
 * strands.
 */
const backHair = function (
  element: LibraryElement,
  body: string[]
): LibraryElement {
  const legend = { ...element.legend };
  const frames = element.frames.map((rows) => {
    const g = toGrid(rows);
    const fill = hairLetter(rows, legend);
    const shade = letterFor(legend, "h");
    const top = rows.findIndex((r) => /[^.]/.test(r));
    if (top < 0) {
      return g;
    }
    const tied = TIED_HAIR.some((name) =>
      CharacterLibrary.slug(element.name).startsWith(name)
    );
    g.forEach((r, y) => {
      const xs = r.flatMap((c, x) => (c === TRANSPARENT_CHAR ? [] : [x]));
      const head = y <= NAPE;
      let from = xs.length ? Math.min(...xs) : 99;
      let to = xs.length ? Math.max(...xs) : -1;
      if (head) {
        // The head itself, between its outlines.
        const skin = [...(body[y] ?? "")].flatMap((c, x) =>
          c === TRANSPARENT_CHAR ? [] : [x]
        );
        if (skin.length) {
          from = Math.min(from, skin[0]);
          to = Math.max(to, skin[skin.length - 1]);
        }
      } else if (tied || xs.length < 2 || to - from < 8) {
        return;
      }
      for (let x = from; x <= to; x++) {
        g[y][x] = fill;
      }
    });
    const ink = letterFor(legend, "a");
    const forced: [number, number][] = [];
    // Ears that the hair leaves free from the front stay out from the back.
    const sideL = (body[BACK_EAR_TOP] ?? "").indexOf("a");
    const sideR = (body[BACK_EAR_TOP] ?? "").lastIndexOf("a");
    for (let y = BACK_EAR_TOP; y <= NAPE && sideL > 0; y++) {
      const row = body[y] ?? "";
      const free = (xs: number[]) =>
        xs.every(
          (x) => (rows[y]?.[x] ?? TRANSPARENT_CHAR) === TRANSPARENT_CHAR
        );
      const left = row.indexOf("a");
      if (left >= 0 && left < sideL && free(range(0, sideL))) {
        for (let x = 0; x <= sideL; x++) {
          g[y][x] = TRANSPARENT_CHAR;
        }
        forced.push([y, sideL + 1]);
      }
      const right = row.lastIndexOf("a");
      if (right > sideR && free(range(sideR, row.length - 1))) {
        for (let x = sideR; x < row.length; x++) {
          g[y][x] = TRANSPARENT_CHAR;
        }
        forced.push([y, sideR - 1]);
      }
    }
    // The nape: the hair ends narrower than the head.
    const nape = g[NAPE] ?? [];
    const xs = nape.flatMap((c, x) => (c === TRANSPARENT_CHAR ? [] : [x]));
    if (!tied && xs.length && rows.slice(NAPE).every((r) => !/[^.]/.test(r))) {
      for (const x of xs) {
        if (x < xs[0] + 2 || x > xs[xs.length - 1] - 2) {
          nape[x] = TRANSPARENT_CHAR;
        }
      }
    }
    // Shaded inside its sides and at its ends, like the body.
    const bottom = g.reduce(
      (last, r, y) => (r.some((c) => c !== TRANSPARENT_CHAR) ? y : last),
      top
    );
    const shaded: [number, number][] = [];
    g.forEach((r, y) =>
      r.forEach((c, x) => {
        const near = (yy: number, xx: number) =>
          (g[yy]?.[xx] ?? TRANSPARENT_CHAR) === TRANSPARENT_CHAR &&
          (body[yy]?.[xx] ?? TRANSPARENT_CHAR) === TRANSPARENT_CHAR;
        if (
          c === fill &&
          y > top + 1 &&
          (y === bottom ||
            near(y, x - 2) ||
            near(y, x + 2) ||
            near(y + 2, x) ||
            g[y + 1]?.[x] === TRANSPARENT_CHAR)
        ) {
          shaded.push([y, x]);
        }
      })
    );
    shaded.forEach(([y, x]) => {
      g[y][x] = shade;
    });
    // Locks meeting down the middle, towards the nape.
    const mid = (g[0]?.length ?? 0) / 2;
    for (const [dy, dx] of BACK_LOCKS) {
      for (const x of [mid - 1 - dx, mid + dx]) {
        if (g[top + dy]?.[x] === fill) {
          g[top + dy][x] = shade;
        }
      }
    }
    const done = outline(g, body, ink);
    forced.forEach(([y, x]) => {
      if (done[y][x] !== TRANSPARENT_CHAR) {
        done[y][x] = ink;
      }
    });
    return done;
  });
  return withFrames(element, "dos", legend, frames);
};

/* ---------- Seen from the side ---------- */

/** Where a pixel of the right half of a face goes, seen from the side. */
const FACE_FRONT = 38;
/** The ear, on the side of the head: hair stops above and behind it. */
const EAR = { top: 13, bottom: 16, left: 12 };

/** The right half of a face piece, turned: its middle is the profile's front. */
const sideFace = function (element: LibraryElement): LibraryElement {
  const frames = element.frames.map((rows) => {
    const g = emptyLike(rows);
    rows.forEach((r, y) => {
      for (let x = r.length / 2; x < r.length; x++) {
        const X = FACE_FRONT - x;
        if (r[x] !== TRANSPARENT_CHAR && X >= 0 && X < r.length) {
          g[y][X] = r[x];
        }
      }
    });
    return g;
  });
  return withFrames(element, "cote", { ...element.legend }, frames);
};

/** Glasses from the side: one lens, and the arm going back to the ear. */
const sideGlasses = function (element: LibraryElement): LibraryElement {
  const turned = sideFace(element);
  const legend = { ...turned.legend };
  const ink = letterFor(legend, "a");
  const frames = turned.frames.map((rows) => {
    const g = toGrid(rows);
    const y = rows.findIndex((r) => /[^.]/.test(r));
    if (y >= 0) {
      const left = rows[y].search(/[^.]/);
      for (let x = EAR.left + 2; x < left; x++) {
        g[y][x] = ink;
      }
    }
    return g;
  });
  return {
    ...turned,
    legend,
    frames: frames.map((g) => g.map((r) => r.join("")))
  };
};

/**
 * A nose from the side: a bump on the front of the face, as high as the
 * nose, longer for a larger nose.
 */
const sideNose = function (
  element: LibraryElement,
  body: string[]
): LibraryElement {
  const legend = { ...element.legend };
  const skin = letterFor(legend, "u");
  const shade = letterFor(legend, "j");
  const ink = letterFor(legend, "a");
  const frames = element.frames.map((rows) => {
    const g = emptyLike(rows);
    const used = rows.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []));
    if (!used.length) {
      return g;
    }
    const half = rows.reduce(
      (n, r) => n + [...r.slice(r.length / 2)].filter((c) => c !== ".").length,
      0
    );
    const length = Math.min(4, Math.max(1, Math.ceil(half / 2)));
    const top = used[0];
    const bottom = used[used.length - 1];
    const tall = bottom - top + 1;
    for (let y = top; y <= bottom; y++) {
      const edge = (body[y] ?? "").lastIndexOf("a");
      if (edge < 0) {
        continue;
      }
      const reach = Math.max(1, Math.ceil((length * (y - top + 1)) / tall));
      for (let k = 0; k < reach; k++) {
        g[y][edge + k] = y === bottom ? shade : skin;
      }
      g[y][edge + reach] = ink;
      if (y === top) {
        for (let k = 1; k <= reach; k++) {
          g[y - 1][edge + k] = ink;
        }
      }
      if (y === bottom) {
        for (let k = 1; k <= reach; k++) {
          g[y + 1][edge + k] = ink;
        }
      }
    }
    // The ink between two rows of different length.
    for (let y = top + 1; y <= bottom; y++) {
      const prev = g[y - 1].lastIndexOf(ink);
      const here = g[y].lastIndexOf(ink);
      for (let x = prev + 1; x < here; x++) {
        if (g[y - 1][x] === TRANSPARENT_CHAR) {
          g[y - 1][x] = ink;
        }
      }
    }
    return g;
  });
  return withFrames(element, "cote", legend, frames);
};

/** How far the ear seen from the front moves, to start on the side of the head. */
const EAR_SHIFT = 5;

/** Ears from the side: the left ear only, on the side of the head. */
const sideEars = function (element: LibraryElement): LibraryElement {
  const frames = element.frames.map((rows) =>
    toGrid(rows).map((r) =>
      r.map((_, x) =>
        x >= EAR_SHIFT && x - EAR_SHIFT < r.length / 2 - 4
          ? r[x - EAR_SHIFT]
          : TRANSPARENT_CHAR
      )
    )
  );
  return withFrames(element, "cote", { ...element.legend }, frames);
};

/** A beard from the side: its right half, turned, the chin at the front. */
const sideBeard = sideFace;

/**
 * Hair from the side: the left half of the front, stretched so that its
 * middle comes to the face (the fringe covers the forehead), and the back of
 * the head covered down to the nape, around the ear.
 */
const sideHair = function (
  element: LibraryElement,
  body: string[],
  faceBody: string[]
): LibraryElement {
  const legend = { ...element.legend };
  const frames = element.frames.map((rows) => {
    const g = emptyLike(rows);
    const fill = hairLetter(rows, legend);
    const top = rows.findIndex((r) => /[^.]/.test(r));
    if (top < 0) {
      return g;
    }
    const long = rows.some((r, y) => y > NAPE && /[^.]/.test(r));
    // Each row of the head, from its back to its front, takes the left half
    // of the front row, from the left edge of the head to its middle.
    const span = (lines: string[], y: number): [number, number] => {
      const line = lines[Math.min(Math.max(y, 3), 16)] ?? "";
      return [line.indexOf("a"), line.lastIndexOf("a")];
    };
    rows.forEach((r, y) => {
      const [fl, fr] = span(faceBody, y);
      const [pl, pr] = span(body, y);
      const mid = (fl + fr + 1) / 2;
      const scale = (pr + 1 - pl) / (mid - fl);
      for (let x = 0; x < r.length / 2; x++) {
        const c = r[x];
        if (c === TRANSPARENT_CHAR) {
          continue;
        }
        if (x < fl) {
          const X = pl - (fl - x);
          if (X >= 0) {
            g[y][X] = c;
          }
          continue;
        }
        const from = Math.round(pl + (x - fl) * scale);
        const to = Math.round(pl + (x + 1 - fl) * scale);
        for (let X = from; X < Math.max(to, from + 1) && X < r.length; X++) {
          g[y][X] = c;
        }
      }
    });
    // The back of the head.
    for (let y = top; y <= NAPE; y++) {
      const row = body[y] ?? "";
      const back = row.indexOf("a");
      if (back < 0) {
        continue;
      }
      const aroundEar = !long && y >= EAR.top - 1 && y <= EAR.bottom;
      const ends = y === EAR.top - 1;
      const until = aroundEar ? EAR.left - (ends ? 1 : 2) : EAR.left + 2;
      // The hair stands out a pixel behind the skull.
      const puff =
        y > top + 3 && y < NAPE - 4 ? 2 : y > top + 2 && y < NAPE - 3 ? 1 : 0;
      const from = back - puff;
      for (let x = from; x <= until; x++) {
        if (g[y][x] === TRANSPARENT_CHAR) {
          g[y][x] = fill;
        }
      }
    }
    // The top of the head keeps its volume at the front, as it has from the
    // front: the hair does not slope back from the forehead to the crown.
    const lastOf = (y: number) =>
      g[y].reduce((last, c, x) => (c === TRANSPARENT_CHAR ? last : x), -1);
    // Buns and spikes above the skull keep their shape.
    const crown = Math.max(top, body.findIndex((r) => r.includes("a")) - 1);
    let front = -1;
    let reached = crown;
    for (let y = crown; y <= Math.min(NAPE, crown + 8); y++) {
      if (lastOf(y) > front) {
        front = lastOf(y);
        reached = y;
      }
    }
    for (let y = crown; y < reached; y++) {
      const until = front - Math.max(0, 2 - (y - crown));
      for (let x = lastOf(y) + 1; x <= until; x++) {
        g[y][x] = fill;
      }
    }
    return outline(g, body, letterFor(legend, "a"));
  });
  return withFrames(element, "cote", legend, frames);
};

/* ---------- Any piece ---------- */

/** Pieces of the face: not seen from the back. */
const FACE = [
  "yeux",
  "sourcils",
  "bouche",
  "nez",
  "joues",
  "lunettes",
  "barbe"
];

/**
 * A piece seen from the back or the side, made from the front piece.
 * `body` is the normal body in that view and `faceBody` from the front, rows
 * of letters with "a" for their outline (see outlineRows). Returns undefined when the piece is not seen from there.
 */
export const derivePiece = function (
  element: LibraryElement,
  view: Exclude<View, "face">,
  body: string[],
  faceBody: string[]
): LibraryElement | undefined {
  const slug = CharacterLibrary.slug(element.category);
  if (view === "dos") {
    if (FACE.includes(slug)) {
      return undefined;
    }
    if (slug === "corps") {
      return backBody(element);
    }
    if (slug === "cheveux") {
      return backHair(element, body);
    }
    if (slug === "sous-vetements") {
      return element.anchor === "hips" ? backPants(element) : backBra(element);
    }
    return withFrames(
      element,
      "dos",
      { ...element.legend },
      element.frames.map(toGrid)
    );
  }
  switch (slug) {
    case "cheveux":
      return sideHair(element, body, faceBody);
    case "oreilles":
      return sideEars(element);
    case "nez":
      return sideNose(element, body);
    case "lunettes":
      return sideGlasses(element);
    case "barbe":
      return sideBeard(element);
    case "yeux":
    case "sourcils":
    case "bouche":
    case "joues":
      return sideFace(element);
    case "corps":
    case "sous-vetements":
      // Bodies are drawn from the side; underwear follows the body's shape.
      return undefined;
    default:
      return withFrames(
        element,
        "cote",
        { ...element.legend },
        element.frames.map(toGrid)
      );
  }
};

/** Rows of letters of a body, "a" for its outline, "." around. */
export const outlineRows = function (body: LibraryElement): string[] {
  return body.frames[0].map((r) =>
    [...r]
      .map((c) =>
        c === TRANSPARENT_CHAR ? c : roleIn(body.legend, c) === "a" ? "a" : "u"
      )
      .join("")
  );
};
