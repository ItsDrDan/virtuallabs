#!/usr/bin/env node
/* Exp 8a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station (and the lamp bench, the sketch and the lamp list) must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - keyboard focus, one live region, hairline words, 320 px reflow (+ text spacing), picture on screen after phone taps (a11y kit v1),
   - careful robots must land in a realistic band and inside MyOpenMath's data windows; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-spectra.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','spectra','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode,stopAt){return page.evaluate(async([mode,stopAt])=>{
 const L=window.Exp8a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+L.S.station+' '+L.S.cur+': '+($('obs')||{}).textContent);e.click();await tick()};
 const S=()=>L.S,careful=mode==='careful',q=s=>document.querySelector(s);
 const opt=async t=>{const b=[...document.querySelectorAll('[data-op]')].find(x=>x.textContent.includes(t));if(!b)throw new Error('no option "'+t+'" at '+L.S.station+' '+L.S.cur+': '+$('station').textContent.slice(0,200));await click(b)};
 const go=async(st,cur)=>{L.S.station=st;if(cur!==undefined)L.S.cur=cur;L.render();await tick()};
 /* pre-lab */
 const P=S().pre.v;for(const s of ['[data-p1="0"]','[data-p1="1"]','[data-p2="0"]','[data-p2="2"]','[data-p2="3"]'])await click(q(s));
 const pu=$('prePur');pu.value='The purpose of Exp 8a is to analyze the light emitted by elements and to determine the Rydberg constant using a simple spectroscope and a calibration graph.';pu.dispatchEvent(new Event('input'));await tick();
 await click(q('[data-pc=pur]'));
 $('pre_haz').value='true';await click(q('[data-pc=haz]'));$('pre_r2').value='1';await click(q('[data-pc=r2]'));
 for(const k of ['wl','fr']){['Red','Blue-Green','Violet'].forEach((c,i)=>{$('pre_'+k+i).value=c});await click(q(`[data-pc=${k}]`))}
 await click(q(`[data-pen="${P.en}"]`));await click(q('[data-pc=en]'));await click(q('[data-psp="3"]'));await click(q('[data-pc=sp]'));await click(q(`[data-ptr="${P.tr}"]`));await click(q('[data-pc=tr]'));
 if(!['pur','haz','r2','wl','fr','en','sp','tr'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* one lamp */
 const E=()=>S().env;
 async function doLamp(id){const l=()=>S().lamps[id];
  if(!careful&&id==='Hg')await opt('Straighten the glowing tube');
  await opt('Switch on the power supply');
  if(!l().lt){if(careful||id!=='He')await opt(careful?'Turn off the room lights':'Leave the room lights on');else await opt('Leave the room lights on')}
  if(S().lights==='off'&&!S().slt)await click('sltT');   /* Batch 5: in the dark the scale needs its own small light */
  while(l().aim!==0)await click(l().aim>0?'aL':'aR');
  /* Batch 1: aiming is the student's call; the page must not say which way the slit points or that it is "on the brightest part" */
  const seen=[$('aimLive').textContent,($('obs')||{}).textContent||'',document.querySelector('#scene svg').getAttribute('aria-label')].join(' ');
  if(/\b(left|right)\b of the|brightest part of the tube|centered|a little off/i.test(seen))throw new Error('aiming text gives the answer: '+seen);
  if(!careful&&id==='N')await click('aR');   /* the sloppy robot stops one notch off */
  await click('aOK');
  if(!careful&&id==='H'){await opt('Turn the spectroscope');while(l().aim!==0)await click(l().aim>0?'aL':'aR');await click('aOK')}
  await opt('Hold the spectroscope still');
  const rows=window.Exp8a.S.lamps&&L.S.lamps[id];void rows;
  const d={Hg:['v','b','g','y'],H:['v','bg','r'],He:['v','b','bg','g','o'],Ne:['gL','gH','oL','oH','rL','rH'],N:[],air:[]}[id];
  for(const k of d){let pk=L.rowPeak(E(),id,k,L.optsFor(id));
   if(!pk){/* faint line washed out by the room lights: turn them off */await click('ltT');if(!S().slt)await click('sltT');pk=L.rowPeak(E(),id,k,L.optsFor(id));if(!pk)throw new Error('no peak '+id+' '+k)}
   let u=Math.round(L.uOf(pk.s,E().rev));if(!careful)u+=(k.length%2?2:-2);
   l().u=Math.max(0,Math.min(340,u));L.render();await tick();
   await click(q(`[data-row="${k}"]`));
   const hv=L.scaleAt(l().u,E().rev);
   if(!careful&&E().rev&&id==='Hg'&&k==='v'){$('rdIn').value=String(Math.round(1100-hv));await click('rdRec')}
   if(!careful&&id==='H'&&k==='v'){const f=L.rowPeak(E(),id,'v',{...L.optsFor(id),thr:0.04});void f}
   if(/centered|a little off|Move to its/i.test(($('hairSt')||{}).textContent||''))throw new Error('hairline text gives a verdict: '+$('hairSt').textContent);
   $('rdIn').value=String(Math.round(hv));await click('rdRec');
   if(!l().rec[k])throw new Error(`row ${id} ${k} not recorded: `+($('rdMsg')||{}).textContent)}
  if(LAMPS_BAND[id]){const sv=$('skSvg');const marks=[[405,'violet'],[427,'violet'],[441,'blue'],[590,'orange'],[607,'orange'],[633,'red'],[655,'red']];
   for(const [v,c] of marks){await click(q(`[data-pen="${c}"]`));const s=$('skSvg'),r=s.getBoundingClientRect(),x=14+(v-380)*332/340;
    s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+x/360*r.width,clientY:r.top+r.height/3}));await tick()}
   const ta=$('obsTa');ta.value=id==='N'?'Nitrogen shows fuzzy bands of many close lines in the violet and blue and again in the orange and red, with almost nothing in the green.':'Air looks the same as nitrogen with the same bands, but it is dimmer and has a few extra faint lines in the red.';ta.dispatchEvent(new Event('input'));await tick();
   /* student-eye fix 2026-12-02: a band lamp is finished only by its Done button */
   if(l().bd)throw new Error(id+': finished before Done with this lamp was tapped');await click('bdDone');void sv}
  return l()}
 const LAMPS_BAND={N:1,air:1};
 await go('hg');await doLamp('Hg');
 for(const k of ['v','b','g','y']){$('k_'+k).value={v:'404.7',b:'435.8',g:'546.1',y:'579.0'}[k];await click(q(`[data-kc="${k}"]`))}
 if(stopAt==='hg')return null;
 for(const id of ['H','He','Ne','N','air']){await go('lamps',id);await doLamp(id)}
 await go('lamps',null);
 /* graph */
 await go('graph');
 if(!careful){await click(q('[data-gx="meas"]'));await click(q('[data-gt="Line"]'));await click('gIns');await click('gIns');await click(q('[data-gt="XY Scatter"]'));await click('gIns')}
 await click(q('[data-gx="known"]'));await click(q('[data-gt="XY Scatter"]'));await click('gIns');await click('gTrend');await click('gEq');await click('gR2');
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+' on '+L.S.station+': '+$('station').textContent.slice(0,300));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(q(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const k of ['m','b','r2'])await typeKey(k);
 await go('calc');for(const k of ['H_v','H_bg','H_r','R_v','R_bg','R_r','Ravg','perr','He_v','He_b','He_bg','He_g','He_o','Ne_gL','Ne_gH','Ne_oL','Ne_oH','Ne_rL','Ne_rH'])await typeKey(k);
 await go('disc');await typeKey('dq');
 const v=S().calc.v,ans=['Helium has two electrons, so it has more energy levels and more possible transitions than hydrogen.','Both show the same bands, but air is dimmer with a few extra lines because air is mostly nitrogen.','No, this line is outside the visible range of 400 to 700 nm, so a standard spectroscope cannot show it.',
  `I used a spectroscope calibrated with mercury. My corrected hydrogen wavelengths were ${v.H_v}, ${v.H_bg} and ${v.H_r} nm, and my Rydberg constant was ${v.Ravg} with ${v.perr} % error.`];
 for(let i=0;i<4;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}const w=$('work');w.value='1/λ = RH(1/nf² − 1/ni²), then λ × 10⁹';w.dispatchEvent(new Event('input'));
 await go('report');
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 const reads={};for(const id of ['Hg','H','He','Ne'])for(const [k,r] of Object.entries(S().lamps[id].rec))reads[id+'.'+k]=+r.raw;
 return {rev:E().rev,m:+v.m,b:+v.b,r2:+v.r2,Ravg:+v.Ravg,perr:+v.perr,H:[+v.H_v,+v.H_bg,+v.H_r],reads,disc:S().station==='report',techBad:tech.filter(t=>t.startsWith('⚠️'))};
},[mode,stopAt||''])}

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

