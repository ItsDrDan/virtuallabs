#!/usr/bin/env node
/* Exp 2a check: a robot student taps through the whole copper cycle at iPhone width (375 px), then
   - selfTest() must say OK and the page must log no errors,
   - every station must pass axe (WCAG 2.1 A/AA) and must not scroll sideways,
   - careful robots must land in a realistic % recovery band with scatter; a sloppy robot must get flagged in the technique summary.
   Run from github/:  ~/.local/node/bin/node run-checks.js virtuallabs
   (or from this repo: NODE_PATH=../node_modules node tools/check-observations.js [careful runs]) */
const path=require('path');
const {chromium}=require('playwright');
const axePath=require.resolve('axe-core/axe.min.js');
const URL='file://'+path.resolve(__dirname,'..','observations','index.html');
const RUNS=+(process.argv[2]||6);
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

async function robot(page,mode){return page.evaluate(async mode=>{
 const L=window.Exp2a,$=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,0)),S=()=>L.S,careful=mode==='careful';
 const said=[],alts={};const click=async id=>{const e=typeof id==='string'?$(id):id;if(!e)throw new Error('no button '+id+' at reaction '+S().cur+': '+($('obs')||{}).textContent);if(e.disabled)throw new Error('disabled '+id);e.click();await tick();const o=$('obs'),sc=$('scene');if(o)said.push(o.textContent);if(sc&&S().station==='bench')alts[S().cur]=sc.getAttribute('aria-label')};
 const q=s=>document.querySelector(s);
 const read=()=>$('balRead').textContent.replace(' g','').replace('−','-');
 const type=async(id,t)=>{const e=$('tx_'+id);if(!e)throw new Error('no text box '+id);e.value=t;e.dispatchEvent(new Event('input'));await tick()};
 const pick=async(k,v)=>{await click(q(`[data-sq="${k}"][data-v="${v}"]`));if(!S().q[k].ok)throw new Error('choice '+k+' rejected')};
 const multi=async(k,vs)=>{for(const v of vs)await click(q(`[data-mq="${k}"][data-v="${v}"]`));await click(q(`[data-mc="${k}"]`));if(!S().q[k].ok)throw new Error('multi '+k+' rejected')};
 /* pre-lab */
 for(const k of ['pp0','pp1','pp2'])$(k).value='0';await click(q('[data-pc=pur]'));
 [0,1,0,1,2,0,3,2,0,1,0,2,1].forEach((v,i)=>$('hz'+i).value=String(v));await click(q('[data-pc=haz]'));
 for(const k of ['bump','floc']){q(`input[name=pre_${k}][value="0"]`).checked=true;await click(q(`[data-pc=${k}]`))}
 const P=S().pre.v;$('pre_prc').value=Number(P.fin/P.ini*100).toPrecision(5);await click(q('[data-pc=prc]'));
 if(!['pur','haz','bump','floc','prc'].every(k=>S().pre.ok[k]))throw new Error('pre-lab not accepted '+JSON.stringify(S().pre.ok));
 /* Reaction 1 */
 if(careful){await click('w1Rub');await click('w1Rub');await click('w1Rinse');await click('w1Dry')}
 await click('balTare');await click('w1On');$('recWire').value=read();await click('w1Rec');if(!S().recOK.wire)throw new Error('wire not recorded: '+$('obs').textContent);
 await click('w1Hood');await click('w1Acid');await click('w1Curl');
 while(S().r1.dis<1)await click(careful?'w1Swirl':'w1Hard');await click('w1Water');
 await pick('r1c',0);await pick('r1k',4);
 await type('e1','A reddish-brown gas rose from the beaker while the copper wire dissolved in the acid.');
 await type('o1','The shiny copper wire dissolved in 4.0 mL of 16 M nitric acid. A brown gas formed and the solution turned green, then blue when water was added.');
 await click('nextRx');
 /* Reaction 2 */
 if(careful){for(let i=0;i<3;i++)await click('n2p5');await click('n2Slow')}else{await click('n2p5');await click('n2p1');await click('n2p1');await click('n2p1');await click('n2Dump')}
 await click('n2Settle');
 await pick('r2c',0);await pick('r2k',L.SEL.r2k.want());
 await type('o2','15 mL of 6 M NaOH was added slowly with stirring. A light blue gelatinous precipitate formed and the supernatant was colorless.');
 await click('nextRx');
 /* Reaction 3 */
 for(let i=0;i<16&&S().r3.conv<0.97&&!S().r3.removed;i++)await click(careful?'h3Stir':'h3No');
 await click('h3Off');await click('h3After');await click('f3Set');
 if(careful){await click('f3Wet');await click('f3Vac');await click('f3Slow');await click('f3Rinse');await click('f3VacOff')}else{await click('f3Vac');await click('f3Fast')}
 await click('f3Lift');
 await type('e3','The light blue gelatinous solid turned into a black solid when the mixture was heated.');
 await multi('m3',[4,6,7]);
 await type('o3','The blue mixture was heated until it boiled and the solid turned black. The black solid was filtered and the filtrate was colorless.');
 await click('nextRx');
 /* Reaction 4 */
 await click('a4Acid');
 if(careful)while(S().r4.dis<1)await click('a4Swirl');else await click('a4Swirl');
 await click('a4Lift');for(let i=0;i<(careful?3:1);i++)await click('a4Rinse');await click('a4Trash');await click('a4Water');
 await pick('r4c',0);await pick('r4k',4);
 await type('o4','15 mL of 6 M sulfuric acid was added and the black solid dissolved, forming a transparent blue solution.');
 await click('nextRx');
 /* Reaction 5 */
 await click('z5Weigh');await click('z5Bath');
 if(careful){for(let i=0;i<20&&S().r5.cu2>=0.01;i++)await click('z5Add');for(let i=0;i<12&&S().r5.znM+S().r5.trap>0.0005;i++)await click('z5Wait')}
 else{await click('z5Dump');for(let i=0;i<3;i++)await click('z5Wait')}
 await click('z5Dec');
 await click('balTare');await click('b5On');$('recBk').value=read();await click('b5Rec');if(!S().recOK.bk)throw new Error('beaker not recorded: '+$('obs').textContent);
 for(let i=0;i<(careful?3:1);i++)await click('c5Trans');
 if(careful){for(let i=0;i<3;i++)await click('c5DI');for(let i=0;i<3;i++)await click('c5Ac');for(let i=0;i<5&&!L.dryNow();i++)await click('c5Heat');await click('c5Tilt');await click('c5Wipe');await click('c5Cool')}
 else{await click('c5DI');await click('c5DIf');await click('c5Acf');await click('c5Heat')}
 await click('c5Weigh');await click('balTare');await click('f5On');$('recFin').value=read();await click('f5Rec');
 if(!S().recOK.fin)throw new Error('final mass not recorded: '+$('obs').textContent);
 await multi('m5',[1,5,6]);
 await type('o5','Gray zinc was added slowly while stirring. Bubbles formed and a reddish-brown solid formed as the blue color faded.');
 /* the lab is about observing: the status line must not do the observing (Batch 1); the picture's accessible name still describes it */
 const give=said.filter(t=>/\b(blue|green|colorless|gelatinous|opaque|transparent|fizz|gas rose|dry sand|feels? warm|got warm)\b/i.test(t)&&!/^💡/.test(t));
 if(give.length)throw new Error('status line gives the observation away: '+give[0]);
 if(!/transparent blue/i.test(alts[4]||''))throw new Error('Reaction 4 picture has no accessible description: '+alts[4]);
 if(!S().q||![1,2,3,4,5].every(n=>document.querySelector('[data-rx="'+n+'"]').classList.contains('done')))throw new Error('reactions not all done');
 /* Results */
 L.S.station='calc';L.render();await tick();
 for(const k of ['mr','pr']){$('c_'+k).value=L.CALC[k].answer();await click(q(`[data-ck="${k}"]`));if(!S().calc.ok[k])throw new Error('calc '+k+' rejected '+$('c_'+k).value+' '+$('f_'+k).textContent)}
 /* Error analysis */
 L.S.station='disc';L.render();await tick();
 for(let i=0;i<7;i++){await click(q(`[data-ea="${i}"][data-v="${L.EA[i].want}"]`));await type('a'+i,'This error changes how much copper is weighed at the end, so the percent recovery changes in that direction.')}
 await type('cm',`My percent recovery was ${S().calc.v.pr} %, which is below 100 % because a little copper was lost when decanting.`);
 L.S.station='report';L.render();await tick();
 const tech=L.techniqueList();
 return {pr:+S().calc.v.pr,wire:+S().rec.wire,techBad:tech.filter(t=>!t[0]).map(t=>t[1]),stations:document.querySelectorAll('.mode:not(:disabled)').length};
},mode)}

