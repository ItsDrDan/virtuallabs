#!/usr/bin/env node
/* Exp 0a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - keyboard focus, the one live region, shelf names, scale and meniscus words, 320 px + text spacing, phone picture (a11y kit v1),
   - careful robots must land in a realistic band (FA26 class data: |% difference| median 4.3 % in Trial 1 and 2.2 % in Trial 4,
     pipet mass 9.933–9.971 g), every MyOpenMath range must hold, and a sloppy robot must get flagged in the technique summary.
     The careful robots are seeded students (2026-12-02): each run k draws its random numbers from a fixed seed, so the same
     students come back every time and the band can stay at the class-data values without failing on a random tail.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-techniques.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','techniques','index.html');
const RUNS=+(process.argv[2]||12);   /* careful students 0..RUNS−1 (seeded); 12 so the Trial 1 vs Trial 4 medians are not a coin toss */
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};
/* 2026-12-02: the "realistic band" lines used to fail about 1 run in 6 with unchanged code. Each careful run was a new random
   student (cylinder calibration, drop sizes, meniscus scatter), and a 2-in-100 student lands past 8 % in Trial 1 or 4 % in Trial 4.
   Now careful run k is student k: Math.random is a seeded generator (mulberry32) on pages opened with ?seed=k, and it is
   re-seeded when the robot reaches the dispensing station, so the time-based draws of the buret-basics holds (the valve loop runs
   on a 50-ms clock) cannot shift the dispensing draws. The band stays at the class-data values. 60 unseeded careful runs on
   2026-12-02 gave |% difference| medians 2.5 % (Trial 1) and 1.6 % (Trial 4), largest 7.7 % and 3.8 %: inside the band. */
