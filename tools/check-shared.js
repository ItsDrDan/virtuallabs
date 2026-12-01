#!/usr/bin/env node
/* Shared bench engine check (phase 1, 2026-12-01). No browser needed.
   - shared/lab1a.js parses and defines window.Lab1A with every piece the labs call;
   - each of the 12 CHEM 1A labs loads ../shared/lab1a.js?v=1 once, before its own script uses Lab1A;
   - no lab still defines its own copy of a moved piece (so copies don't creep back and fixes are made once);
   - a few number-format spot checks on Lab1A.fmt.
   Run from github/:  NODE_PATH=node_modules ~/.local/node/bin/node virtuallabs/tools/check-shared.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname,'..');
const LABS=['techniques','measurements','observations','formula','densities','vinegar','citric','volatile','hess','spectra','icecream','firesalt'];
const TAG='<script src="../shared/lab1a.js?v=1"></script>';
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};

/* 1. the shared file */
const src=fs.readFileSync(path.join(ROOT,'shared','lab1a.js'),'utf8');
const win={};const ctx={window:win,document:{},matchMedia:()=>({matches:false}),console};
try{vm.runInNewContext(src,ctx)}catch(e){fail('shared/lab1a.js does not run: '+e.message)}
const L=win.Lab1A;
if(!L)fail('window.Lab1A missing');
else{
 for(const k of ['a11yKit','quickTap','clearSticky','stickyWatch','holdEvents','stats'])if(typeof L[k]!=='function')fail('Lab1A.'+k+' is not a function');
 for(const k of ['sfmt','sigFigs','decs','halfUnit'])if(typeof (L.fmt||{})[k]!=='function')fail('Lab1A.fmt.'+k+' is not a function');
 const keys=Object.keys(win);if(keys.length!==1)fail('shared file should define one global, defines: '+keys.join(', '));
 /* 4. number-format spot checks (the shared forms; 0a/1a keep their own sfmt with the "10." fix) */
 const F=L.fmt||{},eq=(got,want,what)=>{if(got!==want)fail(`${what}: got ${got}, want ${want}`)};
 if(F.sfmt){eq(F.sfmt(0.0123456,3),'0.0123','sfmt 0.0123456 to 3');eq(F.sfmt(123456,2),'120000','sfmt no e-notation');eq(F.sfmt(NaN,3),'—','sfmt NaN')}
 if(F.sigFigs){eq(F.sigFigs({v:0.012,mant:'0.0120'}),3,'sigFigs 0.0120');eq(F.sigFigs({v:1200,mant:'1200'}),2,'sigFigs 1200');eq(F.sigFigs({v:NaN}),0,'sigFigs NaN')}
 if(F.decs){eq(F.decs({mant:'12.50'}),2,'decs 12.50');eq(F.decs({mant:'12'}),0,'decs 12')}
 if(F.halfUnit)eq(+F.halfUnit(12.3,3).toFixed(6),0.05,'halfUnit 12.3 at 3 s.f.');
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
 halfUnit:"const halfUnit=(w,n)=>0.5*Math.pow(10,Math.floor(Math.log10(Math.abs(w)||1))-n+1);"};
const MOVED=[
 ['a11y kit',/const A11Y\s*=\s*\(\(\)\s*=>/],['a11y meniscus()',/function meniscus\s*\(/],['a11y invalid()',/function invalid\s*\(/],['a11y tourOpen()',/function tourOpen\s*\(/],
 ['quickTap',/function quickTap\s*\(|\bquickTap\s*=\s*(function|\()/],['quickTap lastTE',/\blastTE\b/],
 ['clearSticky',/function clearSticky\s*\(|clearSticky\s*=\s*(function|\()/],['stickyKey',/\bstickyKey\b/],
 ['statLog',/function statLog\s*\(/],['statPut',/function statPut\s*\(/],['statSend',/function statSend\s*\(/],
 ['statScan',/function statScan\s*\(/],['statTechSend',/function statTechSend\s*\(/],['loadTrack',/function loadTrack\s*\(|\bloadTrack\s*=\s*(function|\()/],
 ['hold listeners',/\['pointerup','pointercancel','lostpointercapture'\]\.forEach\(t=>btn\.addEventListener/],
 ['hold long-press menu',/btn\.addEventListener\('contextmenu',e=>e\.preventDefault\(\)\)/]];
for(const lab of LABS){const f=path.join(ROOT,lab,'index.html');const s=fs.readFileSync(f,'utf8');
 const n=s.split(TAG).length-1;if(n!==1){fail(`${lab}: loads ../shared/lab1a.js ${n} times`);continue}
 const tagAt=s.indexOf(TAG),use=s.indexOf('Lab1A.');if(use<0)fail(lab+': never calls Lab1A');else if(use<tagAt)fail(lab+': uses Lab1A before loading it');
 if(!/const A11Y=Lab1A\.a11yKit\(\);/.test(s))fail(lab+': A11Y does not come from Lab1A.a11yKit()');
 if(!/Lab1A\.quickTap\(/.test(s))fail(lab+': no Lab1A.quickTap');
 if(!/var clearSticky=Lab1A\.clearSticky\(/.test(s))fail(lab+': clearSticky does not come from Lab1A.clearSticky (as a var)');
 if(!/Lab1A\.stats\(/.test(s))fail(lab+': no Lab1A.stats');
 /* only look inside scripts (the page text may mention these words) */
 const js=[...s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
 for(const [what,re] of MOVED)if(re.test(js))fail(`${lab}: still has its own ${what} (moved to shared/lab1a.js)`);
 for(const [k,t] of Object.entries(SHARED_FMT))if(js.includes(t))fail(`${lab}: still has its own copy of the shared ${k} (use Lab1A.fmt)`);
}
console.log(fails?`check-shared: ${fails} problem(s)`:`check-shared: OK (shared/lab1a.js + ${LABS.length} labs, no moved copies left)`);
process.exit(fails?1:0);
