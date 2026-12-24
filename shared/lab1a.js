/* CHEM 1A make-up labs: shared bench engine, phase 1 (2026-12-01). MIT (see ../LICENSE).
   Each lab loads this file just before its own script:  <script src="../shared/lab1a.js?v=6"></script>
   It defines one global, window.Lab1A, and nothing else. It does nothing by itself: every piece runs only when a lab calls it,
   at the same point in the lab's script where the lab's own copy used to be, so timing and order are unchanged.
   Before this file each lab had its own copy of these pieces, and every fix had to be made 12 times.
   Keep lab-specific fixes in the lab (or behind an option here); tools/check-shared.js fails if a moved copy creeps back.
     Lab1A.a11yKit()            the a11y kit v1 (Batch 2): const A11Y=Lab1A.a11yKit();
     Lab1A.quickTap(opts)       the iOS quick second-tap guard (bound at touchstart)
     Lab1A.clearSticky(opts)    returns clearSticky(n) for phones (picture stuck to the bottom of the screen)
     Lab1A.stickyWatch(opts)    Batch 6: run clearSticky after a redraw that changed the step, right after a tap
     Lab1A.holdEvents(btn,o)    the press-and-hold button's pointer / key / blur listeners (start and tap stay in the lab)
     Lab1A.stats(...)           anonymous practice stats: once-per-device memory, scan, technique rows, track.js loader
     Lab1A.fmt                  sfmt, sigFigs, decs, halfUnit (the forms most labs share; 0a/1a sfmt, 2a/7b sigFigs, 2a decs stay in the lab)
   Phase 2 (2026-12-02), the bench parts that were the same (ENGINE-PHASE2.md in the audit folder):
     Lab1A.dlgPlace()           inside a Canvas frame, the dialog opens next to the last tap (Browser check 2026-12-01; 0a, 5f, 5l)
     Lab1A.dialog(A11Y)         the reader dialog's openDlg / closeDlg / dlgSay (5f, 5l)
     Lab1A.buretReader(o)       the titration buret reader: close-up, words, eye buttons, reading checks (5f, 5l)
     Lab1A.valve                the stopcock slider: rate, words, HTML (0a, 1a)
     Lab1A.stopcockDrag(sc,o)   drag the stopcock in the picture (0a, 1a)
     Lab1A.pipetNeck(o)         the pipet-neck close-up and its words (5f, 5l)
     Lab1A.fmt.fmtBal, .mmss    balance display (0a, 1a, 2a, 3a, 5b); wait-clock words (2a, 3a)
   Student-eye fixes (2026-12-02): Lab1A.preWatch (pre-lab done → bench in view), Lab1A.unitless / num / cleanSaved / unitStrip
   (a unit typed with a number is stripped and the number is stored).
   Key-idea checklist (2026-12-02): Lab1A.ideas (hits / rev / head / list / hint / count / need / ok / short).
   Bump the ?v= in every lab's <script src> when this file changes (now ?v=7). */