const SEEDED=page=>page.addInitScript(()=>{const m=/[?&]seed=(\d+)/.exec(location.search);if(!m)return;
 let a=0;const seed=s=>{a=(Math.imul(s+1,2654435761)^0x5bd1e995)>>>0};seed(+m[1]);
 Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
 window.__reseed=k=>seed(+m[1]*1000+k)});

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp0a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0)),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const S=()=>L.S,careful=mode==='careful';
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+' B:'+S().B.st+' D:'+S().D.ph+' P:'+S().P.ph+'/'+S().P.ps+' | '+(($('obs')||{}).textContent||''));e.click();await tick()};
 const f2=v=>(Math.round(v*100)/100).toFixed(2);
 /* read a scale in the dialog: careful = eye level and the true value; sloppy = eye above, and the value it seems to be */
 const readIt=async(btn,kind,r,sloppyEye)=>{await click(btn);const eyeV=careful||!sloppyEye?0:sloppyEye;L.eye=eyeV;$('rd').value=f2(careful||!sloppyEye?r:L.apparent(kind,r));await click('rdRec');await tick();
  const m=$('rdMsg');if($('dlg').open){throw new Error('reading not accepted: '+(m?m.textContent:''))}};
 const hold=async ms=>{const h=$('hold');h.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,button:0}));await wait(ms);h.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,button:0}));await tick()};
 /* ---- station 1: pre-lab ---- */
 const P=S().pre.v;
 document.querySelectorAll('[data-pur]').forEach(x=>x.checked=+x.dataset.pur<2);await click(document.querySelector('[data-pc=pur]'));
 document.querySelector('input[name=pre_err][value="0"]').checked=true;await click(document.querySelector('[data-pc=err]'));
 $('pre_gv').value=P.vol===2?'2.000':P.vol===10?'10.00':'25.00';$('pre_gd').value='2';await click(document.querySelector('[data-pc=glass]'));
 ['6','9','11'].forEach((v,i)=>$('pre_s'+i).value=v);await click(document.querySelector('[data-pc=steps]'));
 document.querySelectorAll('[data-br]').forEach(x=>x.checked=+x.dataset.br<5);await click(document.querySelector('[data-pc=bring]'));
 if(!['pur','err','glass','steps','bring'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* supplies, then the map */
 const SUP=['bur','bc','rs','bk2','bulb','vp','erl','wb','bk50','gc10','bks'];
 if(!careful)await click(document.querySelector('[data-it=gc]'));
 for(const id of SUP)await click(document.querySelector(`[data-it=${id}]`));
 const ids={eye:'eye',ext:'ext',aid:'aid',exit:'door1',bal:'bal',hood:'hood1',drw:'drw',di:'sink1'};
 for(let i=0;i<8;i++){const t=S().map.order.find(x=>!S().map.found.includes(x));if(!careful&&i===0)await click(document.querySelector('[data-rc=b1]'));await click(document.querySelector(`[data-rc=${ids[t]}]`))}
 if(!S().map.found.length||S().map.found.length<8)throw new Error('map not done');
 /* ---- station 2: buret basics ---- */
 await click(document.querySelector('[data-go=buret]'));
 if(!careful){await click('rdC');L.eye=-2;$('rd').value=f2(L.apparent('bur',S().env.cls));await click('rdRec');L.closeDlg()}
 await readIt('rdC','bur',S().env.cls);
 await click('bClamp');
 if(!careful&&!S().B.open)await click('bCock');
 if(!careful)await click('bPour');
 if(S().B.open)await click('bCock');await click('bPour');
 await click(careful?'bFoff':'bFleave');await click(careful?'bFlush':'bNoflush');
 /* 5 single drops with the barely-open hold button (about one drop each 0.6 s) */
 while(S().B.drops<5)await hold(700);
 await click('bD1');
 /* less than one drop: hold "open a crack" for about half a drop */
 for(let k=0;k<4&&S().B.st==='half';k++)await hold(650);
 await click('bTouch');if(S().B.st!=='done')throw new Error('buret basics not done: '+S().B.st);
 /* ---- station 3: dispense 2, 4, 6, 8 mL ---- */
 if(window.__reseed)window.__reseed(3);   /* seeded careful runs: the dispensing draws do not depend on the holds' timing */
 await click(document.querySelector('[data-go=disp]'));
 const D=()=>S().D,B=()=>S().B;let guard=0,skipped=false;
 while(L.S.D.trials.filter(t=>t.ok).length<4){if(++guard>40)throw new Error('dispensing never finished: '+D().ph);
  const ph=D().ph,n=D().trials.filter(t=>t.ok).length+1,N=[2,4,6,8][n-1];
  if(ph==='level'){if(B().funnel&&careful)await click('dFoff');
   for(let k=0;k<12&&B().R>2.5;k++)await click('dAdd');if(careful&&B().funnel)await click('dFoff');
   while(B().R<1.2){L.outflow(0.2,true);}L.render();await tick();await readIt('dRead','bur',B().R,-1);continue}
  if(ph==='init'){if(!careful&&n===3&&!D().addTried)await click('dAdd');await readIt('dRead','bur',B().R,-1);continue}
  if(ph==='place'){await click('dPlace');continue}
  if(ph==='disp'){const tg=+D().trials[D().trials.length-1].ti+N;
   while(B().R<tg-0.25)L.outflow(0.1,true);L.render();await tick();
   while(B().R<tg-0.03)await click('dDrop');
   if(!careful){L.tipGrow(0.03);L.render();await tick()}
   await readIt('dRead','bur',B().R,careful?0:-1);continue}
  if(ph==='cyl'){await readIt('dRdCyl','cyl',L.cylTrue(),-1);continue}
  if(ph==='empty'){if(!careful&&!skipped&&n===2){skipped=true;await click('dNoEmpty')}else await click('dEmpty');continue}
  if(ph==='redo'){await click('dEmpty');continue}
  throw new Error('unknown phase '+ph)}
 /* ---- station 4: volumetric pipet ---- */
 await click(document.querySelector('[data-go=pip]'));
 const PP=()=>S().P,PW=0.12;
 const pipet=async(good)=>{await click('pDraw');while(PP().poff>PW*0.5)await click('pLot');
  if(good)while(PP().poff>0.008)await click('pTiny');
  if(PP().ps==='empty')return pipet(good);
  await click('pSet');if(good)await click('pWipe');await click(good?'pDrain':'pBlow')};
 if(!careful)await pipet(false);
 while(PP().ph==='prac')await pipet(true);
 for(let k=0;k<4&&!PP().done;k++){
  await click('wOn');await click('wTare');await click('wOff');
  await pipet(careful||k>0);
  await click('wOn');$('wRec').value=$('balRead').textContent.replace(' g','').replace('−','-');await click('wRecB');
  if(!PP().done)await click('wRetry')}
 if(!PP().done)throw new Error('pipet mass never in range: '+PP().att.map(a=>a.rec).join(', '));
 /* ---- station 5: calculations, typed the way MOM wants ---- */
 await click(document.querySelector('[data-go=calc]'));
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const i of [1,2,3,4])for(const f of ['vb','df','av','pd'])await typeKey(f+i);
 /* ---- station 6: discussion ---- */
 await click(document.querySelector('[data-go=disc]'));
 const v=S().calc.v;const ab=[1,2,3,4].map(i=>Math.abs(+v['pd'+i])),lo=1+ab.indexOf(Math.min(...ab)),hi=1+ab.indexOf(Math.max(...ab));const ans=[`My differences were ${v.df1}, ${v.df2}, ${v.df3} and ${v.df4} mL, so they were about the same. The cylinder should hold the same water the buret delivered, and the only difference is the reading uncertainty of each piece of glassware.`,
  `Trial ${lo} had the smallest percent difference and Trial ${hi} had the largest. The reading error is about the same size each time, so dividing it by a larger volume makes it a smaller percent.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 const ideas=[0,1].map(i=>[...document.querySelectorAll('#ideas'+i+' li')].filter(x=>x.textContent.startsWith('✅')).length);
 await click(document.querySelector('[data-go=report]'));
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 const T=S().D.trials.filter(t=>t.ok);
 return {pd:[1,2,3,4].map(i=>+v['pd'+i]),df:[1,2,3,4].map(i=>+v['df'+i]),mass:+S().P.rec,massTries:S().P.att.length,level:+S().cls.rec,cls:S().env.cls,
  mom:{t1i:+T[0].ti,chain:T.map((t,i)=>i?+t.ti-+T[i-1].tf:0),del:T.map((t,i)=>+t.tf-+t.ti-[2,4,6,8][i]),cyl:T.map(t=>+t.cy-(+t.tf-+t.ti))},
  ideas,techBad:tech.filter(t=>t.startsWith('⚠️'))};
},mode)}

/* ==== a11y checks v1 (Batch 2, 2026-11-29). Same block in every tools/check-<lab>.js; call it with the page and a fail() ====
   A.keyFocus(sel,{same})   focus a bench control, press Enter: focus must not end on <body> (same:true = must stay on that control)
   A.reflow(label)          320 px wide: no sideways scroll, then again with WCAG 1.4.12 text spacing
   A.sceneAfterTap(sel)     375 × 667 phone: put the control near the top, tap it, the #scene picture must be fully on screen
   A.quiet(ms)              nothing writes into the live region (#sr) while the student does nothing (timers, particle views)
   A.live()                 #station is not a live region; #sr exists, is visually hidden, and is outside #station */
function a11yChecks(page,fail){
 const SPACING='*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
 return {
  async keyFocus(sel,o={}){const ok=await page.evaluate(s=>{const e=document.querySelector(s);if(!e||e.disabled)return 'missing';e.focus();return document.activeElement===e?'':'no focus'},sel);
   if(ok){fail(`keyboard: ${sel} ${ok}`);return}
   await page.keyboard.press('Enter');await page.waitForTimeout(80);
   const r=await page.evaluate(s=>{const a=document.activeElement;return {body:!a||a===document.body,same:!!a&&a.matches(s),at:a?(a.id?'#'+a.id:a.tagName.toLowerCase()+(a.className?'.'+String(a.className).split(' ')[0]:'')):'none'}},sel);
   if(r.body)fail(`keyboard: focus fell to <body> after Enter on ${sel}`);else if(o.same&&!r.same)fail(`keyboard: focus moved from ${sel} to ${r.at}`);return r},
  async reflow(label){const vp=page.viewportSize();await page.setViewportSize({width:320,height:640});await page.waitForTimeout(60);
   const w1=await page.evaluate(()=>document.documentElement.scrollWidth);if(w1>321)fail(`${label}: scrolls sideways at 320 px (${w1} px)`);
   await page.evaluate(css=>{const s=document.createElement('style');s.id='a11ySpacing';s.textContent=css;document.head.append(s)},SPACING);await page.waitForTimeout(60);
   const w2=await page.evaluate(()=>document.documentElement.scrollWidth);if(w2>321)fail(`${label}: scrolls sideways at 320 px with text spacing (${w2} px)`);
   await page.evaluate(()=>document.getElementById('a11ySpacing').remove());await page.setViewportSize(vp);await page.waitForTimeout(60);return [w1,w2]},
  async sceneAfterTap(sel){const vp=page.viewportSize();await page.setViewportSize({width:375,height:667});   /* iPhone SE / 8 height: the hardest common phone */
   const ok=await page.evaluate(s=>{const e=document.querySelector(s);if(!e||e.disabled)return false;window.scrollBy(0,e.getBoundingClientRect().top-110);return true},sel);
   if(!ok){fail(`phone: no ${sel} to tap`);return}
   await page.tap(sel);await page.waitForTimeout(120);
   const r=await page.evaluate(()=>{const sc=document.querySelector('#scene');if(!sc)return null;const b=sc.getBoundingClientRect();return {top:Math.round(b.top),bottom:Math.round(b.bottom),h:innerHeight}});
   if(!r)fail(`phone: no #scene after tapping ${sel}`);else if(r.top<-1||r.bottom>r.h+1)fail(`phone: after tapping ${sel} the picture is off screen (top ${r.top}, bottom ${r.bottom}, screen ${r.h})`);
   await page.setViewportSize(vp);return r},
  async quiet(ms=2500){const n=await page.evaluate(ms=>new Promise(res=>{const sr=document.getElementById('sr');if(!sr)return res(-1);let c=0;
    const m=new MutationObserver(()=>c++);setTimeout(()=>{m.observe(sr,{childList:true,characterData:true,subtree:true});setTimeout(()=>{m.disconnect();res(c)},ms)},400)}),ms);
   if(n)fail(n<0?'live region #sr is missing':`live region #sr changed ${n} times while idle`)},
  async live(){const r=await page.evaluate(()=>{const st=document.getElementById('station'),sr=document.getElementById('sr');
    return {st:st&&st.getAttribute('aria-live'),sr:!!sr,inside:!!(sr&&st&&st.contains(sr)),shown:sr?getComputedStyle(sr).display:'',w:sr?sr.getBoundingClientRect().width:0}});
   if(r.st)fail('#station is still aria-live="'+r.st+'"');if(!r.sr)fail('no #sr live region');else{if(r.inside)fail('#sr is inside #station');if(r.shown==='none'||r.w>2)fail('#sr must be clip-hidden, not display:none / visible')}}}}
