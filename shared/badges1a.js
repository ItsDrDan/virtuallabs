/* CHEM 1A Make-up Experiments: one illustrated badge per lab, drawn in the same style as the CHEM 3A/3B hub badges
   (shared/badges.js: rounded gradient tile, dark outline, glass shine). Global: Badges1A.lab(id) → 64×64 <svg>, '' if unknown.
   Written for Fresno City College chemistry by Dr. Dan Kwasniewski. */
'use strict';
const Badges1A = (() => {
let n = 0;
const O = '#2b2222', G = 'rgba(255,255,255,.78)';
const disc = (id, c1, c2) => `<defs><radialGradient id="${id}" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>
  <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#${id})"/><rect x="1.5" y="1.5" width="61" height="61" rx="15.5" fill="none" stroke="rgba(0,0,0,.12)"/>`;
const shine = `<path d="M6 18 Q8 7 20 5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/>`;
const txt = (x, y, s, fs = 8, c = O) => `<text x="${x}" y="${y}" font-family="system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif" font-size="${fs}" font-weight="800" text-anchor="middle" fill="${c}">${s}</text>`;
const erl = (x, y, h, c) => { const P = `M${x - 4} ${y} V${y + h * .34} L${x - 14} ${y + h - 3} Q${x - 15} ${y + h} ${x - 11} ${y + h} H${x + 11} Q${x + 15} ${y + h} ${x + 14} ${y + h - 3} L${x + 4} ${y + h * .34} V${y}`;
  return `<path d="${P} Z" fill="${G}"/><path d="M${x - 9.5} ${y + h - 11} L${x - 14} ${y + h - 3} Q${x - 15} ${y + h} ${x - 11} ${y + h} H${x + 11} Q${x + 15} ${y + h} ${x + 14} ${y + h - 3} L${x + 9.5} ${y + h - 11} Z" fill="${c}"/>
  <path d="M${x - 6} ${y} H${x + 6} ${P.slice(1).replace(/^/, 'M')}" fill="none" stroke="${O}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>`; };
const B = {
 /* Fire Salt: wire loop held in a colored flame */
 firesalt: ['#fff1d6', '#f4b860', () => `<path d="M32 56 C20 54 18 42 24 34 C26 40 29 41 29 41 C27 32 31 22 37 16 C37 25 44 30 44 40 C44 50 39 56 32 56 Z" fill="#e0402f" stroke="${O}" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M32 55 C26 54 25 47 28 42 C29 45 31 46 31 46 C31 40 34 35 37 32 C37 38 40 41 40 46 C40 51 37 55 32 55 Z" fill="#ffd166"/>
   <path d="M30 51 C29 48 31 45 32 44 C33 46 35 47 34 51 Z" fill="#a855f7"/>
   <path d="M8 22 L27 41" stroke="#8b949e" stroke-width="3" stroke-linecap="round"/><path d="M8 22 L27 41" stroke="${O}" stroke-width="1" stroke-linecap="round" opacity=".5"/>
   <circle cx="30" cy="44" r="3.6" fill="none" stroke="${O}" stroke-width="1.6"/>`],
 /* Exp 5b: volumetric flask filled to the mark, with g/mL */
 densities: ['#e6f7ec', '#7ccf9a', () => `<path d="M28 8 H36 M29 8 V27 C20 32 15 38 15 45 C15 53 22 57 32 57 C42 57 49 53 49 45 C49 38 44 32 35 27 V8" fill="${G}" stroke="${O}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
   <path d="M29.6 19 V27.6 C21 32.4 16.4 38.2 16.4 45 C16.4 52 22.6 55.6 32 55.6 C41.4 55.6 47.6 52 47.6 45 C47.6 38.2 43 32.4 34.4 27.6 V19 Z" fill="#8fd0f7" opacity=".9"/>
   <ellipse cx="32" cy="16" rx="5.5" ry="1.6" fill="none" stroke="#c2410c" stroke-width="1.6"/>
   <g fill="#fff" stroke="${O}" stroke-width=".8"><circle cx="25" cy="46" r="2.6"/><circle cx="38" cy="42" r="2"/></g><g fill="#7c3aed" stroke="${O}" stroke-width=".8"><circle cx="31" cy="49" r="2"/><circle cx="41" cy="50" r="1.6"/></g>
   ${txt(52, 13, 'g/mL', 7.5, '#14532d')}`],
 /* Exp 5f: buret over a faint-pink Erlenmeyer */
 vinegar: ['#fde7f1', '#ee8fbb', () => `<rect x="29" y="4" width="6" height="26" fill="${G}" stroke="${O}" stroke-width="1.5"/><rect x="29.8" y="12" width="4.4" height="17.2" fill="#cfe6fb"/>
   <g stroke="${O}" stroke-width=".7">${[8, 12, 16, 20, 24].map(y => `<path d="M29 ${y} h2.6"/>`).join('')}</g>
   <rect x="25" y="29.5" width="14" height="4" rx="1.6" fill="#2563eb" stroke="${O}" stroke-width="1"/><path d="M31 33.5 L31.6 37 H32.4 L33 33.5" fill="${G}" stroke="${O}" stroke-width="1"/>
   <circle cx="32" cy="40" r="1.5" fill="#cfe6fb" stroke="${O}" stroke-width=".6"/>${erl(32, 37, 22, '#f9a8d4')}`],
 /* Exp 6a: covered flask in a boiling water bath, vapor escaping */
 volatile: ['#e3f0ff', '#7fb2ee', () => `<path d="M10 30 V54 Q10 58 14 58 H50 Q54 58 54 54 V30" fill="#bfe1fb" stroke="${O}" stroke-width="1.7"/><path d="M8 30 H56" stroke="${O}" stroke-width="1.7" stroke-linecap="round"/>
   <path d="M10 38 Q20 35 32 38 T54 38 V54 Q54 58 50 58 H14 Q10 58 10 54 Z" fill="#7cc0f2" opacity=".85"/>
   <g fill="#fff" stroke="${O}" stroke-width=".7"><circle cx="17" cy="50" r="1.8"/><circle cx="47" cy="47" r="1.5"/><circle cx="44" cy="53" r="1.2"/></g>
   ${erl(32, 14, 40, 'rgba(255,255,255,.5)')}<path d="M26.5 12.5 H37.5 V16 H26.5 Z" fill="#cfd6de" stroke="${O}" stroke-width="1.2"/>
   <path d="M28 9 Q26 6 28 3 M36 9 Q38 6 36 3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><path d="M28 9 Q26 6 28 3 M36 9 Q38 6 36 3" fill="none" stroke="${O}" stroke-width=".6" stroke-linecap="round" opacity=".5"/>`]};
function lab(id){ const b = B[id]; if (!b) return ''; const g = 'b1a' + (++n);
  return `<svg viewBox="0 0 64 64" role="img" aria-hidden="true" focusable="false">${disc(g, b[0], b[1])}${b[2]()}${shine}</svg>`; }
return {lab, ids: Object.keys(B)};
})();
