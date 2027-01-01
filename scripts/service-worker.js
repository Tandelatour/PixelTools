#!/usr/bin/env node

/**
 * Writes dest/prod/sw.js, the service worker that makes the installed app work
 * offline. It caches every file the editor needs when it installs.
 *
 * The cache name is a hash of those files, so each build that changes them
 * gives a new service worker, which replaces the old cache.
 *
 * - Pages: network first, so an online user gets the latest build, with the
 *   cached page as the fallback offline or when the network is too slow.
 * - Everything else: cache first. The bundle names carry the build version.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'dest/prod');

// Not needed at run time: source maps, the unminified bundle, the partials
// for piskelapp.com, and the worker itself.
const EXCLUDED = [
  /\.map$/,
  /^js\/piskel-packaged-\d/,
  /^piskelapp-partials\//,
  /^sw\.js$/,
  /\.php$/
];

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function main() {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    console.error(`Error: ${ROOT}/index.html not found. Run the build first.`);
    process.exit(1);
  }

  const files = walk(ROOT)
    .map((file) => path.relative(ROOT, file).split(path.sep).join('/'))
    .filter((file) => !EXCLUDED.some((pattern) => pattern.test(file)))
    .sort();

  const hash = crypto.createHash('sha256');
  for (const file of files) {
    hash.update(file);
    hash.update(fs.readFileSync(path.join(ROOT, file)));
  }
  const cacheName = `piskel-${hash.digest('hex').slice(0, 12)}`;

  const template = fs.readFileSync(
    path.resolve(__dirname, '..', 'src/sw-template.js'),
    'utf-8'
  );
  const worker = template
    .replace('"@@cacheName"', JSON.stringify(cacheName))
    .replace('"@@files"', JSON.stringify(files, null, 2));
  fs.writeFileSync(path.join(ROOT, 'sw.js'), worker);

  console.log(`Service worker: ${files.length} files cached as ${cacheName}`);
}

main();
