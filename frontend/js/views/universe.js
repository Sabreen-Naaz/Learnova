import { apiRequest } from '../api.js';
import { state, navigate, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';

export async function renderUniverse(container, refreshShell) {
  container.innerHTML = `<div class="card">Opening Parallel Universe Observatory...</div>`;

  try {
    const { presets } = await apiRequest('/parallel-universe/presets');
    let activePreset = presets[0];
    let params = {};
    let simResult = null;

    function resetDefaults() {
      params = {};
      for (const ctrl of activePreset.controls) params[ctrl.key] = ctrl.default;
    }
    resetDefaults();

    async function runSim(recordExploration = false) {
      const res = await apiRequest('/parallel-universe/run', {
        method: 'POST',
        body: { simId: activePreset.id, params, recordExploration }
      });
      simResult = res.simulation;
      if (res.rewards) {
        state.profile.xp = res.rewards.xp;
        state.profile.crystals = res.rewards.crystals;
        state.profile.level = res.rewards.level;
        if (refreshShell) refreshShell();
        showToast('Parallel Universe insight recorded! +15 XP', 'success');
      }
      draw();
    }

    function draw() {
      container.innerHTML = `
        <div class="card mb-2" style="background:linear-gradient(90deg, rgba(8,13,26,0.92), rgba(8,13,26,0.65)), url('/assets/images/alchemy-lab.jpg') center/cover">
          <span class="badge badge-violet">Signature Feature 02 · Deterministic Lab</span>
          <h1 class="font-display mt-1">Learning Parallel Universe</h1>
          <p class="text-secondary" style="max-width:650px">Explore World A vs World B side-by-side. Adjust parameters live and watch how a misconception vs a corrected concept changes reality.</p>
          <div class="flex-gap mt-2">
            ${presets.map((p) => `
              <button type="button" class="btn btn-sm ${p.id === activePreset.id ? 'btn-gold' : 'btn-secondary'}" data-preset="${p.id}">
                ${escapeHtml(p.subject)}: ${escapeHtml(p.title.replace(' Parallel Universe', ''))}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="card mb-2">
          <div class="flex-between mb-2">
            <div>
              <h2>${escapeHtml(activePreset.title)}</h2>
              <p class="text-muted" style="font-size:0.9rem">${escapeHtml(activePreset.subtitle)}</p>
            </div>
            <div class="flex-gap">
              <button type="button" class="btn btn-ghost btn-sm" id="sim-reset-btn">Reset</button>
              <button type="button" class="btn btn-primary btn-sm" id="sim-save-btn">Save Exploration (+15 XP)</button>
            </div>
          </div>

          <div class="cards-grid">
            ${activePreset.controls.map((c) => {
              const val = params[c.key];
              if (c.type === 'boolean') {
                return `
                  <label class="card" style="display:flex; align-items:center; gap:0.65rem; cursor:pointer; padding:0.9rem">
                    <input type="checkbox" data-ctrl="${c.key}" ${val ? 'checked' : ''} />
                    <span style="font-size:0.9rem">${escapeHtml(c.label)}</span>
                  </label>
                `;
              }
              return `
                <div class="card" style="padding:0.9rem">
                  <div class="flex-between" style="font-size:0.88rem">
                    <label for="ctrl-${c.key}"><strong>${escapeHtml(c.label)}</strong></label>
                    <span class="text-cyan" style="font-weight:700">${val}</span>
                  </div>
                  <input id="ctrl-${c.key}" type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${val}" data-ctrl="${c.key}" style="width:100%; margin-top:0.5rem" />
                </div>
              `;
            }).join('')}
          </div>
        </div>

        ${simResult ? `
          <div class="cards-grid-2">
            <div class="card" style="border-color:var(--accent-rose)">
              <div class="flex-between">
                <span class="badge badge-rose">Universe A</span>
                <span class="badge">${escapeHtml(simResult.worldA.visualState.badge)}</span>
              </div>
              <h3 class="mt-1">${escapeHtml(simResult.worldA.title)}</h3>
              <pre class="code-block">${escapeHtml(simResult.worldA.code)}</pre>
              <div style="font-size:1.15rem; font-weight:700; margin:0.5rem 0">Output: <span class="text-rose">${escapeHtml(simResult.worldA.output)}</span></div>
              <div class="progress-track mb-2">
                <div class="progress-fill" style="width:${simResult.worldA.visualState.barPercent}%; background:var(--accent-rose)"></div>
              </div>
              <p class="text-muted" style="font-size:0.88rem">${escapeHtml(simResult.worldA.explanation)}</p>
            </div>

            <div class="card card-cyan" style="border-color:var(--accent-emerald)">
              <div class="flex-between">
                <span class="badge badge-emerald">Universe B</span>
                <span class="badge badge-emerald">${escapeHtml(simResult.worldB.visualState.badge)}</span>
              </div>
              <h3 class="mt-1">${escapeHtml(simResult.worldB.title)}</h3>
              <pre class="code-block">${escapeHtml(simResult.worldB.code)}</pre>
              <div style="font-size:1.15rem; font-weight:700; margin:0.5rem 0">Output: <span class="text-emerald">${escapeHtml(simResult.worldB.output)}</span></div>
              <div class="progress-track mb-2">
                <div class="progress-fill" style="width:${simResult.worldB.visualState.barPercent}%"></div>
              </div>
              <p class="text-muted" style="font-size:0.88rem">${escapeHtml(simResult.worldB.explanation)}</p>
            </div>
          </div>

          <div class="card card-gold mt-2">
            <h3 class="text-gold">What Changed Between Worlds?</h3>
            <p>${escapeHtml(simResult.whatChanged)}</p>
            <p class="text-muted" style="font-size:0.9rem"><strong>Reflection Question:</strong> ${escapeHtml(activePreset.reflectionQuestion)}</p>
            <div class="flex-gap mt-2">
              <button type="button" class="btn btn-primary btn-sm" id="sim-continue-btn">Continue Learning This Topic →</button>
            </div>
          </div>
        ` : ''}
      `;

      container.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activePreset = presets.find((p) => p.id === btn.dataset.preset) || presets[0];
          resetDefaults();
          runSim(false);
        });
      });

      container.querySelectorAll('[data-ctrl]').forEach((input) => {
        input.addEventListener('input', () => {
          params[input.dataset.ctrl] = input.type === 'checkbox' ? input.checked : Number(input.value);
          runSim(false);
        });
      });

      document.getElementById('sim-reset-btn')?.addEventListener('click', () => {
        resetDefaults();
        runSim(false);
      });
      document.getElementById('sim-save-btn')?.addEventListener('click', () => runSim(true));
      document.getElementById('sim-continue-btn')?.addEventListener('click', () => navigate('topic', { topicId: activePreset.topicId }));
    }

    await runSim(false);
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Failed to load simulations: ${escapeHtml(err.message)}</div>`;
  }
}
