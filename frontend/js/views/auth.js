import { apiRequest, setToken } from '../api.js';
import { state, navigate } from '../state.js';
import { showToast } from '../components/modal.js';

export function renderAuth(container) {
  let mode = state.params?.mode || 'login';

  function draw() {
    container.innerHTML = `
      <div class="page-content" style="min-height:100vh; display:grid; place-items:center">
        <div class="card" style="max-width:940px; width:100%; padding:0; overflow:hidden; display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr))">
          <div style="position:relative; min-height:280px; background:url('/assets/images/sky-citadel.jpg') center/cover">
            <div style="position:absolute; inset:0; background:linear-gradient(180deg, rgba(8,13,26,0.25), rgba(8,13,26,0.9)); padding:1.75rem; display:flex; flex-direction:column; justify-content:space-between">
              <button type="button" class="btn btn-ghost btn-sm" id="back-landing-btn" style="align-self:flex-start; background:rgba(8,13,26,0.7)">← Back</button>
              <div>
                <h2 class="font-display text-gold">Enter the Sky Citadel</h2>
                <p class="text-secondary" style="font-size:0.92rem">Safe, student-centered learning across Python, Mathematics, Physics, Chemistry, and Logic.</p>
              </div>
            </div>
          </div>

          <div style="padding:2rem">
            <div class="flex-gap mb-2">
              <button type="button" class="btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-ghost'}" id="tab-login">Log In</button>
              <button type="button" class="btn btn-sm ${mode === 'register' ? 'btn-primary' : 'btn-ghost'}" id="tab-register">Sign Up</button>
              <button type="button" class="btn btn-sm ${mode === 'recover' ? 'btn-primary' : 'btn-ghost'}" id="tab-recover">Recover</button>
            </div>

            <h2 class="font-display">
              ${mode === 'login' ? 'Welcome Back, Explorer' : mode === 'register' ? 'Begin Your Journey' : 'Password Recovery'}
            </h2>
            <p class="text-muted mb-2" style="font-size:0.9rem">
              ${mode === 'login' ? 'Sign in to resume your Dynasties and Knowledge DNA.' : mode === 'register' ? 'Create an account in seconds—only essential learning info needed.' : 'Enter your email and a new password to restore access.'}
            </p>

            <form id="auth-form">
              ${mode === 'register' ? `
                <div class="field">
                  <label for="auth-username">Display Name / Username</label>
                  <input class="input" id="auth-username" type="text" required minlength="2" maxlength="32" placeholder="e.g., Rahul" />
                </div>
              ` : ''}

              <div class="field">
                <label for="auth-email">Email</label>
                <input class="input" id="auth-email" type="email" required placeholder="student@learnova.edu" />
              </div>

              <div class="field">
                <label for="auth-password">${mode === 'recover' ? 'New Password' : 'Password'}</label>
                <input class="input" id="auth-password" type="password" required minlength="6" placeholder="At least 6 characters" />
              </div>

              <div id="auth-error" class="text-rose" style="font-size:0.88rem; margin-bottom:0.75rem" role="alert"></div>

              <button type="submit" class="btn btn-gold" style="width:100%" id="auth-submit-btn">
                ${mode === 'login' ? 'Enter LEARNOVA' : mode === 'register' ? 'Create Account & Choose Avatar' : 'Update Password'}
              </button>
            </form>

            <div style="border-top:1px solid var(--border-subtle); margin-top:1.25rem; padding-top:1rem">
              <p class="text-muted" style="font-size:0.82rem; margin-bottom:0.5rem">Want to preview the full journey immediately?</p>
              <button type="button" class="btn btn-secondary btn-sm" id="quick-demo-btn" style="width:100%">
                Instant Demo Login (Rahul — rahul@learnova.edu)
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('back-landing-btn')?.addEventListener('click', () => navigate('landing'));
    document.getElementById('tab-login')?.addEventListener('click', () => { mode = 'login'; draw(); });
    document.getElementById('tab-register')?.addEventListener('click', () => { mode = 'register'; draw(); });
    document.getElementById('tab-recover')?.addEventListener('click', () => { mode = 'recover'; draw(); });

    document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('auth-error');
      const btn = document.getElementById('auth-submit-btn');
      errBox.textContent = '';
      btn.disabled = true;

      const email = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-password').value;

      try {
        if (mode === 'recover') {
          const res = await apiRequest('/auth/recover', {
            method: 'POST',
            body: { email, newPassword: password }
          });
          showToast(res.message, 'success');
          mode = 'login';
          draw();
          return;
        }

        const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
        const body = mode === 'register'
          ? { email, password, username: document.getElementById('auth-username').value.trim() }
          : { email, password };

        const res = await apiRequest(endpoint, { method: 'POST', body });
        setToken(res.token);
        state.profile = res.profile;
        state.preferences = res.preferences;
        showToast(`Welcome, ${res.profile.username}!`, 'success');
        navigate(res.profile.onboarding_completed ? 'dashboard' : 'onboarding');
      } catch (err) {
        errBox.textContent = err.message;
        btn.disabled = false;
      }
    });

    document.getElementById('quick-demo-btn')?.addEventListener('click', async () => {
      try {
        const res = await apiRequest('/auth/demo-login', { method: 'POST' });
        setToken(res.token);
        state.profile = res.profile;
        state.preferences = res.preferences;
        showToast('Logged in as Rahul (Demo Student)', 'success');
        navigate('dashboard');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  draw();
}
