# Decor library

## Purpose

Keep every decor CosyRPG uses (water, grounds, cliffs, trees, plants,
rocks, the camp, the objects of the world) in one place, so each one can be
redrawn, found on every device and put back in the game on the game's new 32 px grid, over the image the game shows today.

## Behavior

### The decors

- `decor-library.defaults` The library holds the decors the game uses
  today, as the game draws them, sorted by category: water, grounds,
  cliffs, trees, plants, rocks, camp and objects of the world. A decor
  keeps all the images of its animation (the ripples of the water, the
  flames, the stages of a crop). Tiles that go together (the bridge, the
  fence) are one decor each. The things
  of the bag, the tools and weapons, the creatures and the interface
  images are there too.
- `decor-library.maps` The first category holds the maps: the world
  (512×512 tiles, the outline of the island), the tutorial as it is in the game
  and four empty zones of 128×128 tiles. A tile is several pixels, to leave room
  for details: 2 for the world, 16 for the tutorial, 8 for the zones. Each
  color is a kind of ground or a place.
- `decor-library.size` Each decor is redrawn at the same size in tiles, at
  32 px a tile: a 16 px image doubles, an image already in 32 px keeps its
  size.

- `decor-library.old` A decor the game no longer uses, or uses at another
  size, is listed only if it was redrawn, marked "(avant la 0.13)".

### Browsing

- `decor-library.open-dialog` The "World" link of the gallery opens the library window. It lists the
  decors by category, each with a thumbnail, its name, its size once
  redrawn and its status: to redraw or redrawn. A redrawn decor shows its
  drawing as thumbnail. A line counts the decors redrawn.

### Redrawing a decor

- `decor-library.open` Opening a decor starts a new drawing of the new
  size: a locked,
  faded "Modèle" layer showing the game image enlarged without smoothing,
  and a "Dessin" layer above it, selected, holding the drawing so far
  (empty the first time). The sprite has as many frames as the decor has
  images. The grid is turned on, at a tile for big decors and half a tile
  for small ones, and the CosyRPG V4 palette is selected.
- `decor-library.retouch` "Start from the image" opens a decor to redraw with
  the game image already in its "Dessin" layer, to retouch. It is off for a
  map, a redrawn decor and a decor whose size changes.
- `decor-library.open-map` A map opens at its own size, its drawing
  starting as a copy of the model, with the map palette selected and a grid
  line per tile (every 8 tiles on the world). While a map is picked, the window shows what each
  color means. A map can be resized: it is saved, listed and opened again
  at its new size, without the model, which no longer fits. Maps are left
  out of the Procreate pack.
- `decor-library.save` While a decor is open, all the frames of its "Dessin"
  layer save themselves as its drawing (`save-and-storage.library-link`); the
  decor is then redrawn. The window names the decor in the editor, and
  "Version before" brings it back (`save-and-storage.library-restore`).
  Opening a decor without drawing on it leaves it as it was.
- `decor-library.kept` Drawings are kept in the browser between sessions.
- `decor-library.reset` "Back to the model" forgets the drawing of a
  redrawn decor, after confirmation: it is to redraw again.
- `decor-library.download` "Download the PNG" downloads the drawing of a
  redrawn decor as one PNG, its images side by side, named after its
  category and name.

### The drive

- `decor-library.drive-login` "Connect to the drive" asks for the e-mail and
  password of the user's drive, and for the 6-digit code when the drive wants
  one. The password is never kept. "Log out" ends the connection; the
  drawings stay on the device and on the drive.
- `decor-library.drive-sync` Once connected, each redrawn decor is saved by
  itself in the drive folder `CosyRPG/Graphismes`, and the ones drawn on
  another device come in: at start, when the library opens, a few seconds
  after a save, when the network is back, and with "Update now".
- `decor-library.drive-files` A decor is one PNG, its images side by side,
  named after its category and name.
- `decor-library.drive-conflict` When a decor changed on both sides the
  newest drawing wins. The other one stays in the drive's file history.
- `decor-library.drive-reset` "Back to the model" also removes the file from
  the drive, which keeps it in its trash. A drawing that vanished without
  being asked comes back from the drive.
- `decor-library.drive-status` A line tells whether the drive is connected,
  saving, up to date or out of reach. Without the drive, all still works on
  the device and the drawings leave later.
- `decor-library.drive-size` A file whose size isn't the decor's is refused.
