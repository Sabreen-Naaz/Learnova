import { apiRequest } from '../api.js';
import { state, COMPANION_INFO, navigate, escapeHtml, applyAccessibility } from '../state.js';
import { showToast } from '../components/modal.js';

const AVATARS = [
  { id: 'starlight-scholar', label: 'Starlight Scholar' },
  { id: 'arcane-coder', label: 'Arcane Coder' },
  { id: 'cosmos-navigator', label: 'Cosmos Navigator' },
  { id: 'alchemist-explorer', label: 'Alchemist Explorer' }
];

const SUBJECT_OPTIONS = [
  'Python Programming', 'Mathematics', 'Physics', 'Chemistry',
  'Biology', 'Computer Science', 'Algorithms & Logic', 'English', 'Social Science'
];

export function renderOnboarding(container) {
  let step = 1;
  let username = state.profile?.username || 'Explorer';
  let avatarId = state.profile?.avatar_id || 'starlight-scholar';
  let companionType = state.profile?.companion_type || 'owl';
  let companionName = state.profile?.companion_name || 'Hoot';

  const pref = state.preferences || {};
  let grade = pref.grade || '9th Grade';
  let curriculum = pref.curriculum || 'CBSE';
  let experienceLevel = pref.experience_level || 'beginner';
  let selectedSubjects = new Set(pref.subjects || ['Python Programming', 'Mathematics']);
  let learningGoals = pref.learning_goals || 'Understand concepts deeply and build real problem-solving confidence';

  function draw() {
    container.innerHTML = `
      <div class="page-content" style="max-width:960px">
        <div class="flex-between mb-2">
          <div>
            <span class="badge badge-gold">Step ${step} of 2</span>
            <h1 class="font-display mt-1">${step === 1 ? 'Create Your Character & Companion' : 'Personalise Your Universe'}</h1>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="skip-onboard-btn">Skip straight to Dashboard →</button>
        </div>

        ${step === 1 ? `
          <div class="card">
            <div class="cards-grid-2">
              <div class="field">
                <label for="ob-username">Explorer Username</label>
                <input class="input" id="ob-username" value="${escapeHtml(username)}" maxlength="32" />
              </div>
              <div class="field">
                <label for="ob-avatar">Character Archetype</label>
                <select class="select" id="ob-avatar">
                  ${AVATARS.map((a) => `<option value="${a.id}" ${avatarId === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
                </select>
              </div>
            </div>

            <h3 class="mt-2">Choose Your AI Companion</h3>
            <p class="text-muted mb-2" style="font-size:0.9rem">Your companion travels with you across Dynasties, celebrates breakthroughs, and gives gentle clues.</p>

            <div class="cards-grid" style="grid-template-columns:repeat(auto-fit, minmax(150px, 1fr))">
              ${Object.entries(COMPANION_INFO).map(([key, info]) => `
                <button type="button" class="companion-card ${companionType === key ? 'selected' : ''}" data-comp="${key}">
                  <img src="${info.img}" alt="${info.name}" />
                  <div style="padding:0.55rem 0.5rem 0">
                    <strong>${info.name}</strong>
                    <div class="text-muted" style="font-size:0.76rem">${info.role}</div>
                  </div>
                </button>
              `).join('')}
            </div>

            <div class="field mt-2" style="max-width:340px">
              <label for="ob-comp-name">Name Your Companion</label>
              <input class="input" id="ob-comp-name" value="${escapeHtml(companionName)}" maxlength="28" />
            </div>

            <div class="flex-between mt-3">
              <span class="text-muted" style="font-size:0.86rem">You can customize outfits and companions anytime in Profile.</span>
              <button type="button" class="btn btn-gold" id="next-step-btn">Continue to Preferences →</button>
            </div>
          </div>
        ` : `
          <div class="card">
            <div class="cards-grid-2">
              <div class="field">
                <label for="ob-grade">Grade / Learning Level</label>
                <select class="select" id="ob-grade">
                  ${['6th Grade', '7th Grade', '8th Grade', '9th Grade', '10th Grade', '11th Grade', '12th Grade', 'College / University'].map((g) => `<option ${grade === g ? 'selected' : ''}>${g}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="ob-curriculum">Education Board / Curriculum</label>
                <select class="select" id="ob-curriculum">
                  ${['CBSE', 'ICSE', 'State Board', 'IB', 'Cambridge IGCSE', 'US Common Core', 'University / Self-Paced'].map((c) => `<option ${curriculum === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="field">
              <label>Subjects You Want to Explore</label>
              <div class="flex-gap">
                ${SUBJECT_OPTIONS.map((subj) => `
                  <button type="button" class="btn btn-sm ${selectedSubjects.has(subj) ? 'btn-primary' : 'btn-secondary'}" data-subj="${subj}">
                    ${selectedSubjects.has(subj) ? '✓ ' : ''}${subj}
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="cards-grid-2 mt-2">
              <div class="field">
                <label for="ob-exp">Starting Experience Level</label>
                <select class="select" id="ob-exp">
                  <option value="beginner" ${experienceLevel === 'beginner' ? 'selected' : ''}>Complete Beginner (Learn First)</option>
                  <option value="intermediate" ${experienceLevel === 'intermediate' ? 'selected' : ''}>Know the Basics (Mixed Practice)</option>
                  <option value="advanced" ${experienceLevel === 'advanced' ? 'selected' : ''}>Confident (Adaptive Diagnostic)</option>
                </select>
              </div>
              <div class="field">
                <label for="ob-goal">Your Learning Goal</label>
                <input class="input" id="ob-goal" value="${escapeHtml(learningGoals)}" maxlength="180" />
              </div>
            </div>

            <div class="flex-between mt-3">
              <button type="button" class="btn btn-ghost" id="prev-step-btn">← Back</button>
              <button type="button" class="btn btn-gold" id="finish-onboard-btn">Launch My Universe ✨</button>
            </div>
          </div>
        `}
      </div>
    `;

    document.getElementById('skip-onboard-btn')?.addEventListener('click', async () => {
      try {
        const res = await apiRequest('/profile/preferences', { method: 'PUT', body: { complete_onboarding: true } });
        state.profile = res.profile;
        state.preferences = res.preferences;
        navigate('dashboard');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    if (step === 1) {
      document.querySelectorAll('[data-comp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          companionType = btn.dataset.comp;
          username = document.getElementById('ob-username').value.trim() || username;
          avatarId = document.getElementById('ob-avatar').value;
          companionName = document.getElementById('ob-comp-name').value.trim() || companionName;
          draw();
        });
      });

      document.getElementById('next-step-btn')?.addEventListener('click', async () => {
        username = document.getElementById('ob-username').value.trim();
        avatarId = document.getElementById('ob-avatar').value;
        companionName = document.getElementById('ob-comp-name').value.trim() || 'Athena';
        if (username.length < 2) return showToast('Please enter a username (min 2 chars).', 'error');

        try {
          const res = await apiRequest('/profile/character', {
            method: 'PUT',
            body: { username, avatar_id: avatarId, companion_type: companionType, companion_name: companionName }
          });
          state.profile = res.profile;
          step = 2;
          draw();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    } else {
      document.querySelectorAll('[data-subj]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = btn.dataset.subj;
          if (selectedSubjects.has(s)) {
            if (selectedSubjects.size > 1) selectedSubjects.delete(s);
          } else {
            selectedSubjects.add(s);
          }
          grade = document.getElementById('ob-grade').value;
          curriculum = document.getElementById('ob-curriculum').value;
          experienceLevel = document.getElementById('ob-exp').value;
          learningGoals = document.getElementById('ob-goal').value;
          draw();
        });
      });

      document.getElementById('prev-step-btn')?.addEventListener('click', () => { step = 1; draw(); });
      document.getElementById('finish-onboard-btn')?.addEventListener('click', async () => {
        grade = document.getElementById('ob-grade').value;
        curriculum = document.getElementById('ob-curriculum').value;
        experienceLevel = document.getElementById('ob-exp').value;
        learningGoals = document.getElementById('ob-goal').value;

        try {
          const res = await apiRequest('/profile/preferences', {
            method: 'PUT',
            body: {
              grade,
              curriculum,
              experience_level: experienceLevel,
              subjects: [...selectedSubjects],
              learning_goals: learningGoals,
              complete_onboarding: true
            }
          });
          state.profile = res.profile;
          state.preferences = res.preferences;
          applyAccessibility();
          showToast('Your universe is ready! Let’s enter Python Dynasty.', 'success');
          navigate('dashboard');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  draw();
}
