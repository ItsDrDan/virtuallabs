#!/usr/bin/env node
/* Exp 7b check: a robot student taps through the whole Hess's law lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station (and the balance / weighing views) must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band (C cal, three ΔH values, % error); a sloppy robot must get flagged.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-hess.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','hess','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode,axeAt){return page.evaluate(async([mode,axeAt])=>{
 const L=window.Exp7b,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful',views=[];let pastPeakRefused=false;
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+' / '+($('obs')||{}).textContent);if(e.disabled)throw new Error('disabled '+id);e.click();await tick()};
 const snap=async name=>{if(!axeAt)return;const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
  views.push([name,r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')),document.documentElement.scrollWidth])};
 const th=()=>$('thRead').querySelector('span').textContent.replace('🌡️','').replace('°C','').trim();
 const typeRec=async(box,btn,val)=>{$(box).value=val;await click(btn)};
 const recT=async()=>{await typeRec('tRec','tRecB',th())};
 const recM=async()=>{await typeRec('mRec','mRecB',$('balRead').textContent.replace(' g','').trim())};
 const R=()=>L.curRun();
 /* pre-lab (the six MOM questions) */
 const v=S().pre.v;document.querySelector('input[name=pre_p1][value="0"]').checked=true;[0,1,3].forEach(k=>document.querySelector(`[data-p2="${k}"]`).checked=true);
 const pu=$('prePur');pu.value='The purpose of Exp 7b is to test the accuracy of Hess’s law using calorimetry, by measuring the energy change of the complete reaction and of two individual reactions that add up to it.';pu.dispatchEvent(new Event('input'));
 await click(document.querySelector('[data-pc=pur]'));
 const hz=$('preHaz');hz.value='Aqueous ammonia can burn skin and eyes and the fumes irritate the lungs, so wear goggles, avoid skin contact, wash if any spills on you and keep the bottle covered.';hz.dispatchEvent(new Event('input'));await click(document.querySelector('[data-pc=haz]'));
 for(const q of ['hot','lid']){document.querySelector(`input[name=pre_${q}][value="0"]`).checked=true;await click(document.querySelector(`[data-pc=${q}]`))}
 $('pre_cs').value='3.82';await click(document.querySelector('[data-pc=cs]'));
 ['t0','t1','t2'].forEach(k=>$('pre_'+k).value=String(v.dir));await click(document.querySelector('[data-pc=tmp]'));
 if(!['pur','haz','hot','cs','tmp','lid'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* watch for the highest temperature: only the reading showing now can be recorded, so stop once the reading has not gone up for two 5-s steps */
 const peak=async()=>{let prev=+th(),rose=false,flat=0;const start=prev;
  for(let i=0;i<90;i++){await click('w5');const t=+th();if(t>start+0.5)rose=true;if(t<=prev)flat++;else flat=0;if(rose&&flat>=2&&R().s<0.02)break;prev=t}
  return +th()};
 /* after mixing and before Tf is recorded, the graph must not show the trace after mixing (the student watches the thermometer) */
 const graphHidden=()=>{const tip=[...document.querySelectorAll('#station .panel .tip')].some(p=>/watch the thermometer itself/.test(p.textContent));
  if(!tip)throw new Error('live graph after mixing is showing before Tf is recorded ('+R().k+')')};
 const weigh=async()=>{await click('toBal');if(careful){if(S().runs[R().k].lid||R().lid)await click('lidOff');if($('dry'))await click('dry')}await snap('balance');await recM()};
 /* ---- station 1: heat capacity ---- */
 await click('toBal');await recM();await click('toPlate');await click('addCold');
 await click('toBal');if(careful&&$('dry'))await click('dry');await recM();await click('toPlate');
 if(careful)await click('stirOn');await click('lidOn');await click('thCup');if(careful){await click('w30');await click('w30')}else await click('w5');await recT();
 await click('fillCool');await click('heat');while(R().side.T<39)await click('heat');await click('pour3');await click('thSide');
 if(careful){for(let i=0;i<4;i++)await click('w5')}else await click('w5');await recT();
 if(careful){await click('thCool');await click('w5')}await click('thCup');await click('lidOff');await click('pourWarm');if(careful)await click('lidOn');
 if(careful){const mx=await peak();graphHidden();$('tRec').value=mx.toFixed(1);await click('tRecB')}else{await click('w5');await click('w5');await recT()}
 if(!R().rec.Tf)throw new Error('cal Tf not recorded: '+$('obs').textContent);
 await weigh();await click('empty');if(!S().runs.cal.done)throw new Error('cal not done');
 /* ---- reactions ---- */
 const rxn=async k=>{const r=()=>S().runs[k];
  if(k==='comp'){await click('addN');await click('addW')}else if(k==='s1')await click('addW');else await click('addN');
  if(careful)await click('stirOn');await click('lidOn');await click('thCup');if(careful){for(let i=0;i<4;i++)await click('w30')}else await click('w5');await recT();
  if(k!=='s2'){await click('wpOn');if(careful)await click('wpTare');await snap('weighing');
   const rd=()=>+$('anaRead').textContent.replace(' g','').replace('−','-');const t2=careful?2.85:2.6,t3=careful?2.95:2.75;
   while(rd()<2.0)await click('sc1');while(rd()<t2)await click('sc2');while(rd()<t3)await click('sc3');while(rd()>3.25)await click('scOut');
   await typeRec('sRec','sRecB',$('anaRead').textContent.replace(' g','').trim());if(!r().rec.mS)throw new Error(k+' mS not recorded: '+$('obs').textContent);
   await click('lidOff');await click('addSalt');if(careful){while($('tap'))await click('tap')}}
  else{await click('thSide');await click('w5');await click('w5');
   if(careful){const ti=+r().rec.Ti;let g=0;while(+th()>ti+0.15&&g++<60){await click('bath');await click('w5')}while(+th()<ti-0.1&&g++<90)await click('w5');await click('thCup');await click('w5')}else await click('thCup');
   await click('lidOff');await click('pourS1')}
  if(careful)await click('lidOn');
  if(careful){const mx=await peak();graphHidden();$('tRec').value=mx.toFixed(1);await click('tRecB')}
  else{for(let i=0;i<4;i++)await click('w5');
   if(k==='comp'){/* wait long past the peak, then try to write down the peak seen earlier: it must be refused */
    const pk=()=>Math.max(...L.sinceAdd(R()).map(p=>p[1]));for(let i=0;i<60&&+th()>pk()-0.25;i++)await click('w30');const top=pk();
    if(+th()<top-0.05){$('tRec').value=top.toFixed(1);await click('tRecB');if(r().rec.Tf)throw new Error('a past peak ('+top+') was accepted while the display showed '+th());
     if(!/earlier/.test($('obs').textContent))throw new Error('no reason given for refusing the past peak: '+$('obs').textContent);pastPeakRefused=true}}
   await recT()}
  if(!r().rec.Tf)throw new Error(k+' Tf not recorded: '+$('obs').textContent);
  await weigh();if(!r().rec.mT)throw new Error(k+' mT not recorded: '+$('obs').textContent);
  if(k==='s1')await click('save');else{if(!careful)await click('wasteSink');await click('wasteAq')}
  if(!r().done)throw new Error(k+' not done')};
 await click(document.querySelector('[data-m=comp]'));await rxn('comp');
 await click(document.querySelector('[data-m=steps]'));await snap('steps');await rxn('s1');await click(document.querySelector('[data-run=s2]'));await rxn('s2');
 /* ---- calculations: type the right numbers (rounded as the lab asks) ---- */
 L.S.station='calc';L.render();await tick();
 for(const k of L.CALC_KEYS){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));
  if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 const c=S().calc.v;
 L.S.station='disc';L.render();await tick();
 const ans=[`Hess's law says the sum of the steps should equal the complete reaction. My steps added to ${c.sum} kJ/mol and the complete reaction was ${c.compdH} kJ/mol, a ${c.perr} % error. Heat lost to the surroundings made my values less negative.`,
  `I found the heat capacity of the calorimeter with warm and cold water. Complete ${c.compdH}, Step 1 ${c.s1dH} and Step 2 ${c.s2dH} kJ/mol; all were exothermic. Percent error ${c.perr} %.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {pastPeakRefused,rec:{cal:S().runs.cal.rec,comp:S().runs.comp.rec,s1:S().runs.s1.rec,s2:S().runs.s2.rec},Ccal:+c.Ccal,dHc:+c.compdH,dH1:+c.s1dH,dH2:+c.s2dH,perr:+c.perr,techBad:tech.filter(t=>t.startsWith('⚠️')),views,
  dT:{cal:+c.cdT,comp:+c.compdT,s1:+c.s1dT,s2:+c.s2dT}};
},[mode,axeAt])}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 2. axe on the pre-lab, then a careful run that also checks the balance and weighing views */
 const pre=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id)});if(pre.length)fail('axe on pre-lab: '+pre.join(', '));
 const r0=await robot(page,'careful',true);
 r0.views.forEach(([n,v,w])=>{if(v.length)fail(`axe on ${n}: ${v.join('; ')}`);if(w>376)fail(`${n} scrolls sideways (${w} px)`)});
 for(const s of ['cal','comp','steps','calc','disc','report']){
  await page.evaluate(s=>{Exp7b.S.station=s;Exp7b.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)}
 console.log('axe + 375 px: checked 6 stations + '+r0.views.length+' bench views');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful',false))}
 const col=k=>runs.map(r=>r[k]);
 console.log('careful C cal (kJ/°C):',col('Ccal').join(', '));
 console.log('careful ΔH complete:',col('dHc').join(', '),'| step 1:',col('dH1').join(', '),'| step 2:',col('dH2').join(', '));
 console.log('careful % error:',col('perr').join(', '),'| ΔT complete:',runs.map(r=>r.dT.comp).join(', '));
 runs.forEach(r=>{if(!(r.Ccal>0&&r.Ccal<0.06))fail('careful C cal out of band '+r.Ccal);if(!(r.dHc<-140&&r.dHc>-175))fail('careful ΔH complete out of band '+r.dHc);
  if(!(r.dH1<-55&&r.dH1>-78))fail('careful ΔH1 out of band '+r.dH1);if(!(r.dH2<-80&&r.dH2>-98))fail('careful ΔH2 out of band '+r.dH2);if(Math.abs(r.perr)>10)fail('careful % error over 10 % '+r.perr);
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 /* every careful number fits MyOpenMath's Data windows (1347585) */
 runs.forEach((r,i)=>{const R=r.rec,n=k=>+k,mE=n(R.cal.mE),bad=[];const w=(lab,x,lo,hi)=>{if(!(x>=lo&&x<=hi))bad.push(`${lab} ${x} not in ${lo}–${hi}`)};
  w('empty cal',mE,0,16);w('cal+cold',n(R.cal.mC),mE+35,mE+45);w('Tc',n(R.cal.Tc),17,29);w('Tw',n(R.cal.Tw),35,75);w('Tmix',n(R.cal.Tf),20,60);w('final mass',n(R.cal.mM),n(R.cal.mC)+25,n(R.cal.mC)+55);
  w('comp Ti',n(R.comp.Ti),6,40);w('comp CuSO4',n(R.comp.mS),2.7,3.3);w('comp Tf',n(R.comp.Tf),27,59);w('comp mass',n(R.comp.mT),mE+75,mE+95);
  w('s1 Ti',n(R.s1.Ti),18,28);w('s1 CuSO4',n(R.s1.mS),2.7,3.3);w('s1 Tf',n(R.s1.Tf),25,35);w('s1 mass',n(R.s1.mT),mE+35,mE+65);
  w('s2 Ti',n(R.s2.Ti),18,28);w('s2 Tf',n(R.s2.Tf),24,36);w('s2 mass',n(R.s2.mT),mE+75,mE+105);
  if(bad.length)fail(`careful run ${i+1} outside MOM windows: ${bad.join('; ')}`)});
 if(new Set(col('dHc')).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 /* 4. sloppy robot */
 await fresh();const s=await robot(page,'sloppy',false);console.log('sloppy: C cal',s.Ccal,'ΔH',s.dHc,s.dH1,s.dH2,'→',s.perr+' % error,',s.techBad.length+' habits flagged:',s.techBad.join(' / '));
 if(s.techBad.length<7)fail('sloppy robot only flagged '+s.techBad.length+' habits');
 if(!s.pastPeakRefused)fail('the sloppy robot could not test recording a past peak (the reading never fell)');
 if(!s.techBad.some(t=>/below the highest/.test(t)))fail('recording long after the peak was not flagged');
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 7b check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
