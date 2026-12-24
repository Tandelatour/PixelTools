#!/usr/bin/env node

/**
 * Draws the maps of the decor library, one pixel per tile, from the game:
 *
 *   node scripts/game-maps.js [--game <cosyrpg folder>]
 *
 * - tutoriel.png: the tiles and places of Assets/Scenes/Tutoriel.unity;
 * - monde.png: the outline of the island (Tools/Carte/ile_contour.png), 512×512;
 * - zone.png: an empty zone.
 *
 * They go in misc/decors/cartes/. Run scripts/decor-library.js afterwards.
 */

const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "misc/decors/cartes");
const argIndex = process.argv.indexOf("--game");
const game =
  argIndex >= 0
    ? process.argv[argIndex + 1]
    : path.resolve(ROOT, "..", "cosyrpg");
const WORLD = 512;
const ZONE = 128;

/** The colors by name, read from the legend so that there is one list only. */
const legend = Object.fromEntries(
  [
    ...fs
      .readFileSync(
        path.join(ROOT, "src/js/model/library/MapLegend.ts"),
        "utf8"
      )
      .matchAll(/name: "([^"]+)", color: "(#\w{6})"/g)
  ].map((m) => [m[1], m[2]])
);

const canvas = (width, height, name) => {
  const png = new PNG({ width, height });
  png.data.fill(0);
  if (name) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        paint(png, x, y, name);
      }
    }
  }
  return png;
};

const paint = (png, x, y, name) => {
  if (!legend[name]) {
    throw new Error("Not in the legend: " + name);
  }
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) {
    return;
  }
  const value = parseInt(legend[name].slice(1), 16);
  png.data.set(
    [value >> 16, (value >> 8) & 255, value & 255, 255],
    (y * png.width + x) * 4
  );
};

const save = (png, name) => {
  fs.writeFileSync(path.join(OUT, name), PNG.sync.write(png));
  console.log(name + ": " + png.width + "×" + png.height);
};

/* ---------- The tutorial, from the Unity scene ---------- */

/** Names of the tile assets, by guid. */
const tileNames = (folder, names = {}) => {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      tileNames(file, names);
    } else if (entry.name.endsWith(".asset.meta")) {
      const guid = /guid: (\w+)/.exec(fs.readFileSync(file, "utf8"));
      names[guid[1]] = entry.name.replace(".asset.meta", "");
    }
  }
  return names;
};

const unquote = (text) =>
  text.startsWith('"') ? JSON.parse(text.replace(/\\x(..)/g, "\\u00$1")) : text;

