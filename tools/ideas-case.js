/* Key-idea checklist robot case (his call, 2026-12-02: "try not to give away answers if possible only hints if needed").
   Used by every tools/check-<lab>.js after its careful robots (so the lab has a finished student's data), and by
   tools/check-ideas.js for the Exp 7b pre-lab hazard answer. Not a check by itself (no "check-" name).
   On a second tab of the same browser context (same saved state), for every written answer box on the station:
   - before typing: the box says "Your answer should cover N key ideas." and shows no checklist rows (no idea named);
   - typing words that cover nothing: N rows of "⬜ One more idea to find", none naming an idea;
   - 💡 Hint: each tap names exactly one more idea ("💡 Think about: …"); once all N are named a tap names nothing new;
   - the named ideas are saved (after a reload they still show, and S.ideaRev holds them); the tab logs no errors.
   Accept rule (2026-12-02, Lab1A.ideas.ok; not for the 7b hazard answer, which already needs every idea):
   - a 20-character junk answer does not finish the box, and the box shows "✍️ Cover at least N key ideas" (N = half, rounded up);
   - after 💡 Hint has named every idea, the same junk answer finishes it and the note goes away;
   - with no ideas named, an answer built from sample-answer sentences that covers half the ideas (rounded up) finishes it.
   The saved state is copied first and put back afterwards, so the rest of the lab's check sees exactly what it had.
   usage:  const ideasCase=require('./ideas-case');  await ideasCase(page,{lab:'citric',url:URL,fail});   (where:'haz' = hess pre-lab) */
'use strict';
/* runs in the lab page: open the station with the written answers, without the station gates */
const OPEN=where=>{
 if(where==='haz'){render();return !!document.getElementById('preHaz')}
 S.station='disc';
 if(typeof renderDisc==='function')renderDisc();else if(typeof renderGraph==='function'){S.station='graph';renderGraph()}
 else if(typeof RENDER!=='undefined'&&RENDER.disc)RENDER.disc();
 return !!document.querySelector('#station .ideahead')};
const BOXES=()=>[...document.querySelectorAll('#station .ideahead')].map(h=>h.closest('.qbox')||h.parentElement);
const JUNK='blah blah blah blah blah blah';   /* words that match no key idea in any lab */
const JUNK20='blah blah blah blah.';           /* 20 characters, no key idea */
/* runs in the lab page: what the lab knows about one answer box (its saved key, ideas, sample, and whether it is finished) */
const META=ta=>{let m;
 if((m=/^ans(\d+)$/.exec(ta.id))&&typeof QUESTIONS==='function'){const i=+m[1],q=QUESTIONS()[i];
  return {key:'q'+i,ideas:q.ideas,sample:q.sample,ok:()=>typeof ansOK==='function'?ansOK(i):null,words:0}}
 if((m=/^tx_(.+)$/.exec(ta.id))&&typeof TX!=='undefined'){const id=m[1],d=TX[id];
  return {key:'tx_'+id,ideas:d.ideas(),sample:d.sample(),ok:()=>typeof txDone==='function'?txDone(id):null,words:typeof MIN_WORDS==='number'?MIN_WORDS:0}}
 return null};

