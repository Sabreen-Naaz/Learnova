# LEARNOVA — AI-Powered Adaptive Fantasy Learning Universe

**LEARNOVA** helps school and college students understand *why* concepts work instead of memorising answers—blending a refined Fantasy Dynasty world with four working adaptive engines:

1. **AI Knowledge Detective** — Classifies possible misconceptions (e.g., `"age"` vs `age`, `2(x+3) -> 2x+3`, fraction denominator traps), provides progressive clues, and lets students solve the mystery themselves.
2. **Learning Parallel Universe** — Deterministic World A vs World B interactive simulations for Python Variables, Algebraic Distribution, Physics Motion, and Chemistry pH.
3. **Knowledge DNA** — Interactive SVG concept dependency map tracking evidence-based mastery (`Demonstrating`, `Developing`, `Needs Practice`, `Not Assessed`, `Not Explored`).
4. **Future Self Challenge** — Spaced-repetition revision cards with fresh questions and guilt-free postponing.
5. **Ask LEARNOVA** — Level- and curriculum-aware doubt-solving companion supporting depth modes (`Simple`, `Step-by-Step`, `Example-Based`, `Detailed`) with OpenAI Responses API support + an offline-ready curriculum tutor fallback.

---

## Project Structure

```text
LEARNOVA/
├── backend/
│   ├── config/env.js
│   ├── controllers/
│   ├── middleware/
│   ├── routes/api.js
│   ├── services/
│   └── server.js
├── database/
│   ├── schema.sql          # PostgreSQL / Supabase schema + RLS policies
│   └── sqlite-db.js        # Zero-config local SQLite DB + rich seed
├── docs/
│   ├── API.md
│   ├── DATABASE.md
│   └── SETUP.md
├── frontend/
│   ├── assets/images/
│   ├── css/
│   ├── js/
│   │   ├── components/
│   │   ├── views/
│   │   ├── api.js
│   │   ├── app.js
│   │   └── state.js
│   └── index.html
├── tests/api.test.js
├── .env.example
└── package.json
```

---

## Quick Start in VS Code

1. Open the `LEARNOVA` folder in VS Code.
2. Copy `.env.example` to `.env` (optional—works immediately without editing!).
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the full-stack server (serves both Backend API & Frontend):
   ```bash
   npm start
   ```
5. Open **http://localhost:4000** in your browser.
   - Click **"Try Rahul's Demo Journey"** or log in with `rahul@learnova.edu` / `Learnova123!`, or click **Enter My Universe** to register a brand-new student!

6. Run automated tests:
   ```bash
   npm test
   ```
