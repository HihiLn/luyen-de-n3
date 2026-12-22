/* Luyện đề JLPT N3 — app chạy hoàn toàn offline (mở index.html là dùng được) */
(function(){
'use strict';
const SECS = [
  {key:'moji',   ja:'文字・語彙', vi:'Chữ Hán – Từ vựng', min:30},
  {key:'bunpou', ja:'文法',       vi:'Ngữ pháp',          min:25},
  {key:'dokkai', ja:'読解',       vi:'Đọc hiểu',          min:45},
  {key:'choukai',ja:'聴解',       vi:'Nghe hiểu',         min:40},
];
const SECMAP = Object.fromEntries(SECS.map(s=>[s.key,s]));
const LS = 'n3-luyende-v1';
const $ = (s,r=document)=>r.querySelector(s);
const app = $('#app');

/* ---------- storage ---------- */
let S = load();
function load(){ try{ return Object.assign({answers:{},wrong:{},fixed:{},settings:{furi:true,vi:false,mode:'practice'}}, JSON.parse(localStorage.getItem(LS)||'{}')); }catch(e){ return {answers:{},wrong:{},fixed:{},settings:{furi:true,vi:false,mode:'practice'}}; } }
function save(){ localStorage.setItem(LS, JSON.stringify(S)); updateBadge(); }
function updateBadge(){ const n=Object.keys(S.wrong).length; const b=$('#wrongBadge'); b.textContent=n; b.classList.toggle('zero',!n); }

/* ---------- data loading ---------- */
const EXAMS = {};
window.N3 = { add(ex){ EXAMS[ex.id]=normalize(ex); } };
const INDEX = window.N3_INDEX || [];
function loadExam(id){
  if(EXAMS[id]) return Promise.resolve(EXAMS[id]);
  return new Promise((res,rej)=>{
    const s=document.createElement('script'); s.src='data/'+id+'.js';
    s.onload=()=>EXAMS[id]?res(EXAMS[id]):rej(new Error('Không tải được đề '+id));
    s.onerror=()=>rej(new Error('Chưa có dữ liệu cho đề '+id)); document.head.appendChild(s);
  });
}
function normalize(ex){
  ex.sections.forEach(sec=>{
    sec.mondai.forEach(m=>{
      if(!m.groups) m.groups=[{items:m.items||[]}];
      m.groups.forEach(g=>g.items.forEach(q=>{ q.id=[ex.id,sec.key,m.id,q.n].join('|'); q._ex=ex; q._sec=sec; q._m=m; q._g=g; }));
    });
  });
  return ex;
}
function allQs(ex,secKey){ const out=[]; ex.sections.forEach(sec=>{ if(secKey&&sec.key!==secKey)return; sec.mondai.forEach(m=>m.groups.forEach(g=>g.items.forEach(q=>out.push(q)))); }); return out; }
function findQ(id){ const [eid,sk,mid,n]=id.split('|'); const ex=EXAMS[eid]; if(!ex)return null; const sec=ex.sections.find(s=>s.key===sk); if(!sec)return null; const m=sec.mondai.find(m=>String(m.id)===mid); if(!m)return null; for(const g of m.groups){ const q=g.items.find(q=>String(q.n)===n); if(q)return q; } return null; }

/* ---------- helpers ---------- */
const esc = s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function md(s){ // giải thích: escape + **đậm** + 「tiếng Nhật」 font
  return esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
}
function jaHTML(s){ return (s||'').replace(/【(.*?)】/g,'<u>$1</u>').replace(/★/g,'<span class="star">★</span>'); }
const KEYS=['1','2','3','4'];

/* ---------- audio ---------- */
const audio=$('#audio'); let stopAt=null, curAudio=null;
audio.addEventListener('timeupdate',()=>{ if(stopAt!=null && audio.currentTime>=stopAt){ audio.pause(); stopAt=null; } });
document.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>{ audio.currentTime=Math.max(0,audio.currentTime+ +b.dataset.skip); });
$('#abRate').onchange=e=>audio.playbackRate=+e.target.value;
function setAudio(ex){
  const bar=$('#audioBar');
  if(!ex||!ex.audio){ bar.classList.add('hidden'); return; }
  bar.classList.remove('hidden'); $('#abTitle').textContent='聴解 · '+ex.title;
  if(curAudio!==ex.audio){ audio.src=ex.audio; curAudio=ex.audio; audio.playbackRate=+$('#abRate').value; }
}
function playSeg(ex,t){
  setAudio(ex);
  const go=()=>{ audio.currentTime=t[0]; stopAt=t[1]||null; audio.play().catch(()=>{}); };
  if(audio.readyState>=1) go(); else { audio.preload='auto'; audio.addEventListener('loadedmetadata',go,{once:true}); audio.load(); }
}

/* ---------- answer logic ---------- */
function record(q,sel,inReview){
  const ok = sel===q.a;
  S.answers[q.id]={sel,ok,t:Date.now()};
  if(!ok){ const w=S.wrong[q.id]||{n:0}; w.n++; w.t=Date.now(); S.wrong[q.id]=w; delete S.fixed[q.id]; }
  else if(S.wrong[q.id]){ delete S.wrong[q.id]; S.fixed[q.id]=Date.now(); }
  save(); return ok;
}

/* ---------- render a question ---------- */
function optHTML(q,i,state){
  let cls='opt';
  if(state.revealed){ if(i+1===q.a) cls+=' right'; else if(i+1===state.sel) cls+=' wrong'; }
  else if(i+1===state.sel) cls+=' sel';
  const hide = !state.revealed && q._sec.key==='choukai' && ['3','4','5'].includes(String(q._m.id));
  return `<button class="${cls}" data-i="${i+1}" ${state.revealed?'disabled':''}><span class="k">${KEYS[i]}</span><span>${hide?'<span class="note" style="margin:0">（nghe）</span>':jaHTML(q.o[i])}</span></button>`;
}
function qCard(q,state,opts={}){
  const isListen=q._sec.key==='choukai';
  const long=q.o && q.o.some(o=>o.replace(/<rt>.*?<\/rt>/g,'').replace(/<[^>]+>/g,'').length>13);
  const cls='q'+(state.revealed?(state.sel===q.a?' ok':' bad'):'');
  let h=`<div class="${cls}" id="q-${cssId(q.id)}" data-qid="${esc(q.id)}">`;
  if(opts.from) h+=`<div class="from">${esc(q._ex.title)} · ${q._sec.ja} · ${q._m.ja}</div>`;
  const qt = q.q || (isListen ? (['3','5'].includes(String(q._m.id))?'<span class="note" style="margin:0">Không có câu hỏi in sẵn — hãy nghe rồi chọn đáp án.</span>':'') : '');
  h+=`<div class="qtop"><div class="qn">${isListen?q.n+'番':q.n}</div><div class="qtext">${jaHTML(qt)}</div></div>`;
  if(q.img) h+=`<img class="qimg" src="${esc(q.img)}" alt="hình câu ${q.n}" loading="lazy">`;
  if(isListen && q.t && q._ex.audio) h+=`<div class="qtools"><button class="playq" data-play="${q.t.join(',')}">▶ Nghe câu này</button></div>`;
  if(q.o && q.o.length) h+=`<div class="opts${long?' long':''}">${q.o.map((_,i)=>optHTML(q,i,state)).join('')}</div>`;
  else h+=`<div class="opts">${[1,2,3,4].slice(0,q.nopt||3).map(i=>`<button class="opt${state.revealed?(i===q.a?' right':i===state.sel?' wrong':''):(i===state.sel?' sel':'')}" data-i="${i}" ${state.revealed?'disabled':''}><span class="k">${i}</span><span></span></button>`).join('')}</div>`;
  if(!state.revealed && S.settings.vi && q.vi) h+=`<div class="vibox"><span class="lbl">Dịch</span>${esc(q.vi)}</div>`;
  if(state.revealed) h+=explainHTML(q,state);
  return h+'</div>';
}
function explainHTML(q,state){
  const ok=state.sel===q.a;
  let h=`<div class="explain"><div class="verdict ${ok?'ok':'bad'}">${state.sel==null?'Đáp án đúng':ok?'✓ Chính xác!':'✗ Chưa đúng'} — đáp án: ${q.a}</div>`;
  if(q.script) h+=`<details class="fold" open><summary>Script (lời thoại)</summary><div class="script">${q.script}</div></details>`;
  if(q.scriptVi) h+=`<details class="fold" open><summary>Dịch lời thoại</summary><div class="vibox">${esc(q.scriptVi)}</div></details>`;
  if(q.vi) h+=`<div class="vibox"><span class="lbl">Dịch câu hỏi</span>${esc(q.vi)}</div>`;
  if(q.ex) h+=`<div class="ex">${md(q.ex)}</div>`;
  return h+'</div>';
}
function cssId(id){ return id.replace(/[^a-zA-Z0-9]/g,'_'); }
function groupHead(g){
  let h='';
  if(g.passage||g.img){
    h+=`<div class="passage">${g.title?`<div class="ptitle">${g.title}</div>`:''}${g.passage?jaHTML(g.passage):''}${(g.img?[].concat(g.img):[]).map(s=>`<img class="pimg" src="${esc(s)}" loading="lazy">`).join('')}</div>`;
  }
  if(g.passageVi) h+=`<details class="fold" ${S.settings.vi?'open':''}><summary>Xem bản dịch đoạn văn</summary><div class="vibox">${esc(g.passageVi)}</div></details>`;
  return h;
}

/* ---------- views ---------- */
function setNav(k){ document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.nav===k)); }

