import test, { expect, Page } from "@playwright/test";
import {
  clickTool,
  colorToInt,
  drawAtPixel,
  getPixelColor,
  openEditor,
  setPrimaryColor,
  waitForEditorReady
} from "../../testutils";

const PALETTE_ID = "palette-shade-test";
const PALETTE_COLORS = [
  "#110000",
  "#550000",
  "#990000",
  "#dd0000",
  "#001100",
  "#005500",
  "#009900",
  "#00dd00"
];

const openEditorWithPalette = async (page: Page) => {
  await openEditor(page);
  await page.evaluate(
    ({ id, colors }) => {
      window.localStorage.setItem(
        "piskel.palettes",
        JSON.stringify([{ id, name: "Shade test", colors }])
      );
      window.localStorage.setItem("SELECTED_PALETTE", JSON.stringify(id));
    },
    { id: PALETTE_ID, colors: PALETTE_COLORS }
  );
  await page.reload();
  await waitForEditorReady(page);
};

const setPixel = async (
  page: Page,
  col: number,
  row: number,
  color: string
) => {
  await page.evaluate(
    ({ col, row, color }) => {
      const frame = window.pskl.app.piskelController
        .getPiskel()
        .getLayerAt(0)
        .getFrameAt(0);
      frame.setPixel(col, row, color);
    },
    { col, row, color }
  );
};

test.describe("Palette shade tool", () => {
  test("moves through a palette row without crossing its ends", {
    tag: ["@drawing-tools.palette-shade"]
  }, async ({ page }) => {
    await openEditorWithPalette(page);
    await setPixel(page, 0, 0, PALETTE_COLORS[1]);
    await setPixel(page, 1, 0, PALETTE_COLORS[3]);
    await setPixel(page, 2, 0, PALETTE_COLORS[4]);
    await clickTool(page, "tool-palette-shade");

    await drawAtPixel(page, 0, 0);
    await drawAtPixel(page, 1, 0);
    await drawAtPixel(page, 2, 0);

    expect(await getPixelColor(page, 0, 0)).toBe(colorToInt(PALETTE_COLORS[2]));
    expect(await getPixelColor(page, 1, 0)).toBe(colorToInt(PALETTE_COLORS[3]));
    expect(await getPixelColor(page, 2, 0)).toBe(colorToInt(PALETTE_COLORS[5]));
  });

  test("darkens with Ctrl and ignores colors outside the saved palette", {
    tag: ["@drawing-tools.palette-shade"]
  }, async ({ page }) => {
    await openEditorWithPalette(page);
    await setPixel(page, 0, 0, PALETTE_COLORS[2]);
    await setPixel(page, 1, 0, "#123456");
    await clickTool(page, "tool-palette-shade");

    await page.keyboard.down("Control");
    await drawAtPixel(page, 0, 0);
    await page.keyboard.up("Control");
    await drawAtPixel(page, 1, 0);

    expect(await getPixelColor(page, 0, 0)).toBe(colorToInt(PALETTE_COLORS[1]));
    expect(await getPixelColor(page, 1, 0)).toBe(colorToInt("#123456"));
  });

  test("toggles to darken when the selected tool is clicked again", {
    tag: ["@drawing-tools.palette-shade"]
  }, async ({ page }) => {
    await openEditorWithPalette(page);
    await setPixel(page, 0, 0, PALETTE_COLORS[2]);
    await clickTool(page, "tool-palette-shade");

    await page.click('[data-tool-id="tool-palette-shade"]');
    await expect(
      page.locator('[data-tool-id="tool-palette-shade"]')
    ).toHaveClass(/palette-shade-darken/);
    await drawAtPixel(page, 0, 0);

    expect(await getPixelColor(page, 0, 0)).toBe(colorToInt(PALETTE_COLORS[1]));
  });

  test("frames the primary color ramp and requires a saved palette", {
    tag: ["@colors-and-palettes.palette-shade-ramp"]
  }, async ({ page }) => {
    await openEditorWithPalette(page);
    await setPrimaryColor(page, PALETTE_COLORS[5]);
    await clickTool(page, "tool-palette-shade");

    const activeRamp = page.locator(
      ".palettes-list-ramp.palettes-list-active-ramp"
    );
    await expect(activeRamp).toHaveCount(1);
    await expect(activeRamp.locator(".palettes-list-color")).toHaveCount(4);

    await page
      .locator('[data-test-id="palette-select"]')
      .selectOption("__current-colors");
    await expect(
      page.locator(".palettes-list-palette-shade-notice")
    ).toBeVisible();
    await expect(activeRamp).toHaveCount(0);
  });
});
