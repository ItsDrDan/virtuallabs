#!/usr/bin/env node
/* Build handouts/index.html from the instructor handouts in handouts/<lab>.md.
   Run from anywhere:  node tools/build-handouts.js
   The .md files are the editable source (CC BY 4.0). This script only knows the small set of Markdown the handouts use:
   # / ## / ### headings, paragraphs, - and 1. lists (one level of nesting, 2-space indent), | tables |, > notes,
   **bold**, *italic*, `code` and [links](url). No external libraries. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), DIR = path.join(ROOT, 'handouts');

/* Lab-manual order, the same as the home page cards. */
const ORDER = ['techniques', 'measurements', 'observations', 'formula', 'densities', 'citric', 'volatile', 'vinegar', 'hess', 'firesalt', 'spectra', 'icecream'];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${u.replace(/"/g, '&quot;')}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${esc(codes[+i])}</code>`);
}

/* id: prefix for heading ids, so every heading id in the page is unique */
function md2html(src, id) {
  const lines = src.replace(/\r/g, '').split('\n');
  let out = [], para = [], i = 0, title = '', tables = 0;
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const slug = t => id + '-' + t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  while (i < lines.length) {
    const L = lines[i];
    if (!L.trim()) { flush(); i++; continue; }
    let m;
    if (/^-{3,}\s*$/.test(L)) { flush(); out.push('<hr>'); i++; continue; }
    if ((m = L.match(/^(#{1,3})\s+(.*)$/))) {
      flush();
      const lvl = m[1].length, txt = m[2].trim();
      if (lvl === 1) { title = txt; out.push(`<h2 id="${id}-title">${inline(txt)}</h2>`); }
      else out.push(`<h${lvl + 1} id="${slug(txt)}">${inline(txt)}</h${lvl + 1}>`);
      i++; continue;
    }
    if (/^\s*\|/.test(L)) {               /* table */
      flush();
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())); i++; }
      const head = rows[0], body = rows.slice(rows[1] && rows[1].every(c => /^:?-+:?$/.test(c)) ? 2 : 1);
      const lab = esc(head.join(', ').replace(/[*`]/g, '')), short = esc(title.replace(/: instructor handout$/, '').replace(/[*`]/g, ''));
      tables++;
      out.push(`<div class="wrap" role="region" aria-label="${short}, table ${tables}: ${lab}" tabindex="0"><table><thead><tr>${head.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>` +
        body.map(r => `<tr>${r.map((c, j) => j === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>');
      continue;
    }
    if (/^>\s?/.test(L)) {                /* note box */
      flush();
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(`<div class="note">${q.join(' ').split(/\s*<br>\s*/).map(p => `<p>${inline(p)}</p>`).join('')}</div>`);
      continue;
    }
    if (/^\s*(-|\d+\.)\s+/.test(L)) {     /* list, one level of nesting */
      flush();
      const items = [];
      while (i < lines.length && (/^\s*(-|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const l = lines[i], ind = l.match(/^\s*/)[0].length, mm = l.match(/^\s*(-|\d+\.)\s+(.*)$/);
        if (!mm) { const last = items[items.length - 1]; (last.sub.length ? last.sub[last.sub.length - 1] : last).text += ' ' + l.trim(); i++; continue; }
        const it = { ol: mm[1] !== '-', text: mm[2], sub: [] };
        if (ind >= 2 && items.length) items[items.length - 1].sub.push(it); else items.push(it);
        i++;
      }
      const list = arr => { const tag = arr[0].ol ? 'ol' : 'ul'; return `<${tag}>${arr.map(it => `<li>${inline(it.text)}${it.sub.length ? list(it.sub) : ''}</li>`).join('')}</${tag}>`; };
      out.push(list(items));
      continue;
    }
    para.push(L.trim()); i++;
  }
  flush();
  return { title, html: out.join('\n') };
}

const docs = ORDER.filter(n => fs.existsSync(path.join(DIR, n + '.md'))).map(n => {
  const src = fs.readFileSync(path.join(DIR, n + '.md'), 'utf8');
  return { id: n, ...md2html(src, n) };
});
const missing = ORDER.filter(n => !docs.some(d => d.id === n));
if (missing.length) console.warn('Missing handouts: ' + missing.join(', '));

const toc = docs.map(d => `<li><a href="#${d.id}">${inline(d.title.replace(/: instructor handout$/, ''))}</a> <a class="src" href="${d.id}.md">.md<span class="sr"> source file for ${esc(d.title.replace(/: instructor handout$/, '').replace(/[*`]/g, ''))}</span></a></li>`).join('\n');
const arts = docs.map(d => `<article class="handout" id="${d.id}" aria-labelledby="${d.id}-title">
<div class="tools"><button type="button" class="btn" data-print="${d.id}" aria-describedby="${d.id}-title">🖨 Print this handout</button><a href="#top">Back to the list</a></div>
${d.html}
</article>`).join('\n');

const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<!-- Built by tools/build-handouts.js from handouts/*.md. Edit the .md files, then run: node tools/build-handouts.js -->
<title>Instructor Handouts · CHEM 1A Make-up Experiments</title>
<meta name="author" content="Daniel Kwasniewski">
<meta name="description" content="Instructor handouts for the 12 CHEM 1A Make-up Experiments: stations, skills, data ranges, answer methods and rounding, and how to use each lab as a make-up. CC BY 4.0.">
<link rel="license" href="https://creativecommons.org/licenses/by/4.0/">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ctext y='52' font-size='52'%3E%F0%9F%A7%AA%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="../shared/lab.css?v=19"><link rel="stylesheet" href="../shared/fcc.css?v=3">
<script src="../shared/badges.js?v=2"></script>
<style>
.doc{max-width:900px;margin:0 auto;padding:24px 18px 40px}
.doc h1{font-size:clamp(28px,4vw,40px);margin:6px 0 8px;letter-spacing:-.02em}
.doc h2{font-size:24px;margin:0 0 6px;line-height:1.25}
.doc h3{font-size:19px;margin:22px 0 6px}
.doc h4{font-size:16.5px;margin:16px 0 4px}
.doc p,.doc li{font-size:16px;line-height:1.55;color:#2c3a46}
.doc li{margin:3px 0}
.doc .intro{background:#fff;border:1px solid var(--line);border-left:6px solid var(--red);border-radius:14px;padding:14px 16px;box-shadow:var(--shadow);margin:12px 0}
.doc table{width:100%;border-collapse:collapse;background:#fff;font-size:14.5px}
.doc th,.doc td{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.doc thead th{background:#f1f5f8}
.doc tbody th{font-weight:700;background:#fbfcfd}
.doc .wrap{overflow-x:auto;margin:8px 0;padding:0;max-width:100%}
.doc .wrap:focus-visible{outline:3px solid #1f6fa8;outline-offset:2px}
.doc code{font-size:14px;background:#f1f5f8;padding:1px 5px;border-radius:5px;overflow-wrap:anywhere}
.doc a{overflow-wrap:anywhere}
.doc .toc{columns:2 280px;padding-left:22px}
.doc .toc li{margin:2px 0}.doc .toc a{display:inline-block;min-height:24px;padding:2px 0}
.doc .toc a.src{font-size:13px;color:var(--muted);min-width:24px;margin-left:4px}
.handout{background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:18px 18px 10px;margin:22px 0}
.handout .tools{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.handout .tools .btn{min-height:44px;padding:8px 14px;border-radius:11px;border:2px solid var(--line);background:#fff;font-weight:800;font-size:15px;cursor:pointer;touch-action:manipulation;color:var(--ink)}
.handout .tools .btn:focus-visible,.handout .tools a:focus-visible{outline:3px solid #1f6fa8;outline-offset:2px}
.handout .tools a{font-weight:700;font-size:15px}
.handout .note{background:var(--warnbg,#fff6dd);border:1px solid #e9d49a;border-radius:12px;padding:10px 14px;margin:10px 0}
.handout .note p{margin:4px 0}
a.sr:focus{position:fixed;left:12px;top:12px;width:auto;height:auto;clip:auto;overflow:visible;z-index:1000;background:#fff;color:#0b3a6a;padding:10px 16px;border-radius:10px;border:3px solid #0b3a6a;font-weight:800;text-decoration:none}
@media(max-width:480px){.handout{padding:14px 12px 8px}.doc{padding:18px 12px 32px}}
@media print{
 .fccstrip,.topbar,footer.site,.handout .tools,.doc .toc,.doc .lead,a.sr{display:none!important}
 body{background:#fff}.doc{max-width:none;padding:0}
 .handout{border:0;box-shadow:none;padding:0;margin:0;break-before:page;page-break-before:always}
 .handout:first-of-type{break-before:auto;page-break-before:auto}
 body.one .handout:not(.only),body.one .doc>h1,body.one .doc>.intro{display:none!important}
 body.one .handout.only{break-before:auto;page-break-before:auto}
 .doc .wrap{overflow:visible}
 .doc h3,.doc h4{break-after:avoid;page-break-after:avoid}
 .doc tr,.doc li{break-inside:avoid;page-break-inside:avoid}
 .doc a{color:inherit;text-decoration:none}
 .doc p,.doc li{font-size:11.5pt;line-height:1.4}.doc table{font-size:10.5pt}
}
</style></head><body>
<a class="sr" href="#main">Skip to the handouts</a>
<header><div class="fccstrip"><div class="in"><span>Fresno City College · <a href="https://www.fresnocitycollege.edu/academics/divisions/math-science-and-engineering-division/chemistry.html">Chemistry Department</a></span><a href="https://www.fresnocitycollege.edu/">fresnocitycollege.edu</a></div></div>
<div class="topbar"><div class="in"><a class="brand" href="../"><span class="mk" aria-hidden="true" id="hubLogo"></span><span>CHEM 1A Make-up Experiments<small>Fresno City College · Chemistry</small></span></a>
 <nav aria-label="Make-up experiments"><a href="../#labs">Experiments</a><a href="./" aria-current="page">Instructor handouts</a><a href="../accessibility.html">Accessibility</a><a href="../credits.html">Credits &amp; license</a></nav></div></div></header>
<main class="doc" id="main">
<h1 id="top">Instructor handouts</h1>
<div class="intro">
<p>One handout for each of the 12 CHEM 1A make-up labs. Each one says what the student does, which skills are judged and how, the data a careful student gets, how to check the answers (methods and rounding, not a key), how to run the lab as a make-up, and its known limits.</p>
<p>The numbers in every lab are the student's own, so there is no fixed answer key. Use the methods here, or the lab's own 👀 Show answer after a student has tried 3 times.</p>
<p><b>Print:</b> use "🖨 Print this handout" for one lab, or your browser's Print for all 12 (each starts on a new page). <b>Edit:</b> the source of each handout is a Markdown file in this folder (CC BY 4.0).</p>
</div>
<nav aria-label="Handouts"><ol class="toc">
${toc}
</ol></nav>
${arts}
</main>
<footer class="site">FCC CHEM 1A Make-up Experiments · Created by Dr. Dan Kwasniewski (ItsDrDan), Fresno City College · Instructor handouts: <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (code: MIT). <a href="../credits.html">Credits &amp; license</a> · <a href="../accessibility.html">Accessibility</a><br><span class="tm">The Fresno City College name and logos belong to Fresno City College and are not covered by this license.</span></footer>
<script>
document.getElementById('hubLogo').innerHTML = Badges.logo('1A');
/* Print one handout: mark it, print, then clear the mark. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-print]'); if (!b) return;
  const a = document.getElementById(b.dataset.print);
  document.querySelectorAll('.handout.only').forEach(x => x.classList.remove('only'));
  a.classList.add('only'); document.body.classList.add('one');
  window.print();
});
window.addEventListener('afterprint', () => { document.body.classList.remove('one'); document.querySelectorAll('.handout.only').forEach(x => x.classList.remove('only')); });
</script>
<script src="../shared/frame.js?v=2"></script>
</body></html>
`;
fs.writeFileSync(path.join(DIR, 'index.html'), page);
console.log(`Wrote handouts/index.html with ${docs.length} handouts.`);
