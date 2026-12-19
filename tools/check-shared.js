#!/usr/bin/env node
/* Shared bench engine check (phase 1, 2026-12-01; phase 2, 2026-12-02). No browser needed.
   - shared/lab1a.js parses and defines window.Lab1A with every piece the labs call;
   - each of the 12 CHEM 1A labs loads ../shared/lab1a.js?v=7 once, before its own script uses Lab1A;
   - no lab still defines its own copy of a moved piece (so copies don't creep back and fixes are made once);
   - a few number-format spot checks on Lab1A.fmt, and phase 2 spot checks (stopcock rates and words, buret-reader words,
     pipet-neck words, the reader's accept / parallax rules) against the numbers the labs had before the move.
   Run from github/:  NODE_PATH=node_modules ~/.local/node/bin/node virtuallabs/tools/check-shared.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname,'..');
const LABS=['techniques','measurements','observations','formula','densities','vinegar','citric','volatile','hess','spectra','icecream','firesalt'];
const TAG='<script src="../shared/lab1a.js?v=7"></script>';   /* v=5: Lab1A.ideas.ok accept rule (2026-12-02); v=6: cache bump (2026-12-03); v=7: selfTest sends no stats (2026-12-18) */
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* 1. the shared file */
const src=fs.readFileSync(path.join(ROOT,'shared','lab1a.js'),'utf8');
const win={};const ctx={window:win,document:{},matchMedia:()=>({matches:false}),console};
try{vm.runInNewContext(src,ctx)}catch(e){fail('shared/lab1a.js does not run: '+e.message)}
const L=win.Lab1A;
if(!L)fail('window.Lab1A missing');
else{
 for(const k of ['a11yKit','quickTap','clearSticky','stickyWatch','holdEvents','stats'])if(typeof L[k]!=='function')fail('Lab1A.'+k+' is not a function');
 for(const k of ['sfmt','sigFigs','decs','halfUnit','fmtBal','mmss'])if(typeof (L.fmt||{})[k]!=='function')fail('Lab1A.fmt.'+k+' is not a function');
 for(const k of ['dlgPlace','dialog','buretReader','stopcockDrag','pipetNeck'])if(typeof L[k]!=='function')fail('Lab1A.'+k+' is not a function (phase 2)');
 for(const k of ['preWatch','unitless','num','cleanSaved','unitStrip'])if(typeof L[k]!=='function')fail('Lab1A.'+k+' is not a function (student-eye fixes)');
 if(!L.valve||['rate','text','html'].some(k=>typeof L.valve[k]!=='function'))fail('Lab1A.valve needs rate, text and html (phase 2)');
 const keys=Object.keys(win);if(keys.length!==1)fail('shared file should define one global, defines: '+keys.join(', '));
 /* 4. number-format spot checks (the shared forms; 0a/1a keep their own sfmt with the "10." fix) */
 const F=L.fmt||{},eq=(got,want,what)=>{if(got!==want)fail(`${what}: got ${got}, want ${want}`)};
 if(F.sfmt){eq(F.sfmt(0.0123456,3),'0.0123','sfmt 0.0123456 to 3');eq(F.sfmt(123456,2),'120000','sfmt no e-notation');eq(F.sfmt(NaN,3),'—','sfmt NaN')}
 if(F.sigFigs){eq(F.sigFigs({v:0.012,mant:'0.0120'}),3,'sigFigs 0.0120');eq(F.sigFigs({v:1200,mant:'1200'}),2,'sigFigs 1200');eq(F.sigFigs({v:NaN}),0,'sigFigs NaN')}
 if(F.decs){eq(F.decs({mant:'12.50'}),2,'decs 12.50');eq(F.decs({mant:'12'}),0,'decs 12')}
 if(F.halfUnit)eq(+F.halfUnit(12.3,3).toFixed(6),0.05,'halfUnit 12.3 at 3 s.f.');
 /* phase 2: the same outputs the lab copies gave before the move (values taken from the b32d4af/498a0b6 code) */
 if(F.fmtBal){eq(F.fmtBal(-0.0012),'−0.0012','fmtBal −0.0012');eq(F.fmtBal(9.95),'9.9500','fmtBal 9.95')}
 if(F.mmss){eq(F.mmss(185/60),'3 min 05 s','mmss 185 s');eq(F.mmss(2),'2 min','mmss 2 min');eq(F.mmss(-1),'0 min','mmss < 0')}
 if(L.valve){const V=L.valve;eq(V.rate(5).k,'closed','valve 5 closed');eq(+V.rate(6).per.toFixed(3),0.4,'valve 6 = 0.4 drops/s');eq(+V.rate(49).per.toFixed(3),4.895,'valve 49 drops/s');
  eq(+V.rate(50).mL.toFixed(3),0.12,'valve 50 = 0.12 mL/s');eq(+V.rate(100).mL.toFixed(3),0.8,'valve 100 = 0.8 mL/s');
  eq(V.text(0),'Closed','valve words 0');eq(V.text(10),'Dripping: about one drop every 1.2 s','valve words 10');eq(V.text(30),'Dripping: about 3 drops each second','valve words 30');
  eq(V.text(60),'Open: a steady stream','valve words 60');eq(V.text(90),'Wide open: a fast stream','valve words 90');
  if(!/value="37"/.test(V.html(37))||!/aria-valuetext="Dripping: about 4 drops each second"/.test(V.html(37)))fail('valve html: value / valuetext')}
 if(L.buretReader){let e=0;const B=L.buretReader({eye:()=>e,setEye:v=>{e=v}});
  eq(B.buretWords(12.35),'The bottom of the meniscus is between the 12.3 and 12.4 mL marks, about halfway down from the 12.3 mark.','buretWords 12.35');
  eq(B.buretWords(4.0),'The bottom of the meniscus is right on the 4.0 mL mark.','buretWords 4.0');eq(B.buretWords(-0.1),'The bottom of the meniscus is above the 0 mL line, the top line of the scale.','buretWords < 0');
  eq(B.ringWords(),'flat','ringWords at eye level');e=-2;eq(B.ringWords(),'like wider ovals, with the back of each ring showing above the front line','ringWords eye −2');
  /* the drawn level moves 0.035 mL per eye step (the reader's own aria-label says where it is) */
  if(!/between the 12\.2 and 12\.3 mL marks/.test(B.readerSVG(12.35)))fail('readerSVG: eye −2 should show 12.35 − 0.07 = 12.28');e=0}
 if(L.pipetNeck){const P=L.pipetNeck({px:1400,fill:'#fde68a',label:'2-mL pipet neck',A11Y:{meniscus:(d,w,edge)=>d+'|'+w+'|'+edge}});
  eq(P.words(0.01),'14|line|146','pipetNeck words 0.01 mL at 1400 px/mL');eq(P.words(1),'160|line|146','pipetNeck words clamp');
  if(!/fill="#fde68a"/.test(P.svg(0))||!/2-mL pipet neck/.test(P.svg(0)))fail('pipetNeck svg: fill / label')}
 /* student-eye fix 2026-12-02: a unit the box already names is stripped; the student's digits are kept */
 if(typeof L.unitless!=='function'||typeof L.num!=='function'||typeof L.cleanSaved!=='function'||typeof L.unitStrip!=='function')fail('Lab1A.unitless / num / cleanSaved / unitStrip missing');
 else{const U=L.unitless;
  [['16.8304 g','16.8304'],['0.1164 g','0.1164'],['21.6 °C','21.6'],['21.6 C','21.6'],['434.1 nm','434.1'],['723.7 mmHg','723.7'],['723.7 mm Hg','723.7'],['2.7 cm³','2.7'],
   ['-2.0%','-2.0'],['.97%','.97'],['0.997948 g/mL','0.997948'],['1.143 g/ml','1.143'],['2.69076 M','2.69076'],['4.18 J/g C','4.18'],['−12 %','-12'],['1.91 m','1.91'],
   ['265.8 kJ/mol','265.8'],['6.66E14 Hz','6.66E14'],['1.0996x10^7 m^-1','1.0996x10^7'],['10.00 mL','10.00'],['91.9 C','91.9'],['0.996 atm','0.996']].forEach(([a,b])=>eq(U(a),b,'unitless '+a));
  ['16.8304','blue','3 drops','5 min','Zn + I2','216 pennies','2,5 g','abc g',''].forEach(a=>eq(U(a),null,'unitless leaves '+JSON.stringify(a)));
  eq(L.num(' 9.8956 g '),'9.8956','num with unit');eq(L.num('9.8956'),'9.8956','num without unit');eq(L.num('−12'),'-12','num typographic minus');eq(L.num('blue'),'blue','num keeps words');
  const o=L.cleanSaved({a:'0.1164 g',b:{c:['21.6 °C','blue'],d:'3 drops past'},e:5});eq(o.a,'0.1164','cleanSaved top');eq(o.b.c[0],'21.6','cleanSaved array');eq(o.b.c[1],'blue','cleanSaved keeps words');eq(o.b.d,'3 drops past','cleanSaved keeps notes')}
 /* key-idea checklist (2026-12-02): no names before typing, a missing idea is never named, one idea per Hint tap */
 if(!L.ideas||['hits','rev','head','list','hint','count'].some(k=>typeof L.ideas[k]!=='function'))fail('Lab1A.ideas needs hits, rev, head, list, hint and count');
 else{const I=L.ideas,LIST=[['Alpha idea',/alpha/i],['Beta idea',/beta/i],['Gamma idea',/gamma/i]],St={};
  eq(I.list(I.hits(LIST,''),I.rev(St,'q0'),''),'','ideas: no rows before typing');
  if(/Alpha|Beta|Gamma/.test(I.head(3))||!/cover <b>3<\/b> key ideas/.test(I.head(3)))fail('ideas head: '+I.head(3));
  const typed=I.list(I.hits(LIST,'it has beta'),I.rev(St,'q0'),'it has beta');
  if(!/✅ Beta idea/.test(typed)||/Alpha|Gamma/.test(typed)||(typed.match(/One more idea to find/g)||[]).length!==2)fail('ideas while typing: '+typed);
  const h1=I.hint(St,'q0',I.hits(LIST,'it has beta'));if(!h1.named||!/Alpha idea/.test(h1.html)||/Gamma/.test(h1.html))fail('ideas hint 1: '+h1.html);
  const h2=I.hint(St,'q0',I.hits(LIST,'it has beta'));if(!h2.named||!/Gamma idea/.test(h2.html))fail('ideas hint 2: '+h2.html);
  const h3=I.hint(St,'q0',I.hits(LIST,'it has beta'));if(h3.named)fail('ideas hint 3 should name nothing new');
  eq(I.count(St,'q0'),2,'ideas count after 2 named');eq(JSON.stringify(St.ideaRev),'{"q0":[0,2]}','ideas reveals saved');
  const shown=I.list(I.hits(LIST,''),I.rev(St,'q0'),'');if((shown.match(/Think about/g)||[]).length!==2||/Beta/.test(shown))fail('ideas: named hints should show before typing, others not: '+shown);
  eq(I.count({},'q0'),0,'ideas count with no saves')}
 /* stats: once-per-device memory and first-try rule, with a fake localStorage and ddTrack */
 if(L.stats){const store={},sent=[];ctx.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)}};
  win.ddTrack=ev=>sent.push(ev);
  const STAT={lab:'x',code:'Exp X',key:'vlabStats.x.v1',report:false},SEEN={};let B=[{k:'a',t:'T',ok:false,as:false,n:1}];
  const st=vm.runInNewContext('(L,STAT,SEEN,get)=>L.stats(STAT,SEEN,()=>get(),()=>[],()=>false)',ctx)(L,STAT,SEEN,()=>B);
  st.scan();                                  /* first scan on this device: marks finished boxes, sends nothing */
  if(sent.length)fail('stats: first scan sent '+sent.length);
  B=[{k:'a',t:'T',ok:true,as:false,n:1}];st.scan();st.scan();
  if(sent.length!==1)fail('stats: a box must be sent once, sent '+sent.length);
  else if(sent[0].pick!==1||sent[0].correct!==false||sent[0].item!=='x.a'||sent[0].mode!=='x')fail('stats: record '+JSON.stringify(sent[0]))}
}

