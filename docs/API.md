# LEARNOVA REST API Reference

Base URL: `http://localhost:4000/api`
All protected endpoints require `Authorization: Bearer <JWT>`.

## Authentication
- `POST /auth/register` — `{ email, password, username }`
- `POST /auth/login` — `{ email, password }`
- `POST /auth/demo-login` — Logs into seeded demo student Rahul
- `POST /auth/recover` — `{ email, newPassword }`
- `GET /auth/me` — Returns authenticated profile + preferences

## Profile & Preferences
- `PUT /profile/character` — Update `username`, `avatar_id`, `companion_type`, `companion_name`
- `PUT /profile/preferences` — Update `grade`, `curriculum`, `subjects`, `experience_level`, `accessibility`, `privacy_mode`
- `GET /profile/shop` — List crystal customization items
- `POST /profile/shop/equip` — Unlock & equip outfit/accessory `{ itemId }`

## Dynasties, Topics & Activities
- `GET /dynasties` — List all Dynasties with student exploration counts
- `GET /dynasties/:id` — Get Dynasty details + positioned topic map nodes
- `GET /topics/:id` — Get Topic objectives, lessons, modes, resources, prerequisites
- `POST /resources/:resourceId/toggle-save` — Save/unsave a resource
- `GET /activities/:topicId` — Fetch topic lesson + questions (answer keys stripped)
- `POST /activities/submit` — Deterministic evaluation, rewards, Knowledge DNA update, Detective case creation
- `POST /topics/:topicId/skip` — Marks topic as `not_assessed`

## Assessments
- `GET /assessments/start?type=mixed&difficulty=all` — Fetch questions
- `POST /assessments/submit` — Deterministic grading + full review breakdown
- `GET /assessments/attempts` — Student assessment history

## Signature Features
- `GET /detective/cases` & `POST /detective/cases/:caseId/resolve`
- `GET /parallel-universe/presets` & `POST /parallel-universe/run`
- `GET /knowledge-dna`
- `GET /future-self`, `POST /future-self/:scheduleId/submit`, `POST /future-self/:scheduleId/postpone`
- `GET /ask-learnova/history` & `POST /ask-learnova`
- `GET /journey`
