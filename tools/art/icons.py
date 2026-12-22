#!/usr/bin/env python3
"""Makes the site icon and the link-share picture for Squareless Chess from two renders of the game's own puck.

  python tools/art/render/render.py --out /tmp/src icons/share icons/app-icon
  python tools/art/icons.py /tmp/src ChakraPetch-Bold.ttf      -> site/icons/{favicon-32,icon-180,icon-192,icon-512,share}.png

site/icons/favicon.svg and mark.svg (the logo in the top bar) are drawn by hand. The font is Chakra Petch (SIL OFL), the site's own.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
SRC, FONT = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'site', 'icons')

icon = Image.open(os.path.join(SRC, 'icons', 'app-icon.webp')).convert('RGB')
for n in (180, 192, 512): icon.resize((n, n), Image.LANCZOS).quantize(255, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(OUT, f'icon-{n}.png'), optimize=True)
c = icon.crop((66, 66, 446, 446)).resize((128, 128), Image.LANCZOS).convert('RGBA'); m = Image.new('L', (512, 512), 0); ImageDraw.Draw(m).ellipse((6, 6, 506, 506), fill=255)
c.putalpha(m.resize((128, 128), Image.LANCZOS)); c.resize((32, 32), Image.LANCZOS).save(os.path.join(OUT, 'favicon-32.png'), optimize=True)

W, H = 1200, 630
im = Image.open(os.path.join(SRC, 'icons', 'share.webp')).convert('RGB').resize((W, H), Image.LANCZOS)
def line(text, size, y, top, bottom, shade='#1b1408', depth=7):
    """One centred line with a soft shadow, a solid lower edge and a top-to-bottom colour."""
    f = ImageFont.truetype(FONT, size); x = (W - f.getlength(text)) / 2
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).text((x, y), text, font=f, fill=255); box = m.getbbox()
    im.paste('#020605', (0, 14), m.filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(255, int(v * 1.1))))
    for k in range(depth, 0, -1): im.paste(shade, (0, k), m)
    a, b = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in (top, bottom)]; g = Image.new('RGB', (1, H))
    for q in range(H): t = min(1, max(0, (q - box[1]) / (box[3] - box[1]))); g.putpixel((0, q), tuple(round(u + (v - u) * t) for u, v in zip(a, b)))
    im.paste(g.resize((W, H)), (0, 0), m)
line('SQUARELESS', 148, 88, '#fff0c4', '#dd9f38', '#5c410f'); line('CHESS', 148, 226, '#ffffff', '#d9d0b8', '#4a4436'); line('Every move is a throw.', 44, 398, '#8ff5da', '#5ee3c2', '#0b1f1a', 2)
im.save(os.path.join(OUT, 'share.png'), optimize=True)
print({f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
