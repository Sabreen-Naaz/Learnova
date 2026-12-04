import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';
import { setCompanionReaction } from '../components/companion.js';

export async function renderDetective(container, refreshShell) {
  container.innerHTML = `<div class="card">Opening Knowledge Detective Bureau...</div>`;

  try {
    const res = await apiRequest('/detective/cases');
    const cases = res.cases;
    let activeIdx = 0;
    let revealedClues = new Set();
    let selectedFollowUp = '';

    function draw() {
      if (cases.length === 0) {
        container.innerHTML = `
          <div class="card card-cyan">
            <h1 class="font-display">AI Knowledge Detective</h1>
            <p class="text-secondary mt-1">No active mysteries right now! Whenever you encounter a tricky question in any Dynasty, the Detective creates an investigation here so you can uncover the hidden thinking trap.</p>
            <button type="button" class="btn btn-primary mt-2" id="det-go-dyn">Explore Python Dynasty</button>
          </div>
        `;
        document.getElementById('det-go-dyn')?.addEventListener('click', () => navigate('dynasties'));
        return;
      }

      const c = cases[activeIdx] || cases[0];
      const fq = c.followUpQuestion;

      container.innerHTML = `
        <div class="flex-between mb-2">
          <div>
            <span class="badge badge-rose">Signature Feature 01 · Investigation Dossier</span>
            <h1 class="font-display mt-1">AI Knowledge Detective</h1>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="det-ask-btn">Ask LEARNOVA About This</button>
        </div>

        <div class="flex-gap mb-2">
          ${cases.map((cs, i) => `
            <button type="button" class="btn btn-sm ${i === activeIdx ? 'btn-gold' : 'btn-secondary'}" data-case-idx="${i}">
              ${cs.resolved ? '✓ ' : '🔍 '}${escapeHtml(cs.case_title)}
            </button>
          `).join('')}
        </div>

        <div class="cards-grid-2">
          <div class="card card-cyan">
            <div class="flex-between">
              <span class="badge ${c.resolved ? 'badge-emerald' : 'badge-rose'}">${c.resolved ? 'Case Solved' : 'Active Mystery'}</span>
              <span class="badge">${escapeHtml(c.error_type)}</span>
            </div>
            <h2 class="font-display mt-1">${escapeHtml(c.case_title)}</h2>
            <p class="text-muted" style="font-size:0.86rem">Topic: ${escapeHtml(c.topic_title)} · Concept: ${escapeHtml(c.concept_name)}</p>

            <div class="card mt-2" style="background:rgba(7,11,20,0.7); padding:0.9rem">
              <div class="text-muted" style="font-size:0.8rem">Original Question</div>
              <p style="margin:0.25rem 0"><strong>${escapeHtml(c.question_prompt)}</strong></p>
              ${c.question_code ? `<pre class="code-block">${escapeHtml(c.question_code)}</pre>` : ''}
              <div class="text-rose" style="font-size:0.88rem">Your previous answer: <code>${escapeHtml(c.student_answer)}</code></div>
            </div>

            <div class="mt-2">
              <h3 class="text-gold">Possible Thinking Slip</h3>
              <p class="text-secondary">${escapeHtml(c.possible_misconception)}</p>
              <p class="text-muted" style="font-size:0.9rem">${escapeHtml(c.why_it_happened)}</p>
            </div>

            <div class="mt-2">
              <h3>Progressive Clues</h3>
              ${c.clues.map((clue, idx) => `
                <div style="margin-top:0.5rem">
                  ${revealedClues.has(`${c.id}-${idx}`) || c.resolved ? `
                    <div class="card" style="padding:0.7rem; border-color:var(--border-gold); background:rgba(245,185,66,0.08)">
                      ${escapeHtml(clue)}
                    </div>
                  ` : `
                    <button type="button" class="btn btn-ghost btn-sm" data-reveal-clue="${idx}">Reveal Clue ${idx + 1}</button>
                  `}
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card">
            <span class="badge badge-gold">Solve the Mystery</span>
            <h3 class="mt-1">Follow-Up Detective Mission</h3>
            ${c.resolved ? `
              <div class="card mt-2" style="border-color:var(--accent-emerald); background:rgba(16,185,129,0.08)">
                <strong class="text-emerald">✓ Case Closed!</strong>
                <p class="mt-1">${escapeHtml(c.concept_explanation)}</p>
                ${c.student_reflection ? `<p class="text-muted" style="font-size:0.86rem">Your note: "${escapeHtml(c.student_reflection)}"</p>` : ''}
              </div>
              <button type="button" class="btn btn-primary mt-2" id="det-open-sim">Explore in Parallel Universe →</button>
            ` : fq ? `
              <p class="text-secondary mt-1">${escapeHtml(fq.prompt)}</p>
              ${fq.code_snippet ? `<pre class="code-block">${escapeHtml(fq.code_snippet)}</pre>` : ''}

              <div class="mt-2">
                ${fq.options && fq.options.length ? fq.options.map((opt) => `
                  <button type="button" class="option-btn ${selectedFollowUp === opt ? 'selected' : ''}" data-fq-opt="${escapeHtml(opt)}">
                    ${escapeHtml(opt)}
                  </button>
                `).join('') : `
                  <div class="field">
                    <label for="fq-input">Your Corrected Answer</label>
                    <input class="input" id="fq-input" value="${escapeHtml(selectedFollowUp)}" placeholder="Type your answer..." />
                  </div>
                `}
              </div>

              <div class="field mt-2">
                <label for="det-reflection">Explain what changed in one short sentence (optional)</label>
                <input class="input" id="det-reflection" placeholder="e.g., Removing quotes lets Python print the variable value!" />
              </div>

              <button type="button" class="btn btn-gold" id="solve-case-btn">Solve & Close Case (+35 XP)</button>
            ` : ''}
          </div>
        </div>
      `;

      document.getElementById('det-ask-btn')?.addEventListener('click', () => navigate('askLearnova', { topicId: c.topic_id }));
      document.getElementById('det-open-sim')?.addEventListener('click', () => navigate('universe'));

      container.querySelectorAll('[data-case-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          activeIdx = Number(b.dataset.caseIdx);
          selectedFollowUp = '';
          draw();
        });
      });

      container.querySelectorAll('[data-reveal-clue]').forEach((b) => {
        b.addEventListener('click', () => {
          revealedClues.add(`${c.id}-${b.dataset.revealClue}`);
          draw();
        });
      });

      container.querySelectorAll('[data-fq-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          selectedFollowUp = b.dataset.fqOpt;
          draw();
        });
      });

      const fqInput = document.getElementById('fq-input');
      if (fqInput) fqInput.addEventListener('input', (e) => { selectedFollowUp = e.target.value; });

      document.getElementById('solve-case-btn')?.addEventListener('click', async () => {
        if (!selectedFollowUp.trim()) return showToast('Choose or enter your answer first!', 'error');
        const reflection = document.getElementById('det-reflection')?.value || '';
        try {
          const out = await apiRequest(`/detective/cases/${c.id}/resolve`, {
            method: 'POST',
            body: { answer: selectedFollowUp, reflection }
          });
          if (!out.solved) {
            showToast(out.feedback, 'info');
            revealedClues.add(`${c.id}-0`);
            draw();
            return;
          }
          c.resolved = true;
          c.student_reflection = reflection;
          if (out.rewards) {
            state.profile.xp = out.rewards.xp;
            state.profile.crystals = out.rewards.crystals;
            state.profile.level = out.rewards.level;
            if (refreshShell) refreshShell();
          }
          showToast('Mystery Solved! +35 XP & +15 Crystals!', 'success');
          setCompanionReaction('Brilliant detective work! Your Knowledge DNA just grew stronger.');
          draw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    draw();
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to load Detective cases: ${escapeHtml(err.message)}</div>`;
  }
}
