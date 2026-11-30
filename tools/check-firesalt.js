#!/usr/bin/env node
/* Fire Salt check: a robot student taps through the whole Fire Salt flame-test lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways (the volumetric fill with its zoom and a live flame test too),
   - the bench must not make the call for the student: no green "go" button, no mL readout or "on the line" verdict while filling,
     the safety box is there, the How-to box states the 3-tries rule, the discussion hint names no ion, "Plot it for me" waits for 3 misses,
   - careful robots fill the flask to the mark and finish every station; a sloppy robot who overfills must lose the solution and start over,
     one who stoppers below the mark gets it noted in the report, and one who skips cleaning the loop gets a two-color flame that is not recorded.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-firesalt.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','firesalt','index.html');
const RUNS=+(process.argv[2]||3);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* shared robot helpers, injected into the page */
const HELPERS=()=>{
 const $=id=>document.getElementById(id),tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));
 const F=window.FireSalt;
 const click=async (el)=>{const e=typeof el==='string'?($(el)||document.querySelector(el)):el;if(!e)throw new Error('no button '+el+' at '+F.S.station+': '+$('station').textContent.slice(0,200));if(e.disabled)throw new Error('button disabled: '+el);e.click();await tick()};
 const until=async(fn,ms=8000,what='')=>{const t=Date.now();while(!fn()){if(Date.now()-t>ms)throw new Error('timed out: '+what);await tick(30)}};
 const idle=()=>until(()=>{const b=$('bClean');return b&&!b.disabled},8000,'flame bench busy');
 const goBtns=()=>[...document.querySelectorAll('#station button.go, #station .btn.go')].map(b=>b.id||b.textContent.trim());
 window.__R={$,tick,click,until,idle,goBtns,F};
};

async function prepMath(page){return page.evaluate(async()=>{const {$,click,F}=window.__R;
 for(const s of SALTS){$('mm_'+s.id).value=s.mm.toFixed(2);$('g_'+s.id).value=s.grams.toFixed(2);await click(document.querySelector(`[data-chk="${s.id}"]`));
  if(!(F.S.sol[s.id].mmOK&&F.S.sol[s.id].gOK))throw new Error('Step A math refused for '+s.id)}})}

/* weigh the salt carefully, then fill the flask. how = 'careful' | 'over' | 'under' */
async function weighFill(page,how){return page.evaluate(async how=>{const {$,click,until,goBtns,F}=window.__R;const out={go:[],readout:[]};
 const s=saltBy(F.S.mine),target=s.grams;
 out.go.push(...goBtns());
 await click('tare');out.go.push(...goBtns());
 for(let k=0;k<200;k++){const a=F.BAL.added;if(a>target+0.05)await click(document.querySelector('[data-add="-0.2"]'));else if(a<target-1.3)await click(document.querySelector('[data-add="1"]'));
  else if(a<target-0.15)await click(document.querySelector('[data-add="0.1"]'));else if(a<target-0.04)await click(document.querySelector('[data-add="0.01"]'));else break}
 if(Math.abs(F.BAL.added-target)>0.05)throw new Error('could not weigh to within 0.05 g: '+F.BAL.added);
 await click('transfer');
 const look=()=>{const t=$('weighArea').textContent.replace(/100(\.00)? mL/g,'');const m=t.match(/.{0,30}(≈|\d+(\.\d+)?\s*mL|On the line).{0,20}/);if(m)out.readout.push(m[0]);out.go.push(...goBtns())};
 look();
 const W=()=>F.BAL.water;
 if(how==='over'){for(let k=0;k<120&&W()<100.2;k++){await click(W()<85?'pour':W()<99?'little':'drop')}look()}
 else{
  for(let k=0;k<20&&W()+20<91;k++)await click('pour');
  for(let k=0;k<40&&W()+3<99.5;k++)await click('little');look();
  if(how==='careful'){for(let k=0;k<200&&W()<99.95&&W()+0.07<=100+F.FILL_TOL;k++)await click('drop');look()}
 }
 out.levelSay=($('levelSay')||{}).textContent||'';out.svgLabel=(document.querySelector('#weighArea .scene svg')||{}).getAttribute?.('aria-label')||'';
 out.water=W();out.hasZoom=/Zoom on the mark/.test($('weighArea').innerHTML);
 await click('stopper');
 const o=F.S.sol[F.S.mine];out.M=o.M||null;out.vol=o.vol??null;out.mass=o.mass||null;out.ruined=F.S.ruined||0;out.step=F.BAL.step;out.target=target;
 out.msg=$('weighArea').textContent.slice(0,400);
 return out},how)}

