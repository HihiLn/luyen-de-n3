"""Tách file script (text đã trích/OCR) thành {mondai-n: {script, a}}"""
import re, json, sys
Z2H = str.maketrans('０１２３４５６７８９：', '0123456789:')
def parse(txt):
    lines = [l.rstrip() for l in txt.split('\n')]
    lines = [l for l in lines if l.strip() and not l.startswith('=====PAGE') and not re.fullmatch(r'\s*\d+\s*', l)
             and not re.search(r'JLPT\s*・\s*N3|Script Nghe|☆\d+/\d+☆|★\d+/\d+', l)]
    res = {}; m = None; n = None; buf = []
    def flush():
        if m and n and buf:
            body = '\n'.join(buf)
            a = re.search(r'正解\s*[:：]?\s*([1-4１-４])', body)
            ans = int(a.group(1).translate(Z2H)) if a else None
            reds = [x[5:].strip() for x in buf if x.startswith('〔RED〕')]
            if ans is None:
                for r in reds:
                    d = re.match(r'^[(（]?\s*([1-4１-４])', r.translate(Z2H))
                    if d: ans = int(d.group(1)); break
            body = '\n'.join(x for x in buf if not x.startswith('〔RED〕') or '正解' in x).replace('〔RED〕','')
            body = re.sub(r'[（(]?\s*正解\s*[:：]?\s*[1-4１-４]\s*[)）]?', '', body)
            res[f'{m}-{n}'] = {'script': tidy(body), 'a': ans}
    for l in lines:
        s = l.strip().translate(Z2H)
        core = s.replace('〔RED〕','')
        mm = re.match(r'^(問題|間題|問是|問題\s)\s*([1-5])\s*$', core) or re.match(r'^(問題)\s*([1-5])\b(?!.*番)', core)
        if mm and len(core) < 8:
            flush(); buf = []; m = int(mm.group(2)); n = None; continue
        nm = re.match(r'^[.\s]*(\d)\s*番\s*[.:]?\s*(.*)$', core)
        if nm and m:
            flush(); buf = []; n = int(nm.group(1)); rest = nm.group(2).strip()
            if rest: buf.append(rest)
            continue
        if m and n: buf.append(s)
        elif s.startswith('〔RED〕') and m and not n: pass
    flush()
    return res
SPK = re.compile(r'^([^\s：:、。]{1,6})\s*[：:]\s*')
def tidy(body):
    out = []
    for l in body.split('\n'):
        l = l.strip()
        if not l: continue
        if re.match(r'^問い\s*', l): l = re.sub(r'^問い\s*', '【問い】', l)
        if out and not SPK.match(l) and not l.startswith('【問い】') and not out[-1].startswith('【問い】') and len(out)>0:
            out[-1] += l
        else:
            out.append(SPK.sub(lambda m: m.group(1) + '：', l))
    return '\n'.join(out)
if __name__ == '__main__':
    r = parse(open(sys.argv[1], encoding='utf-8').read())
    json.dump(r, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(sys.argv[2].split('/')[-1], dict(sorted(Counter(k.split('-')[0] for k in r).items())), 'noAns', [k for k,v in r.items() if not v['a']])
