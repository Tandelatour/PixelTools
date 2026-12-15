import type { LibraryElement } from "@/model/library/CharacterLibrary";
import {
  createElementLayer,
  elementLayerName,
  findBody
} from "@/model/library/ElementPiskel";
import { describe, expect, it } from "vitest";

const element = (
  category: string,
  name: string,
  frames: string[][],
  extra: Partial<LibraryElement> = {}
): LibraryElement => ({
  id: category + "/" + name,
  category,
  name,
  width: 2,
  height: 2,
  legend: { a: "#FF0000", b: "#00FF00" },
  frames,
  ...extra
});

const hair = element("Cheveux", "Courts", [["a.", ".."]]);
const eyes = element("Yeux", "Ronds", [
  ["a.", ".."],
  ["b.", ".."]
]);
const shortBody = element("Corps", "Nain", [["..", ".."]], {
  anchors: { head: [0, 1], hips: [0, 0] }
});

const red = 0xff0000ff;

describe("Element layer", () => {
  it("names the layer after the category and the element", () => {
    expect(elementLayerName(hair)).toBe("Cheveux – Courts");
  });

  it("centers the element on a bigger sprite, on every frame", () => {
    const layer = createElementLayer(hair, "x", 4, 4, 3);
    expect(layer.size()).toBe(3);
    layer.getFrames().forEach((frame) => {
      expect(frame.getWidth()).toBe(4);
      expect(frame.getPixel(1, 1)).toBe(red);
      expect(frame.getPixel(0, 0)).not.toBe(red);
    });
  });

  it("keeps the first image unless the frame counts match", () => {
    const three = createElementLayer(eyes, "x", 2, 2, 3);
    expect(three.getFrameAt(1).getPixel(0, 0)).toBe(red);
    const two = createElementLayer(eyes, "x", 2, 2, 2);
    expect(two.getFrameAt(1).getPixel(0, 0)).not.toBe(red);
  });

  it("follows the head of the body found in the layers", () => {
    const body = findBody(["Calque 1", "Corps – Nain"], [hair, shortBody]);
    expect(body).toBe(shortBody);
    expect(findBody(["Nain"], [shortBody])).toBe(shortBody);
    expect(findBody(["Calque 1"], [shortBody])).toBeUndefined();
    // A sprite made before the bodies were renamed.
    const renamed = { ...shortBody, name: "Nain masculin" };
    expect(findBody(["Corps – Nain"], [renamed])).toBe(renamed);
    const layer = createElementLayer(hair, "x", 2, 2, 1, body);
    expect(layer.getFrameAt(0).getPixel(0, 1)).toBe(red);
  });
});
