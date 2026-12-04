import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';

export async function renderDashboard(container) {
  container.innerHTML = `<div class="card">Loading your universe...</div>`;

  try {
    const [dynRes, journeyRes, dnaRes] = await Promise.all([
      apiRequest('/dynasties'),
      apiRequest('/journey'),
      apiRequest('/knowledge-dna')
    ]);

    const dynasties = dynRes.dynasties;
    const journey = journeyRes;
    const dna = dnaRes.dna;
    const recommended = dna.recommendedNext;

    container.innerHTML = `
      <div class="dashboard-grid">
        <div class="main-col" style="display:flex; flex-direction:column; gap:1.25rem">
          <!-- Hero Welcome Banner -->
          <div class="card card-cyan" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:1.25rem; align-items:center">
            <div>
              <span class="badge badge-cyan">Level ${state.profile.level} · ${escapeHtml(state.preferences?.grade || 'Explorer')}</span>
              <h1 class="font-display mt-1">Welcome back, ${escapeHtml(state.profile.username)}!</h1>
              <p class="text-secondary" style="font-size:0.94rem">
                Your companion <strong>${escapeHtml(state.profile.companion_name)}</strong> is ready.
                ${recommended ? `Suggested next stop: <strong>${escapeHtml(recommended.title)}</strong>.` : 'Pick any Dynasty to begin exploring.'}
              </p>
              <div class="flex-gap mt-2">
                <button type="button" class="btn btn-gold" id="dash-continue-btn">
                  ${recommended ? `Continue: ${escapeHtml(recommended.regionName)}` : 'Explore Python Dynasty'}
                </button>
                <button type="button" class="btn btn-secondary" id="dash-ask-btn">Ask LEARNOVA</button>
              </div>
            </div>
            <img src="/assets/images/magic-tome.jpg" alt="Floating Kingdoms" style="border-radius:var(--radius-md); height:175px; width:100%; object-fit:cover" />
          </div>

          <!-- Signature Features Quick Portals -->
          <div>
            <div class="flex-between mb-2">
              <h2 class="font-display">Signature Learning Portals</h2>
              <button type="button" class="btn btn-ghost btn-sm" id="dash-assess-btn">Open Assessment Centre →</button>
            </div>
            <div class="cards-grid">
              <div class="card" style="cursor:pointer" data-go="detective">
                <div class="flex-between">
                  <span class="badge badge-rose">AI Knowledge Detective</span>
                  <strong>${journey.stats.openDetectiveCases} Open</strong>
                </div>
                <h3 class="mt-1">Mystery Cases</h3>
                <p class="text-muted" style="font-size:0.86rem">Investigate hidden thinking traps using progressive clues.</p>
              </div>
              <div class="card" style="cursor:pointer" data-go="universe">
                <div class="flex-between">
                  <span class="badge badge-cyan">Parallel Universe</span>
                  <strong>4 Live Labs</strong>
                </div>
                <h3 class="mt-1">What-If Simulator</h3>
                <p class="text-muted" style="font-size:0.86rem">Compare World A vs World B across Code, Math, Physics & Chem.</p>
              </div>
              <div class="card" style="cursor:pointer" data-go="dna">
                <div class="flex-between">
                  <span class="badge badge-emerald">Knowledge DNA</span>
                  <strong>${dna.nodes.filter((n) => n.status !== 'not_explored').length}/${dna.nodes.length} Active</strong>
                </div>
                <h3 class="mt-1">Living Concept Map</h3>
                <p class="text-muted" style="font-size:0.86rem">See how foundations connect and where to focus next.</p>
              </div>
              <div class="card" style="cursor:pointer" data-go="futureSelf">
                <div class="flex-between">
                  <span class="badge badge-violet">Future Self</span>
                  <strong>${journey.stats.pendingRevisionsCount} Due</strong>
                </div>
                <h3 class="mt-1">Spaced Revision</h3>
                <p class="text-muted" style="font-size:0.86rem">Fresh challenges from your past lessons—postpone guilt-free.</p>
              </div>
            </div>
          </div>

          <!-- Subject Dynasties -->
          <div>
            <div class="flex-between mb-2">
              <h2 class="font-display">Explore Subject Dynasties</h2>
              <button type="button" class="btn btn-ghost btn-sm" id="dash-all-dyn-btn">View All Maps →</button>
            </div>
            <div class="cards-grid">
              ${dynasties.slice(0, 3).map((d) => `
                <article class="card" style="display:flex; flex-direction:column; justify-content:space-between">
                  <div>
                    <img class="dynasty-banner" src="${d.banner_image}" alt="${escapeHtml(d.title)}" />
                    <span class="badge badge-gold">${escapeHtml(d.subject_name)}</span>
                    <h3 class="mt-1">${escapeHtml(d.title)}</h3>
                    <p class="text-muted" style="font-size:0.85rem">${escapeHtml(d.subtitle)} · ${d.exploredTopics}/${d.totalTopics} explored</p>
                  </div>
                  <button type="button" class="btn btn-primary btn-sm mt-2" data-dyn="${d.slug}">Enter Kingdom Map</button>
                </article>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Right Context Column (inspired by lumen8 layout) -->
        <aside style="display:flex; flex-direction:column; gap:1.1rem">
          <div class="card card-gold">
            <div class="flex-between">
              <span class="badge badge-gold">Explorer Rank</span>
              <span class="text-gold" style="font-weight:700">${state.profile.xp} XP</span>
            </div>
            <h3 class="mt-1">Level ${state.profile.level} Scholar</h3>
            <div class="progress-track mt-1">
              <div class="progress-fill" style="width:${Math.min(100, ((state.profile.xp % 150) / 150) * 100)}%"></div>
            </div>
            <p class="text-muted mt-1" style="font-size:0.8rem">${150 - (state.profile.xp % 150)} XP to Level ${state.profile.level + 1}</p>
          </div>

          <div class="card">
            <div class="flex-between mb-2">
              <h3>Daily Quests</h3>
              <button type="button" class="btn btn-ghost btn-sm" id="dash-journey-btn">View All</button>
            </div>
            ${journey.dailyQuests.map((q) => `
              <div style="margin-bottom:0.85rem">
                <div class="flex-between" style="font-size:0.85rem; margin-bottom:0.25rem">
                  <span>${escapeHtml(q.title)}</span>
                  <strong>${q.progress}/${q.target}</strong>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${Math.min(100, Math.round((q.progress / q.target) * 100))}%"></div>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="card">
            <div class="flex-between mb-2">
              <h3>Upcoming Revisions</h3>
              <button type="button" class="btn btn-ghost btn-sm" id="dash-rev-btn">Open</button>
            </div>
            ${journey.pendingRevisions.length === 0
              ? '<p class="text-muted" style="font-size:0.85rem">All caught up! New challenges appear gently as you practice.</p>'
              : journey.pendingRevisions.slice(0, 3).map((r) => `
                  <div style="padding:0.65rem; border-radius:var(--radius-sm); background:var(--bg-surface); margin-bottom:0.5rem">
                    <strong style="font-size:0.88rem">${escapeHtml(r.concept_name)}</strong>
                    <div class="text-muted" style="font-size:0.78rem">${escapeHtml(r.topic_title)}</div>
                  </div>
                `).join('')}
          </div>
        </aside>
      </div>
    `;

    document.getElementById('dash-continue-btn')?.addEventListener('click', () => {
      if (recommended) navigate('topic', { topicId: recommended.id });
      else navigate('dynasties', { dynastyId: 'python-dynasty' });
    });
    document.getElementById('dash-ask-btn')?.addEventListener('click', () => navigate('askLearnova'));
    document.getElementById('dash-assess-btn')?.addEventListener('click', () => navigate('assessment'));
    document.getElementById('dash-all-dyn-btn')?.addEventListener('click', () => navigate('dynasties'));
    document.getElementById('dash-journey-btn')?.addEventListener('click', () => navigate('journey'));
    document.getElementById('dash-rev-btn')?.addEventListener('click', () => navigate('futureSelf'));

    container.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.go));
    });
    container.querySelectorAll('[data-dyn]').forEach((el) => {
      el.addEventListener('click', () => navigate('dynasties', { dynastyId: el.dataset.dyn }));
    });
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to load dashboard: ${escapeHtml(err.message)}</div>`;
  }
}
