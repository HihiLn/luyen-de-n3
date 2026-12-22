/* Mục Luyện tập: flashcard (nhắc ôn theo ngày), bài tập từ / chữ Hán / ngữ pháp, luyện nghe.
   app.js gọi N3Luyen.view(phần hash sau #/luyen, A) với A là các hàm dùng chung. Tiến độ lưu riêng ở localStorage 'n3-luyen-v1'. */
(function(){
'use strict';
const LS='n3-luyen-v1', DAY=864e5, STEP=[0,1,2,4,7,15,30]; // hộp 0..6 → số ngày tới lần ôn sau
let A, app, esc, KT, LT, D;
let sess={};      // phiên đang làm, theo đường dẫn (để đổi cài đặt / quay lại không mất)
const cache={};

/* ---------- lưu ---------- */
const blank=()=>({c:{},d:{},p:{}});
function read(){ try{ return Object.assign(blank(),JSON.parse(localStorage.getItem(LS)||'{}')); }catch(e){ return blank(); } }
function save(){ try{ localStorage.setItem(LS,JSON.stringify(D)); }catch(e){} }
const midnight=t=>{ const d=new Date(t); d.setHours(0,0,0,0); return d.getTime(); };
const plusDays=n=>{ const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()+n); return d.getTime(); };
const today=()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const isDue=k=>D.c[k]&&D.c[k].due<=Date.now();
function grade(k,ok){ // Nhớ → lên hộp; chưa nhớ → về hộp 0, cần ôn ngay
  const c=D.c[k]||{b:0}; c.b=ok?Math.min(c.b+1,STEP.length-1):0; c.due=ok?plusDays(STEP[c.b]):midnight(Date.now()); D.c[k]=c;
}
function tick(){ const t=today(); D.d[t]=(D.d[t]||0)+1; }
/* làm bài tập: sai → đưa vào hàng cần ôn; đúng → chỉ lên hộp khi thẻ đang tới hạn */
function drill(k,ok){ if(k){ if(!ok) grade(k,false); else if(isDue(k)) grade(k,true); } tick(); save(); }

/* ---------- dữ liệu ---------- */
function loadLT(){ if(window.N3_LT) return Promise.resolve(); return new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='data/luyen.js?v=1'; s.onload=res; s.onerror=()=>rej(new Error('Không tải được dữ liệu Luyện tập')); document.head.appendChild(s); }); }
const KJ=/[一-鿿々]/;
const strip=h=>String(h).replace(/<rt>.*?<\/rt>/g,'').replace(/<[^>]+>/g,'');
function prep(){
  if(cache.v) return;
  cache.v=KT.vocab.items.map(i=>({k:'v|'+i.w+'|'+(i.r||''),w:i.w,r:i.r||'',m:i.m,g:i.g,a:LT.va[i.w+'|'+(i.r||'')]}));
  cache.k=KT.kanji.items.map(i=>({k:'k|'+i.w,w:i.w,hv:i.hv,on:i.k,m:i.m,e:i.e,g:i.g}));
  const by={}; LT.s.forEach(s=>(by[s.n]=by[s.n]||[]).push(s));
  cache.g=KT.grammar.items.map(i=>({k:'g|'+i.w+'|'+i.m,w:i.w,m:i.m,g:i.g,s:by[i.n]||[]}));
  cache.gk={}; KT.grammar.items.forEach((i,x)=>cache.gk[i.n]=cache.g[x].k);
  const seen={}; cache.kw=LT.kw.filter(x=>{ const id=x.w+x.r; if(seen[id]) return false; seen[id]=1; return true; });
  cache.s=LT.s.filter(s=>s.a);
}
const shuf=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };

/* ---------- âm thanh ---------- */
const clip=new Audio(); clip.preload='auto';
function play(a,slow){ if(!a) return; A.audio.pause(); clip.pause(); clip.src='audio/kt/'+a+'.mp3'; clip.playbackRate=slow?0.7:1; clip.defaultPlaybackRate=clip.playbackRate; clip.play().catch(()=>{}); }
const spk=(a,big)=>a?`<span class="lu-spk"><button class="playq" data-clip="${a}">🔊 ${big?'Nghe':''}</button><button class="playq" data-clip="${a}" data-slow="1" title="Nghe chậm">🐢${big?' Chậm':''}</button></span>`:'';
function bindClips(r){ r.querySelectorAll('[data-clip]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); play(b.dataset.clip,!!b.dataset.slow); }); }

/* ---------- chọn phương án sai không trùng nghĩa ---------- */
const STOP=new Set('sự cái người được bị làm việc các một và của cho với không rất hơn đi ra vào lên có tính từ ở về khi để đồ vật nhà vẻ đang thì là đến tới ~ n v'.split(' '));
const syl=m=>String(m).toLowerCase().split(/[^\p{L}]+/u).filter(x=>x&&!STOP.has(x));
const norm=m=>String(m).toLowerCase().replace(/\s+/g,' ').trim();
function near(a,b){ if(norm(a)===norm(b)) return true; const x=new Set(syl(a)); const y=syl(b); if(!x.size||!y.length) return y.length===x.size; return y.some(s=>x.has(s)); }
/* lấy n mục từ pool: không gần nghĩa với đáp án, không trùng nhau; ưu tiên prefer() */
function wrongs(it,pool,n,val,prefer,ban){
  const out=[], used=new Set([norm(val(it))]);
  const scan=(list,strict)=>{ for(const x of list){ if(out.length>=n) return; const v=norm(val(x)); if(x===it||used.has(v)||(ban&&ban(x))) continue; if(strict&&near(x.m,it.m)) continue; used.add(v); out.push(x); } };
  const p=shuf(pool); if(prefer) scan(p.filter(prefer),true); scan(p,true); return out;
}
function mk(o,right,bad){ const opts=shuf([right,...bad]); return Object.assign(o,{o:opts,a:opts.indexOf(right)}); }

/* biến thể cách đọc hay nhầm: trường âm, âm đục, っ, ゃゅょ */
const DK={か:'が',き:'ぎ',く:'ぐ',け:'げ',こ:'ご',さ:'ざ',し:'じ',す:'ず',せ:'ぜ',そ:'ぞ',た:'だ',て:'で',と:'ど',は:'ば',ひ:'び',ふ:'ぶ',へ:'べ',ほ:'ぼ'};
const DKR=Object.fromEntries(Object.entries(DK).map(([a,b])=>[b,a])); Object.assign(DKR,{ぱ:'ば',ぴ:'び',ぷ:'ぶ',ぺ:'べ',ぽ:'ぼ'});
function readVariants(w,r){
  let tail=''; let W=w, R=r; while(W&&R&&!KJ.test(W.slice(-1))&&W.slice(-1)===R.slice(-1)){ tail=R.slice(-1)+tail; W=W.slice(0,-1); R=R.slice(0,-1); }
  const s=new Set(), ch=[...R], put=a=>{ const v=a.join('')+tail; if(v!==r&&!/^[んっゃゅょー]/.test(v)&&!/っ$|っ[あいうえおなにぬねのまみむめもらりるれろんっ]/.test(a.join(''))) s.add(v); };
  ch.forEach((c,i)=>{
    const nx=ch[i+1];
    if(DK[c]) put([...ch.slice(0,i),DK[c],...ch.slice(i+1)]);
    if(DKR[c]) put([...ch.slice(0,i),DKR[c],...ch.slice(i+1)]);
    if(c==='う'&&i>0&&/[おこそとのほもよろごぞどぼぽょうくすつぬふむゆるぐずぶぷゅ]/.test(ch[i-1])) put([...ch.slice(0,i),...ch.slice(i+1)]);
    if(/[こそとのほもよろごぞどぼょゅ]/.test(c)&&nx!=='う'&&nx!=='っ') put([...ch.slice(0,i+1),'う',...ch.slice(i+1)]);
    if(c==='っ') put([...ch.slice(0,i),...ch.slice(i+1)]);
    if(c==='ょ') put([...ch.slice(0,i),'ゅ',...ch.slice(i+1)]);
    if(c==='ゅ') put([...ch.slice(0,i),'ょ',...ch.slice(i+1)]);
    if(c==='つ'&&nx&&/[かきくけこさしすせそたちつてと]/.test(nx)) put([...ch.slice(0,i),'っ',...ch.slice(i+1)]);
  });
  return {v:[...s],tail};
}
function readWrongs(it,pool){
  const {v,tail}=readVariants(it.w,it.r); const all=new Set(pool.filter(x=>x.w===it.w).map(x=>x.r));
  const out=shuf(v.filter(x=>!all.has(x))).slice(0,3);
  // chưa đủ thì lấy cách đọc của từ khác, càng giống đuôi và độ dài càng tốt
  for(const [t,d] of [[tail,1],[tail,9],[tail.slice(-1),1],['',2],['',9]]){ if(out.length>=3) break; for(const x of shuf(pool)){ if(out.length>=3) break; if(x.r&&KJ.test(x.w)&&x.r.endsWith(t)&&Math.abs(x.r.length-it.r.length)<=d&&x.r!==it.r&&!out.includes(x.r)&&!all.has(x.r)) out.push(x.r); } }
  return out;
}

/* ---------- các dạng bài: pool() → danh sách mục, q(it) → câu hỏi {k,p,o[],a,x} ---------- */
const JP=s=>`<span class="jp">${s}</span>`;
const wx=i=>`<b>${JP(esc(i.w))}</b>${i.r?`（${JP(esc(i.r))}）`:''}: ${esc(i.m)}`;
const kwKey=i=>'k|'+i.k;
const gx=s=>`${JP(A.jaHTML(s.j))} ${spk(s.a)}\n→ ${esc(s.v)}\n\n<b>${JP(esc(s.w))}</b>: ${esc(s.m)}`;
const optNote=list=>'\n\n<span class="note">Các phương án khác: '+list.map(x=>`${JP(esc(x.w))}${x.r?`（${esc(x.r)}）`:''} = ${esc(x.m)}`).join(' · ')+'</span>';
const T={
  vm:{sec:'ex',ic:'🔤',t:'Từ → nghĩa',d:'Nhìn từ tiếng Nhật, chọn nghĩa đúng.',pool:()=>cache.v,q(i){ const w=wrongs(i,cache.v,3,x=>x.m,x=>x.g===i.g); return mk({k:i.k,p:`<div class="lu-big">${JP(esc(i.w))}</div>`,x:wx(i)+' '+spk(i.a)+optNote(w)},esc(i.m),w.map(x=>esc(x.m))); }},
  mv:{sec:'ex',ic:'🇻🇳',t:'Nghĩa → từ',d:'Đọc nghĩa tiếng Việt, chọn từ tiếng Nhật.',pool:()=>cache.v,q(i){ const w=wrongs(i,cache.v,3,x=>x.w,x=>x.g===i.g); return mk({k:i.k,p:`<div class="lu-mid">${esc(i.m)}</div>`,x:wx(i)+' '+spk(i.a)+optNote(w)},JP(esc(i.w)),w.map(x=>JP(esc(x.w)))); }},
  vr:{sec:'ex',ic:'🗣️',t:'Cách đọc của từ',d:'Chọn cách đọc đúng: trường âm, âm đục, っ… như 問題1.',pool:()=>cache.v.filter(i=>i.r&&KJ.test(i.w)),q(i){ return mk({k:i.k,p:`<div class="lu-big">${JP(esc(i.w))}</div>`,x:wx(i)+' '+spk(i.a)},JP(esc(i.r)),readWrongs(i,cache.v).map(r=>JP(esc(r)))); }},
  kr:{sec:'ex',ic:'🈶',t:'Chữ Hán → cách đọc',d:'Từ ghép chứa chữ Hán N3, chọn cách đọc.',pool:()=>cache.kw.filter(i=>KJ.test(i.w)),q(i){ return mk({k:kwKey(i),p:`<div class="lu-big">${JP(esc(i.w))}</div>`,x:wx(i)+' '+spk(i.a)+kjx(i.k)},JP(esc(i.r)),readWrongs(i,cache.kw.concat(cache.v)).map(r=>JP(esc(r)))); }},
  kw:{sec:'ex',ic:'✍️',t:'Cách đọc → chữ Hán',d:'Cho cách đọc và nghĩa, chọn cách viết đúng (như 問題2).',pool:()=>cache.kw.filter(i=>KJ.test(i.w)),q(i){ const ks=[...i.w].filter(c=>KJ.test(c)); const w=wrongs(i,cache.kw.filter(x=>KJ.test(x.w)&&x.r!==i.r),3,x=>x.w,x=>x.w.length===i.w.length&&ks.some(c=>x.w.includes(c)),null); return mk({k:kwKey(i),p:`<div class="lu-big">${JP(esc(i.r))}</div><div class="note">${esc(i.m)}</div>`,x:wx(i)+' '+spk(i.a)+kjx(i.k)+optNote(w)},JP(esc(i.w)),w.map(x=>JP(esc(x.w)))); }},
  gc:{sec:'ex',ic:'🧩',t:'Điền ngữ pháp',d:'Điền cấu trúc đúng vào câu (như 文法 問題1).',pool:()=>LT.s.filter(s=>s.c),q(s){ return mk({k:cache.gk[s.n],p:`<div class="lu-sen">${JP(s.c.q)}</div>`,vi:s.v,x:gx(s)},JP(s.c.o[0]),s.c.o.slice(1).map(JP)); }},
  gm:{sec:'ex',ic:'💡',t:'Cấu trúc → ý nghĩa',d:'Nhìn cấu trúc ngữ pháp, chọn ý nghĩa.',pool:()=>cache.g,q(i){ const w=wrongs(i,cache.g,3,x=>x.m,x=>x.g!==i.g); return mk({k:i.k,p:`<div class="lu-mid">${JP(esc(i.w))}</div>`,x:`<b>${JP(esc(i.w))}</b>: ${esc(i.m)}`+i.s.map(s=>`\n${JP(A.jaHTML(s.j))} ${spk(s.a)}\n→ ${esc(s.v)}`).join('')+optNote(w)},esc(i.m),w.map(x=>esc(x.m))); }},
  lw:{sec:'nghe',ic:'👂',t:'Nghe từ → chọn nghĩa',d:'Nghe một từ, chọn nghĩa đúng.',pool:()=>cache.v.filter(i=>i.a),q(i){ const rd=x=>x.r||x.w; const w=wrongs(i,cache.v,3,x=>x.m,x=>x.g===i.g,x=>rd(x)===rd(i)); return mk({k:i.k,au:i.a,p:`<div class="lu-listen">${spk(i.a,1)}</div>`,x:wx(i)+' '+spk(i.a)+optNote(w)},esc(i.m),w.map(x=>esc(x.m))); }},
  ls:{sec:'nghe',ic:'🎧',t:'Nghe câu → chọn nghĩa',d:'Nghe câu ví dụ ngữ pháp, chọn bản dịch đúng.',pool:()=>cache.s,q(s){ const w=shuf(cache.s.filter(x=>x.n!==s.n&&norm(x.v)!==norm(s.v))).sort((a,b)=>Math.abs(a.v.length-s.v.length)-Math.abs(b.v.length-s.v.length)).slice(0,12); const u=[]; shuf(w).forEach(x=>{ if(u.length<3&&!u.some(y=>norm(y.v)===norm(x.v))) u.push(x); }); return mk({k:cache.gk[s.n],au:s.a,p:`<div class="lu-listen">${spk(s.a,1)}</div>`,x:gx(s)},esc(s.v),u.map(x=>esc(x.v))); }},
  ld:{sec:'nghe',ic:'✏️',t:'Nghe – chép lại',d:'Nghe câu rồi gõ lại (hoặc nhẩm), sau đó so với đáp án.',pool:()=>cache.s,dict:1,q(s){ return {k:cache.gk[s.n],au:s.a,dict:s,p:`<div class="lu-listen">${spk(s.a,1)}</div>`,x:gx(s),o:[]}; }},
};
function kjx(k){ const i=cache.k.find(x=>x.w===k); return i?`\n${JP(esc(i.w))} – ${esc(i.hv)}: ${esc(i.m)}`:''; }

/* ---------- trang chính ---------- */
const FC={v:['📘','Từ vựng'],k:['🈶','Chữ Hán'],g:['🧩','Ngữ pháp']};
const low=n=>n[0].toLowerCase()+n.slice(1);
const cardsOf=t=>cache[t];
const dueOf=t=>cardsOf(t).filter(i=>isDue(i.k)).length;
const tile=(href,ic,t,d,meta)=>`<a class="ecard" href="${href}" style="text-decoration:none;color:inherit"><h3>${ic} ${t}</h3>${meta?`<div class="meta">${meta}</div>`:''}<p class="note" style="margin:0">${d}</p></a>`;
function home(){
  const due=['v','k','g'].reduce((n,t)=>n+dueOf(t),0); const learned=Object.values(D.c).filter(c=>c.b>=4).length;
  let streak=0; for(let i=0;;i++){ const d=new Date(); d.setDate(d.getDate()-i); const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); if(D.d[k]) streak++; else if(i) break; }
  let h=`<h1>Luyện tập</h1><p class="sub">Học bằng flashcard, làm bài tập và luyện nghe. Câu làm sai tự vào hàng cần ôn của flashcard.</p>
  <div class="statrow lu-stat"><div class="stat"><div class="v">${due}</div><div class="l">Thẻ cần ôn hôm nay</div></div><div class="stat"><div class="v">${D.d[today()]||0}</div><div class="l">Lượt luyện hôm nay</div></div><div class="stat"><div class="v">${streak}</div><div class="l">Ngày học liên tiếp</div></div><div class="stat"><div class="v">${learned}</div><div class="l">Thẻ đã nhớ lâu</div></div></div>`;
  h+='<h2 class="h2">Flashcard</h2><div class="grid">'+Object.entries(FC).map(([t,[ic,n]])=>{ const all=cardsOf(t), st=all.filter(i=>D.c[i.k]).length; return tile('#/luyen/fc/'+t,ic,'Flashcard '+low(n),'Lật thẻ, bấm Nhớ / Chưa nhớ. Thẻ quên hiện lại sớm, thẻ nhớ giãn dần ra.',`${all.length} thẻ · đã học ${st} · cần ôn ${dueOf(t)}`); }).join('')+'</div>';
  const sec=s=>Object.entries(T).filter(([,x])=>x.sec===s).map(([id,x])=>tile('#/luyen/q/'+id,x.ic,x.t,x.d,x.pool().length+' câu')).join('');
  h+='<h2 class="h2">Bài tập</h2><div class="grid">'+sec('ex')+tile('#/luyen/match','🔗','Ghép cặp','Ghép từ tiếng Nhật với nghĩa, tính giờ.','6 cặp mỗi lượt')+tile('#/luyen/de/np','📝','Trắc nghiệm ngữ pháp','Rút ngẫu nhiên từ bộ 280 câu trúng tủ, có giải thích từng câu.','280 câu')+'</div>';
  h+='<h2 class="h2">Luyện nghe</h2><div class="grid">'+sec('nghe')+tile('#/luyen/de/nghe','🎙️','Nghe theo dạng đề','Luyện riêng từng dạng 問題1–5, rút từ 12 đề thật và 2 đề dự đoán.','có lời thoại và giải thích')+'</div>';
  app.innerHTML=h;
}
const crumbs=t=>`<div class="crumbs"><a href="#/luyen">Luyện tập</a> › ${esc(t)}</div>`;

/* ---------- màn hình chọn trước khi bắt đầu ---------- */
function setup(id,title,desc,fields,start){
  const p=D.p[id]=D.p[id]||{};
  fields.forEach(f=>{ if(!f.o.some(o=>String(o[0])===String(p[f.k]))) p[f.k]=f.o[f.def||0][0]; });
  app.innerHTML=crumbs(title)+`<h1>${esc(title)}</h1><p class="sub">${esc(desc)}</p><div class="card lu-box">`+
    fields.map(f=>`<label class="lu-f"><span>${esc(f.t)}</span>${f.o.length>6?`<select data-f="${f.k}">${f.o.map(o=>`<option value="${esc(o[0])}" ${String(o[0])===String(p[f.k])?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`:`<span class="seg">${f.o.map(o=>`<button type="button" data-f="${f.k}" data-v="${esc(o[0])}" class="${String(o[0])===String(p[f.k])?'on':''}">${esc(o[1])}</button>`).join('')}</span>`}</label>`).join('')+
    `<button class="btn pri lu-go" id="luGo">Bắt đầu</button><p class="note" id="luMsg"></p></div>`;
  app.querySelectorAll('select[data-f]').forEach(s=>s.onchange=()=>{ p[s.dataset.f]=s.value; save(); });
  app.querySelectorAll('button[data-f]').forEach(b=>b.onclick=()=>{ p[b.dataset.f]=b.dataset.v; save(); app.querySelectorAll(`button[data-f="${b.dataset.f}"]`).forEach(x=>x.classList.toggle('on',x===b)); });
  app.querySelector('#luGo').onclick=()=>{ save(); const m=start(p); if(m) app.querySelector('#luMsg').textContent=m; else scrollTo(0,0); };
}
const groups=pool=>[['','Tất cả nhóm'],...[...new Set(pool.map(i=>i.g))].map(g=>[g,g])];
const NUM={k:'n',t:'Số câu',o:[['10','10'],['20','20'],['30','30'],['50','50']]};

/* ---------- flashcard ---------- */
function viewFC(t){
  const id='fc/'+t, [,n]=FC[t], s=sess[id];
  if(s) return s.i<s.q.length?fcCard(id,t,s):fcEnd(id,t,s);
  const all=cardsOf(t);
  setup(id,'Flashcard '+low(n),`${all.length} thẻ, ${dueOf(t)} thẻ cần ôn hôm nay.`,[
    {k:'src',t:'Học thẻ nào',o:[['mix','Cần ôn + thẻ mới'],['due','Chỉ thẻ cần ôn'],['new','Chỉ thẻ mới'],['all','Ngẫu nhiên']]},
    {k:'g',t:'Nhóm',o:groups(all)},
    {k:'dir',t:'Mặt trước',o:[['ja','Tiếng Nhật'],['vi','Nghĩa tiếng Việt']]},
    Object.assign({},NUM,{t:'Số thẻ',def:1})
  ],p=>{
    const pool=all.filter(i=>!p.g||i.g===p.g), due=shuf(pool.filter(i=>isDue(i.k))), nw=pool.filter(i=>!D.c[i.k]);
    const q=(p.src==='due'?due:p.src==='new'?nw:p.src==='all'?shuf(pool):[...due,...nw]).slice(0,+p.n);
    if(!q.length) return p.src==='new'?'Nhóm này không còn thẻ mới. Hãy chọn "Ngẫu nhiên" để ôn lại.':p.src==='due'?'Chưa có thẻ nào tới hạn ôn. Hãy học thẻ mới.':'Bạn đã học hết nhóm này và chưa có thẻ tới hạn. Chọn "Ngẫu nhiên" để ôn thêm.';
    sess[id]={q,i:0,dir:p.dir,open:false,ok:0,miss:[],total:q.length}; viewFC(t);
  });
}
function backHTML(t,i){
  if(t==='v'){ const ex=LT.s.find(s=>s.t.includes(i.w)&&i.w.length>1); return `<div class="lu-r">${JP(esc(i.r||i.w))} ${spk(i.a)}</div><div class="lu-m">${esc(i.m)}</div>${ex?`<div class="lu-e">${JP(A.jaHTML(ex.j))} ${spk(ex.a)}<br><span class="note">${esc(ex.v)}</span></div>`:''}`; }
  if(t==='k') return `<div class="lu-hv">${esc(i.hv)}</div><div class="lu-m">${esc(i.m)}</div><div class="lu-r">${JP(esc(i.on).replace(/\n/g,' ／ '))}</div><div class="lu-e">${LT.kw.filter(x=>x.k===i.w).map(x=>`${JP(esc(x.w))}（${JP(esc(x.r))}）${esc(x.m)} ${spk(x.a)}`).join('<br>')}</div>`;
  return `<div class="lu-m">${esc(i.m)}</div><div class="lu-e">${i.s.map(s=>`${JP(A.jaHTML(s.j))} ${spk(s.a)}<br><span class="note">${esc(s.v)}</span>`).join('<br>')}</div>`;
}
function fcCard(id,t,s){
  const i=s.q[s.i], big=t==='g'?'lu-mid':'lu-big', front=s.dir==='ja'?`<div class="${big}">${JP(esc(i.w))}</div>`:`<div class="lu-mid">${esc(i.m)}</div>`;
  const back=(s.dir==='vi'?`<div class="${big}">${JP(esc(i.w))}</div>`:'')+backHTML(t,i);
  app.innerHTML=crumbs('Flashcard '+low(FC[t][1]))+bar(s.i,s.q.length,`Nhớ ${s.ok} · Chưa nhớ ${s.miss.length}`)+
   `<div class="card lu-card${s.open?' open':''}" id="luCard">${front}${s.open?`<hr>${back}`:'<div class="note">Bấm vào thẻ để lật</div>'}</div>`+
   (s.open?`<div class="lu-act"><button class="btn lu-no" data-g="0">✗ Chưa nhớ</button><button class="btn lu-yes" data-g="1">✓ Nhớ</button></div>`:`<div class="lu-act"><button class="btn pri" id="luFlip">Lật thẻ</button></div>`)+endBtn();
  const flip=()=>{ if(s.open) return; s.open=true; fcCard(id,t,s); if(t==='v') play(i.a); };
  app.querySelector('#luCard').onclick=flip; const f=app.querySelector('#luFlip'); if(f) f.onclick=flip;
  app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{ const ok=b.dataset.g==='1', again=s.i>=s.total;
    // thẻ quên được đưa lại cuối lượt; lần lặp lại đó không tính lên hộp để hôm sau còn gặp lại
    if(!again||!ok) grade(i.k,ok); if(!ok){ if(!s.miss.includes(i)) s.miss.push(i); s.q.push(i); } else if(!again) s.ok++;
    tick(); save(); s.i++; s.open=false; clip.pause(); viewFC(t); });
  bindClips(app); bindEnd(()=>{ s.q=s.q.slice(0,s.i); s.stop=1; viewFC(t); });
}
function fcEnd(id,t,s){
  const done=Math.min(s.i,s.total);
  app.innerHTML=crumbs('Flashcard '+low(FC[t][1]))+`<h1>Xong lượt này</h1><p class="sub">Đã học ${done} thẻ: nhớ ngay ${s.ok}, chưa nhớ ${s.miss.length}. Thẻ chưa nhớ vẫn nằm trong hàng cần ôn hôm nay.</p>`+
   `<div class="btnrow"><button class="btn pri" id="luNew">Lượt mới</button><a class="btn" href="#/luyen">Về Luyện tập</a></div>`+
   (s.miss.length?'<h2 class="h2">Thẻ chưa nhớ</h2>'+s.miss.map(i=>`<div class="akrow"><b class="jp" style="font-size:20px">${esc(i.w)}</b>${backHTML(t,i)}</div>`).join(''):'');
  bindClips(app); app.querySelector('#luNew').onclick=()=>{ delete sess[id]; viewFC(t); };
}
const bar=(i,n,r)=>`<div class="lu-bar"><span>${Math.min(i+1,n)} / ${n}</span><div class="bar"><i style="width:${n?i/n*100:0}%"></i></div><span>${r}</span></div>`;
const endBtn=()=>'<div style="text-align:center"><button class="btn sm" id="luEnd">Kết thúc</button></div>';
function bindEnd(f){ const b=app.querySelector('#luEnd'); if(b) b.onclick=()=>{ clip.pause(); f(); scrollTo(0,0); }; }

/* ---------- bài tập chọn đáp án / nghe chép ---------- */
function viewQuiz(id){
  const x=T[id]; if(!x) return home(); const key='q/'+id, s=sess[key];
  if(s) return s.i<s.q.length?quizQ(key,id,s):quizEnd(key,id,s);
  const pool=x.pool();
  setup(key,x.t,x.d,[{k:'g',t:'Nhóm',o:groups(pool)},{k:'src',t:'Chọn câu',o:[['rand','Ngẫu nhiên'],['weak','Chỉ mục hay sai']]},NUM],p=>{
    const keyOf=i=>id==='kr'||id==='kw'?kwKey(i):i.k&&i.k.includes('|')?i.k:cache.gk[i.n];
    let l=pool.filter(i=>!p.g||i.g===p.g); if(p.src==='weak') l=l.filter(i=>{ const c=D.c[keyOf(i)]; return c&&c.b<2; });
    l=shuf(l).slice(0,+p.n); if(!l.length) return 'Chưa có mục nào hay sai ở nhóm này. Hãy chọn "Ngẫu nhiên".';
    sess[key]=newQuiz(x,l); viewQuiz(id); const q=sess[key].q[0]; if(q.au) play(q.au);
  });
}
const newQuiz=(x,l)=>({items:l,q:l.map(i=>x.q(i)),i:0,ans:[]});
const optsHTML=(q,sel)=>`<div class="opts${q.o.some(o=>strip(o).length>16)?' long':''}">${q.o.map((o,j)=>`<button class="opt${sel==null?'':j===q.a?' right':j===sel?' wrong':''}" data-i="${j}" ${sel==null?'':'disabled'}><span class="k">${j+1}</span><span>${o}</span></button>`).join('')}</div>`;
function verdict(q,sel){ const ok=sel===q.a; return `<div class="explain"><div class="verdict ${ok?'ok':'bad'}">${q.dict?(ok?'✓ Đúng':'✗ Chưa đúng'):ok?'✓ Chính xác!':'✗ Chưa đúng — đáp án: '+(q.a+1)}</div><div class="ex">${q.x}</div></div>`; }
function quizQ(key,id,s){
  const q=s.q[s.i], sel=s.ans[s.i], done=sel!=null, right=s.ans.filter((a,i)=>a===s.q[i].a).length;
  let h=crumbs(T[id].t)+bar(s.i,s.q.length,`Đúng ${right}/${s.ans.length}`)+`<div class="q lu-q${done?(sel===q.a?' ok':' bad'):''}">${q.p}`;
  if(!done&&A.S().settings.vi&&q.vi) h+=`<div class="vibox">${esc(q.vi)}</div>`;
  if(q.dict){ q.a=1; h+=done?(q.typed?`<div class="lu-typed">Bạn gõ: ${JP(esc(q.typed))}</div>`:'')+verdict(q,sel):q.show?`<div class="ex lu-e">${q.x}</div><p class="note">${q.typed?`Bạn gõ: ${JP(esc(q.typed))}. Chưa khớp hoàn toàn với đáp án. `:''}Bạn tự chấm: đã nghe đúng câu này chưa?</p><div class="lu-act"><button class="btn lu-no" data-self="0">✗ Nghe sai</button><button class="btn lu-yes" data-self="1">✓ Nghe đúng</button></div>`:
     `<textarea id="luTa" rows="2" placeholder="Gõ câu bạn nghe được (kanji hay hiragana đều được)" autocomplete="off"></textarea><div class="lu-act"><button class="btn" id="luShow">Xem đáp án</button><button class="btn pri" id="luChk">Kiểm tra</button></div>`; }
  else h+=optsHTML(q,sel)+(done?verdict(q,sel):'');
  h+='</div>'+(done?`<div class="lu-act"><button class="btn pri" id="luNext">${s.i+1<s.q.length?'Câu tiếp →':'Xem kết quả'}</button></div>`:'')+endBtn();
  app.innerHTML=h; bindClips(app);
  const answer=v=>{ s.ans[s.i]=v; drill(q.k,v===q.a); quizQ(key,id,s); };
  app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>answer(+b.dataset.i));
  app.querySelectorAll('[data-self]').forEach(b=>b.onclick=()=>answer(+b.dataset.self));
  const n=app.querySelector('#luNext'); if(n) n.onclick=()=>{ s.i++; clip.pause(); viewQuiz(id); scrollTo(0,0); const nq=s.q[s.i]; if(nq&&nq.au) play(nq.au); };
  const c=app.querySelector('#luChk'); if(c){ const ta=app.querySelector('#luTa'); const go=()=>{ q.typed=ta.value.trim(); if(q.typed&&same(q.typed,q.dict.j)) answer(1); else { q.show=1; quizQ(key,id,s); } }; c.onclick=go; app.querySelector('#luShow').onclick=()=>{ q.show=1; q.typed=ta.value.trim(); quizQ(key,id,s); }; }
  bindEnd(()=>{ s.q=s.q.slice(0,s.ans.length); s.i=s.q.length; viewQuiz(id); });
}
/* so câu gõ với đáp án: mỗi chữ Hán chấp nhận cả cách viết lẫn cách đọc, bỏ qua dấu câu */
function same(typed,j){
  const cl=x=>x.normalize('NFKC').replace(/[\s、。，．,.？?！!「」『』―ー〜~・]/g,''), re=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pat=j.split(/(<ruby>.*?<\/ruby>)/).map(p=>{ const m=p.match(/^<ruby>(.*?)<rt>(.*?)<\/rt><\/ruby>$/); return m?`(?:${re(cl(m[1]))}|${re(cl(m[2]))})`:re(cl(p)); }).join('');
  return new RegExp('^'+pat+'$').test(cl(typed));
}
function quizEnd(key,id,s){
  if(!s.q.length){ delete sess[key]; return viewQuiz(id); }
  const right=s.ans.filter((a,i)=>a===s.q[i].a).length, bad=s.items.filter((_,i)=>s.q[i]&&s.ans[i]!==s.q[i].a);
  let h=crumbs(T[id].t)+`<h1>Kết quả: ${right}/${s.q.length} câu đúng</h1><p class="sub">${bad.length?'Các mục làm sai đã vào hàng cần ôn của flashcard.':'Bạn làm đúng hết, rất tốt!'}</p><div class="btnrow">${bad.length?`<button class="btn pri" id="luRe">Làm lại ${bad.length} câu sai</button>`:''}<button class="btn${bad.length?'':' pri'}" id="luNew">Lượt mới</button><a class="btn" href="#/luyen">Về Luyện tập</a></div><h2 class="h2">Xem lại từng câu</h2>`;
  h+=s.q.map((q,i)=>`<div class="q ${s.ans[i]===q.a?'ok':'bad'}"><div class="qtop"><div class="qn">${i+1}</div><div style="flex:1">${q.p}</div></div>${q.dict?(q.typed?`<div class="lu-typed">Bạn gõ: ${JP(esc(q.typed))}</div>`:''):optsHTML(q,s.ans[i])}${verdict(q,s.ans[i])}</div>`).join('');
  app.innerHTML=h; bindClips(app);
  app.querySelector('#luNew').onclick=()=>{ delete sess[key]; viewQuiz(id); scrollTo(0,0); };
  const r=app.querySelector('#luRe'); if(r) r.onclick=()=>{ sess[key]=newQuiz(T[id],shuf(bad)); viewQuiz(id); scrollTo(0,0); const q=sess[key].q[0]; if(q.au) play(q.au); };
}

/* ---------- ghép cặp ---------- */
function viewMatch(){
  const key='match', s=sess[key];
  if(!s) return setup(key,'Ghép cặp','Chọn một từ rồi chọn nghĩa của nó. Ghép sai thì từ đó vào hàng cần ôn.',[{k:'t',t:'Loại',o:[['v','Từ vựng'],['kw','Từ ghép chữ Hán']]}],p=>{ newMatch(p.t); viewMatch(); });
  const left=s.L.length-s.done.size, end=!left;
  app.innerHTML=crumbs('Ghép cặp')+`<div class="lu-bar"><span>Còn ${left} cặp</span><span style="margin-left:auto">Sai ${s.err} lần</span></div><div class="lu-match"><div>${s.L.map((i,x)=>`<button class="opt${s.done.has(i)?' right':s.sel===i?' sel':''}" data-l="${x}" ${s.done.has(i)?'disabled':''}>${JP(esc(i.w))}</button>`).join('')}</div><div>${s.R.map((i,x)=>`<button class="opt lu-vi${s.done.has(i)?' right':s.bad===i?' wrong':''}" data-r="${x}" ${s.done.has(i)?'disabled':''}>${esc(i.m)}</button>`).join('')}</div></div>`+
   (end?`<div class="card lu-box"><b>Xong trong ${Math.round((s.t1-s.t0)/1000)} giây, sai ${s.err} lần.</b>${s.L.map(i=>`<div style="margin-top:6px">${wx(i)} ${spk(i.a)}</div>`).join('')}<div class="btnrow" style="margin-top:12px"><button class="btn pri" id="luNew">Lượt mới</button></div></div>`:'')+endBtn();
  bindClips(app);
  app.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{ s.sel=s.L[+b.dataset.l]; s.bad=null; play(s.sel.a); viewMatch(); });
  app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ if(!s.sel) return; const r=s.R[+b.dataset.r], k=s.t==='kw'?kwKey(s.sel):s.sel.k; if(r===s.sel){ s.done.add(r); if(!s.miss.has(r)) drill(k,true); s.sel=null; s.bad=null; if(s.done.size===s.L.length) s.t1=Date.now(); } else { s.err++; s.bad=r; s.miss.add(s.sel); drill(k,false); } viewMatch(); });
  const n=app.querySelector('#luNew'); if(n) n.onclick=()=>{ newMatch(s.t); viewMatch(); scrollTo(0,0); };
  bindEnd(()=>{ delete sess[key]; viewMatch(); });
}
function newMatch(t){ const L=[]; for(const i of shuf(cache[t].filter(i=>KJ.test(i.w)))){ if(L.length===6) break; if(!L.some(x=>near(x.m,i.m)||x.w===i.w)) L.push(i); } sess.match={t,L,R:shuf(L),done:new Set(),miss:new Set(),sel:null,bad:null,err:0,t0:Date.now()}; }

/* ---------- câu từ đề có sẵn (dùng thẻ câu hỏi chung, câu sai vào "Ôn câu sai") ---------- */
const LTYPE=[['1','問題1 – Hiểu yêu cầu'],['2','問題2 – Nắm ý chính'],['3','問題3 – Hiểu khái quát'],['4','問題4 – Diễn đạt'],['5','問題5 – Phản xạ nhanh']];
async function viewDe(kind){
  const key='de/'+kind, s=sess[key], np=kind==='np', title=np?'Trắc nghiệm ngữ pháp':'Nghe theo dạng đề', tk=location.hash;
  if(!s) return setup(key,title,np?'Rút ngẫu nhiên từ bộ 280 câu ngữ pháp trúng tủ.':'Rút câu nghe từ các đề đã có trên web, kèm lời thoại, bản dịch và giải thích.',[...(np?[]:[{k:'m',t:'Dạng bài',o:LTYPE}]),{k:'src',t:'Chọn câu',o:[['new','Ưu tiên câu chưa làm'],['rand','Ngẫu nhiên']]},{k:'n',t:'Số câu',o:[['5','5'],['10','10'],['20','20']],def:1}],p=>{ sess[key]={p:Object.assign({},p)}; viewDe(kind); });
  if(!s.q){
    app.innerHTML='<p class="sub">Đang tải câu hỏi…</p>';
    const ids=np?['nguphap']:A.INDEX.filter(e=>e.ready&&(e.counts||{}).choukai).map(e=>e.id);
    const ex=(await Promise.all(ids.map(i=>A.loadExam(i).catch(()=>null)))).filter(Boolean);
    let l=shuf(ex.flatMap(e=>A.allQs(e,np?'bunpou':'choukai')).filter(q=>q.a&&(np||(q.t&&String(q._m.id)===s.p.m))));
    if(s.p.src==='new'){ const an=A.S().answers; l=[...l.filter(q=>!an[q.id]),...l.filter(q=>an[q.id])]; }
    s.q=l.slice(0,+s.p.n); if(!s.q.length){ delete sess[key]; if(location.hash===tk) app.innerHTML=crumbs(title)+'<div class="empty">Không tải được câu hỏi. Hãy kiểm tra mạng rồi tải lại trang.</div>'; return; }
    s.set=new Set(); if(location.hash!==tk) return;
  }
  app.innerHTML=crumbs(title)+`<h1>${esc(title)}${np?'':' · '+esc(LTYPE[+s.p.m-1][1])}</h1><p class="sub">${np?'':'Bấm "Nghe câu này" rồi chọn đáp án. '}Chọn xong hiện giải thích ngay. Câu sai vào <a href="#/review">Ôn câu sai</a>.</p>`+s.q.map(q=>{ const a=s.set.has(q.id)&&A.S().answers[q.id]; return A.qCard(q,{sel:a?a.sel:null,revealed:!!a},{from:true}); }).join('')+'<div class="lu-act"><button class="btn pri" id="luNew">Lượt mới</button></div>';
  A.bindQuestions(app,true,q=>{ s.set.add(q.id); tick(); save(); });
  app.querySelector('#luNew').onclick=()=>{ delete sess[key]; A.audio.pause(); A.setAudio(null); viewDe(kind); scrollTo(0,0); };
}

/* ---------- phím tắt trên máy tính ---------- */
document.addEventListener('keydown',e=>{
  if(!location.hash.startsWith('#/luyen/')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey) return;
  const c=q=>{ const b=app&&app.querySelector(q); if(b){ e.preventDefault(); b.click(); return true; } };
  if(/^[1-4]$/.test(e.key)&&app&&app.querySelector('.lu-q')) c(`.lu-q .opt[data-i="${e.key-1}"]:not(:disabled)`);
  else if(e.key==='Enter'||e.key===' '){ if(e.target.tagName==='BUTTON'||e.target.tagName==='A') return; c('#luNext')||c('#luFlip'); }
  else if(e.key==='ArrowLeft') c('[data-g="0"]'); else if(e.key==='ArrowRight') c('[data-g="1"]');
});

window.N3Luyen={
  async view(p,api){
    A=api; app=A.app; esc=A.esc; A.setNav('luyen'); A.setAudio(null); const h=location.hash;
    if(!KT||!LT){ app.innerHTML='<p class="sub">Đang tải…</p>'; try{ [KT]=await Promise.all([A.loadKT(),loadLT()]); LT=window.N3_LT; }catch(e){ app.innerHTML=`<div class="empty">${esc(e.message)}</div>`; return; } if(location.hash!==h) return; }
    D=read(); prep();
    if(p[0]==='fc'&&FC[p[1]]) viewFC(p[1]); else if(p[0]==='q') viewQuiz(p[1]); else if(p[0]==='match') viewMatch(); else if(p[0]==='de'&&(p[1]==='np'||p[1]==='nghe')) viewDe(p[1]); else home();
  },
  leave(){ clip.pause(); },
  export:()=>read(), import(o){ if(o&&o.c){ localStorage.setItem(LS,JSON.stringify(Object.assign(blank(),o))); sess={}; } }, wipe(){ localStorage.removeItem(LS); sess={}; },
  _t:{T,cache,near,same,readVariants}
};
})();
