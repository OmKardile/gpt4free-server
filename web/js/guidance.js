/* ============================================================
   guidance.js — onboarding tour, tooltips, help modal, toasts
   ============================================================ */

/* ----- Toast notifications ----- */
const Toast = (() => {
  function show(msg, type = 'info', ms = 3500) {
    const c = document.getElementById('toast-container');
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => {
      t.classList.add('fade-out');
      setTimeout(() => t.remove(), 250);
    }, ms);
  }
  return { show };
})();

/* ----- Tooltip ----- */
const Tooltip = (() => {
  let tip = null;
  function init() {
    tip = document.getElementById('tooltip');
    document.addEventListener('mouseover', (e) => {
      const target = e.target.closest('[title]');
      if (!target) return;
      const text = target.getAttribute('title');
      if (!text) return;
      // Hide native tooltip
      target.dataset.title = text;
      target.removeAttribute('title');
      show(text, e.clientX, e.clientY);
    });
    document.addEventListener('mouseout', (e) => {
      const target = e.target.closest('[data-title]');
      if (!target) return;
      target.setAttribute('title', target.dataset.title);
      delete target.dataset.title;
      hide();
    });
    document.addEventListener('mousemove', (e) => {
      if (tip && !tip.hidden) {
        position(tip, e.clientX, e.clientY);
      }
    });
  }
  function show(text, x, y) {
    tip.textContent = text;
    tip.hidden = false;
    position(tip, x, y);
  }
  function hide() {
    if (tip) tip.hidden = true;
  }
  function position(el, x, y) {
    el.style.left = `${x + 12}px`;
    el.style.top  = `${y + 12}px`;
    // Keep inside viewport
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth)  el.style.left = `${window.innerWidth - r.width - 8}px`;
    if (r.bottom > window.innerHeight) el.style.top  = `${y - r.height - 12}px`;
  }
  return { init, show, hide };
})();

/* ----- Help / onboarding modal ----- */
const Guidance = (() => {
  function init() {
    document.getElementById('help-btn').addEventListener('click', openHelp);
    document.querySelectorAll('[data-tour-tab]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal('help-modal');
        const tab = el.dataset.tourTab;
        const tabBtn = document.querySelector(`.tab[data-tab="${tab}"]`);
        if (tabBtn) tabBtn.click();
      });
    });
    document.getElementById('dont-show-tour').addEventListener('change', (e) => {
      Settings.save({ seenTour: e.target.checked });
    });
    // Show tour on first visit
    const s = Settings.load();
    if (!s.seenTour) {
      setTimeout(openHelp, 600);
    }
  }

  function openHelp() {
    document.getElementById('help-modal').hidden = false;
    document.getElementById('dont-show-tour').querySelector('input').checked = false;
  }
  function closeModal(id) { document.getElementById(id).hidden = true; }

  function announceReady() {
    // Connection pill status
    const pill = document.getElementById('connection-pill');
    pill.className = 'pill pill-unknown';
    pill.querySelector('.pill-text').textContent = 'checking…';
  }
  function announceConnected(modelCount) {
    const pill = document.getElementById('connection-pill');
    pill.className = 'pill pill-ok';
    pill.querySelector('.pill-text').textContent = `${modelCount} models`;
    pill.title = `Connected — ${modelCount} models available`;
  }
  function announceDisconnected(err) {
    const pill = document.getElementById('connection-pill');
    pill.className = 'pill pill-error';
    pill.querySelector('.pill-text').textContent = 'offline';
    pill.title = `Cannot reach API: ${err || 'unknown error'}`;
  }
  function announceWarn(msg) {
    const pill = document.getElementById('connection-pill');
    pill.className = 'pill pill-warn';
    pill.querySelector('.pill-text').textContent = 'degraded';
    pill.title = msg;
  }

  return {
    init, openHelp,
    announceReady, announceConnected, announceDisconnected, announceWarn,
  };
})();

// Modal escape-key handler
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay:not([hidden])').forEach(m => m.hidden = true);
  }
});
