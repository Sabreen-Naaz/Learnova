const crypto = require('crypto');
const { getDb } = require('../../database/sqlite-db');
const { sanitizeText } = require('../middleware/validate');
const { askLearnovaTutor } = require('../services/aiService');
const { evaluateDeterministicAnswer } = require('../services/detectiveService');
const {
  awardRewards,
  unlockAchievement,
  recordConceptEvidence,
  getKnowledgeDnaGraph
} = require('../services/adaptiveService');
const { getSimulationPresets, runSimulation } = require('../services/simulationService');

// ---- 1. AI Knowledge Detective ----
exports.listDetectiveCases = (req, res) => {
  const db = getDb();
  const cases = db.prepare(`
    SELECT r.*, q.prompt AS question_prompt, q.code_snippet AS question_code, q.concept_name, t.title AS topic_title
    FROM detective_reports r
    JOIN questions q ON q.id = r.question_id
    JOIN topics t ON t.id = r.topic_id
    WHERE r.student_id = ?
    ORDER BY r.resolved ASC, r.created_at DESC
    LIMIT 20
  `).all(req.user.id);

  const enriched = cases.map((c) => {
    let followUp = null;
    if (c.follow_up_question_id) {
      const fq = db.prepare('SELECT id, topic_id, concept_name, question_type, difficulty, prompt, code_snippet, options, hint, max_points FROM questions WHERE id = ?').get(c.follow_up_question_id);
      if (fq) followUp = { ...fq, options: fq.options ? JSON.parse(fq.options) : null };
    }
    return {
      ...c,
      clues: JSON.parse(c.clues || '[]'),
      resolved: Boolean(c.resolved),
      followUpQuestion: followUp
    };
  });

  res.json({ ok: true, cases: enriched });
};

exports.resolveDetectiveCase = (req, res) => {
  const db = getDb();
  const caseId = req.params.caseId;
  const report = db.prepare('SELECT * FROM detective_reports WHERE id = ? AND student_id = ?').get(caseId, req.user.id);
  if (!report) {
    return res.status(404).json({ ok: false, error: 'Detective case not found.' });
  }

  const followUpAnswer = sanitizeText(String(req.body.answer ?? ''), 300);
  const reflection = sanitizeText(String(req.body.reflection ?? ''), 400);
  const targetQId = report.follow_up_question_id || report.question_id;

  const q = db.prepare('SELECT * FROM questions WHERE id = ?').get(targetQId);
  const key = db.prepare('SELECT * FROM answer_keys WHERE question_id = ?').get(targetQId);
  const { isCorrect } = evaluateDeterministicAnswer(q, key, followUpAnswer);

  if (!isCorrect) {
    return res.json({
      ok: true,
      solved: false,
      feedback: `Not quite yet! Remember: ${JSON.parse(report.clues || '[]')[0] || q.hint}`,
      hint: q.hint
    });
  }

  db.prepare('UPDATE detective_reports SET resolved = 1, student_reflection = ? WHERE id = ?').run(reflection, report.id);
  recordConceptEvidence({
    studentId: req.user.id,
    topicId: q.topic_id,
    conceptName: q.concept_name,
    isCorrect: true,
    isPartial: false,
    evidenceType: 'detective_solved',
    note: `Resolved Detective Case: ${report.case_title}`
  });

  const rewards = awardRewards(req.user.id, 35, 15);
  const badge = unlockAchievement(req.user.id, 'ach-wise-detective');

  db.prepare(`
    INSERT INTO learning_history (id, student_id, event_type, title, topic_id, details, xp_delta, crystal_delta)
    VALUES (?, ?, 'detective_solved', ?, ?, ?, 35, 15)
  `).run(crypto.randomUUID(), req.user.id, `Solved Mystery: ${report.case_title}`, q.topic_id, JSON.stringify({ caseId: report.id }));

  res.json({
    ok: true,
    solved: true,
    feedback: `Case Closed! ${key.explanation}`,
    rewards,
    newlyUnlocked: badge ? [badge] : []
  });
};

// ---- 2. Parallel Universe ----
exports.getParallelPresets = (req, res) => {
  res.json({ ok: true, presets: getSimulationPresets() });
};

exports.executeParallelUniverse = (req, res) => {
  const simId = sanitizeText(req.body.simId || 'python-variables', 60);
  const result = runSimulation(simId, req.body.params || {});
  if (!result) {
    return res.status(404).json({ ok: false, error: 'Simulation preset not found.' });
  }

  const preset = getSimulationPresets().find((p) => p.id === simId);
  let rewardInfo = null;

  if (req.body.recordExploration && preset) {
    recordConceptEvidence({
      studentId: req.user.id,
      topicId: preset.topicId,
      conceptName: preset.title,
      isCorrect: true,
      isPartial: false,
      evidenceType: 'simulation',
      note: `Explored Parallel Universe: ${preset.title}`
    });
    rewardInfo = awardRewards(req.user.id, 15, 6);
    unlockAchievement(req.user.id, 'ach-universe-explorer');
  }

  res.json({ ok: true, simulation: result, rewards: rewardInfo });
};

