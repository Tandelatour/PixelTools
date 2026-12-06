#!/usr/bin/env node

/**
 * Builds CosyRPG sprites that open directly in Piskel.
 *
 *   node scripts/cosy-sprite.js build <spec.json> [--out <dir>] [--preview <file.png>]
 *   node scripts/cosy-sprite.js import <file.png|file.piskel> [--out <spec.json>] [--preset <id>]
 *   node scripts/cosy-sprite.js palette
 *   node scripts/cosy-sprite.js gpl [--out <file.gpl>]
 *
 * build: checks a text spec (rows of characters, one legend of CosyRPG
 * colors) and writes <name>.piskel and <name>.png. Any error stops the build:
 * wrong size, unknown character, color outside the palette.
 * import: turns an existing PNG or .piskel into a spec to retouch, snapping
 * every pixel to the palette and to full opacity or full transparency.
 * palette: prints the 64 colors by ramp. gpl: writes them as a GIMP palette.
 *
 * The palette and the presets are read from the app sources, so they stay in
 * step with what Piskel shows.
 */

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.resolve(__dirname, "..");
const PALETTE_SOURCE = path.join(ROOT, "src/js/service/palette/CosyRpgPalette.ts");
const PRESETS_SOURCE = path.join(ROOT, "src/js/model/piskel/SpritePresets.ts");
const MODEL_VERSION = 2;
const DEFAULT_FPS = 12;
const TRANSPARENT_CHARS = [".", " "];

class SpecError extends Error {}

// ---------------------------------------------------------------- palette

function readPalette() {
  const source = fs.readFileSync(PALETTE_SOURCE, "utf8");
  const body = source.split("COSYRPG_COLORS")[1].split("];")[0];
  const ramps = [];
  let current = null;
  body.split("\n").forEach((line) => {
    const comment = line.match(/\/\/\s*(.+)/);
    if (comment) {
      current = { name: comment[1].trim(), colors: [] };
      ramps.push(current);
    }
    const color = line.match(/"(#[0-9A-Fa-f]{6})"/);
    if (color) {
      current.colors.push(color[1].toUpperCase());
    }
  });
  const colors = ramps.flatMap((ramp) => ramp.colors);
  if (colors.length !== 64) {
    throw new Error(`Expected 64 CosyRPG colors in ${PALETTE_SOURCE}, found ${colors.length}`);
  }
  return { ramps, colors };
}

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** "Redmean" distance: close to how the eye weighs the channels. */
function colorDistance(a, b) {
  const rMean = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db);
}

function nearestColor(rgb, colors) {
  let best = colors[0];
  let bestDistance = Infinity;
  colors.forEach((hex) => {
    const distance = colorDistance(rgb, hexToRgb(hex));
    if (distance < bestDistance) {
      best = hex;
      bestDistance = distance;
    }
  });
  return { hex: best, distance: bestDistance };
}

// ---------------------------------------------------------------- presets

