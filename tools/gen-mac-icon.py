"""macOS app icon: the cat of app/assets/app.ico on a deep blue rounded square (Saturn palette) -> assets/brand/app-mac-1024.png

Why: the .ico has a transparent background. macOS 26 puts an icon that is not already a full square tile on its own gray plate (that is
the gray square in the Dock / dmg). A tile of our own, in the blue of the Saturn theme, replaces it. scripts/distro.js turns the PNG
into daylight.icns. Needs Pillow (npm run bootstrap installs it).
Usage: python3 tools/gen-mac-icon.py [--out assets/brand/app-mac-1024.png] [--top #RRGGBB] [--bottom #RRGGBB]
"""
import argparse
import json
import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
pal = json.load(open(os.path.join(ROOT, 'tools', 'theme', 'palette.json'), encoding='utf-8'))
# Saturn: the blue of the Word title bar (dark theme); the bottom of the tile is the same blue pulled toward the Saturn canvas colour
BLUE = pal['dark']['header']['document']
CANVAS = pal['dark']['canvas']

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=os.path.join(ROOT, 'assets', 'brand', 'app-mac-1024.png'))
ap.add_argument('--top', default=None)
ap.add_argument('--bottom', default=None)
args = ap.parse_args()


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))


top = rgb(args.top) if args.top else mix(rgb(BLUE), rgb(CANVAS), 0.25)
bottom = rgb(args.bottom) if args.bottom else mix(rgb(BLUE), rgb(CANVAS), 0.70)

S = 1024
TILE = 824            # Apple's icon grid: the tile is 824 px of the 1024 canvas, the rest is room for the shadow
OFF = (S - TILE) // 2
N = 5.0               # superellipse exponent: close to the macOS squircle

# squircle mask, 4x oversampled for a smooth edge
K = 4
big = TILE * K
mask = Image.new('L', (big, big), 0)
px = mask.load()
half = big / 2.0
for y in range(big):
    ny = abs((y + 0.5 - half) / half) ** N
    for x in range(big):
        if abs((x + 0.5 - half) / half) ** N + ny <= 1.0:
            px[x, y] = 255
mask = mask.resize((TILE, TILE), Image.LANCZOS)

# vertical gradient
grad = Image.new('RGB', (TILE, TILE))
d = ImageDraw.Draw(grad)
for y in range(TILE):
    d.line([(0, y), (TILE, y)], fill=mix(top, bottom, y / (TILE - 1)))
tile = grad.convert('RGBA')
tile.putalpha(mask)

# soft highlight along the top edge (keeps the tile from looking flat)
hl = Image.new('RGBA', (TILE, TILE), (255, 255, 255, 0))
hd = ImageDraw.Draw(hl)
for y in range(TILE // 3):
    hd.line([(0, y), (TILE, y)], fill=(255, 255, 255, int(26 * (1 - y / (TILE / 3)))))
hl.putalpha(ImageChops.multiply(hl.getchannel('A'), mask))
tile = Image.alpha_composite(tile, hl)

canvas = Image.new('RGBA', (S, S), (0, 0, 0, 0))
# drop shadow
sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
sh.paste((0, 0, 0, 90), (OFF, OFF + 12), mask)
sh = sh.filter(ImageFilter.GaussianBlur(14))
canvas = Image.alpha_composite(canvas, sh)
canvas.alpha_composite(tile, (OFF, OFF))

# the cat (largest image of the .ico, 256 px), scaled to about 76 % of the tile and centred
ico = Image.open(os.path.join(ROOT, 'app', 'assets', 'app.ico'))
ico.size = (256, 256)
cat = ico.convert('RGBA')
box = cat.getbbox()
cat = cat.crop(box)
target = int(TILE * 0.76)
scale = target / max(cat.size)
cat = cat.resize((round(cat.width * scale), round(cat.height * scale)), Image.LANCZOS)
canvas.alpha_composite(cat, ((S - cat.width) // 2, (S - cat.height) // 2 + 6))

os.makedirs(os.path.dirname(args.out), exist_ok=True)
canvas.save(args.out)
print('wrote', os.path.relpath(args.out, ROOT), 'top', '#%02X%02X%02X' % top, 'bottom', '#%02X%02X%02X' % bottom)
