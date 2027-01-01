#!/usr/bin/env node

/** Puts the relay to the user's drive next to the built editor. */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
fs.copyFileSync(
  path.join(ROOT, "src/server/drive.php"),
  path.join(ROOT, "dest/prod/drive.php")
);
console.log("Drive relay: drive.php");
