# LEARNOVA Database Architecture

## Dual Support: Local SQLite + Production Supabase PostgreSQL

1. **Zero-Config Local Mode (`database/sqlite-db.js`)**:
   - Uses Node.js built-in `node:sqlite` (`DatabaseSync`), automatically creating and seeding `database/learnova.db` on first start.
   - Zero external credentials needed when running in VS Code.

2. **Supabase / PostgreSQL Production Schema (`database/schema.sql`)**:
   - Full relational SQL schema covering `profiles`, `preferences`, `subjects`, `dynasties`, `topics`, `topic_prerequisites`, `lessons`, `activities`, `questions`, `answer_keys`, `assessment_attempts`, `student_responses`, `concept_progress`, `knowledge_dna_evidence`, `detective_reports`, `revision_schedules`, `learning_resources`, `saved_resources`, `achievements`, `student_achievements`, and `learning_history`.
   - Includes `CHECK` constraints, foreign keys, indexes, and Row Level Security (`ENABLE ROW LEVEL SECURITY` + `auth.uid() = student_id` policies) for student privacy.