// ---- 3. Knowledge DNA ----
exports.getKnowledgeDna = (req, res) => {
  const graph = getKnowledgeDnaGraph(req.user.id);
  res.json({ ok: true, dna: graph });
};

// ---- 4. Future Self Challenge ----
exports.listFutureSelf = (req, res) => {
  const db = getDb();
  const schedules = db.prepare(`
    SELECT r.*, t.title AS topic_title, t.region_name
    FROM revision_schedules r
    JOIN topics t ON t.id = r.topic_id
    WHERE r.student_id = ?
    ORDER BY CASE r.status WHEN 'pending' THEN 0 WHEN 'postponed' THEN 1 ELSE 2 END, r.due_at ASC
  `).all(req.user.id);

  // Attach a fresh question per pending schedule (preferring a question not recently answered if available)
  const enriched = schedules.map((s) => {
    const qs = db.prepare('SELECT id, topic_id, concept_name, question_type, difficulty, prompt, code_snippet, options, hint, max_points FROM questions WHERE topic_id = ?').all(s.topic_id);
    const picked = qs[qs.length - 1] || qs[0] || null;
    return {
      ...s,
      question: picked ? { ...picked, options: picked.options ? JSON.parse(picked.options) : null } : null
    };
  });

  res.json({ ok: true, schedules: enriched });
};

exports.submitFutureSelf = (req, res) => {
  const db = getDb();
  const sched = db.prepare('SELECT * FROM revision_schedules WHERE id = ? AND student_id = ?').get(req.params.scheduleId, req.user.id);
  if (!sched) {
    return res.status(404).json({ ok: false, error: 'Revision schedule not found.' });
  }

  const questionId = sanitizeText(req.body.questionId, 80);
  const answer = sanitizeText(String(req.body.answer ?? ''), 300);
  const q = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId);
  const key = db.prepare('SELECT * FROM answer_keys WHERE question_id = ?').get(questionId);

  if (!q || !key) {
    return res.status(404).json({ ok: false, error: 'Revision question not found.' });
  }

  const { isCorrect } = evaluateDeterministicAnswer(q, key, answer);
  if (isCorrect) {
    db.prepare("UPDATE revision_schedules SET status = 'completed', interval_days = interval_days * 2 WHERE id = ?").run(sched.id);
    recordConceptEvidence({
      studentId: req.user.id,
      topicId: sched.topic_id,
      conceptName: sched.concept_name,
      isCorrect: true,
      isPartial: false,
      evidenceType: 'future_self',
      note: 'Completed Future Self spaced revision challenge'
    });
    const rewards = awardRewards(req.user.id, 30, 15);
    const badge = unlockAchievement(req.user.id, 'ach-future-keeper');
    db.prepare(`
      INSERT INTO learning_history (id, student_id, event_type, title, topic_id, details, xp_delta, crystal_delta)
      VALUES (?, ?, 'future_self_completed', ?, ?, '{}', 30, 15)
    `).run(crypto.randomUUID(), req.user.id, `Answered Message from Future Self: ${sched.concept_name}`, sched.topic_id);

    return res.json({
      ok: true,
      isCorrect: true,
      explanation: key.explanation,
      rewards,
      newlyUnlocked: badge ? [badge] : []
    });
  }

  return res.json({
    ok: true,
    isCorrect: false,
    hint: q.hint,
    explanation: `Good try! Here is a gentle reminder: ${key.explanation}`
  });
};

exports.postponeFutureSelf = (req, res) => {
  const db = getDb();
  const sched = db.prepare('SELECT * FROM revision_schedules WHERE id = ? AND student_id = ?').get(req.params.scheduleId, req.user.id);
  if (!sched) {
    return res.status(404).json({ ok: false, error: 'Revision schedule not found.' });
  }
  db.prepare(`
    UPDATE revision_schedules
    SET status = 'postponed', postponed_count = postponed_count + 1, due_at = datetime('now', '+2 days')
    WHERE id = ?
  `).run(sched.id);

  res.json({
    ok: true,
    message: 'No problem at all! Moved to later—learn at your own pace without pressure.'
  });
};

// ---- 5. Ask LEARNOVA Doubt Chat ----
exports.getDoubtHistory = (req, res) => {
  const db = getDb();
  const messages = db.prepare(`
    SELECT id, topic_id, role, depth_mode, content, created_at
    FROM doubt_messages
    WHERE student_id = ?
    ORDER BY created_at ASC LIMIT 40
  `).all(req.user.id);

  res.json({ ok: true, messages });
};

