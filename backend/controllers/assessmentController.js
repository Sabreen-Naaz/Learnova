const crypto = require('crypto');
const { getDb } = require('../../database/sqlite-db');
const { evaluateDeterministicAnswer } = require('../services/detectiveService');
const { awardRewards, unlockAchievement, recordConceptEvidence, scheduleFutureSelfRevision } = require('../services/adaptiveService');

exports.startAssessment = (req, res) => {
  const db = getDb();
  const type = ['topic', 'chapter', 'mixed', 'practice', 'revision', 'boss'].includes(req.query.type)
    ? req.query.type
    : 'mixed';
  const difficulty = ['beginner', 'intermediate', 'advanced', 'all'].includes(req.query.difficulty)
    ? req.query.difficulty
    : 'all';
  const topicId = req.query.topicId || null;
  const dynastyId = req.query.dynastyId || null;

  let sql = `
    SELECT q.id, q.topic_id, q.concept_name, q.question_type, q.difficulty, q.prompt, q.code_snippet, q.options, q.hint, q.max_points, q.is_boss_question,
           t.title AS topic_title, d.title AS dynasty_title
    FROM questions q
    JOIN topics t ON t.id = q.topic_id
    JOIN dynasties d ON d.id = t.dynasty_id
    WHERE 1=1
  `;
  const params = [];

  if (topicId) {
    sql += ' AND q.topic_id = ?';
    params.push(topicId);
  }
  if (dynastyId) {
    sql += ' AND t.dynasty_id = ?';
    params.push(dynastyId);
  }
  if (type === 'boss') {
    sql += ' AND q.is_boss_question = 1';
  }
  if (difficulty !== 'all') {
    sql += ' AND q.difficulty = ?';
    params.push(difficulty);
  }

  sql += ' ORDER BY RANDOM() LIMIT 6';
  let rows = db.prepare(sql).all(...params);

  // Fallback if difficulty filter yielded empty
  if (rows.length === 0) {
    rows = db.prepare(`
      SELECT q.id, q.topic_id, q.concept_name, q.question_type, q.difficulty, q.prompt, q.code_snippet, q.options, q.hint, q.max_points, q.is_boss_question,
             t.title AS topic_title, d.title AS dynasty_title
      FROM questions q
      JOIN topics t ON t.id = q.topic_id
      JOIN dynasties d ON d.id = t.dynasty_id
      ORDER BY RANDOM() LIMIT 5
    `).all();
  }

  res.json({
    ok: true,
    assessmentMeta: { type, difficulty, topicId, dynastyId, totalQuestions: rows.length },
    questions: rows.map((q) => ({
      ...q,
      options: q.options ? JSON.parse(q.options) : null,
      is_boss_question: Boolean(q.is_boss_question)
    }))
  });
};

