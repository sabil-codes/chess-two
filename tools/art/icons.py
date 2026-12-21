#!/usr/bin/env python3
"""Draws the site icon and the link-share picture for Squareless Chess, pixel by pixel (no reference images).

  python3 tools/art/icons.py [repo]   -> site/icons/{favicon-32.png,icon-180.png,icon-192.png,icon-512.png,favicon.svg,share.png}

The mark: a gold puck flying right along a cyan streak, on the dark felt colour. The words on the share picture use a
small hand-made 5x7 pixel alphabet, so no font is copied into the picture except DejaVu Sans for the tagline.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(REPO, 'site', 'icons')
BG, FELT, GOLD, GOLD_D, GOLD_L, CYAN, CYAN_D, WHITE = '#0b1210', '#14302a', '#f1c96a', '#a77a1c', '#fff2c4', '#5ef0c8', '#2a8f78', '#ffffff'

# 16x16 mark, worked out from a circle: f felt, g gold, d dark gold (lower right), l light gold (upper left),
# w the shine, c/k the cyan streak behind it
def _mark():
    g = [['f'] * 16 for _ in range(16)]
    for y in range(16): g[y][0] = g[y][15] = '.'
    g[0] = ['.'] * 16; g[15] = ['.'] * 16
    cx, cy, r = 9.5, 7.5, 3.9
    for y in range(16):
        for x in range(16):
            dx, dy = x + .5 - cx, y + .5 - cy
            dd = (dx * dx + dy * dy) ** .5
            if dd <= r:   # a crescent of shade on the lower right, a soft light patch upper left
                sh = ((dx + 1.3) ** 2 + (dy + 1.3) ** 2) ** .5 > r
                li = ((dx + 1.6) ** 2 + (dy + 1.6) ** 2) ** .5 < 1.5
                g[y][x] = 'd' if sh else 'l' if li else 'g'
            elif dd <= r + 1: g[y][x] = 'o'   # a dark outline makes a small pixel circle read as round
    g[5][7] = 'w'
    for y, x0, x1, ch in ((7, 1, 4, 'k'), (7, 4, 5, 'c'), (5, 2, 4, 'k'), (9, 2, 4, 'k'), (6, 4, 5, 'c'), (8, 4, 5, 'c')):
        for x in range(x0, x1): g[y][x] = ch
    return [''.join(row) for row in g]
MARK = _mark()
COL = {'o': '#3a2a08', '.': None, 'f': FELT, 'g': GOLD, 'd': GOLD_D, 'l': GOLD_L, 'c': CYAN, 'k': CYAN_D, 'w': WHITE}

def mark(size, round_bg=True):
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(MARK):
        for x, ch in enumerate(row):
            c = COL[ch] if ch != '.' else (BG if not round_bg else None)
            if c: im.putpixel((x, y), Image.new('RGB', (1, 1), c).getpixel((0, 0)) + (255,))
    return im.resize((size, size), Image.NEAREST)

def svg():
    rects = []
    for y, row in enumerate(MARK):
        for x, ch in enumerate(row):
            if COL[ch]: rects.append(f'<rect x="{x}" y="{y}" width="1" height="1" fill="{COL[ch]}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">{"".join(rects)}</svg>\n'

# a hand-made 5x7 pixel alphabet, only the letters the share picture needs
FONT = {
 'S': ["01111","10000","10000","01110","00001","00001","11110"],
 'Q': ["01110","10001","10001","10001","10101","10010","01101"],
 'U': ["10001","10001","10001","10001","10001","10001","01110"],
 'A': ["01110","10001","10001","11111","10001","10001","10001"],
 'R': ["11110","10001","10001","11110","10100","10010","10001"],
 'E': ["11111","10000","10000","11110","10000","10000","11111"],
 'L': ["10000","10000","10000","10000","10000","10000","11111"],
 'C': ["01111","10000","10000","10000","10000","10000","01111"],
 'H': ["10001","10001","10001","11111","10001","10001","10001"],
 ' ': ["00000"] * 7,
}

def pixel_text(d, x, y, text, px, fill, shadow=None):
    for ch in text:
        g = FONT[ch]
        for r, row in enumerate(g):
            for c, bit in enumerate(row):
                if bit == '1':
                    if shadow: d.rectangle([x + c * px, y + r * px + px // 2 + 2, x + (c + 1) * px - 1, y + (r + 1) * px - 1 + px // 2 + 2], fill=shadow)
                    d.rectangle([x + c * px, y + r * px, x + (c + 1) * px - 1, y + (r + 1) * px - 1], fill=fill)
        x += 6 * px
    return x

def share():
    W, H = 1200, 630
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
    for y in range(H):   # a soft felt glow, banded in steps so it reads as 8-bit
        t = round(min(1, max(0, 1 - abs(y - 360) / 330)) * 6) / 6
        c = tuple(int(a + (b - a) * t * .55) for a, b in zip((11, 18, 16), (20, 48, 42)))
        d.line([(0, y), (W, y)], fill=c)
    for x in range(0, W, 40): d.line([(x, 470), (x, H)], fill=(22, 40, 36))   # a faint floor grid
    for y in range(470, H, 40): d.line([(0, y), (W, y)], fill=(22, 40, 36))
    big = mark(320, round_bg=True); im.paste(big, (70, 150), big)
    x = pixel_text(d, 450, 205, 'SQUARELESS', 11, GOLD, shadow='#5a420e')
    pixel_text(d, 450, 305, 'CHESS', 11, '#e8f1ec', shadow='#2a3a35')
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 40)
    except OSError: f = ImageFont.load_default()
    d.text((452, 412), 'Every move is a throw.', font=f, fill=CYAN)
    return im

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    mark(32, False).save(os.path.join(OUT, 'favicon-32.png'))
    for s in (180, 192, 512): mark(s, False).save(os.path.join(OUT, f'icon-{s}.png'))
    open(os.path.join(OUT, 'favicon.svg'), 'w').write(svg())
    share().save(os.path.join(OUT, 'share.png'), optimize=True)
    print('wrote', sorted(os.listdir(OUT)))