exports.askDoubt = async (req, res) => {
  const db = getDb();
  const question = sanitizeText(req.body.question, 1000);
  const depth = ['simple', 'step_by_step', 'detailed', 'example_based'].includes(req.body.depth)
    ? req.body.depth
    : 'simple';
  const topicId = req.body.topicId ? sanitizeText(req.body.topicId, 60) : null;

  if (!question) {
    return res.status(400).json({ ok: false, error: 'Please type your question for LEARNOVA.' });
  }

  const topic = topicId ? db.prepare('SELECT * FROM topics WHERE id = ?').get(topicId) : null;
  const prefRow = db.prepare('SELECT * FROM preferences WHERE student_id = ?').get(req.user.id);
  const history = db.prepare('SELECT role, content FROM doubt_messages WHERE student_id = ? ORDER BY created_at DESC LIMIT 8').all(req.user.id).reverse();

  db.prepare(`
    INSERT INTO doubt_messages (id, student_id, topic_id, role, depth_mode, content)
    VALUES (?, ?, ?, 'user', ?, ?)
  `).run(crypto.randomUUID(), req.user.id, topic?.id || null, depth, question);

  const aiReply = await askLearnovaTutor({
    question,
    depth,
    preferences: prefRow || {},
    topic,
    history
  });

  const assistantMsgId = crypto.randomUUID();
  db.prepare(`
    INSERT INTO doubt_messages (id, student_id, topic_id, role, depth_mode, content)
    VALUES (?, ?, ?, 'assistant', ?, ?)
  `).run(assistantMsgId, req.user.id, topic?.id || null, depth, aiReply.answer);

  res.json({
    ok: true,
    reply: {
      id: assistantMsgId,
      role: 'assistant',
      depth_mode: depth,
      content: aiReply.answer,
      mode: aiReply.mode,
      followUpPrompt: aiReply.followUpPrompt,
      uncertaintyNotice: aiReply.uncertaintyNotice || aiReply.aiFallbackReason || null
    }
  });
};

// ---- 6. Dashboard & My Journey ----
exports.getJourneySummary = (req, res) => {
  const db = getDb();
  const history = db.prepare(`
    SELECT h.*, t.title AS topic_title
    FROM learning_history h
    LEFT JOIN topics t ON t.id = h.topic_id
    WHERE h.student_id = ?
    ORDER BY h.created_at DESC LIMIT 30
  `).all(req.user.id);

  const attempts = db.prepare(`
    SELECT a.*, t.title AS topic_title
    FROM assessment_attempts a
    LEFT JOIN topics t ON t.id = a.topic_id
    WHERE a.student_id = ?
    ORDER BY a.completed_at DESC LIMIT 10
  `).all(req.user.id);

  const achievements = db.prepare(`
    SELECT a.*, sa.unlocked_at
    FROM achievements a
    LEFT JOIN student_achievements sa ON sa.achievement_id = a.id AND sa.student_id = ?
  `).all(req.user.id);

  const savedResources = db.prepare(`
    SELECT lr.*, t.title AS topic_title
    FROM saved_resources sr
    JOIN learning_resources lr ON lr.id = sr.resource_id
    JOIN topics t ON t.id = lr.topic_id
    WHERE sr.student_id = ?
  `).all(req.user.id);

  const pendingRevisions = db.prepare(`
    SELECT r.*, t.title AS topic_title
    FROM revision_schedules r
    JOIN topics t ON t.id = r.topic_id
    WHERE r.student_id = ? AND r.status = 'pending'
  `).all(req.user.id);

  const openCases = db.prepare(`
    SELECT COUNT(*) AS count FROM detective_reports WHERE student_id = ? AND resolved = 0
  `).get(req.user.id);

  const solvedCount = db.prepare(`
    SELECT COUNT(*) AS count FROM student_responses WHERE student_id = ? AND is_correct = 1
  `).get(req.user.id);

  // Daily Quests inspired by the reference dashboard!
  const todayCorrect = db.prepare(`
    SELECT COUNT(*) AS count FROM student_responses
    WHERE student_id = ? AND is_correct = 1 AND date(created_at) = date('now')
  `).get(req.user.id).count;

  const dailyQuests = [
    { id: 'dq-xp', title: 'Earn 30 XP Today', progress: Math.min(30, req.user.xp >= 30 ? 30 : req.user.xp), target: 30 },
    { id: 'dq-questions', title: 'Solve 3 Missions', progress: Math.min(3, todayCorrect), target: 3 },
    { id: 'dq-detective', title: 'Investigate or Explore a World', progress: Math.min(1, openCases.count === 0 ? 1 : 0), target: 1 }
  ];

  res.json({
    ok: true,
    stats: {
      totalCorrect: solvedCount.count,
      openDetectiveCases: openCases.count,
      pendingRevisionsCount: pendingRevisions.length
    },
    dailyQuests,
    history,
    attempts,
    achievements: achievements.map((a) => ({ ...a, unlocked: Boolean(a.unlocked_at) })),
    savedResources,
    pendingRevisions
  });
};
