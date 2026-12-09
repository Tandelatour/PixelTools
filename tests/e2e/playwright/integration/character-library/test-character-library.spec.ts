import test, { expect, Page } from "@playwright/test";
import {
  answerNextConfirm,
  assertDialogOpen,
  assertFrameCount,
  assertLayerNames,
  assertNoDialogOpen,
  assertNotification,
  assertSelectedPalette,
  drawAtPixel,
  openEditor,
  testId,
} from "../../testutils";

const openLibrary = async (page: Page) => {
  await testId(page, 'new-sprite-preset').selectOption({ label: 'Character library…' });
  await assertDialogOpen(page, 'character-library');
};

const item = (page: Page, name: string) =>
  testId(page, 'character-library-item').filter({ hasText: name });

const assertStatus = async (page: Page, name: string, status: string) => {
  await expect(item(page, name).locator('[data-test-id="character-library-status"]')).toHaveText(status);
};

/** Open an element of the library in the editor, accepting the confirmation. */
const openElement = async (page: Page, name: string) => {
  await openLibrary(page);
  await item(page, name).click();
  const confirm = answerNextConfirm(page, 'accept');
  await testId(page, 'character-library-open').click();
  await confirm;
  await assertNoDialogOpen(page);
};

const openAddDialog = async (page: Page) => {
  await testId(page, 'layer-library-button').click();
  await assertDialogOpen(page, 'character-library-add');
};