async function flameTest(page,id,clean=true){return page.evaluate(async([id,clean])=>{const {$,click,idle,F}=window.__R;
 await idle();if(clean){await click('bClean');await idle()}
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
   'The ion with the shortest wavelength had the highest energy and the ion with the longest wavelength had the lowest, because E = hc/λ makes energy inversely related to wavelength.',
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
 if(!/After 3 tries/.test(pre.howto))fail('How-to box does not state the 3-tries Show answer rule');
 for(const w of [/hair/i,/sleeves/i,/goggles/i,/irritant/i,/aqueous waste/i])if(!w.test(pre.safety))fail('safety box is missing '+w);
 await axeHere(page,'prep (pick a salt)');
 /* careful robots */
 const runs=[];
 for(let i=0;i<RUNS;i++){if(i)await fresh();runs.push(await careful(page,i===0))}
 const r0=runs[0];
 const flameSafety=await page.evaluate(()=>{window.__R.F.go('flame');return (document.querySelector('#station .safety')||{}).textContent||''});
 if(!/hair/i.test(flameSafety)||!/goggles/i.test(flameSafety))fail('flame station has no safety line');
 for(const s of ['flame','calc','graph','report']){await page.evaluate(s=>window.FireSalt.go(s),s);await axeHere(page,s)}
 console.log('axe + 375 px: checked 9 screens (pick, balance, flask done, live flame test, flame, calc, graph x2, report)');
 runs.forEach((r,i)=>{const f=r.fill;
  if(f.go.length)fail(`run ${i}: green "go" on bench buttons: ${[...new Set(f.go)].join(', ')}`);
  if(f.readout.length)fail(`run ${i}: the fill shows a volume readout or verdict: ${f.readout[0]}`);
  if(!f.hasZoom)fail(`run ${i}: no meniscus zoom near the mark`);
  if(!/at the mark/.test(f.svgLabel)||!/at the mark/.test(f.levelSay))fail(`run ${i}: neutral level description missing (label "${f.svgLabel}", status "${f.levelSay}")`);
  if(!f.M||Math.abs(f.vol-100)>0.08)fail(`run ${i}: careful fill not accepted at the mark (vol ${f.vol}): ${f.msg}`);
  if(Math.abs(f.mass-f.target)>0.05)fail(`run ${i}: mass off target`);
  if(!r.done.stations.every(Boolean))fail(`run ${i}: stations 1-4 not all done: ${r.done.stations}`);
  if(/below the mark/.test(r.done.report))fail(`run ${i}: careful report says the flask was below the mark`)});
 console.log('careful fills (mL):',runs.map(r=>r.fill.vol).join(', '),'| M:',runs.map(r=>r.fill.M.toFixed(3)).join(', '));
 const g=r0.graph;
 if(g.showEarly)fail('"Plot it for me" shows before any miss');if(!g.showAfter3)fail('"Plot it for me" did not open after 3 misses');
 if(!g.pasteNote)fail('no "pasting is off" note near the answer boxes');
 const ions=/(Na|K|Li|Ca|Sr|Cu|Ba)(⁺|²⁺)|sodium|potassium|lithium|calcium|strontium|copper|barium/i;
 if(ions.test(g.hint1))fail('discussion #2 hint names an ion: '+g.hint1);
 if(!/shortest/.test(g.hint1)||!/longest/.test(g.hint1))fail('discussion #2 hint does not point to shortest/longest wavelength: '+g.hint1);
 /* sloppy robot 1: overfills, stoppers anyway -> the solution is ruined, back to weighing */
 await fresh();await page.evaluate(HELPERS);
 await page.evaluate(()=>window.__R.click(document.querySelector('[data-mine="NaCl"]')));await prepMath(page);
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
 /* sloppy robot 3: skips cleaning the loop between salts -> two colors, nothing recorded */
 await page.evaluate(async()=>{const {click}=window.__R;for(const s of SALTS)if(s.id!=='NaCl'){const o=window.FireSalt.S.sol[s.id];o.mmOK=o.gOK=true}window.FireSalt.go('flame')});
 const t1=await flameTest(page,'NaCl');await recordAll(page);
 const t2=await flameTest(page,'LiCl',false);
 const lic=await page.evaluate(()=>!!window.FireSalt.S.obs.LiCl);
 if(!/Two colors/.test(t2.fb)||t2.rec||lic)fail('dirty loop did not give a two-color flame that blocks recording: '+t2.fb);
 console.log(`sloppy: overfill ruined (water ${over.water.toFixed(2)} mL), low fill noted (${under.vol} mL), dirty loop gave two colors`);
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Fire Salt check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
