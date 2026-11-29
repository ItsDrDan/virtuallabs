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

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async u=>{await page.goto(URL+'?reset=1'+(u?'&u='+u:''));await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1'+(u?'&u='+u:''));await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 2. axe + no sideways scroll on every station, from a finished lab */
 const r0=await robot(page,'careful');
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