(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:2,hasTouch:true});
 const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await page.route(/youtube|script\.google/,r=>r.abort());
 const fresh=async()=>{await page.goto(URL+'?reset=1');await page.evaluate(()=>{localStorage.clear()});await page.goto(URL+'?reset=1');await page.addScriptTag({path:axePath})};
 await fresh();const st=await page.evaluate(()=>selfTest());if(st!=='OK')fail('selfTest: '+JSON.stringify(st));else console.log('selfTest OK');
 /* axe on the pre-lab and on each reaction mid-way is covered by the finished-lab pass below */
 const pre=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
 if(pre.length)fail('axe on pre-lab: '+pre.join('; '));
 const r0=await robot(page,'careful');
 const views=[['bench',1],['bench',2],['bench',3],['bench',4],['bench',5],['calc'],['disc'],['report']];
 for(const [s,n] of views){
  await page.evaluate(([s,n])=>{Exp2a.S.station=s;if(n)Exp2a.S.cur=n;Exp2a.render();document.querySelectorAll('details').forEach(d=>d.open=true)},[s,n]);await page.waitForTimeout(150);
  const res=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>v.id+' ('+v.nodes.length+'): '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))});
  if(res.length)fail(`axe on ${s}${n||''}: ${res.join('; ')}`);
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth);if(wide>376)fail(`${s}${n||''} scrolls sideways at 375 px (${wide} px)`)}
 console.log('axe + 375 px: checked pre-lab + '+views.length+' views');
 const runs=[r0];for(let i=1;i<RUNS;i++){await fresh();runs.push(await robot(page,'careful'))}
 const pr=runs.map(r=>r.pr).sort((a,b)=>a-b);console.log('careful % recovery:',pr.join(', '));
 if(runs.some(r=>r.pr<85||r.pr>100))fail('a careful robot landed outside 85–100 %');
 if(new Set(runs.map(r=>r.pr)).size<Math.min(3,runs.length))fail('careful robots all got the same answer (no scatter)');
 runs.forEach(r=>{if(r.techBad.length)fail('careful robot flagged: '+r.techBad.join(' / '))});
 await fresh();const s=await robot(page,'sloppy');console.log('sloppy:',s.pr+' % recovery,',s.techBad.length+' habits flagged');
 if(s.techBad.length<8)fail('sloppy robot only flagged '+s.techBad.length+' habits: '+s.techBad.join(' / '));
 if(Math.abs(s.pr-92)<4)fail('sloppy robot landed in the careful band');
 if(errs.length)fail('page errors: '+[...new Set(errs)].slice(0,5).join(' | '));
 await browser.close();
 console.log(fails?`${fails} problem(s)`:'Exp 2a check passed');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
