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
 /* Exp 0a: buret with a hanging drop */
 techniques: ['#eef2ff', '#93a4ef', () => `<rect x="28" y="4" width="8" height="38" fill="${G}" stroke="${O}" stroke-width="1.6"/><rect x="29" y="16" width="6" height="25.4" fill="#bfe1fb"/>
   <g stroke="${O}" stroke-width=".8">${[9, 14, 19, 24, 29, 34].map((y, i) => `<path d="M28 ${y} h${i % 5 ? 3 : 5}"/>`).join('')}</g>
   <rect x="23" y="42" width="18" height="5" rx="2" fill="#2563eb" stroke="${O}" stroke-width="1.1"/><path d="M30.6 47 L31.4 53 H32.6 L33.4 47" fill="${G}" stroke="${O}" stroke-width="1.1"/>
   <path d="M32 55 C30 58 30 60 32 60 C34 60 34 58 32 55 Z" fill="#7cc0f2" stroke="${O}" stroke-width=".9"/>`],
 /* Exp 1a: graduated cylinder with a penny */
 measurements: ['#e6f5ff', '#86c5ee', () => `<path d="M20 6 H34 L32 9 V52 H22 V9 Z" fill="${G}" stroke="${O}" stroke-width="1.6" stroke-linejoin="round"/><path d="M22.8 26 V51.2 H31.2 V26 Z" fill="#9ed2f5"/>
   <path d="M22.8 26 Q27 29 31.2 26" fill="none" stroke="${O}" stroke-width="1"/><g stroke="${O}" stroke-width=".8">${[14, 20, 26, 32, 38, 44].map(y => `<path d="M22 ${y} h4"/>`).join('')}</g>
   <path d="M14 52 H40 L37 58 H17 Z" fill="#cfd6de" stroke="${O}" stroke-width="1.3" stroke-linejoin="round"/>
   <circle cx="46" cy="44" r="9" fill="#c8793b" stroke="${O}" stroke-width="1.5"/><circle cx="46" cy="44" r="6.3" fill="none" stroke="#8a4b1d" stroke-width="1"/>${txt(46, 46.6, '1¢', 7, '#5a2e0f')}`],
 /* Exp 2a: copper wire turning blue in a beaker */
 observations: ['#e3f4f7', '#7cc8d6', () => `<path d="M13 22 V53 Q13 57 17 57 H47 Q51 57 51 53 V22" fill="${G}" stroke="${O}" stroke-width="1.7"/><path d="M11 22 H53" stroke="${O}" stroke-width="1.7" stroke-linecap="round"/>
   <path d="M13.8 34 H50.2 V53 Q50.2 56.2 47 56.2 H17 Q13.8 56.2 13.8 53 Z" fill="#3b9bd8" opacity=".85"/>
   <path d="M24 8 C34 12 26 20 34 24 C42 28 30 34 38 40 C44 45 34 48 36 52" fill="none" stroke="#c2662d" stroke-width="3" stroke-linecap="round"/>
   <path d="M24 8 C34 12 26 20 34 24 C42 28 30 34 38 40 C44 45 34 48 36 52" fill="none" stroke="${O}" stroke-width=".7" stroke-linecap="round" opacity=".6"/>
   <path d="M44 14 Q47 10 44 6 M49 16 Q52 12 49 8" fill="none" stroke="#b45309" stroke-width="1.6" stroke-linecap="round"/>`],
 /* Exp 3a: zinc + iodine in a flask, ZnI2 formula */
 formula: ['#f1ecff', '#b09ae8', () => `${erl(28, 12, 42, 'rgba(180,120,60,.55)')}
   <g fill="#9ca3af" stroke="${O}" stroke-width=".8"><rect x="20" y="47" width="5" height="4" rx="1"/><rect x="28" y="48" width="5" height="4" rx="1"/><rect x="35" y="47" width="4" height="4" rx="1"/></g>
   <g fill="#5b2a86" stroke="${O}" stroke-width=".7"><path d="M22 41 l3 -2 l2 3 l-3 2 Z"/><path d="M31 40 l3 -1 l1 3 l-3 1 Z"/></g>
   <rect x="38" y="6" width="22" height="14" rx="4" fill="#fff" stroke="${O}" stroke-width="1.3"/>${txt(49, 16.5, 'ZnI₂', 8.5, '#4c1d95')}`],
 /* Exp 5l: soda can + pink flask */
 citric: ['#e9f9ec', '#86d49a', () => `<rect x="10" y="12" width="18" height="40" rx="3" fill="#22c55e" stroke="${O}" stroke-width="1.6"/><rect x="10" y="12" width="18" height="5" rx="2" fill="#cbd5e1" stroke="${O}" stroke-width="1.2"/>
   <rect x="12" y="26" width="14" height="12" rx="2" fill="#fff" opacity=".85"/>${txt(19, 34.5, 'pop', 6.5, '#166534')}
   <g fill="#fff" stroke="${O}" stroke-width=".6" opacity=".9"><circle cx="14" cy="46" r="1.2"/><circle cx="22" cy="44" r="1"/></g>
   ${erl(44, 26, 30, '#f9a8d4')}<path d="M44 8 V22" stroke="${O}" stroke-width="1.6"/><circle cx="44" cy="24" r="1.4" fill="#cfe6fb" stroke="${O}" stroke-width=".6"/>`],
 /* Exp 7b: coffee-cup calorimeter with thermometer */
 hess: ['#eef7ff', '#7aa9e6', () => `<path d="M14 24 L18 56 Q18 58 20 58 H44 Q46 58 46 56 L50 24 Z" fill="#fff" stroke="${O}" stroke-width="1.7" stroke-linejoin="round"/>
   <path d="M17 34 L19.4 55 H44.6 L47 34 Z" fill="#2563eb" opacity=".75"/><rect x="12" y="21" width="40" height="5" rx="2" fill="#e5e7eb" stroke="${O}" stroke-width="1.3"/>
   <rect x="38" y="4" width="5" height="40" rx="2.5" fill="#fff" stroke="${O}" stroke-width="1.3"/><rect x="39.3" y="20" width="2.4" height="22" fill="#ef4444"/><circle cx="40.5" cy="45" r="3.2" fill="#ef4444" stroke="${O}" stroke-width="1.2"/>
   <path d="M22 16 Q20 12 22 8 M28 16 Q26 12 28 8" fill="none" stroke="#f97316" stroke-width="1.8" stroke-linecap="round"/>`],
 /* Exp 8a: spectroscope with colored lines */
 spectra: ['#1f2440', '#3b3f6b', () => `<rect x="6" y="18" width="52" height="24" rx="4" fill="#0f1226" stroke="#c7d2fe" stroke-width="1.4"/>
   ${[['#7c3aed', 12], ['#2563eb', 20], ['#10b981', 31], ['#facc15', 40], ['#ef4444', 51]].map(([c, x]) => `<rect x="${x}" y="21" width="2.6" height="18" fill="${c}"/>`).join('')}
   <path d="M10 48 H54" stroke="#c7d2fe" stroke-width="1"/>${txt(32, 56, 'λ (nm)', 7, '#e0e7ff')}
   <circle cx="32" cy="10" r="4" fill="#fde68a" stroke="#c7d2fe" stroke-width="1"/>`],
 /* Exp 14b: ice cream bag in ice and salt */
 icecream: ['#fff0f6', '#f5a3c7', () => `<path d="M22 44 L32 60 L42 44 Z" fill="#e7b073" stroke="${O}" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M24 46 L40 46 M26 50 L38 50 M29 54 L35 54" stroke="#b07a3f" stroke-width="1"/>
   <circle cx="26" cy="38" r="8" fill="#fde2ee" stroke="${O}" stroke-width="1.5"/><circle cx="38" cy="38" r="8" fill="#fef3c7" stroke="${O}" stroke-width="1.5"/><circle cx="32" cy="30" r="8.5" fill="#fbcfe8" stroke="${O}" stroke-width="1.5"/>
   <g fill="#fff" stroke="${O}" stroke-width=".7"><rect x="8" y="10" width="7" height="7" rx="1.5" transform="rotate(12 11 13)"/><rect x="48" y="8" width="7" height="7" rx="1.5" transform="rotate(-10 51 11)"/></g>
   <g fill="#e5e7eb" stroke="${O}" stroke-width=".5"><circle cx="14" cy="24" r="1.3"/><circle cx="51" cy="21" r="1.3"/><circle cx="46" cy="26" r="1.1"/></g>`],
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
