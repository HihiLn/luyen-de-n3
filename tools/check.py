import json,sys,re
for id_ in sys.argv[1:]:
    d=json.loads(open(f'data/{id_}.js').read()[7:-3])
    for sec in d['sections']:
        for m in sec['mondai']:
            for g in m.get('groups',[{'items':m.get('items',[])}]):
                for q in g['items']:
                    probs=[]
                    if 'a' not in q: probs.append('NO ANSWER')
                    if not q.get('o') and not q.get('nopt'): probs.append('NO OPTS')
                    if q.get('o') and q.get('a') and q['a']>len(q['o']): probs.append('a>len')
                    if not q.get('ex'): probs.append('NO EX')
                    if sec['key']=='choukai':
                        if not q.get('script'): probs.append('NO SCRIPT')
                        if not q.get('t'): probs.append('no t')
                        if m['id'] in ('3','4','5'):
                            tail=re.sub('<[^>]+>','',q.get('script',''))[-25:]
                            if re.search(r'1\s*[.．]',tail): probs.append('OPT IN SCRIPT: '+tail)
                    if probs: print(id_,sec['key'],m['id'],q['n'],probs)
    print(id_,'checked')
# kiểm tra ảnh tồn tại
import os
for id_ in sys.argv[1:]:
    s=open(f'data/{id_}.js').read()
    for m in re.findall(r'img/[^"]+?\.png', s):
        if not os.path.exists(m): print(id_, 'MISSING IMG', m)
