import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';

const STATUS_BADGE = {
  mastered: { label: 'Mastered', cls: 'badge-emerald', icon: '✓' },
  needs_practice: { label: 'Needs Practice', cls: 'badge-rose', icon: '!' },
  in_progress: { label: 'Developing', cls: 'badge-gold', icon: '★' },
  not_assessed: { label: 'Not Assessed', cls: '', icon: '–' },
  available: { label: 'Available', cls: 'badge-cyan', icon: '?' }
};

export async function renderDynasties(container) {
  container.innerHTML = `<div class="card">Opening Dynasty Maps...</div>`;
  try {
    const { dynasties } = await apiRequest('/dynasties');
    const selectedSlug = state.params?.dynastyId || 'python-dynasty';
    const detail = await apiRequest(`/dynasties/${selectedSlug}`);
    const { dynasty, topics } = detail;

    const exploredCount = topics.filter((t) => t.status !== 'available').length;

    container.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <h1 class="font-display">Explore Fantasy Dynasties</h1>
          <p class="text-muted">Every available region is open to explore at your own pace—no rigid lockouts.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="dyn-assess-btn">Chapter Assessment</button>
      </div>

      <!-- Dynasty Switcher Tabs -->
      <div class="flex-gap mb-2">
        ${dynasties.map((d) => `
          <button type="button" class="btn btn-sm ${d.id === dynasty.id ? 'btn-gold' : 'btn-secondary'}" data-switch-dyn="${d.slug}">
            ${escapeHtml(d.title)} (${d.exploredTopics}/${d.totalTopics})
          </button>
        `).join('')}
      </div>

      <!-- Interactive World Map -->
      <div class="card" style="padding:1rem">
        <div class="flex-between mb-2">
          <div>
            <span class="badge badge-cyan">${escapeHtml(dynasty.realm_name)}</span>
            <h2 class="font-display mt-1">${escapeHtml(dynasty.title)}: ${escapeHtml(dynasty.subtitle)}</h2>
            <p class="text-muted" style="font-size:0.88rem">${escapeHtml(dynasty.description)}</p>
          </div>
        </div>

        <div class="kingdom-map-container" style="background-image:url('${dynasty.map_image || dynasty.banner_image}')">
          <div class="kingdom-map-overlay"></div>
          <div class="map-progress-pill">
            <span>Explored</span>
            <span class="text-cyan">${exploredCount}/${topics.length}</span>
          </div>

          ${topics.map((t, idx) => {
            const st = STATUS_BADGE[t.status] || STATUS_BADGE.available;
            return `
              <button type="button" class="map-node" style="left:${t.map_x}%; top:${t.map_y}%" data-open-topic="${t.id}" title="${escapeHtml(t.region_name)}: ${escapeHtml(t.title)}">
                <span class="map-node-orb status-${t.status} ${t.is_boss ? 'is-boss' : ''}">
                  ${t.is_boss ? '👑' : (st.icon === '✓' ? '✓' : idx + 1)}
                </span>
                <span class="map-node-label">
                  ${escapeHtml(t.region_name)}
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Region Cards Grid below map (great for mobile & screen readers) -->
      <h3 class="font-display mt-3 mb-2">Regions in ${escapeHtml(dynasty.title)}</h3>
      <div class="cards-grid">
        ${topics.map((t, idx) => {
          const st = STATUS_BADGE[t.status] || STATUS_BADGE.available;
          return `
            <article class="card ${t.is_boss ? 'card-gold' : ''}">
              <div class="flex-between">
                <span class="badge ${st.cls}">${st.label}</span>
                <span class="text-muted" style="font-size:0.8rem">${t.estimated_minutes} min · ${t.difficulty}</span>
              </div>
              <h3 class="mt-1">${idx + 1}. ${escapeHtml(t.region_name)}</h3>
              <p style="font-weight:600; font-size:0.92rem; color:var(--accent-cyan); margin-bottom:0.35rem">${escapeHtml(t.title)}</p>
              <p class="text-muted" style="font-size:0.86rem">${escapeHtml(t.summary)}</p>
              ${t.prerequisites.length > 0 ? `<p class="text-muted mt-1" style="font-size:0.78rem">Recommended foundation: ${t.prerequisites.length} prior region(s)</p>` : ''}
              <button type="button" class="btn ${t.is_boss ? 'btn-gold' : 'btn-primary'} btn-sm mt-2" data-open-topic="${t.id}">
                ${t.is_boss ? 'Enter Boss Battle' : 'Open Region'}
              </button>
            </article>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('[data-switch-dyn]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('dynasties', { dynastyId: btn.dataset.switchDyn }));
    });
    container.querySelectorAll('[data-open-topic]').forEach((btn) => {
      btn.addEventListener('click', () => navigate('topic', { topicId: btn.dataset.openTopic }));
    });
    document.getElementById('dyn-assess-btn')?.addEventListener('click', () => {
      navigate('assessment', { dynastyId: dynasty.id, type: 'chapter' });
    });
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Could not load Dynasty map: ${escapeHtml(err.message)}</div>`;
  }
}
