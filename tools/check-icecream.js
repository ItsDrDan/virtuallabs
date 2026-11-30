#!/usr/bin/env node
/* Exp 14b check: a robot student taps through the whole lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band (ice/salt bath about −10 to −16 °C, molality 2.7–4.3 m, ice cream set),
   - a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-icecream.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','icecream','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* runs inside the page: one whole lab, careful (good technique) or sloppy */
async function robot(page,mode,axeAt){return page.evaluate(async([mode,axeAt])=>{
 const L=window.Exp14b,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+L.S.station+': '+(($('obs')||{}).textContent||''));e.click();await tick()};
 const S=()=>L.S,careful=mode==='careful';let midRock=[],midW=0;
 /* pre-lab */
 const pv=S().pre.v;$('pre_p1').value='0';
 const pu=$('prePur');pu.value='The purpose of Exp 14b is to observe the freezing point depression caused by salt in ice water and to determine the molality of the salt water.';pu.dispatchEvent(new Event('input'));
 await click(document.querySelector('[data-pc=pur]'));
 document.querySelector('input[name=pre_c][value="0"]').checked=true;await click(document.querySelector('[data-pc=coll]'));
 ['2','3','1'].forEach((v,k)=>$('pre_vh'+k).value=v);await click(document.querySelector('[data-pc=vh]'));
 document.querySelector('input[name=pre_h][value="0"]').checked=true;await click(document.querySelector('[data-pc=heat]'));
 $("pre_calc").value=(-pv.fp/3.72).toPrecision(3);await click(document.querySelector('[data-pc=calc]'));
 if(!['pur','coll','vh','heat','calc'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+document.getElementById('station').textContent.slice(0,400));
 /* mix */
 await click('mSugar');await click('mVan');await click('mMilk');await click(careful?'mSealS':'mSealQ');
 L.S.station='ice';L.render();await tick();
 /* ice water */
 const read=()=>{const v=L.thShown();return (Math.round(v*10)/10).toFixed(1)};
 await click('iIce');
 if(careful){while(S().bag.W<30)await click('iWait')}else await click('iWait');
 await click('iOpen');await click(careful?'iTL':'iTC');
 if(careful){for(let k=0;k<12&&!L.steady();k++)await click('iSettle')}
 $('iRec').value=read();await click('iRecB');if(!S().ice.recOK)throw new Error('ice reading not recorded: '+$('iFb').textContent);
 await click('iClose');
 L.S.station='salt';L.render();await tick();
 /* salt and rock */
 await click(careful?'sOut':'sLeave');await click(careful?'sCup125':'sCup80');await click('sScoop');if(careful)await click('sLevel');await click('sPour');
 await click('sSeal');await click(careful?'sHoldSeal':'sHoldBag');
 /* no done-meter: the careful robot squeezes the quart bag and judges the feel itself */
 const feel=async()=>{await click('sFeel');return $('obs').textContent};
 if(document.querySelector('#station .state')||/\bMix\b/.test(document.querySelector('#station .gauges').textContent))throw new Error('the Mix gauge is still on the salt station');
 if(careful){await click('sRock5');await click('sRock5');while(!/firm|hard/.test(await feel())&&S().salt.rockS<900)await click('sRock1');
  if(S().bag.f<0.4)throw new Error('the mix felt firm but was not set (f = '+S().bag.f+')');
  if(axeAt){const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});midRock=r.violations.map(v=>v.id+' ('+v.nodes.length+')');midW=document.documentElement.scrollWidth}}
 else{await click('sRock5')}
 await click('sOpen');await click(careful?'sTL':'sTC');
 if(careful){for(let k=0;k<12&&!L.steady();k++)await click('sSettle')}
 $('sRec').value=read();await click('sRecB');if(!S().salt.recOK)throw new Error('salt reading not recorded: '+$('sFb').textContent);
 await click(careful?'sWipe':'sRight');await click('sPic');
 /* calculations */
 L.S.station='calc';L.render();await tick();
 const typeKey=async k=>{const e=$('c_'+k);if(!e)throw new Error('no box c_'+k);e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)};
 for(const k of ['dT','i','m'])await typeKey(k);
 /* discussion: run the salt bench, write answers */
 L.S.station='disc';L.render();await tick();
 for(const m of [0,30,125,375])await click('bm'+m);
 const v=S().calc.v,b=S().bench;
 const ans=['Salt ions get in the way and slow freezing, but melting keeps going. Melting is endothermic and absorbs energy from the bag and the mix, so the temperature drops.',
  `More salt made the bath colder (${b[375].T} with 375 mL), but it levels off because salt stays undissolved; only dissolved ions count. With too little salt the mix was not cold enough to freeze.`,
  `I added salt to ice water and its freezing point dropped from ${S().ice.rec} to ${S().salt.rec} °C, a ΔTf of ${v.dT} °C and a molality of ${v.m} m. My ice cream froze.`];
 for(let i=0;i<3;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 L.S.station='report';L.render();await tick();
 const tech=[...document.querySelectorAll('#station .tech li')].map(x=>x.textContent);
 return {midRock,midW,ice:+S().ice.rec,salt:+S().salt.rec,dT:+v.dT,m:+v.m,f:S().bag.f,rock:S().salt.rockS,salty:S().salt.salty,bench:Object.fromEntries(Object.entries(b).map(([k,r])=>[k,r.T])),techBad:tech.filter(t=>t.startsWith('⚠️'))};
},[mode,axeAt])}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 /* 1. self test */
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* 2. axe + no sideways scroll on every station, from a finished lab (and the pre-lab page first) */
 const ax=async name=>{const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${name}: ${res.join('; ')}`);const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${name} scrolls sideways at 375 px (${wide} px)`)};
 await ax('pre-lab');
 const r0=await robot(page,'careful',true);
 if(r0.midRock.length)fail('axe on the salt station while rocking: '+r0.midRock.join('; '));if(r0.midW>376)fail('salt station scrolls sideways while rocking ('+r0.midW+' px)');
 for(const s of ['mix','ice','salt','calc','disc','report']){
  await page.evaluate(s=>{Exp14b.S.station=s;Exp14b.render();document.querySelectorAll('details').forEach(d=>d.open=true)},s);await page.waitForTimeout(150);await ax(s)}
 /* a live reading screen (thermometer zoom + record box) */
 await fresh();await page.evaluate(()=>{const S=Exp14b.S;S.pre={v:{fp:-10},a:{},ok:{pur:1,coll:1,vh:1,heat:1,calc:1},tries:{},as:{},fb:{},ord:{p1:[0,1,2,3,4],c:[0,1,2,3],h:[0,1,2,3]},purpose:'The purpose of Exp 14b is to observe freezing point depression and find the molality of salt water here.'};
  Object.assign(S.mix,{sugar:true,van:true,milk:true,seal:'secure'});S.station='ice';S.ice.inBag=true;Exp14b.advance(240,{});S.ice.open=true;S.th.pos='liquid';Exp14b.render()});
 await page.waitForTimeout(150);await ax('ice reading');
 console.log('axe + 375 px: checked pre-lab, 6 stations and a reading screen');
 /* 3. careful robots */
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 console.log('careful ice/salt °C:',runs.map(r=>r.ice+' / '+r.salt).join(', '));
 console.log('careful ΔTf:',runs.map(r=>r.dT).join(', '),'| m:',runs.map(r=>r.m).join(', '),'| rocked s:',runs.map(r=>r.rock).join(', '));
 console.log('bench (0/30/125/375 mL):',JSON.stringify(runs[0].bench));
 runs.forEach(r=>{if(!(r.salt<=-10&&r.salt>=-16.5))fail('careful ice/salt reading out of band: '+r.salt);if(Math.abs(r.ice)>0.8)fail('careful ice-water reading '+r.ice);
  if(!(r.m>=2.7&&r.m<=4.4))fail('careful molality out of band: '+r.m);if(r.f<0.4)fail('careful ice cream did not set');if(r.salty)fail('careful ice cream salty');
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '));
  if(!(r.ice>-5&&r.ice<5&&r.salt>-18&&r.salt<r.ice))fail('careful readings outside the MyOpenMath ranges: '+r.ice+' / '+r.salt);
  const B=r.bench;if(!(B[0]===0&&B[30]>B[125]&&B[125]>B[375]))fail('salt bench not monotone '+JSON.stringify(B))});
 if(new Set(runs.map(r=>r.salt)).size<Math.min(3,runs.length))fail('careful robots all got the same reading (no scatter)');
 /* 4. sloppy robot */
 await fresh();const s=await robot(page,'sloppy');console.log('sloppy:',s.ice+' / '+s.salt+' °C, m '+s.m+', ice cream f '+s.f.toFixed(2)+(s.salty?' salty':'')+',',s.techBad.length+' habits flagged');
 if(s.techBad.length<6)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 14b check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