const readScene = () => {
  const names = tileNames(path.join(game, "Assets/Tiles"));
  const text = fs
    .readFileSync(path.join(game, "Assets/Scenes/Tutoriel.unity"), "utf8")
    .replace(/\r/g, "");
  const objects = {};
  const transforms = {};
  const tilemaps = [];
  for (const doc of text.split(/^--- /m).slice(1)) {
    const id = /&(-?\d+)/.exec(doc)[1];
    const owner = /m_GameObject: \{fileID: (\d+)/.exec(doc);
    if (/^GameObject:/m.test(doc)) {
      objects[id] = unquote(/m_Name: (.*)$/m.exec(doc)?.[1] ?? "");
    } else if (/^Transform:/m.test(doc) && owner) {
      const at = /m_LocalPosition: \{x: ([-\d.e]+), y: ([-\d.e]+)/.exec(doc);
      transforms[id] = {
        owner: owner[1],
        father: /m_Father: \{fileID: (\d+)/.exec(doc)?.[1],
        x: Number(at[1]),
        y: Number(at[2])
      };
    } else if (/^Tilemap:/m.test(doc)) {
      tilemaps.push([owner[1], doc]);
    }
  }
  const layers = {};
  for (const [owner, doc] of tilemaps) {
    const assets = [
      ...doc
        .split("m_TileAssetArray:")[1]
        .split("m_TileSpriteArray")[0]
        .matchAll(/m_Data: \{fileID: -?\d+(?:, guid: (\w+))?/g)
    ].map((m) => names[m[1]] ?? "");
    layers[objects[owner]] = [
      ...doc.matchAll(
        /first: \{x: (-?\d+), y: (-?\d+), z: -?\d+\}\n\s+second:[\s\S]*?m_TileIndex: (\d+)/g
      )
    ].map((m) => ({ x: Number(m[1]), y: Number(m[2]), tile: assets[m[3]] }));
  }
  const root = Object.keys(transforms).find(
    (id) => objects[transforms[id].owner] === "Repères"
  );
  const places = Object.values(transforms)
    .filter((t) => t.father === root)
    .map((t) => ({ name: objects[t.owner], x: t.x, y: t.y }));
  return { layers, places };
};

/** Name of the place in the game, name in the legend. */
const PLACES = {
  "Départ (plage)": "Départ",
  "Camp du guide": "Camp du guide",
  "Place de l'établi": "Établi",
  "Ressources du départ": "Ressources",
  "Arbres et rochers (outils)": "Ressources",
  "Chien en colère": "Chien",
  "Petit monstre": "Petit monstre",
  "Coin secret (coffre)": "Coin secret",
  "Passage caché (rochers)": "Passage caché",
  "Pierre gravée (énigme)": "Pierre gravée",
  "Champ (agriculture)": "Champ",
  "Pont cassé": "Pont",
  "Vers le reste de l'île": "Sortie"
};

const drawTutorial = () => {
  const { layers, places } = readScene();
  const all = Object.values(layers).flat();
  const width = Math.max(...all.map((c) => c.x)) + 1;
  const height = Math.max(...all.map((c) => c.y)) + 1;
  const png = canvas(width, height, "Herbe");
  // The game counts rows from the bottom, images from the top.
  const put = (x, y, name) => paint(png, x, height - 1 - y, name);
  const layer = (name, nameOf) =>
    (layers[name] ?? []).forEach((c) => {
      const ground = nameOf(c);
      if (ground) {
        put(c.x, c.y, ground);
      }
    });
  layer("Herbe", (c) => (c.tile.startsWith("Beach") ? "Plage" : null));
  layer("Sable", (c) =>
    c.tile === "Chemin" ? "Chemin" : c.tile === "Sable" ? "Plage" : "Herbe"
  );
  layer("Eau", (c) => (c.y < 30 ? "Mer" : "Rivière, lac"));
  layer("Chemins", () => "Pavés");
  layer("Falaises (forme invisible)", () => "Falaise");
  // The bridge, between its two ends.
  const ends = (layers["Décor du sol"] ?? []).filter((c) =>
    c.tile.startsWith("Bridge")
  );
  const rows = ends.map((c) => c.y);
  for (const { x } of ends) {
    for (let y = Math.min(...rows); y <= Math.max(...rows); y++) {
      put(x, y, "Pont");
    }
  }
  for (const { name, x, y } of places) {
    if (PLACES[name]) {
      put(Math.floor(x), Math.floor(y), PLACES[name]);
    } else {
      console.warn("Place left out: " + name);
    }
  }
  save(png, "tutoriel.png");
};

/* ---------- The world, from the outline of the island ---------- */

const drawWorld = () => {
  const image = PNG.sync.read(
    fs.readFileSync(path.join(game, "Tools/Carte/ile_contour.png"))
  );
  const { width, height, data } = image;
  // The sea is what can be reached from the edge without crossing the line.
  const sea = new Uint8Array(width * height);
  const open = (i) => !sea[i] && data[i * 4] > 128;
  const todo = [];
  const visit = (x, y) => {
    const i = y * width + x;
    if (x >= 0 && y >= 0 && x < width && y < height && open(i)) {
      sea[i] = 1;
      todo.push(i);
    }
  };
  for (let x = 0; x < width; x++) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    visit(0, y);
    visit(width - 1, y);
  }
  while (todo.length) {
    const i = todo.pop();
    const x = i % width;
    const y = (i - x) / width;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  const png = canvas(WORLD, WORLD, "Mer");
  let land = 0;
  for (let y = 0; y < WORLD; y++) {
    for (let x = 0; x < WORLD; x++) {
      const sx = Math.floor(((x + 0.5) * width) / WORLD);
      const sy = Math.floor(((y + 0.5) * height) / WORLD);
      if (!sea[sy * width + sx]) {
        paint(png, x, y, "Herbe");
        land++;
      }
    }
  }
  console.log("land: " + land + " tiles");
  save(png, "monde.png");
};

fs.mkdirSync(OUT, { recursive: true });
drawTutorial();
drawWorld();
save(canvas(ZONE, ZONE), "zone.png");
