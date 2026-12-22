"""Tạo dữ liệu + audio cho mục Luyện tập từ data/kienthuc.js và src/kt/cloze.txt.
  data/luyen.js      : câu ví dụ (furigana), câu điền ngữ pháp, từ ví dụ của chữ Hán
  audio/kt/*.mp3     : đọc từ (w-<hash>) và câu (s-<hash>), giọng macOS `say`; chỉ tạo file còn thiếu
Chạy bằng python có fugashi + unidic-lite, sau tools/kt.py:  <venv>/bin/python tools/luyen.py [--no-audio]"""
import json,os,re,sys,hashlib,subprocess,tempfile
from concurrent.futures import ThreadPoolExecutor
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,os.path.join(R,'tools'))
from build import ruby,tagger
KT=json.loads(open(os.path.join(R,'data/kienthuc.js'),encoding='utf-8').read()[len('window.N3_KT='):-1])
AD=os.path.join(R,'audio/kt'); os.makedirs(AD,exist_ok=True)
hid=lambda p,s:p+'-'+hashlib.md5(s.encode()).hexdigest()[:8]
h=lambda s:''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in s)
def uni(w): return h(''.join(x.feature.kana if x.feature.kana and x.feature.kana!='*' else x.surface for x in tagger(w)))
# sửa cách đọc theo ngữ cảnh cho câu ví dụ: (chữ, cách đọc) dùng cú pháp 漢字{かな}
FIXR=json.load(open(os.path.join(R,'src/kt/doc.json'),encoding='utf-8'))
RX=re.compile('|'.join(re.escape(a) for a,_ in sorted(FIXR,key=lambda x:-len(x[0])))); FD=dict(FIXR)
def rb(s): return ruby(RX.sub(lambda m:FD[m[0]],s))
def spoken(s):  # chữ dễ đọc nhầm thì đưa kana cho máy đọc
    keep={'日本人','日本語','日本語能力試験','日本','私','30分'}
    return RX.sub(lambda m:m[0] if m[0] in keep else re.sub(r'[一-龥々]+\{(.+?)\}',r'\1',FD[m[0]]),s).replace('―','')
jobs={}
def say(id_,text,voice,rate): jobs[id_]=(text,voice,rate); return id_
KY='Kyoko'
vocab={}
for i in KT['vocab']['items']:
    w=i['w'].split(' / ')[0]; r=i.get('r','')
    # đọc bằng chữ Hán khi từ điển đọc đúng (ngữ điệu tự nhiên hơn), không thì đọc bằng kana
    vocab[i['w']+'|'+r]=say(hid('w',w+r), w if (not r or uni(w)==r) else r, KY,150)
kw=[]
for k in KT['kanji']['items']:
    for e in k['e'].split('\n'):
        m=re.match(r'^(.+?)（(.+?)）\s*(.+)$',e)
        if m: w,r,v=m.groups(); kw.append({'k':k['w'],'g':k['g'],'w':w,'r':h(r),'m':v,'a':say(hid('w',w+h(r)), w if uni(w)==h(r) else h(r),KY,150)})
CL={}
for l in open(os.path.join(R,'src/kt/cloze.txt'),encoding='utf-8'):
    if l.startswith('//') or not l.strip(): continue
    p=l.strip().split('|'); assert len(p)==4,l; CL[re.sub('[【】]','',p[0])]=p
VO=[KY,'Eddy (Japanese (Japan))','Flo (Japanese (Japan))','Reed (Japanese (Japan))']
sents=[];used=set()
for g in KT['grammar']['items']:
    for ex in re.split(r'\n(?!→)',g['e']):
        if '\n→ ' not in ex: continue
        ja,vi=ex.split('\n→ ')
        o={'n':g['n'],'g':g['g'],'w':g['w'],'m':g['m'],'t':ja,'j':rb(ja),'v':vi}
        if re.search(r'[。？！]$',ja): o['a']=say(hid('s',ja),spoken(ja),VO[len(sents)%4] if len(ja)>8 else KY,165)
        if ja in CL:
            p=CL[ja]; used.add(ja); a=re.search('【(.+?)】',p[0]).group(1)
            i=ja.index(a) if ja.count(a)==1 else p[0].index('【')
            o['c']={'q':rb(ja[:i]+'（　　）'+ja[i+len(a):]),'o':[rb(x) for x in [a]+p[1:]]}
        sents.append(o)
if set(CL)-used: sys.exit(f'cloze không khớp câu ví dụ: {set(CL)-used}')
open(os.path.join(R,'data/luyen.js'),'w',encoding='utf-8').write('window.N3_LT='+json.dumps({'va':vocab,'kw':kw,'s':sents},ensure_ascii=False,separators=(',',':'))+';')
print('từ',len(vocab),'từ chữ Hán',len(kw),'câu',len(sents),'câu điền',sum('c' in s for s in sents),'file audio cần',len(jobs))
if '--no-audio' in sys.argv: sys.exit()
# `say` mất ~3 giây khởi động mỗi lần gọi, nên đọc cả lô có chèn khoảng lặng rồi cắt ra; số đoạn không khớp thì chia nhỏ lô
def cut(src,out,a=None,b=None):
    t=[] if a is None else ['-ss',f'{a:.3f}','-to',f'{b:.3f}']
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',src,*t,'-ar','22050','-ac','1','-b:a','40k',out+'.tmp.mp3'],check=True)
    os.replace(out+'.tmp.mp3',out)
def batch(args):
    (v,rt),its=args
    with tempfile.TemporaryDirectory() as d:
        a=os.path.join(d,'a.aiff')
        subprocess.run(['say','-v',v,'-r',str(rt),'-o',a,' [[slnc 1200]] '.join(t for _,t in its)],check=True)
        if len(its)==1: cut(a,os.path.join(AD,its[0][0]+'.mp3')); return 1
        e=subprocess.run(['ffmpeg','-hide_banner','-i',a,'-af','silencedetect=n=-45dB:d=1.0','-f','null','-'],capture_output=True,text=True).stderr
        st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',e)]; en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',e)]
        n=len(its)
        if len(st)==n-1==len(en):
            for i,(id_,_) in enumerate(its):
                cut(a,os.path.join(AD,id_+'.mp3'),max(0,en[i-1]-0.08) if i else 0,st[i]+0.15 if i<n-1 else 9999)
            return n
    m=len(its)//2; return batch(((v,rt),its[:m]))+batch(((v,rt),its[m:]))
grp={}
for id_,(t,v,rt) in jobs.items():
    if not os.path.exists(os.path.join(AD,id_+'.mp3')): grp.setdefault((v,rt),[]).append((id_,t))
todo=[(k,l[i:i+20]) for k,l in grp.items() for i in range(0,len(l),20)]
with ThreadPoolExecutor(4) as ex: n=sum(ex.map(batch,todo))
for f in os.listdir(AD):
    if f[:-4] not in jobs: os.remove(os.path.join(AD,f))
print('đã tạo',n,'file mới')
