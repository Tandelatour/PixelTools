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
  testId,
} from "../../testutils";

// The first ramp of CosyRPG V2: its cool gray scale, from the outline ink to white.
const COOL_GRAY = ['#030408', '#30343C', '#626873', '#969CA6', '#C9CDD4', '#FFFFFF'];

// The first ramp of CosyRPG: the dark half of its gray scale, from the outline ink.
const INK_AND_SHADOW = ['#030408', '#22272E', '#444A54', '#6C757E'];

test.describe('CosyRPG palette', () => {
  test('V2 is the default palette, first of the built-in palettes', { tag: ['@colors-and-palettes.cosyrpg-v2', '@colors-and-palettes.built-in'] }, async ({ page }) => {
    await openEditor(page);

    // CosyRPG V2 is selected, and the built-in palettes come in this order.
    await assertSelectedPalette(page, 'CosyRPG V2');
    await assertPaletteOptions(page, BUILT_IN_PALETTES);

    // 96 colors, in 16 ramps of six.
    await assertPaletteSwatchCount(page, 96);
    await expect(page.locator('.palettes-list-ramp')).toHaveCount(16);
    await expect(testId(page, 'palette-ramp-size')).toHaveValue('6');

    // The first ramp goes from the outline ink to white.
    const firstRamp = page.locator('.palettes-list-ramp').first().locator('.palettes-list-color');
    await expect(firstRamp).toHaveCount(6);
    for (let index = 0; index < COOL_GRAY.length; index++) {
      await expect(firstRamp.nth(index)).toHaveAttribute('data-color', COOL_GRAY[index]);
    }
  });

  test('the first version keeps its ramps of four', { tag: ['@colors-and-palettes.cosyrpg'] }, async ({ page }) => {
    await openEditor(page);
    await selectPalette(page, 'CosyRPG');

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

    // A new session keeps it, rather than going back to CosyRPG V2.
    const newSession = await openEditorInNewPage(page);
    await assertSelectedPalette(newSession, 'Current colors');
  });

  test('the number of shades per ramp can be chosen for each palette', { tag: ['@colors-and-palettes.ramp-size', '@colors-and-palettes.palette-grid'] }, async ({ page }) => {
    await openEditor(page);

    // Show CosyRPG V2 four colors per row: 96 colors make 24 rows.
    await testId(page, 'palette-ramp-size').selectOption('4');
    await expect(page.locator('.palettes-list-ramp')).toHaveCount(24);
    await expect(page.locator('.palettes-list-ramp').first().locator('.palettes-list-color')).toHaveCount(4);

    // CosyRPG keeps its own four, and V2 its choice when selected again.
    await selectPalette(page, 'CosyRPG');
    await expect(testId(page, 'palette-ramp-size')).toHaveValue('4');
    await testId(page, 'palette-ramp-size').selectOption('8');
    await expect(page.locator('.palettes-list-ramp')).toHaveCount(8);
    await selectPalette(page, 'CosyRPG V2');
    await expect(page.locator('.palettes-list-ramp')).toHaveCount(24);

    // The choice stays in a new session.
    const newSession = await openEditorInNewPage(page);
    await expect(testId(newSession, 'palette-ramp-size')).toHaveValue('4');
  });
});
