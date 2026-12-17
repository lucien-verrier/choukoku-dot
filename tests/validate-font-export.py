"""Independent validation of synthetic TTF files; requires fonttools and Pillow.

CD_FONT_FIXTURES=/tmp/cd-fonts node --test tests/font-export.test.mjs
python tests/validate-font-export.py /tmp/cd-fonts
"""
from pathlib import Path
import sys
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1])
for mode in ("mono", "color"):
    path = root / f"{mode}.ttf"
    font = TTFont(path, checkChecksums=2)
    font.ensureDecompiled()
    cmap = font.getBestCmap()
    assert set(cmap) == {32, 65, 66, 0x301, 0x1F600}
    scale = font["head"].unitsPerEm // 5
    assert font["hhea"].ascent == 4 * scale
    assert font["hhea"].descent == -scale
    assert font["hhea"].lineGap == 2 * scale
    assert font["OS/2"].sCapHeight == 4 * scale
    assert font["hmtx"][cmap[65]] == (4 * scale, -scale)
    assert font["hmtx"][cmap[32]] == (3 * scale, 0)
    assert font["hmtx"][cmap[0x301]][0] == 0
    assert font["name"].getDebugName(1) == "Pixel Test"
    assert font["name"].getDebugName(9) == "Juu"
    assert font["OS/2"].getUnicodeRanges() == font["OS/2"].recalcUnicodeRanges(font)
    raster = ImageFont.truetype(str(path), 5)
    mask, offset = raster.getmask2("A", mode="L", anchor="ls")
    expected = {(x - 1, y - 4) for y, row in enumerate(["11100", "10100", "11100", "10100", "00000"])
                for x, pixel in enumerate(row) if pixel == "1"}
    actual = {(i % mask.size[0] + offset[0], i // mask.size[0] + offset[1])
              for i, value in enumerate(mask) if value == 255}
    assert actual == expected and all(value in (0, 255) for value in mask)
    assert raster.getlength("A") == 4
    if mode == "color":
        layers = font["COLR"].ColorLayers[cmap[66]]
        assert [layer.colorID for layer in layers] == [0, 1]
        assert all(font["hmtx"][layer.name][0] == 6 * scale for layer in layers)
        assert [(c.red, c.green, c.blue, c.alpha) for c in font["CPAL"].palettes[0]] == [
            (0, 0, 0, 255), (255, 255, 255, 255)]
        image = Image.new("RGBA", (20, 20))
        ImageDraw.Draw(image).text((5, 10), "B", font=raster, anchor="ls", embedded_color=True)
        fg = ["10000", "01000", "00100", "00010", "00001"]
        bg = ["01000", "10100", "01010", "00101", "00010"]
        expected = {(x + 5, y + 6): ((255, 255, 255, 255) if fg[y][x] == "1" else (0, 0, 0, 255))
                    for y in range(5) for x in range(5) if fg[y][x] == "1" or bg[y][x] == "1"}
        actual = {(x, y): image.getpixel((x, y)) for y in range(20) for x in range(20)
                  if image.getpixel((x, y))[3]}
        assert actual == expected
    else:
        assert "COLR" not in font and "CPAL" not in font
    print(f"{mode}: font tables, Unicode, metrics and native-size raster verified")
