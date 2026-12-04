const crypto = require('crypto');
const { getDb } = require('../../database/sqlite-db');
const { sanitizeText } = require('../middleware/validate');
const { evaluateDeterministicAnswer, createDetectiveCase } = require('../services/detectiveService');
const {
  awardRewards,
  unlockAchievement,
  recordConceptEvidence,
  scheduleFutureSelfRevision,
  getNextAdaptiveQuestion
} = require('../services/adaptiveService');

function sanitizeQuestionForClient(q) {
  return {
    id: q.id,
    topic_id: q.topic_id,
    concept_name: q.concept_name,
    question_type: q.question_type,
    difficulty: q.difficulty,
    prompt: q.prompt,
    code_snippet: q.code_snippet,
    options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options,
    hint: q.hint,
    max_points: q.max_points,
    is_boss_question: Boolean(q.is_boss_question)
  };
}

exports.getActivitySession = (req, res) => {
  const db = getDb();
  const topicId = req.params.topicId;
  const mode = req.query.mode || 'challenge';

  const topic = db.prepare('SELECT * FROM topics WHERE id = ? OR slug = ?').get(topicId, topicId);
  if (!topic) {
    return res.status(404).json({ ok: false, error: 'Topic not found.' });
  }

  const lesson = db.prepare('SELECT * FROM lessons WHERE topic_id = ?').get(topic.id);
  const questions = db.prepare('SELECT * FROM questions WHERE topic_id = ? ORDER BY difficulty, id').all(topic.id);
  const adaptive = getNextAdaptiveQuestion({ studentId: req.user.id, topicId: topic.id });

  res.json({
    ok: true,
    topic: { ...topic, objectives: JSON.parse(topic.objectives || '[]'), is_boss: Boolean(topic.is_boss) },
    mode,
    lesson,
    questions: questions.map(sanitizeQuestionForClient),
    adaptiveSuggestion: adaptive
  });
};

