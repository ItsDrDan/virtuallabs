#!/usr/bin/env node
/* Exp 1a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - keyboard focus, the one live region, scale and meniscus words, 320 px + text spacing, phone picture (a11y kit v1),
   - careful robots must land in a realistic band (pipet and buret best, beaker worst); a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-measurements.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','measurements','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp1a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0)),q=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const S=()=>L.S,careful=mode==='careful',V=()=>S().vol;
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+' '+V().phase+' '+V().di+'/'+V().t+': '+(($('obs')||{}).textContent||''));e.click();await tick()};
 const read=()=>$('balRead').textContent.replace(' g','').replace('−','-');
 const type=async(id,val,btn)=>{const e=$(id);if(!e)throw new Error('no input '+id);e.value=val;e.dispatchEvent(new Event('input'));await click(btn)};
 /* pre-lab */
 const P=S().pre.v;[...document.querySelectorAll('[data-pp]')].forEach(x=>x.checked=['0','1'].includes(x.dataset.pp));await click(q('[data-pc=pur]'));
 const APA=['Precision','Accuracy','Precision','Accuracy','Accuracy','Precision'];for(let k=0;k<6;k++)$('ap_'+k).value=APA[k];await click(q('[data-pc=ap]'));
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/(a.length-1))};
 $('pre_sa').value=mean(P.ms).toPrecision(7);$('pre_ss').value=sd(P.ms).toPrecision(5);await click(q('[data-pc=st]'));
 $('pre_rs').value=String(+P.sd.toPrecision(1));$('pre_ra').value=P.avg.toFixed(3);await click(q('[data-pc=rd]'));
 if(!['pur','ap','st','rd'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.fb).slice(0,300));
 L.S.station='vol';L.render();await tick();
 /* empty beaker */
 await click('bZero');await click('bOn');await type('vRec',read(),'vRecB');if(!V().emptyOK)throw new Error('empty beaker not recorded: '+$('obs').textContent);
 const eyeUp=async()=>{if(careful&&V().eye==='high')await click('eyeB')};
 for(let n=0;n<12;n++){const d=['G','P','B','K'][V().di],dv=()=>V().dev;let guard=0;
  if(d==='G'){await click('gFill');await eyeUp();const app=()=>dv().lvl+(V().eye==='high'?0.08:0);
   while(app()<9.8)await click('gSev');
   if(careful){while(Math.abs(app()-10)>0.03&&guard++<60)await click(app()<10?'gDrop':'gOut')}else while(app()<10)await click('gDrop');
   await click('gPour')}
  if(d==='P'){await click('pDraw');while(dv().poff>0.06)await click('pLot');if(careful)while(dv().poff>0.01)await click('pTiny');
   if(dv().ps==='empty'){await click('pDraw');while(dv().poff>0.06)await click('pLot')}
   await click('pSet');await click(careful?'pDrain':'pBlow')}
  if(d==='B'){const b=()=>V().bur;if(!b().filled)await click('uFill');if($('uRefill'))await click('uRefill');
   if(careful&&b().bubble)await click('uBubble');while(b().lvl<0)await click('uWaste');await eyeUp();
   /* careful: eye level, true reading; sloppy: eye above, types the parallax reading it sees (kept and flagged, Batch 5 A4) */
   const rdg=()=>(V().eye==='high'?L.burApp():b().lvl).toFixed(2);
   await type('uRd',rdg(),'uRdB');if(dv().step!=='deliver')throw new Error('buret initial not taken: '+$('obs').textContent);
   /* Batch 5 (B10): hold the stopcock open for real (0.6 s), then fast-forward the same stream, then single drops and ½ drops */
   const target=dv().init+10,h=$('uHold');if(!h)throw new Error('no hold button');
   h.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,button:0}));await wait(600);h.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,button:0}));await tick();
   if(!(b().lvl>dv().init+0.15))throw new Error('holding the stopcock open let nothing out');
   while(b().lvl<target-0.35)L.burStream(0.1);L.render();await tick();
   if(careful){while(target-b().lvl>0.03&&guard++<80)await click(target-b().lvl>L.bDrop()*0.8?'uDrop':'uHalf');if(b().hang>0)await click('uTouch')}
   else{while(b().lvl<target-0.06&&guard++<80)await click('uDrop');await click('uHalf');if(b().hang>0&&!$('uTouch'))throw new Error('no Touch button')}   /* leaves part of a drop hanging */
   await eyeUp();await type('uRd',rdg(),'uRdB');if(V().phase!=='weigh')throw new Error('buret final not taken: '+$('obs').textContent)}
  if(d==='K'){const m=S().env.mark10;while(dv().V<m-3)await click('kPour');
   if(careful){while(Math.abs(dv().V-m)>0.35&&guard++<60)await click(dv().V<m?'kSq':'kOut')}else while(dv().V<m-0.8)await click('kSq');
   await click('kDone')}
  if(V().phase!=='weigh')throw new Error('trial '+n+' not delivered');
  await click('bOn');await type('vRec',read(),'vRecB');if(V().phase!=='clean')throw new Error('trial '+n+' not recorded: '+$('obs').textContent);
  await click('cEmpty');if(careful)await click('cDry');await click('cNext')}
 if(V().phase!=='temp')throw new Error('not at temperature');
 await type('tRd',(S().env.T+S().env.toff).toFixed(1),'tRdB');await type('dRho',L.tableRho(+V().temp.rec).toFixed(6),'dRhoB');
 await type('dCite','CRC Handbook of Chemistry and Physics, 53rd edition','dCiteB');if(V().phase!=='done')throw new Error('volume data not done: '+JSON.stringify([V().temp.fb,V().rho.fb,V().cite.fb]));
 /* pennies */
 L.S.station='pen';L.render();await tick();
 const pile=S().env.pile,post=pile.map((c,i)=>[c,i]).filter(([c])=>c.y>1982).slice(0,8).map(x=>x[1]),pre=pile.findIndex(c=>c.y<1982);
 for(const i of [...post,pre])await click(q(`[data-coin="${i}"]`));await click('penUse');if(!S().pen.picked)throw new Error('pennies not accepted: '+$('penFb').textContent);
 if(careful)await click('pZero');
 for(let k=0;k<9;k++){await click('pOn');await type('pRec',read(),'pRecB')}
 /* calculations */
 L.S.station='calc';L.render();await tick();
 for(const k of L.CALC_KEYS()){
  if(k==='pCh'){await click(q(`[data-pch="${L.CALC.pCh.want()}"]`));await click('chkCh');if(!S().calc.ok.pCh)throw new Error('choice rejected');continue}
  const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+': '+$('station').textContent.slice(0,200));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));
  await click(q(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 const ax=$('appx');ax.value='Press 2nd then data to open the stat menu, choose 1-VAR, type the values in L1, then read x bar for the average and Sx for the standard deviation.';ax.dispatchEvent(new Event('input'));await tick();
 if(!L.S.calc.ok||!$('station').textContent.includes('Tables 3 and 4 are complete'))throw new Error('calc station not complete');
 /* discussion */
 L.S.station='disc';L.render();await tick();
 for(const [k,D] of Object.entries(L.PICK_DEF)){await click(q(`[data-pk="${k}"][data-i="${D.want()}"]`));await click(q(`[data-pkc="${k}"]`))}
 for(const [k,D] of Object.entries(L.GLASS_DEF)){await click(q(`[data-pk="${k}"][data-i="${D.ok[0]}"]`));await click(q(`[data-pkc="${k}"]`))}
 for(const [k,w] of [['jmin',L.jarMinW()],['jmax',L.jarMaxW()]]){$('j_'+k).value=String(w);$('j_'+k).dispatchEvent(new Event('input'));await click(q(`[data-jc="${k}"]`))}
 const v=S().calc.v;
 const ans=['Yes, these were the expected results: the volumetric pipet and the buret were the most precise and accurate, and the beaker was the least, because its marks are rough.',
  `My penny average was ${v.pFA} ± ${v.pFS} g. It does not include the pre-1982 penny, which had a mass of ${v.pX} g, because older pennies are copper.`,
  'It only needs to be approximate, so the graduated cylinder is easy and quick.','10.00 mL must be exact, so the pipet is accurate and precise.','8.50 mL is exact, and a buret is precise and can give any volume.','100 mL is approximate, so a beaker is easy.'];
 for(let i=0;i<6;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 const okD=[...Object.keys(L.PICK_DEF),...Object.keys(L.GLASS_DEF),'jmin','jmax'].filter(k=>!S().dsc.ok[k]);if(okD.length)throw new Error('discussion not accepted: '+okD.join(','));
 L.S.station='report';L.render();await tick();
 if(S().station!=='report')throw new Error('report station locked');
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 const ms=d=>L.mList(d),th=L.thW();
 return {err:Object.fromEntries(['G','P','B','K'].map(d=>[d,(mean(ms(d))-th)/th*100])),sd:Object.fromEntries(['G','P','B','K'].map(d=>[d,sd(ms(d))])),gexp:+v.pGe,pFA:+v.pFA,
  picks:S().dsc.pick,techBad:tech.filter(t=>t.startsWith('⚠️'))};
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
const STAT_LAB='measurements',STAT_CODE='Exp 1a',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const set=src=>js(src=>{const S=Exp1a.S;(new Function('S',src))(S);Exp1a.render()},src);
  const lab=sel=>js(s=>{const e=document.querySelector(s);return e?e.getAttribute('aria-label')||'':''},sel);
  /* what a screen reader hears: the #sr text, or the status line when focus moved onto it (the kit then skips the #sr copy) */
  const srNow=()=>js(()=>new Promise(r=>setTimeout(()=>{const a=document.activeElement;r(((document.getElementById('sr')||{}).textContent||'')+(a&&a.id==='obs'?' '+a.textContent:''))},200)));
  const neutral=(l,where)=>{const m=l.split(/meniscus/)[1];if(!m)fail(where+': no meniscus words in "'+l+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+l+'"')};
  /* the scale words must name the marks and, read back, give the same reading as the picture */
  const TEN={one:1,two:2,three:3,four:4,six:6,seven:7,eight:8,nine:9};
  const wordsVal=(l,step)=>{let m=l.match(/between the (\d+(?:\.\d)?) and (\d+(?:\.\d)?) (?:mL|°C) (?:marks|lines), about (halfway|(\w+) tenths? of the way)/);if(m)return +m[1]+(m[3]==='halfway'?5:TEN[m[4]])*step/10;m=l.match(/right on the (\d+(?:\.\d)?) (?:mL|°C) (?:mark|line)/);return m?+m[1]:NaN};
  const scaleOK=(l,want,step,where)=>{const v=wordsVal(l,step);if(!(Math.abs(v-want)<=step/20+1e-6))fail(`${where}: the close-up words say ${v} but the picture shows ${want.toFixed(3)}: "${l}"`);if(step<1?/\d\.\d\d/.test(l):/\d\.\d/.test(l))fail(where+': the close-up words give the recorded reading away: "'+l+'"')};
  await js(()=>{Exp1a.S.tours={pre:1,volE:1,vol:1,pen:1,penW:1,calc:1,disc:1,report:1};Exp1a.render()});
  await A.keyFocus('[data-pc="st"]',{same:true});             /* Check with empty boxes: stays on that Check */
  const inv=await js(()=>{const e=document.getElementById('pre_sa');return e.getAttribute('aria-invalid')+'/'+e.getAttribute('aria-describedby')});if(inv!=='true/pfb_st')fail('wrong pre-lab answer: box is not aria-invalid + described by its feedback ('+inv+')');
  const chk=await js(()=>[...document.querySelectorAll('[data-pc]')].map(b=>b.getAttribute('aria-label')));if(new Set(chk).size!==chk.length||chk.some(x=>!/^Check: /.test(x||'')))fail('pre-lab Check buttons are not uniquely named: '+chk.join(' | '));
  if(!/Not quite|every part/i.test(await srNow()))fail('pre-lab feedback was not announced');
  await A.keyFocus('[data-m="pre"]',{same:true});
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  await A.reflow('pre-lab');
  /* balance bench */
  await set("['pur','ap','st','rd'].forEach(k=>S.pre.ok[k]=true);S.station='vol'");
  await A.keyFocus('#bZero',{same:true});await A.keyFocus('#bOn');
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  if(!/balance reads/i.test(await srNow()))fail('placing the beaker was not announced');
  const bl=await js(()=>!!document.querySelector('#balRead[aria-live]'));if(bl)fail('#balRead is still a live region');
  await js(()=>{const e=document.getElementById('vRec');e.value='12';e.focus()});await A.keyFocus('#vRecB',{same:true});
  const vinv=await js(()=>document.getElementById('vRec').getAttribute('aria-invalid'));if(vinv!=='true')fail('a rejected balance reading does not set aria-invalid');
  await A.reflow('balance bench');await A.sceneAfterTap('#bOff');await A.quiet(1500);
  /* graduated cylinder: zoom words, keyboard, phone picture */
  await set("S.vol.emptyOK=true;S.vol.emptyRec='50.0000';S.vol.phase='measure';S.vol.di=0;S.vol.t=0;S.vol.dev={lvl:9.63,ps:'empty',poff:0,pset:0,V:0,step:'init',iRec:'',fRec:'',init:null};S.vol.eye='high';S.bal.load=''");
  let g=await js(()=>({l:document.querySelector('svg.zoom').getAttribute('aria-label'),a:Exp1a.S.vol.dev.lvl+0.08}));scaleOK(g.l,g.a,0.1,'cylinder zoom, eye above');if(!/above the liquid/.test(g.l))fail('cylinder zoom does not say where the eye is');
  await A.keyFocus('#eyeB',{same:true});
  g=await js(()=>({l:document.querySelector('svg.zoom').getAttribute('aria-label'),a:Exp1a.S.vol.dev.lvl}));scaleOK(g.l,g.a,0.1,'cylinder zoom, eye level');
  await A.keyFocus('#gDrop',{same:true});await A.keyFocus('#gSev',{same:true});
  if(!/drops? in\..*meniscus/.test(await srNow()))fail('a drop into the cylinder did not announce the meniscus words');
  for(let i=0;i<3;i++)await A.sceneAfterTap('#gDrop');await A.reflow('cylinder bench');
  /* pipet: neck close-up words, no digits, no verdict */
  await set("S.vol.di=1;S.vol.dev={lvl:null,ps:'above',poff:0.05,pset:0,V:0,step:'init',iRec:'',fRec:'',init:null}");
  neutral(await lab('svg.pipzoom'),'pipet close-up');neutral(await lab('#scene'),'pipet scene');
  await A.keyFocus('#pTiny',{same:true});if(!/meniscus/.test(await srNow()))fail('Let out a tiny bit did not announce the meniscus');
  await set("S.vol.dev.poff=0.0003");if(!/touching the line/.test(await lab('svg.pipzoom')))fail('pipet on the line should say "touching the line"');
  await set("S.vol.dev.poff=0.05");await A.sceneAfterTap('#pLot');await A.reflow('pipet bench');
  /* buret: zoom words with and without parallax, record box */
  await set("S.vol.di=2;S.vol.bur={filled:true,lvl:6.347,bubble:false,loss:0,hang:0};S.vol.dev={lvl:null,ps:'empty',poff:0,pset:0,V:0,step:'deliver',iRec:'0.40',fRec:'',init:0.4};S.vol.eye='high'");
  let bz=await lab('#scene');scaleOK(bz,6.347-0.04,0.1,'buret zoom, eye above');if(!/eye is above the liquid/.test(bz))fail('buret zoom (in the picture) does not say where the eye is: "'+bz+'"');
  if(!/between the 6 and 7 mL lines/.test(await lab('#scene')))fail('buret picture does not say where the level is: "'+(await lab('#scene'))+'"');
  await A.keyFocus('#eyeB',{same:true});bz=await lab('#scene');scaleOK(bz,6.347,0.1,'buret zoom, eye level');
  await A.keyFocus('#uDrop',{same:true});if(!/drop out\..*meniscus/.test(await srNow()))fail('Let out 1 drop did not announce the meniscus words');
  await A.keyFocus('#uHalf',{same:true});await A.sceneAfterTap('#uDrop');await A.sceneAfterTap('#uHalf');await A.reflow('buret bench');
  /* Batch 5 (B10): the 0a stopcock. Space held on the hold button, arrow keys on the slider, drag the stopcock in the picture, ½ drop + touch */
  {const bs=()=>js(()=>({lvl:Exp1a.S.vol.bur.lvl,hang:Exp1a.S.vol.bur.hang,valve:Exp1a.VALVE,id:document.activeElement.id,pr:(document.getElementById('uHold')||{}).getAttribute?document.getElementById('uHold').getAttribute('aria-pressed'):'',scene:document.getElementById('scene').getAttribute('aria-label')}));
   await set("S.vol.bur={filled:true,lvl:3.2,bubble:false,loss:0,hang:0};S.vol.dev.init=3.2;S.vol.dev.iRec='3.20';S.vol.eye='level'");
   let b0=await bs();await js(()=>document.getElementById('uHold').focus());await page.keyboard.down('Space');await page.waitForTimeout(150);
   const mid=await bs();await page.waitForTimeout(500);await page.keyboard.up('Space');await page.waitForTimeout(150);let b1=await bs();
   if(mid.pr!=='true')fail('hold button is not aria-pressed while Space is held');if(!(b1.lvl-b0.lvl>0.2&&b1.lvl-b0.lvl<0.7))fail(`Space held on the hold button for 0.65 s let out ${(b1.lvl-b0.lvl).toFixed(3)} mL (expected about 0.4)`);
   if(b1.pr!=='false'||b1.id!=='uHold')fail(`after the Space hold: aria-pressed ${b1.pr}, focus on ${b1.id}`);if(!/Stopcock closed/.test(await srNow()))fail('closing the stopcock (hold released) was not announced');
   /* a plain click (VoiceOver / Switch Control) opens it for about a second */
   await page.waitForTimeout(700);b0=await bs();await js(()=>document.getElementById('uHold').click());await page.waitForTimeout(100);b1=await bs();if(!(b1.lvl-b0.lvl>0.4&&b1.lvl-b0.lvl<0.8))fail(`a plain click on the hold button let out ${(b1.lvl-b0.lvl).toFixed(3)} mL (expected about 0.6)`);
   /* slider with the keyboard: open to a stream, water runs, close it again */
   b0=await bs();await js(()=>document.getElementById('valve').focus());for(let i=0;i<70;i++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(600);
   const vo=await bs();if(!(vo.valve>=60&&vo.lvl>b0.lvl+0.1))fail(`slider: arrow keys did not open the stopcock (valve ${vo.valve}, ${(vo.lvl-b0.lvl).toFixed(3)} mL out)`);if(!/water runs out/.test(vo.scene))fail('the picture does not say water runs while the stopcock is open: "'+vo.scene+'"');
   for(let i=0;i<70;i++)await page.keyboard.press('ArrowLeft');await page.waitForTimeout(150);b1=await bs();
   if(b1.valve!==0||b1.id!=='valve')fail(`slider: closing with the keyboard (valve ${b1.valve}, focus ${b1.id})`);if(!/Stopcock closed/.test(await srNow()))fail('closing the stopcock with the slider was not announced');
   /* drag the stopcock in the picture: sideways opens it, back closes it */
   const hz=await js(()=>{const e=document.querySelector('.scock');if(!e)return null;const r=e.getBoundingClientRect();e.scrollIntoView({block:'center'});const r2=e.getBoundingClientRect();return {x:r2.left+r2.width/2,y:r2.top+r2.height/2}});
   if(!hz)fail('no drag target on the stopcock in the picture');else{await page.mouse.move(hz.x,hz.y);await page.mouse.down();await page.mouse.move(hz.x+30,hz.y,{steps:5});await page.waitForTimeout(400);
    const dg=await bs();await page.mouse.move(hz.x-40,hz.y,{steps:5});await page.mouse.up();await page.waitForTimeout(150);const dc=await bs();
    if(!(dg.valve>10))fail('dragging the stopcock in the picture did not open it (valve '+dg.valve+')');if(dc.valve!==0)fail('dragging the stopcock back did not close it (valve '+dc.valve+')')}
   /* ½ drop: hangs on the tip (the picture says so), Touch puts it in */
   await set("S.vol.bur.hang=0");await js(()=>document.getElementById('uHalf').click());b1=await bs();
   if(!(b1.hang>0)||!/drop hangs/.test(b1.scene))fail('½ drop: no drop hanging on the tip ('+b1.hang+', "'+b1.scene+'")');
   await js(()=>document.getElementById('uTouch').click());b1=await bs();if(b1.hang!==0)fail('Touch the tip did not take the hanging drop off');
   /* A4: a parallax reading is kept (not refused) and flagged in the technique summary */
   /* Batch 7: the reading tolerance is ± 0.03 mL (was ± 0.02). Eye level: 0.04 off is refused. Eye above: 0.037 off the parallax
      reading is refused, 0.027 off it is kept (it was refused at ± 0.02), and it is far from the true level, so the parallax branch is what keeps it. */
   const rdTry=v=>js(v=>{const L=Exp1a,$=id=>document.getElementById(id);const f=L.S.vol.fl.bEye,ph=L.S.vol.phase,st=L.S.vol.dev.step,fr=L.S.vol.dev.fRec;$('uRd').value=v;$('uRdB').click();
    return {kept:L.S.vol.phase!==ph||L.S.vol.dev.step!==st||L.S.vol.dev.fRec!==fr||L.S.vol.fl.bEye!==f,inv:$('uRd')?$('uRd').getAttribute('aria-invalid'):null}},v);
   await set("S.vol.eye='level';S.vol.fl.bEye=0;S.vol.bur.lvl=13.24;S.vol.bur.hang=0");
   {const r=await rdTry('13.28');if(r.kept||r.inv!=='true')fail('eye level: a reading 0.04 mL off was not refused '+JSON.stringify(r))}
   await set("S.vol.eye='high';S.vol.fl.bEye=0;S.vol.bur.lvl=13.237;S.vol.bur.hang=0");
   {const r=await rdTry('13.16');if(r.kept||r.inv!=='true')fail('eye above: a reading 0.037 mL off the parallax reading was not refused '+JSON.stringify(r))}
   await set("S.vol.eye='high';S.vol.fl.bEye=0;S.vol.bur.lvl=13.237;S.vol.bur.hang=0");
   const par=await js(()=>{const L=Exp1a,$=id=>document.getElementById(id);if(Math.abs(L.burApp()-13.197)>1e-9)throw new Error('parallax model changed: '+L.burApp());$('uRd').value='13.17';$('uRdB').click();return {ph:L.S.vol.phase,f:L.S.vol.fl.bEye,rec:L.S.vol.dev.fRec,obs:$('obs')?$('obs').textContent:'',app:L.burApp()}});
   if(par.ph!=='weigh'||par.f!==1)fail('a parallax buret reading was refused or not flagged: '+JSON.stringify(par));if(/parallax|eye|bend/i.test(par.obs))fail('the parallax reading got an instant verdict: "'+par.obs+'"');
   console.log('stopcock gestures (Space hold, click, slider, drag, ½ drop, touch) and parallax kept: checked')}
  /* Batch 5: phone, the sticky picture must not cover the bench buttons when a bench opens */
  {const vp=page.viewportSize();await page.setViewportSize({width:375,height:667});
   await set("S.vol.phase='measure';S.vol.di=2;S.vol.bur={filled:true,lvl:3.2,bubble:false,loss:0,hang:0};S.vol.dev={lvl:null,ps:'empty',poff:0,pset:0,V:0,step:'deliver',iRec:'3.20',fRec:'',init:3.2};S.vol.eye='level'");
   const cov=await js(()=>{window.scrollTo(0,0);const h=document.querySelector('#station h2');window.scrollBy(0,h.getBoundingClientRect().top-10);Exp1a.render();const sc=document.querySelector('.scenecol').getBoundingClientRect();
    return [...document.querySelectorAll('#valve,#uHold,#uDrop,#uHalf,#uTouch')].filter(e=>{const r=e.getBoundingClientRect();return r.height&&r.bottom>sc.top+1&&r.top<sc.bottom}).map(e=>e.id||e.textContent)});
   if(cov.length)fail('phone 375 × 667: when the buret bench opens, the sticky picture covers the stopcock controls: '+cov.join(', '));await page.setViewportSize(vp)}
  /* 50-mL beaker */
  await set("S.vol.di=3;S.vol.dev={lvl:null,ps:'empty',poff:0,pset:0,V:9.2,step:'init',iRec:'',fRec:'',init:null}");
  neutral(await lab('svg.zoom'),'beaker close-up');await A.keyFocus('#kSq',{same:true});if(!/squirted.*meniscus/.test(await srNow()))fail('a squirt into the beaker was not announced');
  await A.sceneAfterTap('#kSq');await A.reflow('beaker bench');
  /* thermometer */
  await set("S.vol.phase='temp';S.vol.temp={rec:'',ok:false,tries:0,fb:''};S.vol.rho={rec:'',ok:false,tries:0,fb:''};S.env.T=21.62;S.env.toff=0");
  const tz=await js(()=>document.querySelector('svg.zoom').getAttribute('aria-label'));scaleOK(tz,21.62,1,'thermometer zoom');
  await js(()=>{const e=document.getElementById('tRd');e.value='25.0';e.focus()});await A.keyFocus('#tRdB',{same:true});
  const tinv=await js(()=>document.getElementById('tRd').getAttribute('aria-invalid')+'/'+document.getElementById('tRd').getAttribute('aria-describedby'));if(tinv!=='true/tFb')fail('a wrong temperature does not set aria-invalid + describedby ('+tinv+')');
  if(!/thermometer|look again/i.test(await srNow()))fail('a wrong temperature was not announced');
  await A.reflow('thermometer');
  /* pennies */
  await set("S.vol.phase='done';S.station='pen'");
  await A.keyFocus('[data-coin="0"]',{same:true});await A.reflow('penny picker');
  /* tour: Esc gives focus back to the 🧭 Tour button */
  const hasTour=await js(()=>!!document.querySelector('.tourbtn'));
  if(hasTour){await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
   const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
   const tb=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!tb)fail(`tour focus: in tour ${inTour}, back on the Tour button ${tb}`)}else fail('no 🧭 Tour button');
  console.log(`a11y: keyboard focus, live region, scale + meniscus words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* 2. axe + no sideways scroll on every station, from a finished lab (and on the bench screens along the way) */
 const r0=await robot(page,'careful');
 for(const s of ['pre','vol','pen','calc','disc','report']){
  await page.evaluate(s=>{Exp1a.S.station=s;Exp1a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)}
 /* bench screens mid-lab: each device, the temperature step, the penny picker */
 const benches=await page.evaluate(async()=>{const L=Exp1a,keep=JSON.stringify(L.S),out=[];
  const shots=[['measure',0,{lvl:9.6}],['measure',1,{ps:'above',poff:0.05}],['measure',2,{step:'deliver',init:0.4,iRec:'0.40'}],['measure',3,{V:8}],['weigh',0,{}],['clean',0,{}],['temp',0,{}],['empty',0,{}]];
  for(const [ph,di,dev] of shots){const S=JSON.parse(keep);S.station='vol';S.vol.phase=ph;S.vol.di=di;S.vol.t=0;Object.assign(S.vol.dev,dev);if(di===2){S.vol.bur.filled=true;S.vol.bur.lvl=6.3}if(ph==='temp'){S.vol.temp.ok=false;S.vol.rho.ok=false}L.S=S;L.render();
   const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});out.push([ph+di,r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')),document.documentElement.scrollWidth])}
  const S=JSON.parse(keep);S.station='pen';S.pen.picked=false;L.S=S;L.render();const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});out.push(['penPick',r.violations.map(v=>v.id),document.documentElement.scrollWidth]);
  L.S=JSON.parse(keep);L.render();return out});
 benches.forEach(([n,v,w])=>{if(v.length)fail(`axe on bench ${n}: ${v.join('; ')}`);if(w>376)fail(`bench ${n} scrolls sideways (${w} px)`)});
 console.log('axe + 375 px: checked 6 stations and '+benches.length+' bench screens');
 /* a rejected mass is not a dead end: pour it out, dry the beaker, redo the trial */
 const redo=await page.evaluate(async()=>{const L=Exp1a,keep=JSON.stringify(L.S),$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
  const S=JSON.parse(keep);S.station='vol';Object.assign(S.vol,{phase:'weigh',di:0,t:1,inB:4,resid:0,rej:false,redo:0});S.vol.rows.G[1]={V:4,m:4};S.bal.load='';L.S=S;L.render();await tick();
  const out={};$('bOn').click();await tick();$('vRec').value=$('balRead').textContent.replace(' g','').replace('−','-');$('vRecB').click();await tick();
  out.rej=L.S.vol.rej;out.btn=!!$('vRedo');const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});out.axe=r.violations.map(v=>v.id);out.wide=document.documentElement.scrollWidth;
  if($('vRedo')){$('vRedo').click();await tick()}
  out.phase=L.S.vol.phase;out.row=JSON.stringify(L.S.vol.rows.G[1]);out.t=L.S.vol.t;out.dry=L.S.vol.dried&&L.S.vol.inB===0&&L.S.vol.resid===0;out.n=L.S.vol.redo;
  L.S=JSON.parse(keep);L.render();return out});
 if(!redo.rej||!redo.btn)fail('a rejected mass did not offer "Pour it out, dry the beaker, redo this trial"');
 else if(redo.phase!=='measure'||redo.row!=='{}'||redo.t!==1||!redo.dry||redo.n!==1)fail('redo after a rejected mass did not reset the trial: '+JSON.stringify(redo));
 else console.log('rejected mass → redo this trial: OK');
 if(redo.axe.length)fail('axe on the rejected-mass screen: '+redo.axe.join(', '));if(redo.wide>376)fail('rejected-mass screen scrolls sideways');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'measurements',url:URL,fail});
 const f=x=>x.toFixed(2);
 for(const d of ['G','P','B','K'])console.log(`careful ${d}: % error ${runs.map(r=>f(r.err[d])).join(', ')} | std dev ${runs.map(r=>r.sd[d].toFixed(4)).join(', ')}`);
 console.log('pennies: final avg',runs.map(r=>r.pFA).join(', '),'| Gexp',runs.map(r=>r.gexp).join(', '));
 runs.forEach((r,i)=>{if(Math.abs(r.err.P)>0.6)fail(`run ${i}: pipet % error ${f(r.err.P)}`);if(Math.abs(r.err.B)>0.8)fail(`run ${i}: buret % error ${f(r.err.B)}`);
  if(Math.abs(r.err.G)>2.5)fail(`run ${i}: cylinder % error ${f(r.err.G)}`);if(Math.abs(r.err.K)>10)fail(`run ${i}: beaker % error ${f(r.err.K)}`);
  if(r.sd.P>0.03||r.sd.B>0.06)fail(`run ${i}: pipet/buret std dev too big ${r.sd.P.toFixed(4)} ${r.sd.B.toFixed(4)}`);
  if(!(r.sd.K>Math.max(r.sd.P,r.sd.B)))fail(`run ${i}: beaker was not less precise than the pipet and buret`);
  if(r.gexp<2.110)fail(`run ${i}: Grubbs test kept the copper penny (Gexp ${r.gexp})`);
  if(r.techBad.length)fail(`careful robot ${i} flagged: `+r.techBad.join(' / '))});
 if(new Set(runs.map(r=>r.err.P.toFixed(3))).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 /* 4. sloppy robot */
 await fresh();await statsArm(page);const s=await robot(page,'sloppy');console.log('sloppy: % error G',f(s.err.G),'P',f(s.err.P),'B',f(s.err.B),'K',f(s.err.K),'·',s.techBad.length+' habits flagged: '+s.techBad.join(' / '));
 var statRun=await statsGrab(page);
 if(s.techBad.length<5)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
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
 {const pv=await page.evaluate(()=>{const X=window.Exp1a;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* student-eye fix 2026-12-02 (blockers): on a real-tap 375-px phone, "21.6 °C" and "0.998 g/mL" with their units are stored as numbers
    (no NaN later), and the density Record button sits on the screen next to the wide CRC table */
 {const ctx=await browser.newContext({viewport:{width:375,height:812},hasTouch:true,isMobile:true});const p=await ctx.newPage();p.on('pageerror',e=>errs.push('units page: '+e.message));
  await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.goto(URL);await p.waitForTimeout(100);
  await p.evaluate(()=>{const L=window.Exp1a;['pur','ap','st','rd'].forEach(k=>L.S.pre.ok[k]=true);L.S.station='vol';L.S.vol.phase='temp';L.render()});
  const Ts=await p.evaluate(()=>(Exp1a.S.env.T+Exp1a.S.env.toff).toFixed(1));
  await p.fill('#tRd',Ts+' °C');await p.tap('#tRdB',{timeout:3000});await p.waitForTimeout(80);
  const t=await p.evaluate(()=>Exp1a.S.vol.temp.rec);if(t!==Ts)fail(`units: "${Ts} °C" stored as "${t}"`);
  const bx=await p.evaluate(()=>{const b=document.getElementById('dRhoB');if(!b)return null;const R=b.getBoundingClientRect();return {l:R.left,r:R.right,sw:document.documentElement.scrollWidth}});
  if(!bx||bx.r>375||bx.l<0)fail('phone: density Record button off the screen '+JSON.stringify(bx));
  else{const rho=await p.evaluate(()=>Exp1a.tableRho(+Exp1a.S.vol.temp.rec).toFixed(6));await p.fill('#dRho',rho+' g/mL');await p.tap('#dRhoB',{timeout:3000});await p.waitForTimeout(80);
   const o=await p.evaluate(()=>({rec:Exp1a.S.vol.rho.rec,ok:Exp1a.S.vol.rho.ok,th:Exp1a.thW(),nan:/NaN/.test(document.body.innerText)}));
   if(o.rec!==rho||!o.ok||!isFinite(o.th)||o.nan)fail('units: density "'+rho+' g/mL" → '+JSON.stringify(o));else console.log('student-eye: "°C" and "g/mL" typed with the number are stored as numbers; density Record on screen at 375 px: OK')}
  await ctx.close()}
 await statsCheck(browser,statRun,errs,fail);
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 1a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