module.exports=async function ideasCase(page,{lab,url,fail,where}){
 const tag=lab+(where==='haz'?' (pre-lab hazard)':'')+' key-idea checklist';let bad=0;const f=m=>{bad++;fail(`${tag}: ${m}`)};
 const snap=await page.evaluate(()=>JSON.stringify(Object.assign({},localStorage)));
 const p=await page.context().newPage();const errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/youtube|ytimg|net::|Failed to load resource/i.test(m.text()))errs.push(m.text())});
 await p.route(/youtube|script\.google|ytimg|googleapis/,r=>r.abort());
 try{
  await p.goto(url);await p.waitForTimeout(150);
  /* start with no ideas named (a lab's own robot may have tapped 💡 Hint already) */
  await p.evaluate(()=>{S.ideaRev={};if(typeof save==='function')save()});
  let opened;try{opened=await p.evaluate(OPEN,where)}catch(e){f('could not open the station: '+e.message);return}
  if(!opened){f('no "Your answer should cover N key ideas" line on the station');return}
  await p.waitForTimeout(80);
  const r=await p.evaluate(async([BOXES_SRC,JUNK,JUNK20,META_SRC,haz])=>{const BOXES=eval(BOXES_SRC),META=eval(META_SRC),tick=()=>new Promise(r=>setTimeout(r,30)),out=[];
   const typeIn=async(ta,v)=>{ta.value=v;ta.dispatchEvent(new Event('input',{bubbles:true}));await tick()};
   const named=box=>[...box.querySelectorAll('li')].map(li=>li.textContent).filter(t=>/Think about:/.test(t)).map(t=>t.replace(/^.*Think about:\s*/,'').trim());
   /* what the student sees around the box, minus the question itself (a prompt may name its own parts) */
   const around=box=>{const c=box.cloneNode(true);c.querySelectorAll('label,h3,textarea').forEach(e=>e.remove());return c.textContent};
   for(const box of BOXES()){const ta=box.querySelector('textarea');if(ta&&ta.value)await typeIn(ta,'')}
   const n0=BOXES().length;
   for(let b=0;b<n0;b++){let box=BOXES()[b];const o={};out.push(o);
    const m=/Your answer should cover (\d+) key idea/.exec(box.textContent);o.n=m?+m[1]:-1;
    o.rowsBefore=box.querySelectorAll('ul.ideas li').length;o.before=around(box);
    const ta=box.querySelector('textarea');o.id=ta&&ta.id;o.hasList=!!box.querySelector('ul.ideas');
    await typeIn(ta,JUNK);box=BOXES()[b];
    const qc=box.querySelector('[data-qc]');if(qc){qc.click();await tick();box=BOXES()[b]}   /* Fire Salt shows its list after Check */
    const lis=[...box.querySelectorAll('ul.ideas li')].map(l=>l.textContent);
    o.typedRows=lis.filter(t=>/One more idea to find/.test(t)).length;o.typedNamed=lis.filter(t=>!/One more idea to find|human error/.test(t)).length;
    /* the accept rule (Lab1A.ideas.ok), on this box's own saved key */
    const T=()=>document.getElementById(ta.id)||ta;   /* the live box (a finished answer can redraw the station) */
    const M=haz?null:META(ta);
    if(M){const n=M.ideas.length,need=Math.ceil(n/2),setRev=a=>{S.ideaRev=S.ideaRev||{};S.ideaRev[M.key]=a;if(typeof save==='function')save()};
     const note=()=>{const e=BOXES()[b].querySelector('.ideashort');return e?e.textContent:''};
     const pad=t=>{let x=t;while(M.words&&x.trim().split(/\s+/).length<M.words)x+=' blah';return x};
     const junk=pad(JUNK20);o.acc={n,need};
     setRev([]);await typeIn(T(),junk);o.acc.junkOK=M.ok();o.acc.junkNote=note();
     for(let k=0;k<n;k++){const hb=BOXES()[b].querySelector('button.hint');if(!hb)break;hb.click();await tick()}
     o.acc.hintOK=M.ok();o.acc.hintNote=note();
     /* half the ideas, from the sample's own sentences: the smallest set of sentences that covers exactly half (or else at least half) */
     const sen=String(M.sample||'').replace(/<[^>]+>/g,'').split(/(?<=[.!?])\s+/).filter(Boolean).slice(0,12);
     const cov=t=>M.ideas.filter(([,re])=>re.test(t)).length;let best=null;
     for(let mask=1;mask<(1<<sen.length);mask++){const t=sen.filter((_,j)=>mask>>j&1).join(' '),c=cov(t),z=t.length;
      if(c<need||t.trim().length<15)continue;const exact=c===need;if(!best||exact&&!best.exact||exact===best.exact&&(c<best.c||c===best.c&&z<best.z))best={t,c,z,exact}}
     setRev([]);if(best){await typeIn(T(),pad(best.t));o.acc.half={c:best.c,ok:M.ok(),note:note()}}else o.acc.half=null;
     setRev([])}
    await typeIn(T(),'');
    o.perTap=[];o.labels=[];
    for(let k=0;k<o.n+1;k++){box=BOXES()[b];const hb=box.querySelector('button.hint');if(!hb){o.noHint=true;break}
     hb.click();await tick();box=BOXES()[b];const nm=named(box);o.perTap.push(nm.length);if(nm.length)o.labels=nm}}
   return out},[BOXES.toString(),JUNK,JUNK20,META.toString(),where==='haz']);
  await p.goto(url);await p.waitForTimeout(150);await p.evaluate(OPEN,where);await p.waitForTimeout(80);
  const after=await p.evaluate(([BOXES_SRC])=>({rows:eval(BOXES_SRC)().map(box=>[...box.querySelectorAll('ul.ideas li')].filter(li=>/Think about:/.test(li.textContent)).length),
   saved:Object.values(S.ideaRev||{}).reduce((a,v)=>a+(Array.isArray(v)?v.length:0),0)}),[BOXES.toString()]);
  r.forEach((o,b)=>{const w=`box ${b+1} (${o.id})`;
   if(o.n<1)f(`${w}: no "Your answer should cover N key ideas" count`);
   if(o.rowsBefore)f(`${w}: ${o.rowsBefore} checklist rows before typing (should be none)`);
   if(o.typedRows!==o.n)f(`${w}: after typing, ${o.typedRows} "One more idea to find" rows, want ${o.n}`);
   if(o.typedNamed)f(`${w}: after typing words that cover nothing, ${o.typedNamed} rows name an idea`);
   if(o.noHint)f(`${w}: no 💡 Hint button`);
   const want=[...Array(Math.max(0,o.n)).keys()].map(k=>k+1).concat([o.n]);
   if(o.perTap.join()!==want.join())f(`${w}: named ideas after each Hint tap ${o.perTap.join(',')} (want ${want.join(',')}: one per tap, then none)`);
   for(const l of o.labels)if(l&&o.before.includes(l))f(`${w}: the idea "${l}" showed by the box before typing`);
   const A=o.acc;if(A){
    if(A.junkOK!==false)f(`${w}: a 20-character junk answer finished the box (ok = ${A.junkOK})`);
    if(!new RegExp('Cover at least '+A.need+' key idea').test(A.junkNote))f(`${w}: junk answer shows "${A.junkNote}", want "Cover at least ${A.need} key idea…"`);
    if(A.hintOK!==true)f(`${w}: after 💡 Hint named all ${A.n} ideas, the junk answer still does not finish (ok = ${A.hintOK})`);
    if(A.hintNote)f(`${w}: after 💡 Hint named every idea the note still shows: "${A.hintNote}"`);
    if(!A.half)f(`${w}: could not build an answer covering half the ideas from the sample answer`);
    else{if(A.half.ok!==true)f(`${w}: an answer covering ${A.half.c} of ${A.n} ideas (need ${A.need}) did not finish (ok = ${A.half.ok})`);if(A.half.note)f(`${w}: half-ideas answer still shows "${A.half.note}"`)}}
   if(o.hasList&&after.rows[b]!==o.n)f(`${w}: after a reload ${after.rows[b]} named ideas show, want ${o.n} (reveals not saved)`)});
  const total=r.reduce((a,o)=>a+Math.max(0,o.n),0);if(after.saved!==total)f(`S.ideaRev holds ${after.saved} named ideas after a reload, want ${total}`);
  if(!r.length)f('no answer boxes found');
  if(errs.length)f('page errors: '+[...new Set(errs)].slice(0,3).join(' | '));
  if(!bad)console.log(`${tag}: ${r.length} box(es) [${r.map(o=>o.n).join(', ')} ideas]: no names before typing, one idea per 💡 Hint tap, saved`+
   (where==='haz'?'':`; junk blocked, junk + every idea hinted accepted, half-idea answers accepted [${r.map(o=>o.acc&&o.acc.half?o.acc.half.c+'/'+o.n:'-').join(', ')}]`)+': OK');
 }finally{
  try{await p.evaluate(s=>{localStorage.clear();Object.entries(JSON.parse(s)).forEach(([k,v])=>localStorage.setItem(k,v))},snap)}catch(e){fail(`${tag}: could not put the saved state back: ${e.message}`)}
  await p.close()}};
