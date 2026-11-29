import { Template } from "@/utils/Template";
import { describe, expect, it } from "vitest";

describe("Template", function () {
  it("sanitize escapes markup and quotes", function () {
    expect(Template.sanitize('<img src=x onerror="a()">')).toBe(
      "&lt;img src=x onerror=&quot;a()&quot;&gt;"
    );
    expect(Template.sanitize("it's")).toBe("it&#39;s");
    expect(Template.sanitize(null)).toBe("");
  });

  it("replace keeps a value with quotes inside its attribute", function () {
    const html = Template.replace('<div title="{{name}}"></div>', {
      name: '" onmouseover="alert(1)'
    });
    const element = Template.createFromHTML(html);

    expect(element.getAttributeNames()).toEqual(["title"]);
    expect(element.getAttribute("title")).toBe('" onmouseover="alert(1)');
  });

  it("replace leaves keys surrounded by ! unescaped", function () {
    expect(Template.replace("{{!raw!}}", { "!raw!": "<b>x</b>" })).toBe(
      "<b>x</b>"
    );
  });
});
