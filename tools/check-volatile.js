#!/usr/bin/env node
/* Exp 6a check: a robot student taps through the whole volatile-liquid (Dumas) lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station and the bench views (heat, cool, balance) must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - no giveaway: while the flask is in the bath the clock runs at one steady speed (no slow-down near the last drop),
     there is no "in the flask" pill or "slow motion" text on screen, and the picture's accessible name carries only a
     neutral description of the liquid (careful robots judge "all gone" from that description, as a blind student would),
   - careful robots must land within ±10 % of the accepted molar mass with no technique notes,
   - a sloppy robot (thermometer on the bottom, no stirring, big foil skirt, 2 pipets, shallow clamp, temperature read early,
     flask pulled out with liquid left, short cooling, wet outside) must get flagged and land further off.
   Run from github/:  ~/.local/node/bin/node virtuallabs/tools/check-volatile.js [careful runs]
   (or ~/.local/node/bin/node run-checks.js virtuallabs) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','volatile','index.html');
const RUNS=+(process.argv[2]||4);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode,axeAt){return page.evaluate(async([mode,axeAt])=>{
 const L=window.Exp6a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful',views=[],speeds=[],giveaways=[];
 const q=sel=>document.querySelector(sel);
 const click=async el=>{const e=typeof el==='string'?($(el)||q(el)):el;if(!e)throw new Error('no button '+el+' at '+S().station);if(e.disabled)throw new Error('disabled '+el);e.click();await tick()};
 const snap=async name=>{if(!axeAt)return;const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
  views.push([name,r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')),document.documentElement.scrollWidth])};
 const sceneName=()=>{const sv=q('#sceneSvg svg');return sv?sv.getAttribute('aria-label'):''};
 const lookForGiveaways=()=>{const st=$('station').cloneNode(true);st.querySelectorAll('#liqObs,svg').forEach(x=>x.remove());const tx=st.textContent;
  if(/slow motion|watch closely|all vapor/i.test(tx))giveaways.push('station text: '+tx.match(/slow motion|watch closely|all vapor/i)[0]);
  if(q('#station .pill.liq'))giveaways.push('liquid pill on screen');
  const cap=$('pvCap');if(cap&&/take it out|now!/i.test(cap.textContent))giveaways.push('particle caption: '+cap.textContent)};
 /* real time is replaced by calls to the lab's own clock step (dt = real seconds) */
 const run=async(sec,dt=1)=>{for(let x=0;x<sec;x+=dt)L.clockStep(dt);await tick()};
 const weigh=async()=>{if(careful){await click('bZero');if($('bDoors')&&L.BAL.doors!=='closed')await click('bDoors')}
  await click('bPan');for(let k=0;k<12;k++)L.balTick();$("balRec").value=L.balText();await click('bRec')};
 /* ---- station 1: set up ---- */
 await click('[data-heat=plate]');await click(careful?'[data-therm=ok]':'[data-therm=bottom]');await click(careful?'[data-stir=on]':'[data-stir=off]');
 await click('plateBtn');
 $('pRec').value=S().env.P.toFixed(2);await click('pBtn');
 await click(careful?'[data-foil=cap]':'[data-foil=skirt]');
 await weigh();if(!S().empty_OK)throw new Error('empty flask not recorded: '+($('balFb')||{}).textContent);
 await click(`[data-unk=${S().unk}]`);await snap('setup');
 if(!q('[data-go=trials]'))throw new Error('setup not done');await click('[data-go=trials]');
 /* ---- station 2: four trials ---- */
 const notes=[];
 for(let i=0;i<4;i++){
  if($('hole'))await click('hole');
  const want=careful?5:2;for(let k=0;k<want;k++)await click('pump');await click('addDone');if(L.curTrial().step==='add')await click('addDone');
  await click(careful?'[data-depth=good]':'[data-depth=low]');
  let g=0;while((L.thermoRead())<86&&g++<400)await run(4);await click('lower');if(L.curTrial().step!=='heat')throw new Error('flask not lowered: '+($('lowFb')||{}).textContent);
  if(i===0)await snap('heat');
  const t=()=>L.curTrial();let steps=0,c0=null;
  while(t().step==='heat'&&steps++<6000){
   const before=S().clock;L.clockStep(0.25);speeds.push(+((S().clock-before)/0.25).toFixed(3));
   if(steps%40===0){await tick();lookForGiveaways()}
   const name=sceneName(),obs=($('liqObs')||{}).textContent||'';
   if(!/In the flask: /.test(name))throw new Error('picture has no liquid description: '+name);
   if(c0==null)c0=name;
   if(!t().Trec){const early=!careful&&/liquid/.test(obs),late=careful&&/one small drop|a few drops/.test(obs);
    if(early||late){await tick();$('tRec').value=$('thermo2').textContent.replace(' °C','');await click('tBtn');if(!t().Trec)throw new Error('temperature not recorded: '+$('heatFb').textContent)}}
   if(careful&&/no liquid visible/.test(obs)&&t().Trec){await click('remove');break}
   if(!careful&&/a small puddle|a few drops|one small drop/.test(obs)&&t().Trec){await click('remove');break}}
  if(t().step!=='cool')throw new Error('flask never removed (trial '+(i+1)+')');
  if(i===0)await snap('cool');
  await click(careful?'[data-cool="120"]':'[data-cool="30"]');if(careful){$('dry').checked=true;$('dry').dispatchEvent(new Event('change'))}
  await click('toBal');if(i===0)await snap('balance');
  await weigh();if(t().step!=='done')throw new Error('trial mass not recorded: '+($('balFb')||{}).textContent);
  notes.push(...t().notes);
  if($('nextT'))await click('nextT')}
 if(!q('[data-go=water]'))throw new Error('trials not done');await click('[data-go=water]');
 /* ---- station 3: flask volume ---- */
 await click('[data-waste=halo]');await click('[data-fill=brim]');
 $('lid').checked=true;$('lid').dispatchEvent(new Event('change'));await tick();
 if($('wdry')&&careful){$('wdry').checked=true;$('wdry').dispatchEvent(new Event('change'))}
 await click('[data-bal=top]');await weigh();if(!S().water.recOK)throw new Error('water mass not recorded: '+($('balFb')||{}).textContent);
 await click('[data-plate=bench]');await snap('water');
 /* ---- station 4: calculations (the robot types the right numbers for its own data) ---- */
 S().station='calc';L.render();await tick();
 for(const k of L.CALC_KEYS()){let e=$('c_'+k);if(!e){L.render();await tick();e=$('c_'+k)}if(!e)throw new Error('no box c_'+k);
  e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(q(`[data-ck="${k}"]`));
  if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 const v=S().calc.v;
 return {perr:+v.perr,favg:+v.favg,unk:S().unk,notes,views,giveaways,speeds:[...new Set(speeds)]}
},[mode,axeAt])}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async(u)=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1'+(u?'&u='+u:''));
  await page.evaluate(()=>{const p=document.getElementById('tourpop');if(p)p.remove()});await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 2. a careful run that also checks axe on the bench views, then axe on every station */
 const r0=await robot(page,'careful',true);
 r0.views.forEach(([n,v,w])=>{if(v.length)fail(`axe on ${n}: ${v.join('; ')}`);if(w>376)fail(`${n} scrolls sideways (${w} px)`)});
 for(const s of ['setup','trials','water','calc','disc','report']){
  await page.evaluate(s=>{Exp6a.S.station=s;Exp6a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)}
 console.log('axe + 375 px: checked 6 stations + '+r0.views.length+' bench views');
 /* 3. careful robots, one per unknown at least */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh('ABC'[i%3]);runs.push(await robot(page,'careful',false))}
 console.log('careful % error:',runs.map(r=>r.unk+' '+r.perr).join(', '));
 runs.forEach(r=>{if(Math.abs(r.perr)>10)fail(`careful % error over 10 % (unknown ${r.unk}): ${r.perr}`);
  if(r.notes.length)fail('careful robot got technique notes: '+r.notes.join(' / '));
  if(r.giveaways.length)fail('giveaway on screen: '+[...new Set(r.giveaways)].join(' / '));
  if(r.speeds.length!==1)fail('clock speed changed while the flask was in the bath: '+r.speeds.join(', '))});
 console.log('clock speed in the bath (sim s per real s):',[...new Set(runs.flatMap(r=>r.speeds))].join(', '));
 /* 4. sloppy robot */
 await fresh('A');const s=await robot(page,'sloppy',false);
 console.log('sloppy: unknown',s.unk,'→',s.perr+' % error,',s.notes.length,'notes:',[...new Set(s.notes)].slice(0,6).join(' / '));
 if(s.notes.length<12)fail('sloppy robot only got '+s.notes.length+' technique notes');
 if(!(Math.abs(s.perr)>Math.max(...runs.map(r=>Math.abs(r.perr)))))fail('sloppy robot was not further off than the careful ones ('+s.perr+' %)');
 if(!s.notes.some(n=>/still in the flask/.test(n)))fail('sloppy robot pulled the flask out with liquid but was not flagged');
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 6a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
