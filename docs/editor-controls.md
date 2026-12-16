# Editor controls
- Ctrl/Cmd+Z, Y or Shift+Z: undo/redo; 32 snapshots, one per stroke or operation.
- B/E: pencil/eraser; [ and ]: previous/next visible glyph; Ctrl/Cmd+S: save JSON.
- Ctrl/Cmd+C/V: internal glyph clipboard (outside text inputs).
- Ctrl/Cmd-drag a mapped glyph onto another: copy pixels and metrics, mark draft. Undo restores destination.
- Shift-click a mapped glyph: toggle 50% reference; Escape clears it.
- Character sets are curated blocks, not all Unicode. Full supported set enables all listed blocks; custom imported characters outside these blocks stay visible.
- Grid resize anchors at top-left, pads with zeroes or clips; clipping ink requires confirmation. Baseline and cap row are measured from top. Undo restores prior grid and glyph data.
- Palette choices and custom colors persist locally. Preview polarity is independent of editor theme; typewriter reveals Unicode code points.
- UI currently uses monospace fallback; a bundled licensed pixel font is a follow-up.

- Right mouse button on the drawing grid temporarily erases; it does not change the selected tool. One right-drag is one undo operation. Context menu suppressed on the grid only.
- Toolbar icons retain accessible labels, hover tooltips and history counts. Motion respects reduced-motion preferences.
