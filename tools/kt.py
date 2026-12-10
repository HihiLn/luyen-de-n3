"""Build data/kienthuc.js từ src/kt/*.txt (từ vựng, chữ Hán, ngữ pháp) và src/kt/dokkai.json.
Định dạng .txt: dòng '# Tên nhóm' mở nhóm mới; mỗi mục một dòng, các trường cách nhau bằng '|'.
  vocab.txt:   từ|cách đọc|nghĩa
  kanji.txt:   chữ|HÁN VIỆT|âm On / âm Kun|nghĩa|từ ví dụ (ngăn bằng ;)
  grammar.txt: cấu trúc|ý nghĩa|câu ví dụ → dịch (nhiều ví dụ ngăn bằng ;;)
Chạy: python3 tools/kt.py"""
import json,os,sys
R=os.path.join(os.path.dirname(__file__),'..')
def rd(name,fields):
    out=[];g=None
    for ln,line in enumerate(open(os.path.join(R,'src/kt',name),encoding='utf-8'),1):
        line=line.rstrip('\n')
        if not line.strip() or line.startswith('//'): continue
        if line.startswith('# '): g=line[2:].strip(); continue
        p=[x.strip() for x in line.split('|')]
        if len(p)!=len(fields): sys.exit(f'{name}:{ln}: cần {len(fields)} trường, có {len(p)}: {line}')
        it={'n':len(out)+1,'g':g}; it.update({f:v for f,v in zip(fields,p) if v})
        out.append(it)
    return out
V=rd('vocab.txt',['w','r','m'])
K=rd('kanji.txt',['w','hv','k','m','e'])
for k in K:
    k['k']=k.get('k','').replace(' / ','\n'); k['e']=k.get('e','').replace('; ','\n').replace(';','\n')
G=rd('grammar.txt',['w','m','e'])
for g in G: g['e']=g.get('e','').replace(' ;; ','\n').replace(' → ','\n→ ')
D=json.load(open(os.path.join(R,'src/kt/dokkai.json'),encoding='utf-8'))
dup=[w for w in {i['w'] for i in V} if sum(1 for i in V if i['w']==w)>1]
if dup: print('⚠ từ vựng trùng:',dup)
kd=[w for w in {i['w'] for i in K} if sum(1 for i in K if i['w']==w)>1]
if kd: print('⚠ kanji trùng:',kd)
KT={'vocab':{'title':'Từ vựng N3','desc':'Từ vựng N3 theo chủ đề và từ loại, có cách đọc và nghĩa tiếng Việt.','cols':['w','r','m'],'items':V},
    'kanji':{'title':'Chữ Hán N3','desc':'Chữ Hán trình độ N3: âm Hán Việt, âm On (katakana) / Kun (hiragana), nghĩa và từ ví dụ.','cols':['w','hv','k','m','e'],'labels':{'w':'Chữ','e':'Từ ví dụ'},'items':K},
    'grammar':{'title':'Ngữ pháp N3','desc':'Mẫu ngữ pháp N3 theo nhóm chức năng, kèm ý nghĩa và câu ví dụ có dịch.','cols':['w','m','e'],'labels':{'w':'Cấu trúc','m':'Ý nghĩa','e':'Ví dụ'},'items':G},
    'dokkai':D}
open(os.path.join(R,'data/kienthuc.js'),'w',encoding='utf-8').write('window.N3_KT='+json.dumps(KT,ensure_ascii=False)+';')
print('vocab',len(V),'kanji',len(K),'grammar',len(G),'dokkai',len(D['sections']))