exports.submitActivityAnswer = async (req, res) => {
  try {
    const db = getDb();
    const questionId = sanitizeText(req.body.questionId, 80);
    const submittedAnswer = sanitizeText(String(req.body.answer ?? ''), 500);
    const responseTimeMs = Number(req.body.responseTimeMs || 0);

    if (!questionId || submittedAnswer === '') {
      return res.status(400).json({ ok: false, error: 'Please select or enter an answer before submitting.' });
    }

    const question = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId);
    if (!question) {
      return res.status(404).json({ ok: false, error: 'Question not found.' });
    }

    const answerKey = db.prepare('SELECT * FROM answer_keys WHERE question_id = ?').get(questionId);
    if (!answerKey) {
      return res.status(500).json({ ok: false, error: 'Answer key missing for this question.' });
    }

    const { isCorrect, isPartial } = evaluateDeterministicAnswer(question, answerKey, submittedAnswer);
    const pointsEarned = isCorrect ? question.max_points : isPartial ? Math.ceil(question.max_points / 2) : 0;

    // Fetch student preferences for AI context
    const prefRow = db.prepare('SELECT * FROM preferences WHERE student_id = ?').get(req.user.id);
    const preferences = prefRow ? { ...prefRow } : {};

    let detectiveReport = null;
    let errorCategory = null;
    let revisionScheduled = null;

    if (!isCorrect) {
      detectiveReport = await createDetectiveCase({
        studentId: req.user.id,
        question,
        answerKey,
        submittedAnswer,
        preferences
      });
      errorCategory = detectiveReport.error_type;
      revisionScheduled = scheduleFutureSelfRevision({
        studentId: req.user.id,
        topicId: question.topic_id,
        conceptName: question.concept_name,
        difficulty: question.difficulty,
        reason: `Review ${question.concept_name} after investigating "${detectiveReport.case_title}"`
      });
    }

    db.prepare(`
      INSERT INTO student_responses (
        id, student_id, question_id, topic_id, concept_name, submitted_answer,
        is_correct, is_partial, points_earned, error_category, response_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(), req.user.id, question.id, question.topic_id, question.concept_name,
      submittedAnswer, isCorrect ? 1 : 0, isPartial ? 1 : 0, pointsEarned, errorCategory, responseTimeMs
    );

    const updatedConcept = recordConceptEvidence({
      studentId: req.user.id,
      topicId: question.topic_id,
      conceptName: question.concept_name,
      isCorrect,
      isPartial,
      evidenceType: 'practice',
      note: isCorrect ? `Solved ${question.id} accurately` : `Practiced ${question.id} (${errorCategory || 'review'})`
    });

    const xpEarned = isCorrect ? 20 : isPartial ? 10 : 5; // Effort & exploration rewarded too!
    const crystalsEarned = isCorrect ? 8 : 2;
    const rewards = awardRewards(req.user.id, xpEarned, crystalsEarned);

    db.prepare(`
      INSERT INTO learning_history (id, student_id, event_type, title, topic_id, details, xp_delta, crystal_delta)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      req.user.id,
      isCorrect ? 'question_mastered' : 'detective_triggered',
      isCorrect ? `Solved ${question.concept_name} mission` : `Investigated ${question.concept_name}`,
      question.topic_id,
      JSON.stringify({ questionId: question.id, isCorrect }),
      xpEarned,
      crystalsEarned
    );

    const newlyUnlocked = [];
    const spark = unlockAchievement(req.user.id, 'ach-first-spark');
    if (spark) newlyUnlocked.push(spark);

    if (question.is_boss_question && isCorrect) {
      const bossAch = unlockAchievement(req.user.id, 'ach-boss-slayer');
      if (bossAch) newlyUnlocked.push(bossAch);
    }

    const adaptiveNext = getNextAdaptiveQuestion({
      studentId: req.user.id,
      topicId: question.topic_id,
      excludeIds: [question.id]
    });

    res.json({
      ok: true,
      result: {
        isCorrect,
        isPartial,
        pointsEarned,
        maxPoints: question.max_points,
        // Never leak answer before submission; after submission, reveal thoughtfully:
        correctAnswer: isCorrect ? answerKey.correct_answer : null,
        explanation: isCorrect ? answerKey.explanation : 'Investigate the clues in the Knowledge Detective report or ask for a hint before retrying!',
        xpEarned,
        crystalsEarned
      },
      rewards,
      updatedConcept,
      detectiveReport: detectiveReport
        ? { ...detectiveReport, clues: JSON.parse(detectiveReport.clues || '[]') }
        : null,
      revisionScheduled,
      adaptiveNext,
      newlyUnlocked
    });
  } catch (err) {
    console.error('submitActivityAnswer error:', err);
    res.status(500).json({ ok: false, error: 'Could not process answer submission.' });
  }
};

exports.skipTopic = (req, res) => {
  const db = getDb();
  const topic = db.prepare('SELECT * FROM topics WHERE id = ?').get(req.params.topicId);
  if (!topic) {
    return res.status(404).json({ ok: false, error: 'Topic not found.' });
  }

  const lesson = db.prepare('SELECT concept_tag FROM lessons WHERE topic_id = ?').get(topic.id);
  const conceptName = lesson?.concept_tag || topic.title;

  const progress = recordConceptEvidence({
    studentId: req.user.id,
    topicId: topic.id,
    conceptName,
    isCorrect: false,
    isPartial: false,
    evidenceType: 'skipped',
    note: 'Topic skipped — marked as Not Assessed'
  });

  db.prepare(`
    INSERT INTO learning_history (id, student_id, event_type, title, topic_id, details, xp_delta, crystal_delta)
    VALUES (?, ?, 'topic_skipped', ?, ?, ?, 0, 0)
  `).run(crypto.randomUUID(), req.user.id, `Paused / Skipped ${topic.title} (Not Assessed)`, topic.id, JSON.stringify({ status: 'not_assessed' }));

  res.json({
    ok: true,
    message: `${topic.title} is saved as Not Assessed. You can revisit it anytime without penalty!`,
    progress
  });
};
