# Frames

## Purpose

Manage the frames of the animation: the timeline under the drawing (in a drawer on
a phone).

## Behavior

- `frames.at-least-one` A sprite always has at least one frame. A new
  sprite starts with one frame.
- `frames.all-layers` Frame *i* exists in every layer; adding or removing
  a frame affects all layers.
- `frames.tiles` Each frame is shown as a tile with a thumbnail of that
  frame on the current layer, and its number.
- `frames.select` Clicking a tile makes it the current frame.
- `frames.navigate` `up` / `down` select the previous / next frame.
  Nothing happens on the first / last frame (no wrap).
- `frames.add` The "+" button beside the frames (the tile at the end of
  the list on a phone) appends an empty frame at the end of the animation and
  selects it.
- `frames.add-shortcut` `N` inserts an empty frame after the current one
  and selects it.
- `frames.duplicate` The duplicate button beside the frames, the
  tile's one on a phone, or `shift+N`, inserts a copy
  of the frame after it and selects it.
- `frames.delete` The delete button, placed likewise, removes the frame. It
  is off when there is only one frame.
- `frames.delete-selection` Deleting the current frame selects the
  previous one (or the new first frame).
- `frames.reorder` Dragging a tile by its handle moves the frame. The
  handle is hidden when there is only one frame.
- `frames.reorder-touch` With a mouse, a tile can be dragged from
  anywhere on it; with a finger, only from its handle, so the list still
  scrolls.
- `frames.visibility` Clicking the frame number toggles whether the frame
  is played in the animated preview. All frames are visible by default.
  Hidden frames are still edited, saved and exported; they are only
  skipped by the preview.
- `frames.visibility-sync` Hidden frame indexes are kept in sync when
  frames are added.
- `frames.visibility-saved` Hidden frames are saved in `.piskel` files.
- `frames.duration` Each frame has a duration in milliseconds. New frames
  default to the current FPS interval; the animated preview and GIF export
  use the individual duration.
- `frames.duplicate-duration` A duplicated frame keeps the duration of
  the frame it copies.
- `frames.overflow` With many frames, the list scrolls. The current frame is
  kept in view.
- `frames.undo` Every operation above, except selection, is one undo step.

### Frame ranges

- `frames.range-select` `shift`+click on a tile selects the frames from
  the current one to it, and makes it current. Further `shift`+clicks keep
  the same start. The selected tiles are highlighted and a range bar shows
  the selected frames. A plain click or the bar's clear button clears the
  range.
- `frames.range-duplicate` The range bar's duplicate button inserts a copy
  of the selected frames right after them, in the same order, as one undo
  step.
- `frames.range-delete` The range bar's delete button removes the
  selected frames as one undo step. It does nothing when every frame is
  selected.
- `frames.range-tag` The range bar's tag button adds a tag on the
  selected frames (see [tags.md](tags.md)).

## UI and shortcuts

Frames list under the drawing. Each frame tile exposes its duration.
Shortcuts: `up`, `down`, `N`, `shift+N`. `shift`+click selects a range.
