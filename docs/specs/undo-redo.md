# Undo and redo

## Purpose

Let users experiment freely: any change to the sprite can be undone.

## Behavior

- `undo-redo.shortcuts` `ctrl+Z` undoes the last change, `ctrl+Y` or
  `ctrl+shift+Z` redoes it. Several changes can be undone in a row.
- `undo-redo.recorded` Every change to the document is recorded: pixels
  (drawing tools, selection actions, transformations, imports) and
  structure (frames, layers, opacity, frame visibility, resize), tags and
  guides.
- `undo-redo.durations` Undo and redo restore frame durations, tags and
  guides with the frames.
- `undo-redo.not-recorded` Selecting a frame, layer, tool or color, zoom
  and pan, preview settings and preferences are not recorded.
- `undo-redo.restore-position` Undo/redo also restores the frame and layer
  that were current when the change was made.
- `undo-redo.discard-redo` Making a new change after undoing discards the
  redo history.
- `undo-redo.throttle` Repeated key presses are throttled so the editor
  stays responsive when undo is held down.
- `undo-redo.memory-only` History is kept in memory only and starts fresh
  on each page load.
- `undo-redo.load-step` Resizing and importing into the sprite are recorded
  as a single step.
- `undo-redo.new-drawing` Opening another drawing starts a new history: undo
  never leads to another drawing, which is in the collection.
- `undo-redo.buttons` The undo and redo buttons are off when
  there is nothing to undo or redo.
- `undo-redo.cap` The number of recorded states is capped; the oldest
  states are dropped first.

## UI and shortcuts

Buttons in the bar at the left of the drawing (in the top bar on a phone), and shortcuts: `ctrl+Z`, `ctrl+Y`, `ctrl+shift+Z`. On
touch screens, a two-finger tap undoes and a three-finger tap redoes (see
`canvas.touch-tap-undo`).
