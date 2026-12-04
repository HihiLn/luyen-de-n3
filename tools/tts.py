"""Tạo audio nghe cho đề dự đoán bằng giọng đọc macOS (say) → audio/<id>.mp3 + src/<id>.scripts.json (mốc thời gian)"""
import json, os, re, subprocess, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = {'女': 'Kyoko', '男': 'Eddy (Japanese (Japan))', 'N': 'Reed (Japanese (Japan))'}
RATE = '175'
def dur(f):
    out = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout
    return float(out.strip())
def main(id_):
    ch = json.load(open(os.path.join(ROOT,'src',id_+'.choukai.json'),encoding='utf-8'))
    tmp = tempfile.mkdtemp(); parts = []; cnt = [0]; tot = [0.0]
    def say(text, who='N'):
        text = re.sub(r'【問い】','',text).strip()
        if not text: return
        cnt[0]+=1; f=os.path.join(tmp,f'{cnt[0]:04d}.aiff')
        subprocess.run(['say','-v',V.get(who,V['N']),'-r',RATE,'-o',f,text],check=True)
        w=f[:-5]+'.wav'; subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f,'-ar','22050','-ac','1',w],check=True)
        parts.append(w); tot[0]+=dur(w)
    def sil(sec):
        cnt[0]+=1; w=os.path.join(tmp,f'{cnt[0]:04d}.wav')
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i','anullsrc=r=22050:cl=mono','-t',str(sec),w],check=True)
        parts.append(w); tot[0]+=sec
    def lines(script):
        for ln in script.split('\n'):
            m = re.match(r'^(男|女)\s*[：:]\s*(.*)$', ln.strip())
            if m: say(m.group(2), m.group(1)); sil(0.5)
            elif ln.strip(): say(ln.strip()); sil(0.7)
    times = {}
    for m in ch['mondai']:
        mid = str(m['id'])
        say(f'問題{mid}'); sil(1.5)
        for q in m['items']:
            start = tot[0]
            say(f'{q["n"]}番'); sil(1)
            sc = q.get('script','')
            if mid in ('1','2'):
                first, rest = (sc.split('\n',1)+[''])[:2]
                say(first); sil(8 if mid=='2' else 2)
                lines(rest); sil(0.8); say(q['q']); sil(9)
            elif mid == '3':
                lines(sc); sil(0.8)
                say(q.get('ask','')); sil(0.5)
                for i,o in enumerate(q['o']): say(f'{i+1}、{o}'); sil(0.8)
                sil(6)
            elif mid == '4':
                say(q['q']); sil(1)
                for i,o in enumerate(q['o']): say(f'{i+1}、'); say(o, q.get('who','女')); sil(0.8)
                sil(5)
            else:
                lines(sc); sil(0.6)
                for i,o in enumerate(q['o']): say(f'{i+1}、'); say(o, q.get('who','女')); sil(0.6)
                sil(5)
            end = tot[0]
            times[f'{mid}-{q["n"]}'] = {'t':[round(start,1), round(end,1)]}
        print(id_, 'mondai', mid, 'done', flush=True)
    lst = os.path.join(tmp,'list.txt'); open(lst,'w').write(''.join(f"file '{p}'\n" for p in parts))
    out = os.path.join(ROOT,'audio',id_+'.mp3')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',lst,'-b:a','64k',out],check=True)
    json.dump(times, open(os.path.join(ROOT,'src',id_+'.scripts.json'),'w'), ensure_ascii=False, indent=1)
    print('audio', out, round(dur(out)), 's')
if __name__=='__main__':
    for a in sys.argv[1:]: main(a)