const MOMC={Hg:{v:420,b:450,g:545,y:580},H:{v:435,bg:485,r:655},He:{v:450,b:473,bg:493,g:503,o:590},Ne:{gH:540,oH:620,rH:690,gL:520,oL:580,rL:610}};
/* ---------- anonymous practice stats (2026-12-01): window.ddTrack is stubbed, so nothing leaves the page ----------
   statsArm before a robot run, statsGrab after it, statsCheck at the end:
   - one out1 record per resolved pre-lab / calculation box, with the right pick (0 first try, 1 after a miss, 3 shown);
   - one record per technique-summary row, sent once (again on a second report render or a reload: nothing);
   - boxes finished before the stats existed are not sent; no record holds the name, email or a typed answer. */
const STAT_LAB='spectra',STAT_CODE='Exp 8a',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
 /* Batch 6: remember the saved state each bench station had when its bench first appeared in a robot run, so the phone check
    below can re-open every bench the way a student comes back to it (kept in Node, because fresh() clears localStorage) */
 const B6={};await ctx.exposeFunction('__b6',(st,v)=>{if(!B6[st])B6[st]=v});
 await ctx.addInitScript(o=>addEventListener('DOMContentLoaded',()=>{const st=document.getElementById('station');if(!st)return;const seen={};
  new MutationObserver(()=>{const X=window[o.N];if(!X||!X.S)return;const s=X.S.station;const b=document.querySelector('#modes [data-m="'+s+'"]');if(seen[s]||!b||b.disabled||!st.querySelector(o.G+'>.scenecol'))return;   /* only a bench the student could open (some checks force a locked station) */
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp8a',G:'.specbench'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async q=>{await page.goto(URL+'?reset=1'+(q||''));await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1'+(q||''));await page.addScriptTag({path:axePath})};
 const axeHere=async label=>{await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{document.querySelectorAll('details').forEach(d=>d.open=true);const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${label}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${label} scrolls sideways at 375 px (${wide} px)`)};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture, hairline words (a11y kit v1; the old #srSay region is folded into #sr) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srNow=()=>js(()=>new Promise(r=>setTimeout(()=>{const a=document.activeElement;r(((document.getElementById('sr')||{}).textContent||'')+(a&&a.id==='obs'?' '+a.textContent:''))},200)));   /* focus on #obs reads it, so #sr skips the copy */
  const old=await js(()=>!!document.getElementById('srSay'));if(old)fail('the old #srSay region is still in the page');
  await js(()=>{Exp8a.S.tours={pre:1,hg:1,lamp:1,band:1,lampsList:1,graph:1,calc:1,disc:1,report:1};Exp8a.render()});
  await A.keyFocus('[data-pc="r2"]',{same:true});            /* Check with an empty box: stays on that Check */
  const inv=await js(()=>{const e=document.getElementById('pre_r2');return e.getAttribute('aria-describedby')+'/'+e.getAttribute('aria-invalid')});if(inv!=='pfb_r2/true')fail('pre-lab box after an empty Check: describedby/invalid = '+inv);
  await A.keyFocus('[data-m="pre"]',{same:true});
  await A.reflow('pre-lab');
  await js(()=>{const X=Exp8a;X.S.pre.ok=Object.fromEntries(['pur','haz','r2','wl','fr','en','sp','tr'].map(k=>[k,true]));X.S.pre.purpose='The purpose is to determine the Rydberg constant from the light emitted using a spectroscope and a graph.';X.S.station='hg';X.render()});
  const onB=await js(()=>{const b=[...document.querySelectorAll('[data-op]')].find(x=>/Switch on/.test(x.textContent));if(b)b.id='a11yOn';return !!b});
  if(!onB)fail('no Switch on button');else{await A.keyFocus('#a11yOn');const sr0=await srNow();if(!/glows/.test(sr0))fail('switching on was not announced: "'+sr0+'"')}
  await A.reflow('mercury bench');
  await js(()=>{const b=[...document.querySelectorAll('[data-op]')].find(x=>/Turn off the room lights/.test(x.textContent));if(b)b.click()});
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  /* aiming: the turn buttons keep focus and say what the eyepiece shows (no direction, no verdict) */
  await A.keyFocus('#aL',{same:true});const sr1=await srNow();if(!/Through the eyepiece/.test(sr1))fail('turning the spectroscope was not announced: "'+sr1+'"');
  if(/\b(left|right)\b of the|brightest part|centered|a little off/i.test(sr1))fail('aiming words give the answer: "'+sr1+'"');
  await A.keyFocus('#aR',{same:true});await A.sceneAfterTap('#aR');await A.reflow('aiming');
  await js(()=>{const X=Exp8a,l=X.S.lamps.Hg;l.aim=0;X.render();document.getElementById('aOK').click();const b=[...document.querySelectorAll('[data-op]')].find(x=>/Hold the spectroscope still/.test(x.textContent));b.click()});
  /* Batch 5 (B11): dark room, no light on the scale: the close-up has no numbers, its words say it is too dark, and a reading is refused */
  {const d=await js(()=>{const z=document.getElementById('zoomV'),X=Exp8a,l=X.S.lamps.Hg;return {vt:z&&z.getAttribute('aria-valuetext'),nums:z?z.querySelectorAll('text').length:-1,j:(l.j||[]).some(v=>v!==0),btn:!!document.getElementById('sltT')}});
   if(!/too dark/.test(d.vt||'')||/\d/.test(d.vt||''))fail('dark scale: the close-up words should say it is too dark, with no numbers: "'+d.vt+'"');if(d.nums)fail('dark scale: the close-up still prints '+d.nums+' numbers');
   if(!d.j)fail('no reading jitter after aiming (all line shifts are 0)');if(!d.btn)fail('no 🔦 scale-light button in a dark room');
   const r=await js(()=>{const X=Exp8a,l=X.S.lamps.Hg,pk=X.rowPeak(X.S.env,'Hg','g',X.optsFor('Hg'));l.u=Math.round(X.uOf(pk.s,X.S.env.rev));X.render();document.querySelector('[data-row="g"]').click();document.getElementById('rdIn').value=String(Math.round(X.scaleAt(l.u,X.S.env.rev)));document.getElementById('rdRec').click();return {rec:!!l.rec.g,msg:document.getElementById('rdMsg').textContent}});
   if(r.rec||!/dark/.test(r.msg))fail('a reading in the dark (no scale light) was not refused: '+r.msg);
   await A.keyFocus('#sltT',{same:true});const on=await js(()=>!!Exp8a.S.slt&&/\d/.test(document.getElementById('zoomV').getAttribute('aria-valuetext')));if(!on)fail('the scale light did not make the scale readable')}
  /* reading: the hairline slider keeps focus and its value text names the marks */
  const zv=await js(()=>{const z=document.getElementById('zoomV');if(!z)return 'none';z.focus();return document.activeElement===z?'':'no focus'});if(zv)fail('hairline close-up: '+zv);
  else{await page.keyboard.press('ArrowRight');await page.keyboard.press('PageUp');await page.waitForTimeout(80);
   const z=await js(()=>{const a=document.activeElement,e=document.getElementById('eyeV');return {on:a&&a.id,vt:a&&a.getAttribute('aria-valuetext'),ev:e&&e.getAttribute('aria-valuetext')}});
   if(z.on!=='zoomV')fail('arrow keys on the hairline moved focus to '+z.on);if(!/mark/.test(z.vt||''))fail('hairline slider value text: "'+z.vt+'"');if(z.ev!==z.vt)fail('the eyepiece slider value text does not match the close-up: "'+z.ev+'"')}
  await A.keyFocus('[data-hm="1"]',{same:true});await A.keyFocus('[data-row="g"]',{same:true});await A.sceneAfterTap('[data-hm="10"]');await A.sceneAfterTap('[data-hm="-1"]');
  const live=await js(()=>[...document.querySelectorAll('#station [aria-live],#station [role=status]')].map(e=>e.id||e.className).join(','));if(live)fail('live regions left inside #station: '+live);
  /* a rejected reading: the box is marked invalid, described by #rdMsg, and the reason is announced */
  await js(()=>{document.getElementById('rdIn').value='5';document.getElementById('rdRec').click()});
  const inv2=await js(()=>{const e=document.getElementById('rdIn');return e.getAttribute('aria-invalid')+'/'+e.getAttribute('aria-describedby')});if(inv2!=='true/rdMsg')fail('a rejected reading does not mark its box: '+inv2);
  const sr2=await srNow();if(sr2.trim().length<10)fail('a rejected reading was not announced: "'+sr2+'"');
  await A.reflow('reading the scale');await A.quiet();
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* nitrogen sketch: pencil chips keep focus; a mark on the chart is announced */
  await js(()=>{const X=Exp8a,l=X.S.lamps.N;l.on=1;l.lt='off';l.aim=0;l.aimed=1;l.look=1;X.S.lamps.Hg.rec={v:{raw:'400'},b:{raw:'440'},g:{raw:'540'},y:{raw:'580'}};X.S.known.ok={v:1,b:1,g:1,y:1};X.S.station='lamps';X.S.cur='N';X.render()});
  await A.keyFocus('[data-pen="red"]',{same:true});
  await js(()=>{const s=document.getElementById('skSvg'),r=s.getBoundingClientRect(),x=14+(650-380)*332/340;s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+x/360*r.width,clientY:r.top+r.height/3}))});
  const sr3=await srNow();if(!/mark.*red/.test(sr3))fail('a sketch mark was not announced: "'+sr3+'"');
  await A.reflow('sketch');await A.sceneAfterTap('[data-pen="blue"]');
  console.log(`a11y: keyboard focus, live region, hairline words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* 2. mid-way views: the pre-lab, the lamp bench in each step, the reading step, the sketch */
 await axeHere('pre-lab');
 await page.evaluate(()=>{const X=Exp8a;X.S.pre.ok=Object.fromEntries(['pur','haz','r2','wl','fr','en','sp','tr'].map(k=>[k,true]));X.S.pre.purpose='The purpose is to determine the Rydberg constant from the light emitted using a spectroscope and a graph.';X.S.station='hg';X.render()});
 await axeHere('mercury bench, step 1');
 await page.evaluate(()=>{const X=Exp8a,l=X.S.lamps.Hg;l.on=1;l.lt='off';X.S.lights='off';X.render()});await axeHere('aiming');
 await page.evaluate(()=>{const X=Exp8a,l=X.S.lamps.Hg;l.aim=0;l.aimed=1;l.look=1;X.render()});await axeHere('reading the scale');
 await page.evaluate(()=>{const X=Exp8a,l=X.S.lamps.N;l.on=1;l.lt='off';l.aim=0;l.aimed=1;l.look=1;X.S.lamps.Hg.rec={v:{raw:'400'},b:{raw:'440'},g:{raw:'540'},y:{raw:'580'}};X.S.known.ok={v:1,b:1,g:1,y:1};X.S.station='lamps';X.S.cur='N';X.render()});await axeHere('nitrogen sketch');
 await page.evaluate(()=>{const X=Exp8a;X.S.cur=null;X.render()});await axeHere('lamp list');
 /* 3. a whole careful lab, then axe on every station */
 await fresh();const r0=await robot(page,'careful');
 for(const s of ['pre','hg','lamps','graph','calc','disc','report']){await page.evaluate(s=>{Exp8a.S.station=s;Exp8a.S.cur=null;Exp8a.render()},s);await axeHere(s);await a11yChecks(page,fail).reflow(s+' (after a careful run)')}
 /* Batch 4: the 📜 Credits & license card sits in the 📚 sources panel and links to ../credits.html; every PDF carries the CC BY 4.0 line */
 {const lic=await page.evaluate(async([H,btns])=>{const X=window[H],$=id=>document.getElementById(id),c=$('licCard');
   const out={card:!!c,title:!!c&&/📜 Credits & license/.test(c.textContent),link:!!c&&[...c.querySelectorAll('a')].some(a=>a.getAttribute('href')==='../credits.html'),inSrc:!!c&&!!c.closest('#srcPanel'),pdf:{}};
   X.S.station='report';X.render();const op=window.print;
   for(const b of btns){let h='';window.print=()=>{h=$('report').innerHTML};$(b).click();await new Promise(r=>setTimeout(r,0));out.pdf[b]=/CC BY 4\.0/.test(h)&&/virtuallabs\/credits\.html/.test(h);$('report').innerHTML=''}
   window.print=op;$('srcPanel').open=true;return out},['Exp8a',['pData','pCalc']]);
  if(!lic.card||!lic.title)fail('no 📜 Credits & license card');if(!lic.link)fail('the Credits & license card does not link to ../credits.html');if(!lic.inSrc)fail('the Credits & license card is not in the sources panel');
  for(const [b,ok] of Object.entries(lic.pdf))if(!ok)fail('PDF from #'+b+' has no CC BY 4.0 license line');
  await axeHere('sources panel open');console.log('credits card + PDF license line'+(lic.card&&lic.link&&lic.inSrc&&Object.values(lic.pdf).every(Boolean)?' OK':': see FAIL lines'))}
 console.log('axe + 375 px: checked 7 stations and 6 bench views');
 /* 4. careful robots (both scale directions) */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh('&rev='+(i%2));runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'spectra',url:URL,fail});
 console.log('careful % error:',runs.map(r=>r.perr).join(', '),'| R²:',runs.map(r=>r.r2.toFixed(4)).join(', '),'| slope:',runs.map(r=>r.m.toFixed(3)).join(', '),'| b:',runs.map(r=>r.b.toFixed(1)).join(', '));
 console.log('careful H corrected:',runs.map(r=>r.H.join('/')).join('  '));
 if(runs.some(r=>Math.abs(r.perr)>2.5))fail('a careful robot was off by more than 2.5 %');
 if(runs.some(r=>r.r2<0.995))fail('a careful robot got R² below 0.995');
 if(new Set(runs.map(r=>r.perr)).size<Math.min(3,runs.length))fail('careful robots all got the same % error (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '));
  for(const [k,v] of Object.entries(r.reads)){const [id,row]=k.split('.'),c=MOMC[id][row],t=id==='Ne'&&/L$/.test(row)?50:30;if(Math.abs(v-c)>t)fail(`careful reading ${k} = ${v} is outside MyOpenMath's ${c} ± ${t}`)}});
 /* 5. sloppy robot (reversed scale, so the backward reading shows up) */
 await fresh('&rev=1');await statsArm(page);const s=await robot(page,'sloppy');console.log('sloppy:',s.perr+' % error,',s.techBad.length+' habits flagged: '+s.techBad.join(' / '));
 var statRun=await statsGrab(page);
 if(s.techBad.length<5)fail('sloppy robot only flagged '+s.techBad.length+' habits');
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp8a;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='spectraLab.v1',G='.specbench',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
  const sp=await ctx.newPage();sp.on('pageerror',e=>errs.push(e.message));sp.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await sp.setViewportSize({width:375,height:667});
  for(const id of ids)for(const off of [false,true]){await sp.goto(URL);await sp.evaluate(a=>localStorage.setItem(a[0],a[1]),[KEY,B6[id]]);await sp.goto(URL);await sp.waitForTimeout(150);
   const r=await sp.evaluate(async a=>{const [id,off,G,cur]=a;if(off)window.clearSticky=()=>{};window.scrollTo(0,0);const b=document.querySelector('#modes [data-m="'+id+'"]');if(!b||b.disabled)return {skip:'station button locked'};b.click();await new Promise(z=>setTimeout(z,30));
    /* 8a: the Lamps station opens on the lamp list; the bench opens when the student taps the lamp (rer(), then clearSticky from the redraw) */
    const lp=cur&&document.querySelector('[data-lamp="'+cur+'"]');if(lp&&!document.querySelector('#station '+G+'>.scenecol')){lp.click();await new Promise(z=>setTimeout(z,30))}
    const sc=document.querySelector('#station '+G+'>.scenecol'),c=document.querySelector('#station '+G+'>.ctl');if(!sc||!c)return {skip:'no bench'};
    const f=[...c.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),[role=slider]')].find(e=>e.getClientRects().length);if(!f)return {skip:'no button'};
    const s=sc.getBoundingClientRect(),k=f.getBoundingClientRect();return {name:f.id||f.getAttribute('aria-label')||f.textContent.trim().slice(0,30),cov:k.bottom>s.top+1||k.top<0}},[id,off,G,JSON.parse(B6[id]).cur]);
   if(r.skip){if(!off)fail('phone sticky check, '+id+': '+r.skip);continue}
   if(off){if(r.cov)wo++;continue}seen.push(id+' ('+r.name+')');if(r.cov)bad.push(id+' ('+r.name+')')}
  await sp.close();if(bad.length)fail('phone 375 × 667: the sticky picture covers the first bench button when the bench opens: '+bad.join(', '));
  console.log('Batch 6 phone 375 × 667, first bench button clear of the picture: '+seen.join(', ')+' (covered with clearSticky off: '+wo+')')}
 /* student-eye fix 2026-12-02 (blocker): typing an observation word by word (real keys) never closes the box mid-sentence; the lamp
    finishes only on "Done with this lamp", and "Edit" opens it again with the whole text */
 {const p=await browser.newPage({viewport:{width:375,height:812}});p.on('pageerror',e=>errs.push('band page: '+e.message));
  await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.goto(URL);await p.waitForTimeout(100);
  await p.evaluate(()=>{const X=Exp8a;X.S.pre.ok=Object.fromEntries(['pur','haz','r2','wl','fr','en','sp','tr'].map(k=>[k,true]));X.S.tours={pre:1,hg:1,lamp:1,band:1,lampsList:1,graph:1,calc:1,disc:1,report:1};
   const l=X.S.lamps.air;l.on=1;l.lt='off';l.aim=0;l.aimed=1;l.look=1;l.sk=[{v:405,c:'violet'},{v:441,c:'blue'},{v:607,c:'orange'},{v:655,c:'red'},{v:633,c:'red'},{v:427,c:'violet'}];
   X.S.lamps.Hg.rec={v:{raw:'400'},b:{raw:'440'},g:{raw:'540'},y:{raw:'580'}};X.S.known.ok={v:1,b:1,g:1,y:1};X.S.station='lamps';X.S.cur='air';X.render()});
  const txt='The air lamp looks almost the same as nitrogen but it is dimmer and the bands are harder to see.';
  await p.click('#obsTa');await p.keyboard.type(txt,{delay:2});await p.waitForTimeout(60);
  const r=await p.evaluate(()=>({obs:Exp8a.S.lamps.air.obs,box:!!document.getElementById('obsTa'),done:!!document.getElementById('bdDone')}));
  if(r.obs!==txt||!r.box||!r.done)fail('band lamp: typing closed the box or lost words '+JSON.stringify(r));
  else{await p.click('#bdDone');await p.waitForTimeout(40);const d=await p.evaluate(()=>({bd:Exp8a.S.lamps.air.bd,edit:!!document.getElementById('bdEdit')}));
   if(!d.bd||!d.edit)fail('band lamp: Done / Edit '+JSON.stringify(d));else{await p.click('#bdEdit');await p.waitForTimeout(40);const e=await p.evaluate(()=>document.getElementById('obsTa')&&document.getElementById('obsTa').value);
    if(e!==txt)fail('band lamp: Edit did not reopen the text');else console.log('student-eye: band lamp observation typed key by key stays open; Done / Edit work: OK')}}
  await p.close()}
 await statsCheck(browser,statRun,errs,fail);
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 8a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