/* 2 + 3. the labs */
/* a definition of a moved piece, in any of the forms the labs used (lab-specific versions that differ on purpose are allowed:
   0a/1a sfmt with the "10." fix, 7b/2a sigFigs, 2a decs, every lab's own start() / click rule for holds) */
const SHARED_FMT={
 sfmt:"const sfmt=(v,n)=>{if(!isFinite(v))return '—';let s=Number(v).toPrecision(n);if(/e/.test(s))s=Number(s).toString();return s};",
 sigFigs:"function sigFigs(r){if(!r||isNaN(r.v))return 0;let m=r.mant.replace(/^[-+]/,'');const dot=m.includes('.');m=m.replace('.','').replace(/^0+/,'');if(!dot)m=m.replace(/0+$/,'');return m.length}",
 decs:"const decs=r=>{const m=(r.mant||'').split('.');return m.length>1?m[1].length:0};",
 halfUnit:"const halfUnit=(w,n)=>0.5*Math.pow(10,Math.floor(Math.log10(Math.abs(w)||1))-n+1);",
 fmtBal:"const fmtBal=v=>(v<0?'−':'')+Math.abs(v).toFixed(4);",
 mmss:"const mmss=t=>{const s=Math.max(0,Math.round(t*60)),m=Math.floor(s/60),r=s%60;return m+' min'+(r?' '+String(r).padStart(2,'0')+' s':'')};"};