exports.submitAssessment = (req, res) => {
  const db = getDb();
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  const assessmentType = req.body.assessmentType || 'mixed';
  const difficulty = req.body.difficulty || 'beginner';
  const topicId = req.body.topicId || null;
  const dynastyId = req.body.dynastyId || null;
  const timedSeconds = req.body.timedSeconds ? Number(req.body.timedSeconds) : null;

  if (answers.length === 0) {
    return res.status(400).json({ ok: false, error: 'Please answer at least one question before submitting the assessment.' });
  }

  const attemptId = `att-${crypto.randomUUID().slice(0, 8)}`;
  let correctCount = 0;
  let totalPoints = 0;
  let earnedPoints = 0;
  const review = [];
  const conceptsUnderstood = new Set();
  const conceptsToPractice = new Set();

  for (const item of answers) {
    const q = db.prepare('SELECT * FROM questions WHERE id = ?').get(item.questionId);
    const key = db.prepare('SELECT * FROM answer_keys WHERE question_id = ?').get(item.questionId);
    if (!q || !key) continue;

    const submitted = String(item.answer ?? '').trim();
    const { isCorrect, isPartial } = evaluateDeterministicAnswer(q, key, submitted);
    const pts = isCorrect ? q.max_points : isPartial ? Math.ceil(q.max_points / 2) : 0;

    totalPoints += q.max_points;
    earnedPoints += pts;
    if (isCorrect) {
      correctCount += 1;
      conceptsUnderstood.add(q.concept_name);
    } else {
      conceptsToPractice.add(q.concept_name);
      scheduleFutureSelfRevision({
        studentId: req.user.id,
        topicId: q.topic_id,
        conceptName: q.concept_name,
        difficulty: q.difficulty,
        reason: `Follow-up check from ${assessmentType} assessment`
      });
    }

    recordConceptEvidence({
      studentId: req.user.id,
      topicId: q.topic_id,
      conceptName: q.concept_name,
      isCorrect,
      isPartial,
      evidenceType: 'assessment',
      note: `${assessmentType} assessment question ${q.id}`
    });

    review.push({
      questionId: q.id,
      topicId: q.topic_id,
      conceptName: q.concept_name,
      prompt: q.prompt,
      codeSnippet: q.code_snippet,
      submittedAnswer: submitted || '(No answer)',
      correctAnswer: key.correct_answer,
      isCorrect,
      isPartial,
      pointsEarned: pts,
      maxPoints: q.max_points,
      explanation: key.explanation
    });
  }

  const scorePercent = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const xpEarned = Math.max(15, correctCount * 20 + 10);
  const crystalsEarned = Math.max(5, correctCount * 8);

  db.prepare(`
    INSERT INTO assessment_attempts (
      id, student_id, topic_id, dynasty_id, assessment_type, difficulty,
      total_questions, correct_count, score_percent, xp_earned, crystals_earned, timed_seconds
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    attemptId, req.user.id, topicId, dynastyId, assessmentType, difficulty,
    review.length, correctCount, scorePercent, xpEarned, crystalsEarned, timedSeconds
  );

  for (const r of review) {
    db.prepare(`
      INSERT INTO student_responses (id, attempt_id, student_id, question_id, topic_id, concept_name, submitted_answer, is_correct, is_partial, points_earned)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), attemptId, req.user.id, r.questionId, r.topicId, r.conceptName, r.submittedAnswer, r.isCorrect ? 1 : 0, r.isPartial ? 1 : 0, r.pointsEarned);
  }

  const rewards = awardRewards(req.user.id, xpEarned, crystalsEarned);

  db.prepare(`
    INSERT INTO learning_history (id, student_id, event_type, title, topic_id, details, xp_delta, crystal_delta)
    VALUES (?, ?, 'assessment_completed', ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(), req.user.id,
    `Completed ${assessmentType} assessment (${scorePercent}%)`,
    topicId, JSON.stringify({ attemptId, scorePercent, correctCount, total: review.length }),
    xpEarned, crystalsEarned
  );

  if (assessmentType === 'boss' && scorePercent >= 60) {
    unlockAchievement(req.user.id, 'ach-boss-slayer');
  }

  res.json({
    ok: true,
    attempt: {
      id: attemptId,
      assessmentType,
      totalQuestions: review.length,
      correctCount,
      scorePercent,
      xpEarned,
      crystalsEarned,
      conceptsUnderstood: [...conceptsUnderstood],
      conceptsNeedingPractice: [...conceptsToPractice],
      suggestedNext: conceptsToPractice.size > 0
        ? `Visit Knowledge Detective or Parallel Universe for ${[...conceptsToPractice][0]}`
        : 'Ready to explore the next Dynasty region!'
    },
    review,
    rewards
  });
};

exports.getAttempts = (req, res) => {
  const db = getDb();
  const attempts = db.prepare(`
    SELECT a.*, t.title AS topic_title, d.title AS dynasty_title
    FROM assessment_attempts a
    LEFT JOIN topics t ON t.id = a.topic_id
    LEFT JOIN dynasties d ON d.id = a.dynasty_id
    WHERE a.student_id = ?
    ORDER BY a.completed_at DESC LIMIT 20
  `).all(req.user.id);

  res.json({ ok: true, attempts });
};
