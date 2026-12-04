"""Tìm mốc thời gian từng câu nghe bằng ffmpeg silencedetect -> ghi 't' vào src/<id>.scripts.json"""
import subprocess, re, json, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLAN = [(1,6),(2,6),(3,3),(4,4),(5,9)]
def silences(path, noise, d):
    out = subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',path,'-af',f'silencedetect=noise={noise}dB:d={d}','-f','null','-'],capture_output=True,text=True).stderr
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    en = [(float(a),float(b)) for a,b in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)', out)]
    return [(e-dur, e, dur) for e,dur in en]
def solve(id_):
    path = os.path.join(ROOT,'audio',id_+'.mp3')
    for noise in (-38,-35,-42,-32,-45):
        for d in (4,3.5,4.5,3,5):
            sil = silences(path, noise, d)
            ans = [s for s in sil if s[2] < 15]  # bỏ thời gian đọc (~20s)
            if len(ans) == 28: return ans, noise, d
    return None, None, None
def main(ids):
    for id_ in ids:
        ans, noise, d = solve(id_)
        if not ans: print(id_, 'KHÔNG khớp 28 câu'); continue
        sp = os.path.join(ROOT,'src',id_+'.scripts.json'); sc = json.load(open(sp,encoding='utf-8'))
        i = 0; prev = 0
        ends = [a[1] for a in ans]
        for m,cnt in PLAN:
            for n in range(1,cnt+1):
                end = ends[i]
                if n == 1:
                    nxt = (ends[i+1]-ends[i]) if i+1 < len(ends) else 60
                    start = max(prev, end - nxt - 4)
                else: start = prev
                k=f'{m}-{n}'
                if k in sc: sc[k]['t'] = [round(start,1), round(end,1)]
                prev = end; i += 1
        json.dump(sc, open(sp,'w',encoding='utf-8'), ensure_ascii=False, indent=1)
        print(id_, 'ok', noise, d)
if __name__ == '__main__':
    main(sys.argv[1:])
