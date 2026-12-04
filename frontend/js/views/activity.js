import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';
import { setCompanionReaction } from '../components/companion.js';

export async function renderActivity(container, refreshShell) {
  const topicId = state.params?.topicId || 'top-py-variables';
  const mode = state.params?.mode || 'learn_first';
  container.innerHTML = `<div class="card">Preparing your activity...</div>`;

  try {
    const data = await apiRequest(`/activities/${topicId}?mode=${encodeURIComponent(mode)}`);
    const { topic, lesson, questions } = data;

    let qIdx = 0;
    let selectedAnswer = '';
    let showHint = false;
    let showLesson = mode === 'learn_first';
    let submissionResult = null;
    let startTime = Date.now();

    function draw() {
      const q = questions[qIdx];
      if (!q) {
        container.innerHTML = `
          <div class="card card-gold">
            <h2 class="font-display">Region Activity Complete!</h2>
            <p class="text-secondary">You explored all missions in <strong>${escapeHtml(topic.title)}</strong>.</p>
            <div class="flex-gap mt-2">
              <button type="button" class="btn btn-primary" id="done-dna-btn">View Knowledge DNA</button>
              <button type="button" class="btn btn-secondary" id="done-map-btn">Back to Dynasty Map</button>
            </div>
          </div>
        `;
        document.getElementById('done-dna-btn')?.addEventListener('click', () => navigate('dna'));
        document.getElementById('done-map-btn')?.addEventListener('click', () => navigate('dynasties'));
        return;
      }

      container.innerHTML = `
        <div class="flex-between mb-2">
          <button type="button" class="btn btn-ghost btn-sm" id="act-save-exit">← Save & Exit to Topic</button>
          <div class="flex-gap">
            <button type="button" class="btn btn-secondary btn-sm" id="toggle-lesson-btn">
              ${showLesson ? 'Hide Concept Guide' : 'Learn First Guide'}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="act-ask-btn">Ask Doubt</button>
          </div>
        </div>

        ${showLesson && lesson ? `
          <div class="card card-cyan mb-2">
            <span class="badge badge-emerald">Learn First · Guided Introduction</span>
            <h2 class="mt-1">${escapeHtml(lesson.title)}</h2>
            <p class="text-secondary">${escapeHtml(lesson.explanation_simple)}</p>
            <p class="text-muted mt-1" style="font-size:0.9rem"><strong>Real-world picture:</strong> ${escapeHtml(lesson.real_world_example)}</p>
            <pre class="code-block">${escapeHtml(lesson.worked_example)}</pre>
            <button type="button" class="btn btn-primary btn-sm" id="ready-practice-btn">Got it — Let's Try a Mission ↓</button>
          </div>
        ` : ''}

        <div class="card">
          <div class="flex-between mb-2">
            <span class="badge badge-gold">Question ${qIdx + 1} of ${questions.length} · ${escapeHtml(q.concept_name)}</span>
            <span class="badge">${escapeHtml(q.difficulty)} · ${escapeHtml(q.question_type.replace('_', ' '))}</span>
          </div>

          <div class="progress-track mb-2">
            <div class="progress-fill" style="width:${Math.round(((qIdx + (submissionResult ? 1 : 0)) / questions.length) * 100)}%"></div>
          </div>

          <h2 style="font-size:1.2rem">${escapeHtml(q.prompt)}</h2>
          ${q.code_snippet ? `<pre class="code-block">${escapeHtml(q.code_snippet)}</pre>` : ''}

          <div class="mt-2">
            ${q.options && q.options.length > 0 ? q.options.map((opt) => `
              <button type="button" class="option-btn ${selectedAnswer === opt ? 'selected' : ''}" data-opt="${escapeHtml(opt)}" ${submissionResult ? 'disabled' : ''}>
                <span>${escapeHtml(opt)}</span>
              </button>
            `).join('') : `
              <div class="field">
                <label for="free-answer-input">Your Answer</label>
                <input class="input" id="free-answer-input" value="${escapeHtml(selectedAnswer)}" placeholder="Type your answer here..." ${submissionResult ? 'disabled' : ''} />
              </div>
            `}
          </div>

          ${showHint ? `
            <div class="card mt-2" style="background:rgba(245,185,66,0.08); border-color:var(--border-gold); padding:0.85rem">
              <strong class="text-gold">Clue from ${escapeHtml(state.profile.companion_name)}:</strong>
              <p style="margin:0.25rem 0 0">${escapeHtml(q.hint)}</p>
            </div>
          ` : ''}

          ${!submissionResult ? `
            <div class="flex-between mt-3">
              <button type="button" class="btn btn-ghost btn-sm" id="hint-btn">${showHint ? 'Hint Shown' : 'Give me a clue'}</button>
              <button type="button" class="btn btn-gold" id="submit-ans-btn">Submit Answer</button>
            </div>
          ` : `
            <div class="card mt-3 ${submissionResult.result.isCorrect ? 'card-cyan' : ''}" style="border-color:${submissionResult.result.isCorrect ? 'var(--accent-emerald)' : 'var(--accent-rose)'}">
              <div class="flex-between">
                <strong style="font-size:1.05rem; color:${submissionResult.result.isCorrect ? 'var(--accent-emerald)' : 'var(--accent-rose)'}">
                  ${submissionResult.result.isCorrect ? '✓ Spot On!' : submissionResult.result.isPartial ? '◐ Almost There!' : '🔍 Mystery Detected!'}
                </strong>
                <span class="badge badge-gold">+${submissionResult.result.xpEarned} XP · +${submissionResult.result.crystalsEarned} Crystals</span>
              </div>
              <p class="mt-1">${escapeHtml(submissionResult.result.explanation)}</p>

              ${submissionResult.detectiveReport ? `
                <div class="mt-2" style="padding:0.85rem; border-radius:var(--radius-md); background:rgba(251,113,133,0.09); border:1px solid rgba(251,113,133,0.3)">
                  <strong class="text-rose">AI Knowledge Detective: ${escapeHtml(submissionResult.detectiveReport.case_title)}</strong>
                  <p class="mt-1" style="font-size:0.9rem">${escapeHtml(submissionResult.detectiveReport.possible_misconception)}</p>
                  <p class="text-muted" style="font-size:0.85rem">First Clue: ${escapeHtml(submissionResult.detectiveReport.clues[0] || '')}</p>
                  <div class="flex-gap mt-2">
                    <button type="button" class="btn btn-primary btn-sm" id="open-case-btn">Investigate Case in Detective Bureau</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="open-sim-btn">Test in Parallel Universe</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="retry-q-btn">Try Again</button>
                  </div>
                </div>
              ` : ''}

              ${submissionResult.adaptiveNext?.interestRecovery?.active ? `
                <div class="mt-2 text-gold" style="font-size:0.88rem">
                  💡 ${escapeHtml(submissionResult.adaptiveNext.interestRecovery.message)}
                </div>
              ` : ''}

              <div class="flex-between mt-3">
                <span class="text-muted" style="font-size:0.82rem">Knowledge DNA updated: ${escapeHtml(submissionResult.updatedConcept?.status || '')}</span>
                <button type="button" class="btn btn-gold" id="next-q-btn">
                  ${qIdx + 1 < questions.length ? 'Next Mission →' : 'Finish Topic →'}
                </button>
              </div>
            </div>
          `}
        </div>
      `;

      document.getElementById('act-save-exit')?.addEventListener('click', () => navigate('topic', { topicId: topic.id }));
      document.getElementById('toggle-lesson-btn')?.addEventListener('click', () => { showLesson = !showLesson; draw(); });
      document.getElementById('ready-practice-btn')?.addEventListener('click', () => { showLesson = false; draw(); });
      document.getElementById('act-ask-btn')?.addEventListener('click', () => navigate('askLearnova', { topicId: topic.id }));

      container.querySelectorAll('[data-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedAnswer = btn.dataset.opt;
          draw();
        });
      });

      const freeInput = document.getElementById('free-answer-input');
      if (freeInput) {
        freeInput.addEventListener('input', (e) => { selectedAnswer = e.target.value; });
      }

      document.getElementById('hint-btn')?.addEventListener('click', () => { showHint = true; draw(); });

      document.getElementById('submit-ans-btn')?.addEventListener('click', async () => {
        if (!selectedAnswer.trim()) {
          return showToast('Please choose or type an answer first.', 'error');
        }
        const btn = document.getElementById('submit-ans-btn');
        btn.disabled = true;
        btn.textContent = 'Checking...';
        try {
          const res = await apiRequest('/activities/submit', {
            method: 'POST',
            body: {
              questionId: q.id,
              answer: selectedAnswer,
              responseTimeMs: Date.now() - startTime
            }
          });
          submissionResult = res;
          if (res.rewards) {
            state.profile.xp = res.rewards.xp;
            state.profile.crystals = res.rewards.crystals;
            state.profile.level = res.rewards.level;
            if (refreshShell) refreshShell();
          }
          if (res.newlyUnlocked?.length) {
            for (const a of res.newlyUnlocked) showToast(`Achievement Unlocked: ${a.title}!`, 'success');
          }
          if (res.result.isCorrect) {
            setCompanionReaction(`Awesome work! You earned +${res.result.xpEarned} XP on ${q.concept_name}!`);
          } else {
            setCompanionReaction(`Ooh, a clue popped up! Open the Detective Report to uncover why.`);
          }
          draw();
        } catch (err) {
          showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Submit Answer';
        }
      });

      document.getElementById('retry-q-btn')?.addEventListener('click', () => {
        submissionResult = null;
        selectedAnswer = '';
        showHint = true;
        startTime = Date.now();
        draw();
      });
      document.getElementById('open-case-btn')?.addEventListener('click', () => navigate('detective'));
      document.getElementById('open-sim-btn')?.addEventListener('click', () => navigate('universe'));
      document.getElementById('next-q-btn')?.addEventListener('click', () => {
        qIdx += 1;
        selectedAnswer = '';
        showHint = false;
        submissionResult = null;
        startTime = Date.now();
        draw();
      });
    }

    draw();
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to load activity: ${escapeHtml(err.message)}</div>`;
  }
}
