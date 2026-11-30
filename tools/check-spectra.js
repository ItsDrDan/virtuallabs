#!/usr/bin/env node
/* Exp 8a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station (and the lamp bench, the sketch and the lamp list) must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band and inside MyOpenMath's data windows; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-spectra.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','spectra','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode,stopAt){return page.evaluate(async([mode,stopAt])=>{
 const L=window.Exp8a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+L.S.station+' '+L.S.cur+': '+($('obs')||{}).textContent);e.click();await tick()};
 const S=()=>L.S,careful=mode==='careful',q=s=>document.querySelector(s);
 const opt=async t=>{const b=[...document.querySelectorAll('[data-op]')].find(x=>x.textContent.includes(t));if(!b)throw new Error('no option "'+t+'" at '+L.S.station+' '+L.S.cur+': '+$('station').textContent.slice(0,200));await click(b)};
 const go=async(st,cur)=>{L.S.station=st;if(cur!==undefined)L.S.cur=cur;L.render();await tick()};
 /* pre-lab */
 const P=S().pre.v;for(const s of ['[data-p1="0"]','[data-p1="1"]','[data-p2="0"]','[data-p2="2"]','[data-p2="3"]'])await click(q(s));
 const pu=$('prePur');pu.value='The purpose of Exp 8a is to analyze the light emitted by elements and to determine the Rydberg constant using a simple spectroscope and a calibration graph.';pu.dispatchEvent(new Event('input'));await tick();
 await click(q('[data-pc=pur]'));
 $('pre_haz').value='true';await click(q('[data-pc=haz]'));$('pre_r2').value='1';await click(q('[data-pc=r2]'));
 for(const k of ['wl','fr']){['Red','Blue-Green','Violet'].forEach((c,i)=>{$('pre_'+k+i).value=c});await click(q(`[data-pc=${k}]`))}
 await click(q(`[data-pen="${P.en}"]`));await click(q('[data-pc=en]'));await click(q('[data-psp="3"]'));await click(q('[data-pc=sp]'));await click(q(`[data-ptr="${P.tr}"]`));await click(q('[data-pc=tr]'));
 if(!['pur','haz','r2','wl','fr','en','sp','tr'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* one lamp */
 const E=()=>S().env;
 async function doLamp(id){const l=()=>S().lamps[id];
  if(!careful&&id==='Hg')await opt('Straighten the glowing tube');
  await opt('Switch on the power supply');
  if(!l().lt){if(careful||id!=='He')await opt(careful?'Turn off the room lights':'Leave the room lights on');else await opt('Leave the room lights on')}
  while(l().aim!==0)await click(l().aim>0?'aL':'aR');
  /* Batch 1: aiming is the student's call; the page must not say which way the slit points or that it is "on the brightest part" */
  const seen=[$('aimLive').textContent,($('obs')||{}).textContent||'',document.querySelector('#scene svg').getAttribute('aria-label')].join(' ');
  if(/\b(left|right)\b of the|brightest part of the tube|centered|a little off/i.test(seen))throw new Error('aiming text gives the answer: '+seen);
  if(!careful&&id==='N')await click('aR');   /* the sloppy robot stops one notch off */
  await click('aOK');
  if(!careful&&id==='H'){await opt('Turn the spectroscope');while(l().aim!==0)await click(l().aim>0?'aL':'aR');await click('aOK')}
  await opt('Hold the spectroscope still');
  const rows=window.Exp8a.S.lamps&&L.S.lamps[id];void rows;
  const d={Hg:['v','b','g','y'],H:['v','bg','r'],He:['v','b','bg','g','o'],Ne:['gL','gH','oL','oH','rL','rH'],N:[],air:[]}[id];
  for(const k of d){let pk=L.rowPeak(E(),id,k,L.optsFor(id));
   if(!pk){/* faint line washed out by the room lights: turn them off */await click('ltT');pk=L.rowPeak(E(),id,k,L.optsFor(id));if(!pk)throw new Error('no peak '+id+' '+k)}
   let u=Math.round(L.uOf(pk.s,E().rev));if(!careful)u+=(k.length%2?2:-2);
   l().u=Math.max(0,Math.min(340,u));L.render();await tick();
   await click(q(`[data-row="${k}"]`));
   const hv=L.scaleAt(l().u,E().rev);
   if(!careful&&E().rev&&id==='Hg'&&k==='v'){$('rdIn').value=String(Math.round(1100-hv));await click('rdRec')}
   if(!careful&&id==='H'&&k==='v'){const f=L.rowPeak(E(),id,'v',{...L.optsFor(id),thr:0.04});void f}
   if(/centered|a little off|Move to its/i.test(($('hairSt')||{}).textContent||''))throw new Error('hairline text gives a verdict: '+$('hairSt').textContent);
   $('rdIn').value=String(Math.round(hv));await click('rdRec');
   if(!l().rec[k])throw new Error(`row ${id} ${k} not recorded: `+($('rdMsg')||{}).textContent)}
  if(LAMPS_BAND[id]){const sv=$('skSvg');const marks=[[405,'violet'],[427,'violet'],[441,'blue'],[590,'orange'],[607,'orange'],[633,'red'],[655,'red']];
   for(const [v,c] of marks){await click(q(`[data-pen="${c}"]`));const s=$('skSvg'),r=s.getBoundingClientRect(),x=14+(v-380)*332/340;
    s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+x/360*r.width,clientY:r.top+r.height/3}));await tick()}
   const ta=$('obsTa');ta.value=id==='N'?'Nitrogen shows fuzzy bands of many close lines in the violet and blue and again in the orange and red, with almost nothing in the green.':'Air looks the same as nitrogen with the same bands, but it is dimmer and has a few extra faint lines in the red.';ta.dispatchEvent(new Event('input'));await tick();void sv}
  return l()}
 const LAMPS_BAND={N:1,air:1};
 await go('hg');await doLamp('Hg');
 for(const k of ['v','b','g','y']){$('k_'+k).value={v:'404.7',b:'435.8',g:'546.1',y:'579.0'}[k];await click(q(`[data-kc="${k}"]`))}
 if(stopAt==='hg')return null;
 for(const id of ['H','He','Ne','N','air']){await go('lamps',id);await doLamp(id)}
 await go('lamps',null);
 /* graph */
 await go('graph');
 if(!careful){await click(q('[data-gx="meas"]'));await click(q('[data-gt="Line"]'));await click('gIns');await click('gIns');await click(q('[data-gt="XY Scatter"]'));await click('gIns')}
 await click(q('[data-gx="known"]'));await click(q('[data-gt="XY Scatter"]'));await click('gIns');await click('gTrend');await click('gEq');await click('gR2');
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+' on '+L.S.station+': '+$('station').textContent.slice(0,300));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(q(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const k of ['m','b','r2'])await typeKey(k);
 await go('calc');for(const k of ['H_v','H_bg','H_r','R_v','R_bg','R_r','Ravg','perr','He_v','He_b','He_bg','He_g','He_o','Ne_gL','Ne_gH','Ne_oL','Ne_oH','Ne_rL','Ne_rH'])await typeKey(k);
 await go('disc');await typeKey('dq');
 const v=S().calc.v,ans=['Helium has two electrons, so it has more energy levels and more possible transitions than hydrogen.','Both show the same bands, but air is dimmer with a few extra lines because air is mostly nitrogen.','No, this line is outside the visible range of 400 to 700 nm, so a standard spectroscope cannot show it.',
  `I used a spectroscope calibrated with mercury. My corrected hydrogen wavelengths were ${v.H_v}, ${v.H_bg} and ${v.H_r} nm, and my Rydberg constant was ${v.Ravg} with ${v.perr} % error.`];
 for(let i=0;i<4;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}const w=$('work');w.value='1/λ = RH(1/nf² − 1/ni²), then λ × 10⁹';w.dispatchEvent(new Event('input'));
 await go('report');
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 const reads={};for(const id of ['Hg','H','He','Ne'])for(const [k,r] of Object.entries(S().lamps[id].rec))reads[id+'.'+k]=+r.raw;
 return {rev:E().rev,m:+v.m,b:+v.b,r2:+v.r2,Ravg:+v.Ravg,perr:+v.perr,H:[+v.H_v,+v.H_bg,+v.H_r],reads,disc:S().station==='report',techBad:tech.filter(t=>t.startsWith('⚠️'))};
},[mode,stopAt||''])}