(function(){'use strict';
const Lab1A={v:4};
/* 2026-12-18: while a lab's selfTest() runs, Lab1A.stats sends nothing and marks nothing, so a self-test on the live site never adds
   rows to Game Stats. The page's window.selfTest = function(){...} goes through this setter (this file loads before the lab's script). */
let QUIET=0;
try{let st;Object.defineProperty(window,'selfTest',{configurable:true,get:()=>st,set:f=>{st=typeof f==='function'?function(...a){QUIET++;let r;
 try{r=f.apply(this,a)}catch(e){QUIET--;throw e}if(r&&typeof r.then==='function')return r.finally(()=>{QUIET--});QUIET--;return r}:f}})}catch(e){}

/* ==== a11y kit v1 (Batch 2, 2026-11-29): JS. Same block in every CHEM 1A lab; it never changes answers or scoring. ====
   Each lab calls it once, where the block used to be:  const A11Y=Lab1A.a11yKit();
   Needs in the page: <div id="sr" class="sr" aria-live="polite" aria-atomic="true"> outside #station; #station with no aria-live;
   #obs with tabindex="-1" (no role="status"); the lab's say() calls A11Y.say(msg).
   A11Y.say(html)    one short sentence for screen readers. The only thing that writes to a live region. Timers must not call it.
   focus keep        after any redraw of #station or #modes, if keyboard focus was in there, focus goes back to the control with the
                     same id (or the same first data-* attribute). If that control is gone or disabled: the first control in the
                     nearest parent that has an id (give question boxes / calc rows an id), else #obs, else the station heading.
                     A new station heading always gets focus. Mouse/touch users are not moved (iOS taps do not focus buttons).
   fallback          after a tap/key press that did not call say(), reads the new #obs line once, or the new #scene description
                     (#obs or [data-obs]; #scene or [data-scene]; both need tabindex="-1" / role="img" + aria-label).
   A11Y.meniscus(d,what,edge)  neutral words for where the bottom of a meniscus is: d = drawn px above (+) or below (−) the line
                     in the close-up drawing; what = 'line' / 'mark'; edge = px where it leaves the close-up. No digits, no verdict.
   A11Y.invalid(el,on,fbId)   aria-invalid + aria-describedby on a field after a wrong / right answer.
   A11Y.reduced      true when the device asks for reduced motion (particle views start paused).
   A11Y.tourOpen() / A11Y.tourClose()   call in startTour() / at the end of endTour(): focus goes back where it was.
   A11Y.goMark       append inside a .btn.go label: visually hidden "(suggested)" (the visible › comes from the kit CSS). */
Lab1A.a11yKit=function(){const g=id=>document.getElementById(id),sr=g('sr'),st=g('station');
 let fk=null,said=false,pend='',t=0,actT=0,lastObs='',lastScene='',lastHead='',back=null;
 const plain=h=>{const d=document.createElement('div');d.innerHTML=String(h??'');return d.textContent.replace(/\s+/g,' ').trim()};
 function say(h){const s=plain(h);said=true;if(!sr||!s)return;pend=s;clearTimeout(t);sr.textContent='';t=setTimeout(()=>{sr.textContent=s;pend=''},90)}
 const zoneOf=el=>el&&el.closest?el.closest('#station,#modes'):null;
 function keyOf(el){if(!el||el.nodeType!==1)return null;if(el.id)return '#'+CSS.escape(el.id);
  for(const a of el.attributes)if(a.name.startsWith('data-'))return '['+a.name+'="'+CSS.escape(a.value)+'"]';return null}
 const usable=el=>!!(el&&!el.disabled&&el.getClientRects().length);
 const heading=()=>{const h=st&&st.querySelector('h2');if(h&&!h.hasAttribute('tabindex'))h.tabIndex=-1;return h};
 const put=el=>{if(el)el.focus({preventScroll:true})};
 const obsEl=()=>st&&st.querySelector('#obs,[data-obs]');   /* the status line: #obs, or any element marked data-obs (Fire Salt #flameFb) */
 const FOC='button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],summary';
 document.addEventListener('focusin',e=>{const z=zoneOf(e.target),p=z&&e.target.parentElement&&e.target.parentElement.closest('[id]');
  fk=z?{z:z.id,k:keyOf(e.target),n:p&&p!==z&&z.contains(p)?'#'+CSS.escape(p.id):null}:null});
 /* Chrome fires focusout while a redrawn button is still in the page, so decide a moment later: forget the spot only if the
    student really left (the old element is still there and focus is on <body>, e.g. a click on empty page). */
 document.addEventListener('focusout',e=>{if(e.relatedTarget)return;const t0=e.target;setTimeout(()=>{if(t0.isConnected&&document.activeElement===document.body&&document.hasFocus())fk=null},0)});
 ['pointerdown','keydown','change'].forEach(ev=>document.addEventListener(ev,e=>{if(ev==='keydown'&&(e.key==='Tab'||e.key==='Shift'))return;actT=performance.now();said=false},true));
 function after(){const ae=document.activeElement,h=heading(),ht=h?h.textContent:'';
  if(fk&&(!ae||ae===document.body||!ae.isConnected)){const z=g(fk.z),same=fk.k&&z&&z.querySelector(fk.k),o=obsEl();
   let near=fk.n&&z&&z.querySelector(fk.n);if(near){const c=[...near.querySelectorAll(FOC)].find(usable);if(c)near=c;else if(usable(near)&&!near.hasAttribute('tabindex'))near.tabIndex=-1}
   const el=ht!==lastHead&&h?h:usable(same)?same:usable(near)?near:usable(o)?o:h;put(el);
   if(el&&el===o&&pend&&plain(o.innerHTML)===pend){clearTimeout(t);pend=''}}   /* focus on #obs reads it: skip the copy in #sr */
  const o=obsEl(),ot=o?o.textContent.trim():'',sc=st&&st.querySelector('#scene,[data-scene]'),sl=sc?sc.getAttribute('aria-label')||'':'';
  if(!said&&actT&&performance.now()-actT<1500){if(ot&&ot!==lastObs)say(ot);else if(sl&&sl!==lastScene)say(sl);said=true}
  lastObs=ot;lastScene=sl;lastHead=ht}
 if(st)new MutationObserver(after).observe(st,{childList:true,subtree:true});
 const md=g('modes');if(md)new MutationObserver(after).observe(md,{childList:true});
 function meniscus(d,what='line',edge=Infinity){const a=Math.abs(d),w=d>0?'above':'below';
  if(a>edge)return `The bottom of the meniscus is far ${w} the ${what}, outside the close-up.`;
  if(a<1.5)return `The bottom of the meniscus is touching the ${what}.`;
  return `The bottom of the meniscus is ${a<5?'just '+w+' the '+what+', with a very thin gap':a<14?'a little '+w+' the '+what:a<35?w+' the '+what+', with a clear gap':'far '+w+' the '+what}.`}
 function invalid(el,on,fbId){if(!el)return;if(on){el.setAttribute('aria-invalid','true');if(fbId)el.setAttribute('aria-describedby',fbId)}else el.removeAttribute('aria-invalid')}
 function tourOpen(){const ae=document.activeElement;if(ae&&ae!==document.body&&!ae.closest('#tourpop'))back={el:ae,z:(zoneOf(ae)||{}).id,k:keyOf(ae)}}
 function tourClose(){const ae=document.activeElement,b=back;back=null;if(ae&&ae!==document.body&&ae.isConnected&&!ae.closest('#tourpop'))return;
  let el=b&&(b.el.isConnected?b.el:b.k&&document.querySelector((b.z?'#'+b.z+' ':'')+b.k));put(usable(el)?el:heading())}
 return {say,plain,meniscus,invalid,tourOpen,tourClose,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,goMark:'<span class="sr"> (suggested)</span>'}};
/* ==== end a11y kit v1 JS ==== */

/* ==== iOS quick second tap ====
   iOS Safari: a second quick tap can zoom the page even with touch-action:manipulation, because each tap redraws the station.
   Treat a second tap within 700 ms as a plain click on whatever button is under it.
   Bound to the touched element at touchstart: a redraw can remove the button while the finger is down, and a touchend on a
   removed button never bubbles to document, so a document-level guard would miss it and iOS would zoom (seen on the iPhone 17
   simulator).
   opts.skip      elements under the finger that handle their own touches (default 'input,textarea,select,.hold';
                  5b adds .eyetrack, 1a/0a add .scock, 8a uses its hairline view and sketch, 7b/14b/5f have no .hold buttons)
   opts.bindSkip  2a / 3a: do not bind on touchstart inside these (press-and-hold buttons), and bind without capture */
Lab1A.quickTap=function(o){o=o||{};const skip=o.skip||'input,textarea,select,.hold',bindSkip=o.bindSkip||'';let lastTE=0;
 function quickTap(e){const t=Date.now(),quick=t-lastTE<700;lastTE=t;if(!quick)return;
  const pt=e.changedTouches&&e.changedTouches[0],under=pt?document.elementFromPoint(pt.clientX,pt.clientY):null,tg=(under&&under.closest)?under:e.target;
  if(tg.closest&&tg.closest(skip))return;
  const b=tg.closest&&tg.closest('button,.chip,summary,label');if(b&&b.disabled){e.preventDefault();return}
  e.preventDefault();if(b)b.click()}
 if(bindSkip)document.addEventListener('touchstart',e=>{const t=e.target;if(t&&t.addEventListener&&!(t.closest&&t.closest(bindSkip)))t.addEventListener('touchend',quickTap,{once:true,passive:false})},{passive:true});
 else document.addEventListener('touchstart',e=>{const t0=e.target;if(t0&&t0.addEventListener)t0.addEventListener('touchend',quickTap,{passive:false,once:true})},{passive:true,capture:true});
 return quickTap};

/* ==== clearSticky (Batch 5 in 0a/1a/Fire Salt, Batch 6 everywhere else) ====
   On phones (900 px wide or less) the picture and status line (.scenecol) stick to the bottom of the screen. When a bench opens
   (a new station or a new step) and they cover the bench buttons, scroll just enough to show the buttons above the picture, never
   past the top of the controls. Does nothing on desktop or inside Canvas (the frame does not scroll). Focus is never moved.
   opts.sc / opts.ctl   selectors for the picture column and the controls
   opts.settle          true (Batch 6 labs): measure against where the picture settles at the bottom of the screen
                        (innerHeight minus its height) once the bench is scrolled up; before that it is pulled up to the top of
                        the bench, so measuring from where it is now would take several small scrolls.
                        false (0a, 1a, Fire Salt): measure from the picture's top; up to two more passes do the rest.
   The lab keeps it as a global:  var clearSticky=Lab1A.clearSticky({...});  (var, so window.clearSticky can be switched off
   by the checks to show their phone test is not vacuous) */
Lab1A.clearSticky=function(o){const settle=!!o.settle;
 return function clearSticky(n=0){if(!matchMedia('(max-width:900px)').matches)return;const sc=document.querySelector(o.sc),c=document.querySelector(o.ctl);if(!sc||!c)return;
  const s=sc.getBoundingClientRect(),k=c.getBoundingClientRect(),over=settle?k.bottom+6-Math.max(s.top,innerHeight-s.height):k.bottom-s.top+6;if(over<=1)return;const room=k.top-8;if(room<=0)return;window.scrollBy(0,Math.min(over,room));if(n<2)clearSticky(n+1)}};
/* Batch 6: a redraw only scrolls when the step changed and the student tapped or pressed a key in the last 1.5 s, so timers
   never move the page and taps inside a step never jump.
   opts.ctl       selector for the controls (the step is its .steps li.now, or its h3)
   opts.station   ()=>S.station
   opts.run       ()=>clearSticky()  (looked up each time, so a switched-off window.clearSticky stays off) */
Lab1A.stickyWatch=function(o){
 const stickyKey=()=>{const c=document.querySelector(o.ctl),now=c&&c.querySelector('.steps li.now,h3');return c?o.station()+'|'+(now?now.textContent:''):''};
 let key='',t=0;['pointerdown','keydown','click'].forEach(ev=>document.addEventListener(ev,()=>{t=performance.now()},true));
 const st=document.getElementById('station');if(st)new MutationObserver(()=>{const k=stickyKey();if(k===key)return;key=k;if(k&&performance.now()-t<1500)queueMicrotask(()=>o.run())}).observe(st,{childList:true,subtree:true});
 queueMicrotask(()=>{try{key=stickyKey()}catch(e){}});
 return stickyKey};

/* ==== press-and-hold buttons: the listeners every lab's wireHold / hold shares ====
   The lab keeps its own start() (what may start, the hold record, the tick timer), its stopHold(), and its click / tap rule;
   those differ on purpose from lab to lab. This wires the rest, in the same order and the same way as the labs did:
   a touch never scrolls or zooms from the button, a press (pointer, Space or Enter) starts, a release / cancel / lost capture /
   key up / blur stops, and the long-press menu is off.
   o.start(ptr)  ptr is true for a pointer press (5b uses it), absent for a key press
   o.stop()      the lab's stopHold
   o.mark(kind)  optional, for labs that time taps against presses: 'down' (pointer down, before capture), 'up' (pointer
                 release), 'key' (Space/Enter down, also on repeats), 'keyStart' (Space/Enter down, not a repeat), 'keyUp' */
Lab1A.holdEvents=function(btn,o){const m=k=>{if(o.mark)o.mark(k)};
 btn.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
 btn.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();m('down');try{btn.setPointerCapture(e.pointerId)}catch(_){}o.start(true)});
 ['pointerup','pointercancel','lostpointercapture'].forEach(t=>btn.addEventListener(t,()=>{m('up');o.stop()}));
 btn.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();m('key');if(!e.repeat){m('keyStart');o.start()}}});
 btn.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();m('keyUp');o.stop()}});
 btn.addEventListener('blur',()=>o.stop());btn.addEventListener('contextmenu',e=>e.preventDefault())};

