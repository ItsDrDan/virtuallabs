# Exp 1a Introduction to Measurements: instructor handout

**Lab:** `measurements/` · **Link:** [itsdrdan.github.io/virtuallabs/measurements/](https://itsdrdan.github.io/virtuallabs/measurements/) · **Time:** about 60 to 75 minutes · **Turn in:** MyOpenMath (MOM) Exp 1a report and 2 PDFs

## 1. Purpose

The student measures 10 mL of water with four kinds of glassware and weighs each one. From the masses they judge which glassware is most precise (smallest standard deviation) and most accurate (smallest % error). Then they weigh 9 pennies and use the Grubbs test to decide whether the odd penny is an outlier.

## 2. What the student does

1. **Pre-lab.** Four questions: purpose, accuracy versus precision, average and standard deviation, and how to report an average.
2. **Glassware bench.**
   - Zero the balance and weigh the empty 100-mL beaker.
   - Read the water temperature and look up the density of water at that temperature (CRC Handbook table, cited by name).
   - Measure 10 mL three times with each tool: a 10-mL graduated cylinder, a 10-mL volumetric pipet, a buret, and a beaker's marks. Weigh beaker + water after each one, and dry the beaker between trials.
   - The buret uses the same stopcock as Exp 0a: a slider, a drag on the stopcock in the picture, "Hold: stopcock open", "Let out 1 drop", "Let out ½ drop" and "Touch the tip to the beaker wall".
3. **Pennies.** Pick 9 pennies by year (only one from before 1982), zero the balance, and weigh each one.
4. **Calculations.** Water masses, averages, standard deviations (sₓ), % error, then the Grubbs test on the pennies.
5. **Discussion.** Most and least precise and accurate glassware, the penny result, glassware choices, and the penny jar.
6. **MyOpenMath & PDFs.** What to type into MOM, PDF 1: Data Record, PDF 2: Calculations, and 📨 Send a copy.

## 3. Skills practiced, and how each is judged

Each habit is one row in the report's **technique summary** (✅ done, ⚠️ with a count when not). A reading from above is kept and flagged, never refused, so the parallax shows up in the data.

| Skill | ✅ row | ⚠️ row |
|---|---|---|
| Zeroing the balance | Balance zeroed before weighing the empty beaker | Empty beaker weighed without zeroing the balance first |
| Taring | Never tared with the beaker on the pan | Tared with the beaker on the pan N time(s) |
| Dry beaker | Weighing beaker dried between trials | Weighing beaker not dried N time(s) |
| Cylinder at eye level | Graduated cylinder read at eye level | Graduated cylinder read from above N time(s) |
| Cylinder on the line | Graduated cylinder filled to the 10.0 mL line | Graduated cylinder not on the line N time(s) |
| Pipet on the line | Pipet meniscus set on the line | Pipet meniscus off the line N time(s) |
| Draining the pipet | Pipet drained, not blown out | Pipet blown out N time(s) |
| Buret tip | Air bubble cleared from the buret tip | Air bubble left in the buret tip |
| Buret at eye level | Buret read at eye level | Buret read from above N time(s): parallax made those readings too low |
| Hanging drops | Hanging drops touched off the buret tip | Hanging drop left on the buret tip N time(s) |
| Pennies | Balance zeroed before weighing the pennies | Pennies weighed on a balance that was not zeroed |

## 4. Data the sim produces

Water mass = delivered volume × the CRC density at the real water temperature × 0.99895 (air buoyancy on a balance calibrated with steel weights). The glassware follows the Exp 0a Table 1 tolerances: pipet 10.00 ± 0.02 mL, buret ± 0.03 mL, 10-mL cylinder ± 0.08 mL (it holds back a film), beaker marks ± 5 %. Post-1982 pennies are about 2.5 g; pre-1982 pennies are about 3.1 g.

| What | Careful technique (24 robot runs) | What MOM accepts (beaker + 10 mL water) |
|---|---|---|
| Buret | % error −0.44 to +0.11 %, std dev 0.0012–0.021 g | ± 2.5 g of beaker + 10 × density |
| Pipet | % error −0.27 to +0.10 % | ± 0.5 g |
| Graduated cylinder | % error −1.42 to +0.09 % | ± 1.0 g |
| Beaker | % error −6.5 to +2.6 % | ± 4.0 g |
| Empty beaker | Random, 4 decimal places | 50 ± 20 g |

No class data set is built into this lab; the glassware tolerances above come from the Lab Manual. In careful runs the beaker is always less precise than the pipet and the buret.

**What sloppy technique does.** A sloppy robot (no flush, reads from above, leaves a ½ drop hanging, and so on) gets a buret % error of +0.77 to +1.34 % and 8 flagged habits. Reading one buret end from above and the other at eye level moves the volume by about 0.04 mL.

## 5. Questions and answers

**Pre-lab (4 questions, same topics as the MOM pre-lab quiz).** Checked with a reason. 👀 Show answer opens only after 3 wrong tries.

**Rounding (same as MOM):**

- Masses: 4 decimal places.
- Theoretical mass of 10.00 mL of water = density × 10.00 mL: at least 4 sig figs.
- Unrounded average: 6 to 8 decimal places.
- Standard deviation: sₓ (the sample standard deviation, n − 1), rounded to 1 significant figure. The rounded average then ends at that same decimal place.
- % error = (unrounded average − theoretical) ÷ theoretical × 100: 2 sig figs, keep the sign.
- Pennies: the first average has at least 5 sig figs and the first std dev at least 4. The suspect is the mass farthest from the average (4 decimals). Gcrit for 9 values is 2.110. Gexp = |suspect − average| ÷ std dev, 3 decimal places (± 0.002). If Gexp > Gcrit, reject it. The final std dev (1 sig fig) and final average (same decimal place) use only the pennies that stay in.

Common slips the lab names: σₓ in place of sₓ, beaker + water in place of water, a rounded average used for % error, and the wrong trial.

**Buret readings.** A reading counts if it is within ± 0.03 mL of what the zoom shows. With the eye above the meniscus, the parallax reading is accepted too and flagged.

**Discussion.**

- Most and least precise: smallest and largest std dev. Most and least accurate: smallest and largest size of % error.
- Glassware choices: pick the tool whose size and precision fit each volume.
- Penny jar: the fewest pennies comes from the mass of pennies ÷ the heaviest (pre-1982) penny; the most comes from that mass ÷ the average post-1982 penny (MOM allows ± 1).

Written answers use a key-idea checklist (it says how many ideas to cover and names each one only after the answer covers it). Each written answer must cover at least half its key ideas to finish. 💡 Hint names one idea per tap; once Hint has named every idea an answer still misses, the answer can finish without them. 👀 Sample answer opens after the key ideas are covered. Pasting is off.

## 6. How to use it as a make-up

- **Link.** Send the direct link above, or use the lab's Canvas page. Phones work best with the direct link.
- **Saving.** Work saves in that browser on that device. `?reset=1` on the link erases it and starts over.
- **Report.** The last station lists what to type into the MOM Exp 1a report and makes the two PDFs to upload. Help used is counted, and every 👀 Show answer or Sample answer is marked "(shown)".
- **Send a copy.** 📨 Send a copy to Dr. Dan sends the name, email and lab record to the receiver in `REPORT_URL`.
- Give make-up credit in Canvas the usual way.

## 7. Time

About 60 to 75 minutes. One careful buret trial takes about 12 taps with the hold button.

## 8. Known limits

- On a phone the meniscus zoom sits inside the sticky picture and is fairly small (about 110 px across).
- A plain click on "Hold: stopcock open" (the VoiceOver double-tap) opens the stopcock for about 1 second, about 0.6 mL. The slider is the other path for fine control.
- On a 667-px-tall phone, Record and 💡 need a short scroll on the buret step.
- It is a make-up, not a replacement for hands-on lab work.

---

Instructor handout for "CHEM 1A Make-up Experiments" by Daniel Kwasniewski (Dr. Dan), Fresno City College, [itsdrdan.github.io/virtuallabs](https://itsdrdan.github.io/virtuallabs/). Written with AI assistance. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
