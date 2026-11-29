import test, { expect } from "@playwright/test";
import {
  assertFrameCount,
  assertSelectedFrameRange,
  createThreeFrames,
  openEditor,
  PIXEL_IN_FIRST_COLUMN,
  PIXEL_IN_SECOND_COLUMN,
  PIXEL_IN_THIRD_COLUMN,
  readPixelRows,
  selectFrame,
  shiftClickFrame,
  testId,
  undo,
} from "../../testutils";

test.describe('Frame range', () => {

  test('shift+click selects the frames from the current one, a plain click clears them', { tag: ['@frames.range-select'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);
    await assertSelectedFrameRange(page, null);

    // From frame 3, shift+click frame 1.
    await selectFrame(page, 2);
    await shiftClickFrame(page, 0);
    await assertSelectedFrameRange(page, { from: 1, to: 3 });

    // Shift+click again: the range still starts from frame 3.
    await shiftClickFrame(page, 1);
    await assertSelectedFrameRange(page, { from: 2, to: 3 });

    // A plain click clears the range.
    await selectFrame(page, 0);
    await assertSelectedFrameRange(page, null);
  });

  test('the clear button of the range bar clears the range', { tag: ['@frames.range-select'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);
    await selectFrame(page, 0);
    await shiftClickFrame(page, 1);
    await assertSelectedFrameRange(page, { from: 1, to: 2 });

    await testId(page, 'frame-range-clear').click();
    await assertSelectedFrameRange(page, null);
  });

  test('duplicating a range inserts the copies after it, in one step', { tag: ['@frames.range-duplicate'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Select frames 1 to 2 and duplicate them.
    await selectFrame(page, 0);
    await shiftClickFrame(page, 1);
    await testId(page, 'frame-range-duplicate').click();
    await assertFrameCount(page, 5);

    // The copies come right after the range, before frame 3.
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_FIRST_COLUMN);
    expect(await readPixelRows(page, 10, 10, 0, 1)).toEqual(PIXEL_IN_SECOND_COLUMN);
    expect(await readPixelRows(page, 10, 10, 0, 2)).toEqual(PIXEL_IN_FIRST_COLUMN);
    expect(await readPixelRows(page, 10, 10, 0, 3)).toEqual(PIXEL_IN_SECOND_COLUMN);
    expect(await readPixelRows(page, 10, 10, 0, 4)).toEqual(PIXEL_IN_THIRD_COLUMN);

    // One undo removes both copies.
    await undo(page);
    await assertFrameCount(page, 3);
  });

  test('deleting a range removes its frames, in one step', { tag: ['@frames.range-delete'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Select frames 1 to 2 and delete them.
    await selectFrame(page, 0);
    await shiftClickFrame(page, 1);
    await testId(page, 'frame-range-delete').click();
    await assertFrameCount(page, 1);
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_THIRD_COLUMN);

    // One undo brings both back.
    await undo(page);
    await assertFrameCount(page, 3);
    expect(await readPixelRows(page, 10, 10, 0, 0)).toEqual(PIXEL_IN_FIRST_COLUMN);
    expect(await readPixelRows(page, 10, 10, 0, 1)).toEqual(PIXEL_IN_SECOND_COLUMN);
  });

  test('deleting a range of every frame does nothing', { tag: ['@frames.range-delete'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Select all three frames and try to delete them.
    await selectFrame(page, 0);
    await shiftClickFrame(page, 2);
    await testId(page, 'frame-range-delete').click();
    await assertFrameCount(page, 3);
    expect(await readPixelRows(page, 10, 10, 0, 2)).toEqual(PIXEL_IN_THIRD_COLUMN);
  });
});