/* ==== anonymous practice stats for Dr. Dan's Professor Hub (../shared/track.js, MIT) ====
   track.js sends only from itsdrdan.github.io and honors Do Not Track / Global Privacy Control (anywhere else it sends nothing).
   One record per answer box, the first time it resolves on this device (ver 'out1': pick 0 = right on the first try,
   1 = right after a miss, 3 = answer shown), and one per technique-summary row the first time the report station shows it.
   Sent: game, course, lab, box or row id, topic, right/wrong. Never names, emails or typed answers.
   What was sent is remembered in localStorage (STAT.key), so 🔄 Start over never sends a box again; boxes finished before
   this code existed are marked sent without sending.
   The lab keeps STAT {lab, code, key, report}, STAT_SEEN, statBoxes() and statTech() (they differ by lab) and calls
     const VLS=Lab1A.stats(STAT,STAT_SEEN,()=>statBoxes(),()=>statTech(),()=>S.station==='report');
   STAT_SEEN: tries on each open box at the last save, so a box solved together with a wrong one in its row still counts as
   first try. */
Lab1A.stats=function(STAT,SEEN,boxes,tech,atReport){
 function log(){try{return JSON.parse(localStorage.getItem(STAT.key)||'null')}catch(e){return null}}
 function put(L){try{localStorage.setItem(STAT.key,JSON.stringify(L))}catch(e){}}
 function send(ev){if(QUIET)return;try{window.ddTrack(Object.assign({game:'virtuallabs',course:'1A',mode:STAT.lab},ev))}catch(e){}}
 function scan(){if(QUIET)return;let B;try{B=boxes()}catch(e){return}let L=log(),n=0;const base=!L,on=typeof window.ddTrack==='function';if(base)L={};
  B.forEach(b=>{if(!b.ok){SEEN[b.k]=b.n||0;return}if(L[b.k]||!base&&!on)return;L[b.k]=1;n++;if(base)return;
   const miss=((b.k in SEEN)?SEEN[b.k]:b.n||0)>0;
   send(Object.assign({topic:STAT.code+' · '+b.t,item:(STAT.lab+'.'+b.k).slice(0,40),correct:!b.as&&!miss,key:0,ver:'out1',pick:b.as?3:miss?1:0},b.as?{slip:'revealed'}:{}))});
  if(n||base)put(L)}
 function techSend(){if(QUIET||typeof window.ddTrack!=='function')return;let R;try{R=tech()}catch(e){return}const L=log()||{};let n=0;
  R.forEach(r=>{const k='tech.'+r.k;if(L[k])return;L[k]=1;n++;send({topic:STAT.code+' · Technique: '+r.n,item:(STAT.lab+'.'+k).slice(0,40),correct:!!r.ok})});
  if(n)put(L)}
 function loadTrack(){if(window.ddTrack||document.querySelector('script[data-ddtrack]'))return;const s=document.createElement('script');s.src='../shared/track.js?v=2';s.defer=true;s.dataset.ddtrack='1';
  s.onload=()=>{scan();if(STAT.report&&atReport())techSend()};document.head.appendChild(s)}
 return {log,put,send,scan,techSend,loadTrack}};

