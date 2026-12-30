import {
  buildFrame,
  buildFrames,
  chooseInState,
  CREATOR_FRAMES,
  creatorGroups,
  creatorPalette,
  DEFAULT_STATE,
  fixState,
  isGroupUseful,
  indexLibrary,
  layerColors,
  type LayeredGrid,
  mergedColors,
  NONE,
  pieceInView,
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

/** Lowest row holding a pixel, between two columns. */
const lowest = (g: LayeredGrid, from = 0) =>
  g.reduce(
    (last, row, y) => (row.slice(from).some((c) => c.length) ? y : last),
    -1
  );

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

  it("gives a feminine character her own shape, dressed or not", () => {
    const woman = chooseInState(state, groups, "epaules", "etroites");
    // Like a man, she starts bare-chested; the chest sizes stay a choice.
    expect(woman.poitrine).toBe("0");
    expect(woman.yeux).toBe("yeux/longs-cils");
    expect(woman.bouche).toBe("bouche/sourire");
    // Like a man, she starts without hair nor clothes.
    for (const slot of ["cheveux", "tenue", "haut", "pantalon"]) {
      expect(woman[slot]).toBe(NONE);
    }
    expect(chooseInState(woman, groups, "epaules", "larges")).toEqual(state);
    // A choice made by the user stays.
    const own = { ...state, yeux: "yeux/joyeux" };
    expect(chooseInState(own, groups, "epaules", "etroites").yeux).toBe(
      "yeux/joyeux"
    );
    // Her arms are inside the ones of the other body, on the chest.
    const widths = [state, woman, { ...woman, haut: "haut/gilet" }].map(
      (s) =>
        buildFrame({ ...s, cheveux: NONE }, library, 0)[27].filter(
          (cell) => cell.length
        ).length
    );
    expect(widths[1]).toBe(widths[0] - 2);
    expect(widths[2]).toBeLessThan(widths[0]);
    // Her head is smaller, and long hair stays behind her arms.
    const top = (g: LayeredGrid) => g.findIndex((r) => r.some((c) => c.length));
    const bald = { ...woman, cheveux: NONE };
    expect(top(buildFrame(bald, library, 0))).toBe(
      top(buildFrame({ ...state, cheveux: NONE }, library, 0)) + 1
    );
    const long = buildFrame(
      { ...woman, cheveux: "cheveux/longue-criniere" },
      library,
      0
    );
    long.slice(22).forEach((row) =>
      row.forEach((cell) => {
        if (cell.some((p) => p.layer === "corps")) {
          expect(cell.some((p) => p.layer === "cheveux")).toBe(false);
        }
      })
    );
  });

  it("draws a woman's eyes as low as a man's, from the front and the side", () => {
    for (const direction of ["face", "droite"]) {
      const lowest = ["larges", "etroites"].map((epaules) =>
        buildFrame({ ...state, epaules, direction }, library, 0)
          .map((row) => row.some((c) => c.some((p) => p.layer === "yeux")))
          .lastIndexOf(true)
      );
      expect(lowest[0]).toBeGreaterThan(0);
      expect(lowest[1]).toBe(lowest[0]);
    }
  });

  it("gives every hair the same shape on a man and on a woman", () => {
    const hair = groups.find((g) => g.key === "cheveux")?.choices ?? [];
    expect(hair.length).toBeGreaterThan(10);
    for (const { value } of hair) {
      for (const direction of ["face", "droite", "dos"]) {
        // The crown, above the forehead and the ears.
        const [man, woman] = ["larges", "etroites"].map((epaules) =>
          buildFrame(
            { ...state, epaules, direction, cheveux: value },
            library,
            0
          )
            .slice(0, 7)
            .map((row) =>
              row
                .map((c) => c.find((p) => p.layer === "cheveux")?.c ?? ".")
                .join("")
            )
        );
        expect(woman, `${value} ${direction}`).toEqual(man);
      }
    }
  });

  it("keeps the top and the length of a hair from every side", () => {
    const hair = groups.find((g) => g.key === "cheveux")?.choices ?? [];
    for (const { value } of hair.filter((choice) => choice.value !== NONE)) {
      const [face, side, back] = ["face", "droite", "dos"].map((direction) => {
        const rows = buildFrame(
          { ...state, direction, cheveux: value },
          library,
          0
        )
          .map((row, y) =>
            row.some((c) => c.some((p) => p.layer === "cheveux")) ? y : -1
          )
          .filter((y) => y >= 0);
        return { top: rows[0], end: rows[rows.length - 1] };
      });
      for (const seen of [side, back]) {
        expect(Math.abs(seen.top - face.top), value).toBeLessThan(2);
        // Shorter hair ends at the nape, which the front does not show.
        const end = Math.max(face.end, 18);
        expect(Math.abs(seen.end - end), value).toBeLessThan(3);
      }
    }
  });

  it("hides every hair under a hood", () => {
    for (const epaules of ["larges", "etroites"]) {
      for (const direction of ["face", "droite", "dos"]) {
        const g = buildFrame(
          {
            ...state,
            epaules,
            direction,
            cheveux: "cheveux/macarons",
            capuche: "capuche/noire"
          },
          library,
          0
        );
        expect(g.flat(2).some((p) => p.layer === "cheveux")).toBe(false);
      }
    }
  });

  it("shows each size of a feminine chest, in underwear and in a top", () => {
    const woman = { ...state, epaules: "etroites", haut: NONE };
    for (const taille of ["normal", "gros", "petit", "trapu"]) {
      for (const haut of [NONE, "haut/debardeur", "haut/chemise"]) {
        for (const direction of ["face", "droite"]) {
          const drawings = ["1", "2", "3"].map((poitrine) => {
            const s = { ...woman, taille, haut, direction, poitrine };
            return JSON.stringify(
              mergedColors(buildFrame(s, library, 0), creatorPalette(s))
            );
          });
          expect(new Set(drawings).size).toBe(3);
        }
        // Centered: the same shape on both sides (the light is not).
        const s = { ...woman, taille, haut, poitrine: "3" };
        const layer = haut === NONE ? "sous-vetements" : "haut";
        layerColors(buildFrame(s, library, 0), layer, creatorPalette(s))
          .map((row) => row.map((color) => color !== ""))
          .forEach((row) => expect(row).toEqual([...row].reverse()));
      }
    }
  });

  it("shapes every top and outfit on the chest, from the side", () => {
    for (const key of ["haut", "tenue"]) {
      for (const { id } of library.get(key)?.pieces ?? []) {
        const drawings = ["1", "2", "3"].map((poitrine) => {
          const s = {
            ...state,
            epaules: "etroites",
            direction: "droite",
            [key]: id,
            poitrine
          };
          return JSON.stringify(
            mergedColors(buildFrame(s, library, 0), creatorPalette(s))
          );
        });
        expect(new Set(drawings).size, id).toBe(3);
      }
    }
  });

  it("wears a gown on every body, over the underwear, without a hole", () => {
    const gowns = (library.get("tenue")?.pieces ?? []).filter(({ id }) =>
      id.startsWith("tenue/robe-")
    );
    expect(gowns.length).toBe(4);
    for (const { id: tenue } of gowns) {
      for (const epaules of ["larges", "etroites"]) {
        for (const taille of ["normal", "petit", "gros", "trapu"]) {
          for (const direction of ["face", "dos", "droite"]) {
            const s = {
              ...state,
              epaules,
              taille,
              direction,
              tenue,
              poitrine: "3"
            };
            const g = buildFrame(s, library, 0);
            const isSeen = (y: number, x: number, layer: string) =>
              g[y][x][g[y][x].length - 1]?.layer === layer;
            for (let y = 0; y < g.length; y++) {
              for (let x = 0; x < g[y].length; x++) {
                expect(isSeen(y, x, "sous-vetements")).toBe(false);
              }
            }
            // The skirt is whole, under the hands.
            const skirt = g[40].map((_, x) => isSeen(40, x, "tenue"));
            const width = skirt.lastIndexOf(true) - skirt.indexOf(true) + 1;
            expect(width).toBeGreaterThan(12);
            expect(skirt.filter(Boolean).length).toBe(width);
          }
        }
      }
    }
  });

  it("keeps a feminine jaw as it is drawn, under every hair", () => {
    const bald = {
      ...state,
      epaules: "etroites",
      yeux: NONE,
      bouche: NONE,
      sourcils: NONE,
      joues: NONE
    };
    const jaw = (s: Record<string, string>) =>
      mergedColors(buildFrame(s, library, 0), creatorPalette(s))
        .slice(15, 21)
        .map((row) => row.slice(9, 23));
    const own = jaw(bald);
    for (const { id: cheveux } of library.get("cheveux")?.pieces ?? []) {
      jaw({ ...bald, cheveux }).forEach((row, y) => {
        // Beside the jaw, there can be hair.
        const seen = row.map((c, x) => (own[y][x] ? c : ""));
        expect(seen, cheveux).toEqual(own[y]);
      });
    }
    // From the side, the chin is smaller than the masculine one.
    const chin = (epaules: string) =>
      layerColors(
        buildFrame({ ...bald, epaules, direction: "droite" }, library, 0),
        "corps",
        creatorPalette(bald)
      )[19].filter(Boolean).length;
    expect(chin("etroites")).toBeLessThan(chin("larges"));
  });

  it("joins the head and the neck from the back, on every body", () => {
    for (const race of ["humain", "nain", "gobelin"]) {
      for (const epaules of ["larges", "etroites"]) {
        for (const taille of ["normal", "petit", "gros", "trapu"]) {
          const s = { ...state, race, epaules, taille, direction: "dos" };
          const ink = creatorPalette(s).a;
          const colors = mergedColors(
            buildFrame(s, library, 0),
            creatorPalette(s)
          );
          // Down the middle of the head and the back, no outline.
          const head = colors.findIndex((row) => row[16]);
          for (let y = head + 1; y < head + 22; y++) {
            expect(colors[y][16]).not.toBe("");
            expect(colors[y][16]).not.toBe(ink);
          }
        }
      }
    }
  });

  it("wears a top without sleeves from every side, arms bare", () => {
    for (const direction of ["face", "dos", "gauche", "droite"]) {
      for (const anim of ["attente", "marche"]) {
        const s = { ...state, direction, anim, haut: "haut/debardeur" };
        const g = buildFrame(s, library, 2);
        const worn = (cell: LayeredGrid[number][number]) =>
          cell.some((p) => p.layer === "haut");
        expect(g.flat().filter(worn).length).toBeGreaterThan(12);
        // No cloth on the hands.
        expect(g.slice(34).flat().some(worn)).toBe(false);
      }
    }
  });

  it("walks without sliding or hopping, from the front and the back", () => {
    for (const taille of ["normal", "petit", "gros", "trapu"]) {
      for (const direction of ["face", "dos"]) {
        const s = fixState(
          { ...state, taille, anim: "marche", direction },
          groups
        );
        // The row of the sole of the right half's foot, on each frame.
        const soles = buildFrames(s, library).map((g) => lowest(g, 16));
        // On the ground for 4 frames, it only ever goes back under the body.
        const back = direction === "face" ? -1 : 1;
        for (let f = 1; f < 4; f++) {
          expect((soles[f] - soles[f - 1]) * back).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps the feet on the ground when the body goes up, from the side", () => {
    // Bodies without a drawn walk: only their still image.
    const still = indexLibrary(
      getDefaultElements().map((el) =>
        el.id.startsWith("corps/") ? { ...el, frames: [el.frames[0]] } : el
      )
    );
    const s = { ...state, anim: "marche", direction: "droite" };
    const rows = buildFrames(s, still).map((g) => ({
      head: g.findIndex((row) => row.some((cell) => cell.length)),
      sole: lowest(g)
    }));
    expect(new Set(rows.map((r) => r.sole)).size).toBe(1);
    expect(rows[2].head).toBe(rows[0].head - 1);
  });

  it("shows the sole of a foot leaving the ground, from the back", () => {
    const walk = { ...state, anim: "marche", direction: "dos" };
    const palette = creatorPalette(walk);
    const down = mergedColors(buildFrame(walk, library, 2), palette);
    const up = mergedColors(buildFrame(walk, library, 4), palette);
    // The sole is drawn with the dark skin tone.
    expect(down.slice(44).flat()).not.toContain(palette.k);
    expect(up.slice(44).flat()).toContain(palette.k);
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

  it("shows only the goblin ear from the side, not the body's round one", () => {
    const goblin = {
      ...chooseInState(state, groups, "race", "gobelin"),
      direction: "droite"
    };
    /** Outline pixels of the body inside the head, where its ear is. */
    const roundEar = (st: typeof state, f: number) =>
      buildFrame(st, library, f)
        .slice(17, 24)
        .flatMap((row) => row.slice(10, 16))
        .filter((cell) => cell.some((p) => p.layer === "corps" && p.c === "a"))
        .length;
    expect(roundEar({ ...goblin, oreilles: NONE }, 0)).toBeGreaterThan(0);
    for (const oreilles of ["gobelin", "gobelin-2", "gobelin-3"]) {
      for (const anim of ["attente", "marche"]) {
        const st = { ...goblin, oreilles: "oreilles/" + oreilles, anim };
        expect(roundEar(st, 0)).toBe(0);
      }
    }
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

  it("draws the mouth light in a dark beard, and dark in a light one", () => {
    const mouth = (barbe: string, couleur: string, bouche: string) => {
      const s = fixState({ ...state, barbe, couleur, bouche }, groups);
      const colors = layerColors(
        buildFrame(s, library, 0),
        "bouche",
        creatorPalette(s)
      );
      return new Set(colors.flat().filter((color) => color));
    };
    for (const bouche of ["bouche/neutre", "bouche/petite-3"]) {
      expect([...mouth("barbe/longue", "brun", bouche)]).toEqual(["#ff9e90"]);
      for (const couleur of ["blond", "gris", "roux", "rose"]) {
        expect([...mouth("barbe/longue", couleur, bouche)]).toEqual([
          "#4a0f14"
        ]);
      }
    }
    // In a black beard: black when it is open, the skin when it is closed.
    for (const open of ["grand-sourire", "surprise", "petite-2", "petite-3"]) {
      expect([...mouth("barbe/longue", "noir", "bouche/" + open)]).toEqual([
        "#000000"
      ]);
    }
    for (const closed of ["petite", "sourire", "neutre", "triste"]) {
      expect([...mouth("barbe/longue", "noir", "bouche/" + closed)]).toEqual([
        "#f8c098"
      ]);
    }
    // A goatee does not surround the mouth.
    expect(mouth("barbe/bouc", "brun", "bouche/neutre")).toEqual(
      mouth(NONE, "brun", "bouche/neutre")
    );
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

  it("wears an outfit from every side, on its own layer, hands out", () => {
    const tenue = "tenue/aventurier";
    expect(state.tenue).toBe(NONE);
    for (const [race, taille] of [
      ["humain", "normal"],
      ["humain", "gros"],
      ["nain", "normal"],
      ["gobelin", "normal"]
    ]) {
      for (const direction of ["face", "dos", "gauche", "droite"]) {
        for (const anim of ["attente", "marche"]) {
          const s = fixState(
            { ...state, race, taille, direction, anim, tenue },
            groups
          );
          expect(s.tenue).toBe(tenue);
          for (const g of buildFrames(s, library)) {
            expect(
              filled(layerColors(g, "tenue", creatorPalette(s)))
            ).toBeGreaterThan(200);
            // Skin shows at the hands only, but from the back; no underwear.
            const seen = g
              .slice(30)
              .flat()
              .map((cell) => cell[cell.length - 1])
              .filter((pixel) => pixel);
            expect(seen.some((p) => p.layer === "sous-vetements")).toBe(false);
            expect(seen.some((p) => p.c === "u")).toBe(direction !== "dos");
          }
        }
      }
    }
  });

  it("combines tops and trousers, on every body and side", () => {
    const top = "haut/gilet";
    const ids = (key: string) =>
      (groups.find((group) => group.key === key)?.choices ?? [])
        .map((choice) => choice.value)
        .filter((value) => value !== NONE);
    expect(ids("haut").length).toBe(8);
    expect(ids("pantalon").length).toBe(4);
    for (const [race, taille] of [
      ["humain", "normal"],
      ["humain", "gros"],
      ["nain", "normal"],
      ["gobelin", "normal"]
    ]) {
      for (const direction of ["face", "dos", "gauche", "droite"]) {
        for (const anim of ["attente", "marche"]) {
          for (const pantalon of ids("pantalon")) {
            const s = fixState(
              { ...state, race, taille, direction, anim, pantalon, haut: top },
              groups
            );
            for (const g of buildFrames(s, library)) {
              const seen = g
                .slice(39)
                .flat()
                .map((cell) => cell[cell.length - 1])
                .filter((pixel) => pixel && pixel.c !== "a");
              // No bare leg and no underwear.
              expect(
                seen.filter((p) => !["pantalon", "haut"].includes(p.layer))
              ).toEqual([]);
            }
          }
        }
      }
    }
  });

  it("wears either a full outfit, or a top and trousers", () => {
    const top = chooseInState(state, groups, "haut", "haut/chemise");
    const both = chooseInState(top, groups, "pantalon", "pantalon/toile");
    expect(both.haut).toBe("haut/chemise");
    const full = chooseInState(both, groups, "tenue", "tenue/aventurier");
    expect([full.haut, full.pantalon]).toEqual([NONE, NONE]);
    expect(chooseInState(full, groups, "haut", "haut/robe").tenue).toBe(NONE);
  });

  it("puts a matching hood on with a robe, which can be taken off", () => {
    const mage = chooseInState(state, groups, "tenue", "tenue/mage");
    expect(mage.capuche).toBe("capuche/assortie");
    const colors = new Set(
      buildFrame(mage, library, 0)
        .flat(2)
        .filter((p) => p.layer === "capuche")
        .map((p) => p.c)
    );
    expect(colors).toContain("#5f267a");
    const bare = chooseInState(mage, groups, "capuche", NONE);
    expect(bare.tenue).toBe("tenue/mage");
    expect(chooseInState(mage, groups, "tenue", NONE).capuche).toBe(NONE);
  });

  it("puts a beard over the hood, with a dark contour", () => {
    const mage = {
      ...chooseInState(state, groups, "tenue", "tenue/mage"),
      barbe: "barbe/longue"
    };
    for (const direction of ["face", "gauche", "droite"]) {
      const g = buildFrame({ ...mage, direction }, library, 0);
      const visible = (y: number, x: number) => g[y][x][g[y][x].length - 1];
      // Under the chin, the beard starts and ends with its contour.
      for (let y = 22; y < 27; y++) {
        const beard = g[y]
          .map((_, x) => x)
          .filter((x) => visible(y, x)?.layer === "barbe");
        expect(beard.length).toBeGreaterThan(4);
        expect(visible(y, beard[0]).c).toBe("a");
        expect(visible(y, beard[beard.length - 1]).c).toBe("a");
      }
    }
  });

  it("cuts a full beard straight inside a hood, dark on both sides", () => {
    const mage = chooseInState(state, groups, "tenue", "tenue/mage");
    for (const barbe of ["barbe/courte", "barbe/longue"]) {
      const g = buildFrame({ ...mage, barbe }, library, 0);
      const visible = (y: number, x: number) => g[y][x][g[y][x].length - 1];
      // The mouth is over the beard.
      const layers = (y: number) =>
        g[y].slice(8, 24).map((cell) => {
          const layer = cell[cell.length - 1]?.layer;
          return layer === "bouche" ? "barbe" : layer;
        });
      for (const y of [17, 18, 19]) {
        expect(layers(y)).toEqual([
          ...Array(2).fill("capuche"),
          ...Array(12).fill("barbe"),
          ...Array(2).fill("capuche")
        ]);
        // As dark as the outlines, then see-through beside the face.
        expect(visible(y, 8).c).toBe("#2e1816");
        expect(visible(y, 9).c).toMatch(/^rgba\(46, 24, 22, 0\.75\)$/);
      }
    }
  });

  it("keeps the chosen mouth over a full beard in a hood", () => {
    const seen = (bouche: string, capuche: string) => {
      const s = {
        ...state,
        couleur: "noir",
        barbe: "barbe/longue",
        bouche,
        capuche
      };
      const colors = mergedColors(buildFrame(s, library, 0), creatorPalette(s));
      return [17, 18].map((y) => colors[y].slice(13, 19));
    };
    const hood = library.get("capuche")?.pieces[0].id ?? NONE;
    for (const mouth of ["sourire", "triste", "grand-sourire", "petite-3"]) {
      const inHood = seen("bouche/" + mouth, hood).flat();
      const bare = seen("bouche/" + mouth, NONE).flat();
      const beard = ["#2e2834", "#201b25"];
      bare.forEach((color, i) => {
        if (!beard.includes(color)) {
          expect(inHood[i]).toBe(color);
        }
      });
      expect(bare.some((color) => !beard.includes(color))).toBe(true);
    }
  });

  it("lights a character from one side, and keeps the line under the chin", () => {
    for (const epaules of ["larges", "etroites"]) {
      const s = { ...state, epaules };
      const g = buildFrame(s, library, 0);
      const roles = (y: number) => g[y].map((c) => c[c.length - 1]?.c ?? ".");
      expect(roles(21).slice(14, 18)).toEqual(["a", "a", "a", "a"]);
      // Each leg: bright on the left, shaded on the right.
      expect(roles(40).join("")).toMatch(/aUuja\.\.aUuja/);
      // A skin shadow between the arms and the chest, not a black gap.
      expect(roles(28).filter((c) => c === "b").length).toBe(4);
    }
    // The left is the mirror of the right.
    const [left, right] = ["gauche", "droite"].map((direction) =>
      mergedColors(
        buildFrame({ ...state, direction }, library, 0),
        creatorPalette(state)
      )
    );
    expect(left).toEqual(right.map((row) => [...row].reverse()));
  });

  it("dyes the cloth of the clothes, and the matching hood", () => {
    const seen = (s: typeof state, layer: string) =>
      new Set(
        buildFrames(s, library)
          .flat(3)
          .filter((p) => p.layer === layer)
          .map((p) => p.c)
      );
    for (const direction of ["face", "dos", "gauche"]) {
      for (const anim of ["attente", "marche"]) {
        const look = { ...state, direction, anim };
        const mage = {
          ...chooseInState(look, groups, "tenue", "tenue/mage"),
          "tenue-couleur": "rouge"
        };
        for (const layer of ["tenue", "capuche"]) {
          expect(seen(mage, layer)).toContain("#9b002a");
          expect(seen(mage, layer)).not.toContain("#5f267a");
        }
        // The runes keep their color.
        expect(seen(mage, "tenue")).toContain("#02d6f5");
        const trousers = {
          ...look,
          pantalon: "pantalon/toile",
          "pantalon-couleur": "bleu"
        };
        expect(seen(trousers, "pantalon")).toContain("#252ba4");
        expect(seen(trousers, "pantalon")).not.toContain("#aea378");
        // Drawn without a shade; the stripes keep their color.
        const striped = seen(
          { ...trousers, pantalon: "pantalon/bouffant" },
          "pantalon"
        );
        expect(striped).toContain("#252ba4");
        expect(
          ["#a97e02", "#dda709", "#ffd03f"].some((c) => striped.has(c))
        ).toBe(true);
      }
    }
  });

  it("shows the color of a garment only when it changes something", () => {
    expect(isGroupUseful(state, "haut-couleur")).toBe(false);
    expect(isGroupUseful(state, "peau")).toBe(true);
    const mage = chooseInState(state, groups, "tenue", "tenue/mage");
    expect(isGroupUseful(mage, "tenue-couleur")).toBe(true);
    expect(isGroupUseful(mage, "capuche-couleur")).toBe(false);
  });

  it("hides the hair under a hood, its shadow fading to the nose", () => {
    const light = (hex: string) =>
      [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
    for (const direction of ["face", "dos", "gauche", "droite"]) {
      const bald = fixState({ ...state, direction }, groups);
      const s = {
        ...bald,
        cheveux: "cheveux/longs",
        capuche: "capuche/noire"
      };
      const palette = creatorPalette(s);
      const g = buildFrame(s, library, 0);
      const seen = g.flat().map((cell) => cell[cell.length - 1]?.layer);
      expect(seen).toContain("capuche");
      expect(seen).not.toContain("cheveux");
      // The eyes are lost in the dark, the mouth is in the light.
      const before = mergedColors(buildFrame(bald, library, 0), palette);
      const after = mergedColors(g, palette);
      g.forEach((row, y) =>
        row.forEach((cell, x) => {
          if (cell.some((p) => p.layer === "bouche")) {
            expect(after[y][x]).toBe(before[y][x]);
          } else if (cell.some((p) => p.layer === "yeux")) {
            expect(after[y][x]).toMatch(/^#[0-9a-f]{6}$/);
            expect(light(after[y][x])).toBeLessThan(260);
          }
        })
      );
    }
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

  it("turns the character to the back, the left and the right", () => {
    const face = fixState({ ...state, direction: "face" }, groups);
    const palette = creatorPalette(face);
    const eyes = (direction: string) =>
      layerColors(
        buildFrame({ ...face, direction }, library, 0),
        "yeux",
        palette
      );
    expect(filled(eyes("face"))).toBeGreaterThan(0);
    // No face seen from the back.
    expect(filled(eyes("dos"))).toBe(0);
    // One eye from the side.
    expect(filled(eyes("droite"))).toBeGreaterThan(0);
    expect(filled(eyes("droite"))).toBeLessThan(filled(eyes("face")));
    // The left side is the mirror of the right one.
    const right = mergedColors(
      buildFrame({ ...face, direction: "droite" }, library, 3),
      palette
    );
    const left = mergedColors(
      buildFrame({ ...face, direction: "gauche" }, library, 3),
      palette
    );
    expect(left).toEqual(right.map((row) => row.slice().reverse()));
  });

  it("covers the back of the head with hair seen from the back", () => {
    const s = fixState(
      { ...state, cheveux: "cheveux/courts", direction: "dos" },
      groups
    );
    const hair = layerColors(buildFrame(s, library, 0), "cheveux", {});
    // The middle of the face, row 14, is hair from the back.
    expect(hair[14][15]).not.toBe("");
  });

  it("walks from the side on every body", () => {
    for (const taille of ["normal", "petit", "gros", "trapu"]) {
      const s = fixState(
        { ...state, taille, anim: "marche", direction: "droite" },
        groups
      );
      const frames = buildFrames(s, library);
      const legs = frames.map((g) =>
        JSON.stringify(mergedColors(g, creatorPalette(s)).slice(38))
      );
      expect(new Set(legs).size).toBeGreaterThan(2);
    }
  });

  it("opens the 4 directions in the editor, 8 frames each", () => {
    const s = fixState({ ...state, envoi: "toutes" }, groups);
    const piskel = createCharacterPiskel(s, library, "Test");
    expect(piskel.getLayerAt(0).size()).toBe(CREATOR_FRAMES * 4);
  });

  it("makes an element seen from the back or the side, to retouch", () => {
    const hair = getDefaultElements().find((el) => el.id === "cheveux/courts");
    const eyes = getDefaultElements().find((el) => el.id === "yeux/ronds");
    if (!hair || !eyes) {
      throw new Error("missing element");
    }
    const back = pieceInView(library, hair, "dos");
    expect(back?.id).toBe("cheveux/courts-dos");
    expect(back?.name).toBe("Courts (dos)");
    expect(pieceInView(library, eyes, "dos")).toBeUndefined();
    expect(pieceInView(library, eyes, "cote")?.name).toBe("Ronds (côté)");
  });
});
