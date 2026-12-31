import { Constants } from "@/Constants";
import { Piskel } from "@/model/Piskel";
import { Descriptor } from "@/model/piskel/Descriptor";
import { describe, expect, it } from "vitest";

describe("Piskel", function () {
  const descriptor = new Descriptor("name", "");
  // What JSON.parse gives for a file where a number was replaced by text.
  const markup = JSON.parse('"<img src=x onerror=alert(1)>"');

  it("keeps valid sizes and FPS", function () {
    const piskel = new Piskel(8, 16, 0, descriptor);
    expect(piskel.getWidth()).toBe(8);
    expect(piskel.getHeight()).toBe(16);
    expect(piskel.getFPS()).toBe(0);
  });

  it("uses the default FPS when the FPS is not a number", function () {
    const piskel = new Piskel(8, 8, markup, descriptor);
    expect(piskel.getFPS()).toBe(Constants.DEFAULT.FPS);
  });

  it("refuses a size that is not a number", function () {
    expect(() => new Piskel(markup, 8, 12, descriptor)).toThrow();
    expect(() => new Piskel(8, markup, 12, descriptor)).toThrow();
  });
});
