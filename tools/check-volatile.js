#!/usr/bin/env node
/* Exp 6a check: a robot student taps through the whole volatile-liquid (Dumas) lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station and the bench views (heat, cool, balance) must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - no giveaway: while the flask is in the bath the clock runs at one steady speed (no slow-down near the last drop),
     there is no "in the flask" pill or "slow motion" text on screen, and the picture's accessible name carries only a
     neutral description of the liquid (careful robots judge "all gone" from that description, as a blind student would),
   - careful robots must land within ±10 % of the accepted molar mass with no technique notes,
   - a sloppy robot (thermometer on the bottom, no stirring, big foil skirt, 2 pipets, shallow clamp, temperature read early,
     flask pulled out with liquid left, short cooling, wet outside) must get flagged and land further off.
   - Batch 5 (A7, B7): setup and bench choice chips give no verdict on the bench; the reasons show in the report's technique summary
     (careful: all ✅, sloppy: ⚠️ for each bad choice). The flask comes out with the clamp; a bare hand gets a burn warning and the flask
     stays in. Cooling is press-and-hold under the tap (one real hold per run, quick taps after), judged with ✋ Touch the flask.
     A close-up of the flask bottom shows while it is in the bath. No message says whether liquid was left when it came out.
   Run from github/:  ~/.local/node/bin/node virtuallabs/tools/check-volatile.js [careful runs]
   (or ~/.local/node/bin/node run-checks.js virtuallabs) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','volatile','index.html');
const RUNS=+(process.argv[2]||4);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode,axeAt){return page.evaluate(async([mode,axeAt])=>{
 const L=window.Exp6a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful',views=[],speeds=[],giveaways=[];
 const q=sel=>document.querySelector(sel);
 const click=async el=>{const e=typeof el==='string'?($(el)||q(el)):el;if(!e)throw new Error('no button '+el+' at '+S().station);if(e.disabled)throw new Error('disabled '+el);e.click();await tick()};
 const snap=async name=>{if(!axeAt)return;const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
  views.push([name,r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')),document.documentElement.scrollWidth])};
 const sceneName=()=>{const sv=q('#sceneSvg svg');return sv?sv.getAttribute('aria-label'):''};
 const lookForGiveaways=()=>{const st=$('station').cloneNode(true);st.querySelectorAll('#liqObs,svg').forEach(x=>x.remove());const tx=st.textContent;
  if(/slow motion|watch closely|all vapor/i.test(tx))giveaways.push('station text: '+tx.match(/slow motion|watch closely|all vapor/i)[0]);
  if(q('#station .pill.liq'))giveaways.push('liquid pill on screen');
  const cap=$('pvCap');if(cap&&/take it out|now!/i.test(cap.textContent))giveaways.push('particle caption: '+cap.textContent)};
 /* real time is replaced by calls to the lab's own clock step (dt = real seconds) */
 const run=async(sec,dt=1)=>{for(let x=0;x<sec;x+=dt)L.clockStep(dt);await tick()};
 const weigh=async()=>{if(careful){await click('bZero');if($('bDoors')&&L.BAL.doors!=='closed')await click('bDoors')}
  await click('bPan');for(let k=0;k<12;k++)L.balTick();
  /* copy the display, the way a student does (2026-12-02): L.balText() drew a new noisy value that the display never showed, so
     with the doors open (±0.0006 g) about 3 open-door weighings in 100 (simulated) fell outside what the balance had shown and the robot was refused */
  $("balRec").value=$('balRead').textContent.replace(/ g$/,'')+(careful?'':' g');await click('bRec');   /* student-eye blocker 2026-12-02: sloppy types the unit */
  if(/[a-z]/i.test(String(S().empty_rec||''))||S().trials&&S().trials.some(x=>/[a-z]/i.test(String(x.massRec||''))))throw new Error('typed unit stored with a mass')};
 const hold=async(id,done,max=15000)=>{const b=$(id);if(!b)throw new Error('no hold button '+id);b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,button:0}));
  const t0=Date.now();while(!done()&&Date.now()-t0<max)await new Promise(r=>setTimeout(r,25));b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,button:0}));await tick()};
 const verdicts=[];const noVerdict=w=>{const tx=$('station').textContent;const m=tx.match(/Careful: the bottom glass|Stirring keeps|Without stirring|Small and snug|Make a small cap|That’s the spot|Too much flask above|If water touches the foil|liquid still inside\. That liquid|Fill it to the very top|Yes, all the way/);if(m)verdicts.push(w+': '+m[0])};
 /* ---- station 1: set up ---- */
 await click('[data-heat=plate]');await click(careful?'[data-therm=ok]':'[data-therm=bottom]');await click(careful?'[data-stir=on]':'[data-stir=off]');
 await click('plateBtn');
 $('pRec').value=S().env.P.toFixed(2);await click('pBtn');
 await click(careful?'[data-foil=cap]':'[data-foil=skirt]');noVerdict('setup chips');
 await weigh();if(!S().empty_OK)throw new Error('empty flask not recorded: '+($('balFb')||{}).textContent);
 await click(`[data-unk=${S().unk}]`);await snap('setup');
 if(!q('[data-go=trials]'))throw new Error('setup not done');await click('[data-go=trials]');
 /* ---- station 2: four trials ---- */
 const notes=[],cools=[];
 for(let i=0;i<4;i++){
  if($('hole'))await click('hole');
  const want=careful?5:2;for(let k=0;k<want;k++)await click('pump');await click('addDone');if(L.curTrial().step==='add')await click('addDone');
  await click(careful?'[data-depth=good]':'[data-depth=low]');noVerdict('depth chip');
  let g=0;while((L.thermoRead())<87&&g++<400)await run(4);await click('lower');if(L.curTrial().step!=='heat')throw new Error('flask not lowered: '+($('lowFb')||{}).textContent);
  if(i===0)await snap('heat');if(!/bottom of the flask/.test(($('sceneSvg')||{}).textContent||''))throw new Error('no close-up of the flask bottom while it is in the bath');
  const t=()=>L.curTrial();let steps=0,c0=null;
  while(t().step==='heat'&&steps++<6000){
   const before=S().clock;L.clockStep(0.25);speeds.push(+((S().clock-before)/0.25).toFixed(3));
   if(steps%40===0){await tick();lookForGiveaways()}
   const name=sceneName(),obs=($('liqObs')||{}).textContent||'';
   if(!/In the flask: /.test(name))throw new Error('picture has no liquid description: '+name);
   if(c0==null)c0=name;
   if(!t().Trec){const early=!careful&&/liquid/.test(obs),late=careful&&/one small drop|a few drops/.test(obs);
    if(early||late){await tick();$('tRec').value=careful?$('thermo2').textContent.replace(' °C',''):$('thermo2').textContent;await click('tBtn');if(!t().Trec)throw new Error('temperature not recorded: '+$('heatFb').textContent);if(/[°C]/.test(t().Trec))throw new Error('typed unit stored with the temperature: '+t().Trec)}}
   if(careful&&/no liquid visible/.test(obs)&&t().Trec){await click('remove');break}
   if(!careful&&/a small puddle|a few drops|one small drop/.test(obs)&&t().Trec){
    if(i===0){await click('grab');if(t().step!=='heat'||!/Ouch/.test($('obs').textContent))throw new Error('a bare hand should get a burn warning and leave the flask in: '+$('obs').textContent)}
    await click('remove');break}}
  if(t().step!=='cool')throw new Error('flask never removed (trial '+(i+1)+')');
  if(i===0)await snap('cool');noVerdict('out of the bath');
  /* cool under the tap: a real hold in trial 1 (15× time while held), quick taps after; the careful robot touches the flask until it feels cool */
  if(careful){if(i===0)await hold('tap',()=>t().cool>=60);let k=0;while(k++<12){await click('feel');if(/feels cool, about room temperature/.test($('obs').textContent))break;await click('tap')}
   if(!/feels cool/.test($('obs').textContent))throw new Error('the flask never felt cool: '+$('obs').textContent)}
  else await click('tap');
  if(careful&&$('dry').getAttribute('aria-pressed')!=='true')await click('dry');   /* a toggle button now (Batch 2) */
  await click('toBal');if(i===0)await snap('balance');
  await weigh();if(t().step!=='done')throw new Error('trial mass not recorded: '+($('balFb')||{}).textContent);
  notes.push(...t().notes);cools.push(t().cool);
  if($('nextT'))await click('nextT')}
 if(!q('[data-go=water]'))throw new Error('trials not done');await click('[data-go=water]');
 /* ---- station 3: flask volume ---- */
 await click('[data-waste=halo]');await click(careful?'[data-fill=brim]':'[data-fill=neck]');noVerdict('water fill chip');
 if($('lid').getAttribute('aria-pressed')!=='true')await click('lid');
 if($('wdry')&&careful&&$('wdry').getAttribute('aria-pressed')!=='true')await click('wdry');
 await click('[data-bal=top]');await weigh();if(!S().water.recOK)throw new Error('water mass not recorded: '+($('balFb')||{}).textContent);
 await click('[data-plate=bench]');await snap('water');
 /* ---- station 4: calculations (the robot types the right numbers for its own data) ---- */
 S().station='calc';L.render();await tick();
 for(const k of L.CALC_KEYS()){let e=$('c_'+k);if(!e){L.render();await tick();e=$('c_'+k)}if(!e)throw new Error('no box c_'+k);
  e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(q(`[data-ck="${k}"]`));
  if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 const v=S().calc.v;
 return {perr:+v.perr,favg:+v.favg,unk:S().unk,notes,views,giveaways,speeds:[...new Set(speeds)],verdicts,cools,tech:L.techSummary(),report:L.dataRecordHTML()}
},[mode,axeAt])}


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
const STAT_LAB='volatile',STAT_CODE='Exp 6a',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp6a',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async(u)=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1'+(u?'&u='+u:''));
  await page.evaluate(()=>{const p=document.getElementById('tourpop');if(p)p.remove()});await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture, ⏸ pause (a11y kit v1, Batch 2) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srText=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));
  const clickAll=async ids=>js(ids=>{for(const id of ids){const e=document.getElementById(id)||document.querySelector(id);if(!e)throw new Error('no '+id+' at '+Exp6a.S.station);e.click()}},ids);
  await page.keyboard.press('Escape');await js(()=>{Exp6a.S.tours={setup:1,trials:1,water:1,calc:1,disc:1,report:1};Exp6a.render()});
  await A.reflow('setup');
  await A.keyFocus('[data-m="setup"]',{same:true});
  await A.keyFocus('[data-heat="plate"]',{same:true});if(!/hot plate/i.test(await srText()))fail('heat-source choice was not announced');
  const hp=await js(()=>document.querySelector('[data-heat="plate"]').getAttribute('aria-pressed')+'/'+document.querySelector('[data-heat="burner"]').getAttribute('aria-pressed'));if(hp!=='true/false')fail('heat chips: aria-pressed '+hp);
  await A.keyFocus('[data-therm="ok"]',{same:true});await A.keyFocus('[data-stir="on"]',{same:true});
  /* #9 the hot-plate dial keeps focus on arrow keys and says "setting n of 10" */
  const d0=await js(()=>{const d=document.getElementById('dial');d.focus();return +d.value});
  await page.keyboard.press('ArrowLeft');await page.waitForTimeout(60);await page.keyboard.press('ArrowLeft');await page.waitForTimeout(60);
  const dl=await js(()=>{const d=document.activeElement;return {id:d.id,v:+d.value,vt:d.getAttribute('aria-valuetext'),dial:Exp6a.S.plate.dial}});
  if(dl.id!=='dial'||dl.v!==d0-2||dl.dial!==d0-2)fail(`hot-plate dial: 2 arrow presses should move it 2 steps and keep focus (focus ${dl.id}, ${d0} → ${dl.v}, saved ${dl.dial})`);
  if(dl.vt!==`setting ${d0-2} of 10`)fail('hot-plate dial aria-valuetext: '+dl.vt);
  await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.waitForTimeout(60);
  await A.keyFocus('#plateBtn',{same:true});
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  await A.reflow('setup, bath heating');await A.quiet();             /* the bath thermometer ticks: nothing may talk */
  await js(()=>{const $=id=>document.getElementById(id);$('pRec').value='1';$('pBtn').click()});
  const pinv=await js(()=>document.getElementById('pRec').getAttribute('aria-invalid')+'|'+document.getElementById('pRec').getAttribute('aria-describedby'));if(pinv!=='true|pFb')fail('a wrong pressure does not mark its box invalid: '+pinv);
  await js(()=>{const $=id=>document.getElementById(id);$('pRec').value=Exp6a.S.env.P.toFixed(2);$('pBtn').click();document.querySelector('[data-foil=cap]').click()});
  await A.keyFocus('#bZero',{same:true});if(!/balance reads/i.test(await srText()))fail('Zero was not announced with the reading');
  await A.keyFocus('#bDoors',{same:true});await A.keyFocus('#bPan',{same:true});
  await js(()=>{const $=id=>document.getElementById(id);for(let k=0;k<12;k++)Exp6a.balTick();$('balRec').value=Exp6a.balText();$('bRec').click();document.querySelector(`[data-unk=${Exp6a.S.unk}]`).click();document.querySelector('[data-go=trials]').click()});
  /* trials bench */
  await A.keyFocus('#hole');await A.keyFocus('#pump',{same:true});
  if(!/pipet/.test(await srText()))fail('adding a pipet was not announced');
  await A.sceneAfterTap('#pump');await A.reflow('trials: add');
  const halo=await js(()=>[...document.querySelectorAll('#sceneSvg text')].filter(t=>/^(100|200|300|400|500|600 mL)$/.test(t.textContent)).map(t=>t.getAttribute('paint-order')).join());
  if(!/^(stroke,)+stroke$/.test(halo))fail('bath scale numbers have no dark halo (#20): '+halo);
  await js(()=>{const $=id=>document.getElementById(id);while(Exp6a.curTrial().pumps<5)$('pump').click()});
  await A.keyFocus('#addDone');
  await A.keyFocus('[data-depth="good"]',{same:true});
  await js(()=>{let g=0;while(Exp6a.thermoRead()<87&&g++<400)for(let x=0;x<4;x++)Exp6a.clockStep(1)});
  await A.keyFocus('#lower');
  if(await js(()=>Exp6a.curTrial().step)!=='heat')fail('could not lower the flask for the a11y test');
  else{
   /* #15 ⏸ Pause stops the clock and reads out what is in the flask */
   await A.keyFocus('#pause',{same:true});
   const pz=await js(()=>{const c0=Exp6a.S.clock;Exp6a.clockStep(5);return {same:Exp6a.S.clock===c0,speed:document.getElementById('speed').textContent,label:document.getElementById('pause').textContent}});
   if(!pz.same)fail('⏸ Pause did not stop the clock');if(!/paused/.test(pz.speed)||!/Resume/.test(pz.label))fail(`pause shows no paused state (speed "${pz.speed}", button "${pz.label}")`);
   const sp=await srText();if(!/Paused\. In the flask: /.test(sp))fail('pause did not read out the flask: "'+sp+'"');
   await A.keyFocus('#pause',{same:true});if(await js(()=>{const c0=Exp6a.S.clock;Exp6a.clockStep(1);return Exp6a.S.clock===c0}))fail('the clock did not run again after Resume');
   await A.keyFocus('#dial2',{same:true});
   await A.sceneAfterTap('#pause');await A.sceneAfterTap('#pause');
   await A.reflow('trials: heat');await A.quiet();
   /* the last drop: read out once, then the flask comes out */
   const said=await js(()=>{const sr=document.getElementById('sr'),log=[];const m=new MutationObserver(()=>{if(sr.textContent)log.push(sr.textContent)});m.observe(sr,{childList:true,characterData:true,subtree:true});
    let n=0;while(Exp6a.curTrial().L>0&&n++<20000)Exp6a.clockStep(0.25);for(let k=0;k<40;k++)Exp6a.clockStep(0.25);
    return new Promise(r=>setTimeout(()=>{m.disconnect();r(log.filter(t=>/last of the liquid/.test(t)).length)},300))});
   if(said!==1)fail(`"The last of the liquid just vaporized" should be read out once, was ${said} times`);
   await A.keyFocus('#remove');
   /* Batch 5: cooling under the tap. A quick Enter = 30 s; holding Space runs 15× time while held; focus stays on the button */
   const c0=await js(()=>Exp6a.curTrial().cool||0);await A.keyFocus('#tap',{same:true});const c1=await js(()=>Exp6a.curTrial().cool||0);
   if(c1-c0!==30)fail(`a quick Enter on the tap should add 30 s of cooling (${c0} → ${c1})`);
   await js(()=>document.getElementById('tap').focus());await page.keyboard.down(' ');await page.waitForTimeout(1000);
   const pr=await js(()=>document.getElementById('tap').getAttribute('aria-pressed'));await page.keyboard.up(' ');await page.waitForTimeout(120);
   const c2=await js(()=>Exp6a.curTrial().cool||0),fo=await js(()=>document.activeElement.id);
   if(pr!=='true')fail('holding Space does not press the tap button');if(!(c2-c1>=11&&c2-c1<=19))fail(`1 s of Space hold should add about 15 s of cooling (${c1} → ${c2})`);if(fo!=='tap')fail('focus left the tap button after the hold: '+fo);
   if(!/Under the cold tap for/.test(await srText()))fail('letting go of the tap was not read out');
   await A.keyFocus('#feel',{same:true});const fl=await srText();if(!/feels (hot|warm|slightly warm|cool)/.test(fl))fail('✋ Touch the flask did not say how it feels: "'+fl+'"');
   /* "Dry the outside" is a toggle button, not a checkbox (iOS quick taps) */
   const isBtn=await js(()=>{const d=document.getElementById('dry');return d&&d.tagName==='BUTTON'});if(!isBtn)fail('"Dry the outside" is not a toggle button');
   else{await A.keyFocus('#dry',{same:true});const d1=await js(()=>document.getElementById('dry').getAttribute('aria-pressed')+'/'+Exp6a.curTrial().dried);
    await A.keyFocus('#dry',{same:true});const d2=await js(()=>document.getElementById('dry').getAttribute('aria-pressed')+'/'+Exp6a.curTrial().dried);
    if(d1!=='true/true'||d2!=='false/false')fail(`dry toggle: ${d1} then ${d2}`)}
   await A.sceneAfterTap('#feel');await A.reflow('trials: cool')}
  /* particle view ⏸/▶ */
  const pv=await js(()=>{const b=document.getElementById('pvPause');if(!b)return 'none';const t0=b.textContent;b.click();return t0+' → '+b.textContent});
  if(!/⏸ Pause the motion → ▶ Play the motion/.test(pv))fail('particle view pause button: '+pv);
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  console.log(`a11y: keyboard focus, dial, live region, ⏸ pause, last-drop line, toggles, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* 2. a careful run that also checks axe on the bench views, then axe on every station */
 const r0=await robot(page,'careful',true);
 r0.views.forEach(([n,v,w])=>{if(v.length)fail(`axe on ${n}: ${v.join('; ')}`);if(w>376)fail(`${n} scrolls sideways (${w} px)`)});
 const A=a11yChecks(page,fail);
 for(const s of ['setup','trials','water','calc','disc','report']){
  await page.evaluate(s=>{Exp6a.S.station=s;Exp6a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await A.reflow(s);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)}
 console.log('axe + 375 px: checked 6 stations + '+r0.views.length+' bench views');
 /* Batch 4: 📜 Credits & license card (in 📚 Where this data comes from, links to ../credits.html, axe clean), head metadata,
    and the "CC BY 4.0" license line at the bottom of both PDFs (Data Record, Show Your Work) */
 {const r=await page.evaluate(async()=>{const c=document.getElementById('creditsCard'),src=document.getElementById('srcPanel');if(src)src.open=true;
   const out={card:!!c,inSrc:!!(c&&src&&src.contains(c)),title:!!(c&&/📜 Credits & license/.test(c.textContent)),link:!!(c&&c.querySelector('a[href="../credits.html"]')),
    cc:!!(c&&c.querySelector('a[href="https://creativecommons.org/licenses/by/4.0/"]')),meta:!!(document.querySelector('meta[name=author]')&&document.querySelector('meta[name=description]')&&document.querySelector('link[rel=license]')),pdf:[]};
   const ax=await axe.run(src||document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});out.axe=ax.violations.map(v=>v.id);
   const wp=window.print;window.print=()=>out.pdf.push(document.getElementById('report').innerHTML);
   ['pData','pCalc'].forEach(id=>{const b=document.getElementById(id);if(b)b.click()});window.print=wp;document.getElementById('report').innerHTML='';return out});
  const f0=fails;if(!r.card)fail('no 📜 Credits & license card');else{if(!r.inSrc)fail('credits card is not in the 📚 sources panel');if(!r.title)fail('credits card title');if(!r.link)fail('credits card does not link to ../credits.html');if(!r.cc)fail('credits card has no CC BY 4.0 link')}
  if(!r.meta)fail('head is missing author/description/license metadata');if(r.axe.length)fail('axe on the sources panel: '+r.axe.join(', '));
  if(r.pdf.length!==2)fail('expected 2 PDFs from the report station, got '+r.pdf.length);r.pdf.forEach((h,i)=>{if(!/CC BY 4\.0/.test(h)||!/licline/.test(h))fail(`PDF ${i+1} has no CC BY 4.0 license line`)});
  console.log('credits card + metadata + PDF license line'+(fails===f0?' OK':': see FAIL lines'))}
 /* 3. careful robots, one per unknown at least */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh('ABC'[i%3]);runs.push(await robot(page,'careful',false))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'volatile',url:URL,fail});
 console.log('careful % error:',runs.map(r=>r.unk+' '+r.perr).join(', '));
 runs.forEach(r=>{if(Math.abs(r.perr)>10)fail(`careful % error over 10 % (unknown ${r.unk}): ${r.perr}`);
  if(r.notes.length)fail('careful robot got technique notes: '+r.notes.join(' / '));
  if(r.giveaways.length)fail('giveaway on screen: '+[...new Set(r.giveaways)].join(' / '));
  if(r.speeds.length!==1)fail('clock speed changed while the flask was in the bath: '+r.speeds.join(', '));
  if(r.verdicts.length)fail('a verdict shows on the bench: '+r.verdicts.join(' / '));
  if(r.tech.some(x=>/^⚠️/.test(x))||!r.tech.every(x=>/^✅/.test(x)))fail('careful technique summary has a ⚠️: '+r.tech.join(' / '));
  if(!/Technique summary/.test(r.report))fail('the Data Record has no technique summary')});
 console.log('careful cooling (s per trial):',runs.map(r=>r.cools.join('/')).join(', '));
 console.log('clock speed in the bath (sim s per real s):',[...new Set(runs.flatMap(r=>r.speeds))].join(', '));
 /* 4. sloppy robot */
 await fresh('A');await statsArm(page);const s=await robot(page,'sloppy',false);
 var statRun=await statsGrab(page);
 console.log('sloppy: unknown',s.unk,'→',s.perr+' % error,',s.notes.length,'notes:',[...new Set(s.notes)].slice(0,6).join(' / '));
 if(s.notes.length<12)fail('sloppy robot only got '+s.notes.length+' technique notes');
 if(!(Math.abs(s.perr)>Math.max(...runs.map(r=>Math.abs(r.perr)))))fail('sloppy robot was not further off than the careful ones ('+s.perr+' %)');
 if(!s.notes.some(n=>/still in the flask/.test(n)))fail('sloppy robot pulled the flask out with liquid but was not flagged');
 if(s.verdicts.length)fail('a verdict shows on the sloppy bench: '+s.verdicts.join(' / '));
 for(const [w,re] of [['thermometer',/Thermometer tip resting on the bottom/],['stirring',/No stirring/],['foil',/big foil lid/],['shallow clamp',/clamped shallow \(4 of 4/],['bare hand',/by hand 1 time/],['water fill',/up to where the neck starts/]])
  if(!s.tech.some(x=>/^⚠️/.test(x)&&re.test(x)))fail(`sloppy technique summary has no ⚠️ for the ${w}: `+s.tech.join(' / '));
 console.log('sloppy technique summary:',s.tech.filter(x=>/^⚠️/.test(x)).length,'⚠️ lines');
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp6a;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='volatileLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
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
 console.log(fails?`${fails} problem(s)`:'Exp 6a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
