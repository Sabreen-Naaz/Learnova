import { apiRequest } from '../api.js';
import { state, escapeHtml } from '../state.js';
import { showToast } from '../components/modal.js';

const STARTER_DOUBTS = [
  "I don't understand why we use variables in Python.",
  'Why does print("age") print age instead of 16?',
  'Explain for loops and range() with a simple example.',
  'Why is 2(x + 3) equal to 2x + 6 and not 2x + 3?',
  'How do speed, distance, and time connect?'
];

export async function renderAskLearnova(container) {
  container.innerHTML = `<div class="card">Connecting to Ask LEARNOVA...</div>`;

  try {
    const { messages } = await apiRequest('/ask-learnova/history');
    let chatHistory = messages;
    let depth = state.preferences?.explanation_depth || 'simple';
    let topicId = state.params?.topicId || '';
    let sending = false;

    function draw() {
      container.innerHTML = `
        <div class="flex-between mb-2">
          <div>
            <span class="badge badge-cyan">24/7 Doubt-Solving Companion</span>
            <h1 class="font-display mt-1">Ask LEARNOVA</h1>
            <p class="text-muted">Tailored to ${escapeHtml(state.preferences?.grade || 'your level')} (${escapeHtml(state.preferences?.curriculum || 'Standard')}). Ask follow-ups or request simpler examples anytime.</p>
          </div>
        </div>

        <div class="card mb-2">
          <div class="flex-between mb-2">
            <div class="flex-gap">
              <strong style="font-size:0.86rem">Explanation Depth:</strong>
              ${[
                ['simple', 'Simple'],
                ['step_by_step', 'Step-by-Step'],
                ['example_based', 'Example-Based'],
                ['detailed', 'Detailed']
              ].map(([id, label]) => `
                <button type="button" class="btn btn-sm ${depth === id ? 'btn-gold' : 'btn-secondary'}" data-depth="${id}">${label}</button>
              `).join('')}
            </div>
          </div>

          <div class="chat-box" id="chat-box">
            ${chatHistory.length === 0 ? `
              <div class="chat-msg assistant">
                Hi ${escapeHtml(state.profile.username)}! I’m LEARNOVA. Pick a starter question below or type anything you’re wondering about—no question is too basic.
              </div>
            ` : chatHistory.map((m) => `
              <div class="chat-msg ${m.role}">
                <div style="font-size:0.74rem; color:var(--text-muted); margin-bottom:0.25rem">
                  ${m.role === 'user' ? escapeHtml(state.profile.username) : 'LEARNOVA AI'}
                </div>
                <div>${escapeHtml(m.content)}</div>
              </div>
            `).join('')}
          </div>

          <div class="flex-gap mt-2">
            ${STARTER_DOUBTS.map((d) => `
              <button type="button" class="btn btn-ghost btn-sm" data-starter="${escapeHtml(d)}">${escapeHtml(d)}</button>
            `).join('')}
          </div>

          <form id="doubt-form" class="flex-gap mt-2" style="align-items:stretch">
            <input class="input" id="doubt-input" placeholder="Ask a doubt, e.g., Why does 1/2 + 1/3 equal 5/6?" style="flex:1; min-width:220px" ${sending ? 'disabled' : ''} />
            <button type="submit" class="btn btn-primary" id="doubt-send-btn" ${sending ? 'disabled' : ''}>
              ${sending ? 'Thinking...' : 'Ask LEARNOVA'}
            </button>
          </form>
        </div>
      `;

      const box = document.getElementById('chat-box');
      if (box) box.scrollTop = box.scrollHeight;

      container.querySelectorAll('[data-depth]').forEach((b) => {
        b.addEventListener('click', () => { depth = b.dataset.depth; draw(); });
      });

      container.querySelectorAll('[data-starter]').forEach((b) => {
        b.addEventListener('click', () => {
          document.getElementById('doubt-input').value = b.dataset.starter;
          document.getElementById('doubt-form').dispatchEvent(new Event('submit'));
        });
      });

      document.getElementById('doubt-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('doubt-input');
        const q = input.value.trim();
        if (!q || sending) return;

        sending = true;
        chatHistory.push({ role: 'user', content: q });
        draw();

        try {
          const res = await apiRequest('/ask-learnova', {
            method: 'POST',
            body: { question: q, depth, topicId: topicId || null }
          });
          chatHistory.push({ role: 'assistant', content: res.reply.content });
          if (res.reply.uncertaintyNotice) showToast(res.reply.uncertaintyNotice, 'info');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          sending = false;
          draw();
        }
      });
    }

    draw();
  } catch (err) {
    container.innerHTML = `<div class="card text-rose">Could not open Ask LEARNOVA: ${escapeHtml(err.message)}</div>`;
  }
}
