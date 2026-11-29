import test, { expect, Page } from "@playwright/test";
import {
  assertGuides,
  clickTool,
  dragBetweenSpritePoints,
  gridFromRows,
  openEditor,
  readPixelRows,
  redo,
  setPiskelFromGrid,
  testId,
  undo,
  wait,
} from "../../testutils";

const EMPTY = [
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

/** Open the editor on an empty 10x10 sprite, with the guide tool selected */
async function openEditorWithGuideTool(page: Page) {
  await openEditor(page);
  await setPiskelFromGrid(page, gridFromRows(EMPTY));
  await clickTool(page, 'tool-guide');
  await assertGuides(page, []);
}

/** Open the preferences panel and switch to the Grid tab */
async function openGridPreferences(page: Page) {
  await page.locator('[data-setting="user"]').click();
  await expect(page.locator('.settings-section-preferences')).toBeAttached();
  await page.locator('[data-tab-id="grid"]').click();
  await expect(page.locator('.preferences-panel-grid')).toBeAttached();
}

test.describe('Guides', () => {

  test('a horizontal drag adds a vertical guide, a vertical drag a horizontal one', { tag: ['@guides.create', '@guides.no-drawing'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);

    // Drag to the right, ending on the left edge of column 6.
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);

    // Drag down, ending on the top edge of row 3.
    await dragBetweenSpritePoints(page, { x: 8.5, y: 0.5 }, { x: 8.5, y: 3 });
    await assertGuides(page, ['x 6', 'y 3']);

    // The guide tool doesn't draw.
    expect(await readPixelRows(page, 10, 10)).toEqual(EMPTY);
  });

  test('dragging a guide moves it', { tag: ['@guides.move'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);

    // Grab the guide elsewhere along it and drag it two columns left.
    await dragBetweenSpritePoints(page, { x: 6, y: 1.5 }, { x: 4, y: 1.5 });
    await assertGuides(page, ['x 4']);
  });

  test('dragging a guide out of the sprite removes it', { tag: ['@guides.remove'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await dragBetweenSpritePoints(page, { x: 8.5, y: 0.5 }, { x: 8.5, y: 3 });
    await assertGuides(page, ['x 6', 'y 3']);

    // Drag the vertical guide past the left edge of the sprite.
    await dragBetweenSpritePoints(page, { x: 6, y: 5.5 }, { x: -2, y: 5.5 });
    await assertGuides(page, ['y 3']);

    // Drag the horizontal guide past the bottom edge.
    await dragBetweenSpritePoints(page, { x: 4.5, y: 3 }, { x: 4.5, y: 12 });
    await assertGuides(page, []);
  });

  test('a click without dragging neither adds nor removes a guide', { tag: ['@guides.tap'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);

    // Click on the guide, then on an empty spot.
    await dragBetweenSpritePoints(page, { x: 6, y: 5.5 }, { x: 6, y: 5.5 });
    await dragBetweenSpritePoints(page, { x: 2.5, y: 2.5 }, { x: 2.5, y: 2.5 });
    await assertGuides(page, ['x 6']);

    // Neither click was recorded: one undo removes the guide.
    await undo(page);
    await assertGuides(page, []);
  });

  test('adding, moving and removing guides can be undone and redone', { tag: ['@guides.undo'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);

    // Add a guide, then move it.
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);
    await dragBetweenSpritePoints(page, { x: 6, y: 5.5 }, { x: 3, y: 5.5 });
    await assertGuides(page, ['x 3']);

    // Remove it.
    await dragBetweenSpritePoints(page, { x: 3, y: 5.5 }, { x: -2, y: 5.5 });
    await assertGuides(page, []);

    // Undo the removal, then the move, then the creation.
    await undo(page);
    await assertGuides(page, ['x 3']);
    await wait(100);
    await undo(page);
    await assertGuides(page, ['x 6']);
    await wait(100);
    await undo(page);
    await assertGuides(page, []);

    // Redo the creation.
    await wait(100);
    await redo(page);
    await assertGuides(page, ['x 6']);
  });

  test('shift+G hides and shows the guides', { tag: ['@guides.toggle'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);

    // Hide the guides, with the pen selected.
    await clickTool(page, 'tool-pen');
    await page.keyboard.press('Shift+G');
    await assertGuides(page, []);

    // The preference follows the shortcut.
    await openGridPreferences(page);
    await expect(testId(page, 'guides-enabled-checkbox')).not.toBeChecked();

    // Show them again.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+G');
    await assertGuides(page, ['x 6']);
  });

  test('the guides checkbox hides the guides', { tag: ['@guides.toggle'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await assertGuides(page, ['x 6']);
    await clickTool(page, 'tool-pen');

    // Uncheck the guides in the preferences.
    await openGridPreferences(page);
    await testId(page, 'guides-enabled-checkbox').uncheck();
    await assertGuides(page, []);
  });

  test('dragging with the guide tool shows hidden guides again', { tag: ['@guides.show-on-edit'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 6, y: 5.5 });
    await clickTool(page, 'tool-pen');
    await page.keyboard.press('Shift+G');
    await assertGuides(page, []);

    // Hidden guides can't be edited, so a drag with the guide tool shows them.
    await clickTool(page, 'tool-guide');
    await dragBetweenSpritePoints(page, { x: 8.5, y: 0.5 }, { x: 8.5, y: 3 });
    await assertGuides(page, ['x 6', 'y 3']);
  });

  test('the preferences add center guides and remove all guides', { tag: ['@guides.center', '@guides.clear'] }, async ({ page }) => {
    await openEditorWithGuideTool(page);
    await dragBetweenSpritePoints(page, { x: 2.5, y: 5.5 }, { x: 2, y: 5.5 });
    await assertGuides(page, ['x 2']);

    // The center of a 10x10 sprite is between pixels 4 and 5.
    await openGridPreferences(page);
    await testId(page, 'guides-center-button').click();
    await assertGuides(page, ['x 2', 'x 5', 'y 5']);

    // Remove them all, in one step that can be undone.
    await testId(page, 'guides-clear-button').click();
    await assertGuides(page, []);
    await page.keyboard.press('Escape');
    await undo(page);
    await assertGuides(page, ['x 2', 'x 5', 'y 5']);
  });
});
