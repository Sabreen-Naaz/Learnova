import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';
import { setCompanionReaction } from '../components/companion.js';

export async function renderFutureSelf(container, refreshShell) {
  container.innerHTML = `<div class="card">Opening messages from your Future Self...</div>`;

  try {
    let { schedules } = await apiRequest('/future-self');
    let answers = {};
    let feedbacks = {};

    function draw() {
      const pending = schedules.filter((s) => s.status !== 'completed');
      const completed = schedules.filter((s) => s.status === 'completed');

      container.innerHTML = `
        <div class="card mb-2" style="background:linear-gradient(90deg, rgba(8,13,26,0.92), rgba(8,13,26,0.6)), url('/assets/images/magic-tome.jpg') center/cover">
          <span class="badge badge-violet">Signature Feature 04 · Spaced Revision</span>
          <h1 class="font-display mt-1">Message From Your Future Self</h1>
          <p class="text-secondary" style="max-width:650px">
            "Remember the mystery you solved earlier? Let’s see whether you can use that knowledge in a fresh scenario. Postpone anytime—zero guilt, zero penalty."
          </p>
        </div>

        ${pending.length === 0 ? `
          <div class="card card-cyan">
            <h3>All Revision Challenges Caught Up!</h3>
            <p class="text-muted">As you practice new regions or solve Detective cases, Future Self schedules fresh check-ins here to keep concepts sharp.</p>
            <button type="button" class="btn btn-primary btn-sm mt-1" id="fs-explore-btn">Explore Dynasties</button>
          </div>
        ` : pending.map((s) => {
          const q = s.question;
          const fb = feedbacks[s.id];
          return `
            <article class="card mb-2 ${s.status === 'pending' ? 'card-gold' : ''}">
              <div class="flex-between">
                <span class="badge ${s.status === 'pending' ? 'badge-gold' : 'badge'}">
                  ${s.status === 'pending' ? 'Due Now' : 'Postponed (Optional)'} · ${escapeHtml(s.topic_title)}
                </span>
                <span class="text-muted" style="font-size:0.82rem">Concept: ${escapeHtml(s.concept_name)}</span>
              </div>
              <p class="mt-1 text-secondary">${escapeHtml(s.reason)}</p>

              ${q ? `
                <div class="card mt-2" style="background:rgba(7,11,20,0.65)">
                  <p><strong>${escapeHtml(q.prompt)}</strong></p>
                  ${q.code_snippet ? `<pre class="code-block">${escapeHtml(q.code_snippet)}</pre>` : ''}

                  ${q.options && q.options.length ? q.options.map((opt) => `
                    <button type="button" class="option-btn ${answers[s.id] === opt ? 'selected' : ''}" data-fs-opt="${s.id}" data-val="${escapeHtml(opt)}">
                      ${escapeHtml(opt)}
                    </button>
                  `).join('') : `
                    <div class="field">
                      <label for="fs-in-${s.id}">Your Answer</label>
                      <input class="input" id="fs-in-${s.id}" data-fs-input="${s.id}" value="${escapeHtml(answers[s.id] || '')}" placeholder="Enter answer..." />
                    </div>
                  `}

                  ${fb ? `<p class="mt-1 ${fb.isCorrect ? 'text-emerald' : 'text-gold'}">${escapeHtml(fb.message)}</p>` : ''}

                  <div class="flex-between mt-2">
                    <button type="button" class="btn btn-ghost btn-sm" data-fs-postpone="${s.id}">Postpone for Later (No Guilt)</button>
                    <button type="button" class="btn btn-gold btn-sm" data-fs-submit="${s.id}" data-qid="${q.id}">Submit Challenge (+30 XP)</button>
                  </div>
                </div>
              ` : ''}
            </article>
          `;
        }).join('')}

        ${completed.length ? `
          <h3 class="font-display mt-3 mb-2">Completed Future Self Check-ins</h3>
          <div class="cards-grid">
            ${completed.map((c) => `
              <div class="card">
                <span class="badge badge-emerald">✓ Strengthened</span>
                <h4 class="mt-1">${escapeHtml(c.concept_name)}</h4>
                <p class="text-muted" style="font-size:0.84rem">${escapeHtml(c.topic_title)} · Next review interval: ${c.interval_days} days</p>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;

      document.getElementById('fs-explore-btn')?.addEventListener('click', () => navigate('dynasties'));

      container.querySelectorAll('[data-fs-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          answers[b.dataset.fsOpt] = b.dataset.val;
          draw();
        });
      });

      container.querySelectorAll('[data-fs-input]').forEach((inp) => {
        inp.addEventListener('input', () => {
          answers[inp.dataset.fsInput] = inp.value;
        });
      });

      container.querySelectorAll('[data-fs-postpone]').forEach((b) => {
        b.addEventListener('click', async () => {
          try {
            const out = await apiRequest(`/future-self/${b.dataset.fsPostpone}/postpone`, { method: 'POST' });
            showToast(out.message, 'info');
            const refreshed = await apiRequest('/future-self');
            schedules = refreshed.schedules;
            draw();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('[data-fs-submit]').forEach((b) => {
        b.addEventListener('click', async () => {
          const sid = b.dataset.fsSubmit;
          const qid = b.dataset.qid;
          const ans = (answers[sid] || '').trim();
          if (!ans) return showToast('Please choose or enter an answer.', 'error');
          try {
            const out = await apiRequest(`/future-self/${sid}/submit`, {
              method: 'POST',
              body: { questionId: qid, answer: ans }
            });
            if (out.isCorrect) {
              if (out.rewards) {
                state.profile.xp = out.rewards.xp;
                state.profile.crystals = out.rewards.crystals;
                state.profile.level = out.rewards.level;
                if (refreshShell) refreshShell();
              }
              showToast('Future Self challenge mastered! +30 XP', 'success');
              setCompanionReaction('Your future self is cheering! That concept really stuck!');
              const refreshed = await apiRequest('/future-self');
              schedules = refreshed.schedules;
            } else {
              feedbacks[sid] = { isCorrect: false, message: out.explanation };
            }
            draw();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    }

    draw();
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to load Future Self: ${escapeHtml(err.message)}</div>`;
  }
}
