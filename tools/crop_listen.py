"""Cắt hình từng câu nghe (問題1,2,4) và trang 問題7 đọc hiểu từ PDF đề -> img/<id>/"""
import fitz, re, os, sys, json
Z = str.maketrans('０１２３４５６７８９','0123456789')
def lines_of(p):
    D = p.get_text('dict'); res = []
    sizes = [s['size'] for b in D['blocks'] for l in b.get('lines',[]) for s in l['spans'] if s['text'].strip()]
    main = sorted(sizes)[len(sizes)//2] if sizes else 10
    for b in D['blocks']:
        for l in b.get('lines',[]):
            t = ''.join(s['text'] for s in l['spans'] if s['size'] >= main*0.7)
            if t.strip(): res.append((l['bbox'][1], l['bbox'][3], l['bbox'][0], t.translate(Z)))
    res.sort(key=lambda r:(round(r[0]),r[2]))
    merged=[]
    for r in res:
        if merged and abs(r[0]-merged[-1][0])<4: merged[-1]=(merged[-1][0],max(merged[-1][1],r[1]),merged[-1][2],merged[-1][3]+r[3])
        else: merged.append(r)
    return merged
def run(pdf, outdir, pref):
    d = fitz.open(pdf); os.makedirs(outdir, exist_ok=True)
    # trang bắt đầu nghe: trang đầu tiên sau 問題7 có chứa "番"
    p7s = [i for i,p in enumerate(d) if re.search(r'問題\s*[7７]', p.get_text())]
    ls = [i for i,p in enumerate(d) if re.search(r'聴\s*解|ちょうかい', p.get_text()) and (not p7s or i>p7s[0])]
    last7 = (ls[0]-1) if ls else (p7s[0] if p7s else 0)
    marks = []  # (page, y, kind, mondai, n)
    mondai = 0
    for pi in range(last7+1, len(d)):
        for y0,y1,x0,t in lines_of(d[pi]):
            tt = t.strip()
            mh = re.search(r'問\s*題\s*([1-5])\s*(では|$)', tt)
            if mh: mondai = int(mh.group(1)); marks.append((pi,y0,'h',mondai,0)); continue
            mn = re.match(r'^[.．\s]*([1-9])\s*番', tt)
            if mn and mondai: marks.append((pi,y0,'q',mondai,int(mn.group(1)))); continue
            if re.match(r'^[(（]?\s*(例|れい)', tt) and mondai: marks.append((pi,y0,'e',mondai,0))
    out = {}
    for i,(pi,y,k,m,n) in enumerate(marks):
        if k != 'q' or m not in (1,2,4): continue
        page = d[pi]; H = page.rect.height
        nxt = next(((pj,yj) for pj,yj,kk,_,_ in marks[i+1:]), None)
        y1 = nxt[1]-4 if nxt and nxt[0]==pi else H-40
        rect = fitz.Rect(20, max(0,y-6), page.rect.width-20, y1)
        if rect.height < 30: continue
        fn = f'{pref}-l{m}-{n}.png'
        page.get_pixmap(dpi=130, clip=rect).save(os.path.join(outdir, fn))
        out[f'{m}-{n}'] = fn
    # 問題7: render toàn bộ trang chứa 問題7 và trang kế (thông tin)
    p7 = [i for i,p in enumerate(d) if re.search(r'問題\s*[7７]', p.get_text())]
    imgs7 = []
    if p7:
        for pi in range(p7[0], last7+1 if last7>=p7[0] else p7[0]+1):
            pass
        for pi in range(p7[0], max(p7[0], last7)+1):
            fn = f'{pref}-r7-{pi+1}.png'; d[pi].get_pixmap(dpi=120).save(os.path.join(outdir, fn)); imgs7.append(fn)
    return out, imgs7
if __name__ == '__main__':
    out, imgs7 = run(sys.argv[1], sys.argv[2], sys.argv[3])
    print(json.dumps({'listen': out, 'r7': imgs7}, ensure_ascii=False))
