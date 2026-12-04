"""Document icons of the file types: one icon per extension the shell opens
  Windows: app/assets/filetypes/<ext>.ico     (Explorer; DefaultIcon of the ProgID Daylight2.<ext>, tools/installer/daylight2.iss)
  macOS:   assets/brand/filetypes/<ext>.icns  (Finder; CFBundleTypeIconFile of the document type, scripts/distro.js)

Why: Windows shows a file with the DefaultIcon of the ProgID its type is opened with. With one ProgID for every type, every document
looked the same (the app icon). The installer (tools/installer/daylight2.iss) now gives each extension its own ProgID and points its
DefaultIcon at the file made here, so the icon changes as soon as Daylight Office becomes the default program of that type.

Look: a white page with a folded corner, a symbol of the family in its colour (lines = text, grid = sheet, slide with a chart =
presentation, "PDF", "한"), and a band at the bottom with the extension. The family colours are the light title bar colours of
tools/theme/palette.json. 16/24/32 px get a simpler drawing (no label: unreadable there) rendered separately, not just scaled down.
Finder uses the .icns the same way: it shows it once Daylight Office is the default application of the type. The .icns go to
assets/brand (not app/, which is copied into the Windows package as well); Pillow writes them on any OS, no iconutil needed.
The output is committed (the build only copies it), so this runs only when the look changes. Needs Pillow.
Usage: python tools/gen-file-icons.py [--out app/assets/filetypes] [--mac-out assets/brand/filetypes] [--preview preview.png]
"""
import argparse
import io
import json
import os
import struct

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
pal = json.load(open(os.path.join(ROOT, 'tools', 'theme', 'palette.json'), encoding='utf-8'))['light']['header']
FONT = os.path.join(ROOT, 'assets', 'fonts', 'gowun-dodum', 'GowunDodum-Regular.ttf')  # in the repo (OFL), has Hangul

# extension -> family; keep in step with KINDS in app/main.js (tools/installer-check.js checks that every one has an icon)
FAMILY = {
    'docx': 'word', 'doc': 'word', 'odt': 'word', 'rtf': 'word',
    'xlsx': 'cell', 'xls': 'cell', 'ods': 'cell',
    'pptx': 'slide', 'ppt': 'slide', 'odp': 'slide',
    'pdf': 'pdf',
    'hwp': 'hwp', 'hwpx': 'hwp',
}
COLOR = {'word': pal['document'], 'cell': pal['spreadsheet'], 'slide': pal['presentation'], 'pdf': pal['pdf'], 'hwp': '#1C8FBF'}
SIZES = [16, 24, 32, 48, 64, 128, 256]
SMALL = 32  # this size and below: no label


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def tint(c, t):  # toward white
    return tuple(round(v + (255 - v) * t) for v in c)


def font(px):
    return ImageFont.truetype(FONT, px)


def center_text(d, box, text, px, fill, stroke):
    f = font(px)
    l, t, r, b = d.textbbox((0, 0), text, font=f, stroke_width=stroke)
    x = (box[0] + box[2]) / 2 - (l + r) / 2
    y = (box[1] + box[3]) / 2 - (t + b) / 2
    d.text((x, y), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=fill)


