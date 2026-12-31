# Layers

## Purpose

Stack independent drawings on top of each other. Every layer has the same
frames, so a layer can hold for example a character's outline and another
its colors, across the whole animation.

## Behavior

- `layers.at-least-one` A sprite always has at least one layer. A new
  sprite starts with one layer.
- `layers.list-order` The list shows the top layer first; drawing applies
  to the current (highlighted) layer.
- `layers.select` Clicking a layer makes it the current layer.
- `layers.add` The add button creates an empty layer above the current
  one, named "Layer N", and selects it.
- `layers.duplicate` `shift`+click on the add button duplicates the
  current layer instead, with all its frames. The copy is named
  "<name> (clone)", is inserted above the current layer, and is selected.
- `layers.rename` The edit button or double-click opens an inline input.
  `Enter` confirms. Confirming an empty name keeps the old one.
- `layers.rename-cancel` `Escape` or clicking elsewhere (blur) cancels the
  rename.
- `layers.move` Move up / down moves the current layer one step.
  `shift`+click moves it to the top / bottom.
- `layers.move-disabled` Move up is disabled for the top layer, move down
  for the bottom layer.
- `layers.merge-down` Merge down merges the current layer into the one
  below; the merged layer keeps the upper layer's name. Disabled for the
  bottom layer.
- `layers.delete` Delete removes the current layer and selects the one
  below.
- `layers.delete-disabled` Delete is disabled when there is only one
  layer.
- `layers.opacity` The layers panel has an **Opacity** slider from 0% to 100%
  for the selected layer. The α indicator reflects each layer's value. New
  layers have an opacity of 100%.
- `layers.opacity-indicator` The indicator's color shows whether the layer
  is opaque (gold), fully transparent (gray) or in between (white).
- `layers.opacity-rendering` Opacity applies consistently to the canvas,
  preview and exports, including for the current layer. Other layers shown by
  layer preview combine their own opacity with the "layer opacity" preference:
  a layer at 0.5 with a preference of 1 shows at 0.5.
- `layers.preview` Layer preview (`alt+L`, the toggle at the top of the list,
  or the **Show other layers** switch in preferences): when on, the layers
  above and below the current one are drawn on the canvas at the **Preview
  opacity** set in preferences, multiplied by their own opacity (see
  `layers.opacity-rendering`). When off, only the current layer is shown on
  the canvas. On by default.
- `layers.preview-saved` Whether layer preview is on is remembered
  across sessions.
- `layers.preview-opacity` Preview opacity does not change whether layer
  preview is enabled. A value of 0 hides other layers while preserving the
  switch state and the chosen value.
- `layers.long-names` Long layer names are truncated, with the full name
  in a tooltip. The list scrolls to keep the current layer visible.
- `layers.undo` Every operation above, except selection and layer preview,
  is one undo step.

## UI and shortcuts

Layers panel, from the layers button of the top bar.
Shortcut: `alt+L` toggles layer preview.
