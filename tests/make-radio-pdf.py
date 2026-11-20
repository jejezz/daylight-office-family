"""Hand-made PDF with two radio button groups (Size: S / M / L, Color: Red / Blue) and a text field, for testing the PDF editor."""
import sys

out = sys.argv[1]
objs = {}

def circle(on):
    # circle of radius 6 centred at (7,7); the "on" state adds a filled dot
    k = 0.5523 * 6
    c = ('0.15 0.15 0.15 RG 1 w ' + '1 1 1 rg '
         + '1 w 7 13 m ' + ' '.join('%.3f %.3f' % v for v in [(7 + k, 13), (13, 7 + k), (13, 7)]) + ' c '
         + ' '.join('%.3f %.3f' % v for v in [(13, 7 - k), (7 + k, 1), (7, 1)]) + ' c '
         + ' '.join('%.3f %.3f' % v for v in [(7 - k, 1), (1, 7 - k), (1, 7)]) + ' c '
         + ' '.join('%.3f %.3f' % v for v in [(1, 7 + k), (7 - k, 13), (7, 13)]) + ' c B ')
    if on:
        r = 3.2; k2 = 0.5523 * r
        c += ('0.1 0.1 0.1 rg 7 %.3f m ' % (7 + r) + ' '.join('%.3f %.3f' % v for v in [(7 + k2, 7 + r), (7 + r, 7 + k2), (7 + r, 7)]) + ' c '
              + ' '.join('%.3f %.3f' % v for v in [(7 + r, 7 - k2), (7 + k2, 7 - r), (7, 7 - r)]) + ' c '
              + ' '.join('%.3f %.3f' % v for v in [(7 - k2, 7 - r), (7 - r, 7 - k2), (7 - r, 7)]) + ' c '
              + ' '.join('%.3f %.3f' % v for v in [(7 - r, 7 + k2), (7 - k2, 7 + r), (7, 7 + r)]) + ' c f ')
    return c

def stream(d, body):
    b = body.encode('latin1')
    return ('<< %s /Length %d >>\nstream\n' % (d, len(b))).encode('latin1') + b + b'\nendstream'

OFF, ON = 30, 31
SZ = 18  # size of a radio button in points
objs[OFF] = stream('/Type /XObject /Subtype /Form /BBox [0 0 14 14] /Matrix [%.4f 0 0 %.4f 0 0]' % (SZ / 14.0, SZ / 14.0), circle(False))
objs[ON] = stream('/Type /XObject /Subtype /Form /BBox [0 0 14 14] /Matrix [%.4f 0 0 %.4f 0 0]' % (SZ / 14.0, SZ / 14.0), circle(True))

def group(num, name, states, y0):
    kids = []
    for i, st in enumerate(states):
        wid = num + 1 + i
        x = 150 + i * 100
        kids.append(wid)
        objs[wid] = ('<< /Type /Annot /Subtype /Widget /Parent %d 0 R /Rect [%d %d %d %d] /F 4 /AS /Off /MK << /CA (l) >> '
                     '/AP << /N << /Off %d 0 R /%s %d 0 R >> >> >>' % (num, x, y0, x + SZ, y0 + SZ, OFF, st, ON)).encode('latin1')
    objs[num] = ('<< /FT /Btn /Ff 49152 /T (%s) /V /Off /Kids [%s] >>' % (name, ' '.join('%d 0 R' % k for k in kids))).encode('latin1')
    return num, kids

g1, k1 = group(10, 'Size', ['S', 'M', 'L'], 700)
g2, k2 = group(20, 'Color', ['Red', 'Blue'], 650)
objs[40] = ('<< /FT /Tx /T (Name) /V (name) /Rect [150 600 330 620] /F 4 /Subtype /Widget /Type /Annot /DA (/Helv 11 Tf 0 g) /MK << /BC [0 0 0] >> >>').encode('latin1')
def labels(title, y, names):
    t = 'BT /F1 12 Tf 60 %d Td (%s) Tj ET ' % (y + 4, title)
    for i, n in enumerate(names):
        t += 'BT /F1 12 Tf 150 %d Td ET BT /F1 12 Tf 1 0 0 1 %d %d Tm (%s) Tj ET ' % (y, 150 + i * 100 + SZ + 6, y + 4, n)
    return t

text = (labels('Size:', 700, ['S', 'M', 'L']) + labels('Color:', 650, ['Red', 'Blue'])
        + 'BT /F1 12 Tf 60 603 Td (Name:) Tj ET BT /F1 16 Tf 60 780 Td (Radio button test form) Tj ET')
objs[4] = stream('', text)
objs[5] = b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
objs[3] = ('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /Helv 5 0 R >> >> /Annots [%s] >>'
           % ' '.join('%d 0 R' % n for n in k1 + k2 + [40])).encode('latin1')
objs[2] = b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>'
objs[6] = b'<< /Fields [10 0 R 20 0 R 40 0 R] /DR << /Font << /Helv 5 0 R >> >> /DA (/Helv 0 Tf 0 g) >>'
objs[1] = b'<< /Type /Catalog /Pages 2 0 R /AcroForm 6 0 R >>'

buf = bytearray(b'%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')
offs = {}
n = max(objs) + 1
for i in range(1, n):
    if i in objs:
        offs[i] = len(buf)
        buf += ('%d 0 obj\n' % i).encode() + objs[i] + b'\nendobj\n'
xref = len(buf)
buf += ('xref\n0 %d\n' % n).encode() + b'0000000000 65535 f \n'
for i in range(1, n):
    buf += (('%010d 00000 n \n' % offs[i]) if i in offs else '0000000000 65535 f \n').encode()
buf += ('trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (n, xref)).encode()
open(out, 'wb').write(bytes(buf))
print('wrote', out, len(buf), 'bytes')
