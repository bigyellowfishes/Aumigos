"""Draws the little UI pictures for Aumigos' pastel HUD.

Writes into assets/ui:
  aumigos_wordmark.png  the "Au" bubble and "migos", as in the logo (top bar, phone pill)
  icon_music.png, icon_music_off.png  the music button
Needs Fredoka (variable) at tools/fonts/Fredoka.ttf, and pip install cairocffi.
Run from the project root:  python3 tools/ui_art.py
"""
import math
import os
import cairocffi as cairo
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'ui')
BOLD = '/tmp/Fredoka-Bold.ttf'


def bold_font():
    if not os.path.exists(BOLD):
        f = TTFont(os.path.join(ROOT, 'tools', 'fonts', 'Fredoka.ttf'))
        instancer.instantiateVariableFont(f, {'wght': 700, 'wdth': 100}).save(BOLD)
    return BOLD


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def wordmark(scale=4):
    """The logo's wordmark: a pink "Au" bubble, tipped back a little, then "migos" in plum."""
    s = scale
    f_au = ImageFont.truetype(bold_font(), 22 * s)
    f_mi = ImageFont.truetype(bold_font(), 26 * s)
    # the bubble on its own, then turned
    aw = f_au.getlength('Au')
    bw, bh = int(aw + 14 * s), int(28 * s)
    bub = Image.new('RGBA', (bw, bh), (0, 0, 0, 0))
    d = ImageDraw.Draw(bub)
    d.rounded_rectangle((0, 0, bw - 1, bh - 1), radius=10 * s, fill=hexc('#F0527F') + (255,))
    d.text((bw / 2, bh / 2 - 1 * s), 'Au', font=f_au, fill=(255, 255, 255, 255), anchor='mm')
    bub = bub.rotate(6, resample=Image.BICUBIC, expand=True)
    mw = f_mi.getlength('migos')
    W = int(bub.width + 2 * s + mw + 4 * s)
    H = int(max(bub.height, 34 * s) + 4 * s)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    img.alpha_composite(bub, (0, (H - bub.height) // 2))
    d = ImageDraw.Draw(img)
    # "migos" sits on the bubble's baseline
    d.text((bub.width - 3 * s, H / 2 + 13 * s), 'migos', font=f_mi, fill=hexc('#3A2B45') + (255,), anchor='ls')
    img = img.crop(img.getbbox())
    img.save(os.path.join(OUT, 'aumigos_wordmark.png'))
    print('wordmark', img.size)


def music(off):
    """A music note (two notes on a beam), plum; the off one has a line through it."""
    n = 128
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, n, n)
    c = cairo.Context(surf)
    c.scale(n / 24, n / 24)
    c.set_source_rgb(*[v / 255 for v in hexc('#3A2B45')])
    c.set_line_width(2.4)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(9, 18); c.line_to(9, 5); c.line_to(20, 3); c.line_to(20, 16); c.stroke()
    for cx, cy in ((6, 18), (17, 16)):
        c.arc(cx, cy, 3, 0, 2 * math.pi); c.fill()
    if off:
        c.set_source_rgb(*[v / 255 for v in hexc('#C93A64')])
        c.set_line_width(2.6)
        c.move_to(3, 3); c.line_to(21, 21); c.stroke()
    name = 'icon_music_off.png' if off else 'icon_music.png'
    surf.write_to_png(os.path.join(OUT, name))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    wordmark()
    music(False)
    music(True)
