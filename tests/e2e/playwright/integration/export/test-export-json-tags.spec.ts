import test, { expect } from "@playwright/test";
import {
  assertTags,
  createThreeFrames,
  downloadSpritesheetJson,
  getTagItems,
  openEditor,
  openExportSettingsPanel,
  renameTag,
  selectFrame,
  shiftClickFrame,
  testId,
} from "../../testutils";

test.describe('Export — tags in the spritesheet JSON', () => {

  test('the JSON lists the tags and the frames each one plays', { tag: ['@export.json-tags'] }, async ({ page }) => {
    await openEditor(page);
    await createThreeFrames(page);

    // Tag the three frames as "walk", playing back and forth.
    await selectFrame(page, 0);
    await shiftClickFrame(page, 2);
    await testId(page, 'tag-add-button').click();
    await renameTag(page, 0, 'walk');
    await getTagItems(page).nth(0).locator('[data-test-id="tag-direction-select"]').selectOption('pingpong');

    // Tag the last frame alone as "jump".
    await selectFrame(page, 2);
    await testId(page, 'tag-add-button').click();
    await renameTag(page, 1, 'jump');
    await assertTags(page, [
      { name: 'walk', from: 1, to: 3 },
      { name: 'jump', from: 3, to: 3 },
    ]);

    // Export the spritesheet with its JSON.
    await openExportSettingsPanel(page);
    const json = await downloadSpritesheetJson(page);
    expect(json.frameNames).toHaveLength(3);
    const [first, second, third] = json.frameNames;

    // Tags use 0-based frame indexes, as Aseprite files do.
    expect(json.frameTags).toEqual([
      { name: 'walk', from: 0, to: 2, direction: 'pingpong' },
      { name: 'jump', from: 2, to: 2, direction: 'forward' },
    ]);

    // Ping-pong goes back without repeating the first and last frames.
    expect(json.animations).toEqual({
      walk: [first, second, third, second],
      jump: [third],
    });
  });
});
