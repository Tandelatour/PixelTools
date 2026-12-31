#!/usr/bin/env node

/**
 * Sprite generation script: generates sprite sheets + retina + CSS.
 * Packing is done here with pngjs (spritesmith pulled in the vulnerable `request`).
 *
 * Input: src/img/icons/**\/*.png
 * Output: src/img/icons.png, src/img/icons@2x.png, src/css/icons.css
 */

const { PNG } = require('pngjs');
const templater = require('spritesheet-templates');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ICONS_DIR = path.resolve(ROOT, 'src/img/icons');
const OUTPUT_IMAGE = path.resolve(ROOT, 'src/img/icons.png');
const OUTPUT_RETINA = path.resolve(ROOT, 'src/img/icons@2x.png');
const OUTPUT_DARK_IMAGE = path.resolve(ROOT, 'src/img/icons-dark.png');
const OUTPUT_DARK_RETINA = path.resolve(ROOT, 'src/img/icons-dark@2x.png');
const OUTPUT_CSS = path.resolve(ROOT, 'src/css/icons.css');

function findPngs(dir, filter) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findPngs(fullPath, filter));
    } else if (entry.isFile() && entry.name.endsWith('.png') && filter(entry.name)) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function getSpriteName(filePath) {
  // Convert path like src/img/icons/tools/tool-pen.png -> icon-tool-pen
  const relative = path.relative(ICONS_DIR, filePath);
  const parsed = path.parse(relative);
  // spritesheet-templates adds 'icon-' prefix automatically
  return parsed.name.replace(/@2x$/, '');
}

function readPng(file) {
  const buffer = fs.readFileSync(file);
  // Some icons carry trailing bytes after the IEND chunk, which pngjs rejects.
  const iend = buffer.lastIndexOf('IEND');
  return PNG.sync.read(iend > 0 ? buffer.subarray(0, iend + 8) : buffer);
}

/**
 * Packs images into a sheet with a simple shelf algorithm (tallest first).
 * Returns { width, height, coordinates: { [file]: { x, y, width, height } } }.
 */
function packLayout(files) {
  const items = files.map(file => {
    const png = readPng(file);
    return { file, width: png.width, height: png.height };
  });
  const totalArea = items.reduce((sum, it) => sum + it.width * it.height, 0);
  const widest = Math.max(...items.map(it => it.width));
  const maxWidth = Math.max(widest, Math.ceil(Math.sqrt(totalArea) * 1.2));

  const sorted = [...items].sort((a, b) => b.height - a.height || b.width - a.width || a.file.localeCompare(b.file));
  const coordinates = {};
  let x = 0;
  let y = 0;
  let shelfHeight = 0;
  let width = 0;
  for (const it of sorted) {
    if (x + it.width > maxWidth) {
      x = 0;
      y += shelfHeight;
      shelfHeight = 0;
    }
    coordinates[it.file] = { x, y, width: it.width, height: it.height };
    x += it.width;
    shelfHeight = Math.max(shelfHeight, it.height);
    width = Math.max(width, x);
  }
  return { width, height: y + shelfHeight, coordinates };
}

/** Draws each file at its coordinates (multiplied by scale) and returns a PNG buffer. */
function renderSheet(layout, filesByKey, scale) {
  const sheet = new PNG({ width: layout.width * scale, height: layout.height * scale });
  sheet.data.fill(0);
  for (const [key, coords] of Object.entries(layout.coordinates)) {
    const file = filesByKey[key];
    if (!file) continue;
    const png = readPng(file);
    PNG.bitblt(png, sheet, 0, 0, png.width, png.height, coords.x * scale, coords.y * scale);
  }
  return PNG.sync.write(sheet);
}

/**
 * The same sheet for the light theme: light icons become dark, and colored
 * ones get darker. Icons that are already dark stay as they are.
 */
function darkenSheet(buffer) {
  const png = PNG.sync.read(buffer);
  const { data } = png;
  for (let i = 0; i < data.length; i += 4) {
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (max < 110) continue;
    const isGray = max - min < 40;
    for (let c = 0; c < 3; c++) {
      data[i + c] = isGray ? Math.round((255 - data[i + c]) * 0.6) + 34 : Math.round(data[i + c] * 0.6);
    }
  }
  return PNG.sync.write(png);
}

