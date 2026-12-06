import test, { expect } from "@playwright/test";
import {
  assertPaletteOptions,
  assertPaletteSwatchCount,
  assertPrimaryColor,
  assertSelectedPalette,
  BUILT_IN_PALETTES,
  openEditor,
  openEditorInNewPage,
  selectPalette,
} from "../../testutils";

// The first ramp of CosyRPG: the dark half of its gray scale, from the outline ink.
const INK_AND_SHADOW = ['#030408', '#22272E', '#444A54', '#6C757E'];

test.describe('CosyRPG palette', () => {
  test('is the default palette, first of the built-in palettes', { tag: ['@colors-and-palettes.cosyrpg', '@colors-and-palettes.built-in'] }, async ({ page }) => {
    await openEditor(page);

    // CosyRPG is selected, and the built-in palettes come in this order.
    await assertSelectedPalette(page, 'CosyRPG');
    await assertPaletteOptions(page, BUILT_IN_PALETTES);

    // 64 colors, in 16 ramps of four.
    await assertPaletteSwatchCount(page, 64);
    await expect(page.locator('.palettes-list-ramp')).toHaveCount(16);

    // The first ramp goes from the outline ink to a mid gray.
    const firstRamp = page.locator('.palettes-list-ramp').first().locator('.palettes-list-color');
    await expect(firstRamp).toHaveCount(4);
    for (let index = 0; index < INK_AND_SHADOW.length; index++) {
      await expect(firstRamp.nth(index)).toHaveAttribute('data-color', INK_AND_SHADOW[index]);
    }
  });

  test('clicking a swatch sets the primary color', { tag: ['@colors-and-palettes.cosyrpg'] }, async ({ page }) => {
    await openEditor(page);

    // Click the outline ink.
    await page.locator('.palettes-list-ramp').first().locator('.palettes-list-color').first().click();
    await assertPrimaryColor(page, '#030408');
  });

  test('another palette picked by the user stays selected in a new session', { tag: ['@colors-and-palettes.cosyrpg'] }, async ({ page }) => {
    await openEditor(page);

    // Pick Current colors.
    await selectPalette(page, 'Current colors');
    await assertSelectedPalette(page, 'Current colors');

    // A new session keeps it, rather than going back to CosyRPG.
    const newSession = await openEditorInNewPage(page);
    await assertSelectedPalette(newSession, 'Current colors');
  });
});
