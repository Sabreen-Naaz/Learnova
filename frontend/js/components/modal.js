import { escapeHtml } from '../state.js';

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

export function openModal({ title, html, onClose }) {
  const container = document.getElementById('modal-container');
  if (!container) return;
  container.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-panel">
        <div class="flex-between mb-2">
          <h3 class="font-display text-gold">${escapeHtml(title)}</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="close-modal-btn" aria-label="Close modal">✕</button>
        </div>
        <div id="modal-body-slot">${html}</div>
      </div>
    </div>
  `;
  const close = () => {
    container.innerHTML = '';
    if (onClose) onClose();
  };
  document.getElementById('close-modal-btn')?.addEventListener('click', close);
  container.querySelector('.modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-backdrop')) close();
  });
  return close;
}
