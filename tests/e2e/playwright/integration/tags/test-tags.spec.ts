import test, { expect } from "@playwright/test";
import {
  assertFrameCount,
  assertFrameTagLabels,
  assertGuides,
  assertPreviewPlays,
  assertTags,
  clickTool,
  createThreeFrames,
  deleteFrame,
  downloadPiskelFile,
  dragBetweenSpritePoints,
  dragFrame,
  duplicateFrame,
  getTagItems,
  importPiskelFile,
  openEditor,
  openEditorWithFakeClock,
  PIXEL_IN_FIRST_COLUMN,
  PIXEL_IN_SECOND_COLUMN,
  PIXEL_IN_THIRD_COLUMN,
  renameTag,
  selectFrame,
  shiftClickFrame,
  testId,
  undo,
  waitForEditorReady,
} from "../../testutils";

test.describe('Tags', () => {

  test('a new tag covers the frames selected with shift+click', { tag: ['@tags.create-range', '@tags.strips'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Select frames 2 to 3 and add a tag.
    await selectFrame(page, 1);
    await shiftClickFrame(page, 2);
    await testId(page, 'tag-add-button').click();
    await assertTags(page, [{ name: 'Tag 1', from: 2, to: 3 }]);

    // The frames list shows the tag name on its first frame.
    await assertFrameTagLabels(page, ['Tag 1']);
  });

  test('without a selected range, a new tag covers the current frame', { tag: ['@tags.create-current'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Frame 2 is current.
    await selectFrame(page, 1);
    await testId(page, 'tag-add-button').click();
    await assertTags(page, [{ name: 'Tag 1', from: 2, to: 2 }]);
  });

  test('the range bar adds a tag on the selected frames', { tag: ['@tags.create-range', '@frames.range-tag'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Select frames 1 to 2 and use the tag button of the range bar.
    await selectFrame(page, 0);
    await shiftClickFrame(page, 1);
    await testId(page, 'frame-range-tag').click();
    await assertTags(page, [{ name: 'Tag 1', from: 1, to: 2 }]);
  });

  test('tags can be renamed, changed and deleted, and each change can be undone', { tag: ['@tags.edit', '@tags.delete', '@tags.undo'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);
    await selectFrame(page, 0);
    await testId(page, 'tag-add-button').click();
    await assertTags(page, [{ name: 'Tag 1', from: 1, to: 1 }]);

    // Rename it and make it end on frame 3.
    await renameTag(page, 0, 'walk');
    await assertTags(page, [{ name: 'walk', from: 1, to: 1 }]);
    const lastFrameInput = getTagItems(page).first().locator('[data-test-id="tag-to-input"]');
    await lastFrameInput.fill('3');
    await lastFrameInput.press('Enter');
    await lastFrameInput.blur();
    await assertTags(page, [{ name: 'walk', from: 1, to: 3 }]);
    await assertFrameTagLabels(page, ['walk']);

    // Undo the range change.
    await undo(page);
    await assertTags(page, [{ name: 'walk', from: 1, to: 1 }]);

    // Delete it.
    await testId(page, 'tag-delete-button').click();
    await assertTags(page, []);
    await assertFrameTagLabels(page, []);
  });

  test('the preview can play a single tag', { tag: ['@tags.preview'] }, async ({ page }) => {
    await openEditorWithFakeClock(page);
    await createThreeFrames(page);
    await selectFrame(page, 1);
    await shiftClickFrame(page, 2);
    await testId(page, 'tag-add-button').click();
    await assertTags(page, [{ name: 'Tag 1', from: 2, to: 3 }]);

    // The preview plays every frame until the tag is picked.
    await assertPreviewPlays(page, [PIXEL_IN_FIRST_COLUMN, PIXEL_IN_SECOND_COLUMN, PIXEL_IN_THIRD_COLUMN]);

    // Play only the tag.
    await testId(page, 'tag-play-button').click();
    await expect(testId(page, 'tag-preview-select')).toHaveValue('0');
    await assertPreviewPlays(page, [PIXEL_IN_SECOND_COLUMN, PIXEL_IN_THIRD_COLUMN]);

    // Back to all frames with the select.
    await testId(page, 'tag-preview-select').selectOption('');
    await assertPreviewPlays(page, [PIXEL_IN_FIRST_COLUMN, PIXEL_IN_SECOND_COLUMN, PIXEL_IN_THIRD_COLUMN]);
  });

  test('a tag follows its frames when frames are added, moved and deleted', { tag: ['@tags.follow-frames'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);
    await selectFrame(page, 1);
    await shiftClickFrame(page, 2);
    await testId(page, 'tag-add-button').click();
    await assertTags(page, [{ name: 'Tag 1', from: 2, to: 3 }]);

    // Move the first frame to the end: it doesn't join the tag.
    await dragFrame(page, 0, 2);
    await assertTags(page, [{ name: 'Tag 1', from: 1, to: 2 }]);

    // Duplicate the first frame of the tag: the copy joins it.
    await duplicateFrame(page, 0);
    await assertFrameCount(page, 4);
    await assertTags(page, [{ name: 'Tag 1', from: 1, to: 3 }]);

    // Delete the frames of the tag one by one: the tag goes away with the last one.
    await deleteFrame(page, 0);
    await assertFrameCount(page, 3);
    await deleteFrame(page, 0);
    await assertFrameCount(page, 2);
    await deleteFrame(page, 0);
    await assertFrameCount(page, 1);
    await assertTags(page, []);
  });

  test('tags and guides are saved in .piskel files', { tag: ['@tags.saved', '@guides.saved'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);
    await selectFrame(page, 1);
    await shiftClickFrame(page, 2);
    await testId(page, 'tag-add-button').click();
    await renameTag(page, 0, 'walk');
    await assertTags(page, [{ name: 'walk', from: 2, to: 3 }]);
    await clickTool(page, 'tool-guide');
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);

    // Save the sprite to a file.
    const piskelPath = await downloadPiskelFile(page);

    // Reload to start from a new sprite.
    await page.reload();
    await waitForEditorReady(page);
    await assertTags(page, []);
    await assertGuides(page, []);

    // Import the file: the tag and the guide are back.
    await importPiskelFile(page, piskelPath);
    await assertFrameCount(page, 3);
    await assertTags(page, [{ name: 'walk', from: 2, to: 3 }]);
    await assertGuides(page, ['x 6']);
  });
});
