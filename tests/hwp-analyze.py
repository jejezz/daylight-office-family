# Analyze build/hwp-test: per-sample DOCX content counts vs source (HWPX source XML counted for reference).
# Usage: python -I tests/hwp-analyze.py [samples_dir] [out_dir]   (writes <out>/analysis.json, prints a summary)
import json, os, re, sys, zipfile, collections
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
samples = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'external', 'hwp-samples')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'build', 'hwp-test')
res = json.load(open(os.path.join(out, 'results.json'), encoding='utf-8'))
def cnt(x, pat): return len(re.findall(pat, x))
rows = []
for r in res:
    d = dict(r)
    docx = os.path.join(out, 'docx', r['repo'] + '__' + r['file'] + '.docx')
    if r['docxBytes'] and os.path.exists(docx):
        try:
            z = zipfile.ZipFile(docx); names = z.namelist()
            doc = z.read('word/document.xml').decode('utf8', 'replace')
            d['d'] = dict(chars=len(re.sub(r'<[^>]+>', '', doc)), tbl=cnt(doc, '<w:tbl>'), draw=cnt(doc, '<w:drawing>') + cnt(doc, '<w:pict>'),
                          media=sum(n.startswith('word/media/') for n in names), math=cnt(doc, '<m:oMath>'), fn=cnt(doc, '<w:footnoteReference'),
                          hdr=sum(n.startswith('word/header') for n in names), cols=cnt(doc, '<w:cols w:num="[2-9]'), txbx=cnt(doc, '<w:txbxContent'))
        except Exception as e: d['bad'] = str(e)
    p = os.path.join(samples, r['repo'], r['file'])
    if r['ext'] == 'hwpx' and open(p, 'rb').read(2) == b'PK':
        try:
            z = zipfile.ZipFile(p); s = ''.join(z.read(n).decode('utf8', 'replace') for n in z.namelist() if re.match(r'Contents/section\d+\.xml', n))
            d['s'] = dict(chars=len(re.sub(r'<[^>]+>', '', s)), tbl=cnt(s, '<hp:tbl[ >]'), draw=cnt(s, '<hp:pic[ >]'), math=cnt(s, '<hp:equation[ >]'), fn=cnt(s, '<hp:footNote[ >]') + cnt(s, '<hp:endNote[ >]'))
        except Exception as e: d['srcbad'] = str(e)
    with open(p, 'rb') as f: m = f.read(8)
    d['magic'] = 'zip' if m[:2] == b'PK' else 'cfb' if m[:4] == b'\xd0\xcf\x11\xe0' else m[:8].hex()
    rows.append(d)
json.dump(rows, open(os.path.join(out, 'analysis.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
by = collections.defaultdict(collections.Counter)
for d in rows:
    k = d['repo'] + '/' + d['ext']; ok = d['code'] == 0 and d['docxBytes'] > 0
    by[k]['n'] += 1; by[k]['ok' if ok else 'fail:' + str(d['code'])] += 1
    if ok and d.get('d', {}).get('chars', 0) < 5: by[k]['empty'] += 1
for k, c in sorted(by.items()): print(k, dict(c))
ms = sorted(d['ms'] for d in rows if d['code'] == 0); print('median ms', ms[len(ms)//2], 'max ok', ms[-1])
