#!/usr/bin/env node
/* Exp 1a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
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
 const L=window.Exp1a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0)),q=s=>document.querySelector(s);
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
   await type('uRd',b().lvl.toFixed(2),'uRdB');if(dv().step!=='deliver')throw new Error('buret initial not taken: '+$('obs').textContent);
   const target=dv().init+10;while(b().lvl<target-1.3)await click('uMl');while(b().lvl<target-0.03&&guard++<80)await click('uDrop');
   if(careful&&b().hang>0)await click('uTouch');await eyeUp();await type('uRd',b().lvl.toFixed(2),'uRdB');if(V().phase!=='weigh')throw new Error('buret final not taken: '+$('obs').textContent)}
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

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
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
 await fresh();const s=await robot(page,'sloppy');console.log('sloppy: % error G',f(s.err.G),'P',f(s.err.P),'B',f(s.err.B),'K',f(s.err.K),'·',s.techBad.length+' habits flagged: '+s.techBad.join(' / '));
 if(s.techBad.length<5)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 1a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
