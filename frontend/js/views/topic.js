import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';

export async function renderTopic(container) {
  const topicId = state.params?.topicId || 'top-py-variables';
  container.innerHTML = `<div class="card">Entering region...</div>`;

  try {
    const data = await apiRequest(`/topics/${topicId}`);
    const { topic, lessons, resources, progress, prerequisites, relatedTopics, recommendedMode } = data;

    const avgMastery = progress.length
      ? Math.round(progress.reduce((s, p) => s + p.mastery_score, 0) / progress.length)
      : 0;

    container.innerHTML = `
      <div class="flex-between mb-2">
        <button type="button" class="btn btn-ghost btn-sm" id="back-dynasty-btn">← Back to ${escapeHtml(topic.dynasty_title)}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="skip-topic-btn">Skip for Now (Mark Not Assessed)</button>
      </div>

      <div class="card card-cyan">
        <div class="flex-between">
          <span class="badge badge-cyan">${escapeHtml(topic.dynasty_title)} · ${escapeHtml(topic.region_name)}</span>
          <span class="badge badge-gold">${topic.estimated_minutes} min · ${topic.difficulty}</span>
        </div>
        <h1 class="font-display mt-1">${escapeHtml(topic.title)}</h1>
        <p class="text-secondary">${escapeHtml(topic.summary)}</p>

        <div class="mt-2" style="max-width:420px">
          <div class="flex-between" style="font-size:0.84rem">
            <span>Current Evidence Progress</span>
            <strong>${progress.length ? `${avgMastery}%` : 'Not explored yet'}</strong>
          </div>
          <div class="progress-track mt-1">
            <div class="progress-fill" style="width:${avgMastery}%"></div>
          </div>
        </div>

        <h3 class="mt-3">Learning Objectives</h3>
        <ul style="margin:0.4rem 0 0 1.2rem; color:var(--text-secondary)">
          ${topic.objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}
        </ul>

        ${prerequisites.length ? `
          <div class="mt-2" style="font-size:0.85rem; color:var(--text-muted)">
            Helpful background: ${prerequisites.map((p) => `<button type="button" class="btn btn-ghost btn-sm" data-goto-topic="${p.id}">${escapeHtml(p.region_name)}</button>`).join(' ')}
          </div>
        ` : ''}
      </div>

      <!-- Screen 8: Learning Mode Selection (Learn First vs Practice First) -->
      <h2 class="font-display mt-3 mb-2">Choose Your Learning Path</h2>
      <p class="text-muted mb-2" style="font-size:0.9rem">
        ${recommendedMode === 'learn_first' ? 'Suggested: Start with Learn First if this is new—or jump straight into any mode!' : recommendedMode === 'detective' ? 'Suggested: Try Detective Mode or Parallel Universe to clear up tricky parts!' : 'Suggested: Challenge Mode fits your progress—switch paths anytime!'}
      </p>

      <div class="cards-grid">
        <article class="card ${recommendedMode === 'learn_first' ? 'card-gold' : ''}">
          <span class="badge badge-emerald">Path A · I'm New to This!</span>
          <h3 class="mt-1">Learn First Mode</h3>
          <p class="text-muted" style="font-size:0.86rem">Simple explanation, real-world analogy, worked example, and a quick understanding check.</p>
          <button type="button" class="btn btn-primary btn-sm mt-2" data-start-mode="learn_first">Start Learn First</button>
        </article>

        <article class="card ${recommendedMode === 'challenge' ? 'card-gold' : ''}">
          <span class="badge badge-cyan">Path B · I Know Basics!</span>
          <h3 class="mt-1">Challenge Mode</h3>
          <p class="text-muted" style="font-size:0.86rem">Interactive multi-format missions with hints, instant feedback, and adaptive difficulty.</p>
          <button type="button" class="btn btn-gold btn-sm mt-2" data-start-mode="challenge">Start Challenge</button>
        </article>

        <article class="card ${recommendedMode === 'detective' ? 'card-gold' : ''}">
          <span class="badge badge-rose">Investigate Clues</span>
          <h3 class="mt-1">Detective Mode</h3>
          <p class="text-muted" style="font-size:0.86rem">Spot hidden thinking traps and solve mystery cases from your practice.</p>
          <button type="button" class="btn btn-secondary btn-sm mt-2" id="go-detective-btn">Open Detective Bureau</button>
        </article>

        <article class="card">
          <span class="badge badge-violet">What-If Lab</span>
          <h3 class="mt-1">Explore Mode (Parallel Universe)</h3>
          <p class="text-muted" style="font-size:0.86rem">Experiment with World A vs World B live interactive simulations.</p>
          <button type="button" class="btn btn-secondary btn-sm mt-2" id="go-universe-btn">Open Parallel Universe</button>
        </article>
      </div>

      <!-- Resources & Related Topics -->
      <div class="cards-grid-2 mt-3">
        <div class="card">
          <h3>Verified Learning Resources</h3>
          ${resources.length === 0 ? '<p class="text-muted" style="font-size:0.88rem">Use the built-in lesson guide in Learn First Mode or Ask LEARNOVA anytime.</p>' : resources.map((r) => `
            <div style="padding:0.7rem 0; border-bottom:1px solid var(--border-subtle)">
              <div class="flex-between">
                <strong>${escapeHtml(r.title)}</strong>
                <button type="button" class="btn btn-ghost btn-sm" data-save-res="${r.id}">${r.saved ? '★ Saved' : '☆ Save'}</button>
              </div>
              <div class="text-muted" style="font-size:0.82rem">${escapeHtml(r.source_name)} · ${escapeHtml(r.summary)}</div>
              ${r.url ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" style="font-size:0.82rem">Open Reference ↗</a>` : ''}
            </div>
          `).join('')}
        </div>

        <div class="card">
          <h3>Related Regions & Quick Actions</h3>
          <div class="flex-gap mt-1">
            ${relatedTopics.map((rt) => `<button type="button" class="btn btn-secondary btn-sm" data-goto-topic="${rt.id}">${escapeHtml(rt.region_name)}</button>`).join('')}
          </div>
          <div class="flex-gap mt-2">
            <button type="button" class="btn btn-primary btn-sm" id="topic-quiz-btn">Take Topic Assessment</button>
            <button type="button" class="btn btn-ghost btn-sm" id="topic-doubt-btn">Ask Doubt About ${escapeHtml(topic.region_name)}</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('back-dynasty-btn')?.addEventListener('click', () => navigate('dynasties', { dynastyId: topic.dynasty_slug }));
    document.getElementById('skip-topic-btn')?.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/topics/${topic.id}/skip`, { method: 'POST' });
        showToast(res.message, 'info');
        navigate('dynasties', { dynastyId: topic.dynasty_slug });
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    container.querySelectorAll('[data-start-mode]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('activity', { topicId: topic.id, mode: btn.dataset.startMode }));
    });
    container.querySelectorAll('[data-goto-topic]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('topic', { topicId: btn.dataset.gotoTopic }));
    });
    container.querySelectorAll('[data-save-res]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await apiRequest(`/resources/${btn.dataset.saveRes}/toggle-save`, { method: 'POST' });
          btn.textContent = res.saved ? '★ Saved' : '☆ Save';
          showToast(res.saved ? 'Resource saved to My Journey!' : 'Removed from saved resources.', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    document.getElementById('go-detective-btn')?.addEventListener('click', () => navigate('detective'));
    document.getElementById('go-universe-btn')?.addEventListener('click', () => navigate('universe'));
    document.getElementById('topic-quiz-btn')?.addEventListener('click', () => navigate('assessment', { topicId: topic.id, type: 'topic' }));
    document.getElementById('topic-doubt-btn')?.addEventListener('click', () => navigate('askLearnova', { topicId: topic.id }));
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to open topic: ${escapeHtml(err.message)}</div>`;
  }
}
