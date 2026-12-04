-- ============================================================================
-- LEARNOVA — Complete PostgreSQL / Supabase Database Schema
-- Includes tables, constraints, indexes, and Row Level Security (RLS) policies
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Student Profiles
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  username TEXT NOT NULL CHECK (char_length(username) BETWEEN 2 AND 32),
  avatar_id TEXT NOT NULL DEFAULT 'scholar-mage',
  avatar_outfit TEXT NOT NULL DEFAULT 'celestial-robe',
  avatar_accessory TEXT NOT NULL DEFAULT 'none',
  companion_type TEXT NOT NULL DEFAULT 'owl' CHECK (companion_type IN ('owl', 'robot', 'dragon', 'fairy', 'fox')),
  companion_name TEXT NOT NULL DEFAULT 'Athena',
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  crystals INTEGER NOT NULL DEFAULT 50 CHECK (crystals >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  streak_days INTEGER NOT NULL DEFAULT 1 CHECK (streak_days >= 0),
  last_active_date DATE DEFAULT CURRENT_DATE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  privacy_mode TEXT NOT NULL DEFAULT 'private' CHECK (privacy_mode IN ('private', 'classroom')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Student Learning Preferences
CREATE TABLE IF NOT EXISTS preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  grade TEXT NOT NULL DEFAULT '9th Grade',
  country TEXT NOT NULL DEFAULT 'India',
  curriculum TEXT NOT NULL DEFAULT 'CBSE',
  preferred_language TEXT NOT NULL DEFAULT 'English',
  subjects JSONB NOT NULL DEFAULT '["Python Programming", "Mathematics", "Physics", "Chemistry"]'::jsonb,
  interests JSONB NOT NULL DEFAULT '["Coding Quests", "Interactive Simulations"]'::jsonb,
  experience_level TEXT NOT NULL DEFAULT 'beginner' CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
  preferred_activities JSONB NOT NULL DEFAULT '["challenges", "simulations", "detective"]'::jsonb,
  learning_goals TEXT NOT NULL DEFAULT 'Build deep conceptual clarity',
  explanation_depth TEXT NOT NULL DEFAULT 'simple' CHECK (explanation_depth IN ('simple', 'step_by_step', 'detailed', 'example_based')),
  accessibility JSONB NOT NULL DEFAULT '{"reducedMotion": false, "highContrast": false, "largeText": false}'::jsonb,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Subjects & Dynasties
CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS dynasties (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  realm_name TEXT NOT NULL,
  description TEXT NOT NULL,
  theme_color TEXT NOT NULL,
  banner_image TEXT NOT NULL,
  map_image TEXT,
  is_unlocked_default BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 4. Topics & Prerequisites
CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  dynasty_id TEXT NOT NULL REFERENCES dynasties(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  region_name TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  estimated_minutes INTEGER NOT NULL DEFAULT 4,
  difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  map_x INTEGER NOT NULL DEFAULT 50,
  map_y INTEGER NOT NULL DEFAULT 50,
  is_boss BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS topic_prerequisites (
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  prerequisite_topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  PRIMARY KEY (topic_id, prerequisite_topic_id)
);

-- 5. Lessons & Activities
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  concept_tag TEXT NOT NULL,
  explanation_simple TEXT NOT NULL,
  explanation_detailed TEXT NOT NULL,
  real_world_example TEXT NOT NULL,
  worked_example TEXT NOT NULL,
  visual_diagram_type TEXT DEFAULT 'code'
);

CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('learn_first', 'challenge', 'detective', 'explore', 'revision', 'boss')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 25,
  crystal_reward INTEGER NOT NULL DEFAULT 10
);

-- 6. Questions & Server-Side Answer Keys (never sent directly to client before submission)
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  concept_name TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'true_false', 'fill_blank', 'matching', 'short_answer', 'numerical', 'code_output', 'debugging', 'scenario')),
  difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  prompt TEXT NOT NULL,
  code_snippet TEXT,
  options JSONB,
  hint TEXT NOT NULL,
  max_points INTEGER NOT NULL DEFAULT 10,
  is_boss_question BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS answer_keys (
  question_id TEXT PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
  correct_answer TEXT NOT NULL,
  acceptable_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation TEXT NOT NULL,
  misconception_rules JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 7. Assessment Attempts & Student Responses
CREATE TABLE IF NOT EXISTS assessment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
  dynasty_id TEXT REFERENCES dynasties(id) ON DELETE SET NULL,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('topic', 'chapter', 'mixed', 'practice', 'revision', 'boss')),
  difficulty TEXT NOT NULL DEFAULT 'beginner',
  total_questions INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  score_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  crystals_earned INTEGER NOT NULL DEFAULT 0,
  timed_seconds INTEGER,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  concept_name TEXT NOT NULL,
  submitted_answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  is_partial BOOLEAN NOT NULL DEFAULT FALSE,
  points_earned INTEGER NOT NULL DEFAULT 0,
  error_category TEXT,
  response_time_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Concept Progress & Knowledge DNA Evidence
