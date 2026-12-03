# LEARNOVA — Learn. Explore. Discover. Evolve.

A fantasy-themed adaptive learning platform for **school (Grades 6–12)** and **engineering (1st–4th year)**.
Students explore subject "kingdoms", practise questions that are **checked on the server**, get a review queue built **only from the concepts they missed** (with fresh numbers), fight boss battles, and talk to an AI companion that runs on a **free** AI key.

---

## ▶ Run it (one click)

**Needs:** Python 3.10+ (that's all — the React app is already built inside the zip).

| OS | Do this |
|---|---|
| Windows | Double-click **`start.bat`** |
| Mac / Linux | `./start.sh` |

It creates a virtual environment, installs packages, seeds the database and opens **http://localhost:8000**.
Register any email + password (6+ chars) and go through onboarding.

Optional hot-reload frontend for development: keep `start.bat` running, then run `dev-frontend.bat` (Node 20+) → http://localhost:3000 (it proxies `/api` to port 8000).

### Turn on the AI companion (free, 2 minutes)
1. Get a free key: **Google Gemini** → https://aistudio.google.com/app/apikey  *or* **Groq** → https://console.groq.com/keys
2. Open `backend/.env` and paste it: `GEMINI_API_KEY=...` (or `GROQ_API_KEY=...`)
3. Restart `start.bat`. The console prints `AI provider: gemini`.

Without a key everything still works: explanations fall back to teacher-written stored ones and are **labelled as such** — the app never pretends.

---

## What's inside

**92 subjects · 475 topics · 2,948 validated stored questions · 167 parametric generators on 250 topics** (unlimited fresh numeric questions).
Every topic has a lesson (intro, core rule, worked example, 3–4 steps) and ≥ 6 questions (multiple choice, numerical and true/false) — each with a hint, explanation, steps, example and error type.

### School — a separate NCERT/CBSE-aligned syllabus for every grade
| Grade | Subjects | Topics | Questions | Examples |
|---|---|---|---|---|
| 6 | 6 | 14 | 88 | Fractions, Decimals, Integers · Measurement · Kingdoms & Empires |
| 7 | 6 | 15 | 98 | Rational Numbers, Simple Equations, Percentages · Electricity · Bhakti & Sufi |
| 8 | 6 | 14 | 86 | Linear Equations, Squares & Roots, Mensuration · Force & Pressure |
| 9 | 8 | 21 | 136 | Polynomials, Coordinate Geometry, Heron · Motion, Force, Gravitation |
| 10 | 8 | 23 | 152 | Quadratics, AP, Trigonometry, Statistics · Light, Electricity, Magnetism |
| 11 | 8 | 24 | 148 | Sets, Functions, Limits, P&C · Kinematics, Laws of Motion, Thermodynamics, Waves |
| 12 | 8 | 26 | 160 | Matrices, Determinants, Calculus, Probability · Electrostatics, EMI, Optics, Modern Physics |

Subjects: Mathematics, Science (6–8), Physics/Chemistry/Biology (9–12), English, History, Geography, Computer Science.
**On the map:** your own grade is *open* (one region marked *recommended*), the previous 1–2 grades show as *Revise*, the next grade is *locked*, everything else is hidden. Difficulty scales with grade (the same concept is Beginner in Grade 6, Intermediate/Advanced later), and higher grades get multi-step generated problems.

### Engineering — common first year + six branches
| Branch | Subjects | Topics | Questions | Year 1 / 2 / 3 / 4 topics |
|---|---|---|---|---|
| Common (all branches) | 13 | 56 | 360 | 56 / – / – / – |
| CSE/IT | 19 | 78 | 492 | 8 / 26 / 28 / 16 |
| Mechanical | 13 | 52 | 314 | – / 20 / 28 / 4 |
| Civil | 10 | 40 | 242 | – / 16 / 20 / 4 |
| Electrical | 10 | 40 | 240 | – / 12 / 16 / 12 |
| Electronics & Communication | 11 | 44 | 268 | – / 16 / 16 / 12 |
| Chemical | 9 | 36 | 216 | – / 16 / 12 / 8 |

(Control Systems is shared by Mechanical + Electrical; Digital Electronics by ECE + CSE.) Onboarding asks for the **branch**; `GET /api/subjects?level=College&branch=Civil` returns the common subjects plus that branch's, grouped. Your year is *open*, earlier years are *Revise*, the next year is *locked*.

Generators include Ohm/KVL, transformer ratio, Carnot/Otto, Bernoulli & continuity, σ = My/I, beam reactions & BM, void ratio, SFD, Reynolds number, material balance, Arrhenius, CSTR/PFR, Nyquist, dB gain, AM index/Carson, Big-O, subnetting, normal forms, FIFO/LRU page faults, binomial/normal, determinants, derivatives/integrals, centroid, friction, projectile and many more.

### Content files
```
backend/app/content/
  school/grade_6.py … grade_12.py        one file per grade:  TOPICS = {subject_id: [T(...), ...]}
  college/common.py cse.py mech.py civil.py eee.py ece.py chem.py   one file per branch: SUBJECTS = [S(...)]
  dsl.py         L (lesson) · F (fact → MCQ + True/False) · Q (full question) · T (topic) · S (subject)
  generators.py  167 parametric generators (answers computed in code)
  loader.py      expands, VALIDATES (answer ∈ choices, unique choices, hint/steps/example present, ≥ 6 per topic) and hashes
```
Check the content any time: `cd backend && python scripts/content_report.py` (prints counts per grade/branch, exits 1 if any topic has < 6 questions).

**Seeding is idempotent and versioned** — each subject is hashed (with `CONTENT_VERSION`); on start-up only changed subjects are rewritten. Edited questions get new ids and old ones are deactivated, never deleted, so attempts, the review queue and the wallet ledger are untouched. A lightweight migration adds new columns (e.g. `profiles.branch`) and indexes to an existing `learnova.db` automatically.

## Features (all working, end to end)
- **Real accounts** — register/login, PBKDF2-hashed passwords, JWT, login throttling, profile saved on server.
- **Trusted evaluation** — questions are sent **without answers**; the server grades, awards XP and returns the explanation only *after* submission. Re-submitting the same question is idempotent (no double XP). Other students' sessions are invisible (no IDOR).
- **Learn first / Practice first** — a lesson for every topic (core idea, worked example, steps).
- **No repeats** — practice serves questions you've never seen first, then freshly generated ones, then the ones you saw longest ago.
- **Fast dashboard** — kingdoms are built from one query; regions load per kingdom (`GET /api/kingdoms?subject=…`). ~80–95 ms with 60 subjects.
- **Mistake-focused review** — wrong answers add only that *concept* to the review queue; review sessions use fresh generated questions for the same concept, never unrelated topics. A concept is cleared after 2 correct answers in a **later** session (no gaming it in the same sitting).
- **Honest weak-topic detection** — `Insufficient evidence` (< 3 attempts) · `Needs practice` (< 50 %) · `Improving` · `Performing well` (≥ 80 %). Thresholds are in `.env`.
- **Missions & boss battles** — per-subject guardian; pass threshold; first victory pays XP + crystals + badge + puzzle unlock exactly once (ledger with unique references).
- **Ledger wallet** — XP, crystals, levels (Atlas Apprentice → Wayfinder → …), badges, streaks, reward history.
- **Progress analytics** — accuracy, 7-day chart, per-subject and per-topic mastery, recent sessions.
- **AI companion** (Gemini / Groq free tier) — "Explain more simply" after a wrong answer, and a chat box that gives hints but is instructed never to reveal a live answer. AI never decides correctness or rewards.

## Architecture
```
React + Vite (unchanged LEARNOVA design)  ──/api──►  FastAPI
                                                     ├─ engine.py   grading · review queue · mastery · rewards
                                                     ├─ ai.py       Gemini / Groq (free) + labelled fallback
                                                     ├─ content/    curriculum + parametric generators
                                                     └─ SQLAlchemy  SQLite (default) / PostgreSQL
```

## Tests
```
cd backend && .venv\Scripts\activate && pytest -q
```
31 tests. The original 11 (answers never leaked before submission, idempotent submissions, no IDOR, review holds only missed concepts with new questions, evidence thresholds, boss rewards paid once, AI fallback labelled, grade-based kingdoms, progress shape) plus 20 new ones: Grade 6 never sees Grade 9+ open; Grade 10 sees G10 open / G8–9 Revise / G11 locked; a Mechanical 2nd-year gets common + mechanical subjects only; every seeded question validates; every generator is valid over 200 seeds; practice avoids repeats; seeding is idempotent and keeps user data; migration adds missing columns; per-subject kingdoms; dashboard < 150 ms with 60 subjects.

### Try it manually
1. Register → **School · Grade 7** → you'll only be offered subjects taught around Grade 7. On *Kingdoms → Mathematics* you see Rational Numbers, Algebra, Percentages and Geometry open (one *Next up*), Fractions/Decimals/Integers marked *Revise*, and the Grade 8 topics locked.
2. Register → **College · 3rd year · Branch: Civil** → the subject step shows *Common · all branches* and *Civil* groups only. Year-3 subjects (Transportation, RCC & Steel, Hydraulics…) are open, Year 1–2 subjects are *Revise*, Estimation & Costing (Year 4) is locked.

## Honest status
| Implemented | Simulated / limited | Future |
|---|---|---|
| Everything listed above | Password reset (needs email service) · single-server SQLite for demo | Teacher dashboard, offline PWA, voice explanations, regional languages, spaced-repetition scheduling |
