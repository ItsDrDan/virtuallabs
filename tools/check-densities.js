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
 /* solution A */
 const read=()=>{const t=$('balRead')||$('balTxt');return t.textContent.replace(' g','').replace('−','-')};
 await click('wOn');await click('wTare');
 while(+read()<14.3)await click('wScoop');while(+read()<14.9)await click('wSmall');while(+read()>16.0)await click('wLess');
 $('wRec').value=read();await click('wRecB');if(!S().mk.A.recOK)throw new Error('A mass not recorded');
 await click('wPour');for(let i=0;i<(careful?3:0);i++)await click('aRinse');await click('aHalf');
 if(careful)while(S().mk.A.dis<1)await click('aSwirl');
 await click('aNeck');
 const DAVG={0.6:0.055,0.4:0.04,0.3:0.029};
 const fill=async(get,sev,drop,stop,win)=>{while(get()<-win*0.6)await click(sev);
  if(careful)while(get()<-DAVG[win]/2)await click(drop);else{await click(drop);await click(drop)}
  await click(stop)};
 await fill(()=>S().mk.A.off,'aSev','aDrop','aStop',0.6);
 if(!S().mk.A.stop){/* crystals dissolved and the level dropped: top up (careful) or not (sloppy) */if(careful)await fill(()=>S().mk.A.off,'aSev','aDrop','aStop',0.6);else await click('aStop')}
 for(let i=0;i<(careful?2:1);i++)await click('aInv5');await click('aStore');
 /* B, C, D */
 const plan={B:[25,50],C:[5,25],D:[2,25]},PW={25:0.2,5:0.07,2:0.035},FW={50:0.4,25:0.3};
 for(const k of ['B','C','D']){const o=()=>S().mk[k];
  await click(document.querySelector(`[data-pip="${careful?plan[k][0]:2}"]`));await click(document.querySelector(`[data-fl="${plan[k][1]}"]`));await click('gGet');
  if(!careful&&!o().gotGlass){await click(document.querySelector(`[data-pip="${plan[k][0]}"]`));await click('gGet')}
  if(careful){await click('pRinse');await click('pRinse')}
  await click('pDraw');const w=PW[plan[k][0]];while(o().poff>w*0.6)await click('pLot');
  if(careful)while(o().poff>w*0.1)await click('pTiny');
  if(o().ps==='empty'){await click('pDraw');while(o().poff>w*0.6)await click('pLot')}
  await click('pSet');await click(careful?'pDrain':'pBlow');await click('dNeck');
  await fill(()=>o().off,'dSev','dDrop','dStop',FW[plan[k][1]]);
  for(let i=0;i<(careful?2:1);i++)await click('dInv5');await click('dDone')}
 if(!['A','B','C','D'].every(k=>S().mk[k].done))throw new Error('standards not done');
 L.S.station='dens';L.render();await tick();
 /* weigh 10.00 mL */
 await click('nTare');await click('nOn');$('nRec').value=read();await click('nRecB');
 for(let i=1;i<7;i++){const row=['E','W','A','B','C','D','U'][i];
  for(let r=0;r<(careful?3:1);r++)await click('nRinse');
  if(row==='U'){const u=$('unkId');u.value=String(S().unk);u.dispatchEvent(new Event('change'))}
  await click('nPour');const f=()=>S().dn.f;
  while(f().off<-0.06)await click('nSev');
  if(careful){while(f().off<-0.0085)await click('nDrop');if(f().off>0.014)await click('nOut')}else{await click('nDrop')}
  await click('nStop');if(careful)await click('nDry');await click('nOn');$('nRec').value=read();await click('nRecB');
  if(!S().dn.rows[row]||!S().dn.rows[row].recOK)throw new Error('row '+row+' not recorded: '+$('obs').textContent);
  await click('nEmpty')}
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
 return {unk:S().unk,uM:+v.uM,perr:+v.perr,r2:+v.r2,m:+v.m,b:+v.b,tech:techScoreText(),techBad:tech.filter(t=>t.startsWith('⚠️'))};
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

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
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
   $('wRec').value=$('balRead').textContent.replace(' g','');$('wRecB').click();$('wPour').click();$('aRinse').click();$('aRinse').click();$('aHalf').click();while(Exp5b.S.mk.A.dis<1){cap();$('aSwirl').click()}$('aNeck').click()});
  const words=async sel=>js(s=>{const e=document.querySelector(s);return e?e.getAttribute('aria-label'):''},sel);
  const neutral=(lab,where)=>{const m=lab.split(/meniscus/)[1];if(!m)fail(where+': no meniscus words in "'+lab+'"');else if(/\d|✓|good|perfect|right|correct|well done/i.test(m))fail(where+': meniscus words give a number or a verdict: "'+lab+'"')};
  neutral(await words('svg.zoom'),'flask zoom');neutral(await words('#scene'),'flask scene');
  await A.keyFocus('#aDrop',{same:true});await A.keyFocus('#aSev',{same:true});
  const sr2=await js(()=>new Promise(r=>setTimeout(()=>r((document.getElementById('sr')||{}).textContent||''),200)));if(!/meniscus/.test(sr2))fail('a drop did not announce the meniscus: "'+sr2+'"');
  for(let i=0;i<3;i++)await A.sceneAfterTap('#aDrop');
  await A.reflow('flask bench');
  /* finish A, then the solution B pipet close-up */
  await js(()=>{const $=id=>document.getElementById(id),A=()=>Exp5b.S.mk.A;let n=0;while(A().off<-0.02&&$('aDrop')&&++n<400)$('aDrop').click();if($('aDump'))$('aDump').click();
   if($('aStop')){$('aStop').click();if($('aStop')){n=0;while(A().off<-0.02&&$('aDrop')&&++n<400)$('aDrop').click();$('aStop').click()}}});
  const okA=await js(()=>!!document.getElementById('aInv5'));
  if(okA){await clickAll(['aInv5','aInv5','aStore','[data-pip="25"]','[data-fl="50"]','gGet','pRinse','pRinse','pDraw']);
   neutral(await words('svg.pipzoom'),'pipet close-up');await A.keyFocus('#pTiny',{same:true});await A.sceneAfterTap('#pLot');await A.reflow('pipet bench')}
  else fail('could not get solution A stoppered for the pipet test');
  console.log(`a11y: keyboard focus, live region, meniscus words, 320 px + text spacing, phone picture after taps${fails===f0?' OK':': see FAIL lines'}`)}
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
 const pe=runs.map(r=>r.perr).sort((a,b)=>a-b),r2=runs.map(r=>r.r2);
 console.log('careful % error:',pe.join(', '),'| R²:',r2.map(x=>x.toFixed(4)).join(', '));
 if(runs.some(r=>Math.abs(r.perr)>10))fail('a careful robot was off by more than 10 %');
 if(runs.some(r=>r.r2<0.995))fail('a careful robot got R² below 0.995');
 if(new Set(runs.map(r=>r.uM)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 /* 4. sloppy robot */
 await fresh(2);const s=await robot(page,'sloppy');console.log('sloppy:',s.perr+' % error,',s.techBad.length+' habits flagged');
 if(s.techBad.length<5)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 5b check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