test.describe('Character library', () => {
  test('lists the provided elements by category', { tag: ['@character-library.open-dialog', '@character-library.defaults'] }, async ({ page }) => {
    await openEditor(page);
    await openLibrary(page);

    await expect(page.locator('.character-library-category-title')).toHaveText([
      'Corps', 'Oreilles', 'Cheveux', 'Barbe', 'Yeux', 'Sourcils', 'Bouche',
      'Nez', 'Joues', 'Lunettes', 'Sous-vêtements',
    ]);
    await expect(testId(page, 'character-library-item')).toHaveCount(50);
    await expect(testId(page, 'character-library-status').filter({ hasNotText: 'original' })).toHaveCount(0);
    await expect(testId(page, 'palette-select').locator('option', { hasText: 'Character – roles' })).toHaveCount(1);
  });

  test('opens an element over a reference', { tag: ['@character-library.open-element'] }, async ({ page }) => {
    await openEditor(page);
    await openElement(page, 'Courts');

    await assertLayerNames(page, ['Courts', 'Reference']);
    await expect(page.locator('.current-layer-item')).toContainText('Courts');
    await assertFrameCount(page, 1);
    await assertSelectedPalette(page, 'Character – roles');

    // Eyes have an open and a closed image.
    await openElement(page, 'Ronds');
    await assertFrameCount(page, 2);
  });

  test('a retouched element replaces the original, is kept, and can be reset', { tag: ['@character-library.add-layer', '@character-library.replace', '@character-library.kept', '@character-library.reset'] }, async ({ page }) => {
    await openEditor(page);
    await openElement(page, 'Courts');
    await drawAtPixel(page, 0, 0);

    await openAddDialog(page);
    await expect(testId(page, 'character-library-category')).toHaveValue('Cheveux');
    await expect(testId(page, 'character-library-name')).toHaveValue('Courts');
    const confirm = answerNextConfirm(page, 'accept');
    await testId(page, 'character-library-save').click();
    expect(await confirm).toBe('This element already exists. Replace it?');
    await assertNoDialogOpen(page);

    // Still there after a reload.
    await openEditor(page);
    await openLibrary(page);
    await assertStatus(page, 'Courts', 'modified');

    await item(page, 'Courts').click();
    await expect(testId(page, 'character-library-remove')).toHaveText('Reset to original');
    const reset = answerNextConfirm(page, 'accept');
    await testId(page, 'character-library-remove').click();
    await reset;
    await assertStatus(page, 'Courts', 'original');
  });

  test('adds a layer in a new category, then deletes it', { tag: ['@character-library.add-layer', '@character-library.delete'] }, async ({ page }) => {
    await openEditor(page);

    // An empty layer is refused.
    await openAddDialog(page);
    await testId(page, 'character-library-save').click();
    await expect(testId(page, 'character-library-add-info')).toHaveText('The layer is empty.');
    await page.locator('.dialog-close').click();
    await assertNoDialogOpen(page);

    await drawAtPixel(page, 3, 3);
    await openAddDialog(page);
    await testId(page, 'character-library-category').selectOption({ label: 'New category…' });
    await testId(page, 'character-library-new-category').fill('Bouches rigolotes');
    await testId(page, 'character-library-name').fill('Langue');
    await testId(page, 'character-library-save').click();
    await assertNoDialogOpen(page);
    await assertNotification(page, 'Added to the library: Bouches rigolotes – Langue');

    await openLibrary(page);
    await expect(page.locator('.character-library-category-title').last()).toHaveText('Bouches rigolotes');
    await assertStatus(page, 'Langue', 'new');

    // Original elements cannot be deleted.
    await item(page, 'Courts').click();
    await expect(testId(page, 'character-library-remove')).toBeDisabled();

    await item(page, 'Langue').click();
    const confirm = answerNextConfirm(page, 'accept');
    await testId(page, 'character-library-remove').click();
    expect(await confirm).toBe('Delete this element from the library?');
    await expect(item(page, 'Langue')).toHaveCount(0);
  });

  test('exports the library', { tag: ['@character-library.export'] }, async ({ page }) => {
    await openEditor(page);
    await openLibrary(page);

    const downloadPromise = page.waitForEvent('download');
    await testId(page, 'character-library-export').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('bibliotheque-personnage.json');
    const content = JSON.parse(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()));
    expect(content.format).toBe('pixeltools-character-library');
    expect(content.elements).toHaveLength(50);
    const hair = content.elements.find((el: { id: string }) => el.id === 'cheveux/courts');
    expect(hair.status).toBe('original');
    expect(hair.frames[0]).toHaveLength(48);
  });

  test('imports a library, and refuses other files', { tag: ['@character-library.import'] }, async ({ page }) => {
    await openEditor(page);
    await openLibrary(page);

    const row = (y: number) => (y === 16 ? 'b' : '.').padEnd(32, '.');
    const library = {
      format: 'pixeltools-character-library',
      version: 1,
      elements: [{
        id: 'bouche/langue', category: 'Bouche', name: 'Langue', width: 32, height: 48,
        legend: { b: '#FF0000' }, frames: [Array.from({ length: 48 }, (_, y) => row(y))], status: 'new',
      }],
    };
    await testId(page, 'character-library-import-input').setInputFiles({
      name: 'bibliotheque-personnage.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(library)),
    });
    await assertNotification(page, 'Elements imported: 1');
    await assertStatus(page, 'Langue', 'new');

    await testId(page, 'character-library-import-input').setInputFiles({
      name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}'),
    });
    await assertNotification(page, 'This file is not a character library.');
  });

  test('the library panel adds an element as a layer', { tag: ['@character-library.panel', '@character-library.panel-add'] }, async ({ page }) => {
    await openEditor(page);
    const panelItem = (name: string) =>
      testId(page, 'character-library-panel-item').and(page.locator(`[title="${name}"]`));

    await expect(testId(page, 'character-library-panel-item')).toHaveCount(10);
    await testId(page, 'character-library-panel-category').selectOption('Cheveux');
    await expect(testId(page, 'character-library-panel-item')).toHaveCount(4);
    await panelItem('Courts').click();

    await assertLayerNames(page, ['Cheveux – Courts', 'Layer 1']);
    await expect(page.locator('.current-layer-item')).toContainText('Cheveux – Courts');

    await page.keyboard.press('Control+z');
    await assertLayerNames(page, ['Layer 1']);

    // Folding the panel hides the elements.
    await testId(page, 'character-library-panel-title').click();
    await expect(testId(page, 'character-library-panel-item').first()).toBeHidden();
  });

  test('the panel duplicates an element, saves the retouched copy and exports it', { tag: ['@character-library.panel-duplicate', '@character-library.panel-save'] }, async ({ page }) => {
    await openEditor(page);
    await testId(page, 'character-library-panel-category').selectOption('Cheveux');
    await expect(testId(page, 'character-library-panel-save')).toBeDisabled();

    const cell = page.locator('.character-library-panel-cell').filter({ has: page.locator('[title="Courts"]') });
    await cell.hover();
    const confirm = answerNextConfirm(page, 'accept');
    await cell.locator('[data-action="duplicate"]').click();
    await confirm;

    await assertLayerNames(page, ['Courts copie', 'Reference']);
    await expect(testId(page, 'character-library-panel-item').and(page.locator('[title="Courts copie"]'))).toHaveCount(1);
    await expect(testId(page, 'character-library-panel-save')).toBeEnabled();

    await drawAtPixel(page, 16, 2);
    await testId(page, 'character-library-panel-save').click();
    await assertNotification(page, 'Saved to the library: Cheveux – Courts copie');

    const download = page.waitForEvent('download');
    await testId(page, 'character-library-panel-export').click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('bibliotheque-personnage.json');
  });
});
