import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { Frame } from "@/model/Frame";
import { Layer } from "@/model/Layer";
import type { LibraryElement } from "@/model/library/CharacterLibrary";
import { type LibraryLink, readLink } from "@/model/library/LibraryLink";
import type { CharacterLibraryService } from "@/service/CharacterLibraryService";
import type { DecorLibraryService } from "@/service/DecorLibraryService";
import { LibrarySync } from "@/service/LibrarySync";
import { mock } from "../testutils/TestUtils";

const RED = "#FF0000";

const before: LibraryElement = {
  id: "cheveux/courts",
  category: "Cheveux",
  name: "Courts",
  width: 32,
  height: 48,
  legend: { a: "#00FF00" },
  frames: [Array.from({ length: 48 }, () => "a".repeat(32))]
};

const piece = (): LibraryLink => ({
  kind: "piece",
  category: "Cheveux",
  name: "Courts",
  before,
  changed: false
});

describe("LibrarySync", () => {
  let frame: Frame;
  let layer: Layer;
  let sync: LibrarySync;
  const pieces = {
    get: vi.fn(async () => ({ ...before, anchor: "hips" })),
    save: vi.fn(async () => {}),
    remove: vi.fn(async () => {})
  };
  const decors = {
    sources: [{ id: "eau/lac", width: 16, height: 16, ppu: 16 }],
    save: vi.fn(async () => {}),
    remove: vi.fn(async () => {})
  };

  const open = (name: string, width: number, height: number) => {
    frame = new Frame(width, height);
    layer = new Layer(name);
    layer.addFrame(frame);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    open("Courts", 32, 48);
    sync = new LibrarySync(
      mock<PublicPiskelController>({
        getPiskel: () => ({
          getLayersByName: (name: string) =>
            layer.getName() === name ? [layer] : []
        })
      }),
      mock<CharacterLibraryService>(pieces),
      mock<DecorLibraryService>(decors)
    );
  });

  it("saves nothing while the layer is as it was opened", () => {
    frame.setPixel(1, 1, RED);
    sync.follow(piece());
    expect(sync.read()).toBeNull();
    expect(sync.link?.changed).toBe(false);
  });

  it("saves a retouched piece with its anchor, once", async () => {
    sync.follow(piece());
    frame.setPixel(1, 1, RED);
    await sync.read()?.();
    expect(pieces.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "cheveux/courts",
        anchor: "hips",
        legend: { a: RED }
      })
    );
    expect(sync.link?.changed).toBe(true);
    expect(sync.read()).toBeNull();
  });

  it("does not empty a piece, nor save it without its layer", () => {
    frame.setPixel(1, 1, RED);
    sync.follow(piece());
    frame.clear();
    expect(sync.read()).toBeNull();
    expect(sync.problem).not.toBeNull();

    frame.setPixel(1, 1, RED);
    expect(sync.read()).toBeNull();
    expect(sync.problem).toBeNull();

    layer.setName("Autre");
    expect(sync.read()).toBeNull();
    expect(sync.problem).not.toBeNull();
  });

  it("puts the version before back, or the provided piece", async () => {
    await sync.restore(piece());
    expect(pieces.save).toHaveBeenCalledWith(before);
    await sync.restore({ ...piece(), before: null } as LibraryLink);
    expect(pieces.remove).toHaveBeenCalledWith("cheveux/courts");
  });

  it("saves a decor, and forgets it once undone to the blank page", async () => {
    open("Dessin", 32, 32);
    sync.follow({
      kind: "decor",
      id: "eau/lac",
      name: "Lac",
      before: null,
      changed: false
    });
    frame.setPixel(1, 1, RED);
    await sync.read()?.();
    expect(decors.save).toHaveBeenCalledWith("eau/lac", [expect.any(Frame)]);
    frame.clear();
    await sync.read()?.();
    expect(decors.remove).toHaveBeenCalledWith("eau/lac");
  });

  it("only trusts a sound link from a file", () => {
    expect(readLink(piece())).toEqual(piece());
    expect(readLink({ ...piece(), name: "Longs" })).toBeNull();
    expect(readLink({ ...piece(), before: { id: "x" } })).toBeNull();
    expect(readLink({ kind: "decor", id: "a", name: "A" })).toBeNull();
    expect(readLink(undefined)).toBeNull();
  });
});