const MOMC={Hg:{v:420,b:450,g:545,y:580},H:{v:435,bg:485,r:655},He:{v:450,b:473,bg:493,g:503,o:590},Ne:{gH:540,oH:620,rH:690,gL:520,oL:580,rL:610}};
(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async q=>{await page.goto(URL+'?reset=1'+(q||''));await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1'+(q||''));await page.addScriptTag({path:axePath})};
 const axeHere=async label=>{await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{document.querySelectorAll('details').forEach(d=>d.open=true);const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${label}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${label} scrolls sideways at 375 px (${wide} px)`)};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 2. mid-way views: the pre-lab, the lamp bench in each step, the reading step, the sketch */
 await axeHere('pre-lab');
 await page.evaluate(()=>{const X=Exp8a;X.S.pre.ok=Object.fromEntries(['pur','haz','r2','wl','fr','en','sp','tr'].map(k=>[k,true]));X.S.pre.purpose='The purpose is to determine the Rydberg constant from the light emitted using a spectroscope and a graph.';X.S.station='hg';X.render()});
 await axeHere('mercury bench, step 1');
 await page.evaluate(()=>{const X=Exp8a,l=X.S.lamps.Hg;l.on=1;l.lt='off';X.S.lights='off';X.render()});await axeHere('aiming');
 await page.evaluate(()=>{const X=Exp8a,l=X.S.lamps.Hg;l.aim=0;l.aimed=1;l.look=1;X.render()});await axeHere('reading the scale');
 await page.evaluate(()=>{const X=Exp8a,l=X.S.lamps.N;l.on=1;l.lt='off';l.aim=0;l.aimed=1;l.look=1;X.S.lamps.Hg.rec={v:{raw:'400'},b:{raw:'440'},g:{raw:'540'},y:{raw:'580'}};X.S.known.ok={v:1,b:1,g:1,y:1};X.S.station='lamps';X.S.cur='N';X.render()});await axeHere('nitrogen sketch');
 await page.evaluate(()=>{const X=Exp8a;X.S.cur=null;X.render()});await axeHere('lamp list');
 /* 3. a whole careful lab, then axe on every station */
 await fresh();const r0=await robot(page,'careful');
 for(const s of ['pre','hg','lamps','graph','calc','disc','report']){await page.evaluate(s=>{Exp8a.S.station=s;Exp8a.S.cur=null;Exp8a.render()},s);await axeHere(s)}
 console.log('axe + 375 px: checked 7 stations and 6 bench views');
 /* 4. careful robots (both scale directions) */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh('&rev='+(i%2));runs.push(await robot(page,'careful'))}
 console.log('careful % error:',runs.map(r=>r.perr).join(', '),'| R²:',runs.map(r=>r.r2.toFixed(4)).join(', '),'| slope:',runs.map(r=>r.m.toFixed(3)).join(', '),'| b:',runs.map(r=>r.b.toFixed(1)).join(', '));
 console.log('careful H corrected:',runs.map(r=>r.H.join('/')).join('  '));
 if(runs.some(r=>Math.abs(r.perr)>2.5))fail('a careful robot was off by more than 2.5 %');
 if(runs.some(r=>r.r2<0.995))fail('a careful robot got R² below 0.995');
 if(new Set(runs.map(r=>r.perr)).size<Math.min(3,runs.length))fail('careful robots all got the same % error (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '));
  for(const [k,v] of Object.entries(r.reads)){const [id,row]=k.split('.'),c=MOMC[id][row],t=id==='Ne'&&/L$/.test(row)?50:30;if(Math.abs(v-c)>t)fail(`careful reading ${k} = ${v} is outside MyOpenMath's ${c} ± ${t}`)}});
 /* 5. sloppy robot (reversed scale, so the backward reading shows up) */
 await fresh('&rev=1');const s=await robot(page,'sloppy');console.log('sloppy:',s.perr+' % error,',s.techBad.length+' habits flagged: '+s.techBad.join(' / '));
 if(s.techBad.length<5)fail('sloppy robot only flagged '+s.techBad.length+' habits');
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 8a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
