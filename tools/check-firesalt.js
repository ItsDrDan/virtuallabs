#!/usr/bin/env node
/* Fire Salt check: a robot student taps through the whole Fire Salt flame-test lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways (the volumetric fill with its zoom and a live flame test too),
   - the bench must not make the call for the student: no green "go" button, no mL readout or "on the line" verdict while filling,
     the safety box is there, the How-to box states the 3-tries rule, the discussion hint names no ion, "Plot it for me" waits for 3 misses,
   - careful robots fill the flask to the mark and finish every station; a sloppy robot who overfills must lose the solution and start over,
     one who stoppers below the mark gets it noted in the report, and one who skips cleaning the loop gets a two-color flame that is not recorded.
   - Batch 5 (B6): the loop is cleaned by press-and-hold. Careful robots hold until the picture's name says the flame around the loop is
     plain (as a blind student would hear it), a sloppy one lets go at "a faint tint" and the trace shows up in the report's technique
     notes. The status line never says clean/dirty or a color. The wash bottle is press-and-hold too and can overshoot. Retests vary
     (brightness, sodium flashes that can swamp potassium).
   - Batch 6: a wrong flame color gets a reason that names no expected color (👀 Show answer, with the expected colors, opens after 3 misses
     and is marked "(shown)" in the report); the wavelength scale marks no window and is the same for every color; wrong λ reasons give no
     band numbers; the privacy line sits by "Send a copy to Dr. Dan"; at 375 × 667 the sticky picture does not cover the first bench
     buttons after a station opens.
   - Batch 7: adding salt before Tare is allowed (not blocked). The balance first reads the weigh boat; an untared or late-tared weighing
     puts a different amount of salt in the flask than the recorded mass, and the flask screen, Data Record and technique notes say so.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-firesalt.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','firesalt','index.html');
const RUNS=+(process.argv[2]||3);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};
/* meniscus words must give the position only: no digits, no verdict (a11y kit v1) */
const neutral=(lab,where)=>{const m=String(lab||'').split(/meniscus/)[1];if(m==null)fail(where+': no meniscus words in "'+lab+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+lab+'"')};

/* shared robot helpers, injected into the page */
const HELPERS=()=>{
 const $=id=>document.getElementById(id),tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));
 const F=window.FireSalt;
 const click=async (el)=>{const e=typeof el==='string'?($(el)||document.querySelector(el)):el;if(!e)throw new Error('no button '+el+' at '+F.S.station+': '+$('station').textContent.slice(0,200));if(e.disabled)throw new Error('button disabled: '+el);window.__taps=(window.__taps||0)+1;e.click();await tick()};
 /* press and hold a .hold button (pointer events, as a finger would) until done() is true or max ms pass; then hold extra ms and let go */
 const hold=async(id,done,max=10000,extra=0)=>{const b=$(id);if(!b)throw new Error('no hold button '+id);window.__taps=(window.__taps||0)+1;
  b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,button:0}));const t=Date.now();while(!done()&&Date.now()-t<max)await tick(25);
  if(extra)await tick(extra);(($(id))||b).dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,button:0}));await tick(30);return (Date.now()-t)/1000};
 const sceneName=()=>(document.querySelector('#scene svg')||{getAttribute:()=>''}).getAttribute('aria-label')||'';
 const until=async(fn,ms=8000,what='')=>{const t=Date.now();while(!fn()){if(Date.now()-t>ms)throw new Error('timed out: '+what);await tick(30)}};
 const idle=()=>until(()=>{const b=$('bClean');return b&&!b.disabled&&!F.BUSY&&b.getAttribute('aria-disabled')!=='true'},8000,'flame bench busy');
 const goBtns=()=>[...document.querySelectorAll('#station button.go, #station .btn.go')].map(b=>b.id||b.textContent.trim());
 window.__R={$,tick,click,hold,sceneName,until,idle,goBtns,F};
};

async function prepMath(page){return page.evaluate(async()=>{const {$,click,F}=window.__R;
 for(const s of SALTS){$('mm_'+s.id).value=s.mm.toFixed(2);$('g_'+s.id).value=s.grams.toFixed(2);await click(document.querySelector(`[data-chk="${s.id}"]`));
  if(!(F.S.sol[s.id].mmOK&&F.S.sol[s.id].gOK))throw new Error('Step A math refused for '+s.id)}})}

/* weigh the salt carefully, then fill the flask. how = 'careful' | 'over' | 'under'
   tare (Batch 7) = 'first' (tare the empty boat) | 'none' (never tare) | 'late' (one scoop in, then tare): the robot always weighs to the reading */
async function weighFill(page,how,tare='first'){return page.evaluate(async([how,tare])=>{const {$,click,hold,until,goBtns,F}=window.__R;const out={go:[],readout:[]};
 const s=saltBy(F.S.mine),target=s.grams;
 out.go.push(...goBtns());out.read0=F.BAL.reading;out.boat=F.BAL.boat;
 if(tare==='late'){await click(document.querySelector('[data-add="1"]'));out.before=F.BAL.added}
 if(tare!=='none')await click('tare');out.go.push(...goBtns());out.toast=($('toast')||{}).textContent||'';
 for(let k=0;k<200;k++){const a=F.BAL.reading;if(a>target+0.05)await click(document.querySelector('[data-add="-0.2"]'));else if(a<target-1.3)await click(document.querySelector('[data-add="1"]'));
  else if(a<target-0.15)await click(document.querySelector('[data-add="0.1"]'));else if(a<target-0.04)await click(document.querySelector('[data-add="0.01"]'));else break}
 if(Math.abs(F.BAL.reading-target)>0.05)throw new Error('could not weigh to within 0.05 g: '+F.BAL.reading);out.salt=F.BAL.added;
 await click('transfer');window.__taps=0;
 const look=()=>{const t=$('weighArea').textContent.replace(/100(\.00)? mL/g,'');const m=t.match(/.{0,30}(≈|\d+(\.\d+)?\s*mL|On the line).{0,20}/);if(m)out.readout.push(m[0]);out.go.push(...goBtns())};
 look();
 const W=()=>F.BAL.water;
 if(how==='over'){for(let k=0;k<20&&W()<85;k++)await click('pour');out.held=await hold('squeeze',()=>W()>100.2,15000);look()}   /* squeezes too long: the stream runs past the mark */
 else{
  for(let k=0;k<20&&W()+20<91;k++)await click('pour');
  const stop=how==='careful'?99.2:97.2;for(let k=0;k<6&&W()<stop;k++)await hold('squeeze',()=>W()>=stop,8000);look();
  if(how==='careful'){for(let k=0;k<200&&W()<99.95&&W()+0.07<=100+F.FILL_TOL;k++)await click('drop');look()}
 }
 out.fillTaps=window.__taps+1;   /* + the stopper */
 out.levelSay=($('sr')||{}).textContent||'';out.svgLabel=(document.querySelector('#weighArea .scene svg')||{}).getAttribute?.('aria-label')||'';
 out.water=W();out.hasZoom=/Zoom on the mark/.test($('weighArea').innerHTML);
 await click('stopper');
 const o=F.S.sol[F.S.mine];out.M=o.M||null;out.vol=o.vol??null;out.mass=o.mass||null;out.ruined=F.S.ruined||0;out.step=F.BAL.step;out.target=target;
 out.msg=$('weighArea').textContent.slice(0,600);out.o=JSON.parse(JSON.stringify(o));
 return out},[how,tare])}