/* ==== number formatting most labs share ====
   sfmt(v,n)      v to n significant figures for display ('—' if not a number). 0a and 1a keep their own sfmt with the
                  Batch 5 fix (9.97 to 2 s.f. is "10.", not "10"); 0a also prints 0 as "0".
   sigFigs(r)     significant figures in a readNum() result. 7b keeps its own (never 0); 2a keeps its own (reads e-notation).
   decs(r)        decimal places in a readNum() result. 2a keeps its own (takes a string).
   halfUnit(w,n)  half of one unit in the last significant place of w at n significant figures. */
Lab1A.fmt={
 sfmt:(v,n)=>{if(!isFinite(v))return '—';let s=Number(v).toPrecision(n);if(/e/.test(s))s=Number(s).toString();return s},
 sigFigs:function sigFigs(r){if(!r||isNaN(r.v))return 0;let m=r.mant.replace(/^[-+]/,'');const dot=m.includes('.');m=m.replace('.','').replace(/^0+/,'');if(!dot)m=m.replace(/0+$/,'');return m.length},
 decs:r=>{const m=(r.mant||'').split('.');return m.length>1?m[1].length:0},
 halfUnit:(w,n)=>0.5*Math.pow(10,Math.floor(Math.log10(Math.abs(w)||1))-n+1)};

/* ==================== phase 2 (2026-12-02): bench parts that were really the same ====================
   Only pieces whose code was the same in the labs moved (numbers passed in where a drawing's scale differs between labs).
   Everything that changes a number, a range, a flag, a hold rule or a message stays in the lab (see ENGINE-PHASE2.md). */

/* ==== dialogs inside a Canvas frame (Browser check 2026-12-01; 0a, 5f, 5l) ====
   In Canvas the frame is as tall as the lab, so a modal dialog centered on the frame opens far from the tap,
   often off screen. Inside a frame, put it next to the last tap (or the focused control). Standalone pages are unchanged.
   The lab calls it once, where the block used to be:  const vlDlgPlace=Lab1A.dlgPlace();
   A tap wins over the focus moves a redraw makes right after it (the a11y kit refocuses controls). */
Lab1A.dlgPlace=function(){let vlTapY=null,vlTapT=0;
 addEventListener('pointerdown',e=>{if(!(e.target.closest&&e.target.closest('dialog'))){vlTapY=e.pageY;vlTapT=performance.now();vlDlgPlace(true)}},true);
 addEventListener('focusin',e=>{const t=e.target;if(performance.now()-vlTapT<1500)return;if(t&&t.getBoundingClientRect&&!(t.closest&&t.closest('dialog'))){vlTapY=t.getBoundingClientRect().top+scrollY;vlDlgPlace(true)}},true);
 function vlDlgPlace(pre){const d=document.getElementById('dlg');if(!d||window.parent===window||(pre?d.open:!d.open))return;   /* pre: placed before it opens, so its first focus does not scroll Canvas to the frame middle */
  const y=vlTapY==null?0:vlTapY;d.style.position='absolute';d.style.margin='0 auto';d.style.bottom='auto';
  const h=pre?(d.vlH||300):(d.vlH=d.offsetHeight),H=Math.max(document.documentElement.scrollHeight,document.body.scrollHeight);d.style.top=Math.max(8,Math.min(y-h/2,H-h-8))+'px'}
 {const vd=document.getElementById('dlg');if(vd&&window.parent!==window)new MutationObserver(()=>vlDlgPlace()).observe(vd,{attributes:true,attributeFilter:['open'],childList:true,subtree:true})}   /* re-placed when it opens or its content changes */
 return vlDlgPlace};

/* ==== the reader dialog's open / close (5f, 5l; 0a keeps its own, which empties the dialog and refocuses by id) ====
   a11y kit v1, lab part: the dialog remembers who opened it and gives focus back (the bench redraw then keeps it on the same id).
   #sr sits outside the modal dialog, which makes it inert while the dialog is open, so the dialog has its own live line (#dlgSay).
     const {openDlg,closeDlg,dlgSay}=Lab1A.dialog(A11Y); */
Lab1A.dialog=function(A11Y){const $=id=>document.getElementById(id);let dlgFrom=null;
 function openDlg(html){const ae=document.activeElement;if(!$('dlg').open)dlgFrom=ae&&ae!==document.body?ae:null;$('dlgBody').innerHTML=html;const d=$('dlg');if(!d.open)d.showModal();const x=$('dlgX');if(x)x.onclick=closeDlg;
  if(!d.onclose)d.onclose=()=>{let f=dlgFrom;dlgFrom=null;if(f&&!f.isConnected&&f.id)f=$(f.id)||$('obs');if(f&&f.isConnected&&(document.activeElement===document.body||!document.activeElement))f.focus({preventScroll:true})}}
 function closeDlg(){const d=$('dlg');if(d.open)d.close()}
 function dlgSay(t){const e=$('dlgSay');if(!e)return;e.textContent='';setTimeout(()=>{e.textContent=A11Y.plain(t)},90)}
 return {openDlg,closeDlg,dlgSay}};

/* ==== buret reader for the titration labs (5f, 5l): eye level / parallax ====
   0a and 1a keep their own readers (other words, a cylinder too, other parallax sizes).
   The lab keeps `let eye` (the checks "see" the eye through it) and passes it in; it also keeps what a reading means for its
   trial (which reading, the note, the flags): BR.open({r,which,note,onRecord(v,par)}).
     const BR=Lab1A.buretReader({eye:()=>eye,setEye:v=>{eye=v},A11Y,fb,openDlg,dlgSay});
   Numbers (unchanged from the labs): the drawn level moves 0.035 mL per eye step; a typed reading is accepted within 0.025 mL of
   the true or the seen level; it counts as parallax when the eye is off level and it is more than 0.012 mL from the true level. */
