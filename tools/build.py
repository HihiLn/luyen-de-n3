#!/usr/bin/env python3
"""Build: src/<id>.json (+ src/<id>.scripts.json) -> data/<id>.js (thêm furigana <ruby>) + data/index.js
Cần: pip install fugashi unidic-lite
"""
import json, re, os, sys, glob
import fugashi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tagger = fugashi.Tagger()
KANJI = re.compile(r'[一-鿿々〆ヶ]')
ORDER = ['yosou-1','yosou-2','kanji-215','vocab-240','dongnghia','cachdung','nguphap','haisao','2026-07','2025-12','2025-07','2024-12','2024-07','2023-12','2023-07','2022-12','2022-07','2021-12','2021-07','2020-12']

def kata2hira(s):
    return ''.join(chr(ord(c)-0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)

# sửa cách đọc hay sai của từ điển
FIX = {'今日':'きょう','明日':'あした','昨日':'きのう','一人':'ひとり','二人':'ふたり','大人':'おとな','今年':'ことし','上手':'じょうず','下手':'へた','一日':'いちにち'}

def ruby_word(surf, read):
    if not KANJI.search(surf) or not read: return surf
    read = kata2hira(read)
    if surf in FIX: read = FIX[surf]
    # tách okurigana đầu/cuối
    pre = ''
    while surf and read and not KANJI.match(surf[0]) and surf[0] == read[0]:
        pre += surf[0]; surf = surf[1:]; read = read[1:]
    post = ''
    while surf and read and not KANJI.match(surf[-1]) and surf[-1] == read[-1]:
        post = surf[-1] + post; surf = surf[:-1]; read = read[:-1]
    if not surf or not read: return pre + surf + post
    # kana xen giữa (vd 申し込み) -> tách theo kana
    parts = re.split(r'([^一-鿿々〆ヶ]+)', surf)
    if len(parts) > 1:
        pat = ''.join('(.+?)' if KANJI.match(p[0]) else re.escape(kata2hira(p)) for p in parts if p)
        m = re.fullmatch(pat, read)
        if m:
            out=''; gi=1
            for p in parts:
                if not p: continue
                if KANJI.match(p[0]): out += f'<ruby>{p}<rt>{m.group(gi)}</rt></ruby>'; gi+=1
                else: out += p
            return pre + out + post
    return f'{pre}<ruby>{surf}<rt>{read}</rt></ruby>{post}'

def ruby(text):
    if not text or not KANJI.search(text): return text
    out = []
    # giữ nguyên thẻ HTML nếu có
    for chunk in re.split(r'(<[^>]+>)', text):
        if chunk.startswith('<') or not KANJI.search(chunk): out.append(chunk); continue
        for line in re.split(r'(\n)', chunk):
            if line == '\n' or not KANJI.search(line): out.append(line); continue
            # tôn trọng chú thích tay: 漢字{かな}
            pieces = re.split(r'([一-鿿々〆ヶ]+\{[^}]+\})', line)
            for pc in pieces:
                m = re.fullmatch(r'([一-鿿々〆ヶ]+)\{([^}]+)\}', pc)
                if m: out.append(f'<ruby>{m.group(1)}<rt>{m.group(2)}</rt></ruby>'); continue
                pos = 0
                for w in tagger(pc):
                    s = w.surface
                    i = pc.find(s, pos)
                    if i > pos: out.append(pc[pos:i])
                    rd = None
                    try: rd = w.feature.kana
                    except Exception: pass
                    out.append(ruby_word(s, rd) if rd and rd != '*' else s)
                    pos = i + len(s)
                out.append(pc[pos:])
    return ''.join(out)

JA_FIELDS = ('q','instr','passage','script','title')

def proc(obj):
    if isinstance(obj, dict):
        for k, v in list(obj.items()):
            if k in JA_FIELDS and isinstance(v, str): obj[k] = ruby(v)
            elif k == 'o' and isinstance(v, list): obj[k] = [ruby(x) for x in v]
            else: proc(v)
    elif isinstance(obj, list):
        for x in obj: proc(x)

def ruby_keep_ul(text):
    # không gắn furigana trong 【...】 (câu hỏi cách đọc)
    return ''.join(p if p.startswith('【') else ruby(p) for p in re.split(r'(【[^】]*】)', text))

def proc_exam(ex):
    for sec in ex['sections']:
        for m in sec['mondai']:
            special = sec['key'] == 'moji' and str(m['id']) in ('1', '2')
            for k in ('instr',):
                if isinstance(m.get(k), str): m[k] = ruby(m[k])
            for g in m.get('groups', [{'items': m.get('items', [])}]):
                for k in ('passage', 'title'):
                    if isinstance(g.get(k), str): g[k] = ruby(g[k])
                for q in g['items']:
                    if special and str(m['id']) == '1': q['q'] = ruby_keep_ul(q.get('q', ''))
                    elif special: q['q'] = ruby_keep_ul(q.get('q', ''))
                    else: q['q'] = ruby(q.get('q', ''))
                    if 'o' in q and not (special and str(m['id']) == '2'):
                        q['o'] = [ruby(x) for x in q['o']]
                    if isinstance(q.get('script'), str): q['script'] = ruby(q['script'])

def merge_scripts(ex, sc):
    if not sc: return
    for k in sc:
        t = sc[k].get('script', '')
        t = re.sub(r'[・･•]{2,}|\.{3,}|・\s*•+', '…', t)
        t = re.sub(r'【問い】\s*\n\s*', '【問い】', t)
        sc[k]['script'] = t
    for sec in ex['sections']:
        fixes = sec.get('scriptFix') or []
        if fixes:
            for k in sc:
                for a, b in fixes: sc[k]['script'] = sc[k]['script'].replace(a, b)
    for sec in ex['sections']:
        if sec['key'] != 'choukai': continue
        for m in sec['mondai']:
            for g in m.get('groups', [{'items': m.get('items', [])}]):
                for q in g['items']:
                    k = f"{m['id']}-{q['n']}"
                    if k in sc:
                        q.setdefault('script', sc[k].get('script', ''))
                        if 'a' not in q and sc[k].get('a'): q['a'] = sc[k]['a']
                        if 't' not in q and sc[k].get('t'): q['t'] = sc[k]['t']
                    if str(m['id']) in ('3','4','5'):
                        split_opts(q)
                        if not q.get('q'): q['q'] = ''
                    sc_ = q.get('script','')
                    if '【問い】' in sc_:
                        i0 = sc_.rfind('【問い】')
                        mt = re.search(r'[かカ][。？?]', sc_[i0:])
                        if mt: q['script'] = sc_[:i0 + mt.end()]

OPT = re.compile(r'(?:^|(?<=[。？?！!」）\s\u3000ー…・.]))\s*1\s*[.．、]?\s*(.+?)\s*(?<![0-9０-９])2\s*[.．、]?\s*(.+?)\s*(?<![0-9０-９])3\s*[.．、]?\s*(.+?)(?:\s*(?<![0-9０-９])4\s*[.．、]?\s*(.+?))?\s*$', re.S)
def split_opts(q):
    sc = q.get('script','')
    if not sc: return
    if q.get('o'):
        # đã có phương án: cắt phần phương án khỏi script
        pos = None
        for i, o in enumerate(q['o']):
            key = re.sub(r'\s', '', o)[:3]
            mt = re.search(r'(?<![0-9０-９])' + str(i+1) + r'\s*[.．、]?\s*' + re.escape(key), sc)
            if mt and (pos is None or mt.start() < pos): pos = mt.start()
        if pos is not None: q['script'] = sc[:pos].rstrip()
        return
    mm = None
    for mt in OPT.finditer(sc): mm = mt; break
    if not mm: return
    q['o'] = [x.strip() for x in mm.groups() if x]
    q['script'] = sc[:mm.start()].rstrip()

def count(ex):
    c = {}
    for sec in ex['sections']:
        n = 0
        for m in sec['mondai']:
            for g in m.get('groups', [{'items': m.get('items', [])}]): n += len(g['items'])
        c[sec['key']] = n
    return c

def main():
    index = []
    ids = sys.argv[1:] or ORDER
    for id_ in ORDER:
        src = os.path.join(ROOT, 'src', id_ + '.json')
        TITLES = {'yosou-1': 'Dự đoán 12/2026 – Đề 1', 'yosou-2': 'Dự đoán 12/2026 – Đề 2', 'kanji-215': '215 câu Kanji trúng tủ', 'vocab-240': '240 câu tập từ vựng', 'dongnghia': '149 câu đồng nghĩa (đề thật)', 'cachdung': '125 câu cách dùng từ (đề thật)', 'nguphap': '280 câu ngữ pháp trúng tủ', 'haisao': '100 câu hái sao ★ (sắp xếp câu)'}
        if id_ in ('kanji-215','vocab-240','dongnghia','cachdung','nguphap','haisao'): entry = {'id': id_, 'title': TITLES[id_], 'ready': False, 'extra': True}
        elif id_ in TITLES: entry = {'id': id_, 'title': TITLES[id_], 'ready': False, 'mock': True}
        else:
            y, mth = id_.split('-')
            entry = {'id': id_, 'title': f'Tháng {int(mth)}/{y}', 'ready': False}
        parts = [os.path.join(ROOT,'src',f'{id_}.{k}.json') for k in ('moji','bunpou','dokkai','choukai')]
        if not os.path.exists(src) and any(os.path.exists(p) for p in parts):
            ex = {'id': id_, 'title': entry['title'], 'audio': f'audio/{id_}.mp3', 'sections': []}
            for p in parts:
                if os.path.exists(p): ex['sections'].append(json.load(open(p, encoding='utf-8')))
        elif os.path.exists(src):
            ex = json.load(open(src, encoding='utf-8'))
        else: ex = None
        if ex:
            scp = os.path.join(ROOT, 'src', id_ + '.scripts.json')
            sc = json.load(open(scp, encoding='utf-8')) if os.path.exists(scp) else None
            merge_scripts(ex, sc)
            ex.setdefault('id', id_); ex.setdefault('title', entry['title'])
            c = count(ex)
            entry.update(ready=True, counts=c, total=sum(c.values()))
            if id_ in ids:
                proc_exam(ex)
                with open(os.path.join(ROOT, 'data', id_ + '.js'), 'w', encoding='utf-8') as f:
                    f.write('N3.add(' + json.dumps(ex, ensure_ascii=False) + ');\n')
                print('built', id_, c)
        index.append(entry)
    with open(os.path.join(ROOT, 'data', 'index.js'), 'w', encoding='utf-8') as f:
        import time
        f.write('window.N3_VER=' + str(int(time.time())) + ';\nwindow.N3_INDEX=' + json.dumps(index, ensure_ascii=False) + ';\n')

if __name__ == '__main__':
    main()
