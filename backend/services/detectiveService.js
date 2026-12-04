const crypto = require('crypto');
const { getDb } = require('../../database/sqlite-db');
const { enrichDetectiveWithAI } = require('./aiService');

function normalizeAnswer(val) {
  return String(val ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function evaluateDeterministicAnswer(question, answerKey, submittedRaw) {
  const submittedNorm = normalizeAnswer(submittedRaw);
  const acceptable = JSON.parse(answerKey.acceptable_answers || '[]').map(normalizeAnswer);
  const canonical = normalizeAnswer(answerKey.correct_answer);
  if (!acceptable.includes(canonical)) acceptable.push(canonical);

  const isCorrect = acceptable.includes(submittedNorm);
  // Check partial understanding (e.g., got the numeric part right on a unit/format slip, or case/quote variant)
  const strippedQuotes = submittedNorm.replace(/^["']|["']$/g, '');
  const isPartial = !isCorrect && acceptable.some((acc) => acc.replace(/^["']|["']$/g, '') === strippedQuotes && strippedQuotes.length > 0);

  return { isCorrect, isPartial };
}

function classifyMisconception(question, answerKey, submittedRaw) {
  const rules = JSON.parse(answerKey.misconception_rules || '[]');
  const submittedNorm = normalizeAnswer(submittedRaw);

  for (const rule of rules) {
    if (normalizeAnswer(rule.match) === submittedNorm) {
      return {
        errorType: rule.errorType || 'Conceptual Misunderstanding',
        caseTitle: `The Case of ${question.concept_name}`,
        possibleMisconception: rule.misconception,
        whyItHappened: rule.why,
        conceptExplanation: answerKey.explanation,
        clues: [
          `Clue 1: ${question.hint}`,
          `Clue 2: Compare your answer (${submittedRaw}) carefully against how ${question.concept_name} behaves step by step.`
        ]
      };
    }
  }

  // General heuristic classification across subjects
  let errorType = 'Conceptual Misunderstanding';
  let possibleMisconception = `You may be applying a slightly different rule to ${question.concept_name}.`;
  let whyItHappened = `Your answer "${submittedRaw}" differs from the expected result. Let's inspect each step rather than jumping to conclusions.`;

  if (question.question_type === 'numerical') {
    const numSub = Number(submittedRaw);
    const numExp = Number(answerKey.correct_answer);
    if (!Number.isNaN(numSub) && !Number.isNaN(numExp)) {
      if (Math.abs(numSub - numExp) <= 2) {
        errorType = 'Calculation Slip';
        possibleMisconception = 'Your method looks very close—this may be a small arithmetic slip!';
        whyItHappened = 'Recheck your intermediate addition, subtraction, or signs.';
      } else {
        errorType = 'Formula or Order Confusion';
        possibleMisconception = 'You may have mixed up which operation or formula step applies here.';
        whyItHappened = 'Verify the exact formula or operator order before computing.';
      }
    }
  } else if (question.code_snippet && /["']/.test(question.code_snippet)) {
    errorType = 'Syntax / Quote Misinterpretation';
    possibleMisconception = 'You may be mixing up literal text inside quotes with variable values or keywords.';
  }

  return {
    errorType,
    caseTitle: `Mystery in ${question.concept_name}`,
    possibleMisconception,
    whyItHappened,
    conceptExplanation: answerKey.explanation,
    clues: [
      `Clue 1: ${question.hint}`,
      `Clue 2: Walk through the problem one line or step at a time and check what each part produces.`
    ]
  };
}

async function createDetectiveCase({ studentId, question, answerKey, submittedAnswer, preferences }) {
  const db = getDb();
  const baseDiagnosis = classifyMisconception(question, answerKey, submittedAnswer);
  const enriched = await enrichDetectiveWithAI({
    question,
    studentAnswer: submittedAnswer,
    correctAnswer: answerKey.correct_answer,
    deterministicDiagnosis: baseDiagnosis,
    preferences
  });

  // Find a follow-up question in the same topic (different from current question)
  const followUp = db.prepare(`
    SELECT id FROM questions WHERE topic_id = ? AND id != ? LIMIT 1
  `).get(question.topic_id, question.id);

  const reportId = `det-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO detective_reports (
      id, student_id, question_id, topic_id, student_answer, error_type,
      case_title, possible_misconception, why_it_happened, concept_explanation,
      clues, follow_up_question_id, resolved
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    reportId,
    studentId,
    question.id,
    question.topic_id,
    String(submittedAnswer),
    enriched.errorType,
    enriched.caseTitle,
    enriched.possibleMisconception,
    enriched.whyItHappened,
    enriched.conceptExplanation,
    JSON.stringify(enriched.clues),
    followUp ? followUp.id : question.id
  );

  return db.prepare('SELECT * FROM detective_reports WHERE id = ?').get(reportId);
}

module.exports = {
  evaluateDeterministicAnswer,
  classifyMisconception,
  createDetectiveCase
};
