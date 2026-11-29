# CHEM 1A Make-up Experiments (ItsDrDan)

Interactive make-up labs for CHEM 1A students who can't be in the lab. Each lab follows the FCC CHEM 1A Lab Manual and matches its MyOpenMath report.

- Make-up Experiments home page: https://itsdrdan.github.io/virtuallabs/ (how a make-up works, one card per experiment)
- Fire Salt Activity: https://itsdrdan.github.io/virtuallabs/firesalt/ (v3, 2026-11-27: answers hidden until 3 tries, meniscus zoom)
- Exp 6a Molar Mass of a Volatile Liquid: https://itsdrdan.github.io/virtuallabs/volatile/ (v1, 2026-11-27). Instructors can fix the unknown with `?u=A`, `?u=B` or `?u=C`; `?reset=1` starts over. `selfTest()` in the console checks the math.
- Exp 5f Percent Acetic Acid in Vinegar: https://itsdrdan.github.io/virtuallabs/vinegar/ (v1, 2026-11-27). Standardize NaOH with oxalic acid, then titrate the vinegar; matches MOM aid 23137772 (unknowns A–H, same rounding). Buret controls adapted from the Exp 5i virtual practical. `?u=A`…`?u=H` fixes the unknown, `?reset=1` starts over, `selfTest()` checks the math. v2: pre-lab gate (the 5 MOM pre-lab questions), titration curve after each trial, technique summary on the report, physics calibrated to 75 students' SP26/FA26 MOM results (NaOH 0.097–0.101 M, vinegar bottles slightly below label, per-trial endpoint wobble).
- Exp 5b Densities of NaCl Solutions: https://itsdrdan.github.io/virtuallabs/densities/ (v1, 2026-11-29). Make standards A–D (weigh ~15 g NaCl, then 25/5/2 mL of A into 50/25/25-mL flasks), weigh 10.00 mL of each, graph density vs. molarity, read the unknown off the trendline. Matches MOM aid 23137882 (unknowns 1–4 = 1.50, 0.400, 0.800, 1.00 M; 58.44 g/mol; densities and molarities 6 sig figs, unknown 4, % error 2) and the 5 pre-lab quiz questions (aid 23137754). Densities from the CRC NaCl table (slight real curvature). `?u=1`…`?u=4` fixes the unknown, `?reset=1` starts over, `selfTest()` checks the math. `node tools/check-densities.js` runs a robot student, axe and a 375 px check.

Saved copies ("Send a copy to Dr. Dan") go to the Apps Script in `tools/virtual-lab-reports-apps-script.gs`.