/* ==== end a11y checks v1 ==== */

/* ---------- anonymous practice stats (2026-12-01): window.ddTrack is stubbed, so nothing leaves the page ----------
   statsArm before a robot run, statsGrab after it, statsCheck at the end:
   - one out1 record per resolved pre-lab / calculation box, with the right pick (0 first try, 1 after a miss, 3 shown);
   - one record per technique-summary row, sent once (again on a second report render or a reload: nothing);
   - boxes finished before the stats existed are not sent; no record holds the name, email or a typed answer. */
const STAT_LAB='techniques',STAT_CODE='Exp 0a',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
const statStub=()=>{window.__dd=[];window.ddTrack=ev=>window.__dd.push(JSON.parse(JSON.stringify(ev)))};
async function statsArm(page){await page.evaluate(([nm,em])=>{localStorage.removeItem(VLStats.key);Object.keys(STAT_SEEN).forEach(k=>delete STAT_SEEN[k]);
 window.__dd=[];window.ddTrack=ev=>window.__dd.push(JSON.parse(JSON.stringify(ev)));VLStats.scan();S.name=nm;S.email=em;save()},[STAT_NAME,STAT_EMAIL])}
async function statsGrab(page){return page.evaluate(([nm,em])=>{const was=S.station;S.name=nm;S.email=em;S.station='report';render();const shown=S.station==='report';render();S.station=was;render();
 const typed=[];const walk=o=>{if(o==null)return;if(typeof o==='string'){if(o.length>=5&&/\d/.test(o))typed.push(o);return}if(typeof o==='object')Object.values(o).forEach(walk)};walk((S.pre||{}).a);walk((S.calc||{}).v);walk(S.ans);
 return {recs:window.__dd.slice(),boxes:VLStats.boxes(),tech:VLStats.tech(),key:KEY,state:JSON.stringify(S),shown,typed}},[STAT_NAME,STAT_EMAIL])}
function statsPrivacy(recs,typed,where,fail){const ok=new Set(['game','course','mode','topic','correct','item','pick','key','ver','slip']);
 recs.forEach(r=>{const bad=Object.keys(r).filter(k=>!ok.has(k));if(bad.length)fail(`stats ${where}: record has extra fields ${bad.join(', ')}`);
  const j=JSON.stringify(r);if(j.includes(STAT_NAME)||j.includes(STAT_EMAIL)||/Robotstudent|example\.edu/.test(j))fail(`stats ${where}: a record contains the name or email`);
  for(const v of typed||[])if(String(r.topic).includes(v)||String(r.item).includes(v))fail(`stats ${where}: a record contains a typed answer "${v}"`);
  if(r.game!=='virtuallabs'||r.course!=='1A'||r.mode!==STAT_LAB)fail(`stats ${where}: wrong game/course/mode ${j}`);
  if(!String(r.topic).startsWith(STAT_CODE+' · '))fail(`stats ${where}: topic does not start with "${STAT_CODE} · ": ${r.topic}`);
  if(String(r.item).length>40)fail(`stats ${where}: item longer than 40 characters: ${r.item}`)})}
