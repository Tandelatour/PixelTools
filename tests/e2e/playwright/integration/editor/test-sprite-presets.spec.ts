import test, { expect } from "@playwright/test";
import {
  assertFrameCount,
  assertGridPreferences,
  assertGuides,
  assertLayerNames,
  assertPrimaryColor,
  assertSelectedPalette,
  createSpriteFromPreset,
  enableVisibleGrid,
  getCurrentPiskelHeight,
  getCurrentPiskelWidth,
  openEditor,
  readGridLines,
  testId,
} from "../../testutils";

const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const LIGHT_GRAY = '#C2C3C7';
const RED = '#FF004D';
const OUTLINE_INK = '#030408';

test.describe('Sprite presets', () => {
  test('the New… menu lists the presets with their size', { tag: ['@editor.preset-new'] }, async ({ page }) => {
    await openEditor(page);

    await expect(testId(page, 'new-sprite-preset').locator('option')).toHaveText([
      'New…',
      'Small item (16×16)',
      'Tile (32×32)',
      'UI icon (32×32)',
      'Character (32×48)',
      'Tree / big prop (64×96)',
      'Building (96×96)',
      'Cat (32×32)',
      'Dog (32×32)',
      'Horse (64×64)',
      'Goblin (32×32)',
      'Dwarf (32×48)',
      'Human (32×48)',
      'Elf (32×48)',
      'Ogre (64×64)',
      'Character library…',
    ]);
  });

  test('picking a preset creates a sprite at its size, with its layers', { tag: ['@editor.preset-new', '@editor.preset-character'] }, async ({ page }) => {
    await openEditor(page);

    // Create a character and accept the confirmation.
    await createSpriteFromPreset(page, 'Character (32×48)');

    // The sprite is named after the preset, is 32×48 and has the preset layers.
    // The new sprite is not saved yet, hence the "*".
    await expect(page.locator('.piskel-name')).toHaveText('Character *');
    expect(await getCurrentPiskelWidth(page)).toBe(32);
    expect(await getCurrentPiskelHeight(page)).toBe(48);
    // The layers list shows the top layer first.
    await assertLayerNames(page, ['Outline', 'Details', 'Hair', 'Clothes', 'Body']);
    await assertFrameCount(page, 1);

    // The CosyRPG V2 palette is selected, with its outline ink as primary color.
    await assertSelectedPalette(page, 'CosyRPG V2');
    await assertPrimaryColor(page, OUTLINE_INK);

    // The menu goes back to "New…".
    await expect(testId(page, 'new-sprite-preset')).toHaveValue('');
  });

  test('a creature preset frames its visible size with guides, even when guides were hidden', { tag: ['@editor.preset-creature', '@editor.preset-character'] }, async ({ page }) => {
    await openEditor(page);

    // Hide the guides.
    await page.keyboard.press('Shift+G');

    // Create a human: 32×48, visible size 28×44.
    await createSpriteFromPreset(page, 'Human (32×48)');
    expect(await getCurrentPiskelWidth(page)).toBe(32);
    expect(await getCurrentPiskelHeight(page)).toBe(48);
    await assertLayerNames(page, ['Outline', 'Details', 'Hair', 'Clothes', 'Body']);
    await assertSelectedPalette(page, 'CosyRPG V2');

    // The guides are shown again. Margins of 2 pixels on the left and right,
    // and the same 2 pixels at the bottom: columns 2 to 29, rows 2 to 45.
    await assertGuides(page, ['x 2', 'x 30', 'y 2', 'y 46']);
  });

  test('a creature as tall as its canvas has no guide on the edges', { tag: ['@editor.preset-creature'] }, async ({ page }) => {
    await openEditor(page);

    // Create an elf: 32×48, visible size 26×48, so no room above or below.
    await createSpriteFromPreset(page, 'Elf (32×48)');
    expect(await getCurrentPiskelHeight(page)).toBe(48);

    // Only the side guides, 3 pixels from each edge.
    await assertGuides(page, ['x 3', 'x 29']);
  });

  test('a preset without a creature has no guides', { tag: ['@editor.preset-creature'] }, async ({ page }) => {
    await openEditor(page);

    // Create a human, then a tile: the human's guides are gone.
    await createSpriteFromPreset(page, 'Human (32×48)');
    await assertGuides(page, ['x 2', 'x 30', 'y 2', 'y 46']);
    await createSpriteFromPreset(page, 'Tile (32×32)');
    expect(await getCurrentPiskelHeight(page)).toBe(32);
    await assertGuides(page, []);
  });

  test('cancelling the confirmation keeps the current sprite and grid', { tag: ['@editor.preset-new', '@editor.preset-grid'] }, async ({ page }) => {
    await openEditor(page);

    // Pick a preset, then dismiss the confirmation.
    await createSpriteFromPreset(page, 'Tree / big prop (64×96)', { confirm: false });

    // The new sprite is still there at its default size, and the grid is untouched.
    await expect(testId(page, 'new-sprite-preset')).toHaveValue('');
    await expect(page.locator('.piskel-name')).toHaveText('New sprite');
    await assertLayerNames(page, ['Layer 1']);
    expect(await getCurrentPiskelWidth(page)).toBe(32);
    expect(await getCurrentPiskelHeight(page)).toBe(32);
    await assertGridPreferences(page, { enabled: false, spacing: 1, color: TRANSPARENT });
  });

  test('a preset turns on a light gray grid when its color is the transparent default', { tag: ['@editor.preset-grid'] }, async ({ page }) => {
    await openEditor(page);

    await createSpriteFromPreset(page, 'Small item (16×16)');
    await assertLayerNames(page, ['Outline', 'Item']);

    // The grid is on, every 8 pixels, in light gray.
    await assertGridPreferences(page, { enabled: true, spacing: 8, color: LIGHT_GRAY });
  });

  test('a preset keeps the grid color picked by the user', { tag: ['@editor.preset-grid'] }, async ({ page }) => {
    await openEditor(page);

    // Pick a red grid, then turn the grid off again.
    await enableVisibleGrid(page);
    await page.locator('.enable-grid-checkbox').uncheck();
    await page.locator('[data-setting="user"]').click();

    // Create a tree: the grid is back on, in red, every 32 pixels.
    await createSpriteFromPreset(page, 'Tree / big prop (64×96)');
    expect(await getCurrentPiskelWidth(page)).toBe(64);
    expect(await getCurrentPiskelHeight(page)).toBe(96);
    await assertLayerNames(page, ['Outline', 'Foliage', 'Trunk', 'Shadow']);

    // On a 64 pixel wide sprite, a line every 32 pixels is a single line in the middle.
    await expect.poll(() => readGridLines(page, 96)).toEqual({ count: 1, widths: [1] });
    await assertGridPreferences(page, { enabled: true, spacing: 32, color: RED });
  });
});
