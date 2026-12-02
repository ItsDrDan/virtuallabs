# Exp 7b Calorimetry: Hess's Law: instructor handout

**Lab:** `hess/` · **Link:** [itsdrdan.github.io/virtuallabs/hess/](https://itsdrdan.github.io/virtuallabs/hess/) · **Time:** about 1½ to 2 hours · **Turn in:** MyOpenMath (MOM) Exp 7b report and 2 PDFs

## 1. Purpose

The student finds the heat capacity of a coffee-cup calorimeter. Then they measure ΔH for CuSO₄(s) + 4 NH₃(aq) in one step, and in two steps (CuSO₄ dissolving in water, then that solution poured into ammonia). Hess's law says the two steps should add up to the one-step value.

## 2. What the student does

1. **Pre-lab & calorimeter.** Six pre-lab questions (purpose, hazards, a Step 1 solution that is too hot, the specific heat of the CuSO₄ solution, reading a temperature change, the cardboard lid). Then:
   - Weigh the 2-cup Styrofoam calorimeter (lid off, outside dry).
   - Measure 40. mL of cold water in a 40.-mL cylinder (hold to fill from the bottle, hold the dropper to add slowly, pour a little out), pour it in, weigh again, and read its steady temperature.
   - Heat 40. mL of water over a low flame to about 40 °C, watching the thermometer. Cool the thermometer, mix, and record the highest temperature.
2. **Complete reaction.** 40. mL of 4.0 M NH₃ plus 40. mL of water, then about 3 g of CuSO₄ weighed on a tared paper. Record the initial and highest temperatures.
3. **Step 1 + Step 2.** Step 1: CuSO₄ into 40. mL of water. Keep the Step 1 solution, cool it in a cold-water bath to the ammonia's temperature. Step 2: pour it into 40. mL of 4.0 M NH₃. Waste goes in the aqueous waste container.
4. **Calculations.** Tables 5–9 of the manual and the % error.
5. **Discussion.** Does Hess's law hold?
6. **MyOpenMath & PDFs.** What to type into MOM, PDF 1: Data Record, PDF 2: Calculations & Results, and 📨 Send a copy.

**The clock.** Temperatures change on a live lab clock (▶ 1×, ⏩ 4×, ⏸ Pause). It starts at 1× and never slows down near the peak. A reading is accepted if it is the value showing now, or the one showing when the student started typing (within 30 lab seconds). An earlier value from the trace is refused. "Slide it up / Slide it down" sets the thermometer height.

## 3. Skills practiced, and how each is judged

The report's **technique summary** has one row per habit, with the run(s) where a slip happened.

| Area | ✅ rows |
|---|---|
| Weighing | Lid off for every weighing; outside dry for every weighing; weighing paper tared before the CuSO₄; every CuSO₄ crystal went into the calorimeter |
| Measuring | Each 40. mL read at the bottom of the meniscus, on the line (± 0.6 mL); warm water heated to about 40 °C |
| Temperatures | Initial temperatures recorded once steady; warm-water temperature recorded once steady; highest temperatures recorded at the peak; recorded the highest reading, not a later lower one |
| Thermometer | Tip in the liquid for every reading; the stir bar spun freely; thermometer cooled before the warm and cold water were mixed |
| Procedure | Warm water poured in soon after its reading; all CuSO₄ dissolved before the final reading; lid lowered right after each addition; stirred the whole time after mixing; Step 1 solution cooled to the ammonia temperature before mixing |
| Waste | Copper and ammonia waste went in the aqueous waste container |

## 4. Data the sim produces

The model is one cup, updated every 0.5 seconds. Heat leaks to the room, more with the lid off. The cup and stir bar hold 8–14 J/°C. The thermometer probe holds 2–3 J/°C of that, trades heat with the liquid, and lags (2.5 s stirred, 6 s still, 30 s in air). CuSO₄ dissolves in about 12 s stirred and 120 s unstirred. The reagent is 0.5–3.5 % hydrated, and diluting the ammonia releases a little heat, as in the real lab.

| What | Careful technique (12 robot runs) | What MOM accepts |
|---|---|---|
| C cal | 0.0127–0.0189 kJ/°C (13–19 J/°C) | 0 if negative; otherwise from the student's data |
| ΔH complete | −158.6 to −167.3 kJ/mol | All boxes recomputed from the student's own data |
| ΔH Step 1 | −69.8 to −73.4 kJ/mol | |
| ΔH Step 2 | −90.3 to −95.3 kJ/mol | |
| % error (Hess) | About −2.6 to +2.9 % over Batch 5 and 7 runs | 2 sig figs, ± 1 % |

No class data set is built into this lab. Careful C cal runs a little above the design band (8–14 J/°C) because the warm water cools while the probe is cooled. That is a real calorimetry effect, still well inside MOM's windows.

**What sloppy technique does.** A sloppy robot run gets C cal of 0 (a negative value), a −40 to −45 % error, and 16 flagged habits, including a 40. mL measure off the line, the tip above the liquid, the stir bar knocking, and warm water well past 40 °C.

## 5. Questions and answers

**Pre-lab (6 questions, same as the MOM pre-lab quiz).** 👀 Show answer opens only after 3 wrong tries.

**Constants:** specific heat of water 4.184, CuSO₄ solution 3.82, CuSO₄ + NH₃ solution 4.05 J/(g·°C); CuSO₄ 159.61 g/mol (anhydrous).

**Calibration:**

- q cold = m × 4.184 × ΔT cold, and q warm = m × 4.184 × ΔT warm;
- q cal = −(q cold + q warm);
- C cal = q cal ÷ ΔT cold (ΔT cal is the cold water's ΔT). If C cal comes out negative, MOM uses 0.

**Each reaction:**

- q solution = m × c × ΔT, and q cal = C cal (rounded) × ΔT;
- q rxn = −(q solution + q cal);
- moles = g ÷ 159.61 (Step 2 uses the Step 1 copper);
- ΔH = q rxn ÷ moles.

**% error** = (ΔH Step 1 + ΔH Step 2 − ΔH complete) ÷ ΔH complete × 100 (the manual's equation 7). Keep the sign.

**ΔH°rxn from ΔH°f values:** products minus reactants, with 4 NH₃.

**Rounding (same as MOM):**

- Masses: 4 decimal places. ΔT: 1 decimal place.
- q and ΔH: 4 sig figs (5 when that ΔT is 10 °C or more).
- Moles: 5 sig figs. % error: 2 sig figs.
- MOM recomputes every box from the student's data without rounding along the way. Students should keep every digit in the calculator and round only what they type.

**Discussion.** Written answers use a key-idea checklist (it says how many ideas to cover and names each one only after the answer covers it). Each written answer must cover at least half its key ideas to finish. 💡 Hint names one idea per tap; once Hint has named every idea an answer still misses, the answer can finish without them. 👀 Sample answer opens after the key ideas are covered. Pasting is off.

## 6. How to use it as a make-up

- **Link.** Send the direct link above, or use the lab's Canvas page. Phones work best with the direct link.
- **Saving.** Work saves in that browser on that device. `?reset=1` erases it and starts over.
- **Report.** The last station lists what to type into the MOM Exp 7b report and makes the two PDFs. Help used is counted and marked "(shown)".
- **Send a copy.** 📨 Send a copy to Dr. Dan sends the name, email and lab record to the receiver in `REPORT_URL`.
- Give make-up credit in Canvas the usual way.

## 7. Time

About 1½ to 2 hours. A careful run is about 120 taps plus clock time; ⏩ 4× shortens the waiting.

## 8. Known limits

- MOM's Exp 7b question on ΔH°f uses −384.5 kJ/mol for Cu(NH₃)₄²⁺; the lab matches MOM for now. A fix (−348.5) is planned for next term in both MOM and the lab.
- The thermometer height starts at a random setting once and then stays the same for all four runs.
- The cylinder flag (± 0.6 mL) barely moves results, because everything is weighed.
- It is a make-up, not a replacement for hands-on lab work.

---

Instructor handout for "CHEM 1A Make-up Experiments" by Daniel Kwasniewski (Dr. Dan), Fresno City College, [itsdrdan.github.io/virtuallabs](https://itsdrdan.github.io/virtuallabs/). Written with AI assistance. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