CREATE TABLE IF NOT EXISTS concept_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  concept_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_explored' CHECK (status IN ('not_explored', 'not_assessed', 'developing', 'needs_practice', 'demonstrating')),
  attempts_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  mastery_score INTEGER NOT NULL DEFAULT 0 CHECK (mastery_score BETWEEN 0 AND 100),
  last_practiced_at TIMESTAMPTZ,
  UNIQUE(student_id, topic_id, concept_name)
);

CREATE TABLE IF NOT EXISTS knowledge_dna_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  concept_name TEXT NOT NULL,
  evidence_type TEXT NOT NULL CHECK (evidence_type IN ('practice', 'detective_solved', 'simulation', 'future_self', 'assessment', 'skipped')),
  delta_score INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. AI Knowledge Detective Reports
CREATE TABLE IF NOT EXISTS detective_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  student_answer TEXT NOT NULL,
  error_type TEXT NOT NULL,
  case_title TEXT NOT NULL,
  possible_misconception TEXT NOT NULL,
  why_it_happened TEXT NOT NULL,
  concept_explanation TEXT NOT NULL,
  clues JSONB NOT NULL DEFAULT '[]'::jsonb,
  follow_up_question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  student_reflection TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Future Self Revision Schedules
CREATE TABLE IF NOT EXISTS revision_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  concept_name TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'beginner',
  reason TEXT NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  interval_days INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'postponed')),
  postponed_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Learning Resources, Saved Resources, Achievements & Learning History
CREATE TABLE IF NOT EXISTS learning_resources (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('concept_guide', 'worked_examples', 'reference', 'simulation_guide')),
  source_name TEXT NOT NULL,
  summary TEXT NOT NULL,
  url TEXT
);

CREATE TABLE IF NOT EXISTS saved_resources (
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  resource_id TEXT NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_id, resource_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  badge_icon TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 50,
  crystal_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS student_achievements (
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS learning_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  xp_delta INTEGER NOT NULL DEFAULT 0,
  crystal_delta INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Useful Indexes
CREATE INDEX IF NOT EXISTS idx_topics_dynasty ON topics(dynasty_id);
CREATE INDEX IF NOT EXISTS idx_questions_topic_diff ON questions(topic_id, difficulty);
CREATE INDEX IF NOT EXISTS idx_responses_student_topic ON student_responses(student_id, topic_id);
CREATE INDEX IF NOT EXISTS idx_concept_progress_student ON concept_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_detective_student ON detective_reports(student_id, resolved);
CREATE INDEX IF NOT EXISTS idx_revision_student_due ON revision_schedules(student_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_history_student_created ON learning_history(student_id, created_at DESC);

-- ============================================================================
-- Row Level Security (Supabase Student Data Protection)
-- ============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE concept_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_dna_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE detective_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE revision_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students manage own profile" ON profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "Students manage own preferences" ON preferences FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own attempts" ON assessment_attempts FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own responses" ON student_responses FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own concept progress" ON concept_progress FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own dna evidence" ON knowledge_dna_evidence FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own detective reports" ON detective_reports FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own revisions" ON revision_schedules FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students manage own saved resources" ON saved_resources FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students view own achievements" ON student_achievements FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Students view own history" ON learning_history FOR ALL USING (auth.uid() = student_id);
