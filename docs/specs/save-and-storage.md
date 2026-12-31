# Save and storage

## Purpose

Keep work safe: save sprites to continue later, recover from crashes or
closed tabs, and never lose changes silently.

## Behavior

### Sprite name and description

- `save-and-storage.descriptor` The Save drawer has **title** and
  **description** fields. Edits apply to the sprite when it is saved, with
  any save button or `Enter` in the form; closing the drawer without
  saving discards them.
- `save-and-storage.header-name` The sprite title is shown in the top
  bar. A click on it renames the drawing in place.
- `save-and-storage.file-names` The sprite title names downloaded files:
  `.piskel` files are named `<title>-<date>-<time>.piskel`, and exports
  `<title>.<ext>`. The selected frame is `<title>-<n>.png`.

### Collection

- `save-and-storage.autosave` The sprite of the editor saves itself in the
  collection, on this device, one second after a change, and at once when
  the page is hidden or closed. A sprite that is still blank is not saved.
- `save-and-storage.autosave-status` Nothing shows while saving works. After a failed
  save the top bar says "Not saved", a message shows, and the save is tried
  again at the next change.
- `save-and-storage.new-keeps-old` Whatever opens another sprite (a preset,
  a file, a backup, a library piece) starts a new drawing: the one that was
  open stays in the collection, so there is no confirmation.
- `save-and-storage.library-link` A drawing opened from the character library
  or the decor library is saved there too, by itself, each time it changes. A
  button beside its name says so and opens the library. The drawing stays tied
  to the library when it is opened again from the gallery or on another
  device; a copy of it is not.
- `save-and-storage.library-problem` The library keeps its last version, and a
  message says why, when the drawing can't go there: more than 12 colors for
  a piece, an empty layer, its layer renamed or deleted, another size (except
  for a map).
- `save-and-storage.library-restore` "Version before" puts the library back as
  it was when the drawing was opened from it, and opens that version. The
  retouch stays in the gallery, no longer tied to the library.
- `save-and-storage.adoption` The first time, the sprites saved in the
  browser by older versions, and the last automatic backup, join the
  collection.
- `save-and-storage.full-backup` "Back up everything" makes one file with
  the drawings, the library pieces, the redrawn decors and the palettes.
  "Restore a backup" adds them on another device. Of two versions of a
  drawing the last changed stays, except for the drawing open in the
  editor: both are kept.
- `save-and-storage.share-sheet` On an iPad or iPhone, files go through the
  share sheet (Files, Photos, Procreate…) rather than a download.

### Older browser saves

- `save-and-storage.browser-save` `ctrl+S` saves the drawing in the
  collection at once, and says so.
- `save-and-storage.save-feedback` A save shows a confirmation message, or
  an error message if it fails. A successful save closes the drawer. After a
  failed one, the drawer stays open and the `*` stays. While a save runs, the
  save buttons are disabled.
- `save-and-storage.browse-local` **Saves of this browser** (Import sheet)
  lists the sprites saved by older versions with their date, newest first.
- `save-and-storage.browse-local-load` A listed sprite opens as a new
  drawing.
- `save-and-storage.browse-local-delete` A listed sprite can be deleted,
  after confirmation.

### Save as `.piskel` file

- `save-and-storage.piskel-file` **Save as .piskel** downloads the sprite
  as a `.piskel` file (JSON), which can be loaded back from the Import
  drawer or by drag and drop with identical content.

### What a save contains

- `save-and-storage.saved-content` A browser save, a `.piskel` file and a backup
  keep the whole sprite: its size, frames, hidden frames, FPS, title and
  description, its layers with their names and opacity, its frame
  durations, its tags and its guides.

### Unsaved changes

- `save-and-storage.dirty-indicator` A `*` follows the name in the title of the
  page while there are unsaved changes.
- `save-and-storage.dirty-undo` Undoing or redoing back to the saved state
  clears the `*`. Moving away from that state shows it again. A new sprite
  counts as saved.
- `save-and-storage.unload-confirm` Closing or reloading the page with
  unsaved changes asks for confirmation; without unsaved changes it
  doesn't.

### Backups

- `save-and-storage.backup` Every minute, if the sprite changed, a backup
  is saved in the browser. A new snapshot is kept
  every 5 minutes, otherwise the latest one is updated.
- `save-and-storage.backup-limits` Up to 12 snapshots are kept per session
  (one session = one page load), and up to 10 sessions.
- `save-and-storage.backup-on-close` A last backup is attempted when the
  page is closed, and whenever it is hidden, such as when switching to
  another app on a phone.
- `save-and-storage.browse-backups` **Automatic backups** (Import sheet)
  lists previous sessions (not the current one) and their snapshots, each
  with a preview, its date, frame count, size and FPS. Any snapshot can be
  restored, as a new drawing.
- `save-and-storage.backups-order` **Browse backups** lists sessions and their
  snapshots newest first.
- `save-and-storage.backups-delete` A whole session can be deleted from
  the list, after confirmation.
- `save-and-storage.backups-delete-cancel` Cancelling the confirmation keeps
  the session.

## UI and shortcuts

- Save drawer.
- Import drawer: browse local saves, browse backups.
- Top bar (sprite name, state of the save), gallery.
- Shortcuts: `ctrl+S`.