Lab1A.buretReader=function(o){const $=id=>document.getElementById(id),E=()=>o.eye();
 /* what the ring lines look like (an observation of the picture, not where the eye is) */
 const RING=['flat','like thin ovals','like wider ovals'];
 /* a11y kit v1, lab part (#1): where the bottom of the meniscus is on the buret scale, in words, from the same number the drawing uses
    (r + parallax). It names the two 0.1-mL marks it sits between and about how far: the student still estimates and types the
    2nd decimal. The marks are printed on the picture, so naming them gives nothing away. No verdict. */
 const TENTHS=['','one tenth','two tenths','three tenths','four tenths','','six tenths','seven tenths','eight tenths','nine tenths'];
 /* the picture in words: the ovals' back edge shows above the front line when the eye is above the liquid, below when it is below */
 const ringWords=()=>RING[Math.abs(E())]+(E()?`, with the back of each ring showing ${E()<0?'above':'below'} the front line`:'');
 function buretWords(v){const k=Math.floor(v*10+1e-9),f=Math.round((v*10-k)*10),mk=x=>(x/10).toFixed(1);
  if(v<0)return 'The bottom of the meniscus is above the 0 mL line, the top line of the scale.';
  if(f===0||f===10)return `The bottom of the meniscus is right on the ${mk(f?k+1:k)} mL mark.`;
  return `The bottom of the meniscus is between the ${mk(k)} and ${mk(k+1)} mL marks, ${f===5?'about halfway':'about '+TENTHS[f]+' of the way'} down from the ${mk(k)} mark.`}
 function readerSVG(r){const eye=E(),lo=Math.max(-0.3,Math.floor((r-0.6)*10)/10),hi=lo+1.2,px=34,top=20,H=top*2+(hi-lo)*10*px;
  const y=v=>top+(v-lo)*10*px,ry=Math.abs(eye)*5,off=eye*0.035;
  const ring=(yy,front)=>{if(!ry)return front?`M100 ${yy} H190`:'';const sweep=(eye<0)===front?0:1;return `M100 ${yy} A45 ${ry} 0 0 ${sweep} 190 ${yy}`};
  let s=`<svg class="zoom" viewBox="0 0 280 ${H}" role="img" aria-label="Close-up of the buret scale from ${Math.max(0,lo).toFixed(1)} to ${hi.toFixed(1)} mL: a numbered line every 1 mL and a small line every 0.1 mL. The ring lines look ${ringWords()}. ${buretWords(r+off)}"><rect x="100" y="0" width="90" height="${H}" fill="#f8fbff" stroke="#94a3b8"/>`;
  for(let k=Math.ceil(lo*10);k<=Math.floor(hi*10);k++)if(k%5===0&&ry)s+=`<path d="${ring(y(k/10),false)}" stroke="#64748b" stroke-width="1.1" stroke-dasharray="3 3" fill="none"/>`;
  const yl=y(r+off);
  s+=`<path d="M100 ${yl-9} Q145 ${yl+9} 190 ${yl-9} L190 ${H} L100 ${H} Z" fill="#cfe8ff" opacity=".75"/><path d="M100 ${yl-9} Q145 ${yl+9} 190 ${yl-9}" stroke="#1e293b" stroke-width="2.6" fill="none"/>`;
  if(ry)s+=`<ellipse cx="145" cy="${yl-3}" rx="45" ry="${ry*0.8}" fill="none" stroke="#475569" stroke-width="1" opacity=".6"/>`;
  for(let k=Math.ceil(lo*10);k<=Math.floor(hi*10);k++){const v=k/10,yy=y(v),major=k%10===0,mid=k%5===0;
   if(mid)s+=`<path d="${ring(yy,true)}" stroke="#111" stroke-width="${major?2.2:1.6}" fill="none"/>`;
   else s+=`<line x1="100" x2="124" y1="${yy}" y2="${yy}" stroke="#111" stroke-width="1.3"/>`;
   if(major&&v>=0)s+=`<text x="88" y="${yy+6}" text-anchor="end" font-size="20" font-weight="700" fill="#111">${v.toFixed(0)}</text>`}
  return s+`<text x="200" y="16" font-size="13" fill="#475569">mL</text></svg>`}
 /* p.r true level, p.which 'initial' / 'final' / null (look only), p.note the tip under the picture,
    p.onRecord(v,par): the typed reading passed the checks; the lab records it (and closes the dialog) */
 function open(p){const r=p.r,which=p.which,fb=o.fb,A11Y=o.A11Y;
  const eyeRow=()=>`<button class="btn lab" id="eyeUp">▲ Raise eye</button><button class="btn lab" id="eyeDn">▼ Lower eye</button><span>The ring lines look <b>${RING[Math.abs(E())]}</b>.</span>`;
  o.openDlg(`<h3 style="margin-top:0" id="dlgTitle">🔍 Read the buret</h3><p class="tip" style="font-size:15px">Small lines are 0.1 mL. Move your eye with ▲ and ▼, then type what you read.</p>
  <div class="eye" id="eyeRow">${eyeRow()}</div><p class="sr" id="dlgSay" aria-live="polite" aria-atomic="true"></p>
  <div class="inline"><div><label for="rd" style="font-weight:800;font-size:14px">📝 Reading (mL)</label><input id="rd" class="num" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="2 decimal places" aria-describedby="rdMsg"></div>
  ${which?`<button class="btn check" id="rdRec">Record ${which}</button>`:''}</div><div id="rdMsg" role="status"></div><div id="rdSvg">${readerSVG(r)}</div>
  <p class="tip">${p.note}</p>
  <div class="btnrow"><button class="btn hint" id="rdHint" aria-label="Hint: reading the buret">💡 Hint</button><button class="btn lab" id="dlgX">Close</button></div>`);
  $('rdHint').onclick=()=>{$('rdMsg').innerHTML=fb('Move your eye until the ring lines look flat, not like ovals: then your eye is level with the liquid. NaOH is clear, so read the <b>bottom of the curved surface</b> (the meniscus). Estimate one more digit past the 0.1-mL lines.','info')};
  const wireE=()=>{$('eyeUp').onclick=()=>{o.setEye(Math.max(-2,E()-1));redraw('eyeUp')};$('eyeDn').onclick=()=>{o.setEye(Math.min(2,E()+1));redraw('eyeDn')}};
  /* a11y kit v1 (#10): the ▲/▼ row is redrawn, so the pressed eye button gets focus back (keyboard only), and the new look is spoken */
  const redraw=id=>{const kb=document.activeElement&&document.activeElement.id===id;$('rdSvg').innerHTML=readerSVG(r);$('eyeRow').innerHTML=eyeRow();wireE();
   if(kb)$(id).focus({preventScroll:true});o.dlgSay(`The ring lines look ${ringWords()}. ${buretWords(r+E()*0.035)}`)};wireE();
  $('rd').onkeydown=e=>{if(e.key==='Enter'&&which){e.preventDefault();$('rdRec').click()}};
  $('rd').oninput=()=>$('rd').removeAttribute('aria-invalid');
  if(which)$('rdRec').onclick=()=>{const v=$('rd').value.trim();const msg=m=>{$('rdMsg').innerHTML=fb(m,'bad');A11Y.invalid($('rd'),true,'rdMsg')};
   if(!/^\d*\.?\d+$/.test(v)){msg('Type the reading as a number, like the scale shows.');return}
   const d=(v.split('.')[1]||'').length,val=+v,eye=E(),app=r+eye*0.035;
   if(d!==2){msg('Record buret readings to <b>2 decimal places</b>: the small lines are 0.1 mL, and you estimate the next digit.');return}
   if(Math.abs(val-r)>0.025&&Math.abs(val-app)>0.025){msg('Look again. Find the last numbered line above the meniscus. Count the small lines (0.1 mL each) down to the bottom of the curve. Then estimate the second decimal.');return}
   const par=eye!==0&&Math.abs(val-r)>0.012;
   p.onRecord(v,par)}}
 return {RING,TENTHS,ringWords,buretWords,readerSVG,open}};

