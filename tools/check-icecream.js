#!/usr/bin/env node
/* Exp 14b check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - keyboard focus, one live region, thermometer words, 320 px reflow (+ text spacing), picture on screen after phone taps (a11y kit v1),
   - careful robots must land in a realistic band (ice/salt bath about −10 to −16 °C, molality 2.7–4.3 m, ice cream set),
   - a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-icecream.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','icecream','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode,axeAt){return page.evaluate(async([mode,axeAt])=>{
 const L=window.Exp14b,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+L.S.station+': '+(($('obs')||{}).textContent||''));e.click();await tick()};
 const S=()=>L.S,careful=mode==='careful';let midRock=[],midW=0;
 /* pre-lab */
 const pv=S().pre.v;$('pre_p1').value='0';
 const pu=$('prePur');pu.value='The purpose of Exp 14b is to observe the freezing point depression caused by salt in ice water and to determine the molality of the salt water.';pu.dispatchEvent(new Event('input'));
 await click(document.querySelector('[data-pc=pur]'));
 document.querySelector('input[name=pre_c][value="0"]').checked=true;await click(document.querySelector('[data-pc=coll]'));
 ['2','3','1'].forEach((v,k)=>$('pre_vh'+k).value=v);await click(document.querySelector('[data-pc=vh]'));
 document.querySelector('input[name=pre_h][value="0"]').checked=true;await click(document.querySelector('[data-pc=heat]'));
 $("pre_calc").value=(-pv.fp/3.72).toPrecision(3);await click(document.querySelector('[data-pc=calc]'));
 if(!['pur','coll','vh','heat','calc'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+document.getElementById('station').textContent.slice(0,400));
 /* mix */
 /* Batch 5 (B12): dry cup + level for sugar, a spoon for vanilla, hold to pour the milk to the 1-cup line */
 const q=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 await click(q(`[data-scup="${careful?'¼ cup':'⅓ cup'}"]`));await click('mSugar');
 if(/1 cup|¼ cup sugar is in/.test($('obs').textContent))throw new Error('scoop status gives the amount away: '+$('obs').textContent);
 if(careful)await click('mLevel');await click('mSugarIn');
 await click(q(`[data-vsp="${careful?'½ tsp':'1 tsp'}"]`));await click('mVan');
 const pour=async(to,how)=>{const b=$('mPour');if(!b)throw new Error('no hold-to-pour button');
  if(how==='key')b.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));else b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:7}));
  if(b.getAttribute('aria-pressed')!=='true')throw new Error('hold button is not pressed while held');
  for(let k=0;k<400&&(S().mix.mlV||0)<to;k++)await wait(20);
  if(how==='key')b.dispatchEvent(new KeyboardEvent('keyup',{key:' ',bubbles:true}));else b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:7}));await tick()};
 if(careful){await pour(229,'key');let g=0;while(S().mix.mlV>244&&g++<6)await click('mBack');if(S().mix.mlV<229)await pour(232,'key')}else await pour(285,'ptr');
 if(/\bcup\b.*line|right amount|enough/i.test($('obs').textContent))throw new Error('pouring status judges the amount: '+$('obs').textContent);
 await click('mMilk');await click(careful?'mSealS':'mSealQ');
 L.S.station='ice';L.render();await tick();
 /* ice water */
 const read=()=>{const v=L.thShown();return (Math.round(v*10)/10).toFixed(1)};
 await click('iIce');
 if(careful){while(S().bag.W<30)await click('iWait')}else await click('iWait');
 await click('iOpen');await click(careful?'iTL':'iTC');
 /* Batch 7: the 💡 hint says what to watch, never whether the column is moving now */
 if(careful){await click('tHint');const h=$('obs').textContent;if(!/Watch the top of the column/.test(h)||/is still moving|still (falling|rising)/.test(h))throw new Error('reading hint judges the column: '+h)}
 if(careful){for(let k=0;k<12&&!L.steady();k++)await click('iSettle')}
 else{S().th.Tr+=2;if(L.steady())throw new Error('could not make the column move')}   /* sloppy reads a moving column */
 $('iRec').value=read();await click('iRecB');if(!S().ice.recOK)throw new Error('ice reading not recorded: '+$('iFb').textContent);
 /* Batch 7: no steadiness verdict right after recording (it goes to the technique summary and report notes) */
 if(/still moving|still changing/i.test($('iFb').textContent+$('obs').textContent))throw new Error('recording judged the column: '+$('iFb').textContent+' | '+$('obs').textContent);
 if(S().ice.steady!==careful)throw new Error('steadiness not stored with the reading ('+S().ice.steady+')');
 await click('iClose');
 L.S.station='salt';L.render();await tick();
 /* salt and rock */
 await click(careful?'sOut':'sLeave');await click(careful?'sCup125':'sCup80');await click('sScoop');if(careful)await click('sLevel');await click('sPour');
 await click('sSeal');await click(careful?'sHoldSeal':'sHoldBag');
 /* no done-meter: the careful robot squeezes the quart bag and judges the feel itself */
 const feel=async()=>{await click('sFeel');return $('obs').textContent};
 if(document.querySelector('#station .state')||/\bMix\b/.test(document.querySelector('#station .gauges').textContent))throw new Error('the Mix gauge is still on the salt station');
 if(!$('sOpen'))throw new Error('Open the bag should be there from the start of rocking');   /* Batch 5: open any time */
 if(careful){await click('sRock5');await click('sRock5');while(!/firm|hard/.test(await feel())&&S().salt.rockS<900)await click('sRock1');
  if(S().bag.f<0.4)throw new Error('the mix felt firm but was not set (f = '+S().bag.f+')');
  if(axeAt){const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});midRock=r.violations.map(v=>v.id+' ('+v.nodes.length+')');midW=document.documentElement.scrollWidth}}
 else{await click('sRock5')}
 await click('sOpen');await click(careful?'sTL':'sTC');
 if(careful){for(let k=0;k<12&&!L.steady();k++)await click('sSettle')}
 $('sRec').value=read();await click('sRecB');if(!S().salt.recOK)throw new Error('salt reading not recorded: '+$('sFb').textContent);
 await click(careful?'sWipe':'sRight');await click('sPic');
 /* calculations */
 L.S.station='calc';L.render();await tick();
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const k of ['dT','i','m'])await typeKey(k);
 /* discussion: run the salt bench, write answers */
 L.S.station='disc';L.render();await tick();
 for(const m of [0,30,125,375])await click('bm'+m);
 const v=S().calc.v,b=S().bench;
 const ans=['Salt ions get in the way and slow freezing, but melting keeps going. Melting is endothermic and absorbs energy from the bag and the mix, so the temperature drops.',
  `More salt made the bath colder (${b[375].T} with 375 mL), but it levels off because salt stays undissolved; only dissolved ions count. With too little salt the mix was not cold enough to freeze.`,
  `I added salt to ice water and its freezing point dropped from ${S().ice.rec} to ${S().salt.rec} °C, a ΔTf of ${v.dT} °C and a molality of ${v.m} m. My ice cream froze.`];
 for(let i=0;i<3;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {midRock,midW,ice:+S().ice.rec,salt:+S().salt.rec,dT:+v.dT,m:+v.m,f:S().bag.f,rock:S().salt.rockS,salty:S().salt.salty,bench:Object.fromEntries(Object.entries(b).map(([k,r])=>[k,r.T])),techBad:tech.filter(t=>t.startsWith('⚠️'))};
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
const STAT_LAB='icecream',STAT_CODE='Exp 14b',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp14b',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture, reading words (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srNow=()=>js(()=>new Promise(r=>setTimeout(()=>{const a=document.activeElement;r(((document.getElementById('sr')||{}).textContent||'')+(a&&a.id==='obs'?' '+a.textContent:''))},200)));   /* focus on #obs reads it, so #sr skips the copy */
  await js(()=>{Exp14b.S.tours={prelab:1,mix:1,ice:1,salt:1,calc:1,disc:1,report:1};Exp14b.render()});
  await A.keyFocus('[data-pc="calc"]',{same:true});          /* Check with an empty box: stays on that Check */
  const inv=await js(()=>{const e=document.getElementById('pre_calc');return e.getAttribute('aria-describedby')+'/'+e.getAttribute('aria-invalid')});if(inv!=='pfb_calc/true')fail('pre-lab box after an empty Check: describedby/invalid = '+inv);
  await A.keyFocus('[data-m="mix"]',{same:true});
  await A.reflow('pre-lab');
  await js(()=>{const S=Exp14b.S;['pur','coll','vh','heat','calc'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 14b is to observe freezing point depression and determine the molality of salt water.';Exp14b.render()});
  await A.keyFocus('[data-scup="¼ cup"]',{same:true});await A.keyFocus('#mSugar');const sr0=await srNow();if(!/scoop sugar/i.test(sr0))fail('scooping sugar was not announced: "'+sr0+'"');
  const lb=await js(()=>document.querySelector('#scene svg').getAttribute('aria-label'));if(!/piled above the rim/.test(lb))fail('the picture does not describe the heaping cup: "'+lb+'"');
  await js(()=>{['mLevel','mSugarIn'].forEach(id=>document.getElementById(id).click());document.querySelector('[data-vsp="½ tsp"]').click()});
  await A.reflow('mix bench');await A.sceneAfterTap('#mVan');
  /* hold to pour by keyboard: Space held on the button pours, the picture's words say where the milk top is (no numbers, no verdict) */
  {const ok=await js(()=>{const b=document.getElementById('mPour');if(!b)return 'no button';b.focus();return document.activeElement===b?'':'no focus'});if(ok)fail('milk hold button: '+ok);
   await page.keyboard.down(' ');await page.waitForTimeout(1500);await page.keyboard.up(' ');await page.waitForTimeout(120);
   const m=await js(()=>({v:Exp14b.S.mix.mlV,lab:document.querySelector('#scene svg').getAttribute('aria-label'),a:document.activeElement&&document.activeElement.id}));
   if(!(m.v>40))fail('holding Space on the pour button did not pour milk ('+m.v+')');if(!/top of the milk is/.test(m.lab)||/\d/.test((m.lab.split('measure')[1]||'').replace(/1[- ]cup/g,'')))fail('milk picture words: "'+m.lab+'"');
   if(m.a!=='mPour')fail('focus left the hold button after pouring ('+m.a+')');
   const tch=await js(()=>{const b=document.getElementById('mPour'),e=new TouchEvent('touchstart',{cancelable:true,bubbles:true,touches:[]});b.dispatchEvent(e);return e.defaultPrevented});if(!tch)fail('the hold button does not block the iOS long-press (touchstart not prevented)')}
  await js(()=>{const S=Exp14b.S;Object.assign(S.mix,{sugar:true,van:true,milk:true,seal:'secure'});S.station='ice';Exp14b.render()});
  await A.keyFocus('#iIce');await A.keyFocus('#iWait',{same:true});await A.keyFocus('#iRock',{same:true});
  const sr1=await srNow();if(!/minute/i.test(sr1))fail('rocking was not announced: "'+sr1+'"');
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  await A.sceneAfterTap('#iWait');
  await js(()=>{for(let k=0;k<4;k++)document.getElementById('iWait').click();document.getElementById('iOpen').click();document.getElementById('iTL').click()});
  /* the thermometer zoom says where the column ends, in words, without the tenths digit */
  for(let k=0;k<3;k++){const lab=await js(()=>{const z=document.querySelector('svg.thz');return z?z.getAttribute('aria-label'):''});
   if(!/between .+ degrees: (right at|a little past|about a third|about halfway|about two thirds|most of the way|almost at)/.test(lab))fail('thermometer zoom has no position words: "'+lab+'"');
   if(/\d\.\d/.test(lab))fail('thermometer zoom words give a tenths digit: "'+lab+'"');
   await js(()=>document.getElementById('iSettle').click())}
  await A.keyFocus('#iSettle',{same:true});await A.sceneAfterTap('#iSettle');
  const live=await js(()=>[...document.querySelectorAll('#station [aria-live],#station [role=status]')].map(e=>e.id||e.className).join(','));if(live)fail('live regions left inside #station: '+live);
  /* a wrong reading: the box is marked invalid and described by its feedback, and the feedback is announced */
  await js(()=>{document.getElementById('iRec').value='9.9';document.getElementById('iRecB').click()});
  const inv2=await js(()=>{const e=document.getElementById('iRec');return e.getAttribute('aria-invalid')+'/'+e.getAttribute('aria-describedby')});if(inv2!=='true/iFb')fail('a rejected reading does not mark its box: '+inv2);
  const sr2=await srNow();if(!/column ends|look again|sign/i.test(sr2))fail('a rejected reading was not announced: "'+sr2+'"');
  /* Batch 7: ⏱ Wait 15 s gives no "stopped moving / still falling" line; 👀 Show answer points at the reading with an arrow and does not type it */
  {const w=await js(()=>{document.getElementById('iSettle').click();return document.getElementById('obs').textContent});
   if(/stopped|still (falling|rising)|moved (up|down)|steady/i.test(w))fail('Wait 15 s still judges the column: "'+w+'"');
   const sh=await js(()=>{const $=id=>document.getElementById(id),L=Exp14b;for(let k=0;k<2;k++){$('iRec').value='9.9';$('iRecB').click()}
    const b=$('iShow');if(!b)return {err:'no Show answer button after 3 tries'};b.focus();b.click();
    const z=document.querySelector('#station svg.thz'),p=z&&z.querySelector('.thptr path'),t=L.thShown(),c=Math.round(t),x=20+(t-c+5)/10*320;
    const m=p?/^M([\d.]+) /.exec(p.getAttribute('d')):null;
    return {val:$('iRec').value,rec:L.S.ice.recOK,as:L.S.ice.as,arrow:!!p,dx:m?Math.abs(+m[1]-x):99,lab:z?z.getAttribute('aria-label'):'',show:!!$('iShow'),fb:$('iFb').textContent,foc:document.activeElement&&document.activeElement.id}});
   if(sh.err)fail(sh.err);else{
    if(sh.val!=='9.9'||sh.rec)fail('Show answer typed or recorded the reading (the box must keep what the student typed) '+JSON.stringify(sh));
    if(!sh.as)fail('Show answer was not counted as help');
    if(!sh.arrow||sh.dx>0.6)fail('Show answer did not point at the end of the red column '+JSON.stringify(sh));
    if(!/arrow/.test(sh.lab))fail('the zoomed scale does not say an arrow points at the column end: "'+sh.lab+'"');
    if(sh.show)fail('the Show answer button is still there after pointing');
    if(!/arrow/.test(sh.fb)||/\d\.\d/.test(sh.fb))fail('Show answer feedback gives the number or no arrow words: "'+sh.fb+'"');
    if(sh.foc!=='iRec')fail('after Show answer, focus should go to the reading box, not '+sh.foc)}
   const sr7=await srNow();if(!/arrow/.test(sr7))fail('Show answer was not announced: "'+sr7+'"')}
  await A.reflow('ice reading bench');
  const pv=await js(()=>{const c=document.getElementById('pmcv'),b=document.getElementById('pmPause');return !!(c&&b&&c.getAttribute('aria-describedby')==='pmTxt')});if(!pv)fail('particle view has no ⏸ button or caption link');
  await A.quiet();                                           /* particle counts change every 0.5 s: the live region stays silent */
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* station 3: chips keep focus, rocking keeps the picture on screen */
  await js(()=>{const L=Exp14b,$=id=>document.getElementById(id);$('iRec').value=(Math.round(L.thShown()*10)/10).toFixed(1);$('iRecB').click()});
  {const r=await js(()=>({ok:Exp14b.S.ice.recOK,as:Exp14b.S.ice.as,arrow:!!document.querySelector('#station .thptr')}));if(!r.ok||!r.as||r.arrow)fail('after Show answer the typed reading must record, stay marked as shown, and the arrow go away '+JSON.stringify(r))}
  await js(()=>{const L=Exp14b,$=id=>document.getElementById(id);$('iClose').click();L.S.station='salt';L.render();$('sOut').click()});
  await A.keyFocus('#sCup125',{same:true});
  const prs=await js(()=>document.getElementById('sCup125').getAttribute('aria-pressed'));if(prs!=='true')fail('measuring-cup chip has no aria-pressed="true" after choosing it');
  await js(()=>{const $=id=>document.getElementById(id);['sScoop','sLevel','sPour','sSeal','sHoldSeal'].forEach(id=>$(id).click())});
  await A.keyFocus('#sRock1',{same:true});await A.keyFocus('#sFeel',{same:true});await A.sceneAfterTap('#sRock1');await A.sceneAfterTap('#sFeel');await A.reflow('salt bench');
  /* reduced motion: the particle view starts paused */
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto(URL);await page.waitForTimeout(150);   /* no ?reset: the saved salt bench comes back */
  const rm=await js(()=>{const b=document.getElementById('pmPause');return b?b.textContent:'none'});if(!/Play/.test(rm))fail('reduced motion: the particle view is not paused ('+rm+')');
  await page.emulateMedia({reducedMotion:null});
  console.log(`a11y: keyboard focus, live region, thermometer words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* 2. axe + no sideways scroll on every station, from a finished lab (and the pre-lab page first) */
 const ax=async name=>{const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${name}: ${res.join('; ')}`);const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${name} scrolls sideways at 375 px (${wide} px)`)};
 await ax('pre-lab');
 const r0=await robot(page,'careful',true);
 if(r0.midRock.length)fail('axe on the salt station while rocking: '+r0.midRock.join('; '));if(r0.midW>376)fail('salt station scrolls sideways while rocking ('+r0.midW+' px)');
 for(const s of ['mix','ice','salt','calc','disc','report']){
  await page.evaluate(s=>{Exp14b.S.station=s;Exp14b.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await ax(s);await a11yChecks(page,fail).reflow(s+' (after a careful run)')}
 /* Batch 4: the 📜 Credits & license card sits in the 📚 sources panel and links to ../credits.html; every PDF carries the CC BY 4.0 line */
 {const lic=await page.evaluate(async([H,btns])=>{const X=window[H],$=id=>document.getElementById(id),c=$('licCard');
   const out={card:!!c,title:!!c&&/📜 Credits & license/.test(c.textContent),link:!!c&&[...c.querySelectorAll('a')].some(a=>a.getAttribute('href')==='../credits.html'),inSrc:!!c&&!!c.closest('#srcPanel'),pdf:{}};
   X.S.station='report';X.render();const op=window.print;
   for(const b of btns){let h='';window.print=()=>{h=$('report').innerHTML};$(b).click();await new Promise(r=>setTimeout(r,0));out.pdf[b]=/CC BY 4\.0/.test(h)&&/virtuallabs\/credits\.html/.test(h);$('report').innerHTML=''}
   window.print=op;$('srcPanel').open=true;return out},['Exp14b',['pData']]);
  if(!lic.card||!lic.title)fail('no 📜 Credits & license card');if(!lic.link)fail('the Credits & license card does not link to ../credits.html');if(!lic.inSrc)fail('the Credits & license card is not in the sources panel');
  for(const [b,ok] of Object.entries(lic.pdf))if(!ok)fail('PDF from #'+b+' has no CC BY 4.0 license line');
  await ax('sources panel open');console.log('credits card + PDF license line'+(lic.card&&lic.link&&lic.inSrc&&Object.values(lic.pdf).every(Boolean)?' OK':': see FAIL lines'))}
 /* a live reading screen (thermometer zoom + record box) */
 await fresh();await page.evaluate(()=>{const S=Exp14b.S;S.pre={v:{fp:-10},a:{},ok:{pur:1,coll:1,vh:1,heat:1,calc:1},tries:{},as:{},fb:{},ord:{p1:[0,1,2,3,4],c:[0,1,2,3],h:[0,1,2,3]},purpose:'The purpose of Exp 14b is to observe freezing point depression and find the molality of salt water here.'};
  Object.assign(S.mix,{sugar:true,van:true,milk:true,seal:'secure'});S.station='ice';S.ice.inBag=true;Exp14b.advance(240,{});S.ice.open=true;S.th.pos='liquid';Exp14b.render()});
 await page.waitForTimeout(150);await ax('ice reading');
 console.log('axe + 375 px: checked pre-lab, 6 stations and a reading screen');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'icecream',url:URL,fail});
 console.log('careful ice/salt °C:',runs.map(r=>r.ice+' / '+r.salt).join(', '));
 console.log('careful ΔTf:',runs.map(r=>r.dT).join(', '),'| m:',runs.map(r=>r.m).join(', '),'| rocked s:',runs.map(r=>r.rock).join(', '));
 console.log('bench (0/30/125/375 mL):',JSON.stringify(runs[0].bench));
 runs.forEach(r=>{if(!(r.salt<=-10&&r.salt>=-16.5))fail('careful ice/salt reading out of band: '+r.salt);if(Math.abs(r.ice)>0.8)fail('careful ice-water reading '+r.ice);
  if(!(r.m>=2.7&&r.m<=4.4))fail('careful molality out of band: '+r.m);if(r.f<0.4)fail('careful ice cream did not set');if(r.salty)fail('careful ice cream salty');
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '));
  if(!(r.ice>-5&&r.ice<5&&r.salt>-18&&r.salt<r.ice))fail('careful readings outside the MyOpenMath ranges: '+r.ice+' / '+r.salt);
  const B=r.bench;if(!(B[0]===0&&B[30]>B[125]&&B[125]>B[375]))fail('salt bench not monotone '+JSON.stringify(B))});
 if(new Set(runs.map(r=>r.salt)).size<Math.min(3,runs.length))fail('careful robots all got the same reading (no scatter)');
 /* 4. sloppy robot */
 await fresh();await statsArm(page);const s=await robot(page,'sloppy');console.log('sloppy:',s.ice+' / '+s.salt+' °C, m '+s.m+', ice cream f '+s.f.toFixed(2)+(s.salty?' salty':'')+',',s.techBad.length+' habits flagged');
 var statRun=await statsGrab(page);
 if(!s.techBad.some(t=>/Read the ice water while the thermometer was still changing/.test(t)))fail('sloppy: reading a moving column was not flagged in the technique summary');   /* Batch 7 */
 if(s.techBad.length<6)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(!s.techBad.some(t=>/Mix: ⅓ cup heaping sugar, 1 tsp vanilla/.test(t)))fail('the heaping cup, wrong spoon and extra milk were not flagged: '+s.techBad.join(' / '));   /* Batch 5 (B12) */
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp14b;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='iceCreamLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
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
 console.log(fails?`${fails} problem(s)`:'Exp 14b check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
