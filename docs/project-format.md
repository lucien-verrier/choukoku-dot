# Project format v1

UTF-8 JSON. The project header contains version (1), name, designer, width and height (1–64 pixels), baseline and capHeight (row coordinates measured from top), and glyphs (object keyed by a single Unicode code point). Each glyph has bitmap (height binary strings of width pixels), advance (pixels), offsetX (signed pixels), and status (draft/reviewed/finished). Missing keys mean unmapped characters; a mapped blank glyph is valid, e.g. space. All glyphs share the grid. Baseline is the boundary between rows; font coordinates are y = baseline - row. No implicit rasterization or trimming. Preserve source files separately. Multi-layer glyphs and vertical offsets are deferred.

The demo is illustrative; no historical font artwork is included in this public repository.