/* ==== the stopcock (0a, 1a): the slider's rate and words, its HTML, and dragging the stopcock in the picture ====
   The valve loop (what the flow does to the buret) and the hold button stay in each lab: they differ (0a's outflow / drops and
   save(); 1a's burStream / burDrip / burClosed).
     const vRate=Lab1A.valve.rate,vText=Lab1A.valve.text,valveHTML=()=>Lab1A.valve.html(VALVE);
   Slider 0–100: under 6 closed; 6–50 drops, 0.4 to 5 drops a second; 50–100 a stream, 0.12 to 0.8 mL a second. */
{const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const vRate=v=>{const p=v/100;if(p<0.06)return {k:'closed'};if(p<0.5)return {k:'drops',per:0.4+(p-0.06)/0.44*4.6};return {k:'stream',mL:0.8*(0.15+0.85*(p-0.5)/0.5)}};
 const vText=v=>{const R=vRate(v);return R.k==='closed'?'Closed':R.k==='drops'?`Dripping: about ${R.per<1?'one drop every '+(1/R.per).toFixed(1)+' s':(Math.round(R.per)===1?'one drop':Math.round(R.per)+' drops')+' each second'}`:R.mL>0.55?'Wide open: a fast stream':'Open: a steady stream'};
 const html=v=>`<div class="grp">Stopcock: turn it (drag the slider, or drag the stopcock in the picture)</div>
 <div class="valve"><small>Closed</small><input type="range" id="valve" min="0" max="100" step="1" value="${v}" aria-label="Stopcock: how far it is turned open" aria-valuetext="${esc(vText(v))}"><small>Wide open</small></div><p class="vtx" id="vtx">${esc(vText(v))}</p>`;
 Lab1A.valve={rate:vRate,text:vText,html}}
/* drag the stopcock in the picture (sideways): a 44-px (or larger) zone over the stopcock, 0.8 slider steps per px.
   sc = the element that holds the picture; o.pic() = the picture's <svg>; o.w × o.h its viewBox; o.x, o.y the stopcock in it
   (0a: 420 × 340, 206, 232; 1a: 400 × 300, 200, 233); o.get() / o.set(v) the slider value; o.up() after a drag (0a saves). */
Lab1A.stopcockDrag=function(sc,o){let hz=sc.querySelector('.scock');if(!hz){hz=document.createElement('div');hz.className='scock';hz.setAttribute('aria-hidden','true');hz.title='Drag sideways to turn the stopcock';sc.appendChild(hz)}
 const placeHz=()=>{const sv=o.pic();if(!sv)return;const R0=sv.getBoundingClientRect(),E=sc.getBoundingClientRect(),kk=Math.min(R0.width/o.w,R0.height/o.h),ox=R0.left-E.left+(R0.width-o.w*kk)/2,oy=R0.top-E.top+(R0.height-o.h*kk)/2;
  Object.assign(hz.style,{left:(ox+o.x*kk-Math.max(44,44*kk)/2)+'px',top:(oy+o.y*kk-Math.max(44,32*kk)/2)+'px',width:Math.max(44,44*kk)+'px',height:Math.max(44,32*kk)+'px'})};
 placeHz();requestAnimationFrame(placeHz);
 let d0=null;hz.onpointerdown=ev=>{ev.preventDefault();try{hz.setPointerCapture(ev.pointerId)}catch(_){}d0={x:ev.clientX,v:o.get()};hz.classList.add('on')};
 hz.onpointermove=ev=>{if(d0)o.set(d0.v+(ev.clientX-d0.x)*0.8)};
 hz.onpointerup=hz.onpointercancel=()=>{d0=null;hz.classList.remove('on');if(o.up)o.up()};
 hz.addEventListener('touchstart',ev=>{if(ev.cancelable)ev.preventDefault()},{passive:false});
 return hz};

/* ==== pipet neck close-up for the titration labs (5f 2-mL pipet, 5l 10-mL pipet) ====
   lv = mL above (+) or below (−) the line. The drawing is the same; the lab passes its scale and colors:
   5f px 1400 (per mL), fill '#fde68a', '2-mL pipet neck'; 5l px 900, '#d9f99d', '10-mL pipet neck'.
   a11y kit v1, lab part (#2): words() says where the meniscus is, from the drawing's own numbers (line at y 160, the top of the
   close-up 146 px above it). Position only: no digits, no verdict. 0a, 1a and 5b keep their own pipet drawings (other sizes).
     const PN=Lab1A.pipetNeck({px:1400,fill:'#fde68a',label:'2-mL pipet neck',A11Y}),pipWords=PN.words,pipetSVG=PN.svg; */
