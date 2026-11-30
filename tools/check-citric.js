#!/usr/bin/env node
/* Exp 5l check: a robot student taps through the whole Citric Acid in Soda lab at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic band; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-citric.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','citric','index.html');
const RUNS=+(process.argv[2]||5);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp5l,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0));
 const S=()=>L.S,careful=mode==='careful';
 const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at '+S().station+': '+(($('obs')||{}).textContent||'').slice(0,160));e.click();await tick()};
 const has=id=>!!$(id);
 const go=async st=>{L.S.station=st;L.render();await tick()};
 const setSel=(id,v)=>{const e=$(id);if(!e)throw new Error('no select '+id);e.value=String(v);e.dispatchEvent(new Event('change'))};
 /* pre-lab: the five MOM questions */
 setSel('pre_pur0',0);setSel('pre_pur1',0);const pu=$('prePur');pu.value='The purpose of Exp 5l is to determine the molarity of citric acid in a lemon-lime soda by titrating the soda with sodium hydroxide.';pu.dispatchEvent(new Event('input'));await click(document.querySelector('[data-pc=pur]'));
 for(let i=0;i<5;i++)setSel('pre_haz'+i,0);await click(document.querySelector('[data-pc=haz]'));
 [0,0,1,0,1].forEach((v,i)=>setSel('pre_std'+i,v));await click(document.querySelector('[data-pc=std]'));
 $('pre_mmn0').value='126.06';$('pre_mmn1').value='0.16';await click(document.querySelector('[data-pc=mm]'));
 $('pre_pen0').value='0.50';$('pre_pen1').value='0.25';setSel('pre_pet',1);await click(document.querySelector('[data-pc=pe]'));
 if(!['pur','haz','std','mm','pe'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok)+' '+JSON.stringify(S().pre.fb));
 /* buret */
 await click('sGog');if(careful){for(let i=0;i<3;i++)await click('sDI');for(let i=0;i<3;i++)await click('sCond')}
 await click('sFill');if(has('sFlush'))await click('sFlush');
 if(S().station!=='setup'||!document.querySelector('[data-go=p1]'))throw new Error('setup not done');
 /* read the buret: careful = eye level, sloppy = wherever the eye starts */
 /* the reader no longer names the eye position; the robot "sees" it from the page's eye variable and the ring-line text */
 const readBuret=async which=>{await click('bRead');if(/your eye is|level with|above the liquid|below the liquid/i.test(document.querySelector('dialog[open]').textContent.replace(/💡[^]*$/,'')))throw new Error('reader names the eye position');
  if(document.querySelector('#station .btn.lab.go'))throw new Error('green go on a bench button');
  if(careful){for(let k=0;k<4&&!/look flat/.test($('eyeRow').textContent);k++){await click(eye<0?'eyeDn':'eyeUp')}if(eye!==0)throw new Error('ring lines say flat but eye is '+eye)}
  const r=S().bur.r,e=eye;
  $('rd').value=(careful?r:r+e*0.035).toFixed(2);await click('rdRec');
  if(document.querySelector('dialog[open]'))throw new Error(which+' reading refused: '+$('rdMsg').textContent)};
 const titrate=async t=>{
  if(S().bur.r>4)await click('bFill');if(has('bFlush'))await click('bFlush');
  await readBuret('initial');
  if(careful&&t.part===2&&window.axe&&!window.__axMid){document.querySelectorAll('details').forEach(d=>d.open=true);const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});window.__axMid=r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '));
   if(document.documentElement.scrollWidth>376)window.__axMid.push('scrolls sideways '+document.documentElement.scrollWidth)}
  const eqV=L.eqTotal(t)/S().bur.conc*1000;L.deliver(Math.max(0,eqV-(careful?0.6:0.3)));await tick();L.render();await tick();
  if(careful){for(let k=0;k<80;k++){await click('b1');if(L.look(t).c>0){await click('bW');if(/endpoint|lasted|faint pink/i.test($('obs').textContent))throw new Error('watch gives the verdict: '+$('obs').textContent);if(L.look(t).c>0)break}}}
  else{for(let k=0;k<12;k++)await click('b1')}
  await readBuret('final');await click('kKeep')};
 /* Part 1 */
 await go('p1');
 for(let n=0;n<4;n++){await click('bNew');const t=L.cur();
  await click('wPaper');await click('wTare');while(L.balRead(t)<0.1)await click(L.balRead(t)<0.09?'wScoop':'wTap');while(L.balRead(t)>0.125)await click('wLess');
  if(L.balRead(t)<0.1){while(L.balRead(t)<0.1)await click('wTap')}
  $('wRec').value=L.balRead(t).toFixed(4);await click('wRecB');if(!t.w.recOK)throw new Error('mass not recorded: '+$('obs').textContent);
  await click('wPour');if(careful)await click('fRinse');await click('fWater');if(careful)await click('fSwirl');
  for(let i=0;i<(careful?2:1);i++)await click('fInd');await click('fGo');await titrate(t)}
 if(L.kept(1).length<4)throw new Error('part 1 trials not kept');
 /* Part 2 */
 await go('p2');
 for(let n=0;n<4;n++){await click('bNew');const t=L.cur();
  if(has('sFlat'))await click(careful?'sFlat':'sFresh');
  if(careful&&n===0){await click('pRinse');await click('pRinse')}
  for(let k=0;k<6&&t.pip.state!=='set';k++){if(t.pip.state==='empty')await click('pDraw');
   while(t.pip.state==='above'&&t.pip.level>(careful?0.03:0.01))await click('pLot');
   if(careful)while(t.pip.state==='above'&&t.pip.level>0.01)await click('pTiny');
   if(t.pip.state==='above')await click('pSet')}
  await click(careful?'pDrain':'pBlow');$('pRec').value='10.00';await click('pRecB');if(!t.pip.recOK)throw new Error('soda volume not recorded: '+$('obs').textContent);
  for(let i=0;i<(careful?2:1);i++)await click('fInd');await click('fGo');await titrate(t)}
 if(L.kept(2).length<4)throw new Error('part 2 trials not kept');
 /* clean-up: pink waste must be neutralized with citric acid before the sink */
 await go('p2');await click('wsAdd');await click('wsSink');if(S().p2.waste!==1)throw new Error('pink waste went down the sink');
 for(let k=0;k<5&&S().p2.waste!==2;k++)await click('wsCit');await click('wsSink');if(S().p2.waste!==3)throw new Error('waste step not finished: '+S().p2.waste);
 /* calculations: type the right numbers, rounded the way MOM wants */
 await go('calc');
 for(const k of L.CALC_KEYS()){const e=$('c_'+k);if(!e)throw new Error('no box c_'+k+': '+$('station').textContent.slice(-300));e.value=L.answerFor(k);e.dispatchEvent(new Event('input'));
  await click(document.querySelector(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+e.value+' '+($('f_'+k)||{}).textContent)}
 /* discussion */
 await go('disc');for(let i=0;i<4;i++)setSel('ds'+i,0);await click('dsCheck');if(!S().dsel.ok)throw new Error('discussion selects not accepted');
 const v=S().calc.v;const ans=['The calculated molarity would be higher than the actual one. The moles come from the weighed mass, but less acid reacted, so less NaOH volume was used, and dividing by a smaller volume gives a higher molarity.',
  `I titrated 6 Down soda with NaOH that I standardized with oxalic acid. The citric acid was ${v.fa2} ± ${v.fs2} M, so a can of 7 Up has ${v.gcan} g of citric acid.`];
 for(let i=0;i<2;i++){const t=$('ans'+i);t.value=ans[i];t.dispatchEvent(new Event('input'))}
 if(!document.querySelector('[data-go=report]'))throw new Error('discussion not done');
 await go('report');
 const tech=L.techniqueList();
 return {C6:S().env.C6,six:+v.fa2,raw:L.g2().favg,gcan:+v.gcan,naoh:L.g1().favg,M:S().env.M,techBad:tech.filter(x=>!x[0]).map(x=>x[1])};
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
 for(const s of ['setup','p1','p2','calc','disc','report']){await page.evaluate(s=>{Exp5l.S.station=s;Exp5l.render()},s);await ax(s)}
 const mid=await page.evaluate(()=>window.__axMid||[]);if(mid.length)fail('axe mid-titration: '+mid.join('; '));
 console.log('axe + 375 px: checked 7 screens + a live titration');
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 console.log('careful 6 Down (M):',runs.map(r=>r.six).join(', '),'| vs true:',runs.map(r=>((r.raw/r.C6-1)*100).toFixed(1)+'%').join(', '),'| g per can:',runs.map(r=>r.gcan).join(', '));
 console.log('careful NaOH (M):',runs.map(r=>r.naoh.toFixed(4)+' vs '+r.M.toFixed(4)).join(', '));
 runs.forEach(r=>{if(Math.abs(r.raw/r.C6-1)>0.04)fail(`careful robot off by ${((r.raw/r.C6-1)*100).toFixed(1)} % from the true 6 Down`);
  if(!(r.six>=0.043&&r.six<=0.055))fail('careful 6 Down outside the class band: '+r.six);if(!(r.gcan>0.29&&r.gcan<0.40))fail('grams per can outside 0.29–0.40: '+r.gcan);
  if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 if(new Set(runs.map(r=>r.six)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 await fresh();const s=await robot(page,'sloppy');console.log(`sloppy: 6 Down ${s.six} M (${((s.raw/s.C6-1)*100).toFixed(1)} % from true), ${s.techBad.length} habits flagged`);
 if(s.techBad.length<6)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(Math.abs(s.raw/s.C6-1)<0.08)fail('sloppy robot was too accurate ('+((s.raw/s.C6-1)*100).toFixed(1)+' %)');
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 5l check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