async function flameTest(page,id,clean=true){return page.evaluate(async([id,clean])=>{const {$,click,hold,sceneName,idle,F}=window.__R;
 await idle();if(clean==='early'){await hold('bClean',()=>/faint tint/.test(sceneName()),12000);await idle()}
 else if(clean){const s=await hold('bClean',()=>/plain blue/.test(sceneName()),12000,300);if(!/plain blue/.test(sceneName())&&F.resOf()>=F.RES_SEEN)throw new Error('loop never burned plain ('+s+' s)');await idle()}
 await click('bCool');await idle();
 await click(document.querySelector(`[data-sel="${id}"]`));await click('bDip');await idle();
 await click('bFlame');await idle();
 return {now:F.S.flameNow,fb:$('flameFb').textContent,rec:!!document.querySelector('#recArea [data-col]')}},[id,clean])}

async function recordAll(page){return page.evaluate(async()=>{const {$,click,F}=window.__R;
 const s=saltBy(F.S.flameNow);const c=colorInfo(s.expect[0]);
 await click(document.querySelector(`#recArea [data-col="${c[0]}"]`));
 $('lamIn').value=String(Math.round((c[1]+c[2])/2));await click('recBtn');
 if(!(F.S.obs[s.id]&&F.S.obs[s.id].matched))throw new Error('observation not recorded for '+s.id+': '+$('flameFb').textContent.slice(0,200))})}

async function careful(page,first){
 const r={};
 await page.evaluate(HELPERS);
 /* station 1 */
 await page.evaluate(()=>window.__R.click(document.querySelector('[data-mine="'+SALTS[Math.floor(Math.random()*SALTS.length)].id+'"]')));
 await prepMath(page);
 if(first){r.axePrep=await axeHere(page,'prep (balance)')}
 r.fill=await weighFill(page,'careful');
 if(first){r.axeDone=await axeHere(page,'prep (flask done)')}
 /* station 2 */
 await page.evaluate(()=>window.__R.F.go('flame'));
 for(const s of await page.evaluate(()=>SALTS.map(s=>s.id))){
  const f=await flameTest(page,s);if(!f.rec)throw new Error('no record box after the flame for '+s+': '+f.fb);
  if(first&&!r.axeFlame){r.axeFlame=await axeHere(page,'flame (live test, record box open)')}
  await recordAll(page)}
 const u=await page.evaluate(()=>window.__R.F.S.unknown.id);
 await flameTest(page,'UNK');
 await page.evaluate(async u=>{const {$,click,F}=window.__R;await click(document.querySelector(`#recArea [data-col="${colorInfo(saltBy(u).expect[0])[0]}"]`));
  await click(document.querySelector(`[data-guess="${u}"]`));if(F.S.unknown.guess!==u)throw new Error('unknown not identified')},u);
 /* station 3 */
 await page.evaluate(async()=>{const {$,click,F}=window.__R;F.go('calc');
  for(const s of SALTS){const w=F.want(s.id);$('nu_'+s.id).value=F.eform(w.nu,4);$('J_'+s.id).value=F.eform(w.J,4);$('E_'+s.id).value=w.E.toFixed(1);
   await click(document.querySelector(`[data-crow="${s.id}"]`));const c=F.S.calc[s.id];if(!(c.ok.nu&&c.ok.J&&c.ok.E))throw new Error('calc row refused '+s.id+': '+$('cfb_'+s.id).textContent)}});
 /* station 4 */
 r.graph=await page.evaluate(async first=>{const {$,click,tick,F}=window.__R;F.go('graph');const out={};
  const tap=async(ux,uy)=>{const svg=$('graph'),m=svg.getScreenCTM();svg.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:m.a*ux+m.c*uy+m.e,clientY:m.b*ux+m.d*uy+m.f}));await tick()};
  if(first){out.showEarly=!!$('gShow');for(let k=0;k<3;k++)await tap(G.x0+4,G.y0+4);out.showAfter3=!!$('gShow')}
  for(const s of SALTS){await click(document.querySelector(`[data-ps="${s.id}"]`));const w=F.want(s.id);await tap(gx(w.lam),gy(w.E));if(!F.S.plot[s.id]?.ok)throw new Error('point not accepted '+s.id+': '+$('gfb').textContent)}
  await click(document.querySelector('[data-qh="1"]'));out.hint1=$('qfb1').textContent;
  out.pasteNote=/pasting is off/i.test($('station').textContent);
  const txt=['The flame heat excites an electron from the ground state to an excited state, and when it falls back it releases a photon; each ion has its own energy levels so its own color.',
   /* 2026-12-02 accept rule (half the key ideas): name the robot's own highest- and lowest-energy ions */
   (()=>{const nm={NaCl:'sodium',KCl:'potassium',LiCl:'lithium',CaCl2:'calcium',SrCl2:'strontium',CuCl2:'copper',BaCl2:'barium'},x=extremes();
    return `The ${nm[x.hi]} ion had the shortest wavelength and the highest energy, and the ${nm[x.lo]} ion had the longest wavelength and the lowest, because E = hc/λ makes energy inversely related to wavelength.`})(),
   'The chloride was in every solution, so the metal cation causes the color; I would test sodium nitrate next to sodium chloride.',null,
   'Leftover metal on the loop would contaminate the next test, and a limitation is that sodium can mask other colors in a mixture.',
   'The purpose was to identify metal ions with a flame test, and I saw red, violet, orange and green flames with energies between 170 and 300 kJ/mol.'];
  for(const i of [0,1,2,4,5]){const t=$('ans'+i);t.value=txt[i];t.dispatchEvent(new Event('input'))}
  $('dq4').value=EOf(F.S.dq4.lam).toFixed(1);await click('dq4c');if(!F.S.dq4.ok)throw new Error('discussion #4 refused');
  return out},first);
 if(first){r.axeGraph=await axeHere(page,'graph & discussion')}
 r.done=await page.evaluate(()=>{const F=window.__R.F;F.go('report');return {report:document.getElementById('preview').textContent,stations:STATIONS.slice(0,4).map(m=>!!m.done())}});
 return r}