/** Presets as SpritePresets.ts declares them, with their guides. */
function readPresets() {
  const source = fs.readFileSync(PRESETS_SOURCE, "utf8");
  const presets = {};
  const listBlock = (name) => {
    const match = source.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`));
    return match ? [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
  };
  const humanoidLayers = listBlock("HUMANOID_LAYERS");
  const animalLayers = listBlock("ANIMAL_LAYERS");

  const objectPattern = /\{\s*id:\s*"([^"]+)",\s*label:\s*"([^"]+)",\s*width:\s*(\d+),\s*height:\s*(\d+),\s*gridSpacing:\s*(\d+),\s*layers:\s*\[([^\]]*)\]/g;
  for (const m of source.matchAll(objectPattern)) {
    presets[m[1]] = {
      id: m[1],
      label: m[2],
      width: Number(m[3]),
      height: Number(m[4]),
      layers: [...m[6].matchAll(/"([^"]+)"/g)].map((l) => l[1])
    };
  }
  const creaturePattern = /creature\("([^"]+)",\s*"([^"]+)",\s*\[(\d+),\s*(\d+)\],\s*\[(\d+),\s*(\d+)\],\s*(true|false)\)/g;
  for (const m of source.matchAll(creaturePattern)) {
    presets[m[1]] = {
      id: m[1],
      label: m[2],
      width: Number(m[3]),
      height: Number(m[4]),
      visible: { width: Number(m[5]), height: Number(m[6]) },
      layers: m[7] === "true" ? humanoidLayers : animalLayers
    };
  }
  if (!presets.item || !presets.human) {
    throw new Error(`Could not read the presets from ${PRESETS_SOURCE}`);
  }
  return presets;
}

/** Same rule as SpritePresets.getGuides. */
function presetGuides(preset) {
  const visible = preset.visible;
  if (!visible) {
    return [];
  }
  const side = (preset.width - visible.width) / 2;
  const bottom = Math.min(side, preset.height - visible.height);
  const guides = [
    { orientation: "vertical", position: side },
    { orientation: "vertical", position: side + visible.width },
    { orientation: "horizontal", position: preset.height - bottom - visible.height },
    { orientation: "horizontal", position: preset.height - bottom }
  ];
  return guides.filter((guide) => {
    const max = guide.orientation === "vertical" ? preset.width : preset.height;
    return guide.position > 0 && guide.position < max;
  });
}

// ---------------------------------------------------------------- PNG

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    c = CRC_TABLE[(c ^ buffer[i]) & 255] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

/** image: { width, height, data: Uint8Array RGBA } */
function encodePng(image) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const stride = image.width * 4;
  const raw = Buffer.alloc((stride + 1) * image.height);
  for (let y = 0; y < image.height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(image.data.buffer, image.data.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** 8-bit PNGs of any color type, not interlaced. */
function decodePng(buffer) {
  let offset = 8;
  let width, height, bitDepth, colorType, interlace;
  let palette = null;
  let paletteAlpha = null;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === "PLTE") {
      palette = data;
    } else if (type === "tRNS") {
      paletteAlpha = data;
    } else if (type === "IDAT") {
      idat.push(data);
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8 || interlace !== 0) {
    throw new SpecError(`Unsupported PNG: bit depth ${bitDepth}, interlace ${interlace}. Re-export it as an 8-bit PNG.`);
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  const stride = width * channels;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      const predictor = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter];
      pixels[y * stride + x] = (value + predictor) & 255;
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = pixels.subarray(i * channels, i * channels + channels);
    let rgba;
    if (colorType === 0) rgba = [p[0], p[0], p[0], 255];
    else if (colorType === 2) rgba = [p[0], p[1], p[2], 255];
    else if (colorType === 3) rgba = [palette[p[0] * 3], palette[p[0] * 3 + 1], palette[p[0] * 3 + 2], paletteAlpha && p[0] < paletteAlpha.length ? paletteAlpha[p[0]] : 255];
    else if (colorType === 4) rgba = [p[0], p[0], p[0], p[1]];
    else rgba = [p[0], p[1], p[2], p[3]];
    data.set(rgba, i * 4);
  }
  return { width, height, data };
}

function createImage(width, height) {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

function cropImage(image, x0, y0, width, height) {
  const out = createImage(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((y0 + y) * image.width + x0 + x) * 4;
      out.data.set(image.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return out;
}

/** Frames side by side, as Piskel stores a layer. */
function stripImage(frames) {
  const { width, height } = frames[0];
  const out = createImage(width * frames.length, height);
  frames.forEach((frame, index) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const from = (y * width + x) * 4;
        out.data.set(frame.data.subarray(from, from + 4), (y * out.width + index * width + x) * 4);
      }
    }
  });
  return out;
}

// ---------------------------------------------------------------- build

function parseSpec(spec, palette, presets) {
  const errors = [];
  const warnings = [];
  const preset = spec.preset ? presets[spec.preset] : null;
  if (spec.preset && !preset) {
    throw new SpecError(`Unknown preset "${spec.preset}". Known: ${Object.keys(presets).join(", ")}`);
  }
  const width = spec.width || (preset && preset.width);
  const height = spec.height || (preset && preset.height);
  if (!width || !height) {
    throw new SpecError('Give "preset", or "width" and "height".');
  }
  if (preset && (width !== preset.width || height !== preset.height)) {
    warnings.push(`Canvas ${width}×${height} differs from preset ${preset.id} (${preset.width}×${preset.height}).`);
  }
  if (!spec.name) {
    throw new SpecError('Give the sprite a "name".');
  }

  const legend = {};
  Object.entries(spec.legend || {}).forEach(([char, value]) => {
    if ([...char].length !== 1) {
      errors.push(`Legend key "${char}" must be a single character.`);
      return;
    }
    if (TRANSPARENT_CHARS.includes(char)) {
      errors.push(`Legend key "${char}" is reserved for transparency.`);
      return;
    }
    const hex = String(value).toUpperCase();
    if (!palette.colors.includes(hex)) {
      const near = /^#[0-9A-F]{6}$/.test(hex) ? `, nearest is ${nearestColor(hexToRgb(hex), palette.colors).hex}` : "";
      errors.push(`Legend "${char}": ${value} is not a CosyRPG color${near}.`);
      return;
    }
    legend[char] = hexToRgb(hex);
  });

  if (!Array.isArray(spec.layers) || spec.layers.length === 0) {
    throw new SpecError('Give at least one layer in "layers".');
  }
  let frameCount = null;
  const layers = spec.layers.map((layer, layerIndex) => {
    const name = layer.name || `Layer ${layerIndex + 1}`;
    const framesRows = layer.frames || (layer.rows ? [layer.rows] : null);
    if (!framesRows) {
      errors.push(`Layer "${name}": give "rows" or "frames".`);
      return { name, frames: [] };
    }
    if (frameCount === null) {
      frameCount = framesRows.length;
    } else if (framesRows.length !== frameCount) {
      errors.push(`Layer "${name}" has ${framesRows.length} frames, the first layer has ${frameCount}.`);
    }
    if (preset && !preset.layers.includes(name)) {
      warnings.push(`Layer "${name}" is not one of the ${preset.id} preset layers (${preset.layers.join(", ")}).`);
    }
    const frames = framesRows.map((rows, frameIndex) => {
      const where = `Layer "${name}", frame ${frameIndex + 1}`;
      const image = createImage(width, height);
      if (!Array.isArray(rows) || rows.length !== height) {
        errors.push(`${where}: ${Array.isArray(rows) ? rows.length : 0} rows, expected ${height}.`);
        return image;
      }
      rows.forEach((row, y) => {
        const chars = [...row];
        if (chars.length !== width) {
          errors.push(`${where}, row ${y}: ${chars.length} characters, expected ${width}.`);
        }
        chars.slice(0, width).forEach((char, x) => {
          if (TRANSPARENT_CHARS.includes(char)) return;
          const rgb = legend[char];
          if (!rgb) {
            errors.push(`${where}, row ${y}, column ${x}: "${char}" is not in the legend.`);
            return;
          }
          image.data.set([...rgb, 255], (y * width + x) * 4);
        });
      });
      return image;
    });
    return { name, opacity: layer.opacity == null ? 1 : layer.opacity, frames };
  });

  const guides = Array.isArray(spec.guides) ? spec.guides : preset ? presetGuides(preset) : [];
  const anchor = spec.anchor || null;
  if (anchor && (anchor[0] < 0 || anchor[0] > width || anchor[1] < 0 || anchor[1] > height)) {
    errors.push(`Anchor ${anchor} is outside the ${width}×${height} canvas.`);
  }
  if (errors.length) {
    const error = new SpecError(`${errors.length} error(s):\n  - ${errors.slice(0, 40).join("\n  - ")}`);
    error.warnings = warnings;
    throw error;
  }
  return { name: spec.name, description: spec.description || "", fps: spec.fps || DEFAULT_FPS, width, height, preset, layers, guides, anchor, frameCount, warnings };
}

/** Upper layers cover lower ones: every pixel is fully opaque or empty. */
function flattenFrame(sprite, frameIndex) {
  const out = createImage(sprite.width, sprite.height);
  sprite.layers.forEach((layer) => {
    const frame = layer.frames[frameIndex];
    for (let i = 0; i < frame.data.length; i += 4) {
      if (frame.data[i + 3] === 255) {
        out.data.set(frame.data.subarray(i, i + 4), i);
      }
    }
  });
  return out;
}

function boundingBox(image) {
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (image.data[(y * image.width + x) * 4 + 3]) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function toPiskelJson(sprite) {
  const layers = sprite.layers.map((layer) =>
    JSON.stringify({
      name: layer.name,
      opacity: layer.opacity,
      frameCount: layer.frames.length,
      chunks: [
        {
          layout: layer.frames.map((_, index) => [index]),
          base64PNG: "data:image/png;base64," + encodePng(stripImage(layer.frames)).toString("base64")
        }
      ]
    })
  );
  return JSON.stringify({
    modelVersion: MODEL_VERSION,
    piskel: {
      name: sprite.name,
      description: sprite.description,
      fps: sprite.fps,
      height: sprite.height,
      width: sprite.width,
      layers,
      hiddenFrames: [],
      frameDurations: [],
      guides: sprite.guides,
      tags: []
    }
  });
}

/** Enlarged view for checking by eye: checkerboard, grid every 8 px, anchor in red. */
function previewImage(sprite, flatFrames, scale) {
  const gap = scale;
  const frameWidth = sprite.width * scale;
  const out = createImage(flatFrames.length * (frameWidth + gap) - gap, sprite.height * scale);
  flatFrames.forEach((frame, index) => {
    const left = index * (frameWidth + gap);
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < frameWidth; x++) {
        const px = Math.floor(x / scale);
        const py = Math.floor(y / scale);
        const i = (py * sprite.width + px) * 4;
        let rgba;
        if (frame.data[i + 3]) {
          rgba = frame.data.subarray(i, i + 4);
        } else {
          const light = (Math.floor(x / (scale / 2)) + Math.floor(y / (scale / 2))) % 2 === 0;
          rgba = light ? [235, 235, 235, 255] : [205, 205, 205, 255];
          if ((px % 8 === 0 && x % scale === 0) || (py % 8 === 0 && y % scale === 0)) {
            rgba = [170, 170, 190, 255];
          }
        }
        if (sprite.anchor && px === Math.min(sprite.anchor[0], sprite.width - 1) && py === Math.min(sprite.anchor[1], sprite.height - 1)) {
          const edge = x % scale === 0 || y % scale === 0 || x % scale === scale - 1 || y % scale === scale - 1;
          if (edge) rgba = [255, 0, 0, 255];
        }
        out.data.set(rgba, (y * out.width + left + x) * 4);
      }
    }
  });
  return out;
}

/** Reads the written files back and checks them pixel by pixel. */
function verifyOutputs(sprite, pngPath, piskelPath, palette) {
  const png = decodePng(fs.readFileSync(pngPath));
  const problems = [];
  if (png.width !== sprite.width * sprite.frameCount || png.height !== sprite.height) {
    problems.push(`PNG is ${png.width}×${png.height}`);
  }
  for (let i = 0; i < png.data.length; i += 4) {
    const alpha = png.data[i + 3];
    if (alpha !== 0 && alpha !== 255) {
      problems.push(`semi-transparent pixel at ${(i / 4) % png.width},${Math.floor(i / 4 / png.width)}`);
      break;
    }
    if (alpha === 255 && !palette.colors.includes(rgbToHex(png.data[i], png.data[i + 1], png.data[i + 2]))) {
      problems.push(`off-palette pixel at ${(i / 4) % png.width},${Math.floor(i / 4 / png.width)}`);
      break;
    }
  }
  const piskel = JSON.parse(fs.readFileSync(piskelPath, "utf8"));
  if (piskel.modelVersion !== MODEL_VERSION || piskel.piskel.layers.length !== sprite.layers.length) {
    problems.push(".piskel structure");
  }
  if (problems.length) {
    throw new Error(`Output check failed: ${problems.join("; ")}`);
  }
}

function build(specPath, options) {
  const palette = readPalette();
  const presets = readPresets();
  const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
  const sprite = parseSpec(spec, palette, presets);

  const outDir = options.out || path.dirname(specPath);
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.basename(specPath).replace(/\.json$/i, "");
  const piskelPath = path.join(outDir, `${base}.piskel`);
  const pngPath = path.join(outDir, `${base}.png`);

  const flatFrames = [];
  for (let f = 0; f < sprite.frameCount; f++) flatFrames.push(flattenFrame(sprite, f));
  fs.writeFileSync(piskelPath, toPiskelJson(sprite));
  fs.writeFileSync(pngPath, encodePng(stripImage(flatFrames)));
  verifyOutputs(sprite, pngPath, piskelPath, palette);
  if (options.preview) {
    fs.mkdirSync(path.dirname(path.resolve(options.preview)), { recursive: true });
    fs.writeFileSync(options.preview, encodePng(previewImage(sprite, flatFrames, 12)));
  }

  const used = new Set();
  flatFrames.forEach((frame) => {
    for (let i = 0; i < frame.data.length; i += 4) {
      if (frame.data[i + 3]) used.add(rgbToHex(frame.data[i], frame.data[i + 1], frame.data[i + 2]));
    }
  });
  console.log(`OK ${sprite.name}: canvas ${sprite.width}×${sprite.height}, ${sprite.frameCount} frame(s), layers ${sprite.layers.map((l) => l.name).join(" / ")}`);
  flatFrames.forEach((frame, index) => {
    const box = boundingBox(frame);
    console.log(box
      ? `  frame ${index + 1}: visible ${box.width}×${box.height} at x ${box.x}..${box.x + box.width - 1}, y ${box.y}..${box.y + box.height - 1} (lowest row ${box.y + box.height - 1})`
      : `  frame ${index + 1}: empty`);
  });
  if (sprite.anchor) console.log(`  anchor: ${sprite.anchor.join(", ")}`);
  if (sprite.guides.length) console.log(`  guides: ${sprite.guides.map((g) => `${g.orientation[0]}${g.position}`).join(" ")}`);
  console.log(`  ${used.size} palette colors used: ${[...used].join(" ")}`);
  sprite.warnings.forEach((w) => console.log(`  warning: ${w}`));
  console.log(`  wrote ${piskelPath}\n  wrote ${pngPath}${options.preview ? `\n  preview ${options.preview}` : ""}`);
}

// ---------------------------------------------------------------- import

const LEGEND_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@%&*+=?!$~^";

function snapLayer(frames, palette, stats) {
  return frames.map((frame) => {
    const out = createImage(frame.width, frame.height);
    for (let i = 0; i < frame.data.length; i += 4) {
      const alpha = frame.data[i + 3];
      if (alpha < 128) {
        if (alpha > 0) stats.alphaFixed++;
        continue;
      }
      if (alpha < 255) stats.alphaFixed++;
      const rgb = [frame.data[i], frame.data[i + 1], frame.data[i + 2]];
      const near = nearestColor(rgb, palette.colors);
      if (near.distance > 0) {
        stats.snapped++;
        stats.maxDistance = Math.max(stats.maxDistance, near.distance);
      }
      out.data.set([...hexToRgb(near.hex), 255], i);
    }
    return out;
  });
}

function importFile(inputPath, options) {
  const palette = readPalette();
  const presets = readPresets();
  const name = path.basename(inputPath).replace(/\.(png|piskel)$/i, "");
  let width, height, fps = DEFAULT_FPS, guides, layers;

  if (/\.piskel$/i.test(inputPath)) {
    const data = JSON.parse(fs.readFileSync(inputPath, "utf8"));
    if (data.modelVersion !== MODEL_VERSION) {
      throw new SpecError(`Only .piskel model version ${MODEL_VERSION} is supported. Open and save it in Piskel first.`);
    }
    ({ width, height } = data.piskel);
    fps = data.piskel.fps || DEFAULT_FPS;
    guides = data.piskel.guides;
    layers = data.piskel.layers.map((layerString) => {
      const layer = JSON.parse(layerString);
      const chunks = layer.chunks || [{ base64PNG: layer.base64PNG, layout: [...Array(layer.frameCount).keys()].map((i) => [i]) }];
      const frames = [];
      chunks.forEach((chunk) => {
        const image = decodePng(Buffer.from(chunk.base64PNG.split(",")[1], "base64"));
        const fw = image.width / chunk.layout.length;
        const fh = image.height / chunk.layout[0].length;
        chunk.layout.forEach((column, i) => column.forEach((frameIndex, j) => {
          frames[frameIndex] = cropImage(image, i * fw, j * fh, fw, fh);
        }));
      });
      return { name: layer.name, frames };
    });
  } else {
    const image = decodePng(fs.readFileSync(inputPath));
    ({ width, height } = image);
    const preset = options.preset ? presets[options.preset] : null;
    layers = [{ name: preset ? preset.layers[0] : "Layer 1", frames: [image] }];
  }

  const stats = { snapped: 0, alphaFixed: 0, maxDistance: 0 };
  layers.forEach((layer) => { layer.frames = snapLayer(layer.frames, palette, stats); });

  const legendByHex = {};
  const legend = {};
  const charFor = (hex) => {
    if (!legendByHex[hex]) {
      const char = LEGEND_CHARS[Object.keys(legendByHex).length];
      if (!char) throw new SpecError("Too many colors for one legend.");
      legendByHex[hex] = char;
      legend[char] = hex;
    }
    return legendByHex[hex];
  };
  const specLayers = layers.map((layer) => ({
    name: layer.name,
    frames: layer.frames.map((frame) => {
      const rows = [];
      for (let y = 0; y < height; y++) {
        let row = "";
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          row += frame.data[i + 3] ? charFor(rgbToHex(frame.data[i], frame.data[i + 1], frame.data[i + 2])) : ".";
        }
        rows.push(row);
      }
      return rows;
    })
  }));

  const spec = { name, width, height, fps, legend, layers: specLayers };
  if (options.preset) spec.preset = options.preset;
  if (Array.isArray(guides) && guides.length) spec.guides = guides;
  const outPath = options.out || path.join(path.dirname(inputPath), `${name}.json`);
  fs.writeFileSync(outPath, formatSpec(spec));
  console.log(`Imported ${inputPath} -> ${outPath}: ${width}×${height}, ${specLayers.length} layer(s), ${specLayers[0].frames.length} frame(s), ${Object.keys(legend).length} colors`);
  console.log(`  ${stats.snapped} pixel(s) snapped to the palette${stats.snapped ? ` (largest shift ${Math.round(stats.maxDistance)})` : ""}, ${stats.alphaFixed} pixel(s) made fully opaque or transparent`);
}

/** JSON with one row per line, so the drawing stays readable. */
function formatSpec(spec) {
  const json = JSON.stringify(spec, null, 2);
  return json.replace(/\[\n\s+("[^"\n]*",?\n\s+)*"[^"\n]*"\n\s+\]/g, (block) => {
    const indent = block.match(/\n(\s+)"/)[1];
    const rows = [...block.matchAll(/"[^"\n]*"/g)].map((m) => m[0]);
    return "[\n" + rows.map((r) => indent + r).join(",\n") + "\n" + indent.slice(2) + "]";
  }) + "\n";
}

// ---------------------------------------------------------------- CLI

function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      options[argv[i].slice(2)] = argv[i + 1];
      i++;
    } else {
      positional.push(argv[i]);
    }
  }
  return { positional, options };
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, options } = parseArgs(rest);
  try {
    if (command === "build" && positional[0]) {
      build(positional[0], options);
    } else if (command === "import" && positional[0]) {
      importFile(positional[0], options);
    } else if (command === "palette") {
      readPalette().ramps.forEach((ramp) => console.log(`${ramp.name.padEnd(22)} ${ramp.colors.join("  ")}`));
    } else if (command === "gpl") {
      // GIMP palette for the game and other tools, one ramp per row.
      const lines = ["GIMP Palette", "Name: CosyRPG", "Columns: 4", "#"];
      readPalette().ramps.forEach((ramp) => {
        ramp.colors.forEach((hex, index) => {
          const [r, g, b] = hexToRgb(hex);
          lines.push(`${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${ramp.name} ${index + 1}`);
        });
      });
      const text = lines.join("\n") + "\n";
      if (options.out) {
        fs.writeFileSync(options.out, text);
        console.log(`wrote ${options.out}`);
      } else {
        process.stdout.write(text);
      }
    } else {
      console.log("Usage:\n  node scripts/cosy-sprite.js build <spec.json> [--out <dir>] [--preview <file.png>]\n  node scripts/cosy-sprite.js import <file.png|file.piskel> [--out <spec.json>] [--preset <id>]\n  node scripts/cosy-sprite.js palette\n  node scripts/cosy-sprite.js gpl [--out <file.gpl>]");
      process.exitCode = command ? 1 : 0;
    }
  } catch (error) {
    if (error instanceof SpecError) {
      console.error(`ERROR ${error.message}`);
      (error.warnings || []).forEach((w) => console.error(`  warning: ${w}`));
      process.exitCode = 1;
    } else {
      throw error;
    }
  }
}

main();
