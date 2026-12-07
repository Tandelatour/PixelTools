import test, { expect } from "@playwright/test";
import {
  assertCurrentLayer,
  assertFrameCount,
  assertLayerNames,
  assertSplitSummary,
  browseImageFile,
  clickWizardNext,
  createPngFile,
  gridFromColorRows,
  openEditor,
  readPixelRows,
  selectSplitImport,
  setPiskelFromGrid,
} from "../../testutils";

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

/**
 * An 8x8 sheet: a 2x2 grid of 4x4 cells, each holding a bar one pixel
 * taller than the previous one, so the order of the elements shows.
 */
const SHEET = [
  '.X...X..',
  '.....X..',
  '........',
  '........',
  '.X...X..',
  '.X...X..',
  '.X...X..',
  '.....X..',
];

/** Each 4x4 cell is centered in the 10x10 sprite, at 3,3. */
const BAR_1 = [
  '..........',
  '..........',
  '..........',
  '....X.....',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];
const BAR_2 = [
  '..........',
  '..........',
  '..........',
  '....X.....',
  '....X.....',
  '..........',
  '..........',
  '..........',
  '..........',
  '..........',
];
const BAR_3 = [
  '..........',
  '..........',
  '..........',
  '....X.....',
  '....X.....',
  '....X.....',
  '..........',
  '..........',
  '..........',
  '..........',
];
const BAR_4 = [
  '..........',
  '..........',
  '..........',
  '....X.....',
  '....X.....',
  '....X.....',
  '....X.....',
  '..........',
  '..........',
  '..........',
];

test.describe('Split into elements', () => {

  test('puts each element of a sheet in its own frame', { tag: ['@import.split', '@import.split-grid', '@import.split-frames', '@import.split-placement'] }, async ({ page }) => {
    // An empty 10x10 sprite with one frame.
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));
    await assertFrameCount(page, 1);

    // Pick the sheet and split it into frames.
    await browseImageFile(page, await createPngFile(page, 'sheet.png', SHEET));
    await selectSplitImport(page, 'frames');
    await assertSplitSummary(page, '4 elements found, 4×4 px (on a grid)');
    await clickWizardNext(page);

    // One new top layer named after the file, with one element per frame, in reading order.
    await assertLayerNames(page, ['sheet', 'Base layer']);
    await assertCurrentLayer(page, 1);
    await assertFrameCount(page, 4);
    expect(await readPixelRows(page, 10, 10, 1, 0)).toEqual(BAR_1);
    expect(await readPixelRows(page, 10, 10, 1, 1)).toEqual(BAR_2);
    expect(await readPixelRows(page, 10, 10, 1, 2)).toEqual(BAR_3);
    expect(await readPixelRows(page, 10, 10, 1, 3)).toEqual(BAR_4);

    // The added frames are empty on the other layer.
    expect(await readPixelRows(page, 10, 10, 0, 3)).toEqual(EMPTY_10X10);
  });

  test('puts each element of a sheet in its own layer', { tag: ['@import.split', '@import.split-layers'] }, async ({ page }) => {
    await openEditor(page);
    await setPiskelFromGrid(page, gridFromColorRows(EMPTY_10X10));

    // Pick the sheet and split it into layers.
    await browseImageFile(page, await createPngFile(page, 'sheet.png', SHEET));
    await selectSplitImport(page, 'layers');
    await clickWizardNext(page);

    // One new layer per element, all in the current frame, no frame added.
    await assertLayerNames(page, ['sheet 4', 'sheet 3', 'sheet 2', 'sheet 1', 'Base layer']);
    await assertCurrentLayer(page, 1);
    await assertFrameCount(page, 1);
    expect(await readPixelRows(page, 10, 10, 1)).toEqual(BAR_1);
    expect(await readPixelRows(page, 10, 10, 2)).toEqual(BAR_2);
    expect(await readPixelRows(page, 10, 10, 3)).toEqual(BAR_3);
    expect(await readPixelRows(page, 10, 10, 4)).toEqual(BAR_4);
  });
});
