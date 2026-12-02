/* Key-idea checklist robot case (his call, 2026-12-02: "try not to give away answers if possible only hints if needed").
   Used by every tools/check-<lab>.js after its careful robots (so the lab has a finished student's data), and by
   tools/check-ideas.js for the Exp 7b pre-lab hazard answer. Not a check by itself (no "check-" name).
   On a second tab of the same browser context (same saved state), for every written answer box on the station:
   - before typing: the box says "Your answer should cover N key ideas." and shows no checklist rows (no idea named);
   - typing words that cover nothing: N rows of "⬜ One more idea to find", none naming an idea;
   - 💡 Hint: each tap names exactly one more idea ("💡 Think about: …"); once all N are named a tap names nothing new;
   - the named ideas are saved (after a reload they still show, and S.ideaRev holds them); the tab logs no errors.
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
  const r=await p.evaluate(async([BOXES_SRC,JUNK])=>{const BOXES=eval(BOXES_SRC),tick=()=>new Promise(r=>setTimeout(r,30)),out=[];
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
    await typeIn(ta,'');
    o.perTap=[];o.labels=[];
    for(let k=0;k<o.n+1;k++){box=BOXES()[b];const hb=box.querySelector('button.hint');if(!hb){o.noHint=true;break}
     hb.click();await tick();box=BOXES()[b];const nm=named(box);o.perTap.push(nm.length);if(nm.length)o.labels=nm}}
   return out},[BOXES.toString(),JUNK]);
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
   if(o.hasList&&after.rows[b]!==o.n)f(`${w}: after a reload ${after.rows[b]} named ideas show, want ${o.n} (reveals not saved)`)});
  const total=r.reduce((a,o)=>a+Math.max(0,o.n),0);if(after.saved!==total)f(`S.ideaRev holds ${after.saved} named ideas after a reload, want ${total}`);
  if(!r.length)f('no answer boxes found');
  if(errs.length)f('page errors: '+[...new Set(errs)].slice(0,3).join(' | '));
  if(!bad)console.log(`${tag}: ${r.length} box(es) [${r.map(o=>o.n).join(', ')} ideas]: no names before typing, one idea per 💡 Hint tap, saved: OK`);
 }finally{
  try{await p.evaluate(s=>{localStorage.clear();Object.entries(JSON.parse(s)).forEach(([k,v])=>localStorage.setItem(k,v))},snap)}catch(e){fail(`${tag}: could not put the saved state back: ${e.message}`)}
  await p.close()}};
