# LEARNOVA Setup & Deployment Checklist

## Running Locally in VS Code
1. Ensure **Node.js v22.5+** (tested on v24.14.0) is installed.
2. Open the `LEARNOVA` directory in VS Code terminal:
   ```bash
   npm install
   npm start
   ```
3. Visit `http://localhost:4000`.

## Enabling Optional OpenAI Integration
1. Copy `.env.example` to `.env`.
2. Set `OPENAI_API_KEY=sk-...` and `OPENAI_MODEL=gpt-4o-mini` (or any model enabled on your account).
3. Restart `npm start`. Without an API key, LEARNOVA automatically uses its built-in curriculum-grounded tutor and deterministic Knowledge Detective.

## School / Public Student Privacy Checklist
- Set a strong random `JWT_SECRET` in `.env` before deploying.
- Enable HTTPS/TLS in front of Express.
- Keep `privacy_mode` defaulted to `private` for minors.
- If migrating to Supabase, execute `database/schema.sql` in the Supabase SQL Editor and verify all RLS policies are active.
