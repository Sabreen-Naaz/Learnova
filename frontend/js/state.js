export const state = {
  profile: null,
  preferences: null,
  route: 'landing',
  params: {},
  companionMessage: null,
  companionExpanded: false
};

export const COMPANION_INFO = {
  owl: { name: 'Magical Owl', img: '/assets/images/companions/owl.jpg', role: 'Chief Mystery Clue-Finder' },
  robot: { name: 'Friendly Robot', img: '/assets/images/companions/robot.jpg', role: 'Precision Logic & Code Guide' },
  dragon: { name: 'Baby Dragon', img: '/assets/images/companions/dragon.jpg', role: 'Courage & Boss-Trial Spark' },
  fairy: { name: 'Mystical Fairy', img: '/assets/images/companions/fairy.jpg', role: 'Concept Intuition Weaver' },
  fox: { name: 'Detective Fox', img: '/assets/images/companions/fox.jpg', role: 'Pattern & Parallel Explorer' }
};

let renderCallback = null;

export function registerRenderer(fn) {
  renderCallback = fn;
}

export function navigate(route, params = {}) {
  state.route = route;
  state.params = params;
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (renderCallback) renderCallback();
}

export function applyAccessibility() {
  const acc = state.preferences?.accessibility || {};
  document.body.classList.toggle('reduced-motion', Boolean(acc.reducedMotion));
  document.body.classList.toggle('high-contrast', Boolean(acc.highContrast));
  document.body.classList.toggle('large-text', Boolean(acc.largeText));
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