let page;
async function axeHere(page,name){
 await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));await page.waitForTimeout(150);
 const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
 if(res.length)fail(`axe on ${name}: ${res.join('; ')}`);
 const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${name} scrolls sideways at 375 px (${wide} px)`);
 return name}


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
const STAT_LAB='firesalt',STAT_CODE='Fire Salt',STAT_NAME='Zed Q. Robotstudent',STAT_EMAIL='zed.robot@example.edu';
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
  if(lab==='firesalt'){const id='LiCl';if(!document.getElementById('mm_'+id)){const m=document.querySelector('[data-mine="NaCl"]');if(m){m.click();await tick()}}if(!document.getElementById('mm_'+id))return {err:'no Table 3 boxes after picking a salt'};for(let i=0;i<3;i++){document.getElementById('mm_'+id).value='1.00';document.getElementById('g_'+id).value='1.00';document.querySelector(`[data-chk="${id}"]`).click();await tick()}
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
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true,reducedMotion:'reduce'});
 page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 /* fresh lab, with the first-time tours marked as seen so they do not cover the bench */
 const fresh=async()=>{await page.goto(URL);await page.evaluate(()=>{localStorage.clear();localStorage.setItem('fireSaltLab.v2',JSON.stringify({tours:{prep0:1,prep:1,flame:1,calc:1,graph:1,report:1}}))});
  await page.goto(URL);await page.addScriptTag({path:axePath})};
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* static rules */
 const pre=await page.evaluate(()=>({howto:document.querySelector('.howto').textContent,safety:(document.querySelector('#station .safety')||{}).textContent||''}));
 if(!/After 3 tries, 👀 Show answer opens/.test(pre.howto))fail('How-to box does not state the 3-tries Show answer rule');
 if(/Show Answer|Plot it for me|E format/.test(pre.howto))fail('How-to box uses an old help label');
 for(const w of [/hair/i,/sleeves/i,/goggles/i,/irritant/i,/aqueous waste/i])if(!w.test(pre.safety))fail('safety box is missing '+w);
 await axeHere(page,'prep (pick a salt)');
 /* 1b. keyboard, screen reader, 320 px, phone picture (a11y kit v1, Batch 2) */
 {const A=a11yChecks(page,fail),f0=fails;await A.live();
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const srText=()=>js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));
  await A.reflow('pick a salt');
  await A.keyFocus('[data-m="prep"]',{same:true});                 /* station nav */
  await A.keyFocus('[data-mine="NaCl"]');                          /* the chips are replaced by the bench: focus must not fall to <body> */
  await page.evaluate(HELPERS);
  await js(()=>{const s=saltBy('KCl');document.getElementById('mm_KCl').value='74.0';document.getElementById('g_KCl').value=s.grams.toFixed(2)});
  await A.keyFocus('[data-chk="KCl"]',{same:true});                /* a wrong molar mass: Check stays, the box is marked invalid */
  const pinv=await js(()=>document.getElementById('mm_KCl').getAttribute('aria-invalid')+'|'+document.getElementById('mm_KCl').getAttribute('aria-describedby'));if(pinv!=='true|fb_KCl')fail('a wrong molar mass does not mark its box invalid: '+pinv);
  await js(()=>{document.getElementById('mm_KCl').value=saltBy('KCl').mm.toFixed(2)});
  await A.keyFocus('[data-chk="KCl"]');                            /* right now: the button goes away, focus stays in the card */
  await js(async()=>{const {$,click}=window.__R;for(const s of SALTS){if(!document.querySelector(`[data-chk="${s.id}"]`))continue;$('mm_'+s.id).value=s.mm.toFixed(2);$('g_'+s.id).value=s.grams.toFixed(2);await click(document.querySelector(`[data-chk="${s.id}"]`))}});
  const nav=await js(()=>[...document.querySelectorAll('#modes [aria-pressed]')].length+'/'+document.querySelectorAll('#modes [aria-current="step"]').length);if(nav!=='0/1')fail('station nav should use aria-current, not aria-pressed ('+nav+')');
  const cur=await js(()=>{const n=document.querySelector('.steps li.now');return n?n.getAttribute('aria-current'):'none'});if(cur!=='step')fail('current step has no aria-current="step"');
  await A.keyFocus('#tare',{same:true});await A.keyFocus('[data-add="1"]',{same:true});
  if(!/balance reads/i.test(await srText()))fail('a scoop was not announced: "'+(await srText())+'"');
  const tareFill=await js(()=>{const r=[...document.querySelectorAll('#weighArea svg rect')].find(x=>x.nextElementSibling&&x.nextElementSibling.textContent==='TARE');return r?r.getAttribute('fill'):''});if(tareFill!=='#3f4f63')fail('TARE key is not the dark #3f4f63: '+tareFill);
  await A.reflow('balance bench');await A.sceneAfterTap('[data-add="0.1"]');
  await js(async()=>{const {click,F}=window.__R;const t=saltBy(F.S.mine).grams;let n=0;
   while(Math.abs(F.BAL.added-t)>0.05&&n++<300){const a=F.BAL.added;await click(document.querySelector(a>t?'[data-add="-0.2"]':a<t-1.3?'[data-add="1"]':a<t-0.15?'[data-add="0.1"]':'[data-add="0.01"]'))}});
  await A.keyFocus('#transfer');                                   /* replaced by the fill buttons */
  await js(async()=>{const {click,F}=window.__R;let n=0;while(F.BAL.water<78&&n++<20)await click('pour');n=0;while(F.BAL.water<96&&n++<80)await click('squeeze')});   /* a plain click on the wash bottle = a small squirt (VoiceOver path) */
  await A.keyFocus('#squeeze',{same:true});                        /* a quick Enter = a small squirt; focus stays on the wash bottle */
  await A.keyFocus('#drop',{same:true});
  const sr2=await srText();if(!/1 drop in/.test(sr2)||!/meniscus/.test(sr2))fail('a drop did not announce the meniscus: "'+sr2+'"');neutral(sr2,'drop announcement');
  neutral(await js(()=>document.querySelector('#weighArea .scene svg').getAttribute('aria-label')),'flask picture');
  for(let i=0;i<3;i++)await A.sceneAfterTap('#drop');
  await A.reflow('flask bench');
  /* tour: Esc gives focus back to the 🧭 Tour button */
  await js(()=>document.querySelector('.tourbtn').focus());await page.keyboard.press('Enter');await page.waitForTimeout(80);
  const inTour=await js(()=>!!document.activeElement.closest('#tourpop'));await page.keyboard.press('Escape');await page.waitForTimeout(80);
  const back=await js(()=>document.activeElement.classList.contains('tourbtn'));if(!inTour||!back)fail(`tour focus: in tour ${inTour}, back on the Tour button ${back}`);
  /* the flame bench: buttons keep focus while the loop moves (busy = aria-disabled, not disabled) */
  await js(()=>{const F=window.FireSalt;for(const s of SALTS){const o=F.S.sol[s.id];o.mmOK=o.gOK=true;o.M=o.M||1}F.S.tours=Object.assign(F.S.tours||{},{flame:1});F.go('flame')});
  await A.reflow('flame bench');
  const srLog=await js(()=>{const sr=document.getElementById('sr'),log=[];window.__srLog=log;if(!sr)return false;new MutationObserver(()=>{if(sr.textContent)log.push(sr.textContent)}).observe(sr,{childList:true,characterData:true,subtree:true});window.__srLog=log;return true});
  await A.keyFocus('#bClean',{same:true});await js(()=>window.__R.idle());await page.waitForTimeout(250);
  const ticks=await js(()=>window.__srLog.filter(t=>/in the flame: \d/.test(t)).length);if(ticks)fail(`the cleaning clock spoke ${ticks} times (timers must not talk)`);
  if(!(await js(()=>window.__srLog.some(t=>/Out of the flame after 1\.0 seconds\. Just before it came out, /.test(t)))))fail('a quick Enter on 🔥 Clean did not give 1 s in the flame and read out the flame words: '+(await js(()=>window.__srLog.slice(-3).join(' / '))));
  /* Batch 5 (B6): keyboard hold (Space down … up) keeps the loop in the flame; the status line stays neutral; the picture's name carries the flame words */
  await js(()=>{const F=window.FireSalt;F.S.loop.residue='SrCl2';F.S.loop.res=1;F.S.loop.tau=1.2;document.getElementById('bClean').focus()});
  await page.keyboard.down(' ');await page.waitForTimeout(700);
  const mid=await js(()=>({fb:document.getElementById('flameFb').textContent,name:document.querySelector('#scene svg').getAttribute('aria-label'),pressed:document.getElementById('bClean').getAttribute('aria-pressed'),res:window.FireSalt.resOf(),st:document.querySelector('#station .status').textContent}));
  await page.keyboard.up(' ');await js(()=>window.__R.idle());
  const aft=await js(()=>({fb:document.getElementById('flameFb').textContent,res:window.FireSalt.resOf(),st:document.querySelector('#station .status').textContent,focus:document.activeElement.id}));
  if(mid.pressed!=='true')fail('holding Space does not press the 🔥 Clean hold button');
  if(!(mid.res<1&&mid.res>0.3))fail('holding Space did not burn the salt off at the expected pace: '+mid.res);
  if(!/The loop is in the flame: the flame around the loop (is strongly colored|has a clear tint)/.test(mid.name))fail('picture name while cleaning: '+mid.name);
  const verdict=/clean|dirty|ready|plain|blue|colou?r|tint|red|green|yellow|violet|lilac|orange/i;
  for(const [w,t] of [['status line while holding',mid.fb],['status line after letting go',aft.fb],['loop tags while holding',mid.st],['loop tags after',aft.st]])if(verdict.test(t))fail(`${w} names a color or a verdict: "${t}"`);
  if(!(aft.res>0.2))fail('letting go early should leave salt on the loop: '+aft.res);if(aft.focus!=='bClean')fail('focus left 🔥 Clean after the keyboard hold: '+aft.focus);
  await js(()=>{const F=window.FireSalt;F.S.loop.residue=null;F.S.loop.res=0;F.S.loop.hot=false;F.render()});
  await A.keyFocus('#bCool',{same:true});await js(()=>window.__R.idle());
  await A.keyFocus('[data-sel="NaCl"]',{same:true});
  const pr=await js(()=>[...document.querySelectorAll('[data-sel]')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.sel).join());if(pr!=='NaCl')fail('salt chips: aria-pressed should mark only NaCl, got "'+pr+'"');
  await A.keyFocus('#bDip',{same:true});await js(()=>window.__R.idle());
  await A.sceneAfterTap('#bFlame');await js(()=>window.__R.idle());
  /* #3: describe the flame in words: a color sentence, never the ion; counted for the report */
  if(!(await js(()=>!!document.getElementById('bWords'))))fail('no "Describe the flame in words" button with the flame lit');
  else{await A.keyFocus('#bWords',{same:true});
   const w=await js(()=>({fb:document.getElementById('flameFb').textContent,n:(window.FireSalt.S.wordsUsed||{}).NaCl||0}));const sw=await srText();
   if(!/yellow-orange/.test(w.fb)||!/yellow-orange/.test(sw))fail('flame words missing from the status line or the announcement: "'+w.fb+'" / "'+sw+'"');
   if(/(Na|K|Li|Ca|Sr|Cu|Ba)(⁺|²⁺)|sodium|potassium|lithium|calcium|strontium|copper|barium|NaCl/i.test(w.fb))fail('flame words name the ion: '+w.fb);
   if(w.n!==1)fail('using the flame words was not counted: '+w.n)}
  await A.reflow('flame bench, record box open');
  await js(async()=>{const {$,click}=window.__R;await click(document.querySelector('#recArea [data-col="Yellow"]'));$('lamIn').value='800';await click('recBtn')});
  const inv=await js(()=>{const l=document.getElementById('lamIn');return l.getAttribute('aria-invalid')+'|'+l.getAttribute('aria-describedby')});if(inv!=='true|recFb')fail('a rejected wavelength does not mark the box invalid: '+inv);
  await js(async()=>{const {$,click}=window.__R;$('lamIn').value='589';await click('recBtn')});
  const rep=await js(()=>dataRecordHTML());if(!/Yellow \<i\>\(W\)\<\/i\>|Yellow.{0,40}\(W\)/.test(rep)||!/described in words: 1/.test(rep))fail('the report does not note the flame words "(W)"');
  /* particle view: starts paused under reduced motion, ⏸/▶ works, and nothing talks while idle */
  const pv=await js(()=>(document.getElementById('pfPause')||{}).textContent||'');if(!/▶ Play/.test(pv))fail('particle view did not start paused under reduced motion: "'+pv+'"');
  await js(()=>{document.getElementById('pfPause').click()});
  await A.quiet();
  console.log(`a11y: keyboard focus, live region, meniscus + flame words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
 await fresh();
 /* careful robots */
 const runs=[];
 var statRun;for(let i=0;i<RUNS;i++){if(i)await fresh();if(!i)await statsArm(page);runs.push(await careful(page,i===0));if(!i)statRun=await statsGrab(page)}
 const r0=runs[0];
 /* key-idea checklist (2026-12-02): no idea names before typing, one per 💡 Hint tap (tools/ideas-case.js; saved state put back) */
 await require('./ideas-case')(page,{lab:'firesalt',url:URL,fail});
 const flameSafety=await page.evaluate(()=>{window.__R.F.go('flame');return (document.querySelector('#station .safety')||{}).textContent||''});
 if(!/hair/i.test(flameSafety)||!/goggles/i.test(flameSafety))fail('flame station has no safety line');
 const A=a11yChecks(page,fail);
 for(const s of ['flame','calc','graph','report']){await page.evaluate(s=>window.FireSalt.go(s),s);await axeHere(page,s);await A.reflow(s)}
 console.log('axe + 375 px: checked 9 screens (pick, balance, flask done, live flame test, flame, calc, graph x2, report)');
 /* Batch 6: the privacy line by the send button */
 {const r=await page.evaluate(()=>{window.FireSalt.go('report');const b=document.getElementById('send'),p=document.getElementById('sendPriv');
   return {b:!!b,p:p?p.textContent:'',near:!!(b&&p&&b.closest('#sendBox')===p.closest('#sendBox')),desc:b?b.getAttribute('aria-describedby'):''}});
  if(!r.b)fail('no 📨 Send a copy button');
  else if(r.p!=='This sends your name, email and lab record to Dr. Dan so he can check your make-up. Nothing is shared with anyone else.')fail('privacy line missing or changed: "'+r.p+'"');
  else if(!r.near||r.desc!=='sendPriv')fail('privacy line is not by the send button (same box, aria-describedby)');
  else console.log('privacy line by Send a copy OK')}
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
 runs.forEach((r,i)=>{const f=r.fill;
  if(f.go.length)fail(`run ${i}: green "go" on bench buttons: ${[...new Set(f.go)].join(', ')}`);
  if(f.readout.length)fail(`run ${i}: the fill shows a volume readout or verdict: ${f.readout[0]}`);
  if(!f.hasZoom)fail(`run ${i}: no meniscus zoom near the mark`);
  if(!/touching the mark|just (below|above) the mark|a little above the mark/.test(f.svgLabel))fail(`run ${i}: the flask picture does not say the meniscus is at the mark: "${f.svgLabel}"`);
  neutral(f.svgLabel,`run ${i} flask picture`);
  if(!f.M||Math.abs(f.vol-100)>0.08)fail(`run ${i}: careful fill not accepted at the mark (vol ${f.vol}): ${f.msg}`);
  if(Math.abs(f.mass-f.target)>0.05)fail(`run ${i}: mass off target`);
  if(!r.done.stations.every(Boolean))fail(`run ${i}: stations 1-4 not all done: ${r.done.stations}`);
  if(/below the mark/.test(r.done.report))fail(`run ${i}: careful report says the flask was below the mark`);
  if(/not tared|tared after salt/.test(r.done.report)||f.o.tare||Math.abs(f.o.salt-f.mass)>1e-4)fail(`run ${i}: careful (tared) run has a tare note or salt ≠ recorded mass`)});
 console.log('careful fills (mL):',runs.map(r=>r.fill.vol).join(', '),'| M:',runs.map(r=>r.fill.M.toFixed(3)).join(', '),'| fill taps after transfer:',runs.map(r=>r.fill.fillTaps).join(', '));
 runs.forEach((r,i)=>{if(/trace of|Two colors/.test(r.done.report))fail(`run ${i}: careful run has a loop-trace note in the report`)});
 const g=r0.graph;
 if(g.showEarly)fail('"Plot it for me" shows before any miss');if(!g.showAfter3)fail('"Plot it for me" did not open after 3 misses');
 if(!g.pasteNote)fail('no "pasting is off" note near the answer boxes');
 const ions=/(Na|K|Li|Ca|Sr|Cu|Ba)(⁺|²⁺)|sodium|potassium|lithium|calcium|strontium|copper|barium/i;
 if(ions.test(g.hint1))fail('discussion #2 hint names an ion: '+g.hint1);
 if(!/shortest/.test(g.hint1)||!/longest/.test(g.hint1))fail('discussion #2 hint does not point to shortest/longest wavelength: '+g.hint1);
 /* Batch 6: on a 375 × 667 phone the sticky picture must not cover the first row of bench buttons right after a station opens */
 const covered=async(sel,where)=>{const r=await page.evaluate(sel=>{const b=document.querySelector(sel),sc=document.querySelector('#station .benchgrid .scenecol');if(!b||!sc)return null;
   const k=b.getBoundingClientRect(),s=sc.getBoundingClientRect();return {top:Math.round(k.top),bottom:Math.round(k.bottom),sc:Math.round(s.top),h:innerHeight}},sel);
  if(!r){fail(`phone: no ${sel} or sticky picture (${where})`);return 'missing'}
  /* covered = the picture is stuck on screen and the button sits under it (or above the top). A whole bench still below the fold (Step A first) is not covered */
  if(r.top<0||(r.sc<r.h&&r.bottom>r.sc+1))fail(`phone: ${sel} is covered or off screen after ${where} (button ${r.top}–${r.bottom}, picture top ${r.sc})`);return r.sc>=r.h?`whole bench below the fold (${r.top})`:`${r.bottom}<=${r.sc}`};
 const stick=[];
 await page.setViewportSize({width:375,height:667});
 for(const y of [0,99999]){await page.evaluate(y=>{window.FireSalt.go('calc');window.scrollTo(0,y)},y);await page.evaluate(()=>window.FireSalt.go('flame'));await page.waitForTimeout(60);
  stick.push(await covered('#bClean','opening the flame station (from scroll '+y+')'));stick.push(await covered('#bCool','opening the flame station (from scroll '+y+')'))}
 await page.setViewportSize({width:375,height:812});
 /* sloppy robot 1: overfills, stoppers anyway -> the solution is ruined, back to weighing */
 await fresh();await page.evaluate(HELPERS);
 await page.evaluate(()=>window.__R.click(document.querySelector('[data-mine="NaCl"]')));await prepMath(page);
 await page.setViewportSize({width:375,height:667});
 await page.evaluate(()=>{window.FireSalt.go('flame');window.scrollTo(0,0)});await page.evaluate(()=>window.FireSalt.go('prep'));await page.waitForTimeout(60);
 stick.push(await covered('#tare','opening the balance bench'));
 await page.evaluate(()=>{window.__R.click('tare');window.__R.click(document.querySelector('[data-add="1"]'))});
 await page.evaluate(async()=>{const {click,F}=window.__R;const t=saltBy(F.S.mine).grams;let n=0;
  while(Math.abs(F.BAL.added-t)>0.05&&n++<300){const a=F.BAL.added;await click(document.querySelector(a>t?'[data-add="-0.2"]':a<t-1.3?'[data-add="1"]':a<t-0.15?'[data-add="0.1"]':'[data-add="0.01"]'))}
  const tb=document.getElementById('transfer');window.scrollBy(0,tb.getBoundingClientRect().top-430);await click('transfer')});   /* tapped where a thumb would be, low on the screen */await page.waitForTimeout(60);
 stick.push(await covered('#pour','Transfer (the fill bench)'));
 await page.setViewportSize({width:375,height:812});
 await page.evaluate(()=>{window.FireSalt.newBal();window.FireSalt.render()});
 console.log('phone 375 × 667, first bench buttons above the sticky picture:',stick.join(', '));
 const over=await weighFill(page,'over');
 if(over.M||over.step!=='weigh'||over.ruined!==1)fail(`overfilled flask was not ruined (M ${over.M}, step ${over.step}, ruined ${over.ruined}, water ${over.water})`);
 if(!/above the mark/.test(over.svgLabel))fail('overfilled flask label does not say "above the mark": '+over.svgLabel);
 if(!/ruined/.test(over.msg))fail('no "ruined, start over" message after overfilling');
 /* sloppy robot 2: same student stoppers below the mark -> accepted, but the report says so */
 const under=await weighFill(page,'under');
 if(!under.M||!(under.vol<99.92))fail(`under-filled flask: vol ${under.vol}, M ${under.M}`);
 if(!/below the mark/.test(under.msg))fail('no below-the-mark note after stoppering low');
 const rep=await page.evaluate(()=>dataRecordHTML());
 if(!/below the mark/.test(rep)||!/remade: 1/.test(rep))fail('report does not note the low fill and the remade flask');
 /* Batch 7 (his decision 2026-12-01: "don't block mistakes"): salt can go in before Tare. Never taring: the reading includes the weigh boat,
    so less salt goes in than the recorded mass. Taring with salt already in the boat: that salt is zeroed out, so more goes in.
    Nothing stops the student; the flask screen, the Data Record and the technique notes say what happened. */
 const t7={};
 for(const mode of ['none','late']){await page.evaluate(()=>{document.getElementById('redo').click()});
  const r=await weighFill(page,'careful',mode);t7[mode]=r;
  r.rep=await page.evaluate(()=>dataRecordHTML());r.notes=await page.evaluate(()=>window.FireSalt.techNotes().join(' '))}
 {const f0=fails,n=t7.none,l=t7.late;
  if(!(n.read0>1.2&&n.read0<1.8&&Math.abs(n.read0-n.boat)<1e-6))fail('before Tare the balance should read the weigh boat (about 1.3–1.7 g), read '+n.read0);
  if(/Tare/.test(n.toast))fail('adding salt before Tare is still blocked: '+n.toast);
  if(!n.M||Math.abs(n.mass-n.target)>0.05)fail(`untared: the recorded mass should be the reading (${n.mass} vs ${n.target})`);
  if(Math.abs(n.o.salt-(n.mass-n.boat))>0.002)fail(`untared: salt in the flask should be the reading minus the boat (${n.o.salt} vs ${n.mass}-${n.boat})`);
  if(n.o.tare!=='none')fail('untared flask not marked tare:none '+JSON.stringify(n.o));
  if(!/not tared/.test(n.msg)||!/really about/.test(n.msg))fail('untared: no note on the flask screen after stoppering: '+n.msg);
  if(!/weigh boat <b>not tared<\/b>/.test(n.rep))fail('untared: the Data Record does not say the boat was not tared');
  if(!/was not tared with the empty weigh boat on it/.test(n.notes)||!/really about [01]\.\d\d M/.test(n.notes))fail('untared: technique notes do not explain it: '+n.notes);
  if(!l.M||Math.abs(l.mass-l.target)>0.05)fail(`late tare: the recorded mass should be the reading (${l.mass})`);
  if(Math.abs(l.o.salt-(l.mass+l.before))>0.002)fail(`late tare: salt in the flask should be the reading plus the zeroed scoop (${l.o.salt} vs ${l.mass}+${l.before})`);
  if(l.o.tare!=='late'||!/tared after salt was already in the weigh boat/.test(l.rep)||!/was tared after .{0,40} was already in the weigh boat/.test(l.notes))fail('late tare not noted: '+l.notes);
  console.log(`Batch 7 tare mistakes allowed: untared reading ${n.mass.toFixed(4)} g = boat ${n.boat.toFixed(4)} + salt ${n.o.salt.toFixed(4)}; late tare ${l.mass.toFixed(4)} g recorded, ${l.o.salt.toFixed(4)} g in the flask${fails===f0?' OK':': see FAIL lines'}`)}
 /* sloppy robot 3: skips cleaning the loop between salts -> two colors, nothing recorded */
 await page.evaluate(async()=>{const {click}=window.__R;for(const s of SALTS)if(s.id!=='NaCl'){const o=window.FireSalt.S.sol[s.id];o.mmOK=o.gOK=true}window.FireSalt.go('flame')});
 const t1=await flameTest(page,'NaCl');await recordAll(page);
 const t2=await flameTest(page,'LiCl',false);
 const lic=await page.evaluate(()=>!!window.FireSalt.S.obs.LiCl);
 if(!/Two colors/.test(t2.fb)||t2.rec||lic)fail('dirty loop did not give a two-color flame that blocks recording: '+t2.fb);
 /* sloppy robot 4 (Batch 5): lets go of 🔥 Clean while a faint tint still shows -> the next salt is tested with a trace; it can be recorded,
    the flame picture differs from a clean test, and the report's technique notes say so (no verdict on the bench) */
 await page.evaluate(async()=>{const {click,idle}=window.__R;await idle()});
 const t4=await flameTest(page,'BaCl2','early');
 const tr=await page.evaluate(()=>({trace:window.FireSalt.S.flameTrace,fb:document.getElementById('flameFb').textContent}));
 if(!tr.trace||tr.trace.id!=='LiCl')fail('letting go at a faint tint did not carry a LiCl trace into the BaCl2 test: '+JSON.stringify(tr));
 if(/trace|dirty|clean|leftover/i.test(tr.fb))fail('the bench names the trace right away: '+tr.fb);
 if(!t4.rec)fail('a test with a faint trace should still be recordable');else await recordAll(page);
 const notes=await page.evaluate(()=>window.FireSalt.techNotes().join(' '));
 if(!/BaCl.{0,20} was tested with a trace of LiCl/.test(notes))fail('technique notes do not mention the trace: '+notes);
 if(!/Two colors showed at once 1 time/.test(notes))fail('technique notes do not count the two-color test: '+notes);
 /* retests vary: 20 KCl tests in a row (same salt, so no trace) must differ in brightness and show at least one sodium flash that tints the flame */
 const vary=await page.evaluate(async()=>{const {$,click,idle,F}=window.__R;const out=[];
  for(let k=0;k<20;k++){await idle();await click('bCool');await idle();await click(document.querySelector('[data-sel="KCl"]'));await click('bDip');await idle();await click('bFlame');await idle();
   const g=[...document.querySelectorAll('#scene stop')].slice(0,2).map(s=>s.getAttribute('stop-color')).join('/');out.push({na:F.S.flameNa,I:F.S.flameI,g})}
  return out});
 const nas=vary.filter(v=>v.na),Is=new Set(vary.map(v=>v.I)),gs=new Set(vary.map(v=>v.g));
 if(!nas.length)fail('20 KCl retests never showed a sodium flash');if(Is.size<5)fail('KCl retests do not vary in brightness: '+[...Is].join());
 if(gs.size<2)fail('the flame picture is identical on every KCl retest');
 if(nas.length&&vary.find(v=>!v.na)&&nas[0].g===vary.find(v=>!v.na).g)fail('a sodium flash does not change the KCl flame picture');
 /* Batch 6: a wrong flame color names no expected color; 👀 Show answer only after 3 misses; the λ scale marks no window */
 const miss=await page.evaluate(async()=>{const {$,click,hold,sceneName,idle,F}=window.__R;const out={cases:[],scales:new Set(),tips:[],hints:[],lam:[]};
  const test=async id=>{await idle();await hold('bClean',()=>/plain blue/.test(sceneName()),12000,300);await idle();await click('bCool');await idle();
   await click(document.querySelector(`[data-sel="${id}"]`));await click('bDip');await idle();await click('bFlame');await idle()};
  const pick=async(id,col,lam)=>{await click(document.querySelector(`#recArea [data-col="${col}"]`));
   out.scales.add($('lamBox').querySelector('.spec').outerHTML+$('lamBox').querySelector('.speclab').outerHTML);out.win=out.win||!!document.querySelector('#recArea .win, #recArea [class*="win"]');
   out.tips.push($('lamBox').querySelector('.tip').textContent);await click('recHint');out.hints.push($('recFb').textContent);
   $('lamIn').value=String(lam);await click('recBtn')};
  /* wrong λ first: the reasons must not give the band's end numbers */
  await test('BaCl2');
  for(const [col,lam] of [['Orange',560],['Orange',650],['Green',0.52],['Green',900]]){await click(document.querySelector(`#recArea [data-col="${col}"]`));$('lamIn').value=String(lam);await click('recBtn');const c=colorInfo(col);
   out.lam.push({col,lam,t:$('recFb').textContent,inv:$('lamIn').getAttribute('aria-invalid'),band:[c[1],c[2]]})}
  const cases=[['KCl','Red / Crimson',650],['LiCl','Yellow',580],['CuCl2','Orange',600],['KCl','Blue',470],['NaCl','Green',520],['KCl','Orange',600]];
  for(const [id,col,lam] of cases){await test(id);const sh0=!!document.querySelector('[data-cshowc]');await pick(id,col,lam);
   out.cases.push({id,col,t:$('flameFb').textContent,show:!!$('flameFb').querySelector('[data-cshowc]'),showTable:!!$('station').querySelector('table [data-cshowc]'),sh0,miss:(F.S.colorMiss||{})[id]||0,matched:F.S.obs[id].matched})}
  const help0=helpCount();$('flameFb').querySelector('[data-cshowc]')?.click();out.shown={t:$('flameFb').textContent,flag:!!(F.S.colorShown||{}).KCl,help:helpCount()-help0,rep:/K⁺<\/td><td>KCl<\/td><td>Orange.{0,40}\(shown\)/.test(dataRecordHTML()),btnGone:!document.querySelector('[data-cshowc="KCl"]')};
  out.scales=out.scales.size;return out});
 {const f0=fails,words={'Violet / Lilac':/violet|lilac/i,'Blue':/\bblue\b(?!-green)/i,'Blue-green':/blue-green/i,'Green':/(?<!blue-|yellow-)green/i,'Yellow-green':/yellow-green/i,'Yellow':/yellow(?!-green)/i,'Orange':/orange/i,'Red / Crimson':/\bred\b|crimson|scarlet|brick/i};
  const SX=await page.evaluate(()=>Object.fromEntries(SALTS.map(s=>[s.id,{expect:s.expect,looks:s.looks}])));
  miss.cases.forEach((c,i)=>{const s=SX[c.id];if(c.matched)fail(`wrong-pick case ${i} (${c.id} as ${c.col}) was accepted`);
   const said=c.t.replace(c.col,'');
   for(const e of s.expect){if(e===c.col)continue;if(words[e].test(said))fail(`wrong-pick feedback for ${c.id} names the expected color ${e}: "${c.t}"`)}
   if(/Most observers|Classmates|MyOpenMath accepts/.test(c.t))fail(`wrong-pick feedback gives the answer away: "${c.t}"`);
   if(!/Look|flashes|cone/.test(c.t))fail(`wrong-pick feedback has no reason: "${c.t}"`)});
  const k=miss.cases.filter(c=>c.id==='KCl');
  if(k[0].show||k[1].show||k[0].showTable||k[1].showTable)fail('👀 Show answer for a flame color opened before 3 misses');
  if(!k[2].show||!k[2].showTable||k[2].miss!==3)fail(`👀 Show answer for a flame color did not open after 3 misses (miss ${k[2].miss})`);
  if(!/Blue is|burner’s own inner cone/.test(k[1].t))fail('picking Blue does not point at the burner cone: '+k[1].t);
  if(!/violet|lilac/i.test(miss.shown.t)||!miss.shown.flag||miss.shown.help!==1||!miss.shown.rep||!miss.shown.btnGone)fail('👀 Show answer for the KCl flame color: '+JSON.stringify(miss.shown));
  if(miss.win)fail('the wavelength box still has a window bar');if(miss.scales!==1)fail(`the wavelength scale changes with the color picked (${miss.scales} versions)`);
  miss.tips.forEach(t=>{if(/\d{3}\s*[–-]\s*\d{3}/.test(t))fail('the wavelength tip gives a range: '+t)});
  miss.hints.forEach(t=>{if(/\d{3}/.test(t))fail('the wavelength hint gives numbers: '+t)});
  miss.lam.forEach(l=>{if(l.inv!=='true')fail(`wrong λ ${l.lam} for ${l.col} was not marked invalid`);if(l.t.includes(String(l.band[0]))||l.t.includes(String(l.band[1])))fail(`wrong λ reason gives the band numbers: "${l.t}"`);
   if(!/nm|nanometers/.test(l.t))fail('wrong λ reason is empty: '+l.t)});
  if(!/left of it/.test(miss.lam[0].t)||!/right of it/.test(miss.lam[1].t)||!/meters or micrometers/.test(miss.lam[2].t)||!/outside visible light/.test(miss.lam[3].t))fail('wrong λ reasons are not specific: '+miss.lam.map(l=>l.t).join(' / '));
  console.log(`wrong picks: ${miss.cases.length} cases name no expected color; 👀 Show answer after 3 misses (shown in report); one plain λ scale, no window; ${miss.lam.length} wrong-λ reasons without band numbers${fails===f0?' OK':': see FAIL lines'}`)}
 console.log(`sloppy: overfill ruined by the squeeze stream (water ${over.water.toFixed(2)} mL after ${over.held.toFixed(1)} s), low fill noted (${under.vol} mL), dirty loop gave two colors, early release carried a trace into the report`);
 console.log(`retests: 20 KCl flames, ${nas.length} with a sodium flash, ${Is.size} brightness levels, ${gs.size} different flame pictures`);
 await statsCheck(browser,statRun,errs,fail);
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Fire Salt check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
