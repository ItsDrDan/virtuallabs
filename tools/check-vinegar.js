#!/usr/bin/env node
/* Exp 5f check: a robot student taps through the whole Vinegar Titration lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band; a sloppy robot must get flagged in the technique summary,
   - no giveaways: no green "go" on bench buttons, no "Flask looks / Pink lasted" gauges, no endpoint verdict after
     Swirl & watch, no eye-position words in the buret reader.
   Modeled on check-citric.js. Run from github/:  ~/.local/node/bin/node virtuallabs/tools/check-vinegar.js [careful runs] */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','vinegar','index.html');
const RUNS=+(process.argv[2]||5);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp5f,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful';
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+': '+(($('obs')||{}).textContent||'').slice(0,160));e.click();await tick()};
 const has=id=>!!$(id);
 const go=async st=>{L.S.station=st;L.render();await tick()};
 const setSel=(id,v)=>{const e=$(id);if(!e)throw new Error('no select '+id);e.value=String(v);e.dispatchEvent(new Event('change'))};
 const noGo=where=>{if(document.querySelector('#station .btn.lab.go'))throw new Error('green go on a bench button at '+where)};
 /* pre-lab: the five MOM questions, answered the right way */
 const P=S().pre;
 setSel('pre_pur0',0);setSel('pre_pur1',0);const pu=$('prePur');pu.value='The purpose of Exp 5f is to determine the percent by mass of acetic acid in vinegar by titrating the vinegar with sodium hydroxide.';pu.dispatchEvent(new Event('input'));await click(document.querySelector('[data-pc=pur]'));
 for(let i=0;i<5;i++)setSel('pre_haz'+i,0);await click(document.querySelector('[data-pc=haz]'));
 $('pre_mass').value=(P.v.vv*1.006).toPrecision(3);await click(document.querySelector('[data-pc=mass]'));
 document.querySelector('input[name=pre_pct][value="0"]').checked=true;await click(document.querySelector('[data-pc=pct]'));
 $('pre_mol').value=((P.v.vf-P.v.vi)/1000*P.v.M).toPrecision(4);await click(document.querySelector('[data-pc=mol]'));
 if(!L.preDone())throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+JSON.stringify(S().pre.fb));
 /* buret */
 noGo('setup');await click('sGog');if(careful){for(let i=0;i<3;i++)await click('sDI');for(let i=0;i<3;i++)await click('sCond')}
 await click('sFill');if(has('sFlush'))await click('sFlush');
 if(S().station!=='setup'||!document.querySelector('[data-go=p1]'))throw new Error('setup not done');
 /* read the buret: careful = until the ring lines look flat, sloppy = wherever the eye starts.
    The reader no longer names the eye position, so the robot "sees" it from the page's eye variable. */
 const readBuret=async which=>{await click('bRead');const dlg=document.querySelector('dialog[open]');
  if(/your eye is|level with|above the liquid|below the liquid/i.test(dlg.textContent))throw new Error('reader names the eye position: '+dlg.textContent.slice(0,200));
  if(careful){for(let k=0;k<4&&!/look flat/.test($('eyeRow').textContent);k++){await click(eye<0?'eyeDn':'eyeUp')}if(eye!==0)throw new Error('ring lines say flat but eye is '+eye)}
  const r=S().bur.r,e=eye;
  $('rd').value=(careful?r:r+e*0.035).toFixed(2);await click('rdRec');
  if(document.querySelector('dialog[open]'))throw new Error(which+' reading refused: '+$('rdMsg').textContent)};
 const titrate=async t=>{
  if(S().bur.r>4)await click('bFill');if(has('bFlush'))await click('bFlush');
  await readBuret('initial');
  if(document.querySelector('#station .gauges')||/pink lasted|flask looks/i.test($('station').textContent))throw new Error('endpoint gauges are back');
  if(careful&&t.part===2&&window.axe&&!window.__axMid){document.querySelectorAll('details').forEach(d=>d.open=true);const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});window.__axMid=r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '));
   if(document.documentElement.scrollWidth>376)window.__axMid.push('scrolls sideways '+document.documentElement.scrollWidth)}
  noGo('buret');
  const eqV=L.eqTotal(t)/S().bur.conc*1000;L.deliver(Math.max(0,eqV-(careful?0.6:0.3)));await tick();L.render();await tick();
  if(careful){for(let k=0;k<80;k++){await click('b1');if(L.look(t).c>0){await click('bW');
    if(/endpoint|lasted|faint pink/i.test($('obs').textContent))throw new Error('Swirl & watch gives the verdict: '+$('obs').textContent);if(L.look(t).c>0)break}}}
  else{for(let k=0;k<12;k++)await click('b1')}
  await readBuret('final');await click('kKeep')};
 /* Part 1 */
 await go('p1');
 for(let n=0;n<4;n++){await click('bNew');const t=L.cur();noGo('balance');
  await click('wPaper');await click('wTare');while(L.balRead(t)<0.11)await click(L.balRead(t)<0.08?'wScoop':'wTap');while(L.balRead(t)>0.13)await click('wLess');
  for(let k=0;k<20&&L.balRead(t)<0.11;k++)await click('wTap');
  $('wRec').value=L.balRead(t).toFixed(4);await click('wRecB');if(!t.w.recOK)throw new Error('mass not recorded: '+$('obs').textContent);
  await click('wPour');noGo('prep');if(careful)await click('fRinse');await click('fWater');if(careful)await click('fSwirl');
  for(let i=0;i<(careful?2:1);i++)await click('fInd');await click('fGo');await titrate(t)}
 if(L.kept(1).length<4)throw new Error('part 1 trials not kept');
 /* Part 2: careful sets the meniscus on the line; sloppy taps "It's on the line" as soon as the vinegar is drawn up */
 await go('p2');
 for(let n=0;n<4;n++){await click('bNew');const t=L.cur();noGo('pipet');
  if(careful&&n===0){await click('pRinse');await click('pRinse')}
  for(let k=0;k<8&&t.pip.state!=='set';k++){if(t.pip.state==='empty')await click('pDraw');
   if(careful){while(t.pip.state==='above'&&t.pip.level>0.03)await click('pLot');while(t.pip.state==='above'&&t.pip.level>0.006)await click('pTiny')}
   if(t.pip.state==='above'){if(/on the line\b(?! ✓)/.test($('obs').textContent))throw new Error('pipet verdict in status: '+$('obs').textContent);await click('pSet')}}
  await click(careful?'pDrain':'pBlow');$('pRec').value='2.000';await click('pRecB');if(!t.pip.recOK)throw new Error('vinegar volume not recorded: '+$('obs').textContent);
  await click('fWater');for(let i=0;i<(careful?2:1);i++)await click('fInd');await click('fGo');await titrate(t)}
 if(L.kept(2).length<4)throw new Error('part 2 trials not kept');
 /* calculations: type the right numbers, rounded the way MOM wants */
 await go('calc');
 for(const k of L.CALC_KEYS()){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+': '+$('station').textContent.slice(-300));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));
  await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 /* discussion: four written answers */
 await go('disc');const v=S().calc.v;
 const ans=['A high result can come from going past the endpoint, so extra NaOH volume was used for the same vinegar.',
  'If the pipet was wet with water the vinegar was diluted, so less acid went in and the percent came out low.',
  'If the buret was not conditioned, water diluted the NaOH, so more volume was needed and the molarity came out low.',
  `I standardized NaOH with oxalic acid and titrated 2-mL vinegar samples. The vinegar was ${v.fa2} ± ${v.fs2} % acetic acid.`];
 for(let i=0;i<4;i++){const t=$('ans'+i);if(!t)throw new Error('no answer box '+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 if(!document.querySelector('[data-go=report]'))throw new Error('discussion not done');
 await go('report');
 const tech=L.techniqueList();
 return {pct:+v.fa2,raw:L.g2().favg,known:L.known(),naoh:L.g1().favg,M:S().env.M,techBad:tech.filter(x=>!x[0]).map(x=>x[1])};
},mode)}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* axe + no sideways scroll on every station (pre-lab first), from a finished lab */
 const ax=async name=>{await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${name}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${name} scrolls sideways at 375 px (${wide} px)`)};
 await ax('prelab');
 const r0=await robot(page,'careful');
 for(const s of ['setup','p1','p2','calc','disc','report']){await page.evaluate(s=>{Exp5f.S.station=s;Exp5f.render()},s);await ax(s)}
 const mid=await page.evaluate(()=>window.__axMid||[]);if(mid.length)fail('axe mid-titration: '+mid.join('; '));
 console.log('axe + 375 px: checked 7 screens + a live titration');
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 console.log('careful % acetic:',runs.map(r=>r.pct).join(', '),'| vs true:',runs.map(r=>((r.raw/r.known-1)*100).toFixed(1)+'%').join(', '));
 console.log('careful NaOH (M):',runs.map(r=>r.naoh.toFixed(4)+' vs '+r.M.toFixed(4)).join(', '));
 runs.forEach(r=>{if(Math.abs(r.raw/r.known-1)>0.04)fail(`careful robot off by ${((r.raw/r.known-1)*100).toFixed(1)} % from the true percent`);
  if(Math.abs(r.naoh/r.M-1)>0.02)fail(`careful NaOH off by ${((r.naoh/r.M-1)*100).toFixed(1)} %`);
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 if(new Set(runs.map(r=>r.pct)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 await fresh();const s=await robot(page,'sloppy');console.log(`sloppy: ${s.pct} % (${((s.raw/s.known-1)*100).toFixed(1)} % from true), ${s.techBad.length} habits flagged: ${s.techBad.join(' / ')}`);
 if(s.techBad.length<6)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(!s.techBad.some(x=>/meniscus set above/.test(x)))fail('sloppy pipet setting above the line was not flagged');
 /* no accuracy floor for the sloppy robot here: in 5f the overshoot in Part 1 (low NaOH molarity) and in Part 2 (more NaOH volume)
    largely cancel, so a sloppy run can land close to the true percent. The technique summary is what must catch it. */
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 5f check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
