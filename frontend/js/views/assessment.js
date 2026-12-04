import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';

export async function renderAssessment(container, refreshShell) {
  let stage = 'setup'; // setup | running | results
  let type = state.params?.type || 'mixed';
  let difficulty = 'all';
  let timedMode = false;
  let topicId = state.params?.topicId || '';
  let dynastyId = state.params?.dynastyId || '';

  let questions = [];
  let answers = {};
  let resultsData = null;
  let timerHandle = null;
  let secondsElapsed = 0;

  function clearTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function draw() {
    if (stage === 'setup') {
      container.innerHTML = `
        <div class="card" style="max-width:760px; margin:0 auto">
          <span class="badge badge-gold">Assessment Centre</span>
          <h1 class="font-display mt-1">Configure Your Challenge</h1>
          <p class="text-muted">All assessments use deterministic backend scoring with complete answer reviews and explanations afterwards.</p>

          <div class="cards-grid-2 mt-2">
            <div class="field">
              <label for="ass-type">Assessment Mode</label>
              <select class="select" id="ass-type">
                <option value="mixed" ${type === 'mixed' ? 'selected' : ''}>Mixed-Topic Assessment</option>
                <option value="topic" ${type === 'topic' ? 'selected' : ''}>Topic Quiz</option>
                <option value="chapter" ${type === 'chapter' ? 'selected' : ''}>Dynasty Chapter Test</option>
                <option value="boss" ${type === 'boss' ? 'selected' : ''}>Boss-Level Mastery Trial</option>
              </select>
            </div>

            <div class="field">
              <label for="ass-diff">Difficulty Level</label>
              <select class="select" id="ass-diff">
                <option value="all" ${difficulty === 'all' ? 'selected' : ''}>Adaptive Mix (All Levels)</option>
                <option value="beginner" ${difficulty === 'beginner' ? 'selected' : ''}>Beginner</option>
                <option value="intermediate" ${difficulty === 'intermediate' ? 'selected' : ''}>Intermediate</option>
                <option value="advanced" ${difficulty === 'advanced' ? 'selected' : ''}>Advanced</option>
              </select>
            </div>
          </div>

          <label style="display:flex; align-items:center; gap:0.55rem; margin-top:0.5rem; cursor:pointer">
            <input type="checkbox" id="ass-timed" ${timedMode ? 'checked' : ''} />
            <span>Enable optional focus timer (never stressful—tracks pace only)</span>
          </label>

          <div class="flex-between mt-3">
            <button type="button" class="btn btn-ghost" id="ass-back-btn">← Back</button>
            <button type="button" class="btn btn-gold" id="ass-start-btn">Start Assessment →</button>
          </div>
        </div>
      `;

      document.getElementById('ass-back-btn')?.addEventListener('click', () => navigate('dashboard'));
      document.getElementById('ass-start-btn')?.addEventListener('click', async () => {
        type = document.getElementById('ass-type').value;
        difficulty = document.getElementById('ass-diff').value;
        timedMode = document.getElementById('ass-timed').checked;
        try {
          const qs = new URLSearchParams({ type, difficulty });
          if (topicId) qs.set('topicId', topicId);
          if (dynastyId) qs.set('dynastyId', dynastyId);
          const res = await apiRequest(`/assessments/start?${qs.toString()}`);
          questions = res.questions;
          answers = {};
          secondsElapsed = 0;
          stage = 'running';
          if (timedMode) {
            clearTimer();
            timerHandle = setInterval(() => {
              secondsElapsed += 1;
              const el = document.getElementById('ass-timer-readout');
              if (el) el.textContent = `${secondsElapsed}s`;
            }, 1000);
          }
          draw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
      return;
    }

    if (stage === 'running') {
      container.innerHTML = `
        <div class="flex-between mb-2">
          <div>
            <span class="badge badge-cyan">${escapeHtml(type.toUpperCase())} Assessment · ${questions.length} Questions</span>
          </div>
          ${timedMode ? `<span class="badge badge-gold">Elapsed: <span id="ass-timer-readout">${secondsElapsed}s</span></span>` : ''}
        </div>

        ${questions.map((q, idx) => `
          <div class="card mb-2">
            <div class="flex-between mb-1">
              <span class="badge">Q${idx + 1} · ${escapeHtml(q.concept_name)}</span>
              <span class="text-muted" style="font-size:0.8rem">${escapeHtml(q.difficulty)} · ${q.max_points} pts</span>
            </div>
            <p><strong>${escapeHtml(q.prompt)}</strong></p>
            ${q.code_snippet ? `<pre class="code-block">${escapeHtml(q.code_snippet)}</pre>` : ''}

            ${q.options && q.options.length ? q.options.map((opt) => `
              <button type="button" class="option-btn ${answers[q.id] === opt ? 'selected' : ''}" data-q="${q.id}" data-val="${escapeHtml(opt)}">
                ${escapeHtml(opt)}
              </button>
            `).join('') : `
              <input class="input" data-q-inp="${q.id}" value="${escapeHtml(answers[q.id] || '')}" placeholder="Type your answer..." />
            `}
          </div>
        `).join('')}

        <div class="flex-between mt-2">
          <button type="button" class="btn btn-ghost" id="ass-cancel-btn">Cancel</button>
          <button type="button" class="btn btn-gold" id="ass-submit-btn">Submit Assessment for Grading</button>
        </div>
      `;

      container.querySelectorAll('[data-q]').forEach((b) => {
        b.addEventListener('click', () => {
          answers[b.dataset.q] = b.dataset.val;
          draw();
        });
      });
      container.querySelectorAll('[data-q-inp]').forEach((inp) => {
        inp.addEventListener('input', () => {
          answers[inp.dataset.qInp] = inp.value;
        });
      });

      document.getElementById('ass-cancel-btn')?.addEventListener('click', () => {
        clearTimer();
        stage = 'setup';
        draw();
      });

      document.getElementById('ass-submit-btn')?.addEventListener('click', async () => {
        const payload = questions.map((q) => ({ questionId: q.id, answer: answers[q.id] || '' }));
        clearTimer();
        try {
          const out = await apiRequest('/assessments/submit', {
            method: 'POST',
            body: {
              assessmentType: type,
              difficulty,
              topicId: topicId || null,
              dynastyId: dynastyId || null,
              timedSeconds: timedMode ? secondsElapsed : null,
              answers: payload
            }
          });
          resultsData = out;
          if (out.rewards) {
            state.profile.xp = out.rewards.xp;
            state.profile.crystals = out.rewards.crystals;
            state.profile.level = out.rewards.level;
            if (refreshShell) refreshShell();
          }
          stage = 'results';
          draw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
      return;
    }

    // Screen 14: Results and Feedback
    const { attempt, review } = resultsData;
    container.innerHTML = `
      <div class="card card-gold mb-2">
        <div class="flex-between">
          <div>
            <span class="badge badge-gold">Results & Breakdown</span>
            <h1 class="font-display mt-1">Score: ${attempt.scorePercent}% (${attempt.correctCount}/${attempt.totalQuestions} Correct)</h1>
          </div>
          <span class="badge badge-emerald">+${attempt.xpEarned} XP · +${attempt.crystalsEarned} Crystals</span>
        </div>

        <div class="cards-grid-2 mt-2">
          <div>
            <strong class="text-emerald">Concepts Understood:</strong>
            <p class="text-secondary">${attempt.conceptsUnderstood.length ? attempt.conceptsUnderstood.map(escapeHtml).join(', ') : 'Keep exploring to gather evidence!'}</p>
          </div>
          <div>
            <strong class="text-rose">Concepts to Revisit:</strong>
            <p class="text-secondary">${attempt.conceptsNeedingPractice.length ? attempt.conceptsNeedingPractice.map(escapeHtml).join(', ') : 'None in this set—great clarity!'}</p>
          </div>
        </div>
        <p class="text-cyan mt-1"><strong>Recommended Next Step:</strong> ${escapeHtml(attempt.suggestedNext)}</p>

        <div class="flex-gap mt-2">
          <button type="button" class="btn btn-primary btn-sm" id="res-dna-btn">Inspect Knowledge DNA</button>
          <button type="button" class="btn btn-secondary btn-sm" id="res-retake-btn">Take Another Assessment</button>
        </div>
      </div>

      <h2 class="font-display mb-2">Question-by-Question Review</h2>
      ${review.map((r, i) => `
        <div class="card mb-2" style="border-color:${r.isCorrect ? 'var(--accent-emerald)' : 'var(--accent-rose)'}">
          <div class="flex-between">
            <strong>Q${i + 1}: ${escapeHtml(r.conceptName)}</strong>
            <span class="badge ${r.isCorrect ? 'badge-emerald' : 'badge-rose'}">${r.isCorrect ? 'Correct' : 'Needs Review'} (${r.pointsEarned}/${r.maxPoints} pts)</span>
          </div>
          <p class="mt-1">${escapeHtml(r.prompt)}</p>
          <p style="font-size:0.88rem">Your answer: <code>${escapeHtml(r.submittedAnswer)}</code> · Expected: <code class="text-emerald">${escapeHtml(r.correctAnswer)}</code></p>
          <p class="text-muted" style="font-size:0.88rem">${escapeHtml(r.explanation)}</p>
        </div>
      `).join('')}
    `;

    document.getElementById('res-dna-btn')?.addEventListener('click', () => navigate('dna'));
    document.getElementById('res-retake-btn')?.addEventListener('click', () => { stage = 'setup'; draw(); });
  }

  draw();
}
