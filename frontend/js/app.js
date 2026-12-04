import { apiRequest, getToken, setToken } from './api.js';
import { state, registerRenderer, navigate, applyAccessibility, escapeHtml } from './state.js';
import { renderCompanionWidget } from './components/companion.js';

import { renderLanding } from './views/landing.js';
import { renderAuth } from './views/auth.js';
import { renderOnboarding } from './views/onboarding.js';
import { renderDashboard } from './views/dashboard.js';
import { renderDynasties } from './views/dynasties.js';
import { renderTopic } from './views/topic.js';
import { renderActivity } from './views/activity.js';
import { renderDetective } from './views/detective.js';
import { renderUniverse } from './views/universe.js';
import { renderAskLearnova } from './views/askLearnova.js';
import { renderAssessment } from './views/assessment.js';
import { renderKnowledgeDna } from './views/dna.js';
import { renderFutureSelf } from './views/futureSelf.js';
import { renderJourney } from './views/journey.js';
import { renderProfile } from './views/profile.js';

const MAIN_NAV = [
  { id: 'dashboard', label: 'Home', icon: '🏠' },
  { id: 'dynasties', label: 'Explore', icon: '🗺️' },
  { id: 'journey', label: 'My Journey', icon: '📜' },
  { id: 'dna', label: 'Knowledge DNA', icon: '🧬' },
  { id: 'askLearnova', label: 'Ask LEARNOVA', icon: '💬' },
  { id: 'profile', label: 'Profile', icon: '🛡️' }
];

const FEATURE_NAV = [
  { id: 'detective', label: 'AI Detective', icon: '🔍' },
  { id: 'universe', label: 'Parallel Universe', icon: '🌌' },
  { id: 'futureSelf', label: 'Future Self', icon: '⏳' },
  { id: 'assessment', label: 'Assessment Centre', icon: '🎯' }
];

function renderShell() {
  const root = document.getElementById('app-root');
  if (!root) return;

  // Public or onboarding views without full sidebar
  if (!state.profile) {
    if (state.route === 'auth') return renderAuth(root);
    return renderLanding(root);
  }
  if (state.route === 'onboarding') {
    return renderOnboarding(root);
  }

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Primary Navigation">
        <div>
          <div class="brand-logo">
            <div class="brand-orb">L</div>
            <span>LEARNOVA</span>
          </div>

          <div class="nav-list">
            ${MAIN_NAV.map((item) => `
              <button type="button" class="nav-item ${state.route === item.id ? 'active' : ''}" data-nav="${item.id}">
                <span>${item.icon}</span>
                <span>${item.label}</span>
              </button>
            `).join('')}
          </div>

          <div class="nav-section-label">Signature Features</div>
          <div class="nav-list">
            ${FEATURE_NAV.map((item) => `
              <button type="button" class="nav-item ${state.route === item.id ? 'active' : ''}" data-nav="${item.id}">
                <span>${item.icon}</span>
                <span>${item.label}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div>
          <button type="button" class="nav-item" id="sidebar-logout-btn">
            <span>🚪</span>
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="flex-gap">
            <button type="button" class="btn btn-secondary btn-sm" id="topbar-dyn-btn">🗺️ Python Dynasty</button>
            <span class="text-muted" style="font-size:0.84rem">${escapeHtml(state.preferences?.grade || '')} · ${escapeHtml(state.preferences?.curriculum || '')}</span>
          </div>
          <div class="topbar-pills" id="topbar-stats">
            <span class="stat-pill" title="Learning Streak">🔥 ${state.profile.streak_days}d</span>
            <span class="stat-pill" title="Crystals">💎 ${state.profile.crystals}</span>
            <span class="stat-pill" title="Experience Points">⭐ ${state.profile.xp} XP</span>
            <span class="stat-pill" title="Explorer Level">Lv ${state.profile.level}</span>
          </div>
        </header>

        <main class="page-content" id="page-slot"></main>
      </div>
    </div>

    <nav class="mobile-nav" aria-label="Mobile Navigation">
      ${MAIN_NAV.slice(0, 5).map((item) => `
        <button type="button" class="${state.route === item.id ? 'active' : ''}" data-nav="${item.id}">
          <span>${item.icon}</span>
          <span>${item.label.split(' ')[0]}</span>
        </button>
      `).join('')}
    </nav>
    <div id="companion-slot"></div>
  `;

  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });
  document.getElementById('topbar-dyn-btn')?.addEventListener('click', () => navigate('dynasties', { dynastyId: 'python-dynasty' }));
  document.getElementById('sidebar-logout-btn')?.addEventListener('click', () => {
    setToken(null);
    state.profile = null;
    state.preferences = null;
    navigate('landing');
  });

  const refreshTopbar = () => {
    const stats = document.getElementById('topbar-stats');
    if (stats && state.profile) {
      stats.innerHTML = `
        <span class="stat-pill">🔥 ${state.profile.streak_days}d</span>
        <span class="stat-pill">💎 ${state.profile.crystals}</span>
        <span class="stat-pill">⭐ ${state.profile.xp} XP</span>
        <span class="stat-pill">Lv ${state.profile.level}</span>
      `;
    }
    const compSlot = document.getElementById('companion-slot');
    if (compSlot) renderCompanionWidget(compSlot);
  };

  renderCompanionWidget(document.getElementById('companion-slot'));

  const pageSlot = document.getElementById('page-slot');
  switch (state.route) {
    case 'dynasties': return renderDynasties(pageSlot);
    case 'topic': return renderTopic(pageSlot);
    case 'activity': return renderActivity(pageSlot, refreshTopbar);
    case 'detective': return renderDetective(pageSlot, refreshTopbar);
    case 'universe': return renderUniverse(pageSlot, refreshTopbar);
    case 'askLearnova': return renderAskLearnova(pageSlot);
    case 'assessment': return renderAssessment(pageSlot, refreshTopbar);
    case 'dna': return renderKnowledgeDna(pageSlot);
    case 'futureSelf': return renderFutureSelf(pageSlot, refreshTopbar);
    case 'journey': return renderJourney(pageSlot);
    case 'profile': return renderProfile(pageSlot, refreshTopbar);
    case 'dashboard':
    default:
      return renderDashboard(pageSlot);
  }
}

async function bootstrap() {
  registerRenderer(renderShell);
  const token = getToken();
  if (token) {
    try {
      const me = await apiRequest('/auth/me');
      state.profile = me.profile;
      state.preferences = me.preferences;
      applyAccessibility();
      state.route = me.profile.onboarding_completed ? 'dashboard' : 'onboarding';
    } catch {
      setToken(null);
      state.route = 'landing';
    }
  }
  renderShell();
}

bootstrap();