Lab1A.pipetNeck=function(o){const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const words=lv=>o.A11Y.meniscus(clamp(lv*o.px,-60,160),'line',146);
 function svg(lv){const H=220,line=160,px=o.px,yl=Math.max(14,line-lv*px);
  let s=`<svg class="zoom pipzoom" viewBox="0 0 200 ${H}" role="img" aria-label="Close-up of the pipet neck and its calibration line. ${words(lv)}"><rect x="80" y="0" width="40" height="${H}" fill="#f8fbff" stroke="#94a3b8" stroke-width="1.5"/>`;
  s+=`<path d="M80 ${yl-7} Q100 ${yl+7} 120 ${yl-7} L120 ${H} L80 ${H} Z" fill="${o.fill}" opacity=".55"/><path d="M80 ${yl-7} Q100 ${yl+7} 120 ${yl-7}" stroke="#1e293b" stroke-width="2.2" fill="none"/>`;
  s+=`<line x1="62" x2="138" y1="${line}" y2="${line}" stroke="#b91c1c" stroke-width="2"/><text x="142" y="${line+4}" font-size="11" fill="#b91c1c" font-weight="700">line</text>`;
  return s+`<text x="6" y="16" font-size="11" fill="#475569">${o.label}</text></svg>`}
 return {words,svg}};

/* ==== balance display and clock words (phase 2) ====
   fmtBal(v)  4 decimal places with a real minus sign (0a, 1a, 2a, 3a, 5b). Each lab keeps its own balRead / tare / record flow.
   mmss(t)    t minutes as "3 min 05 s" (2a, 3a: the wait clock). */
Lab1A.fmt.fmtBal=v=>(v<0?'−':'')+Math.abs(v).toFixed(4);
Lab1A.fmt.mmss=t=>{const s=Math.max(0,Math.round(t*60)),m=Math.floor(s/60),r=s%60;return m+' min'+(r?' '+String(r).padStart(2,'0')+' s':'')};

/* ==== pre-lab done → bench (student-eye fix, 2026-12-02) ====
   In labs where the bench is drawn in place of the pre-lab (5f, 5l, 3a, 5b, 2a, 7b, 14b), the last right answer swapped the page
   under the student, who was left looking at the videos or an empty table far below. When the pre-lab turns done right after a
   tap or key, bring the top of the station into view (Canvas: ask it to scroll up) and say so (a green line at the top of the
   station until the next redraw, and the screen reader line).
     Lab1A.preWatch({done:()=>preDone(),say:m=>A11Y.say(m)}); */
Lab1A.preWatch=function(o){const st=document.getElementById('station');if(!st)return;let was=null,t=0;
 ['pointerdown','keydown','click'].forEach(ev=>document.addEventListener(ev,()=>{t=performance.now()},true));
 queueMicrotask(()=>{try{was=!!o.done()}catch(e){}});
 new MutationObserver(()=>{let d;try{d=!!o.done()}catch(e){return}
  if(was===false&&d&&performance.now()-t<1500){const top=st.getBoundingClientRect().top;if(top<0||top>innerHeight*0.6)window.scrollBy(0,top-10);
   if(window.parent!==window)try{parent.postMessage({subject:'lti.scrollToTop'},'*')}catch(e){}
   const m='✅ Pre-lab done. The bench is open.';if(!document.getElementById('preDoneNote'))st.insertAdjacentHTML('afterbegin',`<div class="fb good" id="preDoneNote">${m}</div>`);try{if(o.say)o.say(m)}catch(e){}}
  was=d}).observe(st,{childList:true})};

/* ==== typed units (student-eye fix, 2026-12-02) ====
   A unit the box already names is stripped and accepted: "0.1164 g", "21.6 °C", "434.1 nm", "723.7 mmHg", "2.7 cm³", "-2.0%".
   Before this, a Record box took "0.1164 g" with a ✅, stored the text, and later math turned to NaN (the student-eye blocker).
     Lab1A.unitless(s)    the number part of s when s is a number followed only by a unit (else null). Keeps the student's digits
                          (sig figs and decimal places do not change); a typographic minus becomes "-"; ".97" stays ".97".
     Lab1A.num(s)         unitless(s) if there was a unit, else s trimmed (a typographic minus becomes "-"): use it wherever a lab
                          stores what was typed.
     Lab1A.cleanSaved(o)  for a saved state: every string that is a number + unit becomes the number (labs saved the text before).
     Lab1A.unitStrip()    once per lab: just before a tap on a button, Enter in a box, or a change, every text box whose value is
                          a number + unit is rewritten to the number (an input event follows, so the lab's own copy updates).
                          So every Record and Check handler, and everything they store, only ever sees the number. */
{const UTOK='(?:°\\s?[CF]|°|mm\\s?Hg|in\\.?\\s?Hg|torr|atm|cm³|cm3|mL|ml|L|nm|mg|kg|g|mol|M|m(?:\\^?-1|⁻¹)?|kJ|J|K|C|Hz|s(?:\\^?-1|⁻¹)?|%|percent)';
 const UNIT_RE=new RegExp('^'+UTOK+'(?:\\s*[\\/·*]?\\s*\\(?\\s*'+UTOK+'\\s*\\)?)*\\.?$');
 const NUM_RE=/^([-+−–]?(?:\d+\.?\d*|\.\d+)(?:\s*(?:[eE][-+−]?\d+|(?:×|x|X|\*)\s*10\s*\^?\s*\(?[-+−]?\d+\)?))?)\s*(.*)$/;
 function unitless(s){const t=String(s??'').trim(),m=t.match(NUM_RE);if(!m||!m[2])return null;let u=m[2].trim();if(u[0]==='/')u=u.slice(1).trim();
  if(!u||!UNIT_RE.test(u))return null;return m[1].replace(/\s+/g,'').replace(/[−–]/g,'-')}
 Lab1A.unitless=unitless;
 /* a plain number typed with a typographic minus ("−12") gets a plain hyphen-minus, so the MyOpenMath list shows "-12" */
 const tidy=s=>{const u=unitless(s);if(u!=null)return u;const t=String(s??'').trim(),m=t.match(NUM_RE);return m&&!m[2]&&/[−–]/.test(t)?m[1].replace(/\s+/g,'').replace(/[−–]/g,'-'):null};
 Lab1A.num=s=>{const u=tidy(s);return u!=null?u:String(s??'').trim()};
 Lab1A.cleanSaved=function(o){const walk=x=>{if(Array.isArray(x)){x.forEach((v,i)=>{if(typeof v==='string'){const u=unitless(v);if(u!=null)x[i]=u}else if(v&&typeof v==='object')walk(v)})}
   else if(x&&typeof x==='object')for(const k of Object.keys(x)){const v=x[k];if(typeof v==='string'){const u=unitless(v);if(u!=null)x[k]=u}else if(v&&typeof v==='object')walk(v)}};
  try{walk(o)}catch(e){}return o};
 let on=false;
 Lab1A.unitStrip=function(){if(on)return;on=true;
  const SEL='input:not([type]),input[type=text],input[type=search],input[type=number]';
  const fix=root=>{(root||document).querySelectorAll(SEL).forEach(el=>{if(el.readOnly||el.disabled)return;const u=tidy(el.value);if(u==null||u===el.value)return;
   el.value=u;try{el.dispatchEvent(new Event('input',{bubbles:true}))}catch(e){}})};
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button,[role=button],.chip');if(b)fix()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.matches&&e.target.matches(SEL))fix()},true);
  document.addEventListener('change',e=>{if(e.target&&e.target.matches&&e.target.matches(SEL))fix()},true)}}