async function main() {
  console.log('Generating sprites...');

  // Find 1x icons (not @2x)
  const normalFiles = findPngs(ICONS_DIR, name => !name.includes('@2x'));
  // Find 2x retina icons
  const retinaFiles = findPngs(ICONS_DIR, name => name.includes('@2x'));

  if (normalFiles.length === 0) {
    console.warn('No icon files found in', ICONS_DIR);
    return;
  }

  // Generate 1x spritesheet
  const layout = packLayout(normalFiles);
  const normalByKey = Object.fromEntries(normalFiles.map(f => [f, f]));
  const sheet = renderSheet(layout, normalByKey, 1);
  fs.writeFileSync(OUTPUT_IMAGE, sheet);
  fs.writeFileSync(OUTPUT_DARK_IMAGE, darkenSheet(sheet));
  console.log(`  Created ${path.relative(ROOT, OUTPUT_IMAGE)} (${normalFiles.length} icons)`);

  // Generate 2x retina spritesheet with the same layout, doubled
  const hasRetina = retinaFiles.length > 0;
  if (hasRetina) {
    const retinaByKey = {};
    for (const file of retinaFiles) {
      const normal = file.replace(/@2x\.png$/, '.png');
      if (!layout.coordinates[normal]) {
        throw new Error(`Retina icon without 1x version: ${path.relative(ROOT, file)}`);
      }
      const png = readPng(file);
      const c = layout.coordinates[normal];
      if (png.width !== c.width * 2 || png.height !== c.height * 2) {
        throw new Error(`Retina icon is not exactly 2x: ${path.relative(ROOT, file)}`);
      }
      retinaByKey[normal] = file;
    }
    const retinaSheet = renderSheet(layout, retinaByKey, 2);
    fs.writeFileSync(OUTPUT_RETINA, retinaSheet);
    fs.writeFileSync(OUTPUT_DARK_RETINA, darkenSheet(retinaSheet));
    console.log(`  Created ${path.relative(ROOT, OUTPUT_RETINA)} (${retinaFiles.length} icons)`);
  }

  // Generate CSS using spritesheet-templates
  const sprites = Object.entries(layout.coordinates).map(([filePath, coords]) => ({
    name: getSpriteName(filePath),
    x: coords.x,
    y: coords.y,
    width: coords.width,
    height: coords.height,
  }));

  const normalCss = templater({
    sprites: sprites,
    spritesheet: {
      width: layout.width,
      height: layout.height,
      image: '../img/icons.png',
    },
  }, { format: 'css' });

  // Generate retina CSS media query
  let retinaCss = '';
  if (hasRetina) {
    const retinaEntries = sprites.map(sprite => {
      return `  .icon-${sprite.name} {\n    background-image: url(../img/icons@2x.png);\n    background-size: ${layout.width}px ${layout.height}px;\n  }`;
    });

    retinaCss = `\n@media (-webkit-min-device-pixel-ratio: 2),\n       (min-resolution: 192dpi) {\n${retinaEntries.join('\n')}\n}`;
  }

  // The light theme only changes the image. :root makes it win over the rules above.
  const themeRule = (indent, image) =>
    `${indent}:root.theme-light [class*='icon-']:not([class*='piskel-icon']) {\n${indent}  background-image: url(../img/${image});\n${indent}}\n`;
  const lightCss =
    '\n' +
    themeRule('', 'icons-dark.png') +
    `\n@media (-webkit-min-device-pixel-ratio: 2),\n       (min-resolution: 192dpi) {\n${themeRule('  ', 'icons-dark@2x.png')}}`;

  const fullCss = normalCss + retinaCss + lightCss + '\n';
  fs.writeFileSync(OUTPUT_CSS, fullCss);
  console.log(`  Created ${path.relative(ROOT, OUTPUT_CSS)}`);
  console.log('Sprites generated successfully.');
}

main().catch(err => {
  console.error('Sprite generation failed:', err);
  process.exit(1);
});
