# ⚡ ENERGY CONNEXION — Live Office TV Quiz Show

A complete, broadcast-style interactive game show crafted for **Energy Conservation Week**. Runs **100% offline** — just double-click `index.html` in Chrome or Edge!

## What's Inside
- **1 Example Demo (`SOLAR PANEL`) + 3 Rounds × 16 Questions (48 Total) + 3 Tiebreakers**
  - **4 Teams (Random Balanced Assignment · No Elimination)**
  - **Time + Speed Split Scoring (Zero Negative Points!):** **>10s left = `+100 pts` · `6–10s` left = `+50 pts` · `≤5s` left = `+25 pts`** (and when multiple teams solve within the clock, split `100 → 50 → 25 → 10`; `0` penalty for wrong guesses).
  1. **Example Demo:** **SOLAR PANEL** (`sun` + `glass_panel`) shown before starting (0 pts).
  2. **Round 1 — SPARK LINK (16 Qs):** 2 pictures per puzzle, 20s timer.
  3. **Round 2 — POWER STRETCH (16 Qs):** 3 progressive pictures hidden behind flip cards, 30s timer!
  4. **Round 3 — HIGH VOLTAGE Finale (16 Qs):** `Q33`–`Q46` have **2 pictures**, and the last 2 (`Q47` & `Q48`) have **3 pictures**, 25s timer!
  5. **Tiebreakers (`TB1`–`TB3`):** **Cycle to Work**, **Thermostat**, and **Solar Battery** ready anytime.
- **87 Custom Glossy 3D Clue Illustrations** (`assets/clues/`) + custom neon TV studio backdrop (`assets/studio_backdrop.jpg`).
- **Two-Screen Secret Host Console** (`host.html`): click **🎛️ Host Console** (or press `H`) to pop out a synced control panel for your laptop showing the secret answer, picture breakdown, witty host line, hint, energy fact, and 1–50 jump grid while the projector stays 100% spoiler-free!
- **Offline Broadcast Sound Engine** (`sound.js`): intro sting, card flip, stretchy reveal, countdown tick, urgent final-5s beep, timeout horn, distinct team buzzers, correct chime, wrong buzz, Mega Volt sting, and winner fanfare + confetti.
- **Auto-Save & Undo**: scores and team names save automatically in `localStorage` so an accidental refresh never ruins the show.
- **Printable Quizmaster Playbook** (`host-guide.html`): press `Ctrl + P` → Save as PDF for the 50-minute run-of-show, setup checklist, all 50 illustrated answers, and backup score sheet.

## Quick Start
1. Double-click **`index.html`** in Google Chrome or Microsoft Edge.
2. Enter your company name and rename the 4 teams if you like.
3. Press **`F11`** (or click **⛶ Fullscreen**) on the projector.
4. *(Recommended)* Plug in the projector in **Extend** mode (`Win + P`), drag `index.html` to the projector, click **🎛️ Host Console**, and keep the console on your laptop. Press **`D`** to hide the bottom dock on the projector for a spotless TV broadcast screen.
5. Click **▶ Start Live Show**!

## Copying to Another Laptop / USB Drive
Copy the **entire `energy-connexion` folder** (keeping `assets/` alongside the HTML/JS/CSS files). No internet, Python, or installation required.
