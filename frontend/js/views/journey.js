import { apiRequest } from '../api.js';
import { navigate, escapeHtml } from '../state.js';

export async function renderJourney(container) {
  container.innerHTML = `<div class="card">Loading your learning story...</div>`;

  try {
    const j = await apiRequest('/journey');

    container.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <span class="badge badge-gold">Your Learning Story</span>
          <h1 class="font-display mt-1">My Journey</h1>
          <p class="text-muted">Every milestone, solved mystery, assessment review, and saved resource in one place.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="j-dna-btn">Open Knowledge DNA</button>
      </div>

      <div class="cards-grid mb-2">
        <div class="card card-cyan">
          <div class="text-muted" style="font-size:0.82rem">Missions Solved</div>
          <h2 class="font-display text-cyan">${j.stats.totalCorrect}</h2>
        </div>
        <div class="card">
          <div class="text-muted" style="font-size:0.82rem">Open Detective Mysteries</div>
          <h2 class="font-display text-rose">${j.stats.openDetectiveCases}</h2>
        </div>
        <div class="card card-gold">
          <div class="text-muted" style="font-size:0.82rem">Pending Future Self Revisions</div>
          <h2 class="font-display text-gold">${j.stats.pendingRevisionsCount}</h2>
        </div>
      </div>

      <div class="cards-grid-2">
        <div class="card">
          <h3>Achievements & Badges</h3>
          <div class="mt-2">
            ${j.achievements.map((a) => `
              <div style="display:flex; align-items:center; justify-content:space-between; padding:0.65rem 0; border-bottom:1px solid var(--border-subtle); opacity:${a.unlocked ? 1 : 0.45}">
                <div>
                  <strong>${a.unlocked ? '🏆 ' : '🔒 '}${escapeHtml(a.title)}</strong>
                  <div class="text-muted" style="font-size:0.82rem">${escapeHtml(a.description)}</div>
                </div>
                <span class="badge ${a.unlocked ? 'badge-gold' : ''}">+${a.xp_reward} XP</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3>Recent Learning Activity</h3>
          ${j.history.length === 0 ? '<p class="text-muted mt-1">Start a Dynasty mission to begin recording your timeline!</p>' : j.history.slice(0, 10).map((h) => `
            <div style="padding:0.55rem 0; border-bottom:1px solid var(--border-subtle); font-size:0.88rem">
              <div class="flex-between">
                <strong>${escapeHtml(h.title)}</strong>
                ${h.xp_delta ? `<span class="text-gold">+${h.xp_delta} XP</span>` : ''}
              </div>
              <div class="text-muted" style="font-size:0.76rem">${escapeHtml(h.created_at)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="cards-grid-2 mt-2">
        <div class="card">
          <h3>Assessment History</h3>
          ${j.attempts.length === 0 ? '<p class="text-muted mt-1">No assessments completed yet.</p>' : j.attempts.map((a) => `
            <div style="padding:0.55rem 0; border-bottom:1px solid var(--border-subtle); font-size:0.88rem">
              <div class="flex-between">
                <strong>${escapeHtml(a.assessment_type.toUpperCase())} ${a.topic_title ? `· ${escapeHtml(a.topic_title)}` : ''}</strong>
                <span class="badge badge-cyan">${a.score_percent}% (${a.correct_count}/${a.total_questions})</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <h3>Saved Resources</h3>
          ${j.savedResources.length === 0 ? '<p class="text-muted mt-1">Star any resource inside a Topic page to keep it handy here.</p>' : j.savedResources.map((r) => `
            <div style="padding:0.55rem 0; border-bottom:1px solid var(--border-subtle); font-size:0.88rem">
              <strong>${escapeHtml(r.title)}</strong>
              <div class="text-muted" style="font-size:0.78rem">${escapeHtml(r.source_name)} · ${escapeHtml(r.topic_title)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('j-dna-btn')?.addEventListener('click', () => navigate('dna'));
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to load My Journey: ${escapeHtml(err.message)}</div>`;
  }
}
