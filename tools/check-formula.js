#!/usr/bin/env node
/* Exp 3a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band (I : Zn near 2, small % errors) with scatter; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-formula.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','formula','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp3a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful';
 const said=new Set(),steps=new Set();let taps=0;const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+': '+(($('obs')||{}).textContent||'').slice(0,160));if(e.disabled)throw new Error('disabled '+id+' at '+S().station);e.click();taps++;await tick();
  const o=$('obs');if(o&&!/^💡/.test(o.textContent))said.add(o.textContent);document.querySelectorAll('#station .steps li').forEach(li=>steps.add(li.textContent))};
 const setv=(id,v)=>{const e=$(id);if(!e)throw new Error('no field '+id);e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))};
 const read=()=>$('balRead').textContent.replace(' g','').replace('−','-');
 const rec=async()=>{setv('nRec',read());await click('nRecB')};
 /* Batch 5 gestures. A hold counts as one tap. The careful robot lets go when it sees what a careful student sees (a medium slant,
    only drips); the sloppy one holds on. The clock runs by itself, so passing time costs no taps. */
 const holdUntil=async(id,cond,max)=>{if(!$(id))throw new Error('no hold button '+id+' at '+S().station);L.holdUntil(id,cond,max);taps++;await tick()};
 const run=async m=>{L.clockRun(m);await tick()};
 const waste=async(k,v)=>{await click(document.querySelector(`[data-waste="${k}"][data-wv="${v}"]`))};
 /* pre-lab */
 const P=S().pre.v,sf=(x,n)=>Number(x).toPrecision(n);
 setv('pre_p1','0');setv('pre_p2','0');setv('prePur','The purpose of Exp 3a is to determine the empirical formula of zinc iodide by measuring the masses of zinc and iodine that react.');
 await click(document.querySelector('[data-pc=pur]'));
 [0,1,0,2,1].forEach((v,i)=>setv('pre_h'+i,String(v)));await click(document.querySelector('[data-pc=haz]'));
 setv('pre_mi',sf(P.fzi-P.fz,5));await click(document.querySelector('[data-pc=mi]'));
 setv('pre_mz',sf(P.Zn-P.left,4));await click(document.querySelector('[data-pc=mz]'));
 setv('pre_cr',sf(P.Zn2+P.I2,5));setv('pre_cp',sf(P.left2+P.zi2,5));await click(document.querySelector('[data-pc=cons]'));
 if(!['pur','haz','mi','mz','cons'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+document.getElementById('station').textContent.slice(0,400));
 /* station 1: weigh */
 taps=0;if(careful)await click('bTare');
 await click('bOn');await rec();if(!S().rec.E||!S().rec.E.ok)throw new Error('E not recorded: '+$('obs').textContent);
 if($('bOff'))await click('bOff');
 for(const ph of ['zn','io']){await click('pOn');await click('bTare');while(S().w[ph]<1.6)await click('sBig');while(S().w[ph]<1.85)await click('sSmall');while(S().w[ph]>2.4)await click('sLess');
  if(careful){let n=0;while(!(ph==='zn'?S().w.znIn:S().w.ioIn)&&n++<8)await holdUntil('tTip',()=>L.TILT.a>=0.66,4)}
  else await holdUntil('tTip',()=>false,3.2);
  if(!(ph==='zn'?S().w.znIn:S().w.ioIn))throw new Error(ph+' never reached the flask: '+JSON.stringify(S().w.tip));
  await click('pOff');if(careful&&S().w.spill)await click('wClean');await click('bTare');await click('bOn');await rec();
  if(!S().rec[ph==='zn'?'FZ':'FZI'].ok)throw new Error(ph+' not recorded: '+$('obs').textContent);if($('bOff'))await click('bOff');
  setv('d_'+ph,ph==='zn'?'small gray shiny metal granules':'dark purple black shiny crystals')}
 if(!STATIONS_OPEN('react'))throw new Error('station 2 not open');
 function STATIONS_OPEN(id){const b=document.querySelector(`[data-m="${id}"]`);return b&&!b.disabled}
 /* station 2: reaction */
 L.S.station='react';L.render();await tick();
 await click('rMeoh');if(careful)await click('rFoil');await click('rHood');
 await click(document.querySelector(`[data-heat="${careful?'low':'high'}"]`));
 await click(document.querySelector('[data-clk="4"]'));
 if(careful){let n=0;while(S().rx.U/S().w.ioIn>0.008&&n++<40){await click('rSwirl');await run(3)}}else await run(10);
 await click('rOff');if(!S().rx.done)await click('rOff');if(!S().rx.done)throw new Error('reaction not done');
 /* station 3: unreacted zinc */
 L.S.station='wash';L.render();await tick();
 await click('bOnB');await rec();if(!S().rec.B.ok)throw new Error('B not recorded: '+$('obs').textContent);
 await click('dFoil');
 for(let i=0;i<(careful?4:2);i++){if(i)await click('dAdd');if(careful)await click('dSettle');
  if(careful){let n=0;while(S().zn.liq>0&&n++<6)await holdUntil('dTilt',()=>S().zn.dc&&S().zn.dc.F<0.08,8)}else await holdUntil('dTilt',()=>false,4.5);
  if(S().zn.liq>0)throw new Error('decant '+i+' never finished')}
 await click('dDone');await click(document.querySelector(`[data-zheat="${careful?'med':'high'}"]`));
 if(careful){let n=0;while(S().zn.wet>0.002&&n++<30){await click('zSwirl');await run(2)}}else await run(1);
 if(!careful){await click('zOffH');if(S().zn.ph!=='dry')throw new Error('a hot flask was lifted by hand')}
 await click('zOffT');if(careful){let n=0;while(S().zn.T>25.5&&n++<80)await run(0.5)}
 await click('bOnF');await rec();if(!S().rec.FU.ok)throw new Error('FU not recorded: '+$('obs').textContent);if($('bOffF'))await click('bOffF');await waste('zn',careful?'sol':'aq');
 /* station 4: zinc iodide */
 L.S.station='iso';L.render();await tick();
 await click(document.querySelector(`[data-iheat="${careful?'ml':'high'}"]`));
 {let n=0;while(S().zi.V>0&&n++<80){if(careful&&(S().zi.V<12||n%3===1))await click('iSwirl');await run(careful?(S().zi.V<12?2:3):5)}}
 if(careful){let n=0;while(S().zi.dryHeat<2&&n++<20)await run(0.5)}
 if(!careful){await click('iOffH');if(S().zi.ph!=='evap')throw new Error('a hot beaker was lifted by hand')}
 await click('iOffT');if(careful){let n=0;while(S().zi.T>25.5&&n++<80)await run(0.5)}
 await click('bOnZ');await rec();if(!S().rec.BZ.ok)throw new Error('BZ not recorded: '+$('obs').textContent);if($('bOffZ'))await click('bOffZ');
 setv('d_zi','white powdery solid crust');setv('d_all','the dark brown color disappeared and the methanol turned colorless');await waste('zi',careful?'aq':'hal');const benchTaps=taps;
 /* station 5: calculations, typed the way MOM wants */
 L.S.station='calc';L.render();await tick();
 for(const k of ['znA','znU','znR','nZn','iA','nI','fZn','fI','eqn','theo','mZI','pExp','pTh','pErr','mR','mP','cErr']){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);
  e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 L.S.station='disc';L.render();await tick();
 const v=S().calc.v;const ans=[`My mole ratio was 1 to ${v.fI}, which rounds to ZnI2, consistent with the known formula.`,`My experimental mass percent zinc was ${v.pExp} % and the theoretical value is ${v.pTh} %.`,
  `My percent error was ${v.pErr} %, which is small, possibly because some zinc was lost.`,`My reactants were ${v.mR} g and products ${v.mP} g, a ${v.cErr} % error, so my data support the law.`,
  'The zinc was gray metal and the iodine was purple crystals, but the zinc iodide was a white solid, so it has new properties.'];
 for(let i=0;i<5;i++)setv('ans'+i,ans[i]);
 /* Batch 1: the sim must not judge the endpoint or the dryness, and the step list must not name the hot-plate settings */
 const give=[...said].filter(t=>/dark reddish brown|orange-brown|golden yellow|pale yellow|colorless|dry sand|moves freely|still damp|iodine used up|never reacted|methanol is gone|less than 2 minutes/i.test(t));
 if(give.length)throw new Error('status line makes the call: '+give[0]);
 const stp=[...steps].filter(t=>/\b(low|medium|medium-low|high)\b|dry sand|iodine color/i.test(t));if(stp.length)throw new Error('step list names a technique answer: '+stp[0]);
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {benchTaps,dbg:JSON.stringify({s:S().zi.s,moist:S().zi.moist,fines:S().zn.fines,lost:S().rx.lost,U:S().rx.U,spat:S().zi.spat,dec:S().zi.decomp,Ib:S().zi.Ib,resid:S().zn.resid,wet:S().zn.recWet,zT:S().zn.recT,iT:S().zi.recT,rxt:S().rx.t,zit:S().zi.t,cool:S().zi.recCool}),ratio:+v.fI/+v.fZn,pErr:+v.pErr,cErr:+v.cErr,pExp:+v.pExp,yld:L.W.mZI()/(L.W.znR()+L.W.iA())*100,techBad:tech.filter(t=>t.startsWith('⚠️')),stations:[...document.querySelectorAll('.mode')].map(b=>!b.disabled)};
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
const STAT_LAB='formula',STAT_CODE='Exp 3a',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp3a',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* Batch 3: the Data Record must build at any point in the lab (it used to throw before Part II: allNotes read offDry.toFixed) */
 {const dr=await page.evaluate(()=>{try{return Exp3a.dataRecordHTML().length}catch(e){return 'throws: '+e.message}});if(typeof dr!=='number')fail('dataRecordHTML on a fresh lab '+dr)}

 /* 1b. keyboard, screen reader, 320 px, phone picture, hand-lens words (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srAfter=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));
  await js(()=>{Exp3a.S.tours={prelab:1,weigh:1,react:1,wash:1,iso:1,calc:1,disc:1,report:1};Exp3a.render()});
  await A.keyFocus('[data-pc="mi"]',{same:true});             /* Check with an empty box: stays on that Check */
  const bad=await js(()=>document.getElementById('pre_mi').getAttribute('aria-invalid')+'|'+document.getElementById('pre_mi').getAttribute('aria-describedby')+'|'+document.querySelector('[data-pc="mi"]').getAttribute('aria-label'));
  if(bad!=='true|pfb_mi|Check: Mass of iodine used')fail('pre-lab: empty box should be aria-invalid, described by pfb_mi, button named "Check: Mass of iodine used" ('+bad+')');
  await A.keyFocus('[data-m="weigh"]',{same:true});           /* station nav */
  await A.reflow('pre-lab');
  await js(()=>{const S=Exp3a.S;['pur','haz','mi','mz','cons'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 3a is to determine the empirical formula of zinc iodide from measured masses of zinc and iodine that react.';Exp3a.render()});
  await A.keyFocus('#bTare',{same:true});
  const sr1=await srAfter();if(!/Zeroed.*Picture: Analytical balance reading/i.test(sr1))fail('a bench tap must be heard with the picture description: "'+sr1+'"');
  await A.keyFocus('#bOn');                                   /* replaced by "Take the flask off": focus goes to the status line */
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  /* a wrong reading marks the box */
  await js(()=>{document.getElementById('nRec').value='1.0000';document.getElementById('nRecB').click()});
  const inv=await js(()=>document.getElementById('nRec').getAttribute('aria-invalid')+'|'+document.getElementById('nRec').getAttribute('aria-describedby'));if(inv!=='true|obs')fail('a rejected reading should mark the box aria-invalid, described by #obs ('+inv+')');
  await js(()=>{const $=id=>document.getElementById(id);$('nRec').value=$('balRead').textContent.replace(' g','').replace('−','-');$('nRecB').click();if($('bOff'))$('bOff').click();$('pOn').click();$('bTare').click()});
  await A.keyFocus('#sBig',{same:true});
  const sr2=await srAfter();if(!/Picture: Analytical balance reading \d/.test(sr2))fail('a scoop must be heard as the balance reading: "'+sr2+'"');
  await A.reflow('balance bench');await A.sceneAfterTap('#sBig');await A.sceneAfterTap('#sTap');await A.quiet();
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* the zinc goes in: hand-lens close-up, 🗣 Describe it in words shows the words, logs it, and the report says so */
  await js(()=>{const $=id=>document.getElementById(id),w=()=>Exp3a.S.w.zn;let n=0;while(w()<1.6&&++n<40)$('sBig').click();while(w()<1.85&&++n<80)$('sSmall').click();while(w()>2.4&&++n<90)$('sLess').click();while(!Exp3a.S.w.znIn&&++n<120)$('tTip').click()});   /* the tap path of the hold button: one gentle tip per tap */
  const lens0=await js(()=>{const b=document.querySelector('[data-lens="zn"]');return {b:b?b.getAttribute('aria-label'):'',lab:(document.querySelector('#lens_zn svg')||{getAttribute:()=>''}).getAttribute('aria-label'),words:!!document.querySelector('#lens_zn .lenswords'),rep:Exp3a.descHTML()+Exp3a.helpNote()}});
  if(lens0.b!=='Describe it in words: the zinc'||lens0.words)fail('zinc close-up: no named 🗣 button, or words shown before asked ('+lens0.b+')');
  if(!/hand lens: .*gr[ae]y/i.test(lens0.lab))fail('zinc close-up has no description: '+lens0.lab);
  if(/word description/.test(lens0.rep))fail('report notes 🗣 before it was used');
  const r=await A.keyFocus('[data-lens="zn"]');
  const lens1=await js(()=>{const p=document.querySelector('#lens_zn .lenswords'),lab=document.querySelector('#lens_zn svg').getAttribute('aria-label');return {p:p?p.textContent:'',lab,log:Exp3a.S.lensW.zn,rep:Exp3a.descHTML()+Exp3a.helpNote(),sr:''}});
  const sr3=await srAfter();
  if(!lens1.p||!lens1.p.includes(lens1.lab.replace('Close-up view through a hand lens: ','')))fail('🗣 words do not match the close-up: "'+lens1.p+'"');
  if(lens1.log!==1||!/Zinc: .*\(🗣 read the word description\)/.test(lens1.rep)||!/hand-lens word description for: zinc/.test(lens1.rep))fail('🗣 use is not logged in the report');
  if(!/hand lens: .*gr[ae]y/i.test(sr3))fail('🗣 words were not announced: "'+sr3+'"');
  if(r&&r.at==='none')fail('focus lost after 🗣');
  await A.reflow('balance bench with close-up');
  console.log(`a11y: keyboard focus, live region, picture heard after taps, rejected reading marked, 🗣 lens words + report note, 320 px + text spacing, phone picture${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* 2. axe + no sideways scroll: the pre-lab, then every station of a finished lab */
 const ax=async s=>{const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)};
 await ax('pre-lab');
 const r0=await robot(page,'careful');
 for(const s of ['weigh','react','wash','iso','calc','disc','report']){
  await page.evaluate(s=>{Exp3a.S.station=s;Exp3a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await ax(s)}

 /* 2b. a11y kit v1 on the hot plate (finished lab, reaction re-opened): ⏱ taps heard with the picture, phone picture, particle view
    keeps quiet; then the same page under "reduce motion": the particle view starts paused */
 {const A=a11yChecks(page,fail),f0=fails,js=(fn,arg)=>page.evaluate(fn,arg);
  const reopen=()=>js(()=>{const S=Exp3a.S;S.tours={prelab:1,weigh:1,react:1,wash:1,iso:1,calc:1,disc:1,report:1};S.rx.done=false;S.rx.heat='low';S.station='react';S.pmClosed=false;Exp3a.save();Exp3a.render()});
  await reopen();
  await A.keyFocus('[data-clk="4"]',{same:true});await A.keyFocus('[data-heat="med"]',{same:true});await A.keyFocus('[data-heat="low"]',{same:true});
  const sr=await js(()=>new Promise(r=>setTimeout(()=>r(document.getElementById('sr').textContent),200)));if(!/Picture: Your flask on the hot plate/.test(sr))fail('hot plate tap must be heard with the picture: "'+sr+'"');
  await A.sceneAfterTap('[data-clk="1"]');await A.sceneAfterTap('#rSwirl');await A.reflow('hot plate bench');
  const pv=await js(()=>{const b=document.getElementById('pmPause'),c=document.getElementById('pmcv');return (b?b.textContent:'')+'|'+(c?c.getAttribute('aria-describedby'):'')});if(pv!=='⏸ Pause the motion|pmCap')fail('particle view: no ⏸ button or caption link ('+pv+')');
  await A.quiet(2500);                                         /* particle view and the lab clock running, nobody tapping */
  await js(()=>document.getElementById('pmPause').click());
  const paused=await js(()=>document.getElementById('pmPause').textContent);if(paused!=='▶ Play the motion')fail('⏸ did not pause: '+paused);
  await js(()=>{Exp3a.S.pmPause=null;Exp3a.save()});
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto(URL);await page.waitForTimeout(200);
  const rm=await js(()=>{Exp3a.render();return (document.getElementById('pmPause')||{}).textContent});if(rm!=='▶ Play the motion')fail('reduced motion: particle view should start paused ('+rm+')');
  await page.emulateMedia({reducedMotion:'no-preference'});
  /* a wrong calculation keeps focus on its Check, is marked, and is announced */
  await js(()=>{const S=Exp3a.S;S.rx.done=true;S.calc.ok.znA=false;S.calc.v.znA='1';S.station='calc';Exp3a.render()});
  await A.keyFocus('[data-ck="znA"]',{same:true});
  const cf=await js(()=>new Promise(r=>setTimeout(()=>r(document.getElementById('c_znA').getAttribute('aria-invalid')+'|'+document.getElementById('sr').textContent),200)));if(!/^true\|.*(Not quite|Subtract|flask|decimal)/.test(cf))fail('wrong calculation not marked/announced: '+cf);
  await A.reflow('calculations');
  console.log(`a11y (hot plate, particle view, reduced motion, calculations)${fails===f0?' OK':': see FAIL lines'}`)}
 /* 2c. Batch 5 gestures: hold to tip the paper (keyboard hold + VoiceOver tap), the lab clock (runs, stays quiet, pauses), hold to tilt
    the flask, tongs versus a bare hand, waste containers; axe on each of those benches */
 {const A=a11yChecks(page,fail),f0=fails,js=(fn,arg)=>page.evaluate(fn,arg);
  await fresh();
  await js(()=>{const S=Exp3a.S;S.tours={prelab:1,weigh:1,react:1,wash:1,iso:1,calc:1,disc:1,report:1};S.pre={v:{},ok:{pur:1,haz:1,mi:1,mz:1,cons:1},as:{},purpose:'The purpose of Exp 3a is to determine the empirical formula of zinc iodide from measured masses of zinc and iodine.',a:{},tries:{},fb:{},ord:{p1:[0],p2:[0]}};Exp3a.render();
   const $=id=>document.getElementById(id);$('bTare').click();$('bOn').click();$('nRec').value=$('balRead').textContent.replace(' g','');$('nRecB').click();if($('bOff'))$('bOff').click();
   $('pOn').click();$('bTare').click();let n=0;while(Exp3a.S.w.zn<1.7&&++n<40)$('sBig').click();while(Exp3a.S.w.zn>2.4&&++n<60)$('sLess').click()});
  await A.keyFocus('#tTip',{same:true});                        /* Enter alone = one gentle tip */
  const k0=await js(()=>(Exp3a.S.w.tip||{}).inF||0);if(!(k0>0.2&&k0<0.6))fail('a quick key press on "Hold to tip" should tip about 0.4 g ('+k0+')');
  await js(()=>document.getElementById('tTip').focus());await page.keyboard.down('Space');await page.waitForTimeout(1400);
  const mid=await js(()=>({p:document.getElementById('tTip').getAttribute('aria-pressed'),lab:document.getElementById('scene').getAttribute('aria-label')}));
  await page.keyboard.up('Space');await page.waitForTimeout(120);
  const k1=await js(()=>({inF:Exp3a.S.w.tip?Exp3a.S.w.tip.inF:Exp3a.S.w.znIn,p:document.getElementById('tTip')?document.getElementById('tTip').getAttribute('aria-pressed'):'gone',body:document.activeElement===document.body}));
  if(mid.p!=='true'||k1.p==='true')fail('Space held should press the hold button and letting go should release it ('+mid.p+' / '+k1.p+')');
  if(!(k1.inF>k0))fail('holding Space did not tip anything into the flask');if(k1.body)fail('focus fell to <body> after the keyboard hold');
  if(!/paper is held over the mouth of your flask/.test(mid.lab)||/\d|too |careful|good|correct/i.test(mid.lab))fail('tipping picture words missing or judging: "'+mid.lab+'"');
  await ax('weigh bench, tipping the paper');await A.reflow('tipping bench');await A.sceneAfterTap('#tTip');
  /* the clock: 4× runs about a lab minute a second, nothing is spoken while it runs, ⏸ stops it */
  await js(()=>{const S=Exp3a.S;S.w.ph='done';S.rec.E={ok:1,rec:'70.0000'};S.rec.FZ={ok:1,rec:'72.0000'};S.rec.FZI={ok:1,rec:'74.0000'};S.desc.zn='gray granules';S.desc.io='purple crystals';S.w.znIn=2;S.w.ioIn=2;S.rx.U=0;S.rx.R=0;
   S.station='react';S.rx.meoh=true;S.rx.foil=true;S.rx.hood=true;S.rx.heat='low';S.rx.t=0;S.clk=1;Exp3a.render()});
  await ax('hot plate with the clock');
  await js(()=>document.querySelector('[data-clk="4"]').click());const t0=await js(()=>Exp3a.S.rx.t);await page.waitForTimeout(1500);const t1=await js(()=>Exp3a.S.rx.t);
  if(!(t1-t0>0.9&&t1-t0<2.2))fail(`clock at 4× ran ${(t1-t0).toFixed(2)} lab min in 1.5 s`);
  const clk=await js(()=>{const c=document.querySelector('#station .clock');return c?c.textContent+'|'+(c.closest('[aria-live]')?'live':''):'none'});if(!/^⏱ \d+ min/.test(clk)||/live/.test(clk))fail('clock text missing or inside a live region: '+clk);
  await A.quiet(2000);
  await js(()=>document.querySelector('[data-clk="0"]').click());const t2=await js(()=>Exp3a.S.rx.t);await page.waitForTimeout(800);const t3=await js(()=>Exp3a.S.rx.t);if(t3!==t2)fail('⏸ did not stop the clock');
  /* decant: keyboard hold tilts and pours; the tap path pours about half */
  await js(()=>{const S=Exp3a.S;S.rx.done=true;S.rx.fAtOff=0;S.station='wash';S.zn.ph='dec';S.zn.foilOff=true;S.zn.liq=25;S.zn.settled=true;S.rec.B={ok:1,rec:'100.0000'};Exp3a.render()});
  await ax('decant bench');
  await js(()=>document.getElementById('dTilt').focus());await page.keyboard.down('Space');await page.waitForTimeout(1300);
  const dl=await js(()=>document.getElementById('scene').getAttribute('aria-label'));await page.keyboard.up('Space');await page.waitForTimeout(120);
  const F1=await js(()=>Exp3a.S.zn.dc?Exp3a.S.zn.dc.F:0);if(!(F1<0.95))fail('holding Space on "Hold to tilt" poured nothing (F '+F1+')');
  if(!/tilted toward the beaker/.test(dl)||/\bgood|enough|careful|too\b/i.test(dl))fail('decant picture words missing or judging: "'+dl+'"');
  if(F1>0){await js(()=>document.getElementById('dTilt').click());const F2=await js(()=>Exp3a.S.zn.dc?Exp3a.S.zn.dc.F:0);if(!(F2<F1*0.6))fail('a tap on "Hold to tilt" should pour about half of what is left ('+F1+' → '+F2+')')}
  await A.sceneAfterTap('#dTilt');await A.reflow('decant bench');
  /* tongs: a bare hand on hot glass is the one instant (safety) warning, and the flask stays put */
  await js(()=>{const S=Exp3a.S;S.zn.dc=null;S.zn.liq=0;S.zn.decants=4;S.zn.washes=3;S.zn.ph='dry';S.zn.heat='med';S.zn.wet=0.001;Exp3a.render();document.getElementById('zOffH').click()});
  const bh=await js(()=>({ph:Exp3a.S.zn.ph,obs:document.getElementById('obs').textContent,burn:Exp3a.S.zn.burn}));if(bh.ph!=='dry'||!/^⚠️ Ouch/.test(bh.obs)||bh.burn!==1)fail('a bare hand on the hot flask should warn and leave it on the plate '+JSON.stringify(bh));
  await ax('drying the zinc (tongs, clock)');
  await js(()=>{document.getElementById('zOffT').click();const S=Exp3a.S;S.zn.T=22;S.rec.FU={ok:1,rec:'70.5000'};Exp3a.render()});
  await ax('zinc waste choice');
  const wc=await js(()=>[...document.querySelectorAll('[data-waste="zn"]')].map(b=>b.textContent).join('|'));if(wc!=='Aqueous waste|Non-halogenated organic waste|Halogenated waste|Solid waste')fail('zinc waste choices: '+wc);
  await js(()=>document.querySelector('[data-waste="zn"][data-wv="org"]').click());
  const wz=await js(()=>({d:Exp3a.S.zn.disposed,o:document.getElementById('obs').textContent,t:Exp3a.techniqueList().filter(x=>!x[0]).map(x=>x[1]).join(' / ')}));
  if(!wz.d||/^✅|⚠️/.test(wz.o)||!/Unreacted zinc put in the non-halogenated organic waste/.test(wz.t))fail('a wrong waste pick should be recorded quietly and judged in the technique summary '+JSON.stringify(wz));
  console.log(`Batch 5 gestures (keyboard hold, tap path, clock 4× and ⏸, quiet clock, tongs warning, waste choice)${fails===f0?' OK':': see FAIL lines'}`)}
 /* a mid-lab bench (balance + hot plate pictures with controls) */
 await fresh();await page.evaluate(()=>{const S=Exp3a.S;S.pre={v:{},ok:{pur:1,haz:1,mi:1,mz:1,cons:1},as:{},purpose:'The purpose of Exp 3a is to determine the empirical formula of zinc iodide from measured masses of zinc and iodine.',a:{},tries:{},fb:{},ord:{p1:[0],p2:[0]}};Exp3a.render()});await ax('weigh bench');
 console.log('axe + 375 px: checked 9 views');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'formula',url:URL,fail});
 console.log('bench taps, careful runs:',runs.map(r=>r.benchTaps).join(', '));const f=(a,d)=>a.map(x=>x.toFixed(d)).join(', ');
 console.log('careful I:Zn',f(runs.map(r=>r.ratio),3),'| % Zn error',f(runs.map(r=>r.pErr),2),'| conservation',f(runs.map(r=>r.cErr),2),'| ZnI2 % of reacting mass',f(runs.map(r=>r.yld),1));
 if(runs.some(r=>r.ratio<1.9||r.ratio>2.06))fail('a careful robot got an I : Zn ratio outside 1.90–2.06');
 if(runs.some(r=>Math.abs(r.pErr)>3))fail('a careful robot was off by more than 3 % in mass % zinc');
 if(runs.some(r=>Math.abs(r.cErr)>1))fail('a careful robot was off by more than 1 % in conservation of mass');
 if(new Set(runs.map(r=>r.pExp)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 if(!r0.stations.every(Boolean))fail('not every station opened for the careful robot');
 /* 4. sloppy robot */
 await fresh();await statsArm(page);const s=await robot(page,'sloppy');console.log('sloppy: I:Zn',s.ratio.toFixed(3)+',',s.benchTaps+' bench taps,',s.pErr+' % Zn error,',s.cErr+' % conservation,',s.techBad.length+' habits flagged');
 var statRun=await statsGrab(page);
 if(s.techBad.length<10)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 /* Batch 4: the 📜 Credits & license card sits in the sources panel and links to ../credits.html; both PDFs carry the CC BY 4.0 line */
 {const lc=await page.evaluate(()=>{const X=window.Exp3a,$=id=>document.getElementById(id),c=$('licCard');
  const out={card:!!c&&!!c.closest('#srcPanel')&&/📜 Credits & license/.test(c.textContent),link:!!c&&[...c.querySelectorAll('a')].some(a=>a.getAttribute('href')==='../credits.html'),cc:!!c&&/CC BY 4\.0/.test(c.textContent),meta:!!document.querySelector('meta[name=author]')&&!!document.querySelector('meta[name=description]')&&!!document.querySelector('link[rel=license]'),pdf:{}};
  X.S.station='report';X.render();const op=window.print;window.print=()=>{};
  for(const b of ['pData','pCalc']){$(b).click();const h=$('report').innerHTML;out.pdf[b]=/CC BY 4\.0/.test(h)&&/virtuallabs\/credits\.html/.test(h);$('report').innerHTML=''}
  window.print=op;return out});
  if(!lc.card||!lc.link||!lc.cc)fail('📜 Credits & license card missing, outside the sources panel, or without CC BY 4.0 / ../credits.html '+JSON.stringify(lc));
  if(!lc.meta)fail('author / description / license metadata missing in <head>');
  if(!lc.pdf.pData||!lc.pdf.pCalc)fail('a PDF is missing the CC BY 4.0 license line '+JSON.stringify(lc.pdf));
  console.log('Batch 4 credits card, metadata and PDF license line'+(lc.card&&lc.link&&lc.cc&&lc.meta&&lc.pdf.pData&&lc.pdf.pCalc?' OK':': see FAIL lines'))}
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp3a;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='formulaLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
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
 console.log(fails?`${fails} problem(s)`:'Exp 3a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
