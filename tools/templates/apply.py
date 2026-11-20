"""New document templates: default paragraph spacing of new Word documents (line 1.0, no space after a paragraph).

The Word template of every language (converter/empty/<lang>/new.docx) sets the paragraph default in word/styles.xml to
<w:spacing w:after="200" w:line="276" w:lineRule="auto"/>: line 276 = 1.15 lines, after 200 = 10 pt.
Here: line 240 (1.0 line) and after 0 (the "No Spacing" look of Word). Change LINE / AFTER below to taste (twips of a point:
20 = 1 pt, 80 = 4 pt, 160 = 8 pt, 200 = 10 pt; line 240 = single, 276 = 1.15, 360 = 1.5).
Documents that already exist keep their own spacing.

    python tools/templates/apply.py --app build/app.new
"""
import argparse
import glob
import os
import re
import sys
import zipfile

LINE = 240   # w:line, in 240ths of a line (240 = 1.0)
AFTER = 0    # w:after, in twentieths of a point (0 = none, 200 = 10 pt)

TEMPLATE = '<w:spacing w:after="%d" w:line="%d" w:lineRule="auto"/>'
NEW = TEMPLATE % (AFTER, LINE)
# what a template can look like before: the upstream one, and the earlier results of this script (older builds)
KNOWN_OLD = [TEMPLATE % (200, 276), TEMPLATE % (200, 240)]


def patch_docx(path):
    """Returns 'changed' or 'already'; raises SystemExit when the template looks different from what we expect."""
    zin = zipfile.ZipFile(path)
    items = [(i, zin.read(i.filename)) for i in zin.infolist()]
    zin.close()
    state = None
    out = []
    for info, data in items:
        if info.filename == 'word/styles.xml':
            s = data.decode('utf-8')
            m = re.search(r'<w:pPrDefault>.*?</w:pPrDefault>', s, re.S)
            if not m:
                raise SystemExit(f"{path}: no pPrDefault in styles.xml (upstream template changed?)")
            block = m.group(0)
            old = next((o for o in KNOWN_OLD if o in block), None)
            if old and NEW != old:
                s = s[:m.start()] + block.replace(old, NEW) + s[m.end():]
                state = 'changed'
            elif NEW in block:
                state = 'already'
            else:
                raise SystemExit(f"{path}: unexpected paragraph default {block[:200]!r} (upstream template changed?)")
            data = s.encode('utf-8')
        out.append((info, data))
    if state is None:
        raise SystemExit(f"{path}: word/styles.xml not found")
    if state == 'changed':
        with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zout:
            for info, data in out:
                zout.writestr(info, data)
    return state


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--app', required=True, help='the editor tree (build/app.new)')
    args = ap.parse_args()
    files = sorted(glob.glob(os.path.join(args.app, 'converter', 'empty', '*', 'new.docx')))
    if not files:
        raise SystemExit(f"no new.docx templates under {args.app}/converter/empty")
    n = 0
    for f in files:
        if patch_docx(f) == 'changed':
            n += 1
    print(f"new.docx templates: line spacing {LINE / 240:.2f}, space after {AFTER / 20:g} pt in {n} of {len(files)} languages")


if __name__ == '__main__':
    sys.exit(main())
