# Exp 8a Emission Spectra: instructor handout

**Lab:** `spectra/` · **Link:** [itsdrdan.github.io/virtuallabs/spectra/](https://itsdrdan.github.io/virtuallabs/spectra/) · **Time:** about 60 to 75 minutes · **Turn in:** MyOpenMath (MOM) Exp 8a report, 2 PDFs and the student's Excel graph

## 1. Purpose

The student reads element lamps through a hand-held spectroscope, calibrates it with the known mercury lines, and uses the calibration line to correct the hydrogen lines. From those they find the Rydberg constant.

## 2. What the student does

1. **Pre-lab.** Eight questions (purpose, hazards, best R², ordering lines by wavelength and by frequency, energy, the speed of light, the size of a transition).
2. **Mercury lamp.** Switch the lamp on, turn the room lights off, aim the slit at the brightest part of the tube, and turn on 🔦 Small light on the scale. Move the hairline onto each line (drag it, use the ◀ 10 / ◀ 1 / 1 ▶ / 10 ▶ buttons, or the arrow keys) and read the scale. Record the measured and known wavelengths in Table 1.
3. **Other lamps.** Hydrogen (three lines: violet, blue-green and red), helium, neon, nitrogen and air. Sketch and describe what is seen.
4. **Calibration graph.** Known wavelength (x) versus measured (y), XY scatter, linear trendline with m, b and R². The student also makes it in Excel.
5. **Calculations.** Corrected hydrogen wavelengths and the Rydberg constant.
6. **Discussion.** Why helium has more lines, nitrogen versus air, the wavelength of another transition, and a conclusion.
7. **MyOpenMath & PDFs.** What to type into MOM, PDF 1: Data Record, PDF 2: Calculations & Results, and 📨 Send a copy.

Each student gets their own spectroscope: about half have a reversed scale, and each has a small offset, a small stretch and slightly uneven printed marks. That is why the calibration matters.

## 3. Skills practiced, and how each is judged

The bench gives no direction or centering words. Each habit is a row in the report's **technique summary**.

| Skill | ✅ row (the ⚠️ row names the slip) |
|---|---|
| Safety | Hands off the glowing lamp tubes |
| Dark room | Room lights off for every lamp (in the dark the scale needs the small light to be read) |
| Aiming | Slit aimed at the brightest part of every lamp; held the spectroscope still and moved only the head |
| Reading the scale | Read the numbers on the scale the right way (reversed scale noted); hairline centered on every line |
| Choosing lines | Recorded only lines under the hairline; chose hydrogen's n = 5 → 2 line as "violet" (not the faint n = 6 → 2 line) |
| Graph | Known on x, measured on y; XY scatter plot |

## 4. Data the sim produces

Lamp spectra use real visible lines (rounded NIST values). Each look at a line is up to ± 1 nm off, as a real reading would be.

| What | Careful technique (12 robot runs) | Class data (16 anonymous FA26 reports) | What MOM accepts |
|---|---|---|---|
| Measured wavelengths | Every reading inside MOM's windows | Mercury readings median 400, 440, 540, 580 nm | 3 sig figs, within ± 30 nm of MOM's centers (± 50 nm at neon's low end) |
| Calibration line | R² 0.9992–1.0000 | Slope median 1.00, R² median 0.995 | m, b and R² ± 0.5 % |
| Rydberg constant, % error | −0.61 to +0.50 % | R_H median 1.096 × 10⁷ m⁻¹, % error median −0.1 % | R_H 5 sig figs ± 2 %; % error 2 sig figs |

**What sloppy technique does.** A sloppy robot (lights on, slit off the bright part, turning the spectroscope, reading a reversed scale backward, hairline off center) flags 8 habits.

## 5. Questions and answers

**Pre-lab (8 questions, same as the MOM pre-lab quiz).** 👀 Show answer opens only after 3 wrong tries.

**Reading the scale:** find the nearest numbered mark, count the 10-nm marks to the hairline, estimate the last digit. In a dark room the scale cannot be read until the small light is on.

**Calculations:**

- Calibration line from the student's own points: y = mx + b (measured = m × known + b).
- Corrected wavelength = (measured − b) ÷ m, with m and b rounded to 5 sig figs. **3 or more sig figs.**
- Rydberg constant for each hydrogen line: 1/λ = R_H × (1/2² − 1/n²), with λ in meters; violet n = 5, blue-green n = 4, red n = 3. **5 sig figs, in scientific notation.**
- Average R_H: **3 sig figs.** % error = (average − 1.097 × 10⁷) ÷ 1.097 × 10⁷ × 100: **2 sig figs.**
- Known wavelengths: 1 decimal place. Measured: whole nm (3 sig figs).
- For powers of ten the student taps ×10ⁿ; in MOM they type it as 1.097E7.

**Discussion:** includes the wavelength for another hydrogen transition (MOM picks the levels), from 1/λ = R_H × (1/n_f² − 1/n_i²), 3 to 4 sig figs, ± 2 %, and whether it can be seen (380–700 nm). Written answers use a key-idea checklist (it says how many ideas to cover and names each one only after the answer covers it). Each written answer must cover at least half its key ideas to finish. 💡 Hint names one idea per tap; once Hint has named every idea an answer still misses, the answer can finish without them. 👀 Sample answer opens after the key ideas are covered. Pasting is off.

## 6. How to use it as a make-up

- **Link.** Send the direct link above, or use the lab's Canvas page. Phones work best with the direct link.
- **Scale direction.** It is random for each student. To set it, add `?rev=1` (reversed) or `?rev=0` (normal) to the link.
- **Saving.** Work saves in that browser on that device. `?reset=1` erases it and starts over.
- **Report.** The last station lists what to type into the MOM Exp 8a report and makes the two PDFs. Station 4 gives the data for the Excel graph, which is also uploaded to MOM. Help used is counted and marked "(shown)".
- **Send a copy.** 📨 Send a copy to Dr. Dan sends the name, email and lab record to the receiver in `REPORT_URL`.
- Give make-up credit in Canvas the usual way.

## 7. Time

About 60 to 75 minutes. A careful run is about 100 taps.

## 8. Known limits

- The small scale light does not wash out faint lines.
- The lamp sketches have no keyboard way to add marks. The written description is the other path.
- MOM's Exp 8a pre-lab mentions "Exp 5l" in one place, and its mercury violet window (420 ± 30 nm) is wide.
- It is a make-up, not a replacement for hands-on lab work.

---

Instructor handout for "CHEM 1A Make-up Experiments" by Daniel Kwasniewski (Dr. Dan), Fresno City College, [itsdrdan.github.io/virtuallabs](https://itsdrdan.github.io/virtuallabs/). Written with AI assistance. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
