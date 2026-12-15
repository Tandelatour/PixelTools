import {
  buildFrame,
  buildFrames,
  chooseInState,
  CREATOR_FRAMES,
  creatorGroups,
  creatorPalette,
  DEFAULT_STATE,
  fixState,
  indexLibrary,
  layerColors,
  mergedColors,
  NONE,
  randomState,
  upgradeState
} from "@/model/creator/CharacterCreator";
import { createCharacterPiskel } from "@/model/creator/CharacterPiskel";
import { getDefaultElements } from "@/model/library/CharacterLibraryDefaults";
import { describe, expect, it } from "vitest";

const library = indexLibrary(getDefaultElements());
const groups = creatorGroups(library);
const state = fixState(DEFAULT_STATE, groups);

/** Number of non-empty spots of a frame. */
const filled = (colors: string[][]) =>
  colors.flat().filter((color) => color).length;

describe("Character creator", () => {
  it("builds every body on 8 frames", () => {
    for (const [race, epaules, taille, poitrine] of [
      ["humain", "larges", "normal", "0"],
      ["humain", "etroites", "petit", "2"],
      ["humain", "larges", "gros", "3"],
      ["humain", "etroites", "trapu", "0"],
      ["nain", "etroites", "normal", "1"],
      ["gobelin", "larges", "normal", "2"]
    ]) {
      const s = fixState({ ...state, race, epaules, taille, poitrine }, groups);
      const frames = buildFrames(s, library);
      expect(frames.length).toBe(CREATOR_FRAMES);
      frames.forEach((g) =>
        expect(filled(mergedColors(g, creatorPalette(s)))).toBeGreaterThan(300)
      );
    }
  });

  it("keeps the legs apart, with a gap between them", () => {
    const colors = mergedColors(
      buildFrame(state, library, 0),
      creatorPalette(state)
    );
    // Row 38 is in the legs on the normal body.
    expect(colors[38][15]).toBe("");
    expect(colors[38][16]).toBe("");
  });

  it("shows the sole at the top of a step when walking", () => {
    const walk = { ...state, anim: "marche" };
    const palette = creatorPalette(walk);
    const down = mergedColors(buildFrame(walk, library, 0), palette);
    const up = mergedColors(buildFrame(walk, library, 2), palette);
    expect(up).not.toEqual(down);
    // The sole is drawn with the dark skin tone.
    expect(up.slice(40).flat()).toContain(palette.k);
  });

  it("blinks on frames 5 and 6 when idle", () => {
    const palette = creatorPalette(state);
    const open = layerColors(buildFrame(state, library, 0), "yeux", palette);
    const closed = layerColors(buildFrame(state, library, 5), "yeux", palette);
    expect(closed).not.toEqual(open);
  });

  it("keeps a piece hidden by another on its own layer", () => {
    const glasses = { ...state, lunettes: "lunettes/rondes" };
    const g = buildFrame(glasses, library, 0);
    const palette = creatorPalette(glasses);
    const eyes = filled(layerColors(g, "yeux", palette));
    expect(eyes).toBe(
      filled(layerColors(buildFrame(state, library, 0), "yeux", palette))
    );
  });

  it("gives goblins a green skin, their ears and their nose", () => {
    const goblin = chooseInState(state, groups, "race", "gobelin");
    expect(goblin.peau).toBe("vert");
    expect(goblin.oreilles).toBe("oreilles/gobelin");
    expect(goblin.nez).toBe("nez/gobelin");
    const human = chooseInState(goblin, groups, "race", "humain");
    expect(human.peau).toBe("peche");
    expect(human.oreilles).toBe(NONE);
  });

  it("picks a goblin nose for a random goblin, another for the others", () => {
    for (let seed = 0; seed < 20; seed++) {
      let n = seed;
      const random = () => {
        n = (n * 9301 + 49297) % 233280;
        return n / 233280;
      };
      const s = randomState(state, groups, random);
      if (s.race === "gobelin") {
        expect(s.nez).toMatch(/^nez\/gobelin/);
      } else {
        expect(s.nez).not.toMatch(/gobelin/);
      }
    }
  });

  it("draws a witch's nose over the mouth and the beard", () => {
    const s = fixState(
      {
        ...state,
        nez: "nez/sorciere",
        bouche: "bouche/petite",
        barbe: "barbe/courte"
      },
      groups
    );
    const cells = buildFrame(s, library, 0).flat();
    for (const under of ["bouche", "barbe"]) {
      const shared = cells.filter(
        (cell) =>
          cell.some((p) => p.layer === "nez") &&
          cell.some((p) => p.layer === under)
      );
      expect(shared.length).toBeGreaterThan(0);
      shared.forEach((cell) => expect(cell[cell.length - 1].layer).toBe("nez"));
    }
  });

  it("keeps the whole chest on short bodies", () => {
    const rows = (taille: string, poitrine: string) => {
      const s = fixState(
        { ...state, taille, poitrine, epaules: "etroites" },
        groups
      );
      const chest = fixState({ ...s, poitrine: "0" }, groups);
      const under = (st: typeof state) =>
        layerColors(
          buildFrame(st, library, 0),
          "sous-vetements",
          creatorPalette(st)
        );
      const flat = under(chest);
      return under(s).filter((row, y) =>
        row.some((color, x) => color && color !== flat[y][x])
      ).length;
    };
    for (const size of ["1", "2", "3"]) {
      expect(rows("petit", size)).toBe(rows("normal", size));
    }
  });

  it("ends a long beard on the waistband, in front of the underwear", () => {
    for (const [race, taille] of [
      ["humain", "normal"],
      ["humain", "petit"],
      ["nain", "normal"],
      ["gobelin", "normal"]
    ]) {
      const s = fixState(
        { ...state, race, taille, barbe: "barbe/longue" },
        groups
      );
      const g = buildFrame(s, library, 0);
      const lowest = (layer: string) =>
        g.reduce(
          (last, row, y) =>
            row.some((cell) => cell.some((p) => p.layer === layer)) ? y : last,
          -1
        );
      expect(lowest("barbe")).toBeGreaterThan(30);
      expect(lowest("barbe")).toBeLessThanOrEqual(lowest("sous-vetements"));
    }
  });

  it("gives a chest to any body, broad shoulders included", () => {
    const flat = fixState(
      { ...state, epaules: "larges", poitrine: "0" },
      groups
    );
    const chest = { ...flat, poitrine: "2" };
    const underwear = (st: typeof state) =>
      filled(
        layerColors(
          buildFrame(st, library, 0),
          "sous-vetements",
          creatorPalette(st)
        )
      );
    expect(underwear(chest)).toBeGreaterThan(underwear(flat));
  });

  it("reads a character saved with the old man and woman bodies", () => {
    expect(
      upgradeState({ ...DEFAULT_STATE, sexe: "f", poitrine: "3" })
    ).toEqual({ ...DEFAULT_STATE, epaules: "etroites", poitrine: "3" });
    const man = upgradeState({ ...DEFAULT_STATE, sexe: "h", poitrine: "2" });
    expect(man.epaules).toBe("larges");
    expect(man.poitrine).toBe("0");
    expect(man.sexe).toBeUndefined();
  });

  it("brings back a choice missing from the library", () => {
    const fixed = fixState({ ...state, cheveux: "cheveux/disparus" }, groups);
    expect(fixed.cheveux).toBe(NONE);
  });

  it("opens in the editor with one layer per piece", () => {
    const piskel = createCharacterPiskel(state, library, "Perso");
    const names = piskel.getLayers().map((layer) => layer.getName());
    expect(names[0]).toBe("Corps – Normal masculin");
    expect(names).toContain("Yeux – Ronds");
    expect(names).toContain("Sous-vêtements");
    // No layer for the pieces left empty, such as the hair.
    expect(names.some((name) => name.startsWith("Cheveux"))).toBe(false);
    piskel
      .getLayers()
      .forEach((layer) =>
        expect(layer.getFrames().length).toBe(CREATOR_FRAMES)
      );
  });
});