def draw(ext, small):
    """one icon on a 1024 canvas (drawn large, scaled down with LANCZOS for clean edges)"""
    S = 1024
    fam = FAMILY[ext]
    c = rgb(COLOR[fam])
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # page: a bit narrower than tall, like a sheet of paper; small sizes use more of the square
    x0, x1 = (150, 874) if small else (190, 834)
    y0, y1 = (40, 984) if small else (60, 964)
    fold = 220 if small else 200
    edge = (150, 150, 150, 255)
    lw = 40 if small else 22
    page = [(x0, y0), (x1 - fold, y0), (x1, y0 + fold), (x1, y1), (x0, y1)]
    d.polygon(page, fill=(255, 255, 255, 255))
    d.line(page + [page[0]], fill=edge, width=lw, joint='curve')
    d.polygon([(x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], fill=tint(c, 0.75) + (255,))
    d.line([(x1 - fold, y0), (x1 - fold, y0 + fold), (x1, y0 + fold)], fill=edge, width=lw, joint='curve')

    # coloured band at the bottom (the label goes in it on the larger sizes)
    band_h = 300 if small else 280
    by0 = y1 - band_h
    d.rectangle([x0 - 0, by0, x1, y1], fill=c + (255,))
    d.line([(x0, y1), (x1, y1)], fill=c + (255,), width=lw)
    if not small:
        center_text(d, (x0, by0, x1, y1), ext.upper(), 190 if len(ext) <= 3 else 160, (255, 255, 255, 255), 6)

    # family symbol in the space between the top of the page and the band
    gx0, gx1 = x0 + (90 if small else 90), x1 - (90 if small else 90)
    gy0, gy1 = y0 + (fold + 30 if small else fold + 20), by0 - (60 if small else 60)
    if small:
        gy0 = y0 + 120
    col = c + (255,)
    if fam == 'word' or (fam == 'pdf' and not small):  # large PDF: the band already says PDF, the page shows text
        n = 3 if small else 4
        th = 70 if small else 46
        step = (gy1 - gy0 - th) / (n - 1)
        for i in range(n):
            y = gy0 + i * step
            right = gx1 if i < n - 1 else gx0 + (gx1 - gx0) * 0.6
            if small and i == 0:
                right = gx1 - fold + 40  # stay clear of the fold
            d.rounded_rectangle([gx0, y, right, y + th], radius=th // 2, fill=col)
    elif fam == 'cell':
        w = 46 if small else 30
        d.rectangle([gx0, gy0, gx1, gy1], outline=col, width=w)
        hr = gy0 + (gy1 - gy0) / 3
        d.rectangle([gx0, gy0, gx1, hr], fill=col)
        d.line([(gx0, gy0 + 2 * (gy1 - gy0) / 3), (gx1, gy0 + 2 * (gy1 - gy0) / 3)], fill=col, width=w)
        d.line([((gx0 + gx1) / 2, gy0), ((gx0 + gx1) / 2, gy1)], fill=col, width=w)
    elif fam == 'slide':
        w = 46 if small else 30
        d.rounded_rectangle([gx0, gy0, gx1, gy1], radius=30, outline=col, width=w)
        # three bars of a chart
        ix0, ix1, iy1 = gx0 + 80, gx1 - 80, gy1 - 60
        bw = (ix1 - ix0) / 5
        for k, hfrac in enumerate((0.35, 0.65, 0.5)):
            bx = ix0 + bw * (2 * k)
            top = iy1 - (iy1 - gy0 - 70) * hfrac
            d.rectangle([bx, top, bx + bw, iy1], fill=col)
    elif fam == 'pdf':  # small sizes only (no label there)
        center_text(d, (gx0 - 40, gy0, gx1 + 40, gy1), 'PDF', 330 if small else 250, col, 14)
    elif fam == 'hwp':
        center_text(d, (gx0, gy0, gx1, gy1), '한', 420 if small else 330, col, 10)
    return im


# .icns slots: type -> pixel size. PNG data in every slot (macOS 10.7+); the same set iconutil writes. Pillow's own writer leaves out
# the 1x 16 and 32 px slots, so the file is written here.
ICNS_SLOTS = [('icp4', 16), ('icp5', 32), ('ic11', 32), ('ic12', 64), ('ic07', 128), ('ic13', 256), ('ic08', 256),
              ('ic14', 512), ('ic09', 512), ('ic10', 1024)]


def write_icns(path, big, small):
    body = b''
    for typ, px in ICNS_SLOTS:
        buf = io.BytesIO()
        (small if px <= SMALL else big).resize((px, px), Image.LANCZOS).save(buf, format='PNG', optimize=True)
        data = buf.getvalue()
        body += typ.encode('ascii') + struct.pack('>I', 8 + len(data)) + data
    with open(path, 'wb') as f:
        f.write(b'icns' + struct.pack('>I', 8 + len(body)) + body)


def build(ext):
    big = draw(ext, False)
    small = draw(ext, True)
    return [(small if s <= SMALL else big).resize((s, s), Image.LANCZOS) for s in SIZES]


ap = argparse.ArgumentParser()
ap.add_argument('--out', default=os.path.join(ROOT, 'app', 'assets', 'filetypes'))
ap.add_argument('--mac-out', default=os.path.join(ROOT, 'assets', 'brand', 'filetypes'))
ap.add_argument('--preview', default=None, help='also write one PNG with every icon at every size (for a look, not committed)')
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)
os.makedirs(args.mac_out, exist_ok=True)
rows = []
for ext in FAMILY:
    imgs = build(ext)
    out = os.path.join(args.out, ext + '.ico')
    # Pillow writes the given images as they are (sizes listed must match the frames appended)
    imgs[-1].save(out, format='ICO', sizes=[(s, s) for s in SIZES], append_images=imgs[:-1])
    rows.append(imgs)
    print('wrote', os.path.relpath(out, ROOT))
    # .icns: 16 .. 1024 px (Retina pairs); 16 and 32 px use the simple drawing like the .ico
    mac = os.path.join(args.mac_out, ext + '.icns')
    write_icns(mac, draw(ext, False), draw(ext, True))
    print('wrote', os.path.relpath(mac, ROOT))
if args.preview:
    pad = 12
    W = sum(SIZES) + pad * (len(SIZES) + 1)
    H = (256 + pad) * len(rows) + pad
    sheet = Image.new('RGBA', (W, H), (238, 238, 238, 255))
    for r, imgs in enumerate(rows):
        x = pad
        for im in imgs:
            sheet.alpha_composite(im, (x, pad + r * (256 + pad) + 256 - im.size[1]))
            x += im.size[0] + pad
    sheet.save(args.preview)
    print('preview', args.preview)
