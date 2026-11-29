import { type Guide, GuideUtils } from "@/utils/GuideUtils";
import { describe, expect, it } from "vitest";

describe("GuideUtils", function () {
  it("sanitize keeps valid guides inside the sprite, without duplicates", function () {
    const data: unknown = [
      { orientation: "vertical", position: 3 },
      { orientation: "vertical", position: 3 },
      { orientation: "horizontal", position: 7.6 },
      { orientation: "horizontal", position: 40 },
      { orientation: "diagonal", position: 1 },
      { orientation: "vertical", position: "2" },
      null
    ];
    expect(GuideUtils.sanitize(data, 16, 32)).toEqual([
      { orientation: "vertical", position: 3 },
      { orientation: "horizontal", position: 7.5 }
    ]);
    expect(GuideUtils.sanitize("nope", 16, 16)).toEqual([]);
  });

  it("findNear returns the closest guide within tolerance", function () {
    const guides: Guide[] = [
      { orientation: "vertical", position: 4 },
      { orientation: "vertical", position: 6 },
      { orientation: "horizontal", position: 5 }
    ];
    expect(GuideUtils.findNear(guides, 5.8, 0, 0.5)).toBe(1);
    expect(GuideUtils.findNear(guides, 0, 5.2, 0.5)).toBe(2);
    expect(GuideUtils.findNear(guides, 10, 10, 0.5)).toBe(-1);
  });

  it("snapPosition rounds to the nearest boundary inside the sprite", function () {
    expect(GuideUtils.snapPosition("vertical", 3.4, 0, 8, 8)).toBe(3);
    expect(GuideUtils.snapPosition("vertical", 3.6, 0, 8, 8)).toBe(4);
    expect(GuideUtils.snapPosition("horizontal", 0, -2, 8, 8)).toBe(0);
    expect(GuideUtils.snapPosition("horizontal", 0, 12, 8, 6)).toBe(6);
  });

  it("isOutside tells when a dragged guide leaves the sprite", function () {
    expect(GuideUtils.isOutside("vertical", -1, 0, 8, 8, 0.5)).toBe(true);
    expect(GuideUtils.isOutside("vertical", -0.2, 0, 8, 8, 0.5)).toBe(false);
    expect(GuideUtils.isOutside("horizontal", 0, 9, 8, 8, 0.5)).toBe(true);
  });

  it("createCenterGuides puts guides through the middle, half pixels for odd sizes", function () {
    expect(GuideUtils.createCenterGuides(16, 15)).toEqual([
      { orientation: "vertical", position: 8 },
      { orientation: "horizontal", position: 7.5 }
    ]);
  });

  it("addTo doesn't add a guide twice", function () {
    const guides: Guide[] = [{ orientation: "vertical", position: 2 }];
    expect(
      GuideUtils.addTo(guides, { orientation: "vertical", position: 2 })
    ).toBe(0);
    expect(
      GuideUtils.addTo(guides, { orientation: "horizontal", position: 2 })
    ).toBe(1);
    expect(guides.length).toBe(2);
  });
});
