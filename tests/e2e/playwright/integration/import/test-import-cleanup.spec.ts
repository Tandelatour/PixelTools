import test, { expect } from "@playwright/test";
import {
  assertCleanupSummary,
  assertCurrentLayer,
  assertLayerNames,
  assertNoDialogOpen,
  assertTopLayerOpacity,
  browseImageFile,
  clickTool,
  clickWizardNext,
  colorToInt,
  createBlockyPngFile,
  createPngFile,
  createSpriteFromPreset,
  drawAtPixel,
  getPixelColor,
  gridFromColorRows,
  openEditor,
  readPixelRows,
  selectCleanupImport,
  selectPalette,
  setPiskelFromGrid,
  testId,
  typeInWizardField,
} from "../../testutils";

/** The cat preset has 3 layers: the imported one comes on top of them */
const CAT_PRESET_LAYER_COUNT = 3;

const EMPTY_10X10 = [
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];

/** A 5x4 drawing: black outline (K) around red (R) */
const POT = [
  '.KKK.',
  'KRRRK',
  'KRRRK',
  '.K.K.',
];

/** POT as real pixels, centered in a 10x10 sprite */
const POT_IN_10X10 = [
  '..........',
  '..........',
  '..........',
  '...XXX....',
  '..XXXXX...',
  '..XXXXX...',
  '...X.X....',
  '..........',
  '..........',
  '..........',
];

/** A 30x2 checkered bar: its colors change on every block */
const BAR = [
  'KRKRKRKRKRKRKRKRKRKRKRKRKRKRKR',
  'RKRKRKRKRKRKRKRKRKRKRKRKRKRKRK',
];

