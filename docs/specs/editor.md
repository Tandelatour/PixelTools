# Editor

## Purpose

What every session has in common, whatever the feature: how the editor
starts, and how it talks to the user through dialogs, notifications and
progress bars.

## Behavior

### Startup

- `editor.loading` A "Loading Piskel ..." screen is shown until the editor
  is ready.
- `editor.new-sprite` The editor starts on a new sprite named "New
  Piskel", at the default size (32×32 out of the box, see
  [settings.md](settings.md)), with one layer "Layer 1", one frame and 12
  FPS (or the maximum FPS preference, if lower). The pen tool is selected,
  and the colors are black and transparent.
- `editor.unsupported-browser` In browsers other than Chrome, Firefox and
  Edge, a dialog at startup warns that the browser is not supported and
  names it (Safari or Opera), or shows its full identity for any other
  browser. Browsers based on Chrome count as Chrome, except Opera.

### Sprite presets

Ready-made sizes for a game built on 32px tiles:

| Preset | Size | Grid spacing | Layers, bottom first |
|---|---|---|---|
| Small item | 16×16 | 8 | Item, Outline |
| Tile | 32×32 | 16 | Base, Details |
| UI icon | 32×32 | 8 | Icon, Outline |
| Character | 32×48 | 16 | Body, Clothes, Hair, Details, Outline |
| Tree / big prop | 64×96 | 32 | Shadow, Trunk, Foliage, Outline |
| Building | 96×96 | 32 | Walls, Roof, Details |

- `editor.preset-new` The **New…** menu of the header lists the presets
  with their size. Picking one asks for confirmation, then replaces the
  sprite with a new one named after the preset, at its size, with its
  layers and one empty frame. Cancelling keeps the current sprite. The menu
  goes back to "New…" afterwards.
- `editor.preset-grid` A sprite created or resized from a preset turns the
  grid on with the preset's spacing. If the grid color is still the
  transparent default, it becomes light gray; a color picked by the user is
  kept.
- `editor.preset-character` The Character preset also selects the
  "Personnage 2D" palette.

### Dialogs

- `editor.dialogs` Only one dialog is open at a time. A dialog closes with
  its close button, `Escape`, or a click outside it.

### Feedback

- `editor.notifications` Messages (save results, import errors, warnings)
  appear one at a time in a notification with a close button; all hide
  themselves after a few seconds.
- `editor.progress-bar` Long tasks, such as building a GIF or reading an
  image palette, show a progress bar with a percentage, only when they
  take more than 300 ms.

## UI and shortcuts

`Escape` closes the open dialog.
