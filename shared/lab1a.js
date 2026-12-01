/* CHEM 1A make-up labs: shared bench engine, phase 1 (2026-12-01). MIT (see ../LICENSE).
   Each lab loads this file just before its own script:  <script src="../shared/lab1a.js?v=1"></script>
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
     Lab1A.fmt                  sfmt, sigFigs, decs, halfUnit (the forms most labs share; 0a/1a sfmt, 2a/7b sigFigs, 2a decs stay in the lab) */
(function(){'use strict';
const Lab1A={v:1};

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
 function send(ev){try{window.ddTrack(Object.assign({game:'virtuallabs',course:'1A',mode:STAT.lab},ev))}catch(e){}}
 function scan(){let B;try{B=boxes()}catch(e){return}let L=log(),n=0;const base=!L,on=typeof window.ddTrack==='function';if(base)L={};
  B.forEach(b=>{if(!b.ok){SEEN[b.k]=b.n||0;return}if(L[b.k]||!base&&!on)return;L[b.k]=1;n++;if(base)return;
   const miss=((b.k in SEEN)?SEEN[b.k]:b.n||0)>0;
   send({topic:STAT.code+' · '+b.t,item:(STAT.lab+'.'+b.k).slice(0,40),correct:!b.as&&!miss,key:0,ver:'out1',pick:b.as?3:miss?1:0})});
  if(n||base)put(L)}
 function techSend(){if(typeof window.ddTrack!=='function')return;let R;try{R=tech()}catch(e){return}const L=log()||{};let n=0;
  R.forEach(r=>{const k='tech.'+r.k;if(L[k])return;L[k]=1;n++;send({topic:STAT.code+' · Technique: '+r.n,item:(STAT.lab+'.'+k).slice(0,40),correct:!!r.ok})});
  if(n)put(L)}
 function loadTrack(){if(window.ddTrack||document.querySelector('script[data-ddtrack]'))return;const s=document.createElement('script');s.src='../shared/track.js?v=1';s.defer=true;s.dataset.ddtrack='1';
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

window.Lab1A=Lab1A;
})();
