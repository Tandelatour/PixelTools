import { Events } from "@/Events";
import { LibraryDatabase } from "@/database/LibraryDatabase";
import {
  BODY_CATEGORY,
  CharacterLibrary,
  LIBRARY_CATEGORIES,
  LIBRARY_FORMAT,
  LIBRARY_VERSION,
  type LibraryElement,
  type LibraryEntry,
  type LibraryExport,
  TRANSPARENT_CHAR
} from "@/model/library/CharacterLibrary";
import {
  getDefaultElements,
  FIRST_ROLE_COLORS,
  getDrawnOrigins,
  OLD_ROLE_COLORS,
  RENAMED_BODIES
} from "@/model/library/CharacterLibraryDefaults";
import { COSYRPG_OLD_TO_V4 } from "@/service/palette/CosyRpgPaletteV4";

/** The current color of a color saved by an older library, or undefined. */
const newerColor = (color: string): string | undefined =>
  OLD_ROLE_COLORS[color.toUpperCase()] ??
  COSYRPG_OLD_TO_V4[color.toUpperCase()];

/**
 * The character library: the provided elements, covered by the ones the user
 * added or retouched (stored in the browser).
 */
export class CharacterLibraryService {
  database: LibraryDatabase;
  ready_: Promise<unknown> | null = null;
  /** The element last opened in the editor, to fill in the "add" window. */
  opened: { category: string; name: string } | null = null;

  constructor(database: LibraryDatabase = new LibraryDatabase()) {
    this.database = database;
  }

  init(): Promise<unknown> {
    if (!this.ready_) {
      this.ready_ = this.database.init().then(() => this.migrate_());
    }
    return this.ready_;
  }

  /**
   * Bring the elements saved with older colors up to date: the role colors
   * of the first library and every CosyRPG V2 or V3 color become their
   * CosyRPG V4 replacement. A body saved with the first library's colors is dropped, as
   * the provided bodies now include those retouches (no wrist or thigh
   * lines, the goblin's lower head).
   */
  async migrate_(): Promise<void> {
    await this.renameBodies_();
    const stored = await this.database.list();
    const colors = (el: LibraryElement) => Object.values(el.legend);
    const isOld = (el: LibraryElement) =>
      colors(el).some((color) => newerColor(color));
    const defaults = getDefaultElements();
    for (const el of stored.filter(isOld)) {
      const original = defaults.find((d) => d.id === el.id);
      const isFirst = colors(el).some(
        (color) => FIRST_ROLE_COLORS[color.toUpperCase()]
      );
      if (isFirst && original && original.category === BODY_CATEGORY) {
        await this.database.delete(el.id);
        continue;
      }
      const legend: Record<string, string> = {};
      for (const [letter, color] of Object.entries(el.legend)) {
        legend[letter] = newerColor(color) ?? color;
      }
      const recolored = { ...el, legend };
      if (original && CharacterLibrary.isSameDrawing(original, recolored)) {
        await this.database.delete(el.id);
      } else {
        await this.database.put(recolored);
      }
    }
    await this.dropProvidedCopies_();
  }

  /** Give the stored bodies their new names (see RENAMED_BODIES). */
  async renameBodies_(): Promise<void> {
    const stored = await this.database.list();
    for (const el of stored) {
      const name = RENAMED_BODIES[el.name];
      if (el.category !== BODY_CATEGORY || !name) {
        continue;
      }
      const id = CharacterLibrary.elementId(el.category, name);
      if (!stored.some((other) => other.id === id)) {
        await this.database.put({ ...el, id, name });
      }
      await this.database.delete(el.id);
    }
  }

  /**
   * Drop the stored elements the provided library now holds: the same
   * drawing under the same id, or a piece drawn in the browser and since
   * taken into the provided library (maybe renamed, moved down, or with
   * the outline added).
   */
  async dropProvidedCopies_(): Promise<void> {
    const defaults = getDefaultElements();
    const origins = getDrawnOrigins();
    for (const el of await this.database.list()) {
      const same = defaults.find((d) => d.id === el.id);
      if (same && CharacterLibrary.isSameDrawing(same, el)) {
        await this.database.delete(el.id);
        continue;
      }
      const origin = origins.find((o) => o.from === el.id);
      if (
        origin &&
        CharacterLibrary.isSameDrawing(
          origin.drawing,
          shiftDown(el, origin.shift)
        )
      ) {
        await this.database.delete(el.id);
      }
    }
  }