test.describe('Clean up AI pixel art', () => {

  test('turns each block into a pixel of the palette, on a new layer', { tag: ['@import.cleanup', '@import.cleanup-pixel-size', '@import.cleanup-palette', '@import.cleanup-placement'] }, async ({ page }) => {
    // An empty 10x10 sprite, with the CosyRPG V2 palette selected by default.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));
    await assertLayerNames(page, ['Base layer']);

    // Pick an image drawn with blocks of 6x6 image pixels, and clean it up.
    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await selectCleanupImport(page);
    await expect(testId(page, 'cleanup-pixel-size')).toHaveValue('6');
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: CosyRPG V2');
    await clickWizardNext(page);

    // The drawing is centered in the sprite, on a new top layer named after the file.
    await assertLayerNames(page, ['pot', 'Base layer']);
    await assertCurrentLayer(page, 1);
    await assertTopLayerOpacity(page, 1);
    expect(await readPixelRows(page, 10, 10, 1)).toEqual(POT_IN_10X10);
    expect(await readPixelRows(page, 10, 10, 0)).toEqual(EMPTY_10X10);

    // Red and black became the nearest CosyRPG V2 colors.
    expect(await getPixelColor(page, 3, 4, 1)).toBe(colorToInt('#D83C2B'));
    expect(await getPixelColor(page, 2, 4, 1)).toBe(colorToInt('#030408'));

    // The layer is not locked: drawing on it works.
    await clickTool(page, 'tool-pen');
    await drawAtPixel(page, 0, 0);
    expect(await readPixelRows(page, 10, 10, 1)).toEqual([
      'X.........',
      '..........',
      '..........',
      '...XXX....',
      '..XXXXX...',
      '..XXXXX...',
      '...X.X....',
      '..........',
      '..........',
      '..........',
    ]);
  });

  test('keeps the image colors with an empty palette', { tag: ['@import.cleanup-palette'] }, async ({ page }) => {
    // The "Current colors" palette of an empty sprite has no colors.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));
    await selectPalette(page, 'Current colors');

    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await selectCleanupImport(page);
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: image colors');
    await clickWizardNext(page);

    expect(await getPixelColor(page, 3, 4, 1)).toBe(colorToInt('#FF0000'));
    expect(await getPixelColor(page, 2, 4, 1)).toBe(colorToInt('#000000'));
  });

  test('changes the result with the pixel size', { tag: ['@import.cleanup-pixel-size'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));
    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await selectCleanupImport(page);
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: CosyRPG V2');

    // Typed: blocks of 3 image pixels give twice as many pixels.
    await typeInWizardField(page, 'cleanup-pixel-size', '3');
    await assertCleanupSummary(page, 'Result: 10×8 px, palette: CosyRPG V2');

    // Cleared: the size is detected again.
    await testId(page, 'cleanup-pixel-size').press('Backspace');
    await expect(testId(page, 'cleanup-pixel-size')).toHaveValue('6');
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: CosyRPG V2');
  });

  test('finds no blocks in real pixel art', { tag: ['@import.cleanup-pixel-size'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));
    await browseImageFile(page, await createPngFile(page, 'pot.png', POT));
    await selectCleanupImport(page);

    await expect(testId(page, 'cleanup-pixel-size')).toHaveValue('1');
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: CosyRPG V2');
  });

  test('removes the background only when asked', { tag: ['@import.cleanup-background'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));
    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await selectCleanupImport(page);
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: CosyRPG V2');

    // The white border, one block wide, stays: 2 more pixels each way.
    await testId(page, 'cleanup-remove-background').uncheck();
    await assertCleanupSummary(page, 'Result: 7×6 px, palette: CosyRPG V2');
    await clickWizardNext(page);
    expect(await readPixelRows(page, 10, 10, 1)).toEqual([
      '..........',
      '..........',
      '.XXXXXXX..',
      '.XXXXXXX..',
      '.XXXXXXX..',
      '.XXXXXXX..',
      '.XXXXXXX..',
      '.XXXXXXX..',
      '..........',
      '..........',
    ]);
    expect(await getPixelColor(page, 1, 2, 1)).toBe(colorToInt('#FFFFFF'));
  });

  test('stands on the bottom guide, and shrinks into the guides when asked', { tag: ['@import.cleanup-placement', '@import.cleanup-fit'] }, async ({ page }) => {
    // The cat preset frames a 24x20 area with guides: columns 4 to 27, rows 8 to 27.
    await openEditor(page);
    await createSpriteFromPreset(page, 'Cat (32×32)');
    await browseImageFile(page, await createBlockyPngFile(page, 'bar.png', BAR, 4));
    await selectCleanupImport(page);

    // Off by default: the 30x2 bar is centered on the guides and stands on the bottom one.
    await expect(testId(page, 'cleanup-fit')).not.toBeChecked();
    await assertCleanupSummary(page, 'Result: 30×2 px, palette: CosyRPG V2');

    // On: shrunk to the 24 columns of the guides, keeping its proportions.
    await testId(page, 'cleanup-fit').check();
    await assertCleanupSummary(page, 'Result: 24×2 px, palette: CosyRPG V2');
    await clickWizardNext(page);
    expect(await readPixelRows(page, 32, 32, CAT_PRESET_LAYER_COUNT)).toEqual([
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '....XXXXXXXXXXXXXXXXXXXXXXXX....',
      '....XXXXXXXXXXXXXXXXXXXXXXXX....',
      '................................',
      '................................',
      '................................',
      '................................',
    ]);
  });

  test('places the full size result on the bottom guide', { tag: ['@import.cleanup-placement'] }, async ({ page }) => {
    await openEditor(page);
    await createSpriteFromPreset(page, 'Cat (32×32)');
    await browseImageFile(page, await createBlockyPngFile(page, 'bar.png', BAR, 4));
    await selectCleanupImport(page);
    await clickWizardNext(page);

    // 30 columns centered on the 24 of the guides start 3 columns before them.
    expect(await readPixelRows(page, 32, 32, CAT_PRESET_LAYER_COUNT)).toEqual([
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX.',
      '.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX.',
      '................................',
      '................................',
      '................................',
      '................................',
    ]);
  });

  test('is selected again after an import that used it', { tag: ['@import.cleanup-remember'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));

    // First import: single image is selected by default; clean up instead.
    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await expect(page.locator('input[name="import-type"][value="single"]')).toBeChecked();
    await selectCleanupImport(page);
    await clickWizardNext(page);
    await assertNoDialogOpen(page);

    // Second import: the cleanup is selected, with its result. Import as a single image.
    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await expect(page.locator('input[name="import-type"][value="cleanup"]')).toBeChecked();
    await assertCleanupSummary(page, 'Result: 5×4 px, palette: CosyRPG V2');
    await page.locator('input[name="import-type"][value="single"]').check();
    await clickWizardNext(page);
    await assertNoDialogOpen(page);

    // Third import: back to single image.
    await browseImageFile(page, await createBlockyPngFile(page, 'pot.png', POT, 6));
    await expect(page.locator('input[name="import-type"][value="single"]')).toBeChecked();
  });
});