async function statsCheck(browser,run,errs,fail){let f0=0;const ff=m=>{f0++;fail(m)};
 /* 1. the robot run */
 if(!run)ff('stats: no robot run was captured');else{
  const box=run.recs.filter(r=>!/\.tech\./.test(r.item)),tech=run.recs.filter(r=>/\.tech\./.test(r.item)),done=run.boxes.filter(b=>b.ok);
  if(!run.shown)ff('stats: the report station did not open after the robot run');
  for(const b of done){const m=box.filter(r=>r.item===STAT_LAB+'.'+b.k);if(m.length!==1){ff(`stats: box ${b.k} sent ${m.length} records`);continue}const r=m[0];
   const want=b.as?3:STAT_LAB==='firesalt'?r.pick:b.n>0?1:0;if(r.pick!==want||r.ver!=='out1'||r.key!==0||r.correct!==(r.pick===0))ff(`stats: box ${b.k} pick ${r.pick} (want ${want}) ${JSON.stringify(r)}`)}
  if(box.length!==done.length)ff(`stats: ${box.length} box records for ${done.length} resolved boxes`);
  const ti=run.tech.map(t=>STAT_LAB+'.tech.'+t.k);if(new Set(ti).size!==ti.length)ff('stats: two technique rows share an id: '+ti.join(', '));
  if(tech.length!==run.tech.length)ff(`stats: ${tech.length} technique records for ${run.tech.length} rows`);
  for(const t of run.tech){const m=tech.filter(r=>r.item===STAT_LAB+'.tech.'+t.k);if(m.length!==1||m[0].correct!==t.ok||m[0].topic!==STAT_CODE+' · Technique: '+t.n)ff(`stats: technique row ${t.k}: ${JSON.stringify(m)}`)}
  if(tech.some(r=>'pick' in r||'ver' in r))ff('stats: technique records carry a pick or ver');
  statsPrivacy(run.recs,run.typed,'robot run',ff);
  const pk=[0,1,3].map(p=>box.filter(r=>r.pick===p).length);
  console.log(`stats, robot run: ${box.length} box records (pick 0/1/3: ${pk.join('/')}), ${tech.length} technique rows (${tech.filter(r=>r.correct).length} ✅) sent once`)}
 /* 2. a fresh device: the real Show answer button, each pick, nothing twice, old work not sent, technique rows once across a reload */
 const ctx=await browser.newContext({viewport:{width:375,height:812}});await ctx.addInitScript(statStub);await ctx.route(/youtube|script\.google|ytimg/,r=>r.abort());
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push('stats page: '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('stats page: '+m.text())});
 await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.goto(URL);await p.waitForTimeout(150);
 const n0=await p.evaluate(()=>window.__dd.length);if(n0)ff(`stats: ${n0} records sent on a fresh load`);
 const ui=await p.evaluate(async lab=>{const tick=()=>new Promise(r=>setTimeout(r,20));
  if(lab==='firesalt'){const id='LiCl';for(let i=0;i<3;i++){document.getElementById('mm_'+id).value='1.00';document.getElementById('g_'+id).value='1.00';document.querySelector(`[data-chk="${id}"]`).click();await tick()}
   const b=document.querySelector(`[data-show="${id}"]`);if(!b)return {err:'no Show answer after 3 wrong checks'};b.click();await tick();return {ids:['mm.'+id,'g.'+id],recs:window.__dd.slice()}}
  let id=null;for(const b of document.querySelectorAll('[data-pc]')){const e=document.getElementById('pre_'+b.dataset.pc);if(e&&e.tagName==='INPUT'&&!/radio|checkbox/.test(e.type)){id=b.dataset.pc;break}}
  if(!id)return {skip:true};
  for(let i=0;i<3;i++){const e=document.getElementById('pre_'+id);e.value='123456789';e.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector(`[data-pc="${id}"]`).click();await tick();
   if(window.__dd.length)return {err:'a record was sent for a wrong answer'}}
  const b=document.querySelector(`[data-ps="${id}"]`);if(!b)return {err:'no Show answer after 3 wrong checks on pre_'+id};b.click();await tick();return {ids:['pre.'+id],recs:window.__dd.slice()}},STAT_LAB);
 if(ui.err)ff('stats, Show answer: '+ui.err);else if(ui.skip)console.log('stats: no number box in the pre-lab, Show answer covered by the state test only');
 else{for(const k of ui.ids){const m=ui.recs.filter(r=>r.item===STAT_LAB+'.'+k);if(m.length!==1||m[0].pick!==3||m[0].correct!==false)ff(`stats, Show answer: ${k} → ${JSON.stringify(m)}`)}
  if(ui.recs.length!==ui.ids.length)ff(`stats, Show answer: ${ui.recs.length} records for ${ui.ids.length} boxes`)}
 const unit=await p.evaluate(lab=>{window.__dd.length=0;S.name='Zed Q. Robotstudent';S.email='zed.robot@example.edu';
  const setBox=(k,o)=>{if(lab==='firesalt'){if(k==='dq4'){Object.assign(S.dq4,{tries:o.n,ok:!!o.ok,as:!!o.as});return}const [f,id]=k.split('.');
    if(f==='mm'||f==='g'){const s=S.sol[id]=S.sol[id]||{};s.tries=o.n;s[f+'OK']=!!o.ok;s[f+'As']=!!o.as;return}const c=S.calc[id]=S.calc[id]||{ok:{},as:{}};c.tries=o.n;c.ok[f]=!!o.ok;c.as[f]=!!o.as;return}
   const pre=k.startsWith('pre.'),id=pre?k.slice(4):k,P=pre?S.pre:S.calc;['ok','as','tries'].forEach(m=>P[m]=P[m]||{});P.tries[id]=o.n;P.ok[id]=!!o.ok;if(o.as)P.as[id]=true;else delete P.as[id]};
  const open=VLStats.boxes().filter(b=>!b.ok).map(b=>b.k),pre=open.filter(k=>/^pre\./.test(k)),calc=open.filter(k=>!/^pre\./.test(k));
  const [b0,b1,b2]=lab==='firesalt'?['mm.NaCl','nu.KCl','dq4']:(()=>{const b1=pre[0]||calc[1],r=[...calc,...pre].filter(k=>k!==b1);return [r[0],b1,r[1]]})();const want={};
  if(lab==='firesalt'){setBox('mm.NaCl',{n:0});save();setBox('mm.NaCl',{n:1,ok:true});want['mm.NaCl']=0}   /* solved in the same check that counted a try for the wrong grams box */
  else{setBox(b0,{n:0,ok:true});want[b0]=0}save();
  setBox(b1,{n:2});save();setBox(b1,{n:2,ok:true});save();want[b1]=1;
  setBox(b2,{n:3});save();setBox(b2,{n:3,ok:true,as:true});save();want[b2]=3;
  save();save();return {want,recs:window.__dd.slice()}},STAT_LAB);
 for(const [k,w] of Object.entries(unit.want)){const m=unit.recs.filter(r=>r.item===STAT_LAB+'.'+k);if(m.length!==1||m[0].pick!==w||m[0].correct!==(w===0)||m[0].ver!=='out1')ff(`stats, picks: ${k} want pick ${w}, got ${JSON.stringify(m)}`)}
 if(unit.recs.length!==3)ff(`stats, picks: ${unit.recs.length} records for 3 resolved boxes (saved 3 more times)`);
 statsPrivacy(unit.recs,[],'pick test',ff);
 let tOK='';if(run){
  await p.evaluate(([k,s,sk])=>{localStorage.setItem(k,s);localStorage.removeItem(sk)},[run.key,run.state,await p.evaluate(()=>VLStats.key)]);await p.goto(URL);await p.waitForTimeout(150);
  const b=await p.evaluate(()=>{save();save();return window.__dd.filter(r=>!/\.tech\./.test(r.item)).length});if(b)ff(`stats: ${b} records sent for work finished before the stats code (should be marked sent, not sent)`);
  const t=await p.evaluate(()=>{const nt=()=>window.__dd.filter(r=>/\.tech\./.test(r.item)).length;S.station='report';render();const a=nt();render();return [a,nt(),VLStats.tech().length]});
  if(t[0]!==t[2]||t[1]!==t[0])ff(`stats: technique rows: first report ${t[0]}, second ${t[1]}, rows ${t[2]}`);
  await p.goto(URL);await p.waitForTimeout(150);const t2=await p.evaluate(()=>{S.station='report';render();return window.__dd.length});if(t2)ff(`stats: ${t2} records sent again after a reload`);
  tOK=`, ${t[2]} technique rows once (none again after a reload), old work not sent`}
 await ctx.close();
 console.log(`stats, fresh device: Show answer → pick 3${ui.skip?' (state only)':''}, picks 0/1/3, nothing twice${tOK}, no name/email/typed answer${f0?': see FAIL lines':' OK'}`)}