function viewHome(){
  setNav('home'); setAudio(null);
  let h=`<h1>Luyện đề JLPT N3</h1><p class="sub">${INDEX.filter(e=>!e.mock&&!e.extra).length} đề thi thật (12/2020 → 7/2026) + ${INDEX.filter(e=>e.mock).length} đề dự đoán 12/2026 (tự soạn theo xu hướng ra đề, audio giọng máy). Tài liệu ôn trúng tủ ở mục <a href="#/tutu">Trúng tủ</a>. Mỗi đề gồm 4 phần: Chữ Hán – Từ vựng · Ngữ pháp · Đọc hiểu · Nghe hiểu. Câu làm sai sẽ tự động vào mục <a href="#/review">Ôn câu sai</a>.</p><div class="grid">`;
  INDEX.filter(e=>!e.extra).forEach(e=>{ h+=examCard(e); });
  h+='</div><p class="note">Ghi chú: đáp án phần Nghe lấy từ file script kèm đề; đáp án Từ vựng / Ngữ pháp / Đọc hiểu do Claude giải (file gốc không kèm đáp án) — nếu thấy chỗ nào nghi ngờ, hãy đối chiếu thêm.</p>';
  app.innerHTML=h;
}
function examCard(e){
  let h='';
    h+=`<div class="ecard${e.ready?'':' pending'}"><h3>${e.extra?'':'JLPT N3 · '}${esc(e.title)}</h3><div class="meta">${e.ready?e.total+' câu':'Đang soạn dữ liệu…'}</div>`;
    if(e.ready){
      h+='<div class="secbars">';
      SECS.forEach(s=>{ const tot=(e.counts||{})[s.key]||0; if(!tot)return; const st=secStat(e.id,s.key);
        h+=`<span>${s.vi}</span><div class="bar"><i style="width:${tot?Math.round(st.done/tot*100):0}%"></i></div><span>${st.right}/${tot}</span>`; });
      h+='</div><div class="btnrow">'+SECS.filter(s=>(e.counts||{})[s.key]).map(s=>`<a class="btn sm${e.extra?' pri':''}" href="#/exam/${e.id}/${s.key}">${e.extra?'Làm bài →':s.ja}</a>`).join('')+'</div>';
    }
    h+='</div>';
    return h;
}
function secStat(eid,sk){ let done=0,right=0; for(const id in S.answers){ if(id.startsWith(eid+'|'+sk+'|')){ done++; if(S.answers[id].ok) right++; } } return {done,right}; }

