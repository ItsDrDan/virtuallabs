#!/usr/bin/env node
/* Exp 7b check: a robot student taps through the whole Hess's law lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station (and the balance / weighing views) must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - keyboard focus, one live region, readings announced, 320 px reflow (+ text spacing), picture on screen after phone taps (a11y kit v1),
   - careful robots must land in a realistic band (C cal, three ΔH values, % error); a sloppy robot must get flagged.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-hess.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','hess','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode,axeAt){return page.evaluate(async([mode,axeAt])=>{
 const L=window.Exp7b,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful',views=[];let pastPeakRefused=false;
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+' / '+($('obs')||{}).textContent);if(e.disabled)throw new Error('disabled '+id);e.click();await tick()};
 const snap=async name=>{if(!axeAt)return;const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
  views.push([name,r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')),document.documentElement.scrollWidth])};
 const th=()=>$('thRead').querySelector('span').textContent.replace('🌡️','').replace('°C','').trim();
 const typeRec=async(box,btn,val)=>{$(box).value=val;await click(btn)};
 /* student-eye blocker 2026-12-02: the sloppy robot types the unit with the number; the lab must store only the number */
 const noUnit=()=>{const bad=Object.values(S().runs).flatMap(R=>Object.values(R.rec||{})).find(v=>/[a-z°]/i.test(String(v)));if(bad)throw new Error('typed unit stored: '+bad)};
 const recT=async()=>{await typeRec('tRec','tRecB',th()+(careful?'':' °C'));noUnit()};
 const recM=async()=>{await typeRec('mRec','mRecB',$('balRead').textContent.replace(' g','').trim()+(careful?'':' g'));noUnit()};
 const R=()=>L.curRun(),q=s=>document.querySelector(s);
 /* Batch 5: the lab clock runs by itself; the robot pauses it (⏸) and moves time with clockStep, so runs are repeatable */
 const step=async s=>{L.clockStep(s);await tick()};
 /* hold to fill the 50-mL cylinder (fast), then the dropper (slow) to the line; careful reads it to 39.9–40.3 mL, sloppy overshoots */
 const cv=()=>R().cyl?R().cyl.v:0;
 const fill=async to=>{let g=0;while(cv()<to-1.2&&g++<400)L.cylFlow(0.05,'fast');
  if(careful){g=0;while(cv()<39.9&&g++<400)L.cylFlow(0.1,'slow');L.render();await tick();g=0;while(cv()>40.3&&g++<6){await click('cylOut');let h=0;while(cv()<39.9&&h++<400)L.cylFlow(0.1,'slow')}}
  L.render();await tick();if(!(cv()>0))throw new Error('cylinder empty after filling')};
 const setH=async v=>{let g=0;while((S().thH??1)!==v&&g++<4)await click((S().thH??1)>v?'thUp':'thDn')};
 /* pre-lab (the six MOM questions) */
 const v=S().pre.v;document.querySelector('input[name=pre_p1][value="0"]').checked=true;[0,1,3].forEach(k=>document.querySelector(`[data-p2="${k}"]`).checked=true);
 const pu=$('prePur');pu.value='The purpose of Exp 7b is to test the accuracy of Hess’s law using calorimetry, by measuring the energy change of the complete reaction and of two individual reactions that add up to it.';pu.dispatchEvent(new Event('input'));
 await click(document.querySelector('[data-pc=pur]'));
 const hz=$('preHaz');hz.value='Aqueous ammonia can burn skin and eyes and the fumes irritate the lungs, so wear goggles, avoid skin contact, wash if any spills on you and keep the bottle covered.';hz.dispatchEvent(new Event('input'));await click(document.querySelector('[data-pc=haz]'));
 for(const q of ['hot','lid']){document.querySelector(`input[name=pre_${q}][value="0"]`).checked=true;await click(document.querySelector(`[data-pc=${q}]`))}
 $('pre_cs').value='3.82';await click(document.querySelector('[data-pc=cs]'));
 ['t0','t1','t2'].forEach(k=>$('pre_'+k).value=String(v.dir));await click(document.querySelector('[data-pc=tmp]'));
 if(!['pur','haz','hot','cs','tmp','lid'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* watch for the highest temperature: only the reading showing now can be recorded, so stop once the reading has not gone up for two 5-s steps */
 const peak=async()=>{let prev=+th(),rose=false,flat=0;const start=prev;
  for(let i=0;i<90;i++){await step(5);const t=+th();if(t>start+0.5)rose=true;if(t<=prev)flat++;else flat=0;if(rose&&flat>=2&&R().s<0.02)break;prev=t}
  return +th()};
 /* after mixing and before Tf is recorded, the graph must not show the trace after mixing (the student watches the thermometer) */
 const graphHidden=()=>{const tip=[...document.querySelectorAll('#station .panel .tip')].some(p=>/watch the thermometer itself/.test(p.textContent));
  if(!tip)throw new Error('live graph after mixing is showing before Tf is recorded ('+R().k+')')};
 const weigh=async()=>{await click('toBal');if(careful){if(S().runs[R().k].lid||R().lid)await click('lidOff');if($('dry'))await click('dry')}await snap('balance');await recM()};
 /* ---- station 1: heat capacity ---- */
 await click(q('[data-spd="0"]'));if(S().spd!==0)throw new Error('⏸ did not pause the lab clock');
 if(document.querySelector('#w5,#w30'))throw new Error('tap-to-wait buttons are still on the bench');
 await click('toBal');await recM();await click('toPlate');
 if($('addCold'))throw new Error('a one-tap 40. mL pour is still offered');await fill(careful?40:42.5);
 if(!/meniscus/.test(q('#scene').getAttribute('aria-label')))throw new Error('the cylinder picture does not describe the meniscus: '+q('#scene').getAttribute('aria-label'));
 await click('addCold');
 await click('toBal');if(careful&&$('dry'))await click('dry');await recM();await click('toPlate');
 if(careful)await click('stirOn');await click('lidOn');await click('thCup');await setH(careful?1:0);
 if(/above the stir bar|in the liquid/.test($('obs').textContent))throw new Error('placing the thermometer judges the height: '+$('obs').textContent);
 if(careful)await step(60);else await step(5);await recT();
 await click('fillCool');await fill(careful?40:41);await click('toBeaker');await click('thSide');await click('heat');
 if(/about 40|feels/.test($('obs').textContent))throw new Error('heating status judges the temperature: '+$('obs').textContent);
 {const hot=careful?39.5:49;let g=0;while(+th()<hot&&g++<200)await step(5)}await click('heatOff');await click('pour3');
 if(careful)await step(20);else await step(5);await recT();
 if(careful){await click('thCool');let g=0;await step(5);while(+th()>+R().rec.Tc+0.3&&g++<30)await step(5)}await click('thCup');   /* careful: cool the probe until it reads near the cold water */await click('lidOff');await click('pourWarm');if(careful)await click('lidOn');
 if(careful){const mx=await peak();graphHidden();$('tRec').value=mx.toFixed(1);await click('tRecB')}else{await step(5);await step(5);await recT()}
 if(!R().rec.Tf)throw new Error('cal Tf not recorded: '+$('obs').textContent);
 await weigh();await click('empty');if(!S().runs.cal.done)throw new Error('cal not done');
 /* ---- reactions ---- */
 const rxn=async k=>{const r=()=>S().runs[k];
  const v=careful?40:43;if(k==='comp'){await fill(v);await click('addN');await fill(v);await click('addW')}else if(k==='s1'){await fill(v);await click('addW')}else{await fill(v);await click('addN')}
  if(careful||k==='comp')await click('stirOn');await click('lidOn');await click('thCup');await setH(careful?1:2);if(careful)await step(120);else await step(5);await recT();
  if(k!=='s2'){await click('wpOn');if(careful)await click('wpTare');await snap('weighing');
   const rd=()=>+$('anaRead').textContent.replace(' g','').replace('−','-');const t2=careful?2.85:2.6,t3=careful?2.95:2.75;
   while(rd()<2.0)await click('sc1');while(rd()<t2)await click('sc2');while(rd()<t3)await click('sc3');while(rd()>3.25)await click('scOut');
   await typeRec('sRec','sRecB',$('anaRead').textContent.replace(' g','').trim());if(!r().rec.mS)throw new Error(k+' mS not recorded: '+$('obs').textContent);
   await click('lidOff');await click('addSalt');if(careful){while($('tap'))await click('tap')}}
  else{await click('thSide');await step(10);
   if(careful){const ti=+r().rec.Ti;let g=0;if(+th()>ti+0.15){await click('bath');while(+th()>ti+0.1&&g++<120)await step(5);await click('bathOut')}g=0;while(+th()<ti-0.1&&g++<90)await step(5);await click('thCup');await step(5)}else await click('thCup');
   await click('lidOff');await click('pourS1')}
  if(careful)await click('lidOn');
  if(careful){const mx=await peak();graphHidden();$('tRec').value=mx.toFixed(1);await click('tRecB')}
  else{for(let i=0;i<4;i++)await step(5);
   if(k==='comp'){/* wait long past the peak, then try to write down the peak seen earlier: it must be refused */
    const pk=()=>Math.max(...L.sinceAdd(R()).map(p=>p[1]));for(let i=0;i<60&&+th()>pk()-0.25;i++)await step(30);const top=pk();
    if(+th()<top-0.05){$('tRec').value=top.toFixed(1);await click('tRecB');if(r().rec.Tf)throw new Error('a past peak ('+top+') was accepted while the display showed '+th());
     if(!/earlier/.test($('obs').textContent))throw new Error('no reason given for refusing the past peak: '+$('obs').textContent);pastPeakRefused=true}}
   await recT()}
  if(!r().rec.Tf)throw new Error(k+' Tf not recorded: '+$('obs').textContent);
  await weigh();if(!r().rec.mT)throw new Error(k+' mT not recorded: '+$('obs').textContent);
  if(k==='s1')await click('save');else{if(!careful)await click('wasteSink');await click('wasteAq')}
  if(!r().done)throw new Error(k+' not done')};
 await click(document.querySelector('[data-m=comp]'));await rxn('comp');
 await click(document.querySelector('[data-m=steps]'));await snap('steps');await rxn('s1');await click(document.querySelector('[data-run=s2]'));await rxn('s2');
 /* ---- calculations: type the right numbers (rounded as the lab asks) ---- */
 L.S.station='calc';L.render();await tick();
 for(const k of L.CALC_KEYS){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));
  if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 const c=S().calc.v;
 L.S.station='disc';L.render();await tick();
 const ans=[`Hess's law says the sum of the steps should equal the complete reaction. My steps added to ${c.sum} kJ/mol and the complete reaction was ${c.compdH} kJ/mol, a ${c.perr} % error. Heat lost to the surroundings made my values less negative.`,
  `I found the heat capacity of the calorimeter with warm and cold water. Complete ${c.compdH}, Step 1 ${c.s1dH} and Step 2 ${c.s2dH} kJ/mol; all were exothermic. Percent error ${c.perr} %.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {pastPeakRefused,rec:{cal:S().runs.cal.rec,comp:S().runs.comp.rec,s1:S().runs.s1.rec,s2:S().runs.s2.rec},Ccal:+c.Ccal,dHc:+c.compdH,dH1:+c.s1dH,dH2:+c.s2dH,perr:+c.perr,techBad:tech.filter(t=>t.startsWith('⚠️')),views,
  dT:{cal:+c.cdT,comp:+c.compdT,s1:+c.s1dT,s2:+c.s2dT}};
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
const STAT_LAB='hess',STAT_CODE='Exp 7b',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp7b',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srNow=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));
  await js(()=>{Exp7b.S.tours={prelab:1,cal:1,comp:1,steps:1,calc:1,disc:1,report:1};Exp7b.render()});
  await A.keyFocus('[data-pc="cs"]',{same:true});            /* Check with an empty box: stays on that Check */
  const inv=await js(()=>{const e=document.getElementById('pre_cs');return e.getAttribute('aria-describedby')+'/'+e.getAttribute('aria-invalid')});if(inv!=='pfb_cs/true')fail('pre-lab box after an empty Check: describedby/invalid = '+inv);
  await A.keyFocus('[data-m="cal"]',{same:true});            /* station nav */
  await A.reflow('pre-lab');
  await js(()=>{const S=Exp7b.S;['pur','haz','hot','cs','tmp','lid'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 7b is to test Hess’s law using calorimetry on the complete reaction and its two steps.';Exp7b.render()});
  await A.keyFocus('#toBal');                                /* the button is replaced (now on the balance): focus goes to the status line */
  const sr0=await srNow(),ob0=await js(()=>document.activeElement.id==='obs'?document.activeElement.textContent:'');   /* focus on #obs reads it, so #sr skips the copy */
  if(!/balance/i.test(sr0+ob0))fail('moving to the balance was not announced: "'+sr0+'"');
  await A.reflow('balance view');await A.keyFocus('#toPlate');
  /* Batch 5 (B14): hold Space on the fill button: the cylinder fills while held, the picture describes the meniscus, focus stays */
  await js(()=>{const R=Exp7b.curRun();R.rec.mE=(Exp7b.S.env.cup).toFixed(4);Exp7b.render()});
  {const ok=await js(()=>{const b=document.getElementById('cylFill');if(!b)return 'no hold-to-fill button';b.focus();return document.activeElement===b?'':'no focus'});if(ok)fail('cylinder: '+ok);
   await page.keyboard.down(' ');await page.waitForTimeout(150);const prs=await js(()=>document.getElementById('cylFill').getAttribute('aria-pressed'));await page.waitForTimeout(1400);await page.keyboard.up(' ');await page.waitForTimeout(150);
   const c=await js(()=>({v:Exp7b.curRun().cyl&&Exp7b.curRun().cyl.v,lab:document.querySelector('#scene').getAttribute('aria-label'),a:document.activeElement&&document.activeElement.id,slow:!!document.getElementById('cylSlow')}));
   if(prs!=='true')fail('the fill button is not pressed while held');if(!(c.v>5))fail('holding Space did not fill the cylinder ('+c.v+')');if(!/meniscus/.test(c.lab))fail('cylinder picture words: "'+c.lab+'"');
   if(/\d+\.\d/.test(c.lab))fail('cylinder picture words give a reading: "'+c.lab+'"');if(c.a!=='cylFill')fail('focus left the hold button ('+c.a+')');if(!c.slow)fail('no dropper (slow) hold button');
   const tch=await js(()=>{const b=document.getElementById('cylFill'),e=new TouchEvent('touchstart',{cancelable:true,bubbles:true,touches:[]});b.dispatchEvent(e);return e.defaultPrevented});if(!tch)fail('the hold button does not block the iOS long-press')}
  await js(()=>{Exp7b.cylFlow(2.4,'fast');Exp7b.render();Exp7b.doAct('addCold')});
  /* Batch 7: the lab clock starts at 1× by default (fresh state and the pressed button) */
  {const d=await js(()=>{const p=[...document.querySelectorAll('[data-spd]')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.spd);return {spd:Exp7b.S.spd,pressed:p.join(','),fresh:Exp7b.fresh().spd}});
   if(d.spd!==1||d.fresh!==1||d.pressed!=='1')fail('the lab clock does not start at 1× '+JSON.stringify(d))}
  /* Batch 5: the lab clock (no Wait taps): speed buttons keep focus, are announced, and the reading changes by itself */
  await A.keyFocus('[data-spd="4"]',{same:true});const sr1=await srNow();if(!/lab clock/i.test(sr1))fail('the clock speed was not announced: "'+sr1+'"');
  await A.keyFocus('[data-spd="1"]',{same:true});
  {const t0=await js(()=>Exp7b.curRun().t);await page.waitForTimeout(1300);const t1=await js(()=>Exp7b.curRun().t);if(!(t1-t0>0.7))fail('the lab clock does not run by itself ('+t0+' → '+t1+')');
   await js(()=>document.querySelector('[data-spd="0"]').click());const t2=await js(()=>Exp7b.curRun().t);await page.waitForTimeout(700);const t3=await js(()=>Exp7b.curRun().t);if(t3!==t2)fail('⏸ did not stop the lab clock');
   await js(()=>document.querySelector('[data-spd="1"]').click())}
  /* Batch 5 (B3): a warm probe adds heat; a high tip in 40 mL is above the liquid; a low tip stalls the stir bar */
  {const p=await js(()=>{const L=Exp7b,S=L.S,keep=JSON.stringify(S),R=S.runs.comp,run=(Cth,Tth)=>{Object.assign(R,{m:40,c:4.184,T:22,Tth,loc:'cup',stir:true,lid:true,s:0,qP:0,tAdd:null,trace:[]});S.env.Cth=Cth;S.thH=1;L.tick(R,40);return R.T};
    const warm=run(2.5,40),cold=run(0,40);S.thH=0;const dry=!L.tipWet(R);S.thH=2;const kn=L.knocks(R);L.S=JSON.parse(keep);return {d:warm-cold,dry,kn}});
   if(!(p.d>0.1))fail('a warm thermometer did not warm the calorimeter (+'+p.d.toFixed(3)+' °C)');if(!p.dry)fail('a high tip in 40 mL should be above the liquid');if(!p.kn)fail('a low tip should stall the stir bar');
   await js(()=>Exp7b.render())}
  const lab=await js(()=>document.querySelector('#scene').getAttribute('aria-label'));if(!/reading \d+\.\d °C/.test(lab))fail('the calorimeter picture does not say the digital thermometer reading: "'+lab+'"');
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  const live=await js(()=>[...document.querySelectorAll('#station [aria-live],#station [role=status]')].map(e=>e.id||e.className).join(','));if(live)fail('live regions left inside #station: '+live);
  await A.reflow('calorimeter bench');await A.sceneAfterTap('[data-spd="4"]');await A.sceneAfterTap('#stirOn');
  const pv=await js(()=>{const c=document.getElementById('pmcv'),b=document.getElementById('pmPause');return !!(c&&b&&c.getAttribute('aria-describedby')==='pmCap')});if(!pv)fail('particle view has no ⏸ button or caption link');
  await A.quiet();                                           /* the particle view is running: the live region stays silent */
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* complete reaction: a wrong temperature reading marks its box invalid, pointing at the status line */
  await js(()=>{const L=Exp7b,S=L.S;S.runs.cal.done=true;S.station='comp';L.render();L.cylFlow(2.6,'fast');L.render();L.doAct('addN');L.cylFlow(2.6,'fast');L.render();L.doAct('addW');L.doAct('thCup');L.clockStep(60)});
  const hasT=await js(()=>!!document.getElementById('tRec'));
  if(!hasT)fail('no temperature box on the complete-reaction bench');else{
   await js(()=>{document.getElementById('tRec').value='99.9';document.getElementById('tRecB').click()});
   const inv2=await js(()=>{const e=document.getElementById('tRec');return e?e.getAttribute('aria-invalid')+'/'+e.getAttribute('aria-describedby'):'no box'});if(inv2!=='true/obs')fail('a rejected temperature does not mark its box: '+inv2);
   /* then the weighing: scoops announce the balance display, the picture stays on screen */
   await js(()=>{const L=Exp7b,e=document.getElementById('tRec');e.value=String(L.disp(L.curRun()).toFixed(1));L.doAct('recT');L.doAct('wpOn');L.doAct('wpTare')})}
  await A.keyFocus('#sc1',{same:true});const sr2=await srNow();if(!/balance reads/i.test(sr2))fail('a scoop was not announced with the balance display: "'+sr2+'"');
  await A.keyFocus('#sc3',{same:true});await A.sceneAfterTap('#sc2');await A.reflow('weighing view');
  /* reduced motion: the particle view starts paused */
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto(URL);await page.waitForTimeout(150);   /* no ?reset: the saved bench comes back */
  const rm=await js(()=>{const b=document.getElementById('pmPause');return b?b.textContent:'none'});if(!/Play/.test(rm))fail('reduced motion: the particle view is not paused ('+rm+')');
  await page.emulateMedia({reducedMotion:null});
  console.log(`a11y: keyboard focus, live region, readings announced, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* 2. axe on the pre-lab, then a careful run that also checks the balance and weighing views */
 const pre=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id)});if(pre.length)fail('axe on pre-lab: '+pre.join(', '));
 const r0=await robot(page,'careful',true);
 r0.views.forEach(([n,v,w])=>{if(v.length)fail(`axe on ${n}: ${v.join('; ')}`);if(w>376)fail(`${n} scrolls sideways (${w} px)`)});
 for(const s of ['cal','comp','steps','calc','disc','report']){
  await page.evaluate(s=>{Exp7b.S.station=s;Exp7b.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`);
  await a11yChecks(page,fail).reflow(s+' (after a careful run)')}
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
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful',false))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'hess',url:URL,fail});
 const col=k=>runs.map(r=>r[k]);
 console.log('careful C cal (kJ/°C):',col('Ccal').join(', '));
 console.log('careful ΔH complete:',col('dHc').join(', '),'| step 1:',col('dH1').join(', '),'| step 2:',col('dH2').join(', '));
 console.log('careful % error:',col('perr').join(', '),'| ΔT complete:',runs.map(r=>r.dT.comp).join(', '));
 runs.forEach(r=>{if(!(r.Ccal>0&&r.Ccal<0.06))fail('careful C cal out of band '+r.Ccal);if(!(r.dHc<-140&&r.dHc>-175))fail('careful ΔH complete out of band '+r.dHc);
  if(!(r.dH1<-55&&r.dH1>-78))fail('careful ΔH1 out of band '+r.dH1);if(!(r.dH2<-80&&r.dH2>-98))fail('careful ΔH2 out of band '+r.dH2);if(Math.abs(r.perr)>10)fail('careful % error over 10 % '+r.perr);
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 /* every careful number fits MyOpenMath's Data windows (1347585) */
 runs.forEach((r,i)=>{const R=r.rec,n=k=>+k,mE=n(R.cal.mE),bad=[];const w=(lab,x,lo,hi)=>{if(!(x>=lo&&x<=hi))bad.push(`${lab} ${x} not in ${lo}–${hi}`)};
  w('empty cal',mE,0,16);w('cal+cold',n(R.cal.mC),mE+35,mE+45);w('Tc',n(R.cal.Tc),17,29);w('Tw',n(R.cal.Tw),35,75);w('Tmix',n(R.cal.Tf),20,60);w('final mass',n(R.cal.mM),n(R.cal.mC)+25,n(R.cal.mC)+55);
  w('comp Ti',n(R.comp.Ti),6,40);w('comp CuSO4',n(R.comp.mS),2.7,3.3);w('comp Tf',n(R.comp.Tf),27,59);w('comp mass',n(R.comp.mT),mE+75,mE+95);
  w('s1 Ti',n(R.s1.Ti),18,28);w('s1 CuSO4',n(R.s1.mS),2.7,3.3);w('s1 Tf',n(R.s1.Tf),25,35);w('s1 mass',n(R.s1.mT),mE+35,mE+65);
  w('s2 Ti',n(R.s2.Ti),18,28);w('s2 Tf',n(R.s2.Tf),24,36);w('s2 mass',n(R.s2.mT),mE+75,mE+105);
  if(bad.length)fail(`careful run ${i+1} outside MOM windows: ${bad.join('; ')}`)});
 if(new Set(col('dHc')).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 /* 4. sloppy robot */
 await fresh();await statsArm(page);const s=await robot(page,'sloppy',false);console.log('sloppy: C cal',s.Ccal,'ΔH',s.dHc,s.dH1,s.dH2,'→',s.perr+' % error,',s.techBad.length+' habits flagged:',s.techBad.join(' / '));
 var statRun=await statsGrab(page);
 if(s.techBad.length<7)fail('sloppy robot only flagged '+s.techBad.length+' habits');
 if(!s.pastPeakRefused)fail('the sloppy robot could not test recording a past peak (the reading never fell)');
 if(!s.techBad.some(t=>/below the highest/.test(t)))fail('recording long after the peak was not flagged');
 /* Batch 5: the new sloppy habits show up in the summary (cylinder off the line, tip above the liquid, stir bar knocking, overheated warm water) */
 [[/40\. mL measure was off/,'cylinder off the line'],[/tip above the liquid/,'thermometer tip above the liquid'],[/knocked against the thermometer/,'stir bar knocking'],[/well past 40/,'overheated warm water']].forEach(([re,w])=>{if(!s.techBad.some(t=>re.test(t)))fail('sloppy '+w+' was not flagged')});
 if(!(s.Ccal<runs.reduce((a,r)=>Math.min(a,r.Ccal),1)))fail('the warm probe and high tip did not change the sloppy C cal ('+s.Ccal+')');
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp7b;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='hessLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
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
 console.log(fails?`${fails} problem(s)`:'Exp 7b check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
