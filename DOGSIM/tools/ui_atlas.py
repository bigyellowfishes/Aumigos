"""Bakes Aumigos' Fredoka text into letter atlases for phones.

The Decentraland phone app does not load a scene's own font files, so on phones the UI draws its
text as images instead: every character is cut from one of these white atlases and tinted by the
UI (see src/text.tsx). Desktop uses the real fonts in assets/fonts. Each face is baked at a few
sizes so text is never shrunk more than about 2x (the UI has no mipmaps).

Faces: 'display' is Fredoka SemiBold (titles, buttons, names, numbers), 'body' is Fredoka Medium
(paragraphs). Both are static cuts of the variable Fredoka font (tools/fonts/Fredoka.ttf), made here
with fontTools. The variable font builds some letters from overlapping pieces (the stems of d and
k, the bar of t, x); the cuts merge those overlaps, or the game's text leaves thin seams where they
cross. (Needs pip install skia-pathops.)

The phone app does not tint a picture by its colour, so each atlas is baked once per text colour
the UI uses (INKS, the same as the kit in src/ui.tsx); the UI picks the nearest one. A phone only
loads the colours and sizes a screen actually shows.

Run from the project root:  python3 tools/ui_atlas.py
Writes assets/ui/glyphs/*.png and src/glyphs.ts.
"""
import json
import math
import os
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'ui', 'glyphs')
FONTS = {
    'display': ('assets/fonts/Fredoka-SemiBold.ttf', (32, 64, 96)),
    'body': ('assets/fonts/Fredoka-Medium.ttf', (32, 64)),
}
# printable ASCII, Portuguese letters (and the common accents of player names), and the bits of
# punctuation the game writes
CHARS = (
    ''.join(chr(c) for c in range(33, 127))
    + 'ÀÁÂÃÄÇÈÉÊËÍÏÑÓÔÕÖÚÜàáâãäçèéêëíïñóôõöúü'
    + '·×…–—‘’“”°−ºª'
)
ATLAS_W = 2048
# the text colours: plum ink, muted, deep pink, faint, white, red, green, and the tone inks
# (peach, sky, lilac), and the faded arrow
INKS = ['3A2B45', '5E4E6B', 'C93A64', 'A89AAE', 'FFFFFF', 'B23A4B', '2F8A66', '8A4E1C', '2C6E9E', '6A4FB3', 'D8CBBE']


WEIGHTS = {'assets/fonts/Fredoka-SemiBold.ttf': 600, 'assets/fonts/Fredoka-Medium.ttf': 500}


def cut_fonts():
    """The static weights the game loads on desktop, with overlapping pieces merged."""
    os.makedirs(os.path.join(ROOT, 'assets', 'fonts'), exist_ok=True)
    for path, w in WEIGHTS.items():
        f = TTFont(os.path.join(ROOT, 'tools', 'fonts', 'Fredoka.ttf'))
        inst = instancer.instantiateVariableFont(f, {'wght': w, 'wdth': 100}, overlap=instancer.OverlapMode.REMOVE)
        inst.save(os.path.join(ROOT, path))


def bake(name, path, size):
    f = ImageFont.truetype(os.path.join(ROOT, path), size, layout_engine=ImageFont.Layout.BASIC)
    asc, desc = f.getmetrics()
    pad = max(2, math.ceil(size * 0.06))
    cells = []
    for ch in CHARS:
        x0, _, x1, _ = f.getbbox(ch, anchor='la')
        adv = f.getlength(ch)
        left = min(0, x0) - pad
        right = max(adv, x1) + pad
        cells.append((ch, left, int(math.ceil(right - left)), adv))
    cell_h = asc + desc + 2 * pad
    # shelf-pack the cells into rows of the atlas
    x = y = 0
    spots = []
    for ch, left, w, adv in cells:
        if x + w > ATLAS_W:
            x = 0
            y += cell_h + 2
        spots.append((ch, left, w, adv, x, y))
        x += w + 2
    used_h = y + cell_h
    H = 1 << (used_h - 1).bit_length()
    W = ATLAS_W if y > 0 else 1 << (x - 1).bit_length()
    img = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    d = ImageDraw.Draw(img)
    glyphs = {}
    for ch, left, w, adv, gx, gy in spots:
        d.text((gx - left, gy + pad), ch, font=f, fill=(255, 255, 255, 255), anchor='la')
        # uvs run bottom-left, top-left, top-right, bottom-right with v measured up from the bottom
        u0, u1 = gx / W, (gx + w) / W
        v1, v0 = 1 - gy / H, 1 - (gy + cell_h) / H
        glyphs[ch] = [round(u0, 6), round(v0, 6), round(u1, 6), round(v1, 6), round(left / size, 4), round(w / size, 4), round(adv / size, 4)]
    base = f'{name}_{size}'
    alpha = img.getchannel('A')
    for ink in INKS:
        rgb = tuple(int(ink[i:i + 2], 16) for i in (0, 2, 4))
        col = Image.new('RGBA', img.size, rgb + (0,))
        col.putalpha(alpha)
        col.save(os.path.join(OUT, f'{base}_{ink}.png'))
    return {
        'px': size,
        'src': f'assets/ui/glyphs/{base}',
        'line': round((asc + desc) / size, 4),
        'top': round(-pad / size, 4),
        'cell': round(cell_h / size, 4),
        'space': round(f.getlength(' ') / size, 4),
        'g': glyphs,
    }, (W, H)


def main():
    os.makedirs(OUT, exist_ok=True)
    cut_fonts()
    data = {}
    for name, (path, sizes) in FONTS.items():
        data[name] = []
        for s in sizes:
            tier, dims = bake(name, path, s)
            data[name].append(tier)
            print(name, s, dims)
    ts = (
        '// Generated by tools/ui_atlas.py. Do not edit by hand.\n'
        '// Per face, per baked size: g[char] = [u0, v0, u1, v1, left, width, advance], all in em.\n'
        '// The atlas for a colour is src + "_" + one of GLYPH_INKS + ".png".\n'
        f'export const GLYPH_INKS = {json.dumps(INKS)}\n'
        'export type GlyphTier = { px: number; src: string; line: number; top: number; cell: number; space: number; g: Record<string, number[]> }\n'
        f'export const GLYPHS: Record<\'display\' | \'body\', GlyphTier[]> = {json.dumps(data, ensure_ascii=False, separators=(",", ":"))}\n'
    )
    with open(os.path.join(ROOT, 'src', 'glyphs.ts'), 'w') as fh:
        fh.write(ts)


if __name__ == '__main__':
    main()
