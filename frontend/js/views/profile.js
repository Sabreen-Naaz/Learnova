import { apiRequest, setToken } from '../api.js';
import { state, COMPANION_INFO, navigate, escapeHtml, applyAccessibility } from '../state.js';
import { showToast } from '../components/modal.js';

export async function renderProfile(container, refreshShell) {
  container.innerHTML = `<div class="card">Loading Profile & Crystal Shop...</div>`;

  try {
    const shop = await apiRequest('/profile/shop');
    const p = state.profile;
    const pref = state.preferences || {};
    const acc = pref.accessibility || {};

    container.innerHTML = `
      <div class="flex-between mb-2">
        <div>
          <span class="badge badge-gold">Character, Companion & Privacy</span>
          <h1 class="font-display mt-1">Profile & Settings</h1>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="prof-logout-btn">Log Out</button>
      </div>

      <div class="cards-grid-2">
        <div class="card">
          <h3>Character & AI Companion</h3>
          <form id="prof-char-form" class="mt-2">
            <div class="field">
              <label for="pf-username">Username</label>
              <input class="input" id="pf-username" value="${escapeHtml(p.username)}" minlength="2" maxlength="32" />
            </div>
            <div class="field">
              <label for="pf-comp-type">AI Companion</label>
              <select class="select" id="pf-comp-type">
                ${Object.entries(COMPANION_INFO).map(([k, v]) => `<option value="${k}" ${p.companion_type === k ? 'selected' : ''}>${v.name}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="pf-comp-name">Companion Name</label>
              <input class="input" id="pf-comp-name" value="${escapeHtml(p.companion_name)}" maxlength="28" />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Save Character</button>
          </form>

          <h3 class="mt-3">Crystal Customization Shop (💎 ${p.crystals})</h3>
          <p class="text-muted" style="font-size:0.84rem">Current Outfit: <strong>${escapeHtml(p.avatar_outfit)}</strong> · Accessory: <strong>${escapeHtml(p.avatar_accessory)}</strong></p>
          <div class="mt-1">
            ${shop.items.map((item) => `
              <div class="flex-between" style="padding:0.5rem 0; border-bottom:1px solid var(--border-subtle)">
                <div>
                  <strong>${escapeHtml(item.name)}</strong>
                  <span class="badge">${item.kind}</span>
                </div>
                <button type="button" class="btn btn-sm btn-gold" data-buy-item="${item.id}">
                  ${item.cost === 0 ? 'Equip (Free)' : `Unlock & Equip (💎 ${item.cost})`}
                </button>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3>Learning, Accessibility & Privacy</h3>
          <form id="prof-pref-form" class="mt-2">
            <div class="cards-grid-2">
              <div class="field">
                <label for="pf-grade">Grade / Level</label>
                <input class="input" id="pf-grade" value="${escapeHtml(pref.grade || '9th Grade')}" />
              </div>
              <div class="field">
                <label for="pf-curr">Curriculum / Board</label>
                <input class="input" id="pf-curr" value="${escapeHtml(pref.curriculum || 'CBSE')}" />
              </div>
            </div>
            <div class="field">
              <label for="pf-privacy">Profile Privacy Mode</label>
              <select class="select" id="pf-privacy">
                <option value="private" ${p.privacy_mode === 'private' ? 'selected' : ''}>Strictly Private (Recommended for Students)</option>
                <option value="classroom" ${p.privacy_mode === 'classroom' ? 'selected' : ''}>Classroom Mode (Teacher-Visible)</option>
              </select>
            </div>

            <div class="mt-2" style="display:flex; flex-direction:column; gap:0.5rem">
              <label><input type="checkbox" id="acc-motion" ${acc.reducedMotion ? 'checked' : ''} /> Reduced Motion</label>
              <label><input type="checkbox" id="acc-contrast" ${acc.highContrast ? 'checked' : ''} /> High Contrast Mode</label>
              <label><input type="checkbox" id="acc-text" ${acc.largeText ? 'checked' : ''} /> Larger Readable Text</label>
              <label><input type="checkbox" id="pref-notif" ${pref.notifications_enabled ? 'checked' : ''} /> Gentle Revision Reminders</label>
            </div>

            <button type="submit" class="btn btn-gold btn-sm mt-2">Save Preferences</button>
          </form>

          <div class="card mt-3" style="background:rgba(16,185,129,0.08); border-color:rgba(16,185,129,0.3); padding:0.9rem">
            <strong class="text-emerald">Student Safety & Privacy Notice</strong>
            <p class="text-muted" style="font-size:0.82rem; margin:0.3rem 0 0">
              LEARNOVA collects only minimal educational preferences. Student progress, Knowledge DNA, and doubt chats are private by default and protected on the backend.
            </p>
          </div>
        </div>
      </div>
    `;

    document.getElementById('prof-logout-btn')?.addEventListener('click', () => {
      setToken(null);
      state.profile = null;
      state.preferences = null;
      navigate('landing');
    });

    document.getElementById('prof-char-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiRequest('/profile/character', {
          method: 'PUT',
          body: {
            username: document.getElementById('pf-username').value.trim(),
            companion_type: document.getElementById('pf-comp-type').value,
            companion_name: document.getElementById('pf-comp-name').value.trim()
          }
        });
        state.profile = res.profile;
        if (refreshShell) refreshShell();
        showToast('Character & companion updated!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    container.querySelectorAll('[data-buy-item]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          const res = await apiRequest('/profile/shop/equip', {
            method: 'POST',
            body: { itemId: b.dataset.buyItem }
          });
          state.profile = res.profile;
          if (refreshShell) refreshShell();
          showToast(`Equipped ${res.item.name}!`, 'success');
          renderProfile(container, refreshShell);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    document.getElementById('prof-pref-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiRequest('/profile/preferences', {
          method: 'PUT',
          body: {
            grade: document.getElementById('pf-grade').value.trim(),
            curriculum: document.getElementById('pf-curr').value.trim(),
            privacy_mode: document.getElementById('pf-privacy').value,
            notifications_enabled: document.getElementById('pref-notif').checked,
            accessibility: {
              reducedMotion: document.getElementById('acc-motion').checked,
              highContrast: document.getElementById('acc-contrast').checked,
              largeText: document.getElementById('acc-text').checked
            }
          }
        });
        state.profile = res.profile;
        state.preferences = res.preferences;
        applyAccessibility();
        showToast('Preferences & accessibility saved!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Could not load profile: ${escapeHtml(err.message)}</div>`;
  }
}
