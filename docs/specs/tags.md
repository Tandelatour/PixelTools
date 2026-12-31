# Tags

## Purpose

Name ranges of frames, such as "walk", "idle" or "jump", so that one
sprite holds several animations: the preview plays one at a time, and the
exports tell game engines where each one is.

## Behavior

### Creating and editing

- `tags.create-range` **+ Tag** in the tags panel, or the tag button of
  the frame range bar, adds a tag on the frames selected with
  `shift`+click (see `frames.range-select`).
- `tags.create-current` Without a selected range, **+ Tag** adds a tag on
  the current frame.
- `tags.defaults` A new tag is named "Tag *n*" with an unused number,
  plays forward, and gets a color no other tag uses while there are free
  colors. After **+ Tag**, its name is selected for typing.
- `tags.edit` In the tags panel each tag can be renamed and given another
  first frame, last frame (1-based, clamped to the frames) and direction:
  forward, reverse or ping-pong. An empty name is refused.
- `tags.delete` The × button deletes a tag. Its frames stay.
- `tags.goto` Clicking the color of a tag selects its first frame.
- `tags.overlap` Tags can overlap and cover the same frames.
- `tags.undo` Every change to the tags is an undo step.

### Frames list

- `tags.strips` Each frame tile shows a strip in the color of every tag it
  belongs to, and the name of the tags that start on it.
- `tags.follow-frames` Tags follow their frames: adding, duplicating,
  moving and deleting frames keep each tag on the same frames. A frame
  inserted or duplicated inside a tag joins it, a frame moved out of a tag
  leaves it, and a tag whose frames are all deleted goes away.

### Playback and export

- `tags.preview` The play button of a tag, or the **Preview** select of
  the tags panel, makes the animated preview play only that tag, in its
  direction; playing it again or picking **All frames** plays every frame.
  Hidden frames are still skipped. Ping-pong doesn't repeat the first and
  last frames.
- `tags.saved` Tags are saved in `.piskel` files and in browser saves and
  backups. Tags of a loaded file are clamped to its frames.

See also `export.json-tags` and `export.gif-tag`.

## UI and shortcuts

Tags panel, under the transformations (wand button of the top bar). No shortcuts.
