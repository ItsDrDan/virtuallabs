#!/usr/bin/env node
/* Exp 5b check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-densities.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','densities','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp5b,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+L.S.station+' '+L.S.mk.cur+' '+L.S.dn.i);e.click();await tick()};
 const S=()=>L.S,careful=mode==='careful',log=[];
 /* pre-lab */
 const P=S().pre.v;$('pre_p1').value='0';[...document.querySelectorAll('[data-p2]')].forEach(x=>x.checked=true);
 const pu=$('prePur');pu.value='The purpose of Exp 5b is to determine the molarity of an unknown NaCl solution by measuring densities and plotting a calibration curve.';pu.dispatchEvent(new Event('input'));
 await click(document.querySelector('[data-pc=pur]'));document.querySelector('input[name=pre_g][value="0"]').checked=true;await click(document.querySelector('[data-pc=graph]'));
 const sf=(v,n)=>Number(v.toPrecision(n)).toString();
 const want={mp:(P.d-P.b)/P.m,den:(P.full-P.emp)/P.vol,dil:P.M1*P.v1/P.v2};
 for(const k of ['mp','den','dil']){let s=Number(want[k]).toPrecision(4);$('pre_'+k).value=s;await click(document.querySelector(`[data-pc=${k}]`))}
 if(!['pur','graph','mp','den','dil'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* solution A (Batch 5: hold gestures run through Exp5b.hold, the same handlers the buttons use; G counts taps and gestures) */
 let G=0;const c0=0;const tap=async id=>{G++;await click(id)};
 const hold=async(id,sec,until)=>{G++;if(!$(id))throw new Error('no hold button '+id+' at '+L.S.station+' '+L.S.mk.cur+' '+L.S.dn.i);L.hold(id,sec,until);await tick()};
 const read=()=>{const t=$('balRead')||$('balTxt');return t.textContent.replace(' g','').replace('−','-')};
 await tap('wOn');await tap('wTare');
 if(!careful){await tap('wScoop');await tap('wTare')}   /* sloppy: tares again with salt already in the beaker */
 while(+read()<14.3)await tap('wScoop');while(+read()<14.9)await tap('wSmall');while(+read()>16.0)await tap('wLess');
 $('wRec').value=read();await tap('wRecB');if(!S().mk.A.recOK)throw new Error('A mass not recorded: '+$('obs').textContent);
 await tap('wPour');for(let i=0;i<(careful?3:0);i++)await tap('aRinse');
 const A=()=>S().mk.A;
 await hold('aWash',20,()=>A().water>=50);
 if(careful)while(A().dis<1)await tap('aSwirl');
 /* eye: a careful student drags the eye until the ring is one flat line (counted as one gesture) */
 const levelEye=async()=>{G++;for(let n=0;n<12;n++){const t=$('eyeTrk');if(!t)throw new Error('no eye rail');const v=+t.getAttribute('aria-valuenow');if(v===0)return;
   t.dispatchEvent(new KeyboardEvent('keydown',{key:v>0?'ArrowDown':'ArrowUp',bubbles:true}));await tick()}throw new Error('eye did not level')};
 const DAVG={0.6:0.055,0.4:0.04,0.3:0.029,0.12:0.017};
 /* fill to the mark: one long squeeze into the bulb, short gentle squeezes up the neck, then drops.
    careful: eye level, drops until the true level is within half a drop. sloppy: eye left where it was, stops when it LOOKS right. */
 const fill=async(wash,drop,stop,O,key,size,win)=>{if(size>10)await hold(wash,30,()=>O()[key]>=size*0.9);   /* big flasks: fast into the bulb first; the 10-mL flask: one pour */
  let n=0;while(O().off==null||O().off<-win*1.2){if(++n>8)throw new Error('neck fill stuck');await hold(wash,4,()=>O().off!=null&&O().off>-win*1.2)}
  if(careful)await levelEye();
  const app=()=>O().off-(O().eye||0)*8*win/52;
  const near=()=>(careful?O().off:app())>=-DAVG[win]/2;n=0;while(!near()){if(++n>8)throw new Error('drops stuck');await hold(drop,30,near)}   /* hold the dropper, let go when it looks right */
  if(careful&&drop==='nDrop'&&O().off>0.01)await hold('nOut',30,()=>O().off<=0.008);
  await tap(stop)};
 await fill('aWash','aDrop','aStop',A,'water',100,0.6);
 if(!A().stop){/* crystals dissolved and the level dropped: top up (careful) or not (sloppy) */if(careful)await fill('aWash','aDrop','aStop',A,'water',100,0.6);else await tap('aStop')}
 const mixed=o=>()=>L.mixOf(o().inv)===0;
 await hold('aInv',careful?20:1,careful?mixed(A):null);await tap('aStore');
 /* B, C, D */
 const plan={B:[25,50],C:[5,25],D:[2,25]},PW={25:0.2,5:0.07,2:0.035},FW={50:0.4,25:0.3};
 for(const k of ['B','C','D']){const o=()=>S().mk[k];
  await tap(document.querySelector(`[data-pip="${careful?plan[k][0]:2}"]`));await tap(document.querySelector(`[data-fl="${plan[k][1]}"]`));await tap('gGet');
  if(!careful&&!o().gotGlass){await tap(document.querySelector(`[data-pip="${plan[k][0]}"]`));await tap('gGet')}
  if(careful){await tap('pRinse');await tap('pRinse')}
  await tap('pDraw');const w=PW[plan[k][0]];while(o().poff>w*0.6)await tap('pLot');
  if(careful)while(o().poff>w*0.1)await tap('pTiny');
  if(o().ps==='empty'){await tap('pDraw');while(o().poff>w*0.6)await tap('pLot')}
  await tap('pSet');await tap(careful?'pDrain':'pBlow');
  await fill('dWash','dDrop','dStop',o,'wv',plan[k][1],FW[plan[k][1]]);
  await hold('dInv',careful?20:1,careful?mixed(o):null);await tap('dDone')}
 if(!['A','B','C','D'].every(k=>S().mk[k].done))throw new Error('standards not done');
 const c1=G;L.S.station='dens';L.render();await tick();
 /* weigh 10.00 mL */
 await tap('nTare');await tap('nOn');$('nRec').value=read();await tap('nRecB');
 for(let i=1;i<7;i++){const row=['E','W','A','B','C','D','U'][i],f=()=>S().dn.f;
  if(careful)await hold('nRinse',5,()=>f().rinse>=3);else await tap('nRinse');
  if(row==='U'){const u=$('unkId');u.value=String(S().unk);u.dispatchEvent(new Event('change'))}
  await fill('nPour','nDrop','nStop',f,'v',10,0.12);
  if(careful)await tap('nDry');await tap('nOn');$('nRec').value=read();await tap('nRecB');
  if(!S().dn.rows[row]||!S().dn.rows[row].recOK)throw new Error('row '+row+' not recorded: '+$('obs').textContent);
  await tap('nEmpty')}
 const c2=G;
 /* calculations: type the right numbers (rounded the way MOM wants) */
 L.S.station='calc';L.render();await tick();
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+' on '+L.S.station+': '+document.getElementById('station').textContent.slice(0,300));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const k of ['mw','dW','dA','dB','dC','dD','dU','mm','MA','MB','MC','MD'])await typeKey(k);
 L.S.station='graph';L.render();await tick();
 for(const r of ['W','A','B','C','D'])await click('gs_'+r);
 await click(document.querySelector('[data-gt="XY Scatter"]'));await click('gIns');await click('gTrend');
 for(const id of ['gEq','gR2']){const c=$(id);c.checked=true;c.dispatchEvent(new Event('change'));await tick()}
 for(const k of ['m','b','r2','uM','perr'])await typeKey(k);
 L.S.station='disc';L.render();await tick();
 const v=S().calc.v;const ans=[`My calibration curve was linear. The equation was y = ${v.m}x + ${v.b} and R squared = ${v.r2}. My unknown of ${v.uM} M is reasonable because it is between 0 and solution A.`,
  `I measured the densities of NaCl solutions and graphed density versus molarity as a calibration curve. Unknown ${S().unk} was ${v.uM} mol/L with a percent error of ${v.perr} %.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {taps:[c1,c2-c1],unk:S().unk,uM:+v.uM,perr:+v.perr,r2:+v.r2,m:+v.m,b:+v.b,tech:techScoreText(),techBad:tech.filter(t=>t.startsWith('⚠️'))};
 function techScoreText(){const h=document.querySelector('#station details h2');return h?h.textContent:''}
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
const STAT_LAB='densities',STAT_CODE='Exp 5b',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp5b',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async u=>{await page.goto(URL+'?reset=1'+(u?'&u='+u:''));await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1'+(u?'&u='+u:''));await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const clickAll=async(ids)=>js(ids=>{for(const id of ids){const e=document.getElementById(id)||document.querySelector(id);if(!e)throw new Error('no '+id);e.click()}},ids);
  await js(()=>{Exp5b.S.tours={prelab:1,makeA:1,makeD:1,dens:1,calc:1,graph:1,disc:1,report:1};Exp5b.render()});
  await A.keyFocus('[data-pc="mp"]',{same:true});            /* Check with an empty box: stays on that Check */
  await A.keyFocus('[data-m="make"]',{same:true});           /* station nav */
  await A.reflow('pre-lab');
  await js(()=>{const S=Exp5b.S;['pur','graph','mp','den','dil'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 5b is to determine the molarity of an unknown NaCl solution by measuring densities and plotting a calibration curve.';Exp5b.render()});
  await A.keyFocus('#wOn');                                  /* the button is replaced ("Take the beaker off"): focus goes to the status line */
  await A.keyFocus('#wTare',{same:true});await A.keyFocus('#wScoop',{same:true});
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  const sr1=await js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));if(!/balance reads/i.test(sr1))fail('scoop was not announced: "'+sr1+'"');
  await A.reflow('balance bench');await A.sceneAfterTap('#wScoop');await A.quiet();
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* fill solution A up into the neck: the zoom on the mark must say where the meniscus is, in words, with no digits and no verdict */
  await js(()=>{const $=id=>document.getElementById(id),rd=()=>+$('balRead').textContent.replace(' g','');let n=0;const cap=()=>{if(++n>400)throw new Error('a11y fill loop stuck')};
   while(rd()<14.3){cap();$('wScoop').click()}while(rd()<14.9){cap();$('wSmall').click()}while(rd()>16){cap();$('wLess').click()}
   $('wRec').value=$('balRead').textContent.replace(' g','');$('wRecB').click();$('wPour').click();$('aRinse').click();$('aRinse').click();Exp5b.hold('aWash',20,()=>Exp5b.S.mk.A.water>=50);while(Exp5b.S.mk.A.dis<1){cap();$('aSwirl').click()}
   Exp5b.hold('aWash',30,()=>Exp5b.S.mk.A.water>=90);while(!((Exp5b.S.mk.A.off!=null&&Exp5b.S.mk.A.off>-0.7))){cap();Exp5b.hold('aWash',0.4,()=>(Exp5b.S.mk.A.off!=null&&Exp5b.S.mk.A.off>-0.7))}});
  const words=async sel=>js(s=>{const e=document.querySelector(s);return e?e.getAttribute('aria-label'):''},sel);
  const neutral=(lab,where)=>{const m=lab.split(/meniscus/)[1];if(!m)fail(where+': no meniscus words in "'+lab+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+lab+'"')};
  neutral(await words('svg.zoom'),'flask zoom');neutral(await words('#scene'),'flask scene');
  await A.keyFocus('#aDrop',{same:true});await A.keyFocus('#aWash',{same:true});
  const sr2=await js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));if(!/meniscus/.test(sr2))fail('a drop did not announce the meniscus: "'+sr2+'"');
  for(let i=0;i<3;i++)await A.sceneAfterTap('#aDrop');
  await A.reflow('flask bench');
  /* finish A, then the solution B pipet close-up */
  await js(()=>{const $=id=>document.getElementById(id),A=()=>Exp5b.S.mk.A;let n=0;while(A().off<-0.02&&$('aDrop')&&++n<400)Exp5b.hold('aDrop',0.01);if($('aDump'))$('aDump').click();
   if($('aStop')){$('aStop').click();if($('aStop')){n=0;while(A().off<-0.02&&$('aDrop')&&++n<400)Exp5b.hold('aDrop',0.01);$('aStop').click()}}});
  const okA=await js(()=>!!document.getElementById('aInv'));
  if(okA){await js(()=>Exp5b.hold('aInv',20,()=>Exp5b.mixOf(Exp5b.S.mk.A.inv)===0));await clickAll(['aStore','[data-pip="25"]','[data-fl="50"]','gGet','pRinse','pRinse','pDraw']);
   neutral(await words('svg.pipzoom'),'pipet close-up');await A.keyFocus('#pTiny',{same:true});await A.sceneAfterTap('#pLot');await A.reflow('pipet bench')}
  else fail('could not get solution A stoppered for the pipet test');
  console.log(`a11y: keyboard focus, live region, meniscus words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 /* 1c. Batch 5 (B9) gestures: hold buttons (mouse, touch, keyboard, VoiceOver click), the eye rail, swirl lines, neutral status lines */
 {const f0=fails,js=(fn,arg)=>page.evaluate(fn,arg);
  await fresh();
  await js(()=>{const S=Exp5b.S;S.tours={prelab:1,makeA:1,makeD:1,dens:1,calc:1,graph:1,disc:1,report:1};['pur','graph','mp','den','dil'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 5b is to determine the molarity of an unknown NaCl solution by measuring densities and plotting a calibration curve.';Exp5b.render();
   const $=id=>document.getElementById(id);$('wOn').click();$('wTare').click();for(let i=0;i<7;i++)$('wScoop').click();$('wRec').value=$('balRead').textContent.replace(' g','');$('wRecB').click();
   if(!S.mk.A.recOK){while(+$('balRead').textContent.replace(' g','')>16)$('wLess').click();while(+$('balRead').textContent.replace(' g','')<14.3)$('wSmall').click();$('wRec').value=$('balRead').textContent.replace(' g','');$('wRecB').click()}
   $('wPour').click()});
  const wat=()=>js(()=>Exp5b.S.mk.A.water);
  /* mouse press and hold */
  await js(()=>{const e=document.getElementById('aWash');window.scrollBy(0,e.getBoundingClientRect().top-120)});let w0=await wat();const bb=await page.locator('#aWash').boundingBox();await page.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await page.mouse.down();await page.waitForTimeout(250);
  const pressed=await js(()=>document.getElementById('aWash').getAttribute('aria-pressed')),stream=await js(()=>/stroke-width="4"/.test(document.getElementById('scene').outerHTML));
  await page.waitForTimeout(500);await page.mouse.up();await page.waitForTimeout(100);let w1=await wat();
  if(pressed!=='true'||!stream)fail(`hold: during a mouse hold aria-pressed=${pressed}, stream drawn ${stream}`);if(!(w1-w0>2))fail(`hold: a 0.75 s mouse hold added only ${(w1-w0).toFixed(2)} mL`);
  /* keyboard: Space held */
  w0=w1;await js(()=>document.getElementById('aWash').focus());await page.keyboard.down('Space');await page.waitForTimeout(500);await page.keyboard.up('Space');await page.waitForTimeout(100);w1=await wat();
  const kf=await js(()=>document.activeElement&&document.activeElement.id);if(!(w1-w0>0.8))fail(`hold: Space held 0.5 s added only ${(w1-w0).toFixed(2)} mL`);if(kf!=='aWash')fail('hold: focus left the button after a Space hold ('+kf+')');
  /* screen-reader click (no press before it) = one short squeeze */
  w0=w1;await js(()=>document.getElementById('aWash').click());await page.waitForTimeout(700);w1=await wat();if(!(w1-w0>0.3&&w1-w0<6))fail(`hold: a plain click (VoiceOver) added ${(w1-w0).toFixed(2)} mL`);
  /* iOS: touchstart on a hold button is cancelled, and the quick-tap guard leaves hold buttons alone */
  const ts=await js(()=>{const b=document.getElementById('aWash'),t=new Touch({identifier:1,target:b,clientX:5,clientY:5}),e=new TouchEvent('touchstart',{touches:[t],targetTouches:[t],changedTouches:[t],cancelable:true,bubbles:true});b.dispatchEvent(e);
   b.dispatchEvent(new TouchEvent('touchend',{changedTouches:[t],cancelable:true,bubbles:true}));if(typeof stopHold==='function')stopHold();return e.defaultPrevented});
  if(!ts)fail('hold: touchstart on a hold button is not cancelled (iOS long-press would eat the next tap)');
  /* swirl: neutral status, no doneness words */
  await js(()=>{Exp5b.hold('aWash',20,()=>Exp5b.S.mk.A.water>=50);let n=0;while(Exp5b.S.mk.A.dis<1&&++n<30)document.getElementById('aSwirl').click()});
  const so=await js(()=>document.getElementById('obs').textContent);if(/dissolved|clear|done|ready/i.test(so))fail('status line after swirling judges for the student: "'+so+'"');
  /* fill into the neck: eye rail */
  await js(()=>{Exp5b.hold('aWash',30,()=>Exp5b.S.mk.A.water>=90);let n=0;while(!((Exp5b.S.mk.A.off!=null&&Exp5b.S.mk.A.off>-0.7))&&++n<40)Exp5b.hold('aWash',0.4,()=>(Exp5b.S.mk.A.off!=null&&Exp5b.S.mk.A.off>-0.7))});
  const eye0=await js(()=>{const t=document.getElementById('eyeTrk');return t?{v:+t.getAttribute('aria-valuenow'),txt:t.getAttribute('aria-valuetext'),role:t.getAttribute('role')}:null});
  if(!eye0||eye0.role!=='slider')fail('eye rail: no role="slider" eye control on the zoom');
  else{if(eye0.v===0)fail('eye rail: the eye starts level (it should start at a random height)');
   const z0=await js(()=>document.getElementById('zSvg').innerHTML);await js(()=>document.getElementById('eyeTrk').focus());
   for(let i=0;i<8&&(await js(()=>+document.getElementById('eyeTrk').getAttribute('aria-valuenow')))!==0;i++)await page.keyboard.press((await js(()=>+document.getElementById('eyeTrk').getAttribute('aria-valuenow')))>0?'ArrowDown':'ArrowUp');
   const e1=await js(()=>({v:+document.getElementById('eyeTrk').getAttribute('aria-valuenow'),txt:document.getElementById('eyeTrk').getAttribute('aria-valuetext'),z:document.getElementById('zSvg').innerHTML,f:document.activeElement.id,e:Exp5b.S.mk.A.eye}));
   if(e1.v!==0||e1.e!==0)fail('eye rail: arrow keys did not bring the eye level');if(e1.z===z0)fail('eye rail: the zoom did not change when the eye moved');if(e1.f!=='eyeTrk')fail('eye rail: focus left the rail');
   for(const t of [eye0.txt,e1.txt])if(/\d|✓|good|perfect|right|correct|level|above the mark when|eye/i.test(t.replace(/meniscus is .*/,'')))fail('eye rail value text names the eye or a verdict: "'+t+'"');
   if(!/flat line/.test(e1.txt))fail('eye rail: level eye should read "flat line": "'+e1.txt+'"');
   /* drag: press on the rail near the top raises the eye (scroll it into view first: Firefox leaves the rail partly above the screen after focus) */
   await js(()=>document.getElementById('eyeTrk').scrollIntoView({block:'center'}));const tb=await page.locator('#eyeTrk').boundingBox();await page.mouse.move(tb.x+tb.width/2,tb.y+8);await page.mouse.down();await page.mouse.move(tb.x+tb.width/2,tb.y+12);await page.mouse.up();
   const e2=await js(()=>Exp5b.S.mk.A.eye);if(!(e2<0))fail('eye rail: dragging near the top did not raise the eye ('+e2+')');
   await page.mouse.move(tb.x+tb.width/2,tb.y+tb.height*68/168);await page.mouse.down();await page.mouse.up();const e3=await js(()=>Exp5b.S.mk.A.eye);if(e3!==0)fail('eye rail: dragging to the mark height did not level the eye ('+e3+')');
   /* parallax shows in the picture: same level, different eye → different words */
   const wd=await js(()=>[Exp5b.flaskWords(-0.05,0.6,0),Exp5b.flaskWords(-0.05,0.6,-2)]);if(wd[0]===wd[1])fail('eye rail: the meniscus words do not change with the eye');}
  /* quick taps on a hold button: two taps, two drops (the iOS guard must not add a third) */
  {const r=await js(()=>{const h=Exp5b.holds.aDrop;if(!h)return -1;window.__n=0;const s0=h.start;h.start=function(){window.__n++;return s0.apply(this,arguments)};return 0});
   if(r<0)fail('no #aDrop hold');else{await page.tap('#aDrop');await page.waitForTimeout(150);await page.tap('#aDrop');await page.waitForTimeout(400);const n=await js(()=>window.__n);if(n!==2&&n!==1)fail(`quick taps: 2 taps on Add a drop gave ${n} drops`)}}
  /* axe on the bench with hold buttons and the eye rail */
  {const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});if(res.length)fail('axe on the fill bench: '+res.join('; '))}
  /* stopper, then mix: swirl lines fade, no counter */
  await js(()=>{let n=0;while(Exp5b.S.mk.A.off<-0.02&&++n<200)Exp5b.hold('aDrop',0.01);document.getElementById('aStop').click();if(document.getElementById('aStop')){n=0;while(Exp5b.S.mk.A.off<-0.02&&++n<200)Exp5b.hold('aDrop',0.01);document.getElementById('aStop').click()}});
  const mx=await js(()=>{const g=()=>document.getElementById('scene').getAttribute('aria-label'),t0=g(),st=document.getElementById('station').textContent;Exp5b.hold('aInv',1.3);const t1=g();Exp5b.hold('aInv',20,()=>Exp5b.mixOf(Exp5b.S.mk.A.inv)===0);
   return {t0,t1,t2:g(),counter:/Inverted \d/.test(st+document.getElementById('station').textContent),obs:document.getElementById('obs').textContent}});
  if(!/Wavy lines run all/.test(mx.t0)||!/wavy/i.test(mx.t1)||!/No wavy lines/.test(mx.t2))fail('swirl lines: '+JSON.stringify(mx));if(mx.counter)fail('swirl lines: an inversion counter is still shown');
  if(/same all the way|mixed|done|enough/i.test(mx.obs))fail('status after inverting judges for the student: "'+mx.obs+'"');
  /* tare with salt in the beaker is allowed (not blocked) */
  await fresh();const tm=await js(()=>{const S=Exp5b.S;['pur','graph','mp','den','dil'].forEach(k=>S.pre.ok[k]=true);S.pre.purpose='The purpose of Exp 5b is to determine the molarity of an unknown NaCl solution by measuring densities and plotting a calibration curve.';Exp5b.render();
   const $=id=>document.getElementById(id);$('wOn').click();$('wScoop').click();const before=S.mk.A.salt;$('wTare').click();return {salt:before>0,zero:Math.abs(S.bal.zero-(S.env.beaker+S.mk.A.salt))<0.0002,flag:S.mk.A.tareSalt}});
  if(!tm.salt||!tm.zero||!tm.flag)fail('tare mistakes: adding salt before taring, or taring with salt in, is still blocked '+JSON.stringify(tm));
  console.log(`gestures: hold (mouse, Space, VoiceOver click, touch), eye rail (keys, drag, words), swirl lines, tare mistakes, axe on the fill bench${fails===f0?' OK':': see FAIL lines'}`)}
 /* 2. axe + no sideways scroll on every station, from a finished lab */
 await fresh();const r0=await robot(page,'careful');
 for(const s of ['make','dens','calc','graph','disc','report']){
  await page.evaluate(s=>{Exp5b.S.station=s;Exp5b.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)}
 console.log('axe + 375 px: checked 6 stations');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh(1+i%4);await page.addScriptTag({path:axePath});runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'densities',url:URL,fail});
 const pe=runs.map(r=>r.perr).sort((a,b)=>a-b),r2=runs.map(r=>r.r2);
 console.log('taps and gestures (standards + weighing), careful:',runs.map(r=>r.taps.join('+')).join(', '));
 console.log('careful % error:',pe.join(', '),'| R²:',r2.map(x=>x.toFixed(4)).join(', '));
 if(runs.some(r=>Math.abs(r.perr)>10))fail('a careful robot was off by more than 10 %');
 if(runs.some(r=>r.r2<0.995))fail('a careful robot got R² below 0.995');
 if(new Set(runs.map(r=>r.uM)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 /* 4. sloppy robot */
 await fresh(2);await statsArm(page);const s=await robot(page,'sloppy');console.log('taps sloppy:',s.taps.join('+'));console.log('sloppy flags:',s.techBad.join(' / '));console.log('sloppy:',s.perr+' % error,',s.techBad.length+' habits flagged');
 var statRun=await statsGrab(page);
 if(s.techBad.length<5)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 /* Batch 4: the 📜 Credits & license card sits in the sources panel and links to ../credits.html; both PDFs carry the CC BY 4.0 line */
 {const lc=await page.evaluate(()=>{const X=window.Exp5b,$=id=>document.getElementById(id),c=$('licCard');
  const out={card:!!c&&!!c.closest('#srcPanel')&&/📜 Credits & license/.test(c.textContent),link:!!c&&[...c.querySelectorAll('a')].some(a=>a.getAttribute('href')==='../credits.html'),cc:!!c&&/CC BY 4\.0/.test(c.textContent),meta:!!document.querySelector('meta[name=author]')&&!!document.querySelector('meta[name=description]')&&!!document.querySelector('link[rel=license]'),pdf:{}};
  X.S.station='report';X.render();const op=window.print;window.print=()=>{};
  for(const b of ['pData','pCalc']){$(b).click();const h=$('report').innerHTML;out.pdf[b]=/CC BY 4\.0/.test(h)&&/virtuallabs\/credits\.html/.test(h);$('report').innerHTML=''}
  window.print=op;return out});
  if(!lc.card||!lc.link||!lc.cc)fail('📜 Credits & license card missing, outside the sources panel, or without CC BY 4.0 / ../credits.html '+JSON.stringify(lc));
  if(!lc.meta)fail('author / description / license metadata missing in <head>');
  if(!lc.pdf.pData||!lc.pdf.pCalc)fail('a PDF is missing the CC BY 4.0 license line '+JSON.stringify(lc.pdf));
  console.log('Batch 4 credits card, metadata and PDF license line'+(lc.card&&lc.link&&lc.cc&&lc.meta&&lc.pdf.pData&&lc.pdf.pCalc?' OK':': see FAIL lines'))}
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp5b;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='densityLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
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
 console.log(fails?`${fails} problem(s)`:'Exp 5b check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
