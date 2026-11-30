#!/usr/bin/env node
/* Exp 0a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band (FA26 class data: |% difference| median 4.3 % in Trial 1 and 2.2 % in Trial 4,
     pipet mass 9.933–9.971 g), every MyOpenMath range must hold, and a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-techniques.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','techniques','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp0a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0)),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const S=()=>L.S,careful=mode==='careful';
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+' B:'+S().B.st+' D:'+S().D.ph+' P:'+S().P.ph+'/'+S().P.ps+' | '+(($('obs')||{}).textContent||''));e.click();await tick()};
 const f2=v=>(Math.round(v*100)/100).toFixed(2);
 /* read a scale in the dialog: careful = eye level and the true value; sloppy = eye above, and the value it seems to be */
 const readIt=async(btn,kind,r,sloppyEye)=>{await click(btn);const eyeV=careful||!sloppyEye?0:sloppyEye;L.eye=eyeV;$('rd').value=f2(careful||!sloppyEye?r:L.apparent(kind,r));await click('rdRec');await tick();
  const m=$('rdMsg');if($('dlg').open){throw new Error('reading not accepted: '+(m?m.textContent:''))}};
 const hold=async ms=>{const h=$('hold');h.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,button:0}));await wait(ms);h.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,button:0}));await tick()};
 /* ---- station 1: pre-lab ---- */
 const P=S().pre.v;
 document.querySelectorAll('[data-pur]').forEach(x=>x.checked=+x.dataset.pur<2);await click(document.querySelector('[data-pc=pur]'));
 document.querySelector('input[name=pre_err][value="0"]').checked=true;await click(document.querySelector('[data-pc=err]'));
 $('pre_gv').value=P.vol===2?'2.000':P.vol===10?'10.00':'25.00';$('pre_gd').value='2';await click(document.querySelector('[data-pc=glass]'));
 ['6','9','11'].forEach((v,i)=>$('pre_s'+i).value=v);await click(document.querySelector('[data-pc=steps]'));
 document.querySelectorAll('[data-br]').forEach(x=>x.checked=+x.dataset.br<5);await click(document.querySelector('[data-pc=bring]'));
 if(!['pur','err','glass','steps','bring'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* supplies, then the map */
 const SUP=['bur','bc','rs','bk2','bulb','vp','erl','wb','bk50','gc10','bks'];
 if(!careful)await click(document.querySelector('[data-it=gc]'));
 for(const id of SUP)await click(document.querySelector(`[data-it=${id}]`));
 const ids={eye:'eye',ext:'ext',aid:'aid',exit:'door1',bal:'bal',hood:'hood1',drw:'drw',di:'sink1'};
 for(let i=0;i<8;i++){const t=S().map.order.find(x=>!S().map.found.includes(x));if(!careful&&i===0)await click(document.querySelector('[data-rc=b1]'));await click(document.querySelector(`[data-rc=${ids[t]}]`))}
 if(!S().map.found.length||S().map.found.length<8)throw new Error('map not done');
 /* ---- station 2: buret basics ---- */
 await click(document.querySelector('[data-go=buret]'));
 if(!careful){await click('rdC');L.eye=-2;$('rd').value=f2(L.apparent('bur',S().env.cls));await click('rdRec');L.closeDlg()}
 await readIt('rdC','bur',S().env.cls);
 await click('bClamp');
 if(!careful&&!S().B.open)await click('bCock');
 if(!careful)await click('bPour');
 if(S().B.open)await click('bCock');await click('bPour');
 await click(careful?'bFoff':'bFleave');await click(careful?'bFlush':'bNoflush');
 /* 5 single drops with the barely-open hold button (about one drop each 0.6 s) */
 while(S().B.drops<5)await hold(700);
 await click('bD1');
 /* less than one drop: hold "open a crack" for about half a drop */
 for(let k=0;k<4&&S().B.st==='half';k++)await hold(650);
 await click('bTouch');if(S().B.st!=='done')throw new Error('buret basics not done: '+S().B.st);
 /* ---- station 3: dispense 2, 4, 6, 8 mL ---- */
 await click(document.querySelector('[data-go=disp]'));
 const D=()=>S().D,B=()=>S().B;let guard=0,skipped=false;
 while(L.S.D.trials.filter(t=>t.ok).length<4){if(++guard>40)throw new Error('dispensing never finished: '+D().ph);
  const ph=D().ph,n=D().trials.filter(t=>t.ok).length+1,N=[2,4,6,8][n-1];
  if(ph==='level'){if(B().funnel&&careful)await click('dFoff');
   for(let k=0;k<12&&B().R>2.5;k++)await click('dAdd');if(careful&&B().funnel)await click('dFoff');
   while(B().R<1.2){L.outflow(0.2,true);}L.render();await tick();await readIt('dRead','bur',B().R,-1);continue}
  if(ph==='init'){if(!careful&&n===3&&!D().addTried)await click('dAdd');await readIt('dRead','bur',B().R,-1);continue}
  if(ph==='place'){await click('dPlace');continue}
  if(ph==='disp'){const tg=+D().trials[D().trials.length-1].ti+N;
   while(B().R<tg-0.25)L.outflow(0.1,true);L.render();await tick();
   while(B().R<tg-0.03)await click('dDrop');
   if(!careful){L.tipGrow(0.03);L.render();await tick()}
   await readIt('dRead','bur',B().R,careful?0:-1);continue}
  if(ph==='cyl'){await readIt('dRdCyl','cyl',L.cylTrue(),-1);continue}
  if(ph==='empty'){if(!careful&&!skipped&&n===2){skipped=true;await click('dNoEmpty')}else await click('dEmpty');continue}
  if(ph==='redo'){await click('dEmpty');continue}
  throw new Error('unknown phase '+ph)}
 /* ---- station 4: volumetric pipet ---- */
 await click(document.querySelector('[data-go=pip]'));
 const PP=()=>S().P,PW=0.12;
 const pipet=async(good)=>{await click('pDraw');while(PP().poff>PW*0.5)await click('pLot');
  if(good)while(PP().poff>0.008)await click('pTiny');
  if(PP().ps==='empty')return pipet(good);
  await click('pSet');if(good)await click('pWipe');await click(good?'pDrain':'pBlow')};
 if(!careful)await pipet(false);
 while(PP().ph==='prac')await pipet(true);
 for(let k=0;k<4&&!PP().done;k++){
  await click('wOn');await click('wTare');await click('wOff');
  await pipet(careful||k>0);
  await click('wOn');$('wRec').value=$('balRead').textContent.replace(' g','').replace('−','-');await click('wRecB');
  if(!PP().done)await click('wRetry')}
 if(!PP().done)throw new Error('pipet mass never in range: '+PP().att.map(a=>a.rec).join(', '));
 /* ---- station 5: calculations, typed the way MOM wants ---- */
 await click(document.querySelector('[data-go=calc]'));
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const i of [1,2,3,4])for(const f of ['vb','df','av','pd'])await typeKey(f+i);
 /* ---- station 6: discussion ---- */
 await click(document.querySelector('[data-go=disc]'));
 const v=S().calc.v;const ab=[1,2,3,4].map(i=>Math.abs(+v['pd'+i])),lo=1+ab.indexOf(Math.min(...ab)),hi=1+ab.indexOf(Math.max(...ab));const ans=[`My differences were ${v.df1}, ${v.df2}, ${v.df3} and ${v.df4} mL, so they were about the same. The cylinder should hold the same water the buret delivered, and the only difference is the reading uncertainty of each piece of glassware.`,
  `Trial ${lo} had the smallest percent difference and Trial ${hi} had the largest. The reading error is about the same size each time, so dividing it by a larger volume makes it a smaller percent.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 const ideas=[0,1].map(i=>[...document.querySelectorAll('#ideas'+i+' li')].filter(x=>x.textContent.startsWith('✅')).length);
 await click(document.querySelector('[data-go=report]'));
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 const T=S().D.trials.filter(t=>t.ok);
 return {pd:[1,2,3,4].map(i=>+v['pd'+i]),df:[1,2,3,4].map(i=>+v['df'+i]),mass:+S().P.rec,massTries:S().P.att.length,level:+S().cls.rec,cls:S().env.cls,
  mom:{t1i:+T[0].ti,chain:T.map((t,i)=>i?+t.ti-+T[i-1].tf:0),del:T.map((t,i)=>+t.tf-+t.ti-[2,4,6,8][i]),cyl:T.map(t=>+t.cy-(+t.tf-+t.ti))},
  ideas,techBad:tech.filter(t=>t.startsWith('⚠️'))};
},mode)}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 {const a=await page.evaluate(()=>Exp0a.S.env.cls);await page.evaluate(()=>Exp0a.save());await page.goto(URL);const b=await page.evaluate(()=>Exp0a.S.env.cls);await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath});
  if(a!==b)fail(`classroom buret level changed on reload (${a} → ${b})`);else console.log('classroom buret level',a,'mL survives a reload')}
 /* 2. axe + no sideways scroll on every station, plus the reader dialog, from a finished lab */
 const r0=await robot(page,'careful');
 const axeRun=async label=>{const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${label}: ${res.join('; ')}`);const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${label} scrolls sideways at 375 px (${wide} px)`)};
 for(const s of ['start','buret','disp','pip','calc','disc','report']){
  await page.evaluate(s=>{Exp0a.S.station=s;Exp0a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await axeRun(s);
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,s+'.png'),fullPage:true})}
 /* stations mid-way: pre-lab, supplies, classroom buret, dispensing, pipet bench */
 for(const [label,fn] of [['pre-lab',S=>{S.station='start';S.pre.ok={}}],['supplies',S=>{S.station='start';S.sup.got=[]}],['classroom buret',S=>{S.station='buret';S.B.st='class';S.cls.ok=false}],
  ['dispensing',S=>{S.station='disp';S.D.trials=S.D.trials.slice(0,1);S.D.trials[0].ok=true;S.D.ph='disp';S.D.trials.push({n:2,ti:S.D.trials[0].tf,tf:'',cy:'',par:[],flags:[]});S.B.under='cyl'}],
  ['pipet',S=>{S.station='pip';S.P.done=false;S.P.ph='pipW';S.P.ps='above';S.P.poff=0.1}]]){
  await page.evaluate(src=>{const S=JSON.parse(localStorage.getItem('techniquesLab.v1'));(new Function('S',src))(S);Exp0a.S=S;Exp0a.render()},'('+fn.toString()+')(S)');await page.waitForTimeout(120);await axeRun(label);
  if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,label.replace(/ /g,'-')+'.png'),fullPage:false})}
 await page.evaluate(()=>{Exp0a.S.station='disp';Exp0a.render();Exp0a.openReader({kind:'bur',r:3.47,title:'Test',rec:'Record',onRecord:()=>{}})});await page.waitForTimeout(100);await axeRun('reader dialog');await page.evaluate(()=>Exp0a.closeDlg());
 console.log('axe + 375 px: checked 7 stations, 5 mid-way views and the reader');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length/2)]};
 const ap=k=>runs.map(r=>Math.abs(r.pd[k]));
 console.log('careful |% diff| T1..T4 medians:',[0,1,2,3].map(k=>med(ap(k)).toFixed(2)).join(', '),'| differences T1..T4 medians:',[0,1,2,3].map(k=>med(runs.map(r=>r.df[k])).toFixed(2)).join(', '),'| masses:',runs.map(r=>r.mass.toFixed(4)).join(', '));
 runs.forEach((r,j)=>{
  if(Math.abs(r.pd[0])>8)fail(`careful run ${j}: Trial 1 % difference ${r.pd[0]} is outside a realistic band (≤ 8 %)`);
  if(Math.abs(r.pd[3])>4)fail(`careful run ${j}: Trial 4 % difference ${r.pd[3]} is outside a realistic band (≤ 4 %)`);
  if(r.mass<9.93||r.mass>10)fail(`careful run ${j}: pipet mass ${r.mass} outside 9.9300–10.0000 g`);if(r.massTries!==1)fail(`careful run ${j}: needed ${r.massTries} weighings`);
  if(!(r.cls>=3&&r.cls<=8))fail(`careful run ${j}: classroom buret level ${r.cls} is outside 3–8 mL`);
  if(Math.abs(r.level-r.cls)>0.03)fail(`careful run ${j}: classroom buret recorded ${r.level} but this student's level is ${r.cls}`);
  const m=r.mom;if(!(m.t1i>=0.5&&m.t1i<=3))fail(`careful run ${j}: Trial 1 initial ${m.t1i} outside 0.5–3 mL`);
  if(m.chain.some(x=>x<-0.005||x>1.0))fail(`careful run ${j}: initial ≠ previous final (MOM allows 0 to +1.0 mL): ${m.chain}`);
  if(m.del.some(x=>Math.abs(x)>0.2))fail(`careful run ${j}: a trial is outside target ± 0.2 mL: ${m.del}`);
  if(m.cyl.some(x=>Math.abs(x)>0.5))fail(`careful run ${j}: cylinder differs from the buret by more than 0.5 mL: ${m.cyl}`);
  if(r.ideas.some((n,i)=>n<4))fail(`careful run ${j}: model answers hit only ${r.ideas} key ideas`);
  if(r.techBad.length)fail(`careful run ${j} flagged: `+r.techBad.join(' / '))});
 if(runs.length>=4&&new Set(runs.map(r=>r.cls)).size<3)fail('classroom buret level is not different per student: '+runs.map(r=>r.cls).join(', '));
 if(new Set(runs.map(r=>r.pd.join())).size<Math.min(3,runs.length))fail('careful robots all got the same answers (no scatter)');
 if(runs.length>=6&&med(ap(3))>med(ap(0))+0.5)fail('Trial 4 % differences are not smaller than Trial 1 (the conclusion question expects it)');
 /* 4. sloppy robot */
 await fresh();const s=await robot(page,'sloppy');console.log('sloppy: % diff',s.pd.join(', '),'| mass',s.mass,'after',s.massTries,'weighings |',s.techBad.length+' habits flagged');
 if(s.techBad.length<7)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 0a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