(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 await SEEDED(page);
 const fresh=async seed=>{const q=seed==null?'?reset=1':'?reset=1&seed='+seed;await page.goto(URL+q);await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+q);await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 {const a=await page.evaluate(()=>Exp0a.S.env.cls);await page.evaluate(()=>Exp0a.save());await page.goto(URL);const b=await page.evaluate(()=>Exp0a.S.env.cls);await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath});
  if(a!==b)fail(`classroom buret level changed on reload (${a} → ${b})`);else console.log('classroom buret level',a,'mL survives a reload')}
 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const set=src=>js(src=>{const S=Exp0a.S;(new Function('S',src))(S);Exp0a.render()},src);
  const lab=sel=>js(s=>{const e=document.querySelector(s);return e?e.getAttribute('aria-label')||'':''},sel);
  /* what a screen reader hears: the #sr text, or the status line when focus moved onto it (the kit then skips the #sr copy) */
  const srNow=()=>js(()=>new Promise(r=>setTimeout(()=>{const a=document.activeElement;r(((document.getElementById('sr')||{}).textContent||'')+(a&&a.id==='obs'?' '+a.textContent:''))},200)));
  const neutral=(l,where)=>{const m=l.split(/meniscus/)[1];if(!m)fail(where+': no meniscus words in "'+l+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+l+'"')};
  /* the scale words must name the marks and, read back, give the same reading as the picture (to 0.01 mL) */
  const TEN={one:1,two:2,three:3,four:4,six:6,seven:7,eight:8,nine:9};
  const wordsVal=l=>{let m=l.match(/between the (\d+\.\d) and (\d+\.\d) mL marks, about (halfway|(\w+) tenths? of the way)/);if(m)return +m[1]+(m[3]==='halfway'?5:TEN[m[4]])/100;m=l.match(/right on the (\d+\.\d) mL mark/);return m?+m[1]:NaN};
  const scaleOK=(l,want,where)=>{const v=wordsVal(l);if(!(Math.abs(v-want)<0.0051))fail(`${where}: the close-up words say ${v} but the picture shows ${want.toFixed(3)}: "${l}"`);if(/\d\.\d\d/.test(l))fail(where+': the close-up words give the 2-decimal reading away: "'+l+'"')};
  await js(()=>{Exp0a.S.tours={prelab:1,sup:1,map:1,buretC:1,buret:1,disp:1,pip:1,calc:1,disc:1,report:1};Exp0a.render()});
  await A.keyFocus('[data-pc="glass"]',{same:true});          /* Check with empty boxes: stays on that Check */
  const inv=await js(()=>{const e=document.getElementById('pre_gv');return e.getAttribute('aria-invalid')+'/'+e.getAttribute('aria-describedby')});if(inv!=='true/pfb_glass')fail('wrong pre-lab answer: box is not aria-invalid + described by its feedback ('+inv+')');
  const chk=await js(()=>[...document.querySelectorAll('[data-pc]')].map(b=>b.getAttribute('aria-label')));if(new Set(chk).size!==chk.length||chk.some(x=>!/^Check: /.test(x||'')))fail('pre-lab Check buttons are not uniquely named: '+chk.join(' | '));
  await A.keyFocus('[data-m="start"]',{same:true});            /* station nav */
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  await A.reflow('pre-lab');
  /* supplies: every shelf button is named by its look, never by its name (#4) */
  await set("['pur','err','glass','steps','bring'].forEach(k=>S.pre.ok[k]=true)");
  const shelf=await js(()=>[...document.querySelectorAll('.itm')].map(b=>{const c=b.cloneNode(true);c.querySelectorAll('[aria-hidden="true"]').forEach(x=>x.remove());return c.textContent.replace(/\s+/g,' ').trim()}));
  const names=await js(()=>[...document.querySelectorAll('.itm')].map(b=>b.dataset.it));
  if(shelf.length<20)fail('shelf has only '+shelf.length+' items');
  shelf.forEach((l,i)=>{if(!/^Item \d+: \S.{12,}/.test(l))fail(`shelf item ${names[i]} is not named by its look: "${l}"`);if(/buret|pipet|beaker|cylinder|erlenmeyer|thermometer|test tube|funnel|tongs|scoopula|burner|watch glass|ring stand|clamp/i.test(l))fail(`shelf item ${names[i]} gives its name away: "${l}"`)});
  if(new Set(shelf.map(l=>l.replace(/^Item \d+: /,''))).size!==shelf.length)fail('two shelf items have the same description');
  await A.keyFocus('[data-it="tt"]',{same:true});if(!/test tube|not on/i.test(await srNow()))fail('a wrong shelf pick was not announced');
  await A.keyFocus('[data-it="bur"]',{same:true});if(!/buret/i.test(await srNow()))fail('a right shelf pick was not announced');
  await A.reflow('supplies');
  /* map */
  await set("S.sup.got=['bur','bc','rs','bk2','bulb','vp','erl','wb','bk50','gc10','bks']");
  await A.keyFocus('[data-rc="b1"]',{same:true});await A.reflow('lab map');
  /* classroom buret: the reader dialog is named, the eye buttons keep focus, the close-up says where the meniscus is (#1, #10) */
  await set("S.map.found=['eye','ext','aid','exit','bal','hood','drw','di'];S.station='buret';S.B.st='class';S.cls.ok=false");
  await A.reflow('classroom buret');await A.sceneAfterTap('#rdC');await js(()=>Exp0a.closeDlg());
  await js(()=>document.getElementById('rdC').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const dn=await js(()=>{const d=document.getElementById('dlg'),h=document.getElementById(d.getAttribute('aria-labelledby')||'-');return {open:d.open,name:h?h.textContent:'',inDlg:d.contains(document.activeElement)}});
  if(!dn.open||!/classroom buret/i.test(dn.name)||!dn.inDlg)fail('reader dialog: open '+dn.open+', name "'+dn.name+'", focus inside '+dn.inDlg);
  await js(()=>{document.getElementById('eyeUp').focus()});
  for(let i=0;i<3;i++){await page.keyboard.press('Enter');await page.waitForTimeout(40)}
  const eyeF=await js(()=>({id:document.activeElement.id,eye:Exp0a.eye}));if(eyeF.id!=='eyeUp'||eyeF.eye!==-2)fail(`reader: 3 × Enter on ▲ Raise eye should keep focus there and raise the eye to the top (focus ${eyeF.id}, eye ${eyeF.eye})`);
  await js(()=>document.getElementById('eyeDn').focus());await page.keyboard.press('Enter');await page.keyboard.press('Enter');await page.waitForTimeout(250);
  const lvl=await js(()=>({l:document.querySelector('#rdSvg svg').getAttribute('aria-label'),r:Exp0a.S.env.cls,eye:Exp0a.eye,id:document.activeElement.id,sr:document.getElementById('sr').textContent}));
  if(lvl.eye!==0||lvl.id!=='eyeDn')fail('reader: ▼ Lower eye did not keep focus / reach eye level');
  if(!/flat/.test(lvl.l))fail('reader: at eye level the close-up should say the lines look flat: "'+lvl.l+'"');scaleOK(lvl.l,lvl.r,'classroom buret close-up');
  if(!/meniscus/.test(lvl.sr))fail('reader: moving the eye did not announce the new view: "'+lvl.sr+'"');
  const par=await js(()=>{Exp0a.eye=2;document.getElementById('eyeUp').click();return {l:document.querySelector('#rdSvg svg').getAttribute('aria-label'),a:Exp0a.apparent('bur',Exp0a.S.env.cls)}});
  scaleOK(par.l,par.a,'classroom buret close-up, eye below');
  await js(()=>document.getElementById('dlgX').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.id);if(back!=='rdC')fail('closing the reader should put focus back on the Read button, not '+(back||'<body>'));
  /* record the reading with the keyboard: the station redraws and focus must not fall to <body> */
  await page.keyboard.press('Enter');await page.waitForTimeout(80);await js(()=>{Exp0a.eye=0;document.getElementById('rd').value=(Math.round(Exp0a.S.env.cls*100)/100).toFixed(2);document.getElementById('rd').focus()});
  await page.keyboard.press('Enter');await page.waitForTimeout(150);
  const afterRec=await js(()=>({body:document.activeElement===document.body,st:Exp0a.S.B.st}));if(afterRec.st!=='clamp')fail('keyboard record of the classroom buret did not pass');else if(afterRec.body)fail('after recording the classroom buret, focus fell to <body>');
  /* buret bench: steps, keyboard, phone picture */
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  await A.keyFocus('#bClamp');await A.reflow('buret bench');
  await A.sceneAfterTap('#bCock');await A.keyFocus('#bCock',{same:true});
  await set("S.B.open=false;S.B.st='drop';S.B.R=1.2;S.B.bubble=0;S.B.flushed=true;S.B.under='erl';S.B.drops=0");
  const bl=await lab('#scene');if(!/between the 1 and 2 mL lines/.test(bl))fail('buret picture does not say where the level is: "'+bl+'"');
  await A.keyFocus('#hold',{same:true});if(!/Drops in a row/.test(await srNow()))fail('hold button release was not announced');
  await js(()=>document.getElementById('valve').focus());for(let i=0;i<20;i++)await page.keyboard.press('ArrowRight');
  const vl=await js(()=>({id:document.activeElement.id,live:!!document.querySelector('#vtx[aria-live],#live[aria-live]')}));if(vl.id!=='valve')fail('the stopcock slider lost focus while turning it');if(vl.live)fail('the stopcock text / drop count is still a live region');
  await A.quiet(2000);                                         /* the stopcock is dripping: timers redraw, nothing is read out */
  for(let i=0;i<20;i++)await page.keyboard.press('ArrowLeft');await page.waitForTimeout(120);
  const vc=await js(()=>({id:document.activeElement.id,sr:document.getElementById('sr').textContent}));if(vc.id!=='valve')fail('closing the stopcock with the keyboard lost focus ('+vc.id+')');if(!/Stopcock closed/.test(vc.sr))fail('closing the stopcock was not announced');
  await A.sceneAfterTap('#hold');await A.reflow('drop bench');
  /* dispensing: drops announce the level; the cylinder close-up says where the meniscus is */
  await set("S.B.st='done';S.station='disp';S.D.ph='disp';S.D.trials=[{n:1,ti:'1.20',Ri:1.2,tf:'',cy:'',par:[],flags:[]}];S.B.R=1.2;S.B.under='cyl';S.D.cyl={v:0,wet:false,under:true};S.B.funnel=false");
  await A.keyFocus('#dDrop',{same:true});if(!/drop went into the cylinder.*mL lines/.test(await srNow()))fail('Add 1 drop did not announce the level');
  for(let i=0;i<3;i++)await A.sceneAfterTap('#dDrop');await A.reflow('dispensing bench');
  const cy=await js(()=>{Exp0a.openReader({kind:'cyl',r:3.468,eye:0,title:'Test',rec:'Record',onRecord:()=>({})});const l=document.querySelector('#rdSvg svg').getAttribute('aria-label');Exp0a.closeDlg();return l});scaleOK(cy,3.468,'cylinder close-up');
  const cy2=await js(()=>{Exp0a.openReader({kind:'bur',r:7.5,eye:0,title:'Test',rec:'Record',onRecord:()=>({})});const l=document.querySelector('#rdSvg svg').getAttribute('aria-label');Exp0a.closeDlg();return l});scaleOK(cy2,7.5,'buret close-up on a mark');
  /* pipet: the neck close-up says where the meniscus is, with no digits and no verdict (#2) */
  await set("S.D.trials=[1,2,3,4].map(n=>({n,ti:'1.00',tf:'3.00',cy:'2.00',par:[],flags:[],ok:true}));S.station='pip';S.P.done=false;S.P.ph='pipW';S.P.ps='above';S.P.poff=0.1");
  neutral(await lab('svg.pipzoom'),'pipet close-up');neutral(await lab('#scene'),'pipet scene');
  await A.keyFocus('#pTiny',{same:true});if(!/meniscus/.test(await srNow()))fail('Let out a tiny bit did not announce the meniscus');
  await set("S.P.poff=0.0005");if(!/touching the line/.test(await lab('svg.pipzoom')))fail('pipet on the line should say "touching the line"');
  await set("S.P.poff=0.1");await A.sceneAfterTap('#pLot');await A.reflow('pipet bench');
  await set("S.P.ps='set';S.P.poff=0.05");if(/filled to the line|on the line/.test(await lab('#scene')))fail('pipet scene gives a verdict after "The meniscus is on the line": "'+(await lab('#scene'))+'"');
  /* Batch 5: on a phone the sticky picture must not cover the bench buttons when a bench opens (it used to cover the stopcock,
     Hold and Read on 375 × 667). Open each bench from the station buttons, the way a student does. */
  {const vp=page.viewportSize();await page.setViewportSize({width:375,height:667});
   for(const [name,src,st,ids] of [['buret drops',"S.B.st='drop';S.B.R=1.2;S.B.bubble=0;S.B.flushed=true;S.B.under='erl';S.B.drops=0",'buret','#valve,#hold,#bD1'],
     ['dispensing',"S.B.st='done';S.D.ph='disp';S.D.trials=[{n:1,ti:'1.20',Ri:1.2,tf:'',cy:'',par:[],flags:[]}];S.B.R=1.2;S.B.under='cyl';S.D.cyl={v:0,wet:false,under:true};S.B.funnel=false",'disp','#valve,#hold,#dDrop,#dRead'],
     ['level',"S.D.ph='level';S.D.trials=[];S.B.R=0.3;S.B.under='waste'",'disp','#dAdd,#valve,#dRead']]){
    await set(src+";S.station='pip'");await js(()=>window.scrollTo(0,0));await js(st=>document.querySelector(`[data-m="${st}"]`).click(),st);await page.waitForTimeout(120);
    const cov=await js(ids=>{const sc=document.querySelector('.scenecol').getBoundingClientRect();return [...document.querySelectorAll(ids)].filter(e=>{const r=e.getBoundingClientRect();return r.height&&(r.bottom>sc.top+1||r.top<0)}).map(e=>e.id)},ids);
    if(cov.length)fail(`phone 375 × 667, ${name}: the sticky picture covers (or the page hides) `+cov.join(', '))}
   await page.setViewportSize(vp)}
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const tb=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!tb)fail(`tour focus: in tour ${inTour}, back on the Tour button ${tb}`);
  console.log(`a11y: keyboard focus, live region, shelf names, scale + meniscus words, reader dialog, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh(0);
 /* 2. axe + no sideways scroll on every station, plus the reader dialog, from a finished lab (careful student 0) */
 const r0=await robot(page,'careful');
 const axeRun=async label=>{const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${label}: ${res.join('; ')}`);const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${label} scrolls sideways at 375 px (${wide} px)`)};
 for(const s of ['start','buret','disp','pip','calc','disc','report']){
  await page.evaluate(s=>{Exp0a.S.station=s;Exp0a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await axeRun(s);
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,s+'.png'),fullPage:true})}
 /* stations mid-way: pre-lab, supplies, classroom buret, dispensing, pipet bench */
 for(const [label,fn] of [['pre-lab',S=>{S.station='start';S.pre.ok={}}],['supplies',S=>{S.station='start';S.sup.got=[]}],['classroom buret',S=>{S.station='buret';S.B.st='class';S.cls.ok=false}],
  ['dispensing',S=>{S.station='disp';S.D.trials=S.D.trials.slice(0,1);S.D.trials[0].ok=true;S.D.ph='disp';S.D.trials.push({n:2,ti:S.D.trials[0].tf,tf:'',cy:'',par:[],flags:[]});S.B.under='cyl'}],
  ['pipet',S=>{S.station='pip';S.P.done=false;S.P.ph='pipW';S.P.ps='above';S.P.poff=0.1}]]){
  await page.evaluate(src=>{const S=JSON.parse(localStorage.getItem('techniquesLab.v1'));(new Function('S',src))(S);Exp0a.S=S;Exp0a.render()},'('+fn.toString()+')(S)');await page.waitForTimeout(120);await axeRun(label);
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,label.replace(/ /g,'-')+'.png'),fullPage:false})}
 await page.evaluate(()=>{Exp0a.S.station='disp';Exp0a.render();Exp0a.openReader({kind:'bur',r:3.47,title:'Test',rec:'Record',onRecord:()=>{}})});await page.waitForTimeout(100);await axeRun('reader dialog');await page.evaluate(()=>Exp0a.closeDlg());
 console.log('axe + 375 px: checked 7 stations, 5 mid-way views and the reader');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh(i);runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'techniques',url:URL,fail});
 const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length/2)]};
 const ap=k=>runs.map(r=>Math.abs(r.pd[k]));
 console.log('careful |% diff| T1..T4 medians:',[0,1,2,3].map(k=>med(ap(k)).toFixed(2)).join(', '),'| differences T1..T4 medians:',[0,1,2,3].map(k=>med(runs.map(r=>r.df[k])).toFixed(2)).join(', '),'| masses:',runs.map(r=>r.mass.toFixed(4)).join(', '));
 console.log('careful students 0..'+(runs.length-1)+' (seeded), % diff T1 / T4:',runs.map(r=>r.pd[0]+' / '+r.pd[3]).join(', '));
 runs.forEach((r,j)=>{
  if(Math.abs(r.pd[0])>8)fail(`careful run ${j}: Trial 1 % difference ${r.pd[0]} is outside a realistic band (≤ 8 %)`);
  if(Math.abs(r.pd[3])>4)fail(`careful run ${j}: Trial 4 % difference ${r.pd[3]} is outside a realistic band (≤ 4 %)`);
  if(r.mass<9.93||r.mass>10)fail(`careful run ${j}: pipet mass ${r.mass} outside 9.9300–10.0000 g`);if(r.massTries!==1)fail(`careful run ${j}: needed ${r.massTries} weighings`);
  if(!(r.cls>=3&&r.cls<=8))fail(`careful run ${j}: classroom buret level ${r.cls} is outside 3–8 mL`);
  if(Math.abs(r.level-r.cls)>0.03)fail(`careful run ${j}: classroom buret recorded ${r.level} but this student's level is ${r.cls}`);
  const m=r.mom;if(!(m.t1i>=0.5&&m.t1i<=3))fail(`careful run ${j}: Trial 1 initial ${m.t1i} outside 0.5–3 mL`);
  if(m.chain.some(x=>x<-0.005||x>1.0))fail(`careful run ${j}: initial ≠ previous final (MOM allows 0 to +1.0 mL): ${m.chain}`);
  if(m.del.some(x=>Math.abs(x)>0.2))fail(`careful run ${j}: a trial is outside target ± 0.2 mL: ${m.del}`);
  if(m.cyl.some(x=>Math.abs(x)>0.5))fail(`careful run ${j}: cylinder differs from the buret by more than 0.5 mL: ${m.cyl}`);
  if(r.ideas.some((n,i)=>n<4))fail(`careful run ${j}: model answers hit only ${r.ideas} key ideas`);
  if(r.techBad.length)fail(`careful run ${j} flagged: `+r.techBad.join(' / '))});
 if(runs.length>=4&&new Set(runs.map(r=>r.cls)).size<3)fail('classroom buret level is not different per student: '+runs.map(r=>r.cls).join(', '));
 if(new Set(runs.map(r=>r.pd.join())).size<Math.min(3,runs.length))fail('careful robots all got the same answers (no scatter)');
 if(runs.length>=6&&med(ap(3))>med(ap(0))+0.5)fail('Trial 4 % differences are not smaller than Trial 1 (the conclusion question expects it)');
 /* 4. sloppy robot */
 await fresh();await statsArm(page);const s=await robot(page,'sloppy');console.log('sloppy: % diff',s.pd.join(', '),'| mass',s.mass,'after',s.massTries,'weighings |',s.techBad.length+' habits flagged');
 var statRun=await statsGrab(page);
 if(s.techBad.length<7)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 /* 5. Batch 4: 📜 Credits & license card in the Sources panel, license line on every PDF, license metadata */
 {const lic=await page.evaluate(async()=>{const $=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));const out={};
   const c=$('licCard');out.card=!!c&&$('srcBody').contains(c)&&/📜 Credits & license/.test(c.textContent);
   out.link=!!c&&[...c.querySelectorAll('a')].some(a=>a.getAttribute('href')==='../credits.html');out.cc=!!c&&/CC BY 4\.0/.test(c.textContent);
   out.meta=!!document.querySelector('meta[name=author]')&&!!document.querySelector('meta[name=description]')&&!!document.querySelector('link[rel=license]');
   const keep=window.print;window.print=()=>{};out.pdf=[];
   for(const id of ['pData','pCalc']){const b=$(id);if(!b){out.pdf.push(id+' missing');continue}$('report').innerHTML='';b.click();await tick();const h=$('report').innerHTML;
    if(!/CC BY 4\.0/.test(h)||!/virtuallabs\/credits\.html/.test(h))out.pdf.push(id+' has no license line')}
   window.print=keep;$('report').innerHTML='';return out});
  if(!lic.card)fail('no 📜 Credits & license card in the Sources panel');if(!lic.link)fail('Credits card does not link to ../credits.html');if(!lic.cc)fail('Credits card does not name CC BY 4.0');
  if(!lic.meta)fail('author / description / license metadata missing');if(lic.pdf.length)fail('PDFs: '+lic.pdf.join(', '));
  if(lic.card&&lic.link&&lic.cc&&lic.meta&&!lic.pdf.length)console.log('credits card, ../credits.html link, metadata, CC BY 4.0 line on both PDFs: OK')}
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp0a;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* student-eye fix 2026-12-02 (blocker): a Trial 1 redo goes back to the fill step (add water is there), and a Trial 4 redo with too
    little water left refills for that trial only: the three good trials are kept and the lab finishes */
 {const p=await browser.newPage({viewport:{width:375,height:812}});p.on('pageerror',e=>errs.push('redo page: '+e.message));
  await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.goto(URL);await p.waitForTimeout(100);
  const r=await p.evaluate(async()=>{const L=window.Exp0a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,30)),S=L.S,f2=v=>(Math.round(v*100)/100).toFixed(2);
   try{['pur','err','glass','steps','bring'].forEach(k=>S.pre.ok[k]=true);S.B.st='done';S.tours=Object.assign(S.tours||{},{disp:1});S.station='disp';L.render();await tick();
    const read=async(btn,r)=>{if(!$(btn))throw new Error('no '+btn+' at '+S.D.ph);$(btn).click();await tick();L.eye=0;$('rd').value=f2(r);$('rdRec').click();await tick();const open=$('dlg').open,m=($('rdMsg')||{}).textContent;if(open)L.closeDlg();L.render();await tick();if(open)throw new Error('reading refused at '+S.D.ph+': '+m)};
    const trial=async(N,over)=>{const D=S.D,B=S.B;
     if(D.ph==='level'){if(!$('dAdd'))throw new Error('fill step without an add-water button');while(B.R>2.5){$('dAdd').click();await tick();if(B.funnel){$('dFoff').click();await tick()}}if(B.funnel){$('dFoff').click();await tick()}while(B.R<1.2)L.outflow(0.2,true);L.render();await tick()}
     await read('dRead',B.R);$('dPlace').click();await tick();const tg=+D.trials[D.trials.length-1].ti+N+over;while(B.R<tg)L.outflow(0.05,true);L.render();await tick();await read('dRead',B.R);
     if(D.ph==='cyl'){await read('dRdCyl',L.cylTrue());if($('dEmpty')){$('dEmpty').click();await tick()}}};
    await trial(2,0.9);if(S.D.ph!=='redo')throw new Error('Trial 1 overshoot did not ask for a redo');$('dEmpty').click();await tick();
    if(S.D.ph!=='level'||!$('dAdd'))throw new Error('Trial 1 redo: no way to add water (phase '+S.D.ph+')');
    const now1=(document.querySelector('#station .steps li.now')||{}).textContent||'';if(/cylinder/i.test(now1))throw new Error('▶ step after a redo: '+now1);
    await trial(2,0);await trial(4,0);await trial(6,0);await trial(8,1.6);if(S.D.ph!=='redo')throw new Error('Trial 4 overshoot did not ask for a redo');
    $('dEmpty').click();await tick();const kept=S.D.trials.filter(t=>t.ok).length;if(kept!==3)throw new Error('Trial 4 redo kept '+kept+' good trials, not 3');
    await trial(8,0);return {good:S.D.trials.filter(t=>t.ok).length}}catch(e){return {err:e.message}}});
  if(r.err||r.good!==4)fail('student-eye redo paths: '+(r.err||'finished with '+r.good+' good trials'));else console.log('student-eye: Trial 1 redo → fill step with add water; Trial 4 redo refills and keeps the 3 good trials: OK');
  await p.close()}
 await statsCheck(browser,statRun,errs,fail);
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 0a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
