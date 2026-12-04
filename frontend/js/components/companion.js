import { state, COMPANION_INFO, navigate, escapeHtml } from '../state.js';

const CONTEXT_TIPS = {
  dashboard: 'Welcome back! Check your Future Self challenge or explore Variable Valley in Python Dynasty.',
  dynasties: 'Every region on the map is open for exploration—pick any island that sparks your curiosity!',
  activity: 'Remember: mistakes are clues, not failures. Take your time or ask for a hint anytime!',
  detective: 'Let’s investigate the clues together without rushing to the answer.',
  universe: 'Try changing the sliders in World A vs World B to watch how concepts react live!',
  dna: 'Your Knowledge DNA grows with every practice, simulation, and solved mystery.',
  futureSelf: 'Future Self challenges help strengthen memory gently—postpone anytime with zero guilt!'
};

export function setCompanionReaction(msg) {
  state.companionMessage = msg;
  state.companionExpanded = true;
}

export function renderCompanionWidget(hostEl) {
  if (!state.profile) {
    hostEl.innerHTML = '';
    return;
  }
  const comp = COMPANION_INFO[state.profile.companion_type] || COMPANION_INFO.owl;
  const tip = state.companionMessage || CONTEXT_TIPS[state.route] || `Hi ${state.profile.username}! Ready to explore with ${state.profile.companion_name}?`;

  hostEl.innerHTML = `
    <div class="companion-widget">
      ${state.companionExpanded ? `
        <div class="companion-bubble">
          <div class="flex-between">
            <strong class="text-gold">${escapeHtml(state.profile.companion_name)}</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="comp-hide-btn" aria-label="Minimize companion message">—</button>
          </div>
          <p class="mt-1 mb-2" style="margin-bottom:0.6rem">${escapeHtml(tip)}</p>
          <div class="flex-gap">
            <button type="button" class="btn btn-primary btn-sm" id="comp-ask-btn">Ask LEARNOVA</button>
            <button type="button" class="btn btn-ghost btn-sm" id="comp-dna-btn">Knowledge DNA</button>
          </div>
        </div>
      ` : ''}
      <button type="button" class="companion-avatar-btn" id="comp-toggle-btn" title="Chat with ${escapeHtml(state.profile.companion_name)}">
        <img src="${comp.img}" alt="${escapeHtml(state.profile.companion_name)}" />
      </button>
    </div>
  `;

  document.getElementById('comp-toggle-btn')?.addEventListener('click', () => {
    state.companionExpanded = !state.companionExpanded;
    renderCompanionWidget(hostEl);
  });
  document.getElementById('comp-hide-btn')?.addEventListener('click', () => {
    state.companionExpanded = false;
    state.companionMessage = null;
    renderCompanionWidget(hostEl);
  });
  document.getElementById('comp-ask-btn')?.addEventListener('click', () => {
    state.companionExpanded = false;
    navigate('askLearnova');
  });
  document.getElementById('comp-dna-btn')?.addEventListener('click', () => {
    state.companionExpanded = false;
    navigate('dna');
  });
}
