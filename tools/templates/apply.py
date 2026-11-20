"""New document templates: default line spacing 1.0 instead of 1.15.

The Word template of every language (converter/empty/<lang>/new.docx) sets the paragraph default in word/styles.xml to
<w:spacing w:after="200" w:line="276" w:lineRule="auto"/>: line 276 = 1.15 lines, after 200 = 10 pt. Only the line value is
changed (240 = 1.0 line); the space after a paragraph stays as it is. Documents that already exist keep their own spacing.

    python tools/templates/apply.py --app build/app.new
"""
import argparse
import glob
import os
import re
import sys
import zipfile

OLD = '<w:spacing w:after="200" w:line="276" w:lineRule="auto"/>'
NEW = '<w:spacing w:after="200" w:line="240" w:lineRule="auto"/>'


def patch_docx(path):
    """Returns 'changed', 'already' or raises SystemExit when the template looks different from what we expect."""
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
            if OLD in block:
                s = s[:m.start()] + block.replace(OLD, NEW) + s[m.end():]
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
    print(f"new.docx templates: line spacing 1.15 -> 1.0 in {n} of {len(files)} languages")


if __name__ == '__main__':
    sys.exit(main())
