import { apiRequest, setToken } from '../api.js';
import { state, navigate } from '../state.js';
import { showToast } from '../components/modal.js';

export function renderLanding(container) {
  container.innerHTML = `
    <header class="topbar">
      <div class="brand-logo" style="margin-bottom:0">
        <div class="brand-orb">L</div>
        <span>LEARNOVA</span>
      </div>
      <div class="flex-gap">
        <a href="#preview-pillars" class="btn btn-ghost btn-sm">Explore Preview</a>
        <button type="button" class="btn btn-secondary btn-sm" id="nav-login-btn">Log In</button>
        <button type="button" class="btn btn-primary btn-sm" id="nav-enter-btn">Enter LEARNOVA</button>
      </div>
    </header>

    <section class="landing-hero" style="background-image:url('/assets/images/portal-nexus.jpg')">
      <div class="landing-hero-inner">
        <span class="badge badge-gold mb-2">Interactive AI Learning Universe</span>
        <h1 class="font-display" style="font-size:clamp(2rem, 4.4vw, 3.6rem); max-width:720px">
          WELCOME TO LEARNOVA
        </h1>
        <p style="font-size:1.25rem; color:var(--accent-cyan); font-weight:600; margin-bottom:0.75rem">
          Your knowledge. Your universe. Your journey.
        </p>
        <p class="text-secondary" style="max-width:600px; margin-bottom:1.6rem">
          Discover *why* concepts click instead of memorising answers. Explore Fantasy Dynasties, solve mysteries with AI Knowledge Detective, experiment inside Parallel Universes, and watch your Knowledge DNA grow.
        </p>
        <div class="flex-gap">
          <button type="button" class="btn btn-gold" id="hero-enter-btn" style="padding:0.85rem 1.7rem; font-size:1.02rem">
            ENTER MY UNIVERSE
          </button>
          <button type="button" class="btn btn-primary" id="hero-demo-btn">
            Try Rahul's Demo Journey
          </button>
          <button type="button" class="btn btn-secondary" id="hero-login-btn">
            I Already Have an Account
          </button>
        </div>
      </div>
    </section>

    <section id="preview-pillars" class="page-content">
      <div class="text-center" style="margin-bottom:1.8rem">
        <h2 class="font-display">Four Signature Experiences</h2>
        <p class="text-muted">Built to understand how you think—never to rush or punish you.</p>
      </div>

      <div class="cards-grid">
        <article class="card card-cyan">
          <span class="badge badge-cyan mb-2">01 · Mystery Solver</span>
          <h3>AI Knowledge Detective</h3>
          <p class="text-muted">Instead of just marking an answer wrong, LEARNOVA investigates possible misconceptions, offers progressive clues, and lets you solve the mystery yourself.</p>
        </article>
        <article class="card card-gold">
          <span class="badge badge-gold mb-2">02 · Live Simulation</span>
          <h3>Learning Parallel Universe</h3>
          <p class="text-muted">Explore World A vs World B side by side—change Python variables, algebra terms, physics speeds, or pH drops and watch the outcome transform live.</p>
        </article>
        <article class="card">
          <span class="badge badge-emerald mb-2">03 · Concept Map</span>
          <h3>Knowledge DNA</h3>
          <p class="text-muted">A living visual map connecting every concept you explore, showing strong foundations, areas needing practice, and how topics unlock one another.</p>
        </article>
        <article class="card">
          <span class="badge badge-violet mb-2">04 · Spaced Revision</span>
          <h3>Future Self Challenge</h3>
          <p class="text-muted">Revisit tricky concepts later through fresh scenarios—never identical repeats—and postpone anytime without guilt.</p>
        </article>
      </div>

      <div class="card mt-3" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:1.5rem; align-items:center">
        <img src="/assets/images/companions-lineup.jpg" alt="LEARNOVA AI Companions: Fox, Owl, Dragon, Robot, Fairy" style="border-radius:var(--radius-md); max-height:300px; object-fit:cover; width:100%" />
        <div>
          <span class="badge badge-gold">Choose Your AI Companion</span>
          <h2 class="font-display mt-1">Travel With a Companion Who Cheers You On</h2>
          <p class="text-secondary">Pick between the <strong>Detective Fox</strong>, <strong>Magical Owl</strong>, <strong>Baby Dragon</strong>, <strong>Friendly Robot</strong>, or <strong>Mystical Fairy</strong>. Give them a name and unlock accessories with crystals you earn through effort and curiosity.</p>
          <button type="button" class="btn btn-primary mt-2" id="preview-start-btn">Create Your Character</button>
        </div>
      </div>
    </section>
  `;

  const goRegister = () => navigate('auth', { mode: 'register' });
  const goLogin = () => navigate('auth', { mode: 'login' });

  document.getElementById('nav-enter-btn')?.addEventListener('click', goRegister);
  document.getElementById('hero-enter-btn')?.addEventListener('click', goRegister);
  document.getElementById('preview-start-btn')?.addEventListener('click', goRegister);
  document.getElementById('nav-login-btn')?.addEventListener('click', goLogin);
  document.getElementById('hero-login-btn')?.addEventListener('click', goLogin);

  document.getElementById('hero-demo-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Opening Rahul’s Universe...';
    try {
      const res = await apiRequest('/auth/demo-login', { method: 'POST' });
      setToken(res.token);
      state.profile = res.profile;
      state.preferences = res.preferences;
      showToast('Welcome to Rahul’s learning universe!', 'success');
      navigate('dashboard');
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = "Try Rahul's Demo Journey";
    }
  });
}