let testDraft={}; // chế độ thi: lựa chọn tạm
async function viewExam(eid,sk){
  const ent=INDEX.find(e=>e.id===eid)||{}; setNav(ent.extra?'tutu':'home');
  app.innerHTML='<p class="sub">Đang tải đề…</p>';
  let ex; try{ ex=await loadExam(eid); }catch(e){ app.innerHTML=`<div class="empty">${esc(e.message)}</div>`; return; }
  sk=sk||ex.sections[0].key;
  const sec=ex.sections.find(s=>s.key===sk)||ex.sections[0];
  setAudio(sec.key==='choukai'?ex:null);
  const mode=S.settings.mode;
  const qs=allQs(ex,sec.key);
  const submitted = mode==='test' && testDraft._submitted===eid+'|'+sec.key;
  let h=ent.extra?`<div class="crumbs"><a href="#/tutu">Trúng tủ</a> › ${esc(ex.title)}</div><h1>${esc(ex.title)}</h1>`:`<div class="crumbs"><a href="#/">Đề thi</a> › JLPT N3 ${esc(ex.title)}</div><h1>JLPT N3 · ${esc(ex.title)}</h1>`;
  h+='<div class="tabs">'+ex.sections.map(s=>`<a class="tab${s.key===sec.key?' on':''}" href="#/exam/${ex.id}/${s.key}"><span class="jp">${s.ja}</span>${SECMAP[s.key].vi}</a>`).join('')+'</div>';
  const st=secStat(ex.id,sec.key);
  h+=`<div class="modebar"><span>Chế độ:</span><div class="seg"><button data-mode="practice" class="${mode==='practice'?'on':''}">Luyện tập (hiện đáp án ngay)</button><button data-mode="test" class="${mode==='test'?'on':''}">Thi thử (nộp bài mới chấm)</button></div>
    <button class="btn sm" id="resetSec">Làm lại phần này</button>${mode==='test'&&!submitted?`<button class="btn sm pri" id="submitSec">Nộp bài</button><span id="timer" class="note" style="margin:0">⏱ gợi ý ${SECMAP[sec.key].min} phút</span>`:''}
    <button class="btn sm" id="akBtn">📋 Đáp án</button><span class="score">Đúng ${st.right}/${qs.length}</span></div><div id="akPanel" class="akey" hidden></div>`;
  if(sec.key==='choukai'){
    h+=`<p class="note">🎧 Thanh phát audio ở cuối trang. ${qs.some(q=>q.t)?'Bấm “▶ Nghe câu này” ở từng câu để nghe đúng đoạn đó.':'Hãy phát toàn bộ file và làm lần lượt.'} Lời thoại (script) + dịch sẽ hiện sau khi bạn chọn đáp án.</p>`;
  }
  sec.mondai.forEach(m=>{
    h+=`<section class="mondai"><div class="mhead"><div class="ja">${m.ja} ${m.instr?jaHTML(m.instr):''}</div>${m.instrVi?`<div class="vi">${esc(m.instrVi)}</div>`:''}</div>`;
    if(m.img) h+=[].concat(m.img).map(s=>`<img class="pimg" src="${esc(s)}" loading="lazy">`).join('');
    m.groups.forEach(g=>{
      h+=groupHead(g);
      g.items.forEach(q=>{
        const a=S.answers[q.id];
        let state;
        if(mode==='practice') state= a?{sel:a.sel,revealed:true}:{sel:null,revealed:false};
        else state= submitted?{sel:testDraft[q.id]??(a&&a.sel),revealed:true}:{sel:testDraft[q.id],revealed:false};
        h+=qCard(q,state);
      });
    });
    h+='</section>';
  });
  h+=`<div class="btnrow" style="margin-top:24px">${navNext(ex,sec)}</div>`;
  app.innerHTML=h;
  bindExam(ex,sec);
  if(mode==='test'&&!submitted) startTimer();
}
function navNext(ex,sec){ const i=ex.sections.indexOf(sec); const n=ex.sections[i+1]; return (n?`<a class="btn pri" href="#/exam/${ex.id}/${n.key}">Phần tiếp: ${n.ja} →</a>`:'')+`<a class="btn" href="#/review">Ôn câu sai</a>`; }
let timerH=null;
function startTimer(){ clearInterval(timerH); const t0=Date.now(); timerH=setInterval(()=>{ const el=$('#timer'); if(!el){clearInterval(timerH);return;} const s=Math.floor((Date.now()-t0)/1000); el.textContent=`⏱ ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; },1000); }

function bindExam(ex,sec){
  app.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{ S.settings.mode=b.dataset.mode; save(); testDraft={}; route(); });
  const rs=$('#resetSec'); if(rs) rs.onclick=()=>{ if(!confirm('Xoá kết quả phần này để làm lại? (Danh sách câu sai vẫn giữ)'))return; allQs(ex,sec.key).forEach(q=>delete S.answers[q.id]); testDraft={}; save(); route(); };
  const sb=$('#submitSec'); if(sb) sb.onclick=()=>{
    const qs=allQs(ex,sec.key); const un=qs.filter(q=>testDraft[q.id]==null).length;
    if(un && !confirm(`Còn ${un} câu chưa làm. Vẫn nộp bài?`)) return;
    let right=0; qs.forEach(q=>{ if(testDraft[q.id]!=null){ if(record(q,testDraft[q.id])) right++; } else { S.answers[q.id]={sel:null,ok:false,t:Date.now()}; const w=S.wrong[q.id]||{n:0}; w.n++; w.t=Date.now(); S.wrong[q.id]=w; } });
    save(); testDraft._submitted=ex.id+'|'+sec.key; route(); setTimeout(()=>alert(`Kết quả: ${right}/${qs.length} câu đúng (${Math.round(right/qs.length*100)}%)`),50);
  };
  bindQuestions(app,false);
  const akb=$('#akBtn'), akp=$('#akPanel');
  if(akb) akb.onclick=()=>{ akp.hidden=!akp.hidden; akb.classList.toggle('on',!akp.hidden); if(akp.hidden) return;
    akp.innerHTML=sec.mondai.map(m=>{ const qs=m.groups.flatMap(g=>g.items);
      return `<div class="akm"><div class="akt">${esc(String(m.ja).replace(/<[^>]+>/g,''))}</div>`+qs.map(q=>{ const a=S.answers[q.id]; const c=a?(a.ok?' ok':' bad'):'';
        const ot=q.o&&q.o[q.a-1]?jaHTML(q.o[q.a-1]):'';
        return `<div class="akrow${c}"><div class="akh"><button class="akn" data-jump="${cssId(q.id)}" title="Tới câu này">${q._sec.key==='choukai'?q.n+'番':'Câu '+q.n}</button><span class="aka">Đáp án <b>${q.a}</b>${ot?' · <span class="jp">'+ot+'</span>':''}</span>${a?`<span class="akme">${a.ok?'✓ bạn đúng':'✗ bạn chọn '+(a.sel??'—')}</span>`:''}</div>${q.q?`<div class="akq jp">${jaHTML(q.q).replace(/\n/g,'<br>')}</div>`:''}${q.o&&q.o.length?`<div class="ako">${q.o.map((o,k)=>`<span class="${k+1===q.a?'r':''}${a&&a.sel===k+1&&!a.ok?' w':''}"><i>${k+1}</i>${jaHTML(o)}</span>`).join('')}</div>`:''}${q.vi?`<div class="akvi">${esc(q.vi)}</div>`:''}${q.ex?`<div class="ex">${md(q.ex)}</div>`:''}</div>`; }).join('')+'</div>'; }).join('');
    akp.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{ const el=document.getElementById('q-'+b.dataset.jump); if(el) el.scrollIntoView({behavior:'smooth',block:'center'}); });
  };
}
function bindQuestions(root,inReview,onAns){
  root.querySelectorAll('.q').forEach(card=>{
    const q=findQ(card.dataset.qid); if(!q) return;
    card.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
      const sel=+b.dataset.i;
      if(!inReview && S.settings.mode==='test'){ testDraft[q.id]=sel; card.querySelectorAll('.opt').forEach(x=>x.classList.toggle('sel',x===b)); return; }
      record(q,sel,inReview); if(onAns) onAns(q);
      card.outerHTML=qCard(q,{sel,revealed:true},{from:inReview});
      const nc=root.querySelector('#q-'+cssId(q.id)); bindOne(nc,q,inReview);
      if(inReview) updateReviewCount();
    });
    bindOne(card,q,inReview,true);
  });
}
function bindOne(card,q,inReview,skipOpts){
  if(!card) return;
  card.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>playSeg(q._ex,b.dataset.play.split(',').map(Number)));
  if(!skipOpts) card.querySelectorAll('.opt').forEach(b=>b.disabled=true);
}

/* ---------- review wrong answers ---------- */
let reviewFilter='all';
async function viewReview(){
  setNav('review');
  const ids=Object.keys(S.wrong);
  const eids=[...new Set(ids.map(i=>i.split('|')[0]))];
  app.innerHTML='<p class="sub">Đang tải…</p>';
  await Promise.all(eids.map(id=>loadExam(id).catch(()=>null)));
  let qs=ids.map(findQ).filter(Boolean);
  const counts={all:qs.length}; SECS.forEach(s=>counts[s.key]=qs.filter(q=>q._sec.key===s.key).length);
  if(reviewFilter!=='all') qs=qs.filter(q=>q._sec.key===reviewFilter);
  qs.sort((a,b)=>a.id<b.id?-1:1);
  let h=`<h1>Ôn lại câu sai</h1><p class="sub">Làm lại các câu bạn từng sai. Trả lời đúng → câu đó được gỡ khỏi danh sách. Đã sửa được: <b>${Object.keys(S.fixed).length}</b> câu.</p>`;
  h+=`<div class="modebar"><div class="seg">${[['all','Tất cả'],...SECS.map(s=>[s.key,s.vi])].map(([k,l])=>`<button data-f="${k}" class="${reviewFilter===k?'on':''}">${l} (${counts[k]||0})</button>`).join('')}</div>
    <button class="btn sm" id="shuffle">Xáo trộn</button><span class="score" id="rvCount">${qs.length} câu</span></div>`;
  if(!qs.length) h+=`<div class="empty">🎉 Không có câu sai nào${reviewFilter!=='all'?' trong phần này':''}. Hãy làm thêm đề ở mục <a href="#/">Đề thi</a>.</div>`;
  let lastG=null;
  const order = window._rvOrder && window._rvOrder.length===qs.length ? window._rvOrder.map(i=>qs.find(q=>q.id===i)).filter(Boolean) : qs;
  order.forEach(q=>{
    if(q._g.passage||q._g.img){
      if(lastG!==q._g) h+=`<details class="fold" open><summary>Đoạn văn / ngữ cảnh (${esc(q._ex.title)} · ${q._m.ja})</summary>${groupHead(q._g)}</details>`;
      lastG=q._g;
    } else lastG=null;
    if(q._sec.key==='choukai' && q._ex.audio) setAudio(q._ex);
    h+=qCard(q,{sel:null,revealed:false},{from:true});
  });
  app.innerHTML=h;
  if(!qs.some(q=>q._sec.key==='choukai')) setAudio(null);
  app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{ reviewFilter=b.dataset.f; window._rvOrder=null; viewReview(); });
  const sh=$('#shuffle'); if(sh) sh.onclick=()=>{ const a=qs.map(q=>q.id); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} window._rvOrder=a; viewReview(); };
  bindQuestions(app,true);
}
function updateReviewCount(){ const el=$('#rvCount'); if(el) el.textContent=Object.keys(S.wrong).length+' câu còn lại'; }

/* ---------- stats ---------- */
function viewStats(){
  setNav('stats'); setAudio(null);
  const ans=Object.values(S.answers); const right=ans.filter(a=>a.ok).length;
  let h=`<h1>Thống kê</h1><div class="statrow">
   <div class="stat"><div class="v">${ans.length}</div><div class="l">Câu đã làm</div></div>
   <div class="stat"><div class="v">${ans.length?Math.round(right/ans.length*100):0}%</div><div class="l">Tỉ lệ đúng</div></div>
   <div class="stat"><div class="v">${Object.keys(S.wrong).length}</div><div class="l">Câu sai cần ôn</div></div>
   <div class="stat"><div class="v">${Object.keys(S.fixed).length}</div><div class="l">Câu sai đã sửa</div></div></div>`;
  h+='<table class="t"><tr><th>Đề</th>'+SECS.map(s=>`<th>${s.vi}</th>`).join('')+'</tr>';
  INDEX.filter(e=>e.ready).forEach(e=>{ h+=`<tr><td><a href="#/exam/${e.id}">${esc(e.title)}</a></td>`+SECS.map(s=>{ const tot=(e.counts||{})[s.key]||0; const st=secStat(e.id,s.key); return `<td>${st.done?`${st.right}/${tot} <span class="note">(${Math.round(st.right/tot*100)}%)</span>`:'—'}</td>`; }).join('')+'</tr>'; });
  h+='</table><div class="btnrow" style="margin-top:18px"><button class="btn" id="exportBtn">Xuất tiến độ (sao lưu)</button><button class="btn" id="importBtn">Nhập tiến độ</button><button class="btn" id="wipeBtn">Xoá toàn bộ tiến độ</button></div><p class="note">Tiến độ lưu trong trình duyệt này (localStorage). Dùng “Xuất” để sao lưu hoặc chuyển sang máy khác.</p>';
  app.innerHTML=h;
  $('#exportBtn').onclick=()=>{ const b=new Blob([JSON.stringify(Object.assign({},S,window.N3Luyen?{luyen:N3Luyen.export()}:{}))],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='n3-tien-do.json'; a.click(); };
  $('#importBtn').onclick=()=>{ const i=document.createElement('input'); i.type='file'; i.accept='.json'; i.onchange=()=>{ const r=new FileReader(); r.onload=()=>{ try{ const o=JSON.parse(r.result); if(o.luyen&&window.N3Luyen) N3Luyen.import(o.luyen); delete o.luyen; S=Object.assign(load(),o); save(); viewStats(); }catch(e){ alert('File không hợp lệ'); } }; r.readAsText(i.files[0]); }; i.click(); };
  $('#wipeBtn').onclick=()=>{ if(confirm('Xoá toàn bộ tiến độ (gồm cả flashcard) và danh sách câu sai? Không thể hoàn tác.')){ S=load(); S.answers={};S.wrong={};S.fixed={}; if(window.N3Luyen) N3Luyen.wipe(); save(); viewStats(); } };
}


/* ---------- Trúng tủ ---------- */
function viewTutu(){
  setNav('tutu'); setAudio(null);
  const L=window.N3_LISTS||{};
  let h=`<h1>Ôn trúng tủ</h1><p class="sub">Tài liệu ôn "trúng tủ" N3: bài tập trắc nghiệm (có chấm điểm, câu sai tự vào <a href="#/review">Ôn câu sai</a>) và bảng tra từ vựng / Kanji có chế độ che để tự kiểm tra.</p>`;
  h+='<h2 class="h2">Bài tập trắc nghiệm</h2><div class="grid">'+INDEX.filter(e=>e.extra).map(examCard).join('')+'</div>';
  h+='<h2 class="h2">Bảng tra – học thuộc</h2><div class="grid">'+Object.entries(L).map(([id,l])=>`<a class="ecard" href="#/list/${id}" style="text-decoration:none;color:inherit"><h3>${esc(l.title)}</h3><div class="meta">${l.items.length} mục</div><div class="note" style="margin:0">${esc(l.desc)}</div><div class="btnrow"><span class="btn sm pri">Mở bảng →</span></div></a>`).join('')+'</div>';
  app.innerHTML=h;
}
const LCOL={w:'Từ',hv:'Hán Việt',r:'Cách đọc',s:'Đồng nghĩa',m:'Nghĩa',k:'Âm On / Kun',e:'Ví dụ'};
let LST={q:'',hide:{},x:0,sort:'n',g:''}, LSTid='';
function loadKT(){ if(window.N3_KT) return Promise.resolve(window.N3_KT); return new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='data/kienthuc.js?v='+(window.N3_KT_V||2); s.onload=()=>res(window.N3_KT); s.onerror=()=>rej(new Error('Không tải được dữ liệu Kiến thức')); document.head.appendChild(s); }); }
async function viewKT(sub){
  setNav('kt'); setAudio(null);
  app.innerHTML='<p class="sub">Đang tải…</p>';
  let K; try{ K=await loadKT(); }catch(e){ app.innerHTML=`<div class="empty">${esc(e.message)}</div>`; return; }
  if(sub==='dokkai') return viewKTRead(K.dokkai);
  if(sub) return viewList(sub,K);
  const cards=[['vocab','📘','Từ vựng N3'],['kanji','🈶','Chữ Hán N3'],['grammar','🧩','Ngữ pháp N3'],['dokkai','📖','Đọc hiểu N3']];
  let h=`<h1>Kiến thức N3</h1><p class="sub">Tổng hợp kiến thức JLPT N3 theo 4 mảng. Bảng tra có tìm kiếm, lọc theo nhóm và che cột để tự kiểm tra.</p><div class="grid">`;
  h+=cards.map(([k,ic,t])=>{ const o=K[k]; const meta=k==='dokkai'?`${o.sections.length} chủ đề`:`${o.items.length} mục · ${new Set(o.items.map(i=>i.g)).size} nhóm`; return `<a class="ecard" href="#/kt/${k}" style="text-decoration:none;color:inherit"><h3>${ic} ${esc(t)}</h3><div class="meta">${meta}</div><p class="note" style="margin:6px 0 0">${esc(o.desc||'')}</p></a>`; }).join('');
  app.innerHTML=h+'</div>';
}
function viewKTRead(d){
  let h=`<div class="crumbs"><a href="#/kt">Kiến thức N3</a> › ${esc(d.title)}</div><h1>${esc(d.title)}</h1><p class="sub">${esc(d.desc)}</p>`;
  h+='<div class="card ktoc">'+d.sections.map((x,i)=>`<a href="javascript:void 0" data-sec="${i}">${i+1}. ${esc(x.t)}</a>`).join('')+'</div>';
  h+=d.sections.map((x,i)=>`<section class="card ktsec" id="kts-${i}"><h2>${i+1}. ${esc(x.t)}</h2>${x.h}</section>`).join('');
  app.innerHTML=h;
  app.querySelectorAll('[data-sec]').forEach(a=>a.onclick=()=>document.getElementById('kts-'+a.dataset.sec).scrollIntoView({behavior:'smooth'}));
}
function viewList(id,K){
  const kt=!!K; setNav(kt?'kt':'tutu'); setAudio(null);
  const l=kt?K[id]:(window.N3_LISTS||{})[id]; if(!l||!l.items){ app.innerHTML='<div class="empty">Không tìm thấy bảng.</div>'; return; }
  if(LSTid!==id){ LST={q:'',hide:{},x:0,sort:'n',g:''}; LSTid=id; }
  const gs=[...new Set(l.items.map(i=>i.g).filter(Boolean))];
  const xs=[...new Set(l.items.map(i=>i.x))].sort((a,b)=>b-a); const hasX=l.items.some(i=>i.x!=null); const lab=c=>(l.labels&&l.labels[c])||LCOL[c];
  let h=`<div class="crumbs">${kt?'<a href="#/kt">Kiến thức N3</a>':'<a href="#/tutu">Trúng tủ</a>'} › ${esc(l.title)}</div><h1>${esc(l.title)}</h1><p class="sub">${esc(l.desc)} Bấm vào ô bị che để xem đáp án.</p>
  <div class="card lctl"><input id="lq" placeholder="Tìm (chữ Hán, cách đọc, nghĩa…)" value="${esc(LST.q)}">
  <span class="note" style="margin:0">Che:</span>${l.cols.filter(c=>c!=='w').map(c=>`<label class="tg"><input type="checkbox" data-hide="${c}" ${LST.hide[c]?'checked':''}><span>${lab(c)}</span></label>`).join('')}
  ${gs.length?`<select id="lg"><option value="">Tất cả nhóm (${gs.length})</option>${gs.map(g=>`<option ${LST.g===g?'selected':''}>${esc(g)}</option>`).join('')}</select>`:''}
  ${hasX?`<select id="lx"><option value="0">Mọi mức XH</option>${xs.map(x=>`<option value="${x}" ${+LST.x===x?'selected':''}>XH ≥ ${x}</option>`).join('')}</select>`:''}
  <select id="ls"><option value="n">Theo STT</option>${hasX?`<option value="x" ${LST.sort==='x'?'selected':''}>XH cao trước</option>`:''}<option value="rand" ${LST.sort==='rand'?'selected':''}>Xáo trộn</option></select>
  <span id="lcount" class="note" style="margin:0"></span></div>
  <div class="ltable-wrap"><table class="ltable${l.cols.includes('e')?' long':''}"><thead><tr><th>#</th>${l.cols.map(c=>`<th>${lab(c)}</th>`).join('')}${hasX?'<th title="Số lần xuất hiện trong đề">XH</th>':''}</tr></thead><tbody id="lbody"></tbody></table></div>`;
  app.innerHTML=h;
  let order=l.items.slice();
  const draw=()=>{
    const q=LST.q.trim().toLowerCase();
    let it=order.filter(i=>(!LST.g||i.g===LST.g)&&(!+LST.x||i.x>=+LST.x)&&(!q||[i.w,i.r,i.m,i.hv,i.s,i.e,i.k].some(v=>v&&String(v).toLowerCase().includes(q))));
    $('#lcount').textContent=it.length+' mục';
    let pg=null; const showG=gs.length&&!LST.g&&LST.sort==='n'&&!q;
    $('#lbody').innerHTML=it.map(i=>(showG&&i.g!==pg?(pg=i.g,`<tr class="grow"><td colspan="${l.cols.length+1+(hasX?1:0)}">${esc(i.g)}</td></tr>`):'')+`<tr><td class="note">${i.n}</td>${l.cols.map(c=>`<td class="c-${c}${LST.hide[c]?' hid':''}">${esc(i[c]||'')}</td>`).join('')}${hasX?`<td><b class="xh x${Math.min(i.x,5)}">${i.x}</b></td>`:''}</tr>`).join('');
  };
  const reorder=()=>{ order=l.items.slice(); if(LST.sort==='x') order.sort((a,b)=>b.x-a.x||a.n-b.n); else if(LST.sort==='rand') order.sort(()=>Math.random()-.5); draw(); };
  $('#lq').oninput=e=>{ LST.q=e.target.value; draw(); };
  if(gs.length) $('#lg').onchange=e=>{ LST.g=e.target.value; draw(); };
  if(hasX) $('#lx').onchange=e=>{ LST.x=e.target.value; draw(); };
  $('#ls').onchange=e=>{ LST.sort=e.target.value; reorder(); };
  app.querySelectorAll('[data-hide]').forEach(cb=>cb.onchange=()=>{ LST.hide[cb.dataset.hide]=cb.checked; draw(); });
  $('#lbody').onclick=e=>{ const td=e.target.closest('td.hid'); if(td) td.classList.remove('hid'); };
  reorder();
}

/* ---------- router & toggles ---------- */
const API={app,audio,esc,jaHTML,loadExam,allQs,qCard,bindQuestions,setAudio,setNav,loadKT,INDEX,S:()=>S};
function route(){
  if(window.N3Luyen) N3Luyen.leave();
  const p=location.hash.replace(/^#\/?/,'').split('/');
  if(p[0]==='exam') viewExam(p[1],p[2]);
  else if(p[0]==='review') viewReview();
  else if(p[0]==='stats') viewStats();
  else if(p[0]==='tutu') viewTutu();
  else if(p[0]==='list') viewList(p[1]);
  else if(p[0]==='kt') viewKT(p[1]);
  else if(p[0]==='luyen'&&window.N3Luyen) N3Luyen.view(p.slice(1),API);
  else viewHome();
}
let lastHash='';
window.addEventListener('hashchange',()=>{ testDraft={}; const h=location.hash; const sameExam=h.split('/')[2]===lastHash.split('/')[2]; lastHash=h; route(); if(!sameExam||!h.includes('exam')) window.scrollTo(0,0); else window.scrollTo(0,0); });
const tgF=$('#tgFuri'), tgV=$('#tgVi');
tgF.checked=S.settings.furi; tgV.checked=S.settings.vi; document.body.classList.toggle('nofuri',!S.settings.furi);
tgF.onchange=()=>{ S.settings.furi=tgF.checked; document.body.classList.toggle('nofuri',!tgF.checked); save(); };
tgV.onchange=()=>{ S.settings.vi=tgV.checked; save(); const y=scrollY; route(); setTimeout(()=>scrollTo(0,y),30); };
updateBadge(); lastHash=location.hash; route();
})();
