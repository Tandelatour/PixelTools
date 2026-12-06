import test, { Page, expect } from "@playwright/test";
import { openEditor, selectPalette, setPiskelFromImageSrc } from "../../testutils";

const src_4_colors =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAH0lEQVQYV2P8z8DwnwEJMLL8' +
  'RxNQZfiPquI/wyQUAQBKSQi4ymBTpAAAAABJRU5ErkJggg=='

const src_16_colors =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAALUlEQVQYVzXDsQ0AIRADwbVE' +
  '+g0Q4IiGv+ElupEmgrTMLPFQZi66CzPySz/mA6UnC1iqHei4AAAAAElFTkSuQmCC';

const getPaletteColorCount = async(page: Page): Promise<number> => {
  return page.evaluate(() => {
      return window.document.querySelectorAll(".palettes-list-color").length
  });
};

test('Test palette keeps four colors per row when it contains many colors', { tag: ['@colors-and-palettes.palette-grid'] }, async ({ page }) => {
  await openEditor(page);
  // Show the colors used in the sprite.
  await selectPalette(page, 'Current colors');

  await setPiskelFromImageSrc(page, src_4_colors);
  await expect.poll(() => getPaletteColorCount(page)).toBe(4);
  await expect.poll(() => page.locator('.palettes-list-ramp').count()).toBe(1);
  await expect(page.locator('.palettes-list-ramp').first().locator('.palettes-list-color')).toHaveCount(4);
  
  await setPiskelFromImageSrc(page, src_16_colors);
  await expect.poll(() => getPaletteColorCount(page)).toBe(16);
  await expect.poll(() => page.locator('.palettes-list-ramp').count()).toBe(4);
  await expect(page.locator('.palettes-list-ramp').nth(3).locator('.palettes-list-color')).toHaveCount(4);
});
