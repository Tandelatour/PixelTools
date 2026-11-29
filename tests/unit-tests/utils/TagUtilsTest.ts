import { type FrameTag, TagUtils } from "@/utils/TagUtils";
import { describe, expect, it } from "vitest";

const tag = function (from: number, to: number): FrameTag {
  return { name: "walk", from, to, direction: "forward", color: "#ffd700" };
};

const ranges = function (tags: FrameTag[]): number[][] {
  return tags.map((t) => [t.from, t.to]);
};

describe("TagUtils", function () {
  it("sanitize clamps ranges to the frames and fixes bad fields", function () {
    const data: unknown = [
      {
        name: "  run  ",
        from: 3,
        to: 1,
        direction: "pingpong",
        color: "#123456"
      },
      { name: "jump", from: 2, to: 99, direction: "sideways", color: "red" },
      { name: "gone", from: 12, to: 14 },
      { name: 5, from: 0, to: 0 },
      { name: "frac", from: 0.5, to: 1 }
    ];
    const tags = TagUtils.sanitize(data, 5);
    expect(tags.map((t) => t.name)).toEqual(["run", "jump"]);
    expect(ranges(tags)).toEqual([
      [1, 3],
      [2, 4]
    ]);
    expect(tags[0].direction).toBe("pingpong");
    expect(tags[0].color).toBe("#123456");
    expect(tags[1].direction).toBe("forward");
    expect(tags[1].color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("onFrameAdded shifts tags after the new frame and grows tags around it", function () {
    const tags = [tag(0, 1), tag(2, 4), tag(5, 5)];
    TagUtils.onFrameAdded(tags, 3);
    expect(ranges(tags)).toEqual([
      [0, 1],
      [2, 5],
      [6, 6]
    ]);
  });

  it("onFrameAdded grows the tags of a duplicated frame", function () {
    const tags = [tag(1, 2), tag(3, 3)];
    // Duplicating frame 2 inserts its copy at 3.
    TagUtils.onFrameAdded(tags, 3, 2);
    expect(ranges(tags)).toEqual([
      [1, 3],
      [4, 4]
    ]);
  });

  it("onFrameRemoved shrinks tags and drops empty ones", function () {
    const tags = TagUtils.onFrameRemoved([tag(0, 0), tag(1, 3), tag(4, 5)], 0);
    expect(ranges(tags)).toEqual([
      [0, 2],
      [3, 4]
    ]);
  });

  it("onFrameMoved keeps the frames of a tag in it", function () {
    // Frame 3, inside [2, 4], moved first: it leaves the tag.
    let tags = [tag(2, 4)];
    TagUtils.onFrameMoved(tags, 3, 0);
    expect(ranges(tags)).toEqual([[3, 4]]);

    // Frame 0 moved between frames of the tag: it joins.
    tags = [tag(2, 4)];
    TagUtils.onFrameMoved(tags, 0, 3);
    expect(ranges(tags)).toEqual([[1, 4]]);

    // A frame moved inside its tag keeps the range.
    tags = [tag(2, 4)];
    TagUtils.onFrameMoved(tags, 4, 2);
    expect(ranges(tags)).toEqual([[2, 4]]);

    // A one-frame tag follows its frame.
    tags = [tag(1, 1)];
    TagUtils.onFrameMoved(tags, 1, 4);
    expect(ranges(tags)).toEqual([[4, 4]]);
  });

  it("getPlaybackSequence follows the direction and skips hidden frames", function () {
    const visible = [0, 1, 2, 4, 5];
    expect(TagUtils.getPlaybackSequence(tag(1, 4), visible)).toEqual([1, 2, 4]);
    expect(
      TagUtils.getPlaybackSequence(
        { ...tag(1, 4), direction: "reverse" },
        visible
      )
    ).toEqual([4, 2, 1]);
    expect(
      TagUtils.getPlaybackSequence(
        { ...tag(0, 5), direction: "pingpong" },
        visible
      )
    ).toEqual([0, 1, 2, 4, 5, 4, 2, 1]);
    expect(
      TagUtils.getPlaybackSequence(
        { ...tag(0, 1), direction: "pingpong" },
        visible
      )
    ).toEqual([0, 1]);
  });

  it("nextName and nextColor avoid the ones in use", function () {
    const tags = [{ ...tag(0, 0), name: "Tag 2" }];
    expect(TagUtils.nextName(tags, "Tag")).toBe("Tag 3");
    expect(TagUtils.nextColor(tags)).not.toBe("#ffd700");
  });
});
