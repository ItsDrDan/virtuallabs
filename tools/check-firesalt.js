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
/* meniscus words must give the position only: no digits, no verdict (a11y kit v1) */
const neutral=(lab,where)=>{const m=String(lab||'').split(/meniscus/)[1];if(m==null)fail(where+': no meniscus words in "'+lab+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+lab+'"')};

/* shared robot helpers, injected into the page */
const HELPERS=()=>{
 const $=id=>document.getElementById(id),tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));
 const F=window.FireSalt;
 const click=async (el)=>{const e=typeof el==='string'?($(el)||document.querySelector(el)):el;if(!e)throw new Error('no button '+el+' at '+F.S.station+': '+$('station').textContent.slice(0,200));if(e.disabled)throw new Error('button disabled: '+el);e.click();await tick()};
 const until=async(fn,ms=8000,what='')=>{const t=Date.now();while(!fn()){if(Date.now()-t>ms)throw new Error('timed out: '+what);await tick(30)}};
 const idle=()=>until(()=>{const b=$('bClean');return b&&!b.disabled&&b.getAttribute('aria-disabled')!=='true'},8000,'flame bench busy');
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
 out.levelSay=($('sr')||{}).textContent||'';out.svgLabel=(document.querySelector('#weighArea .scene svg')||{}).getAttribute?.('aria-label')||'';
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
  await js(async()=>{const {click,F}=window.__R;let n=0;while(F.BAL.water<96&&n++<40)await click(F.BAL.water<78?'pour':'little')});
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
  await A.keyFocus('#bClean',{same:true});await js(()=>window.__R.idle());
  const ticks=await js(()=>window.__srLog.filter(t=>/Burning off/.test(t)).length);if(ticks>1)fail(`the cleaning countdown spoke ${ticks} times (timers must not talk)`);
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
 for(let i=0;i<RUNS;i++){if(i)await fresh();runs.push(await careful(page,i===0))}
 const r0=runs[0];
 const flameSafety=await page.evaluate(()=>{window.__R.F.go('flame');return (document.querySelector('#station .safety')||{}).textContent||''});
 if(!/hair/i.test(flameSafety)||!/goggles/i.test(flameSafety))fail('flame station has no safety line');
 const A=a11yChecks(page,fail);
 for(const s of ['flame','calc','graph','report']){await page.evaluate(s=>window.FireSalt.go(s),s);await axeHere(page,s);await A.reflow(s)}
 console.log('axe + 375 px: checked 9 screens (pick, balance, flask done, live flame test, flame, calc, graph x2, report)');
 runs.forEach((r,i)=>{const f=r.fill;
  if(f.go.length)fail(`run ${i}: green "go" on bench buttons: ${[...new Set(f.go)].join(', ')}`);
  if(f.readout.length)fail(`run ${i}: the fill shows a volume readout or verdict: ${f.readout[0]}`);
  if(!f.hasZoom)fail(`run ${i}: no meniscus zoom near the mark`);
  if(!/touching the mark|just (below|above) the mark|a little above the mark/.test(f.svgLabel))fail(`run ${i}: the flask picture does not say the meniscus is at the mark: "${f.svgLabel}"`);
  neutral(f.svgLabel,`run ${i} flask picture`);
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