  /** Every element, the user's version first, in category order. */
  async list(): Promise<LibraryEntry[]> {
    await this.init();
    const stored = await this.database.list();
    const storedById = new Map(stored.map((el) => [el.id, el]));
    const defaults = getDefaultElements();
    const defaultIds = new Set(defaults.map((el) => el.id));

    const entries: LibraryEntry[] = defaults.map((el) => {
      const own = storedById.get(el.id);
      return own
        ? { ...own, status: "modified" }
        : { ...el, status: "original" };
    });
    stored
      .filter((el) => !defaultIds.has(el.id))
      .forEach((el) => entries.push({ ...el, status: "new" }));

    const rank = (category: string) => {
      const index = LIBRARY_CATEGORIES.indexOf(category);
      return index === -1 ? LIBRARY_CATEGORIES.length : index;
    };
    return entries
      .map((entry, index) => ({ entry, index }))
      .sort(
        (a, b) =>
          rank(a.entry.category) - rank(b.entry.category) ||
          (rank(a.entry.category) === LIBRARY_CATEGORIES.length
            ? a.entry.category.localeCompare(b.entry.category)
            : 0) ||
          a.index - b.index
      )
      .map(({ entry }) => entry);
  }

  async get(id: string): Promise<LibraryEntry | undefined> {
    return (await this.list()).find((entry) => entry.id === id);
  }

  /** Categories in display order: the provided ones, then the user's. */
  async categories(): Promise<string[]> {
    const used = (await this.list()).map((entry) => entry.category);
    return [...new Set([...LIBRARY_CATEGORIES, ...used])];
  }

  /** Add or replace an element. A provided element becomes "modified". */
  async save(element: LibraryElement): Promise<void> {
    await this.init();
    const original = getDefaultElements().find((el) => el.id === element.id);
    // Saving an untouched provided element keeps it "original".
    if (original && CharacterLibrary.isSameDrawing(original, element)) {
      await this.database.delete(element.id);
    } else {
      await this.database.put(stripStatus(element));
    }
    $.publish(Events.CHARACTER_LIBRARY_CHANGED);
  }

  /** Delete an added element, or bring a retouched one back to the original. */
  async remove(id: string): Promise<void> {
    await this.init();
    await this.database.delete(id);
    $.publish(Events.CHARACTER_LIBRARY_CHANGED);
  }

  /**
   * Copy an element as a new one of the same category, named "<name> copie"
   * (then "copie 2"...). Returns the copy.
   */
  async duplicate(id: string): Promise<LibraryElement> {
    const entries = await this.list();
    const source = entries.find((entry) => entry.id === id);
    if (!source) {
      throw new Error("Unknown element: " + id);
    }
    const ids = new Set(entries.map((entry) => entry.id));
    let name = source.name + " copie";
    for (
      let n = 2;
      ids.has(CharacterLibrary.elementId(source.category, name));
      n++
    ) {
      name = source.name + " copie " + n;
    }
    const copy: LibraryElement = {
      ...stripStatus(source),
      id: CharacterLibrary.elementId(source.category, name),
      name
    };
    await this.save(copy);
    return copy;
  }

  async exportLibrary(): Promise<LibraryExport> {
    return {
      format: LIBRARY_FORMAT,
      version: LIBRARY_VERSION,
      date: new Date().toISOString(),
      elements: await this.list()
    };
  }

  /**
   * Read an exported library. Its added and retouched elements replace the
   * ones with the same id; the original ones are ignored. Returns the number
   * of elements imported, or throws an Error with a message.
   */
  async importLibrary(json: string): Promise<number> {
    let data: LibraryExport;
    try {
      data = JSON.parse(json);
    } catch {
      throw new Error("This file is not a character library.");
    }
    if (
      !data ||
      data.format !== LIBRARY_FORMAT ||
      !Array.isArray(data.elements)
    ) {
      throw new Error("This file is not a character library.");
    }
    const elements = data.elements.filter(
      (el) => el && el.status !== "original"
    );
    for (const el of elements) {
      const error = CharacterLibrary.validate(el);
      if (error) {
        throw new Error("Invalid element: " + error);
      }
    }
    for (const el of elements) {
      await this.save(el);
    }
    return elements.length;
  }
}

/** The element moved down `rows` rows, its bottom rows dropped. */
const shiftDown = (element: LibraryElement, rows: number): LibraryElement => ({
  ...element,
  frames: element.frames.map((lines) => [
    ...Array<string>(rows).fill(TRANSPARENT_CHAR.repeat(element.width)),
    ...lines.slice(0, lines.length - rows)
  ])
});

const stripStatus = (
  element: LibraryElement | LibraryEntry
): LibraryElement => {
  const { status: _status, ...rest } = element as LibraryEntry;
  return rest;
};