/* phase 2: the labs that must get each piece from Lab1A */
const USES={techniques:[/const vlDlgPlace=Lab1A\.dlgPlace\(\);/,/Lab1A\.valve\.rate/,/Lab1A\.stopcockDrag\(/,/fmtBal=Lab1A\.fmt\.fmtBal/],
 measurements:[/Lab1A\.valve\.rate/,/Lab1A\.stopcockDrag\(/,/fmtBal=Lab1A\.fmt\.fmtBal/],
 observations:[/fmtBal=Lab1A\.fmt\.fmtBal/,/mmss=Lab1A\.fmt\.mmss/],formula:[/fmtBal=Lab1A\.fmt\.fmtBal/,/mmss=Lab1A\.fmt\.mmss/],densities:[/fmtBal=Lab1A\.fmt\.fmtBal/],
 vinegar:[/const vlDlgPlace=Lab1A\.dlgPlace\(\);/,/Lab1A\.dialog\(A11Y\)/,/Lab1A\.buretReader\(/,/Lab1A\.pipetNeck\(\{px:1400,/],
 citric:[/const vlDlgPlace=Lab1A\.dlgPlace\(\);/,/Lab1A\.dialog\(A11Y\)/,/Lab1A\.buretReader\(/,/Lab1A\.pipetNeck\(\{px:900,/]};
const MOVED=[
 ['a11y kit',/const A11Y\s*=\s*\(\(\)\s*=>/],['a11y meniscus()',/function meniscus\s*\(/],['a11y invalid()',/function invalid\s*\(/],['a11y tourOpen()',/function tourOpen\s*\(/],
 ['quickTap',/function quickTap\s*\(|\bquickTap\s*=\s*(function|\()/],['quickTap lastTE',/\blastTE\b/],
 ['clearSticky',/function clearSticky\s*\(|clearSticky\s*=\s*(function|\()/],['stickyKey',/\bstickyKey\b/],
 ['statLog',/function statLog\s*\(/],['statPut',/function statPut\s*\(/],['statSend',/function statSend\s*\(/],
 ['statScan',/function statScan\s*\(/],['statTechSend',/function statTechSend\s*\(/],['loadTrack',/function loadTrack\s*\(|\bloadTrack\s*=\s*(function|\()/],
 ['hold listeners',/\['pointerup','pointercancel','lostpointercapture'\]\.forEach\(t=>btn\.addEventListener/],
 ['hold long-press menu',/btn\.addEventListener\('contextmenu',e=>e\.preventDefault\(\)\)/],
 /* phase 2 (2026-12-02) */
 ['frame dialog placement (vlDlgPlace)',/function vlDlgPlace\s*\(|\bvlTapY\b/],
 ['5f/5l dialog open/close/say',/dlgFrom=ae&&ae!==document\.body\?ae:null|function dlgSay\s*\(/],
 ['5f/5l buret reader',/function buretWords\s*\(|\bringWords\s*=|function readerSVG\s*\(r\)|const eyeRow\s*=|line above the meniscus\. Count the small lines/],
 ['stopcock slider (vRate / vText / valveHTML)',/const vRate\s*=\s*v\s*=>|const vText\s*=\s*v\s*=>|const valveHTML\s*=\s*\(\)\s*=>\s*`/],
 ['stopcock drag zone',/hz\.className='scock'|d0=\{x:ev\.clientX,v:VALVE\}/],
 ['5f/5l pipet neck',/function pipetSVG\s*\(lv\)|const pipWords\s*=\s*lv\s*=>\s*A11Y\.meniscus/]];
for(const lab of LABS){const f=path.join(ROOT,lab,'index.html');const s=fs.readFileSync(f,'utf8');
 const n=s.split(TAG).length-1;if(n!==1){fail(`${lab}: loads ../shared/lab1a.js ${n} times`);continue}
 const tagAt=s.indexOf(TAG),use=s.indexOf('Lab1A.');if(use<0)fail(lab+': never calls Lab1A');else if(use<tagAt)fail(lab+': uses Lab1A before loading it');
 if(!/const A11Y=Lab1A\.a11yKit\(\);/.test(s))fail(lab+': A11Y does not come from Lab1A.a11yKit()');
 if(!/Lab1A\.quickTap\(/.test(s))fail(lab+': no Lab1A.quickTap');
 if(!/var clearSticky=Lab1A\.clearSticky\(/.test(s))fail(lab+': clearSticky does not come from Lab1A.clearSticky (as a var)');
 if(!/Lab1A\.stats\(/.test(s))fail(lab+': no Lab1A.stats');
 if(!/Lab1A\.cleanSaved\(JSON\.parse\(localStorage/.test(s)||!/Lab1A\.unitStrip\(\);/.test(s))fail(lab+': saved state is not unit-cleaned or no Lab1A.unitStrip() (typed units)');
 /* only look inside scripts (the page text may mention these words) */
 const js=[...s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
 for(const [what,re] of MOVED)if(re.test(js))fail(`${lab}: still has its own ${what} (moved to shared/lab1a.js)`);
 for(const [k,t] of Object.entries(SHARED_FMT))if(js.includes(t))fail(`${lab}: still has its own copy of the shared ${k} (use Lab1A.fmt)`);
 for(const re of USES[lab]||[])if(!re.test(js))fail(`${lab}: does not get ${re.source.replace(/\\/g,'')} from Lab1A (phase 2)`);
 /* key-idea checklist (2026-12-02): the old "Include:" list named every idea before typing */
 if(/<b>Include:<\/b>|>Include:<\/p>|'✅':'⬜'/.test(js))fail(`${lab}: still has an "Include:" list that names every key idea (use Lab1A.ideas)`);
 if(!/Lab1A\.ideas\.head\(/.test(js)||!/Lab1A\.ideas\.hint\(/.test(js))fail(`${lab}: no Lab1A.ideas checklist / Hint`);
}
console.log(fails?`check-shared: ${fails} problem(s)`:`check-shared: OK (shared/lab1a.js + ${LABS.length} labs, no moved copies left)`);
process.exit(fails?1:0);
