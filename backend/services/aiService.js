const OpenAI = require('openai');
const config = require('../config/env');

let client = null;
function getOpenAIClient() {
  if (!config.openAiApiKey) return null;
  if (!client) {
    client = new OpenAI({ apiKey: config.openAiApiKey });
  }
  return client;
}

const CONCEPT_LIBRARY = [
  {
    keywords: ['variable', 'age', 'score', 'coins', 'assign', '='],
    concept: 'Python Variables',
    simple: 'A variable is like a labeled storage box in memory. When you write `age = 16`, Python stores `16` inside the box named `age`. Writing `print(age)` opens the box (`16`), whereas `print("age")` prints the literal word `age`.',
    realWorld: 'Think of a scoreboard labeled `coins` during a game: when you collect 20 more coins (`coins = coins + 20`), you erase the old number and write the new total in the same box.',
    code: 'coins = 50\ncoins = coins + 20\nprint(coins)  # Outputs: 70',
    lineByLine: [
      'Line 1: Creates box `coins` and puts `50` inside.',
      'Line 2: Reads `50`, adds `20` (= `70`), and updates `coins` to `70`.',
      'Line 3: Prints the current value inside `coins`, which is `70`.'
    ],
    practicePrompt: 'Try predicting: if `x = 10` and then `x = 25`, what does `print(x)` display?'
  },
  {
    keywords: ['loop', 'for', 'while', 'range', 'repeat', 'iteration'],
    concept: 'Loops & range()',
    simple: 'A loop repeats a block of indented steps automatically. In Python, `for i in range(n):` starts at `0` and stops right before `n`.',
    realWorld: 'Imagine watering 5 plants numbered 0, 1, 2, 3, and 4—you repeat the same watering step 5 times without writing 5 separate instructions.',
    code: 'for step in range(3):\n    print("Step", step)\n# Outputs: Step 0, Step 1, Step 2',
    lineByLine: [
      'Line 1: `range(3)` generates `0, 1, 2` one at a time into `step`.',
      'Line 2: Indented line runs once for each value of `step`.'
    ],
    practicePrompt: 'Want to try a quick loop check? What numbers does `range(1, 4)` produce?'
  },
  {
    keywords: ['if', 'else', 'elif', 'condition', '==', 'decision'],
    concept: 'Conditionals (if / elif / else)',
    simple: 'Conditionals let your code choose between paths. Python checks `if` first; if False, it checks `elif`; otherwise it runs `else`. Always use `==` (two equals signs) to compare values!',
    realWorld: 'Like a kingdom gatekeeper checking your pass: if level >= 10 open the Gold Gate, elif level >= 5 open the Silver Gate, else guide to Training Bridge.',
    code: 'level = 8\nif level >= 5:\n    print("Enter Gate")',
    lineByLine: [
      'Line 1: Stores `8` in `level`.',
      'Line 2: Checks whether `8 >= 5` (True).',
      'Line 3: Since True, prints `Enter Gate`.'
    ],
    practicePrompt: 'Quick check: why do we write `if key == "gold":` instead of `if key = "gold":`?'
  },
  {
    keywords: ['function', 'def', 'return', 'parameter'],
    concept: 'Functions & return',
    simple: 'A function bundles reusable steps with `def`. Inputs go inside `()` as parameters, and `return` sends the computed value back to the caller.',
    realWorld: 'A recipe card: pass in ingredients (parameters), follow the steps, and `return` the finished dish.',
    code: 'def add_bonus(xp):\n    return xp + 10\n\nprint(add_bonus(30))  # 40',
    lineByLine: [
      'Line 1: Defines `add_bonus` expecting one input `xp`.',
      'Line 2: Computes `xp + 10` and hands it back.',
      'Line 4: Calls `add_bonus(30)` and prints `40`.'
    ],
    practicePrompt: 'If a function prints a value instead of using `return`, what value does the caller receive?'
  },
  {
    keywords: ['fraction', 'denominator', 'numerator', 'ratio', 'algebra', '2(x+3)', 'distribut', 'equation'],
    concept: 'Fractions & Algebra Foundations',
    simple: 'In fractions, denominators describe the size of each piece, so pieces must be resized to a common denominator before adding. In algebra, `a(b + c)` multiplies `a` by BOTH `b` and `c`.',
    realWorld: 'Ordering 2 combo packs that each contain 1 sandwich and 3 apples gives 2 sandwiches AND 6 apples (`2(x + 3) = 2x + 6`), not `2x + 3`!',
    code: '1/2 + 1/3 = 3/6 + 2/6 = 5/6\n2(x + 3) = 2*x + 2*3 = 2x + 6',
    lineByLine: [
      'Step 1: Match denominators before adding fractions.',
      'Step 2: Distribute outer multiplier across every term inside parentheses.'
    ],
    practicePrompt: 'Want to test this? What does `3(x + 4)` expand to?'
  },
  {
    keywords: ['speed', 'distance', 'time', 'force', 'mass', 'acceleration', 'newton', 'gravity', 'physics'],
    concept: 'Motion, Speed & Force',
    simple: 'Speed measures distance traveled per unit time (`Speed = Distance ÷ Time`). Force connects mass and acceleration (`F = m × a`).',
    realWorld: 'If you ride 60 km in 2 hours, your average speed is 30 km/h. Pushing an empty cart takes less force than pushing a heavy one for the same acceleration.',
    code: 'Speed = Distance / Time\nForce = Mass * Acceleration',
    lineByLine: [
      'Step 1: Check units match (km with hours, or meters with seconds).',
      'Step 2: Plug known values into the formula and verify direction/units.'
    ],
    practicePrompt: 'Try it: if a rover moves 100 m in 5 seconds, what is its speed?'
  },
  {
    keywords: ['ph', 'acid', 'base', 'atom', 'proton', 'electron', 'chemistry'],
    concept: 'Atoms & pH Scale',
    simple: 'An element’s atomic number equals its protons. On the pH scale (0–14), values below 7 are acidic, 7 is neutral, and above 7 are basic.',
    realWorld: 'Lemon juice (~pH 2) is acidic, pure water (pH 7) is neutral, and baking soda solution (~pH 9) is basic.',
    code: 'pH < 7  -> Acidic\npH == 7 -> Neutral\npH > 7  -> Basic',
    lineByLine: [
      'Step 1: Compare the pH number against 7.',
      'Step 2: Moving closer to 7 represents neutralization.'
    ],
    practicePrompt: 'If you mix an acid (pH 3) with a strong base, does the pH move up toward 7 or down toward 0?'
  }
];

