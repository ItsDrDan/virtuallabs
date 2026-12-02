#!/usr/bin/env node
/* Exp 2a check: a robot student taps through the whole copper cycle at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic % recovery band with scatter; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-observations.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','observations','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp2a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0)),S=()=>L.S,careful=mode==='careful';
 const said=[],alts={};let taps=0;const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at reaction '+S().cur+': '+($('obs')||{}).textContent);if(e.disabled)throw new Error('disabled '+id);e.click();taps++;await tick();const o=$('obs'),sc=$('scene');if(o)said.push(o.textContent);if(sc&&S().station==='bench')alts[S().cur]=sc.getAttribute('aria-label')};
 const q=s=>document.querySelector(s);
 const read=()=>$('balRead').textContent.replace(' g','').replace('−','-');
 const type=async(id,t)=>{const e=$('tx_'+id);if(!e)throw new Error('no text box '+id);e.value=t;e.dispatchEvent(new Event('input'));await tick()};
 const pick=async(k,v)=>{await click(q(`[data-sq="${k}"][data-v="${v}"]`));if(!S().q[k].ok)throw new Error('choice '+k+' rejected')};
 /* Batch 5: a hold counts as one tap; the careful robot lets go near the line and finishes with the dropper, the sloppy one does not */
 const holdUntil=async(id,cond,max)=>{if(!$(id))throw new Error('no hold button '+id+' at reaction '+S().cur);L.holdUntil(id,cond,max);taps++;await tick()};
 const fill=async(k,lo,hi,stop)=>{const c=()=>(k==='acid'?S().r1:S().r2).cyl||0;
  if(!careful){await holdUntil(k+'Pour',()=>c()>=stop,10);return}
  await holdUntil(k+'Pour',()=>c()>=stop,10);let n=0;while((c()<lo||c()>hi)&&n++<30)await click(c()>hi?k+'Out':k+'Drop')};
 const waste=async(k,v)=>{await click(q(`[data-waste="${k}"][data-wv="${v}"]`));if(S().waste[k]!==v)throw new Error('waste '+k+' not recorded')};
 const multi=async(k,vs)=>{for(const v of vs)await click(q(`[data-mq="${k}"][data-v="${v}"]`));await click(q(`[data-mc="${k}"]`));if(!S().q[k].ok)throw new Error('multi '+k+' rejected')};
 /* pre-lab */
 for(const k of ['pp0','pp1','pp2'])$(k).value='0';await click(q('[data-pc=pur]'));
 [0,1,0,1,2,0,3,2,0,1,0,2,1].forEach((v,i)=>$('hz'+i).value=String(v));await click(q('[data-pc=haz]'));
 for(const k of ['bump','floc']){q(`input[name=pre_${k}][value="0"]`).checked=true;await click(q(`[data-pc=${k}]`))}
 const P=S().pre.v;$('pre_prc').value=Number(P.fin/P.ini*100).toPrecision(5);await click(q('[data-pc=prc]'));
 if(!['pur','haz','bump','floc','prc'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* Reaction 1 */
 taps=0;if(careful)await click('gog');
 if(careful){await click('w1Rub');await click('w1Rub');await click('w1Rinse');await click('w1Dry')}
 await click('balTare');await click('w1On');$('recWire').value=read();await click('w1Rec');if(!S().recOK.wire)throw new Error('wire not recorded: '+$('obs').textContent);
 await click('w1Hood');
 if(!careful){await holdUntil('acidPour',()=>false,0.6);if(S().r1.cyl)throw new Error('acid poured without goggles');await click('gog')}
 await fill('acid',3.92,4.12,careful?3.75:4.6);await click('w1Acid');await click('w1Curl');
 while(S().r1.dis<1)await click(careful?'w1Swirl':'w1Hard');await click('w1Water');
 await pick('r1c',0);await pick('r1k',4);
 await type('e1','A reddish-brown gas rose from the beaker while the copper wire dissolved in the acid.');
 await type('o1','The shiny copper wire dissolved in 4.0 mL of 16 M nitric acid. A brown gas formed and the solution turned green, then blue when water was added.');
 await click('nextRx');
 /* Reaction 2 */
 /* Batch 7: the NaOH is measured roughly in a clean 50-mL beaker by its marks. The careful robot reads the marks (Exp2a.bkMarks = what
    the marks say), stops near 15 and evens it out with short pours or by pouring a little into the waste; the sloppy one stops at 8.5 */
 {const mk=()=>L.bkMarks(S().r2.cyl||0);await holdUntil('naohPour',()=>mk()>=(careful?13.5:8.5),10);
  if(careful){let n=0;while((mk()<14.2||mk()>15.8)&&n++<30)await click(mk()>15.8?'naohOut':'naohPour')}}
 await click(careful?'n2Slow':'n2Dump');
 await click('n2Settle');
 await pick('r2c',0);await pick('r2k',L.SEL.r2k.want());
 await type('o2','15 mL of 6 M NaOH was added slowly with stirring. A light blue gelatinous precipitate formed and the supernatant was colorless.');
 await click('nextRx');
 /* Reaction 3 */
 /* Batch 5: the hot plate runs on the lab clock; the careful robot holds "stir" the whole time (one hold = one tap), the sloppy one never stirs */
 await click('h3On');await click(q('[data-clk="4"]'));if(careful)taps++;
 for(let i=0;i<16&&S().r3.conv<0.97;i++){L.heatFor(0.5,careful);await tick()}
 await click('h3Off');await click('h3After');await click('f3Set');
 if(careful){await click('f3Wet');await click('f3Vac');await click('f3Slow');await click('f3Rinse');await click('f3VacOff')}else{await click('f3Vac');await click('f3Fast')}
 await click('f3Lift');await waste('filt',careful?'aq':'sol');
 await type('e3','The light blue gelatinous solid turned into a black solid when the mixture was heated.');
 await multi('m3',[4,6,7]);
 await type('o3','The blue mixture was heated until it boiled and the solid turned black. The black solid was filtered and the filtrate was colorless.');
 await click('nextRx');
 /* Reaction 4 */
 await click('a4Acid');
 if(careful)while(S().r4.dis<1)await click('a4Swirl');else await click('a4Swirl');
 await click('a4Lift');await holdUntil('a4Rinse',careful?()=>S().r4.pc/S().r4.pc0<0.05:()=>false,careful?8:0.5);await click('a4Trash');await click('a4Water');
 await pick('r4c',0);await pick('r4k',4);
 await type('o4','15 mL of 6 M sulfuric acid was added and the black solid dissolved, forming a transparent blue solution.');
 await click('nextRx');
 /* Reaction 5 */
 const rd=()=>+read();
 const weighZn=async()=>{await click('z5Weigh');await click('zpOn');if(careful)await click('balTare');await click('zS');await click('zS');
  if(careful){let n=0;while((rd()<0.93||rd()>1.08)&&n++<30)await click(rd()>1.08?'zLess':'zSs')}await click('zpOff')};
 await weighZn();await click('z5Bath');
 if(careful){for(let i=0;i<20&&S().r5.cu2>=0.01;i++){if(L.znLeft()<0.005)await weighZn();await click('z5Add')}for(let i=0;i<12&&S().r5.znM+S().r5.trap>0.0005;i++)await click('z5Wait')}
 else{await click('z5Dump');for(let i=0;i<3;i++)await click('z5Wait')}
 await click('z5Dec');
 await click('balTare');await click('b5On');$('recBk').value=read();await click('b5Rec');if(!S().recOK.bk)throw new Error('beaker not recorded: '+$('obs').textContent);
 await holdUntil('c5Trans',careful?()=>S().r5.transLeft<0.02:()=>false,careful?8:0.6);
 if(careful){for(let i=0;i<3;i++)await click('c5DI');for(let i=0;i<3;i++)await click('c5Ac');for(let i=0;i<5&&!L.dryNow();i++)await click('c5Heat');await click('c5Tilt');await click('c5Wipe');await click('c5Cool')}
 else{await click('c5DI');await click('c5DIf');await click('c5Acf');await click('c5Heat')}
 await click('c5Weigh');await click('balTare');await click('f5On');$('recFin').value=read();await click('f5Rec');
 if(!S().recOK.fin)throw new Error('final mass not recorded: '+$('obs').textContent);
 if(careful){await waste('aq','aq');await waste('ac','org');await waste('cu','sol')}else{await waste('aq','sol');await waste('ac','aq');await waste('cu','aq')}
 const benchTaps=taps;
 await multi('m5',[1,5,6]);
 await type('o5','Gray zinc was added slowly while stirring. Bubbles formed and a reddish-brown solid formed as the blue color faded.');
 /* the lab is about observing: the status line must not do the observing (Batch 1); the picture's accessible name still describes it */
 const give=said.filter(t=>/\b(blue|green|colorless|gelatinous|opaque|transparent|fizz|gas rose|dry sand|feels? warm|got warm)\b/i.test(t)&&!/^💡/.test(t));
 if(give.length)throw new Error('status line gives the observation away: '+give[0]);
 if(!/transparent blue/i.test(alts[4]||''))throw new Error('Reaction 4 picture has no accessible description: '+alts[4]);
 if(!S().q||![1,2,3,4,5].every(n=>document.querySelector('[data-rx="'+n+'"]').classList.contains('done')))throw new Error('reactions not all done');
 /* Results */
 L.S.station='calc';L.render();await tick();
 for(const k of ['mr','pr']){$('c_'+k).value=L.CALC[k].answer();await click(q(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+$('c_'+k).value+' '+$('f_'+k).textContent)}
 /* Error analysis */
 L.S.station='disc';L.render();await tick();
 for(let i=0;i<7;i++){await click(q(`[data-ea="${i}"][data-v="${L.EA[i].want}"]`));await type('a'+i,L.EA[i].sample)}   /* 2026-12-02 accept rule: each answer covers at least half its key ideas */
 await type('cm',`My percent recovery was ${S().calc.v.pr} %, which is below 100 % because a little copper was lost when decanting.`);
 L.S.station='report';L.render();await tick();
 const tech=L.techniqueList();
 return {benchTaps,pr:+S().calc.v.pr,wire:+S().rec.wire,techBad:tech.filter(t=>!t[0]).map(t=>t[1]),stations:document.querySelectorAll('.mode:not(:disabled)').length};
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
const STAT_LAB='observations',STAT_CODE='Exp 2a',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  seen[s]=1;window.__b6(s,JSON.stringify(X.S))}).observe(st,{childList:true,subtree:true})}),{N:'Exp2a',G:'.benchgrid'});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');

 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srAfter=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));
  /* how many times #sr gets new words after one click (must be exactly once: what you did + the picture) */
  const srWrites=sel=>js(sel=>new Promise(res=>{const sr=document.getElementById('sr');if(!sr)return res(-2);let n=0;const m=new MutationObserver(()=>{if(sr.textContent)n++});m.observe(sr,{childList:true,characterData:true,subtree:true});
   const e=document.querySelector(sel);if(!e){m.disconnect();return res(-1)}e.click();setTimeout(()=>{m.disconnect();res(n)},400)}),sel);
  await js(()=>{Exp2a.S.tours={prelab:1,bench:1,calc:1,disc:1,report:1};Exp2a.render()});
  await A.keyFocus('[data-pc="pur"]',{same:true});            /* Check with nothing chosen: stays on that Check */
  const bad=await js(()=>document.getElementById('pp0').getAttribute('aria-invalid')+'|'+document.getElementById('pp0').getAttribute('aria-describedby')+'|'+document.querySelector('[data-pc="pur"]').getAttribute('aria-label'));
  if(bad!=='true|pfb_pur|Check: Purpose')fail('pre-lab: unanswered Purpose should be aria-invalid, described by pfb_pur, and the button named "Check: Purpose" ('+bad+')');
  await A.keyFocus('[data-m="bench"]',{same:true});           /* station nav */
  await A.reflow('pre-lab');
  await js(()=>{const S=Exp2a.S;['pur','haz','bump','floc','prc'].forEach(k=>S.pre.ok[k]=true);Exp2a.render()});
  await A.keyFocus('#w1Rub',{same:true});
  const sr1=await srAfter();if(!/steel wool.*Picture: .*copper wire/i.test(sr1))fail('a bench tap must be heard with the picture description: "'+sr1+'"');
  const n1=await srWrites('#w1Rub');if(n1!==1)fail('one tap should write the live region once, wrote '+n1+' times');
  await A.keyFocus('#w1On');                                  /* replaced by "Take the wire off": focus goes to the status line */
  await A.keyFocus('#balTare',{same:true});
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  await A.reflow('balance bench');await A.sceneAfterTap('#w1Rub');await A.quiet();
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* to the reaction beaker */
  await js(()=>{const $=id=>document.getElementById(id);['w1Rub','w1Rinse','w1Dry'].forEach(id=>$(id).click());if($('w1Off'))$('w1Off').click();$('balTare').click();$('w1On').click();
   $('recWire').value=$('balRead').textContent.replace(' g','');$('w1Rec').click();$('gog').click();$('w1Hood').click();Exp2a.holdUntil('acidPour',()=>Exp2a.S.r1.cyl>=4,8);$('w1Acid').click();$('w1Curl').click()});
  await A.keyFocus('#w1Swirl',{same:true});
  const sr2=await srAfter();if(!/swirled.*Picture: Beaker in the fume hood/i.test(sr2))fail('swirl must be heard with the beaker description: "'+sr2+'"');
  await A.sceneAfterTap('#w1Swirl');await A.reflow('beaker bench');
  /* 🗣 Describe it in words: on screen under the picture, same words as the accessible name, logged in the report */
  const dw0=await js(()=>Exp2a.dataRecordHTML());if(/described in words/.test(dw0))fail('report says 🗣 was used before it was');
  await A.keyFocus('#tDesc',{same:true});
  const dw=await js(()=>{const w=document.getElementById('sceneWords'),sc=document.getElementById('scene');return {w:w?w.textContent:'',lab:sc.getAttribute('aria-label'),p:document.getElementById('tDesc').getAttribute('aria-pressed'),log:Exp2a.S.dwRx[1],rep:Exp2a.dataRecordHTML()}});
  if(!dw.w||dw.w.replace(/^🗣\s*/,'')!==dw.lab)fail('🗣 words do not match the picture: "'+dw.w+'" vs "'+dw.lab+'"');
  if(dw.p!=='true'||dw.log!==1)fail('🗣 toggle not pressed / not logged ('+dw.p+', '+dw.log+')');
  if(!/Reaction #1 <i>\(🗣 picture described in words\)/.test(dw.rep)||!/Describe it in words was on for Reaction 1/.test(dw.rep))fail('report does not note 🗣 for Reaction 1');
  await js(()=>document.getElementById('w1Swirl').click());
  const dw2=await js(()=>(document.getElementById('sceneWords')||{}).textContent===('🗣 '+document.getElementById('scene').getAttribute('aria-label')));if(!dw2)fail('🗣 words did not follow the picture after a tap');
  await A.sceneAfterTap('#w1Swirl');await A.reflow('beaker bench with words');
  await js(()=>document.getElementById('tDesc').click());
  const off=await js(()=>!document.getElementById('sceneWords')&&Exp2a.S.dwRx[1]===1);if(!off)fail('🗣 off should hide the words but keep the report note');
  /* data record chips: a wrong pick keeps focus on that chip, is announced, and the Hint is named */
  await js(()=>{const $=id=>document.getElementById(id);let n=0;while(Exp2a.S.r1.dis<1&&++n<60)$('w1Swirl').click();$('w1Water').click()});
  await A.keyFocus('#sq_r1c_1',{same:true});
  const sr3=await srAfter();if(!/Not quite/.test(sr3))fail('a wrong Data Record pick was not announced: "'+sr3+'"');
  const hn=await js(()=>(document.querySelector('[data-sh="r1c"]')||{getAttribute:()=>''}).getAttribute('aria-label'));if(!/^Hint: Clarity/.test(hn))fail('Data Record Hint is not named: '+hn);
  await A.reflow('data record');
  console.log(`a11y: keyboard focus, live region, picture heard once per tap, 🗣 words + report note, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 /* 1c. Batch 5 gestures: goggles block, hold to pour into a cylinder (keyboard hold and the VoiceOver tap), the cylinder close-up words,
    hold to stir on the lab clock (runs, stays quiet, pauses), the wash bottle, the zinc balance, waste choices; axe on each bench */
 {const A=a11yChecks(page,fail),f0=fails,js=(fn,arg)=>page.evaluate(fn,arg);
  const ax=async l=>{const res=await js(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});if(res.length)fail('axe on '+l+': '+res.join('; '))};
  const verdict=/\b(good|enough|right|correct|perfect|too (much|little|high|low)|overshot|well done)\b|✓/i;
  await fresh();
  await js(()=>{const S=Exp2a.S;S.tours={prelab:1,bench:1,calc:1,disc:1,report:1};S.pre=null;Exp2a.render();['pur','haz','bump','floc','prc'].forEach(k=>Exp2a.S.pre.ok[k]=true);
   const $=id=>document.getElementById(id);Exp2a.render();['w1Rub','w1Rub','w1Rinse','w1Dry'].forEach(id=>$(id).click());$('balTare').click();$('w1On').click();$('recWire').value=$('balRead').textContent.replace(' g','');$('w1Rec').click();$('w1Hood').click()});
  await A.keyFocus('#acidPour',{same:true});                  /* no goggles: the one instant safety warning, nothing poured */
  const g0=await js(()=>({cyl:Exp2a.S.r1.cyl,obs:document.getElementById('obs').textContent,f:Exp2a.S.flags.noGog}));
  if(g0.cyl||!/^⚠️ Stop! Put on your goggles/.test(g0.obs)||!g0.f)fail('pouring 16 M HNO₃ without goggles should warn and pour nothing '+JSON.stringify(g0));
  await js(()=>document.getElementById('gog').click());
  await js(()=>document.getElementById('acidPour').focus());await page.keyboard.down('Space');await page.waitForTimeout(900);
  const m1=await js(()=>({p:document.getElementById('acidPour').getAttribute('aria-pressed'),lab:document.getElementById('scene').getAttribute('aria-label')}));
  await page.keyboard.up('Space');await page.waitForTimeout(150);
  const c1=await js(()=>({cyl:Exp2a.S.r1.cyl,p:document.getElementById('acidPour').getAttribute('aria-pressed'),body:document.activeElement===document.body,sr:document.getElementById('sr').textContent,lab:document.getElementById('scene').getAttribute('aria-label')}));
  if(m1.p!=='true'||c1.p!=='false')fail('Space held should press the pour button and letting go should release it ('+m1.p+' / '+c1.p+')');
  if(!(c1.cyl>0.3&&c1.cyl<3))fail('holding Space for 0.9 s should pour some acid into the cylinder ('+c1.cyl+' mL)');if(c1.body)fail('focus fell to <body> after the keyboard hold');
  if(!/10-mL graduated cylinder of 16 M HNO₃\. Close-up of the scale: The bottom of the meniscus is (between|on)/.test(c1.lab)||verdict.test(c1.lab))fail('cylinder words missing or judging: "'+c1.lab+'"');
  if(!/meniscus/.test(c1.sr))fail('letting go of the pour was not announced with the cylinder words: "'+c1.sr+'"');
  await page.waitForTimeout(1600);const t0=await js(()=>Exp2a.S.r1.cyl);await js(()=>document.getElementById('acidPour').click());const t1=await js(()=>Exp2a.S.r1.cyl);   /* VoiceOver double-tap */
  if(!(t1-t0>=0.19&&t1-t0<=0.41))fail('a tap on "Hold to pour" should pour a short splash of 0.2–0.4 mL ('+(t1-t0).toFixed(3)+')');
  await ax('acid cylinder bench');await A.reflow('acid cylinder bench');await A.sceneAfterTap('#acidDrop');await A.keyFocus('#acidDrop',{same:true});
  /* Reaction 3 on the clock: hold to stir, 4× runs, quiet, ⏸ stops */
  const itemsDone=n=>js(n=>{const S=Exp2a.S,K={1:['r1c','r1k','e1','o1'],2:['r2c','r2k','o2'],3:['e3','m3','o3'],4:['r4c','r4k','o4']}[n];
   K.forEach(k=>{if(Exp2a.TX[k])S.tx[k]=Exp2a.TX[k].sample();   /* 2026-12-02 accept rule: the answer must cover half its key ideas, so use the lab's own sample */
    else S.q[k]={ok:true,v:0,pick:[],tries:0,as:false,fb:''}});Exp2a.save()},n);
  await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);let n=0;while(S.r1.cyl<3.9&&++n<40)$('acidDrop').click();$('w1Acid').click();$('w1Curl').click();n=0;while(S.r1.dis<1&&++n<40)$('w1Swirl').click();$('w1Water').click()});
  await itemsDone(1);
  await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);S.cur=2;Exp2a.render();Exp2a.holdUntil('naohPour',()=>Exp2a.bkMarks(S.r2.cyl)>=15,10);$('n2Slow').click();$('n2Settle').click()});
  await itemsDone(2);await js(()=>{const S=Exp2a.S;S.cur=3;S.clk=1;Exp2a.render();document.getElementById('h3On').click()});
  await ax('hot plate and clock (Reaction 3)');
  await js(()=>document.getElementById('h3Stir').focus());await page.keyboard.down('Space');await page.waitForTimeout(500);
  const st=await js(()=>document.getElementById('scene').getAttribute('aria-label'));await page.keyboard.up('Space');await page.waitForTimeout(120);
  if(!/stir rod moving/.test(st))fail('holding "stir" should show the rod moving: "'+st+'"');
  await js(()=>document.querySelector('[data-clk="4"]').click());const h0=await js(()=>Exp2a.S.r3.t);await page.waitForTimeout(1500);const h1=await js(()=>Exp2a.S.r3.t);
  if(!(h1-h0>0.9&&h1-h0<2.2))fail(`clock at 4× ran ${(h1-h0).toFixed(2)} lab min in 1.5 s`);
  const ck=await js(()=>{const c=document.querySelector('#station .clock');return c?c.textContent+'|'+(c.closest('[aria-live]')?'live':''):'none'});if(!/^⏱ \d+ min/.test(ck)||/live/.test(ck))fail('clock text missing or inside a live region: '+ck);
  await js(()=>document.querySelector('[data-clk="0"]').click());await A.quiet(1500);const h2=await js(()=>Exp2a.S.r3.t);await page.waitForTimeout(700);if(await js(()=>Exp2a.S.r3.t)!==h2)fail('⏸ did not stop the clock');
  await A.reflow('hot plate bench');await A.sceneAfterTap('[data-clk="1"]');await js(()=>document.querySelector('[data-clk="0"]').click());
  /* filtrate waste: a wrong pick is recorded quietly and judged only in the technique summary */
  await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);Exp2a.heatFor(4,true);$('h3Off').click();$('h3After').click();['f3Set','f3Wet','f3Vac','f3Slow','f3Rinse','f3VacOff','f3Lift'].forEach(id=>$(id).click())});
  await ax('filtrate waste choice');
  const wc=await js(()=>[...document.querySelectorAll('[data-waste="filt"]')].map(b=>b.textContent).join('|'));if(wc!=='Aqueous waste|Non-halogenated organic waste|Halogenated waste|Solid waste')fail('filtrate waste choices: '+wc);
  await js(()=>document.querySelector('[data-waste="filt"][data-wv="hal"]').click());
  const wf=await js(()=>({w:Exp2a.S.waste.filt,o:document.getElementById('obs').textContent,t:Exp2a.techniqueList().filter(x=>!x[0]).map(x=>x[1]).join(' / ')}));
  if(wf.w!=='hal'||/^(✅|⚠️)/.test(wf.o)||!/The filtrate went in the halogenated waste \(it belongs in the aqueous waste\)/.test(wf.t))fail('waste pick not recorded quietly / judged later '+JSON.stringify(wf));
  /* the wash bottle over the filter paper: a keyboard hold rinses copper back into the beaker */
  await itemsDone(3);await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);S.cur=4;Exp2a.render();$('a4Acid').click();let n=0;while(S.r4.dis<1&&++n<20)$('a4Swirl').click();$('a4Lift').click()});
  const p0=await js(()=>Exp2a.S.r4.pc);await js(()=>document.getElementById('a4Rinse').focus());await page.keyboard.down('Space');await page.waitForTimeout(800);await page.keyboard.up('Space');await page.waitForTimeout(120);
  const p1=await js(()=>Exp2a.S.r4.pc);if(!(p1<p0*0.7))fail('holding the wash bottle did not rinse the paper ('+p0+' → '+p1+')');
  await ax('wash bottle bench');
  /* the zinc balance: paper, tare, scoops */
  await js(()=>{const $=id=>document.getElementById(id);$('a4Trash').click();$('a4Water').click()});await itemsDone(4);
  await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);S.cur=5;Exp2a.render();$('z5Weigh').click();$('zpOn').click();$('balTare').click();$('zS').click()});
  const zb=await js(()=>({lab:document.getElementById('scene').getAttribute('aria-label'),f:Exp2a.S.flags.znNoTare,t:Exp2a.S.flags.taredLoaded}));
  if(!/weighing paper is on the pan with gray zinc/.test(zb.lab)||zb.f||zb.t)fail('zinc on a tared paper: picture words or flags wrong '+JSON.stringify(zb));
  await ax('zinc balance');await A.reflow('zinc balance');await A.keyFocus('#zSs',{same:true});
  /* Batch 7: NaOH in a clean beaker (Lab Manual), not a cylinder: no dropper, beaker words with no verdict, marks are rough */
  {const f1=fails;await fresh();
   await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);S.tours={prelab:1,bench:1,calc:1,disc:1,report:1};['pur','haz','bump','floc','prc'].forEach(k=>S.pre.ok[k]=true);S.station='bench';Exp2a.render();
    ['w1Rub','w1Rinse','w1Dry'].forEach(id=>$(id).click());$('balTare').click();$('w1On').click();$('recWire').value=$('balRead').textContent.replace(' g','');$('w1Rec').click();$('gog').click();$('w1Hood').click();
    Exp2a.holdUntil('acidPour',()=>S.r1.cyl>=4,8);$('w1Acid').click();$('w1Curl').click();let n=0;while(S.r1.dis<1&&++n<60)$('w1Swirl').click();$('w1Water').click()});
   await itemsDone(1);
   const b7=await js(()=>{const S=Exp2a.S,$=id=>document.getElementById(id);S.cur=2;Exp2a.render();
    const o={step:(document.querySelector('.steps li.now')||{}).textContent||'',grp:$('station').textContent,drop:!!$('naohDrop'),hold:!!$('naohPour')&&$('naohPour').classList.contains('hold'),out:!!$('naohOut')};
    Exp2a.holdUntil('naohPour',()=>Exp2a.bkMarks(S.r2.cyl)>=15,10);o.lab=$('scene').getAttribute('aria-label');o.v=S.r2.cyl;o.mk=Exp2a.bkMarks(S.r2.cyl);o.cal=S.env.bkMk;return o});
   b7.sr=await js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));await ax('NaOH beaker bench');await A.reflow('NaOH beaker bench');await page.waitForTimeout(1600);   /* a click within 1.5 s of page load is ignored as a hold's echo (VoiceOver tap after that) */
   Object.assign(b7,await js(o=>{const S=Exp2a.S,$=id=>document.getElementById(id);
    $('naohPour').click();o.tap=S.r2.cyl-o.v;$('n2Slow').click();o.added=S.r2.added;o.rmk=S.r2.mk;
    o.words=[3,10,15,15.2,22,49.5,60].map(v=>Exp2a.bkWords(v*S.env.bkMk));
    o.tech=Exp2a.techniqueList().filter(t=>/NaOH by the beaker/.test(t[1]));o.html=document.documentElement.innerHTML;return o},b7));
   if(!/clean beaker/.test(b7.step)||/cylinder/i.test(b7.step))fail('Reaction 2 step should say a clean beaker, not a cylinder: "'+b7.step+'"');
   if(!/6 M NaOH: a clean 50-mL beaker/.test(b7.grp)||/6 M NaOH: a 25-mL graduated cylinder/.test(b7.grp))fail('NaOH controls are not labeled as a clean 50-mL beaker');
   if(b7.drop)fail('the rough beaker measure still has a dropper button');if(!b7.hold||!b7.out)fail('NaOH beaker needs the hold-to-pour and pour-out controls');
   if(!/Clean 50-mL beaker of 6 M NaOH, marked every 10 mL\. The liquid is (between the 10 and 20 mL marks|at the 20 mL mark)/.test(b7.lab)||verdict.test(b7.lab))fail('beaker words missing or judging: "'+b7.lab+'"');
   if(/meniscus|close-up/i.test(b7.lab.split('Clean 50-mL beaker')[1]||''))fail('beaker words talk about a meniscus close-up: '+b7.lab);
   if(!/between the 10 and 20 mL marks|at the 20 mL mark/.test(b7.sr))fail('letting go of the NaOH pour was not announced with the beaker words: "'+b7.sr+'"');
   if(!(b7.tap>0.4&&b7.tap<1.1))fail('a short pour should add about 0.5–1 mL ('+b7.tap+')');
   if(!(b7.cal>=0.95&&b7.cal<=1.05))fail('beaker mark error outside ±5 %: '+b7.cal);
   if(Math.abs(b7.rmk-b7.added/b7.cal)>0.02)fail('the report volume should be what the marks said ('+b7.rmk+' vs '+b7.added/b7.cal+')');
   const W=b7.words;if(!/below the 10 mL mark/.test(W[0])||!/at the 10 mL mark/.test(W[1])||!/between the 10 and 20 mL marks, about halfway/.test(W[2])||!/between the 10 and 20 mL marks/.test(W[3])||!/between the 20 and 30/.test(W[4])||!/at the 50 mL mark/.test(W[5])||!/above the 50 mL mark/.test(W[6]))fail('beaker words wrong: '+W.join(' | '));
   W.forEach(w=>{if(verdict.test(w)||/\d+\.\d/.test(w))fail('beaker words give a verdict or a decimal: '+w)});
   if(!b7.tech.length||!b7.tech[0][0])fail('a 15 mL beaker measure should pass the technique line: '+JSON.stringify(b7.tech));
   if(/25-mL graduated cylinder|6 M NaOH in a clean graduated cylinder/.test(b7.html))fail('the page still mentions the NaOH cylinder');
   /* the marks are rough: 13 and 17 mL by the marks pass, 12 and 18 do not */
   const edge=await js(()=>[13,17,12,18].map(m=>{const S=Exp2a.S;S.r2.added=m*S.env.bkMk;S.r2.mk=m;return Exp2a.techniqueList().find(t=>/NaOH by the beaker/.test(t[1]))[0]}));
   if(edge.join()!=='true,true,false,false')fail('NaOH technique tolerance by the marks should be ±2.5 mL: '+edge.join());
   console.log(`Batch 7 NaOH in a clean 50-mL beaker by its marks (mark error ${b7.cal}, stopped at ${b7.mk.toFixed(1)} mL by the marks = ${b7.v.toFixed(1)} mL)${fails===f1?' OK':': see FAIL lines'}`)}
  console.log(`Batch 5 gestures (goggles, keyboard hold + tap pour, cylinder words, stir on the clock, quiet clock, ⏸, wash bottle, zinc balance, waste choice)${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* axe on the pre-lab and on each reaction mid-way is covered by the finished-lab pass below */
 const pre=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
 if(pre.length)fail('axe on pre-lab: '+pre.join('; '));
 const r0=await robot(page,'careful');
 const views=[['bench',1],['bench',2],['bench',3],['bench',4],['bench',5],['calc'],['disc'],['report']];
 for(const [s,n] of views){
  await page.evaluate(([s,n])=>{Exp2a.S.station=s;if(n)Exp2a.S.cur=n;Exp2a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},[s,n]);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}${n||''}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s}${n||''} scrolls sideways at 375 px (${wide} px)`)}
 console.log('axe + 375 px: checked pre-lab + '+views.length+' views');
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'observations',url:URL,fail});
 console.log('bench taps, careful runs:',runs.map(r=>r.benchTaps).join(', '));const pr=runs.map(r=>r.pr).sort((a,b)=>a-b);console.log('careful % recovery:',pr.join(', '));
 if(runs.some(r=>r.pr<85||r.pr>100))fail('a careful robot landed outside 85–100 %');
 if(new Set(runs.map(r=>r.pr)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 await fresh();await statsArm(page);const s=await robot(page,'sloppy');console.log('sloppy:',s.pr+' % recovery,',s.benchTaps+' bench taps,',s.techBad.length+' habits flagged');
 var statRun=await statsGrab(page);
 if(s.techBad.length<8)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(Math.abs(s.pr-92)<4)fail('sloppy robot landed in the careful band');
 /* Batch 4: the 📜 Credits & license card sits in the sources panel and links to ../credits.html; both PDFs carry the CC BY 4.0 line */
 {const lc=await page.evaluate(()=>{const X=window.Exp2a,$=id=>document.getElementById(id),c=$('licCard');
  const out={card:!!c&&!!c.closest('#srcPanel')&&/📜 Credits & license/.test(c.textContent),link:!!c&&[...c.querySelectorAll('a')].some(a=>a.getAttribute('href')==='../credits.html'),cc:!!c&&/CC BY 4\.0/.test(c.textContent),meta:!!document.querySelector('meta[name=author]')&&!!document.querySelector('meta[name=description]')&&!!document.querySelector('link[rel=license]'),pdf:{}};
  X.S.station='report';X.render();const op=window.print;window.print=()=>{};
  for(const b of ['pData','pCalc']){$(b).click();const h=$('report').innerHTML;out.pdf[b]=/CC BY 4\.0/.test(h)&&/virtuallabs\/credits\.html/.test(h);$('report').innerHTML=''}
  window.print=op;return out});
  if(!lc.card||!lc.link||!lc.cc)fail('📜 Credits & license card missing, outside the sources panel, or without CC BY 4.0 / ../credits.html '+JSON.stringify(lc));
  if(!lc.meta)fail('author / description / license metadata missing in <head>');
  if(!lc.pdf.pData||!lc.pdf.pCalc)fail('a PDF is missing the CC BY 4.0 license line '+JSON.stringify(lc.pdf));
  console.log('Batch 4 credits card, metadata and PDF license line'+(lc.card&&lc.link&&lc.cc&&lc.meta&&lc.pdf.pData&&lc.pdf.pCalc?' OK':': see FAIL lines'))}
 /* Batch 6 (2026-11-30): the privacy line sits right by 📨 Send a copy to Dr. Dan, in the lab's muted .tip style */
 {const pv=await page.evaluate(()=>{const X=window.Exp2a;X.S.station='report';X.render();const n=document.getElementById('sendNote'),b=document.getElementById('send');
   return {txt:n?n.textContent.trim():'',near:!!(n&&b&&n.closest('#sendBox')&&n.previousElementSibling&&n.previousElementSibling.contains(b)),tip:!!n&&n.classList.contains('tip')}});
  if(pv.txt!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line by Send a copy missing or changed: "'+pv.txt+'"');
  if(!pv.near||!pv.tip)fail('privacy line must be a .tip right after the Send a copy button '+JSON.stringify(pv));
  console.log('Batch 6 privacy line by Send a copy'+(pv.txt&&pv.near&&pv.tip?' OK':': see FAIL lines'))}
 /* Batch 6: phone 375 × 667. Re-open each bench station from its station button, starting at the top of the page, with the
    state it had when the bench first appeared: the first bench button must not be under the sticky picture (.scenecol).
    The same benches with clearSticky() turned off are counted too, to show the test is not vacuous. */
 {const KEY='observationsLab.v1',G='.benchgrid',ids=Object.keys(B6),bad=[],seen=[];let wo=0;if(!ids.length)fail('phone sticky check: no bench was captured in the robot runs');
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
 console.log(fails?`${fails} problem(s)`:'Exp 2a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
