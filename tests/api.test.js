const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

// Use an isolated temporary test SQLite database
const TEST_DB = path.join(__dirname, 'test-learnova.db');
if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
process.env.SQLITE_DB_PATH = TEST_DB;
process.env.JWT_SECRET = 'test-secret-key';

const app = require('../backend/server');

let server;
let baseUrl;

async function reqJson(route, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  if (fs.existsSync(TEST_DB)) {
    try { fs.unlinkSync(TEST_DB); } catch {}
  }
});

test('1. Health check & unauthenticated guard', async () => {
  const health = await reqJson('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const denied = await reqJson('/dynasties');
  assert.equal(denied.status, 401);
});

test('2. Full student journey: Register -> Onboarding -> Python Dynasty -> Activity -> Detective -> Parallel Universe -> DNA -> Future Self -> Assessment', async () => {
  // Register
  const email = `student_${Date.now()}@learnova.edu`;
  const reg = await reqJson('/auth/register', {
    method: 'POST',
    body: { email, password: 'Password123!', username: 'TestRahul' }
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.data.token);
  const token = reg.data.token;

  // Update character & companion
  const charRes = await reqJson('/profile/character', {
    method: 'PUT',
    token,
    body: { username: 'RahulStar', companion_type: 'fox', companion_name: 'Cleo' }
  });
  assert.equal(charRes.status, 200);
  assert.equal(charRes.data.profile.companion_type, 'fox');

  // Update preferences & complete onboarding
  const prefRes = await reqJson('/profile/preferences', {
    method: 'PUT',
    token,
    body: { grade: '10th Grade', curriculum: 'CBSE', subjects: ['Python Programming', 'Mathematics'], complete_onboarding: true }
  });
  assert.equal(prefRes.status, 200);
  assert.equal(prefRes.data.profile.onboarding_completed, true);

  // Open Python Dynasty
  const dynRes = await reqJson('/dynasties/python-dynasty', { token });
  assert.equal(dynRes.status, 200);
  assert.ok(dynRes.data.topics.length >= 6);

  // Load Variable Valley activity & verify correct_answer is NOT leaked before submission
  const actRes = await reqJson('/activities/top-py-variables?mode=challenge', { token });
  assert.equal(actRes.status, 200);
  const q1 = actRes.data.questions.find((q) => q.id === 'q-py-var-1');
  assert.ok(q1);
  assert.equal(q1.correct_answer, undefined);

  // Submit wrong answer ("16" to print("age")) -> triggers AI Knowledge Detective & Future Self
  const wrongSub = await reqJson('/activities/submit', {
    method: 'POST',
    token,
    body: { questionId: 'q-py-var-1', answer: '16' }
  });
  assert.equal(wrongSub.status, 200);
  assert.equal(wrongSub.data.result.isCorrect, false);
  assert.ok(wrongSub.data.detectiveReport);
  assert.equal(wrongSub.data.detectiveReport.error_type, 'Variable vs String Confusion');
  assert.ok(wrongSub.data.revisionScheduled);

  // Resolve Detective Case using follow-up question (q-py-var-2 -> "16")
  const caseId = wrongSub.data.detectiveReport.id;
  const resolveRes = await reqJson(`/detective/cases/${caseId}/resolve`, {
    method: 'POST',
    token,
    body: { answer: '16', reflection: 'Quotes print literal text, no quotes print the variable!' }
  });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.data.solved, true);

  // Run Parallel Universe deterministic simulation
  const simRes = await reqJson('/parallel-universe/run', {
    method: 'POST',
    token,
    body: { simId: 'python-variables', params: { initialScore: 10, newScore: 25, useQuotes: true }, recordExploration: true }
  });
  assert.equal(simRes.status, 200);
  assert.equal(simRes.data.simulation.worldA.output, 'score');
  assert.equal(simRes.data.simulation.worldB.output, '25');

  // Ask LEARNOVA doubt + follow-up without external API key
  const askRes = await reqJson('/ask-learnova', {
    method: 'POST',
    token,
    body: { question: 'Why do we use variables in Python?', depth: 'simple', topicId: 'top-py-variables' }
  });
  assert.equal(askRes.status, 200);
  assert.ok(askRes.data.reply.content.length > 20);

  // Skip a topic -> must be labeled not_assessed
  const skipRes = await reqJson('/topics/top-py-loops/skip', { method: 'POST', token });
  assert.equal(skipRes.status, 200);
  assert.equal(skipRes.data.progress.status, 'not_assessed');

  // Check Knowledge DNA
  const dnaRes = await reqJson('/knowledge-dna', { token });
  assert.equal(dnaRes.status, 200);
  assert.ok(dnaRes.data.dna.nodes.length >= 10);

  // Check Future Self & Postpone
  const fsList = await reqJson('/future-self', { token });
  assert.equal(fsList.status, 200);
  assert.ok(fsList.data.schedules.length >= 1);
  const schedId = fsList.data.schedules[0].id;
  const postponeRes = await reqJson(`/future-self/${schedId}/postpone`, { method: 'POST', token });
  assert.equal(postponeRes.status, 200);

  // Assessment Centre start & deterministic grading
  const assStart = await reqJson('/assessments/start?type=topic&topicId=top-py-syntax', { token });
  assert.equal(assStart.status, 200);
  assert.ok(assStart.data.questions.length >= 1);

  const assSubmit = await reqJson('/assessments/submit', {
    method: 'POST',
    token,
    body: {
      assessmentType: 'topic',
      topicId: 'top-py-syntax',
      answers: [{ questionId: 'q-py-syn-1', answer: 'Hello Rahul!' }]
    }
  });
  assert.equal(assSubmit.status, 200);
  assert.equal(assSubmit.data.attempt.scorePercent, 100);
});

test('3. Demo Rahul login works out of the box', async () => {
  const demo = await reqJson('/auth/demo-login', { method: 'POST' });
  assert.equal(demo.status, 200);
  assert.equal(demo.data.profile.username, 'Rahul');
});