function matchLocalTopic(question, topicContext) {
  const haystack = `${question || ''} ${topicContext || ''}`.toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const entry of CONCEPT_LIBRARY) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (haystack.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  return best;
}

function formatLocalDoubtResponse({ question, depth = 'simple', preferences, topic, history = [] }) {
  const grade = preferences?.grade || '9th Grade';
  const curriculum = preferences?.curriculum || 'CBSE';
  const match = matchLocalTopic(question, topic?.title || topic?.summary || '');

  const isFollowUp = history.length > 0 && /why|example|simpler|explain again|step|don't get|confused|how/i.test(question);

  if (!match) {
    return {
      mode: 'built_in_tutor',
      uncertaintyNotice: 'Running with LEARNOVA’s built-in curriculum tutor (connect an OpenAI API key in .env for open-ended generative dialogue).',
      answer: [
        `Let’s explore your question at a **${grade} (${curriculum})** level.`,
        topic
          ? `Right now you’re in **${topic.title}**: ${topic.summary}`
          : 'You can ask about Python basics, variables, loops, functions, fractions, algebra, physics motion/forces, or chemistry atoms & pH.',
        'Could you share the exact line of code, equation, or step where you feel stuck? I will break it down line by line without rushing!'
      ].join('\n\n'),
      followUpPrompt: 'Would you like a simpler real-world analogy or a quick 1-question check?'
    };
  }

  const sections = [];
  if (isFollowUp) {
    sections.push(`Great follow-up question! Let’s zoom into **${match.concept}** with a fresh angle.`);
  } else {
    sections.push(`Here is a **${depth.replace('_', ' ')}** explanation tailored for **${grade} (${curriculum})** on **${match.concept}**:`);
  }

  if (depth === 'simple') {
    sections.push(`**Core Idea:** ${match.simple}`);
    sections.push(`**Real-World Picture:** ${match.realWorld}`);
  } else if (depth === 'step_by_step') {
    sections.push(`**Step-by-Step Breakdown:**\n${match.lineByLine.map((s) => `- ${s}`).join('\n')}`);
    sections.push(`**Example:**\n\`\`\`\n${match.code}\n\`\`\``);
  } else if (depth === 'example_based') {
    sections.push(`**Real-World Analogy:** ${match.realWorld}`);
    sections.push(`**Worked Example:**\n\`\`\`\n${match.code}\n\`\`\``);
  } else {
    sections.push(`**Concept Explanation:** ${match.simple}`);
    sections.push(`**Real-World Connection:** ${match.realWorld}`);
    sections.push(`**Example:**\n\`\`\`\n${match.code}\n\`\`\``);
    sections.push(`**Line by Line:**\n${match.lineByLine.map((s) => `- ${s}`).join('\n')}`);
  }

  sections.push(`**Try this next:** ${match.practicePrompt}`);

  return {
    mode: 'built_in_tutor',
    answer: sections.join('\n\n'),
    followUpPrompt: match.practicePrompt
  };
}

