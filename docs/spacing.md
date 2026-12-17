# Font-wide spacing

Autofit measures the union of foreground and outline ink, shifts both masks left by the same amount, sets offsetX to zero and advance to ink width plus gap. No vertical movement or cropping. Ordinary and nonbreaking spaces use the selected space width; other mapped blank glyphs retain advance. Missing characters are not created.

Auto-monospace uses maximum ink width plus gap as the common advance for every mapped glyph, including spaces. Ink is normalized to the left edge of the bitmap; left/center/right alignment is represented in offsetX (center rounds down). It is intended for fixed-cell fonts, not combining-mark typography. Neither operation changes glyph status. Repeating the same operation is a no-op. Each changed batch is a single project history snapshot.

The advance guide is drawn in bitmap coordinates: the pen origin is at -offsetX, so its right edge is advance-offsetX.

Run spacing unit tests with Node 22.6+:
`node --experimental-strip-types --test tests/spacing.test.mjs`
