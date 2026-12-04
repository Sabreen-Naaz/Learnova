const crypto = require('crypto');
const { getDb } = require('../../database/sqlite-db');

function computeStatus({ attemptsCount, correctCount, masteryScore }) {
  if (attemptsCount === 0) return 'not_assessed';
  if (attemptsCount === 1) {
    // Never classify permanently from 1 answer!
    return correctCount === 1 ? 'developing' : 'developing';
  }
  if (masteryScore >= 75 && correctCount >= 2) return 'demonstrating';
  if (masteryScore < 55) return 'needs_practice';
  return 'developing';
}

function awardRewards(studentId, xpDelta, crystalDelta) {
  const db = getDb();
  const profile = db.prepare('SELECT xp, crystals, level FROM profiles WHERE id = ?').get(studentId);
  if (!profile) return null;

  const newXp = Math.max(0, profile.xp + xpDelta);
  const newCrystals = Math.max(0, profile.crystals + crystalDelta);
  const newLevel = Math.max(1, Math.floor(newXp / 150) + 1);

  db.prepare(`
    UPDATE profiles SET xp = ?, crystals = ?, level = ?, last_active_date = date('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(newXp, newCrystals, newLevel, studentId);

  return { xp: newXp, crystals: newCrystals, level: newLevel, leveledUp: newLevel > profile.level };
}

function unlockAchievement(studentId, achievementId) {
  const db = getDb();
  const existing = db.prepare('SELECT 1 FROM student_achievements WHERE student_id = ? AND achievement_id = ?').get(studentId, achievementId);
  if (existing) return null;

  const ach = db.prepare('SELECT * FROM achievements WHERE id = ?').get(achievementId);
  if (!ach) return null;

  db.prepare('INSERT INTO student_achievements (student_id, achievement_id) VALUES (?, ?)').run(studentId, achievementId);
  awardRewards(studentId, ach.xp_reward, ach.crystal_reward);
  db.prepare(`
    INSERT INTO learning_history (id, student_id, event_type, title, details, xp_delta, crystal_delta)
    VALUES (?, ?, 'achievement_unlocked', ?, ?, ?, ?)
  `).run(crypto.randomUUID(), studentId, `Unlocked Badge: ${ach.title}`, JSON.stringify({ achievementId }), ach.xp_reward, ach.crystal_reward);

  return ach;
}

function recordConceptEvidence({ studentId, topicId, conceptName, isCorrect, isPartial, evidenceType = 'practice', note = '' }) {
  const db = getDb();
  let row = db.prepare('SELECT * FROM concept_progress WHERE student_id = ? AND topic_id = ? AND concept_name = ?').get(studentId, topicId, conceptName);

  const delta = isCorrect ? 22 : isPartial ? 6 : -10;
  if (!row) {
    const initialScore = isCorrect ? 65 : isPartial ? 45 : 35;
    const attempts = evidenceType === 'skipped' ? 0 : 1;
    const corrects = isCorrect ? 1 : 0;
    const status = evidenceType === 'skipped' ? 'not_assessed' : computeStatus({ attemptsCount: attempts, correctCount: corrects, masteryScore: initialScore });
    db.prepare(`
      INSERT INTO concept_progress (id, student_id, topic_id, concept_name, status, attempts_count, correct_count, mastery_score, last_practiced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(crypto.randomUUID(), studentId, topicId, conceptName, status, attempts, corrects, evidenceType === 'skipped' ? 0 : initialScore);
  } else {
    const attempts = evidenceType === 'skipped' ? row.attempts_count : row.attempts_count + 1;
    const corrects = isCorrect ? row.correct_count + 1 : row.correct_count;
    const newScore = evidenceType === 'skipped' ? row.mastery_score : Math.max(15, Math.min(100, row.mastery_score + delta));
    const status = evidenceType === 'skipped' && attempts === 0
      ? 'not_assessed'
      : computeStatus({ attemptsCount: attempts, correctCount: corrects, masteryScore: newScore });
    db.prepare(`
      UPDATE concept_progress
      SET attempts_count = ?, correct_count = ?, mastery_score = ?, status = ?, last_practiced_at = datetime('now')
      WHERE id = ?
    `).run(attempts, corrects, newScore, status, row.id);
  }

  db.prepare(`
    INSERT INTO knowledge_dna_evidence (id, student_id, topic_id, concept_name, evidence_type, delta_score, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(crypto.randomUUID(), studentId, topicId, conceptName, evidenceType, delta, note || `${evidenceType} on ${conceptName}`);

  return db.prepare('SELECT * FROM concept_progress WHERE student_id = ? AND topic_id = ? AND concept_name = ?').get(studentId, topicId, conceptName);
}

function scheduleFutureSelfRevision({ studentId, topicId, conceptName, difficulty = 'beginner', reason }) {
  const db = getDb();
  const existingPending = db.prepare(`
    SELECT id FROM revision_schedules WHERE student_id = ? AND topic_id = ? AND concept_name = ? AND status = 'pending'
  `).get(studentId, topicId, conceptName);

  if (existingPending) return existingPending;

  const id = `rev-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO revision_schedules (id, student_id, topic_id, concept_name, difficulty, reason, due_at, interval_days, status)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'), 1, 'pending')
  `).run(
    id,
    studentId,
    topicId,
    conceptName,
    difficulty,
    reason || `A fresh Future Self check on ${conceptName} to confirm it feels effortless now!`
  );
  return db.prepare('SELECT * FROM revision_schedules WHERE id = ?').get(id);
}

function getKnowledgeDnaGraph(studentId) {
  const db = getDb();
  const topics = db.prepare(`
    SELECT t.*, d.title AS dynasty_title, d.theme_color, d.slug AS dynasty_slug
    FROM topics t
    JOIN dynasties d ON d.id = t.dynasty_id
    ORDER BY d.sort_order, t.sort_order
  `).all();

  const prereqs = db.prepare('SELECT * FROM topic_prerequisites').all();
  const progressRows = db.prepare('SELECT * FROM concept_progress WHERE student_id = ?').all(studentId);
  const evidence = db.prepare(`
    SELECT e.*, t.title AS topic_title
    FROM knowledge_dna_evidence e
    JOIN topics t ON t.id = e.topic_id
    WHERE e.student_id = ?
    ORDER BY e.created_at DESC LIMIT 25
  `).all(studentId);

  const progressByTopic = new Map();
  for (const row of progressRows) {
    if (!progressByTopic.has(row.topic_id)) progressByTopic.set(row.topic_id, []);
    progressByTopic.get(row.topic_id).push(row);
  }

  const nodes = topics.map((t) => {
    const concepts = progressByTopic.get(t.id) || [];
    let status = 'not_explored';
    let masteryScore = 0;

    if (concepts.length > 0) {
      masteryScore = Math.round(concepts.reduce((acc, c) => acc + c.mastery_score, 0) / concepts.length);
      if (concepts.some((c) => c.status === 'needs_practice')) status = 'needs_practice';
      else if (concepts.every((c) => c.status === 'demonstrating')) status = 'demonstrating';
      else if (concepts.every((c) => c.status === 'not_assessed')) status = 'not_assessed';
      else status = 'developing';
    }

    return {
      id: t.id,
      title: t.title,
      regionName: t.region_name,
      dynastyId: t.dynasty_id,
      dynastyTitle: t.dynasty_title,
      themeColor: t.theme_color,
      difficulty: t.difficulty,
      isBoss: Boolean(t.is_boss),
      status,
      masteryScore,
      concepts
    };
  });

  // Identify downstream impacts when foundational nodes need practice
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const impacts = [];
  for (const edge of prereqs) {
    const parent = nodeMap.get(edge.prerequisite_topic_id);
    const child = nodeMap.get(edge.topic_id);
    if (parent && child && parent.status === 'needs_practice') {
      impacts.push({
        weakTopicId: parent.id,
        weakTopicTitle: parent.title,
        affectedTopicId: child.id,
        affectedTopicTitle: child.title,
        message: `Strengthening ${parent.title} will make ${child.title} much smoother.`
      });
    }
  }

  // Recommend next activity gently
  const needsPracticeNode = nodes.find((n) => n.status === 'needs_practice');
  const developingNode = nodes.find((n) => n.status === 'developing');
  const nextExploreNode = nodes.find((n) => n.status === 'not_explored' && !n.isBoss);
  const recommended = needsPracticeNode || developingNode || nextExploreNode || nodes[0];

  return {
    nodes,
    edges: prereqs,
    impacts,
    evidence,
    recommendedNext: recommended
  };
}

function getNextAdaptiveQuestion({ studentId, topicId, excludeIds = [] }) {
  const db = getDb();
  const questions = db.prepare(`
    SELECT id, topic_id, concept_name, question_type, difficulty, prompt, code_snippet, options, hint, max_points, is_boss_question
    FROM questions WHERE topic_id = ?
  `).all(topicId);

  if (questions.length === 0) return null;

  const recentResponses = db.prepare(`
    SELECT is_correct, concept_name FROM student_responses
    WHERE student_id = ? AND topic_id = ?
    ORDER BY created_at DESC LIMIT 5
  `).all(studentId, topicId);

  const recentWrongStreak = recentResponses.slice(0, 2).length === 2 && recentResponses.slice(0, 2).every((r) => !r.is_correct);
  const recentCorrectStreak = recentResponses.slice(0, 2).length === 2 && recentResponses.slice(0, 2).every((r) => r.is_correct);

  let targetDifficulty = 'beginner';
  if (recentCorrectStreak) targetDifficulty = 'intermediate';
  if (recentWrongStreak) targetDifficulty = 'beginner';

  const candidates = questions.filter((q) => !excludeIds.includes(q.id));
  const pool = candidates.length > 0 ? candidates : questions;

  const preferred = pool.find((q) => q.difficulty === targetDifficulty) || pool[0];
  return {
    question: {
      ...preferred,
      options: preferred.options ? JSON.parse(preferred.options) : null
    },
    interestRecovery: recentWrongStreak
      ? {
          active: true,
          message: 'No worries! Let’s pause the tough hurdles and look at a simpler clue or explore a Parallel Universe together.',
          actionLabel: 'Give me a clue'
        }
      : { active: false }
  };
}

module.exports = {
  awardRewards,
  unlockAchievement,
  recordConceptEvidence,
  scheduleFutureSelfRevision,
  getKnowledgeDnaGraph,
  getNextAdaptiveQuestion
};