async function askLearnovaTutor({ question, depth = 'simple', preferences, topic, history = [] }) {
  const openai = getOpenAIClient();
  if (!openai) {
    return formatLocalDoubtResponse({ question, depth, preferences, topic, history });
  }

  try {
    const grade = preferences?.grade || '9th Grade';
    const curriculum = preferences?.curriculum || 'CBSE';
    const recentTurns = history.slice(-6).map((m) => `${m.role === 'user' ? 'Student' : 'LEARNOVA'}: ${m.content}`).join('\n');

    const instructions = [
      'You are LEARNOVA, a warm, encouraging, crystal-clear AI learning companion for school and college students.',
      `Student level: ${grade}, Curriculum: ${curriculum}. Preferred depth: ${depth}.`,
      topic ? `Current topic: ${topic.title} — ${topic.summary}` : '',
      'Rules:',
      '1. Never invent citations, textbook page numbers, or unverified facts. If uncertain, say so honestly.',
      '2. Explain simply first, use a familiar real-world example, and explain code or math step-by-step.',
      '3. Encourage independent thinking and end with an offer to try a quick practice check.',
      '4. Keep content strictly safe, respectful, and age-appropriate.'
    ].filter(Boolean).join('\n');

    const input = recentTurns
      ? `Recent conversation:\n${recentTurns}\n\nStudent's new doubt: ${question}`
      : question;

    const response = await openai.responses.create({
      model: config.openAiModel,
      instructions,
      input
    });

    const text = (response.output_text || '').trim();
    if (!text) {
      return formatLocalDoubtResponse({ question, depth, preferences, topic, history });
    }
    return {
      mode: 'openai',
      answer: text,
      followUpPrompt: 'Would you like a simpler version or a practice question?'
    };
  } catch (err) {
    const fallback = formatLocalDoubtResponse({ question, depth, preferences, topic, history });
    fallback.aiFallbackReason = 'Live AI service temporarily unavailable; responded using built-in curriculum tutor.';
    return fallback;
  }
}

async function enrichDetectiveWithAI({ question, studentAnswer, correctAnswer, deterministicDiagnosis, preferences }) {
  const openai = getOpenAIClient();
  if (!openai) {
    return {
      mode: 'deterministic_detective',
      ...deterministicDiagnosis
    };
  }

  try {
    const response = await openai.responses.create({
      model: config.openAiModel,
      instructions: `You are LEARNOVA AI Knowledge Detective for a ${preferences?.grade || '9th Grade'} student. Never claim certainty about what the student was thinking—use gentle phrases like "You may be mixing up...". Return valid JSON with keys: caseTitle, possibleMisconception, whyItHappened, conceptExplanation, clues (array of 2 progressive string clues).`,
      input: JSON.stringify({
        question: question.prompt,
        code: question.code_snippet,
        studentAnswer,
        expectedAnswer: correctAnswer,
        initialErrorType: deterministicDiagnosis.errorType
      })
    });
    const raw = (response.output_text || '').trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Non-JSON detective output');
    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.possibleMisconception || !Array.isArray(parsed.clues)) {
      throw new Error('Incomplete detective JSON');
    }
    return {
      mode: 'openai_detective',
      errorType: deterministicDiagnosis.errorType,
      caseTitle: String(parsed.caseTitle || deterministicDiagnosis.caseTitle).slice(0, 120),
      possibleMisconception: String(parsed.possibleMisconception).slice(0, 400),
      whyItHappened: String(parsed.whyItHappened || deterministicDiagnosis.whyItHappened).slice(0, 500),
      conceptExplanation: String(parsed.conceptExplanation || deterministicDiagnosis.conceptExplanation).slice(0, 600),
      clues: parsed.clues.slice(0, 3).map((c) => String(c))
    };
  } catch {
    return {
      mode: 'deterministic_detective',
      ...deterministicDiagnosis
    };
  }
}

module.exports = { askLearnovaTutor, enrichDetectiveWithAI };
