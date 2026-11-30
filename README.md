# CHEM 1A Make-up Experiments (ItsDrDan)

Interactive make-up labs for CHEM 1A students who can't be in the lab. Each lab follows the FCC CHEM 1A Lab Manual and matches its MyOpenMath report.

## License and credits

- **Text, questions and pictures:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). **Code:** MIT. See [LICENSE](LICENSE) and the [credits page](https://itsdrdan.github.io/virtuallabs/credits.html).
- **Not covered:** the Fresno City College name, ram logo and colors (`img/brand/ram.png`, `shared/fcc.css`); embedded videos (videos by ItsDrDan are all rights reserved; embedded, not part of the licensed text); items marked with their own license (OpenStax quotes, CC BY 4.0).
- **Attribution:** "CHEM 1A Make-up Experiments" by Daniel Kwasniewski (Dr. Dan), Fresno City College, https://itsdrdan.github.io/virtuallabs/, CC BY 4.0.
- The labs follow the procedures and data tables of the FCC CHEM 1A Lab Manual (Department of Chemistry, Fresno City College; Kawagoe, Henry, Gruet and Yates) and match the MyOpenMath CHEM 1A reports. Neither is included here, and the wording is new.
- These are make-up and supplemental simulations, not a replacement for hands-on lab work (C-ID CHEM 110 asks for at least 80% hands-on labs).

**Metadata:** subject Chemistry → General Chemistry · level: community college, lower division (C-ID CHEM 110) · language English · format HTML5/JavaScript, no login · author Daniel Kwasniewski, Fresno City College.

**To remix:** copy the repo (static files, no build step), remove the FCC branding, and set `REPORT_URL` to `''` in each lab to hide "Send a copy" (or point it to your own copy of `tools/virtual-lab-reports-apps-script.gs`).

- Make-up Experiments home page: https://itsdrdan.github.io/virtuallabs/ (how a make-up works, one card per experiment). Since 2026-11-29 it uses the FCC look of the CHEM 3A/3B Virtual Lab Hubs: `shared/lab.css`, `fcc.css`, `badges.js`, `art.js`, `frame.js` and `img/brand/ram.png` are copied unchanged from chem3alabs (copy again if those change); `shared/badges1a.js` draws the four CHEM 1A lab badges.
- Fire Salt Activity: https://itsdrdan.github.io/virtuallabs/firesalt/ (v3, 2026-11-27: answers hidden until 3 tries, meniscus zoom)
- Exp 6a Molar Mass of a Volatile Liquid: https://itsdrdan.github.io/virtuallabs/volatile/ (v1, 2026-11-27). Instructors can fix the unknown with `?u=A`, `?u=B` or `?u=C`; `?reset=1` starts over. `selfTest()` in the console checks the math.
- Exp 5f Percent Acetic Acid in Vinegar: https://itsdrdan.github.io/virtuallabs/vinegar/ (v1, 2026-11-27). Standardize NaOH with oxalic acid, then titrate the vinegar; matches MOM aid 23137772 (unknowns A–H, same rounding). Buret controls adapted from the Exp 5i virtual practical. `?u=A`…`?u=H` fixes the unknown, `?reset=1` starts over, `selfTest()` checks the math. v2: pre-lab gate (the 5 MOM pre-lab questions), titration curve after each trial, technique summary on the report, physics calibrated to 75 students' SP26/FA26 MOM results (NaOH 0.097–0.101 M, vinegar bottles slightly below label, per-trial endpoint wobble).
- Exp 5b Densities of NaCl Solutions: https://itsdrdan.github.io/virtuallabs/densities/ (v1, 2026-11-29). Make standards A–D (weigh ~15 g NaCl, then 25/5/2 mL of A into 50/25/25-mL flasks), weigh 10.00 mL of each, graph density vs. molarity, read the unknown off the trendline. Matches MOM aid 23137882 (unknowns 1–4 = 1.50, 0.400, 0.800, 1.00 M; 58.44 g/mol; densities and molarities 6 sig figs, unknown 4, % error 2) and the 5 pre-lab quiz questions (aid 23137754). Densities from the CRC NaCl table (slight real curvature). `?u=1`…`?u=4` fixes the unknown, `?reset=1` starts over, `selfTest()` checks the math. `node tools/check-densities.js` runs a robot student, axe and a 375 px check.

- Exp 0a Laboratory Techniques Exercise: techniques/ · Exp 1a Introduction to Measurements: measurements/ · Exp 2a Qualitative Observations (copper cycle): observations/ · Exp 3a Determination of a Chemical Formula (zinc iodide): formula/ · Exp 5l Citric Acid in Soda: citric/ · Exp 7b Calorimetry, Hess's Law: hess/ · Exp 8a Emission Spectra: spectra/ · Exp 14b Making Ice Cream: icecream/ (all 2026-11-29). Each follows the Fall 2026 manual and its MyOpenMath report, and has a robot check in tools/check-<folder>.js (selfTest, axe, 375 px, careful vs sloppy robot). Exp 5i (lab practical) stays on its own site, ItsDrDan/virtualpractical.
Saved copies ("Send a copy to Dr. Dan") go to the Apps Script in `tools/virtual-lab-reports-apps-script.gs`.
