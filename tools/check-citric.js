#!/usr/bin/env node
/* Exp 5l check: a robot student taps through the whole Citric Acid in Soda lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band; a sloppy robot must get flagged in the technique summary.
   - a11y kit v1 (section 1b): keyboard focus never falls to <body>, one live region, named reader dialog, reading words with
     no recorded digits, 320 px + text spacing, the picture stays on screen on a phone while tapping.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-citric.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','citric','index.html');
const RUNS=+(process.argv[2]||5);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp5l,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful';
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+': '+(($('obs')||{}).textContent||'').slice(0,160));e.click();window.__taps=(window.__taps||0)+1;await tick()};
 const has=id=>!!$(id);
 const go=async st=>{L.S.station=st;L.render();await tick()};
 const setSel=(id,v)=>{const e=$(id);if(!e)throw new Error('no select '+id);e.value=String(v);e.dispatchEvent(new Event('change'))};
 /* pre-lab: the five MOM questions */
 setSel('pre_pur0',0);setSel('pre_pur1',0);const pu=$('prePur');pu.value='The purpose of Exp 5l is to determine the molarity of citric acid in a lemon-lime soda by titrating the soda with sodium hydroxide.';pu.dispatchEvent(new Event('input'));await click(document.querySelector('[data-pc=pur]'));
 for(let i=0;i<5;i++)setSel('pre_haz'+i,0);await click(document.querySelector('[data-pc=haz]'));
 [0,0,1,0,1].forEach((v,i)=>setSel('pre_std'+i,v));await click(document.querySelector('[data-pc=std]'));
 $('pre_mmn0').value='126.06';$('pre_mmn1').value='0.16';await click(document.querySelector('[data-pc=mm]'));
 $('pre_pen0').value='0.50';$('pre_pen1').value='0.25';setSel('pre_pet',1);await click(document.querySelector('[data-pc=pe]'));
 if(!['pur','haz','std','mm','pe'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+JSON.stringify(S().pre.fb));
 /* buret */
 await click('sGog');if(careful){for(let i=0;i<3;i++)await click('sDI');for(let i=0;i<3;i++)await click('sCond')}
 await click('sFill');if(has('sFlush'))await click('sFlush');
 if(S().station!=='setup'||!document.querySelector('[data-go=p1]'))throw new Error('setup not done');
 /* read the buret: careful = eye level, sloppy = wherever the eye starts */
 /* the reader no longer names the eye position; the robot "sees" it from the page's eye variable and the ring-line text */
 const readBuret=async which=>{if(!document.querySelector('dialog[open]'))await click('bRead');if(/your eye is|level with|above the liquid|below the liquid/i.test(document.querySelector('dialog[open]').textContent.replace(/💡[^]*$/,'')))throw new Error('reader names the eye position');
  if(document.querySelector('#station .btn.lab.go'))throw new Error('green go on a bench button');
  if(careful){for(let k=0;k<4&&!/look flat/.test($('eyeRow').textContent);k++){await click(eye<0?'eyeDn':'eyeUp')}if(eye!==0)throw new Error('ring lines say flat but eye is '+eye)}
  const r=S().bur.r,e=eye;
  $('rd').value=(careful?r:r+e*0.035).toFixed(2);await click('rdRec');
  if(document.querySelector('dialog[open]'))throw new Error(which+' reading refused: '+$('rdMsg').textContent)};
 const titrate=async t=>{
  if(S().bur.r>4)await click('bFill');if(has('bFlush'))await click('bFlush');
  await readBuret('initial');
  if(careful&&t.part===2&&window.axe&&!window.__axMid){document.querySelectorAll('details').forEach(d=>d.open=true);const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});window.__axMid=r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '));
   if(document.documentElement.scrollWidth>376)window.__axMid.push('scrolls sideways '+document.documentElement.scrollWidth)}
  const eqV=L.eqTotal(t)/S().bur.conc*1000;L.deliver(Math.max(0,eqV-(careful?0.6:0.3)));await tick();L.render();await tick();
  /* Batch 5: careful = drops, then 2 partial drops at the very end (as a student would), rinsed down with one squirt of the wash bottle; Swirl & watch (the status
     line must not name the color), then the student's own call: "Is this your endpoint?" (No until the color lasts, then Yes).
     Sloppy = two partial drops left on the wall, then 12 drops, no watching. */
  if(careful){let asked=false;
   /* Batch 7: one early "No" per Part 1 trial, so the endpoint-calls row has a No count to show */
   if(t.part===1){await click('bW');await click('eNo')}
   for(let k=0;k<200&&!asked;k++){
    if(t.flashD>13&&(t.halves||0)<2){await click('bH');await click('bH');await click('bWash')}else await click('b1');
    if(L.look(t).c>0){await click('bW');const o=$('obs').textContent;if(/pink|colorless|endpoint|lasted|faint/i.test(o))throw new Error('Swirl & watch names the color: '+o);
     const ep=$('epBox');if(!ep||ep.querySelector('.go'))throw new Error('no neutral "Is this your endpoint?" box');
     if(L.look(t).c>0){await click('eYes');asked=true}else await click('eNo')}}
   if(!asked)throw new Error('careful robot never saw a lasting color')}
  else{await click('bH');await click('bH');for(let k=0;k<12;k++)await click('b1')}
  await readBuret('final');
  /* Batch 7: SAY_END_COLOR=false: after the final reading the status line names no color and gives no endpoint verdict */
  {const o=$('obs').textContent;if(!/Final reading recorded\. Keep this trial or discard it\./.test(o)||/pink|colorless|endpoint|past/i.test(o))throw new Error('final reading status is not neutral: '+o)}
  /* Batch 7: the curve picture is on the bench, but how far from the equivalence point you stopped is said only after Keep or Discard */
  if(!document.querySelector('#station svg.curve'))throw new Error('no titration curve picture before Keep');
  {const c=document.querySelector('#station svg.curve');if(c.querySelector('.stopdot,circle')||/you stopped/i.test(c.textContent)||/dot/i.test(c.getAttribute('aria-label')))throw new Error('the curve shows the stopping point (dot or marker) before Keep or Discard')}
  if(/You stopped (right at|about)|drops? (past|before) the|right at the equivalence/.test($('station').textContent))throw new Error('the curve says where you stopped before Keep or Discard');
  await click('kKeep');
  if(L.kept(t.part).length===4&&!/📈 Where you stopped on the curve: trial 1, /.test($('station').textContent))throw new Error('the done screen does not list where each trial stopped');
  {const c=document.querySelector('#station svg.curve');if(!c||!c.querySelector('.stopdot circle')||!/you stopped/.test(c.textContent)||!/dot shows where you stopped/.test(c.getAttribute('aria-label')))throw new Error('after Keep the curve does not show the "you stopped" dot')}
  if(!/On the curve, you stopped (right at|about \d+ drops? (past|before)) the equivalence point\./.test(OBS.msg))throw new Error('no "where you stopped" line after Keep: '+OBS.msg)};
 /* Part 1 */
 await go('p1');
 for(let n=0;n<4;n++){await click('bNew');const t=L.cur();
  await click('wPaper');await click('wTare');while(L.balRead(t)<0.1)await click(L.balRead(t)<0.09?'wScoop':'wTap');while(L.balRead(t)>0.125)await click('wLess');
  if(L.balRead(t)<0.1){while(L.balRead(t)<0.1)await click('wTap')}
  $('wRec').value=L.balRead(t).toFixed(4)+(careful?'':' g');await click('wRecB');if(!t.w.recOK)throw new Error('mass not recorded: '+$('obs').textContent);
  /* student-eye blocker 2026-12-02: the sloppy robot types the unit; the lab must store only the number */
  if(!/^\d+\.\d{4}$/.test(String(t.w.rec)))throw new Error('typed unit stored with the mass: "'+t.w.rec+'"');
  await click('wPour');if(n===1){await click('wBack');if(!careful)await click('wTare');$('wBk').value=L.balRead(t).toFixed(4);await click('wBkB');if(t.w.back!==2)throw new Error('paper not weighed back: '+$('obs').textContent)}else if(careful)await click('fRinse');await click('fWater');if(careful)await click('fSwirl');
  for(let i=0;i<(careful?2:1);i++)await click('fInd');await click('fGo');await titrate(t)}
 if(L.kept(1).length<4)throw new Error('part 1 trials not kept');
 /* Part 2 */
 await go('p2');
 for(let n=0;n<4;n++){await click('bNew');const t=L.cur();
  if(has('sFlat'))await click(careful?'sFlat':'sFresh');
  if(careful&&n===0){await click('pRinse');await click('pRinse')}
  for(let k=0;k<6&&t.pip.state!=='set';k++){if(t.pip.state==='empty')await click('pDraw');
   while(t.pip.state==='above'&&t.pip.level>(careful?0.03:0.01))await click('pLot');
   if(careful)while(t.pip.state==='above'&&t.pip.level>0.01)await click('pTiny');
   if(t.pip.state==='above')await click('pSet')}
  await click(careful?'pDrain':'pBlow');$('pRec').value='10.00';await click('pRecB');if(!t.pip.recOK)throw new Error('soda volume not recorded: '+$('obs').textContent);
  for(let i=0;i<(careful?2:1);i++)await click('fInd');await click('fGo');await titrate(t)}
 if(L.kept(2).length<4)throw new Error('part 2 trials not kept');
 /* clean-up: pink waste must be neutralized with citric acid before the sink */
 await go('p2');await click('wsAdd');await click('wsSink');if(S().p2.waste!==1)throw new Error('pink waste went down the sink');
 /* Batch 7: the sloppy robot leaves the pink waste in the beaker; the technique summary must say so */
 if(careful){for(let k=0;k<5&&S().p2.waste!==2;k++)await click('wsCit');await click('wsSink');if(S().p2.waste!==3)throw new Error('waste step not finished: '+S().p2.waste)}
 /* calculations: type the right numbers, rounded the way MOM wants */
 const benchTaps=window.__taps;
 await go('calc');
 for(const k of L.CALC_KEYS()){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+': '+$('station').textContent.slice(-300));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));
  await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 /* discussion */
 await go('disc');for(let i=0;i<4;i++)setSel('ds'+i,0);await click('dsCheck');if(!S().dsel.ok)throw new Error('discussion selects not accepted');
 const v=S().calc.v;const ans=['The calculated molarity would be higher than the actual one. The moles come from the weighed mass, but less acid reacted, so less NaOH volume was used, and dividing by a smaller volume gives a higher molarity.',
  `I titrated 6 Down soda with NaOH that I standardized with oxalic acid. The citric acid was ${v.fa2} ± ${v.fs2} M, so a can of 7 Up has ${v.gcan} g of citric acid.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 if(!document.querySelector('[data-go=report]'))throw new Error('discussion not done');
 await go('report');
 const tech=L.techniqueList();
 return {C6:S().env.C6,six:+v.fa2,raw:L.g2().favg,gcan:+v.gcan,naoh:L.g1().favg,M:S().env.M,techBad:tech.filter(x=>x[0]===false).map(x=>x[1]),info:tech.filter(x=>x[0]===null).map(x=>x[1]),said:[...L.kept(1),...L.kept(2)].map(t=>[t.judged,t.saidNo||0]),taps:benchTaps};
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
const STAT_LAB='citric',STAT_CODE='Exp 5l',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp5l',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1). Fresh page; the robots below start from a fresh page again. */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srText=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));
  const lab=sel=>js(s=>{const e=document.querySelector(s);return e?e.getAttribute('aria-label')||'':''},sel);
  const at=()=>js(()=>{const a=document.activeElement;return a?(a.id||a.className||a.tagName):'none'});
  const neutral=(l,where)=>{const m=l.split(/meniscus/)[1];if(!m)fail(where+': no meniscus words in "'+l+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+l+'"')};
  /* buret words: name the two 0.1-mL marks and about how far; never the 2-decimal reading, never a verdict; and true to the picture */
  const TEN={'one tenth':1,'two tenths':2,'three tenths':3,'four tenths':4,halfway:5,'six tenths':6,'seven tenths':7,'eight tenths':8,'nine tenths':9};
  const buretOK=async(l,where)=>{const app=await js(()=>Exp5l.S.bur.r+eye*0.035);
   if(/\d\.\d\d|✓|good|perfect|correct|well done|level with|endpoint/i.test(l)){fail(where+': reading words give digits or a verdict: "'+l+'"');return}
   let m=l.match(/between the (\d+\.\d) and (\d+\.\d) mL marks, about (.+?) (?:of the way )?down/),on=l.match(/right on the (\d+\.\d) mL mark/);
   if(m){const lo=+m[1],f=TEN[m[3].replace(/^about /,'')];if(!(app>=lo-1e-9&&app<lo+0.1)||f==null||Math.abs((app-lo)*100-f)>1.01)fail(`${where}: words "${l}" do not match the picture (${app.toFixed(3)} mL)`)}
   else if(on){if(Math.abs(app-+on[1])>0.0051)fail(`${where}: words "${l}" do not match the picture (${app.toFixed(3)} mL)`)}
   else fail(where+': no buret reading words in "'+l+'"')};
  await js(()=>{Exp5l.S.tours={prelab:1,setup:1,pstart:1,bench:1,buret:1,calc:1,disc:1,report:1};Exp5l.render()});
  /* pre-lab: Check keeps focus; a wrong answer is invalid, described by its feedback, and announced */
  await A.keyFocus('[data-pc="mm"]',{same:true});
  await js(()=>{document.getElementById('pre_mmn0').value='90.03';document.getElementById('pre_mmn1').value='0.16';document.querySelector('[data-pc="mm"]').click()});
  const inv=await js(()=>{const e=document.getElementById('pre_mmn0');return [e.getAttribute('aria-invalid'),e.getAttribute('aria-describedby'),document.querySelector('[data-pc="mm"]').getAttribute('aria-label')].join('|')});
  if(inv!=='true|pfb_mm|Check: Molar mass and maximum mass')fail('pre-lab wrong answer: aria-invalid|describedby|name = '+inv);
  const sr0=await srText();if(!/not quite/i.test(sr0))fail('pre-lab feedback not announced: "'+sr0+'"');
  await A.keyFocus('[data-m="setup"]',{same:true});await A.reflow('pre-lab');
  /* setup bench */
  await js(()=>{const S=Exp5l.S;['pur','haz','std','mm','pe'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 5l is to determine the molarity of citric acid in a lemon-lime soda by titrating the soda with sodium hydroxide.';Exp5l.render()});
  if(!await js(()=>!!document.getElementById('sGog')))fail('a11y: could not open the setup bench');
  await A.keyFocus('#sGog',{same:true});await A.keyFocus('#sDI',{same:true});
  const sr1=await srText();if(!/rinse/i.test(sr1))fail('a setup rinse was not announced: "'+sr1+'"');
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  const obsIn=await js(()=>{const o=document.getElementById('obs');return !!o&&!!o.closest('.scenecol')&&!o.getAttribute('role')&&o.getAttribute('tabindex')==='-1'});if(!obsIn)fail('#obs should sit under the picture (.scenecol), tabindex -1, no role');
  await A.reflow('setup bench');
  await js(()=>{const $=id=>document.getElementById(id);for(let i=0;i<2;i++)$('sDI').click();for(let i=0;i<3;i++)$('sCond').click();$('sFill').click();if($('sFlush'))$('sFlush').click()});
  /* buret reader by keyboard: named dialog, ▲/▼ keep focus, words for the reading, Esc gives focus back to 🔍 Read buret */
  await js(()=>document.getElementById('sRead').focus());await page.keyboard.press('Enter');await page.waitForTimeout(120);
  const dlg=await js(()=>{const d=document.getElementById('dlg'),h=d.getAttribute('aria-labelledby'),t=h&&document.getElementById(h);return {open:d.open,name:t?t.textContent:''}});
  if(!dlg.open||!/Read the buret/.test(dlg.name))fail('buret reader dialog is not named by its heading: '+JSON.stringify(dlg));
  for(const id of ['eyeUp','eyeDn','eyeDn']){await js(id=>document.getElementById(id).focus(),id);await page.keyboard.press('Enter');await page.waitForTimeout(60);const a=await at();if(a!==id)fail(`reader: focus moved from #${id} to ${a}`)}
  const dsay=await js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('dlgSay')||{}).textContent||''),200)));
  if(!/ring lines look/.test(dsay))fail('reader: ▲/▼ did not announce the ring lines: "'+dsay+'"');
  await buretOK(dsay,'reader after ▲/▼');await buretOK(await lab('#rdSvg svg'),'reader close-up');
  await js(()=>{document.getElementById('rd').value='abc';});await page.keyboard.press('Escape');await page.waitForTimeout(120);
  const back=await at();if(back!=='sRead')fail('reader: Esc should give focus back to Read buret, not '+back);
  /* Part 1 balance */
  await js(()=>{Exp5l.S.station='p1';Exp5l.render()});await A.keyFocus('#bNew');await A.keyFocus('#wPaper');
  await A.keyFocus('#wTare',{same:true});await A.keyFocus('#wScoop',{same:true});
  const sr2=await srText();if(!/balance reads \d\.\d{4} g/i.test(sr2))fail('scoop was not announced: "'+sr2+'"');
  if(!/balance reads \d\.\d{4} g/.test(await lab('#scene')))fail('the balance picture does not say what the display reads');
  const brd=await js(()=>{const e=document.getElementById('balRd');return e?(e.getAttribute('role')||'')+(e.getAttribute('aria-live')||''):'none'});if(brd)fail('balance readout must not be a live region ('+brd+')');
  await A.reflow('balance bench');await A.sceneAfterTap('#wScoop');
  await js(()=>{const $=id=>document.getElementById(id),t=Exp5l.cur();let n=0;const cap=()=>{if(++n>300)throw new Error('a11y weigh loop stuck')};
   while(Exp5l.balRead(t)>0.12){cap();$('wLess').click()}while(Exp5l.balRead(t)<0.105){cap();$('wTap').click()}
   $('wRec').value='0.1';$('wRecB').click()});
  const inv2=await js(()=>document.getElementById('wRec').getAttribute('aria-invalid')+'|'+document.getElementById('wRec').getAttribute('aria-describedby'));if(inv2!=='true|obs')fail('rejected balance reading not marked invalid: '+inv2);
  await js(()=>{const $=id=>document.getElementById(id),t=Exp5l.cur();$('wRec').value=Exp5l.balRead(t).toFixed(4);$('wRecB').click();$('wPour').click();$('fRinse').click();$('fWater').click();$('fSwirl').click();$('fInd').click();$('fInd').click();$('fGo').click();
   if($('bFlush'))$('bFlush').click();$('bRead').click();eye=0;$('rd').value=Exp5l.S.bur.r.toFixed(2);$('rdRec').click()});
  if(await js(()=>document.getElementById('dlg').open||Exp5l.cur().initial==null))fail('a11y: initial reading not recorded');
  /* buret bench: drops keep focus and say what the flask looks like; the stopcock by keyboard; the picture stays on screen */
  await A.keyFocus('#b1',{same:true});await A.keyFocus('#bH',{same:true});
  const sr3=await srText();if(!/The flask is (colorless|very pale pink|pale pink|pink|deep pink)/.test(sr3))fail('a drop did not say what the flask looks like: "'+sr3+'"');
  if(!/Flask under the buret, (colorless|very pale pink|pale pink|pink|deep pink)/.test(await lab('#scene')))fail('buret scene has no flask color words');
  if(!/level near the \d+ mL mark/.test(await lab('#scene')))fail('buret scene does not say where the NaOH level is');
  await js(()=>document.getElementById('hSlow').focus());await page.keyboard.down('Space');await page.waitForTimeout(400);await page.keyboard.up('Space');await page.waitForTimeout(100);
  if(await at()!=='hSlow')fail('stopcock: focus left the Hold button after a keyboard hold ('+await at()+')');
  const sr4=await srText();if(!/Stopcock closed/.test(sr4))fail('stopcock close not announced: "'+sr4+'"');
  /* Batch 5: act on the picture. Drag the stopcock (mouse) = NaOH runs, closes on release; quick tap on it (touch) = partial drop
     on the inside wall; tap the wash bottle (touch) = rinsed down. Keyboard path: 🧴 Rinse the flask walls keeps focus. */
  await js(()=>{const e=document.getElementById('b1');window.scrollBy(0,e.getBoundingClientRect().top-110)});await page.waitForTimeout(80);
  const box=k=>js(k=>{const e=document.querySelector('[data-hs="'+k+'"]');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:Math.round(r.width),h:Math.round(r.height),top:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e}},k);
  const g0=await js(()=>({r:Exp5l.S.bur.r,halves:Exp5l.cur().halves||0}));let c=await box('cock');
  if(!c||!c.top)fail('stopcock hot spot missing or covered '+JSON.stringify(c));else{
   await page.mouse.move(c.x,c.y);await page.mouse.down();await page.mouse.move(c.x+40,c.y,{steps:5});await page.waitForTimeout(500);await page.mouse.up();await page.waitForTimeout(120);
   const g1=await js(()=>({r:Exp5l.S.bur.r,st:streaming}));if(!(g1.r>g0.r+0.02)||g1.st)fail('dragging the stopcock did not run NaOH and close on release '+JSON.stringify([g0,g1]));
   c=await box('cock');await page.touchscreen.tap(c.x,c.y);await page.waitForTimeout(150);
   const g2=await js(()=>({wall:Exp5l.cur().fl.wall||0,halves:Exp5l.cur().halves||0}));if(!(g2.wall>0)||g2.halves!==g0.halves+1)fail('a quick tap on the stopcock did not leave a partial drop on the wall '+JSON.stringify(g2));
   if(!/small drop on the inside wall/.test(await lab('#scene')))fail('the scene does not describe the drop on the wall')}
  const wb=await box('wash');if(!wb||!wb.top)fail('wash bottle hot spot missing or covered');else{if(wb.w<30||wb.h<44)fail('wash bottle target too small at 375 px '+JSON.stringify(wb));
   await page.touchscreen.tap(wb.x,wb.y);await page.waitForTimeout(150);if(await js(()=>Exp5l.cur().fl.wall||0))fail('tapping the wash bottle did not rinse the wall')}
  await A.keyFocus('#bWash',{same:true});
  const tpd=await js(()=>{const b=document.getElementById('hSlow'),ev=new TouchEvent('touchstart',{cancelable:true,bubbles:true});b.dispatchEvent(ev);return ev.defaultPrevented});if(!tpd)fail('Hold button: touchstart is not prevented (iOS long-press would eat the next tap)');
  /* Swirl & watch: no color words in the status line, then a neutral "Is this your endpoint?" choice */
  await js(()=>document.getElementById('bW').click());
  const ob=await js(()=>document.getElementById('obs').textContent);if(/pink|colorless|endpoint|faint/i.test(ob))fail('Swirl & watch names the color in the status line: '+ob);
  if(!await js(()=>!!document.getElementById('eYes')&&!!document.getElementById('eNo')&&!document.querySelector('#epBox .go')))fail('no neutral "Is this your endpoint?" choice after Swirl & watch');
  await A.keyFocus('#eNo');if(await js(()=>!!document.getElementById('epBox')))fail('"No: add more NaOH" did not close the question');
  await A.sceneAfterTap('#bWash');
  for(let i=0;i<3;i++)await A.sceneAfterTap('#b1');await A.sceneAfterTap('#hSlow');
  await A.reflow('buret bench');
  /* Batch 7: the particle caption has no closeness cue: no H⁺-left / OH⁻-added / extra-OH⁻ counter, no "Equivalence point" stage line,
     and the same words before and after the equivalence point */
  {const cap=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('pmCap')||{}).textContent||''),700)));const c0=await cap();
   await js(()=>{const L=Exp5l,t=L.cur(),eq=L.eqTotal(t)/L.S.bur.conc*1000;L.deliver(Math.max(0,eq+0.4-t.fl.added));L.render()});const c1=await cap();
   if(!c0||/left:|added:|extra OH⁻:|Equivalence point/i.test(c0+c1))fail('particle caption still shows how close the titration is: "'+c0+'" / "'+c1+'"');
   else if(c0!==c1)fail('particle caption changed as NaOH went in (a closeness cue): "'+c0+'" -> "'+c1+'"')}
  const capLive=await js(()=>{const c=document.getElementById('pmCap');return c?(c.getAttribute('aria-live')||'')+(c.getAttribute('role')||''):'none'});if(capLive)fail('particle caption must not be live ('+capLive+')');
  await A.quiet();
  /* particle view ⏸ / ▶ */
  await js(()=>document.getElementById('pmPause').click());await page.waitForTimeout(150);
  const pz=await js(()=>({txt:document.getElementById('pmPause').textContent,raf:PM.raf}));if(!/▶ Play/.test(pz.txt)||pz.raf)fail('particle view did not pause: '+JSON.stringify(pz));
  await js(()=>document.getElementById('pmPause').click());
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const tb=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!tb)fail(`tour focus: in tour ${inTour}, back on the Tour button ${tb}`);
  /* Part 2 pipet close-up */
  await js(()=>{Exp5l.S.station='p2';Exp5l.render();const $=id=>document.getElementById(id);$('bNew').click();if($('sFlat'))$('sFlat').click();$('pRinse').click();$('pDraw').click()});
  neutral(await lab('svg.pipzoom'),'pipet close-up');neutral((await lab('#scene')).split(/(?<=\.) /).find(x=>/meniscus/.test(x))||'','pipet scene');
  await A.keyFocus('#pTiny',{same:true});const sr5=await srText();if(!/meniscus/.test(sr5))fail('letting soda out did not say where the meniscus is: "'+sr5+'"');
  await A.reflow('pipet bench');await A.sceneAfterTap('#pTiny');
  /* clean-up box: the refusal is announced */
  await js(()=>{const P=Exp5l.S.p2;P.saved=P.trials;P.trials=[];P.cur=-1;for(let i=0;i<4;i++)P.trials.push({part:2,status:'done',rough:false,w:{},pip:{},fl:{},flags:[],notes:[]});Exp5l.S.station='p2';Exp5l.render();document.getElementById('wsAdd').click();document.getElementById('wsSink').click()});
  const sr6=await srText();if(!/still pink/i.test(sr6))fail('clean-up refusal not announced: "'+sr6+'"');
  await js(()=>{const P=Exp5l.S.p2;P.trials=P.saved;delete P.saved;P.cur=P.trials.length-1;P.waste=0;Exp5l.render()});
  /* calculations and discussion */
  /* (5l's calculations need four kept trials: their keyboard check runs after the first careful robot, below) */
  /* reduced motion: the particle view starts paused */
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.waitForTimeout(150);
  const rm=await js(()=>{S.pmPause=null;S.tours={prelab:1,setup:1,pstart:1,bench:1,buret:1};S.station='p2';render();document.getElementById('bNew').click();if(document.getElementById('sFlat'))document.getElementById('sFlat').click();return new Promise(r=>setTimeout(()=>r({red:A11Y.reduced,txt:(document.getElementById('pmPause')||{}).textContent,raf:PM.raf}),200))});
  if(!rm.red||!/▶ Play/.test(rm.txt||'')||rm.raf)fail('reduced motion: particle view should start paused '+JSON.stringify(rm));
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log(`a11y: keyboard focus, live region, reader dialog + reading words, meniscus words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* axe + no sideways scroll on every station (pre-lab first), from a finished lab */
 const ax=async name=>{await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${name}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${name} scrolls sideways at 375 px (${wide} px)`)};
 await ax('prelab');
 const r0=await robot(page,'careful');
 /* a11y kit v1: a calc box by keyboard, from the finished lab (5l's calculations need four kept trials) */
 {const A=a11yChecks(page,fail);await page.evaluate(()=>{const c=Exp5l.S.calc;c.ok.n0=false;c.v.n0='';c.fb.n0='';Exp5l.S.station='calc';Exp5l.render()});
  await A.keyFocus('[data-ck="n0"]',{same:true});
  const inv3=await page.evaluate(()=>{const e=document.getElementById('c_n0');return [e.getAttribute('aria-invalid'),e.getAttribute('aria-describedby'),document.querySelector('[data-ck="n0"]').getAttribute('aria-label')].join('|')});
  if(inv3!=='true|f_n0|Check: Moles NaOH (mol), trial 1')fail('empty calc box: aria-invalid|describedby|name = '+inv3);
  await A.reflow('calculations');
  await page.evaluate(()=>{const e=document.getElementById('c_n0');e.value=Exp5l.answerFor('n0');e.dispatchEvent(new Event('input'));document.querySelector('[data-ck="n0"]').click()});
  if(!await page.evaluate(()=>Exp5l.S.calc.ok.n0))fail('could not put calc box n0 back')}
 {const A=a11yChecks(page,fail);for(const s of ['setup','p1','p2','calc','disc','report']){await page.evaluate(s=>{Exp5l.S.station=s;Exp5l.render()},s);await ax(s);await A.reflow(s+' (finished lab, side panels open)')}}
 const mid=await page.evaluate(()=>window.__axMid||[]);if(mid.length)fail('axe mid-titration: '+mid.join('; '));
 console.log('axe + 375 px: checked 7 screens + a live titration');
 /* Batch 4: credits & license card, PDF license line, head metadata */
 {const r=await page.evaluate(()=>{Exp5l.S.station='report';Exp5l.render();const $=id=>document.getElementById(id);
  const card=[...document.querySelectorAll('#srcBody .refcard')].find(e=>/📜 Credits & license/.test(e.textContent));
  const op=window.print;window.print=()=>{};$('pData').click();const p1=$('report').innerHTML;$('pCalc').click();const p2=$('report').innerHTML;$('report').innerHTML='';window.print=op;
  return {card:!!card,link:!!(card&&card.querySelector('a[href="../credits.html"]')),cc:!!(card&&card.querySelector('a[href="https://creativecommons.org/licenses/by/4.0/"]')),
   inBench:!!document.querySelector('#station #licCard, .howto #licCard'),p1:/CC BY 4\.0/.test(p1),p2:/CC BY 4\.0/.test(p2),
   meta:!!document.querySelector('meta[name=author]')&&!!document.querySelector('meta[name=description]')&&!!document.querySelector('link[rel=license]')}});
  if(!r.card)fail('no 📜 Credits & license card in the sources panel');if(!r.link)fail('credits card does not link to ../credits.html');if(!r.cc)fail('credits card has no CC BY 4.0 link');
  if(r.inBench)fail('credits card is on the bench or in How to use');if(!r.p1||!r.p2)fail('PDF HTML is missing the CC BY 4.0 line (PDF 1 '+r.p1+', PDF 2 '+r.p2+')');if(!r.meta)fail('head metadata (author, description, license) missing');
  console.log('credits card + PDF license line + metadata'+(r.card&&r.link&&r.cc&&!r.inBench&&r.p1&&r.p2&&r.meta?' OK':': see FAIL lines'))}
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'citric',url:URL,fail});
 console.log('careful 6 Down (M):',runs.map(r=>r.six).join(', '),'| vs true:',runs.map(r=>((r.raw/r.C6-1)*100).toFixed(1)+'%').join(', '),'| g per can:',runs.map(r=>r.gcan).join(', '));
 console.log('careful NaOH (M):',runs.map(r=>r.naoh.toFixed(4)+' vs '+r.M.toFixed(4)).join(', '));
 runs.forEach(r=>{if(Math.abs(r.raw/r.C6-1)>0.04)fail(`careful robot off by ${((r.raw/r.C6-1)*100).toFixed(1)} % from the true 6 Down`);
  if(!(r.six>=0.043&&r.six<=0.055))fail('careful 6 Down outside the class band: '+r.six);if(!(r.gcan>0.29&&r.gcan<0.40))fail('grams per can outside 0.29–0.40: '+r.gcan);
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 /* Batch 7: the student's own "Is this your endpoint?" answers are shown in the technique summary (📝, not scored) */
 runs.forEach((r,i)=>{if(!r.info.some(x=>/^Where you stopped on the curve: Part 1 trial 1, (right at|about \d+ drops? (past|before)) the equivalence point/.test(x)))fail('run '+(i+1)+': no "Where you stopped on the curve" row in the technique summary')});   /* Batch 7 */
 runs.forEach((r,i)=>{const row=r.info.find(x=>/^Your endpoint calls/.test(x));const no=r.said.reduce((a,x)=>a+x[1],0),yes=r.said.filter(x=>x[0]).length;
  if(!row)fail('run '+(i+1)+': no endpoint-calls row in the technique summary');
  else if(!new RegExp('Yes at .*'+(r.said.find(x=>x[0])||[''])[0]).test(row)||!new RegExp('No '+no+' time').test(row)||yes!==r.said.length)fail('run '+(i+1)+': endpoint-calls row does not match the answers '+JSON.stringify(r.said)+': '+row)});
 console.log('endpoint calls (careful run 1): '+(runs[0].info.find(x=>/^Your endpoint calls/.test(x))||'none'));
 if(new Set(runs.map(r=>r.six)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 await fresh();await statsArm(page);const s=await robot(page,'sloppy');console.log(`sloppy: 6 Down ${s.six} M (${((s.raw/s.C6-1)*100).toFixed(1)} % from true), ${s.techBad.length} habits flagged`);
 var statRun=await statsGrab(page);
 /* Batch 7: the waste step is in the technique summary */
 if(!s.techBad.some(x=>/^Waste not finished/.test(x)))fail('sloppy: unfinished waste step was not flagged in the technique summary');
 {const ok=await page.evaluate(()=>Exp5l.techniqueList().filter(x=>/^Waste/.test(x[1])));if(ok.length!==1||ok[0][0]!==false)fail('waste row missing or wrong in the sloppy summary '+JSON.stringify(ok))}
 if(!s.techBad.some(x=>/Part of a drop left on the flask wall/.test(x)))fail('sloppy: partial drops left on the wall were not flagged');
 if(!s.techBad.some(x=>/by difference went wrong/.test(x)))fail('sloppy: taring again before weighing the paper back was not flagged');
 console.log('bench taps (robot, bulk NaOH added by script): careful',runs.map(r=>r.taps).join(', '),'| sloppy',s.taps);
 if(s.techBad.length<6)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(Math.abs(s.raw/s.C6-1)<0.08)fail('sloppy robot was too accurate ('+((s.raw/s.C6-1)*100).toFixed(1)+' %)');
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp5l;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='citricLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
  const sp=await ctx.newPage();sp.on('pageerror',e=>errs.push(e.message));sp.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await sp.setViewportSize({width:375,height:667});
  for(const id of ids)for(const off of [false,true]){await sp.goto(URL);await sp.evaluate(a=>localStorage.setItem(a[0],a[1]),[KEY,B6[id]]);await sp.goto(URL);await sp.waitForTimeout(150);
   const r=await sp.evaluate(async a=>{const [id,off,G]=a;if(off)window.clearSticky=()=>{};window.scrollTo(0,0);const b=document.querySelector('#modes [data-m="'+id+'"]');if(!b||b.disabled)return {skip:'station button locked'};b.click();await new Promise(z=>setTimeout(z,30));
    const sc=document.querySelector('#station '+G+'>.scenecol'),c=document.querySelector('#station '+G+'>.ctl');if(!sc||!c)return {skip:'no bench'};
    const f=[...c.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),[role=slider]')].find(e=>e.getClientRects().length);if(!f)return {skip:'no button'};
    const s=sc.getBoundingClientRect(),k=f.getBoundingClientRect();return {name:f.id||f.getAttribute('aria-label')||f.textContent.trim().slice(0,30),cov:k.bottom>s.top+1||k.top<0}},[id,off,G]);
   if(r.skip){if(!off)fail('phone sticky check, '+id+': '+r.skip);continue}
   if(off){if(r.cov)wo++;continue}seen.push(id+' ('+r.name+')');if(r.cov)bad.push(id+' ('+r.name+')')}
  await sp.close();if(bad.length)fail('phone 375 × 667: the sticky picture covers the first bench button when the bench opens: '+bad.join(', '));
  console.log('Batch 6 phone 375 × 667, first bench button clear of the picture: '+seen.join(', ')+' (covered with clearSticky off: '+wo+')')}
 await statsCheck(browser,statRun,errs,fail);
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 5l check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