/* ==== key-idea checklist (his call, 2026-12-02: "try not to give away answers if possible only hints if needed") ====
   Before, every written answer showed "Include:" with each key idea named, which handed over the answer. Now:
     before typing        no idea names, only "Your answer should cover N key ideas."
     while typing         a covered idea shows as "✅ <idea>" (it is already in the student's words); a missing one shows as
                          "⬜ One more idea to find", with no name
     💡 Hint (one per question)  each tap names the next missing idea ("💡 Think about: <idea>"); reveals are saved in S.ideaRev
                          and show in the list as "⬜ 💡 Think about: <idea>" until the student covers it
   The sample-answer rule, the "human error" and copy-the-sample warnings stay in each lab. Printed reports never list ideas.
     Lab1A.ideas.hits(list,text)        [[label, covered]] for a lab's [[label, RegExp], ...] list
     Lab1A.ideas.rev(S,key)             the saved reveal list for one question (an array of idea indexes), made if missing
     Lab1A.ideas.head(n)                the "Your answer should cover N key ideas." line
     Lab1A.ideas.list(hits,rev,text)    the <li> rows (none before typing unless a hint was taken)
     Lab1A.ideas.hint(S,key,hits)       a Hint tap: names the next missing idea, saves it; returns {html, said, named}
     Lab1A.ideas.count(S,key)           how many ideas were named by hints for one question (for the report)
   Accept rule (his call, 2026-12-02: written answers are not accepted just for length). An answer finishes its box when it is
   15+ characters AND covers at least half its key ideas, rounded up (1 of 1, 1 of 2, 2 of 3, 2 of 4, 3 of 5 ...). Escape so no one
   is stuck: once 💡 Hint has named every idea the answer still misses, 15+ characters alone finishes it.
     Lab1A.ideas.need(n)                how many of n ideas an answer must cover (half, rounded up)
     Lab1A.ideas.ok(list,text,rev)      true when the answer finishes its box (list = the lab's [[label, RegExp], ...]; rev = saved reveals)
     Lab1A.ideas.short(list,text,rev)   the "✍️ Cover at least N key ideas ..." line while an answer is 15+ characters but short of
                                        ideas, else '' (names no idea) */
{const plain=s=>String(s??'').replace(/<[^>]+>/g,'');
 const I={};
 I.hits=(list,text)=>(list||[]).map(([l,re])=>[l,!!(re&&re.test(String(text||'')))]);
 I.rev=(S,key)=>{if(!S.ideaRev||typeof S.ideaRev!=='object'||Array.isArray(S.ideaRev))S.ideaRev={};const r=S.ideaRev[key];
  if(!Array.isArray(r))S.ideaRev[key]=[];return S.ideaRev[key]};
 I.head=n=>`<p class="tip ideahead" style="margin:6px 0 0">Your answer should cover <b>${n}</b> key idea${n===1?'':'s'}.</p>`;
 I.list=(hits,rev,text)=>{const typed=String(text||'').trim().length>0,R=rev||[];if(!typed&&!R.length)return '';
  return hits.map(([l,h],k)=>h?`<li>✅ ${l}</li>`:R.includes(k)?`<li>⬜ 💡 Think about: ${l}</li>`:'<li>⬜ One more idea to find</li>').join('')};
 I.hint=(S,key,hits)=>{const R=I.rev(S,key);const k=hits.findIndex(([,h],j)=>!h&&!R.includes(j));
  if(k>=0){R.push(k);const l=hits[k][0];return {named:true,html:`<p style="margin:6px 0 0"><b>💡 Think about:</b> ${l}</p>`,said:'Think about: '+plain(l)}}
  const left=hits.filter(([,h])=>!h).length;
  const m=left?'Every key idea you still need is named in the list. Put each one in your own words.':'You have covered every key idea.';
  return {named:false,html:`<p style="margin:6px 0 0">${m}</p>`,said:m}};
 I.count=(S,key)=>S&&S.ideaRev&&Array.isArray(S.ideaRev[key])?S.ideaRev[key].length:0;
 I.need=n=>Math.ceil((+n||0)/2);
 I.ok=(list,text,rev)=>{const t=String(text||'').trim();if(t.length<15)return false;const h=I.hits(list,t);if(!h.length)return true;
  if(h.filter(([,x])=>x).length>=I.need(h.length))return true;const R=Array.isArray(rev)?rev:[];return h.every(([,x],k)=>x||R.includes(k))};
 I.short=(list,text,rev)=>{const t=String(text||'').trim();if(t.length<15||I.ok(list,t,rev))return '';const n=I.need((list||[]).length);
  return `<p class="tip ideashort" style="margin:6px 0 0">✍️ Cover at least <b>${n}</b> key idea${n===1?'':'s'} to finish this answer. 💡 Hint can help.</p>`};
 Lab1A.ideas=I}

window.Lab1A=Lab1A;
})();
/* practice calculator: the shared ddCalc (games/brand/calc.v2.js) adds a Calculator button after each Hint button in a question's button row and near the top of the page */
(function(){if(typeof document==='undefined'||typeof window==='undefined'||typeof document.querySelector!=='function'||!document.head||window.ddCalc||document.querySelector('script[src*="brand/calc.v"]'))return;window.ddCalcOpts={hint:'.btnrow > button.hint',top:'#tourSlot,header.hero'};var s=document.createElement('script');s.src='https://itsdrdan.github.io/games/brand/calc.v2.js';document.head.appendChild(s)})();
