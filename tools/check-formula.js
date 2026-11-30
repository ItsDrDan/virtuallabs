#!/usr/bin/env node
/* Exp 3a check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band (I : Zn near 2, small % errors) with scatter; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-formula.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','formula','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp3a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful';
 const said=new Set(),steps=new Set();const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+': '+(($('obs')||{}).textContent||'').slice(0,160));if(e.disabled)throw new Error('disabled '+id+' at '+S().station);e.click();await tick();
  const o=$('obs');if(o&&!/^💡/.test(o.textContent))said.add(o.textContent);document.querySelectorAll('#station .steps li').forEach(li=>steps.add(li.textContent))};
 const setv=(id,v)=>{const e=$(id);if(!e)throw new Error('no field '+id);e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))};
 const read=()=>$('balRead').textContent.replace(' g','').replace('−','-');
 const rec=async()=>{setv('nRec',read());await click('nRecB')};
 /* pre-lab */
 const P=S().pre.v,sf=(x,n)=>Number(x).toPrecision(n);
 setv('pre_p1','0');setv('pre_p2','0');setv('prePur','The purpose of Exp 3a is to determine the empirical formula of zinc iodide by measuring the masses of zinc and iodine that react.');
 await click(document.querySelector('[data-pc=pur]'));
 [0,1,0,2,1].forEach((v,i)=>setv('pre_h'+i,String(v)));await click(document.querySelector('[data-pc=haz]'));
 setv('pre_mi',sf(P.fzi-P.fz,5));await click(document.querySelector('[data-pc=mi]'));
 setv('pre_mz',sf(P.Zn-P.left,4));await click(document.querySelector('[data-pc=mz]'));
 setv('pre_cr',sf(P.Zn2+P.I2,5));setv('pre_cp',sf(P.left2+P.zi2,5));await click(document.querySelector('[data-pc=cons]'));
 if(!['pur','haz','mi','mz','cons'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+document.getElementById('station').textContent.slice(0,400));
 /* station 1: weigh */
 if(careful)await click('bTare');
 await click('bOn');await rec();if(!S().rec.E||!S().rec.E.ok)throw new Error('E not recorded: '+$('obs').textContent);
 if($('bOff'))await click('bOff');
 for(const ph of ['zn','io']){await click('pOn');await click('bTare');while(S().w[ph]<1.6)await click('sBig');while(S().w[ph]<1.85)await click('sSmall');while(S().w[ph]>2.4)await click('sLess');
  await click(ph==='zn'?'tIn':careful?'tSlow':'tFast');await click('pOff');if(careful&&S().w.spill)await click('wClean');await click('bTare');await click('bOn');await rec();
  if(!S().rec[ph==='zn'?'FZ':'FZI'].ok)throw new Error(ph+' not recorded: '+$('obs').textContent);if($('bOff'))await click('bOff');
  setv('d_'+ph,ph==='zn'?'small gray shiny metal granules':'dark purple black shiny crystals')}
 if(!STATIONS_OPEN('react'))throw new Error('station 2 not open');
 function STATIONS_OPEN(id){const b=document.querySelector(`[data-m="${id}"]`);return b&&!b.disabled}
 /* station 2: reaction */
 L.S.station='react';L.render();await tick();
 await click('rMeoh');if(careful)await click('rFoil');await click('rHood');
 await click(document.querySelector(`[data-heat="${careful?'low':'high'}"]`));
 if(careful){let n=0;while(S().rx.U/S().w.ioIn>0.008&&n++<60){await click('rSwirl');await click('rW1')}}else{await click('rW5');await click('rW5')}
 await click('rOff');if(!S().rx.done)await click('rOff');if(!S().rx.done)throw new Error('reaction not done');
 /* station 3: unreacted zinc */
 L.S.station='wash';L.render();await tick();
 await click('bOnB');await rec();if(!S().rec.B.ok)throw new Error('B not recorded: '+$('obs').textContent);
 await click('dFoil');
 for(let i=0;i<(careful?4:2);i++){if(i)await click('dAdd');if(careful)await click('dSettle');await click(careful?'dRod':'dFast')}
 await click('dDone');await click(document.querySelector(`[data-zheat="${careful?'med':'high'}"]`));
 if(careful){let n=0;while(S().zn.wet>0.002&&n++<30){await click('zSwirl');await click('zW1')}}else await click('zW1');
 await click('zOff');if(careful){let n=0;while(S().zn.T>25.5&&n++<20)await click('zC2')}
 await click('bOnF');await rec();if(!S().rec.FU.ok)throw new Error('FU not recorded: '+$('obs').textContent);if($('bOffF'))await click('bOffF');await click('zDisp');
 /* station 4: zinc iodide */
 L.S.station='iso';L.render();await tick();
 await click(document.querySelector(`[data-iheat="${careful?'ml':'high'}"]`));
 {let n=0;while(S().zi.V>0&&n++<80){if(careful)await click('iSwirl');await click(careful?'iW1':'iW5')}}
 if(careful){while(S().zi.dryHeat<2)await click('iW1')}
 await click('iOff');if(careful){let n=0;while(S().zi.T>25.5&&n++<40)await click('iC1')}
 await click('bOnZ');await rec();if(!S().rec.BZ.ok)throw new Error('BZ not recorded: '+$('obs').textContent);if($('bOffZ'))await click('bOffZ');
 setv('d_zi','white powdery solid crust');setv('d_all','the dark brown color disappeared and the methanol turned colorless');await click('iDisp');
 /* station 5: calculations, typed the way MOM wants */
 L.S.station='calc';L.render();await tick();
 for(const k of ['znA','znU','znR','nZn','iA','nI','fZn','fI','eqn','theo','mZI','pExp','pTh','pErr','mR','mP','cErr']){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);
  e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 L.S.station='disc';L.render();await tick();
 const v=S().calc.v;const ans=[`My mole ratio was 1 to ${v.fI}, which rounds to ZnI2, consistent with the known formula.`,`My experimental mass percent zinc was ${v.pExp} % and the theoretical value is ${v.pTh} %.`,
  `My percent error was ${v.pErr} %, which is small, possibly because some zinc was lost.`,`My reactants were ${v.mR} g and products ${v.mP} g, a ${v.cErr} % error, so my data support the law.`,
  'The zinc was gray metal and the iodine was purple crystals, but the zinc iodide was a white solid, so it has new properties.'];
 for(let i=0;i<5;i++)setv('ans'+i,ans[i]);
 /* Batch 1: the sim must not judge the endpoint or the dryness, and the step list must not name the hot-plate settings */
 const give=[...said].filter(t=>/dark reddish brown|orange-brown|golden yellow|pale yellow|colorless|dry sand|moves freely|still damp|iodine used up|never reacted|methanol is gone|less than 2 minutes/i.test(t));
 if(give.length)throw new Error('status line makes the call: '+give[0]);
 const stp=[...steps].filter(t=>/\b(low|medium|medium-low|high)\b|dry sand|iodine color/i.test(t));if(stp.length)throw new Error('step list names a technique answer: '+stp[0]);
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {dbg:JSON.stringify({s:S().zi.s,moist:S().zi.moist,fines:S().zn.fines,lost:S().rx.lost,U:S().rx.U,spat:S().zi.spat,dec:S().zi.decomp,Ib:S().zi.Ib,resid:S().zn.resid,wet:S().zn.recWet,zT:S().zn.recT,iT:S().zi.recT,rxt:S().rx.t,zit:S().zi.t,cool:S().zi.recCool}),ratio:+v.fI/+v.fZn,pErr:+v.pErr,cErr:+v.cErr,pExp:+v.pExp,yld:L.W.mZI()/(L.W.znR()+L.W.iA())*100,techBad:tech.filter(t=>t.startsWith('⚠️')),stations:[...document.querySelectorAll('.mode')].map(b=>!b.disabled)};
},mode)}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 2. axe + no sideways scroll: the pre-lab, then every station of a finished lab */
 const ax=async s=>{const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}: ${res.join('; ')}`);const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s} scrolls sideways at 375 px (${wide} px)`)};
 await ax('pre-lab');
 const r0=await robot(page,'careful');
 for(const s of ['weigh','react','wash','iso','calc','disc','report']){
  await page.evaluate(s=>{Exp3a.S.station=s;Exp3a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await ax(s)}
 /* a mid-lab bench (balance + hot plate pictures with controls) */
 await fresh();await page.evaluate(()=>{const S=Exp3a.S;S.pre={v:{},ok:{pur:1,haz:1,mi:1,mz:1,cons:1},as:{},purpose:'The purpose of Exp 3a is to determine the empirical formula of zinc iodide from measured masses of zinc and iodine.',a:{},tries:{},fb:{},ord:{p1:[0],p2:[0]}};Exp3a.render()});await ax('weigh bench');
 console.log('axe + 375 px: checked 9 views');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 const f=(a,d)=>a.map(x=>x.toFixed(d)).join(', ');
 console.log('careful I:Zn',f(runs.map(r=>r.ratio),3),'| % Zn error',f(runs.map(r=>r.pErr),2),'| conservation',f(runs.map(r=>r.cErr),2),'| ZnI2 % of reacting mass',f(runs.map(r=>r.yld),1));
 if(runs.some(r=>r.ratio<1.9||r.ratio>2.06))fail('a careful robot got an I : Zn ratio outside 1.90–2.06');
 if(runs.some(r=>Math.abs(r.pErr)>3))fail('a careful robot was off by more than 3 % in mass % zinc');
 if(runs.some(r=>Math.abs(r.cErr)>1))fail('a careful robot was off by more than 1 % in conservation of mass');
 if(new Set(runs.map(r=>r.pExp)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 if(!r0.stations.every(Boolean))fail('not every station opened for the careful robot');
 /* 4. sloppy robot */
 await fresh();const s=await robot(page,'sloppy');console.log('sloppy: I:Zn',s.ratio.toFixed(3)+',',s.pErr+' % Zn error,',s.cErr+' % conservation,',s.techBad.length+' habits flagged');
 if(s.techBad.length<10)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 3a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
