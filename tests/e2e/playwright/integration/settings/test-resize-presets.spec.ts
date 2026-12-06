import test, { expect } from "@playwright/test";
import {
  assertGridPreferences,
  assertGuides,
  clickResizePreset,
  undo,
  expectResizeValues,
  getCurrentPiskelHeight,
  getCurrentPiskelWidth,
  isSettingsDrawerExpanded,
  openEditor,
  openResizeSettingsPanel,
  testId,
  waitFor,
} from "../../testutils";

const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const LIGHT_GRAY = '#C2C3C7';

test.describe('Resize presets', () => {
  test('a preset fills the size and resizing applies its grid', { tag: ['@settings.resize-presets', '@editor.preset-grid'] }, async ({ page }) => {
    await openEditor(page);
    await openResizeSettingsPanel(page);
    await expectResizeValues(page, '32', '32');

    // Aspect ratio is maintained, but the preset still sets both dimensions.
    await expect(page.locator('.resize-ratio-checkbox')).toBeChecked();
    await clickResizePreset(page, 'Character (32×48)');
    await expectResizeValues(page, '32', '48');
    await expect(testId(page, 'resize-preset').and(page.locator('.selected'))).toHaveText('Character (32×48)');

    // Resize: the sprite is 32×48 and the grid is on, every 16 pixels.
    await page.click('.resize-button');
    await waitFor(async () => !(await isSettingsDrawerExpanded(page)));
    expect(await getCurrentPiskelWidth(page)).toBe(32);
    expect(await getCurrentPiskelHeight(page)).toBe(48);
    await assertGridPreferences(page, { enabled: true, spacing: 16, color: LIGHT_GRAY });
  });

  test('resizing with a creature preset frames its visible size, as an undo step', { tag: ['@settings.resize-presets', '@editor.preset-creature'] }, async ({ page }) => {
    await openEditor(page);

    // Resize to a cat: 32×32, visible size 24×20 (the default sprite is
    // already 32×32, so only the guides and the grid change).
    await openResizeSettingsPanel(page);
    await clickResizePreset(page, 'Cat (32×32)');
    await page.click('.resize-button');
    await waitFor(async () => !(await isSettingsDrawerExpanded(page)));

    // Margins of 4 pixels on the sides and at the bottom: columns 4 to 27, rows 8 to 27.
    await assertGuides(page, ['x 4', 'x 28', 'y 8', 'y 28']);

    // Undo removes the guides.
    await undo(page);
    await assertGuides(page, []);
  });

  test('typing a size after a preset unselects it, and resizing leaves the grid alone', { tag: ['@settings.resize-presets'] }, async ({ page }) => {
    await openEditor(page);
    await openResizeSettingsPanel(page);

    // Pick the building, then change the width by hand (with the ratio unlinked,
    // so the height stays at 96).
    await page.locator('.resize-ratio-checkbox').uncheck();
    await clickResizePreset(page, 'Building (96×96)');
    await expectResizeValues(page, '96', '96');
    await page.locator('[name="resize-width"]').fill('100');
    await expectResizeValues(page, '100', '96');
    await expect(testId(page, 'resize-preset').and(page.locator('.selected'))).toHaveCount(0);

    // Resize: the typed size is used and the grid stays off.
    await page.click('.resize-button');
    await waitFor(async () => !(await isSettingsDrawerExpanded(page)));
    expect(await getCurrentPiskelWidth(page)).toBe(100);
    expect(await getCurrentPiskelHeight(page)).toBe(96);
    await assertGridPreferences(page, { enabled: false, spacing: 1, color: TRANSPARENT });
  });
});
