import { CharacterLibrary, type LibraryElement } from "./CharacterLibrary";
import type { DecorDrawing } from "./DecorLibrary";

/**
 * Ties a drawing to the library piece or the decor it was opened from: its
 * changes are saved there too. `before` is what the library held when it was
 * opened, null for the provided piece or a decor still to redraw.
 */
export type LibraryLink =
  | {
      kind: "piece";
      category: string;
      name: string;
      before: LibraryElement | null;
      /** The library no longer holds `before`. */
      changed: boolean;
    }
  | {
      kind: "decor";
      id: string;
      name: string;
      before: DecorDrawing | null;
      changed: boolean;
    };

const isText = (value: unknown): value is string =>
  typeof value === "string" && value !== "";

export const isDecor = (value: unknown): value is DecorDrawing => {
  const d = value as Partial<DecorDrawing> | null;
  return (
    !!d &&
    typeof d.id === "string" &&
    typeof d.date === "string" &&
    Array.isArray(d.frames) &&
    d.frames.every(
      (f) => typeof f === "string" && f.startsWith("data:image/png;base64,")
    )
  );
};

const isPiece = (value: unknown): value is LibraryElement => {
  try {
    return CharacterLibrary.validate(value as LibraryElement) === null;
  } catch {
    return false;
  }
};

/** Read the link of a drawing that comes from a file: null if it is unsound. */
export const readLink = (value: unknown): LibraryLink | null => {
  const link = (value ?? {}) as Partial<Record<string, unknown>>;
  const { kind, name, before } = link;
  const changed = link.changed === true;
  if (!isText(name)) {
    return null;
  }
  if (kind === "piece" && isText(link.category)) {
    const { category } = link;
    const id = CharacterLibrary.elementId(category, name);
    if (before === null || (isPiece(before) && before.id === id)) {
      return { kind, category, name, before, changed };
    }
  }
  if (kind === "decor" && isText(link.id)) {
    const { id } = link;
    if (before === null || (isDecor(before) && before.id === id)) {
      return { kind, id, name, before, changed };
    }
  }
  return null;
};
