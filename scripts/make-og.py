"""Generate the social card and the site icons.

- public/og.png (1200x630), the Open Graph / Twitter card image: name, one-line summary and
  affiliation on the left; the observed 2020 land-use map of Bhopal (left panel of the report
  figure) on the right.
- public/favicon.svg, public/favicon.ico (16 + 32 px), public/apple-touch-icon.png (180x180):
  a Georgia Bold "N" in the accent red on white.

Run from the repo root:  python3 -I scripts/make-og.py  (og.png is saved with a 96-colour palette to keep it small)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src/assets/figures/bhopal-landuse.png"
OUT = ROOT / "public/og.png"

W, H = 1200, 630
WHITE = (255, 255, 255)
TEXT = (26, 26, 26)
MUTED = (85, 85, 85)
ACCENT = (168, 22, 26)  # #a8161a

FONT_DIR = Path("/System/Library/Fonts/Supplemental")
SERIF = FONT_DIR / "Georgia.ttf"
SERIF_ITALIC = FONT_DIR / "Georgia Italic.ttf"
SERIF_BOLD = FONT_DIR / "Georgia Bold.ttf"

# 2020 (observed) panel in the 1378x670 report figure (measured: non-white run).
PANEL_BOX = (29, 58, 566, 595)  # 537 x 537
SIDE = 524  # nearest-neighbour resize keeps the categorical class edges crisp

PAD = 64

# Legend colours sampled from the figure's own legend.
LEGEND = [
    ("Built-up", (215, 25, 28)),
    ("Cropland", (242, 209, 107)),
    ("Forest", (27, 120, 55)),
    ("Grassland", (166, 217, 106)),
    ("Water", (44, 123, 182)),
]


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if draw.textlength(trial, font=f) <= width:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    lines.append(cur)
    return lines


def make_og() -> None:
    img = Image.new("RGB", (W, H), WHITE)
    draw = ImageDraw.Draw(img)

    # Map on the right.
    src = Image.open(SRC).convert("RGB")
    panel = src.crop(PANEL_BOX)
    side = SIDE
    panel = panel.resize((side, side), Image.NEAREST)
    map_x = W - PAD + 12 - side
    map_y = (H - side) // 2 - 14
    img.paste(panel, (map_x, map_y))

    cap_font = font(SERIF_ITALIC, 20)
    caption = "Bhopal land use, 2020"
    cap_w = draw.textlength(caption, font=cap_font)
    draw.text((map_x + side - cap_w, map_y + side + 10), caption, font=cap_font, fill=MUTED)

    # Text column on the left.
    col_w = map_x - PAD - 56
    name = "Naren Karthik B M"
    size = 66
    while draw.textlength(name, font=font(SERIF, size)) > col_w:
        size -= 1
    name_font = font(SERIF, size)

    summary_font = font(SERIF, 34)
    summary = wrap(draw, "Climate data, land use and machine learning", summary_font, col_w)

    foot_font = font(SERIF, 22)
    foot = "IISER Bhopal · research.narenwebworks.in"

    y = 176
    draw.text((PAD, y), name, font=name_font, fill=TEXT, anchor="ls")
    y += 34
    draw.rectangle((PAD, y, PAD + 96, y + 3), fill=ACCENT)
    y += 30 + 34
    for line in summary:
        draw.text((PAD, y), line, font=summary_font, fill=TEXT, anchor="ls")
        y += 46

    # Compact legend, two rows, between the summary and the footer.
    leg_font = font(SERIF, 21)
    sw = 18
    rows = [LEGEND[:3], LEGEND[3:]]
    ly = y + 52
    for row in rows:
        lx = PAD
        for label, colour in row:
            draw.rectangle((lx, ly - sw + 3, lx + sw - 1, ly + 2), fill=colour)
            draw.text((lx + sw + 9, ly), label, font=leg_font, fill=MUTED, anchor="ls")
            lx += sw + 9 + draw.textlength(label, font=leg_font) + 26
        ly += 34

    draw.text((PAD, map_y + side + 10 + 20), foot, font=foot_font, fill=MUTED, anchor="ls")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img = img.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    img.save(OUT, "PNG", optimize=True)
    print(f"wrote {OUT} {img.size} {OUT.stat().st_size // 1024} KB, name {size}px")


def make_favicon_svg() -> None:
    """Outline the Georgia Bold "N" into an SVG path so the icon does not depend on installed fonts."""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    from fontTools.ttLib import TTFont

    tt = TTFont(str(SERIF_BOLD))
    glyphs = tt.getGlyphSet()
    gname = tt.getBestCmap()[ord("N")]
    bp = BoundsPen(glyphs)
    glyphs[gname].draw(bp)
    xmin, ymin, xmax, ymax = bp.bounds

    box, target_h = 64, 42
    k = target_h / (ymax - ymin)
    dx = (box - (xmax - xmin) * k) / 2 - xmin * k
    dy = (box + target_h) / 2 + ymin * k  # y flipped: font y-up -> SVG y-down
    sp = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    glyphs[gname].draw(TransformPen(sp, (k, 0, 0, -k, dx, dy)))
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="10" fill="#fff"/>'
        f'<path fill="#a8161a" d="{sp.getCommands()}"/></svg>\n'
    )
    (ROOT / "public/favicon.svg").write_text(svg)
    print(f"wrote public/favicon.svg {len(svg)} B")


def raster_icon(px: int, glyph_frac: float, radius_frac: float = 0.0) -> Image.Image:
    """Render the "N" monogram at 8x then downsample, for crisp small icons."""
    ss = px * 8
    img = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, ss - 1, ss - 1), radius=int(ss * radius_frac), fill=WHITE + (255,))
    size = int(ss * glyph_frac * 1.45)
    f = font(SERIF_BOLD, size)
    # Fit the glyph's ink box to glyph_frac of the icon height, then centre it.
    while True:
        l, t, r, b = d.textbbox((0, 0), "N", font=f, anchor="ls")
        if b - t <= ss * glyph_frac:
            break
        size -= 2
        f = font(SERIF_BOLD, size)
    x = (ss - (r - l)) / 2 - l
    y = (ss + (b - t)) / 2 - b
    d.text((x, y), "N", font=f, fill=ACCENT + (255,), anchor="ls")
    return img.resize((px, px), Image.LANCZOS)


def make_raster_icons() -> None:
    raster_icon(180, 0.58).convert("RGB").save(ROOT / "public/apple-touch-icon.png", optimize=True)
    ico32 = raster_icon(32, 0.74, 0.16)
    ico32.save(ROOT / "public/favicon.ico", sizes=[(16, 16), (32, 32)],
               append_images=[raster_icon(16, 0.78, 0.16)])
    print("wrote public/apple-touch-icon.png (180x180), public/favicon.ico (16, 32)")


if __name__ == "__main__":
    make_og()
    make_favicon_svg()
    make_raster_icons()
