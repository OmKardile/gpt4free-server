/* ============================================================
   settings.js — settings panel + theme management
   ============================================================ */

const Settings = (() => {
  const DEFAULTS = {
    baseUrl: 'http://localhost:8080/v1',
    apiKey: 'any',
    defaultModel: 'auto',
    defaultProvider: '',
    systemPrompt: '',
    temperature: 0.7,
    maxTokens: 2048,
    stream: true,
    saveHistory: true,
    theme: 'dark',
    seenTour: false,
  };

  function load() {
    const out = {};
    for (const k of Object.keys(DEFAULTS)) {
      const v = localStorage.getItem(`g4f.${k}`);
      if (v !== null) {
        // Try to parse JSON for non-strings
        try { out[k] = JSON.parse(v); } catch { out[k] = v; }
      } else {
        out[k] = DEFAULTS[k];
      }
    }
    return out;
  }

  function save(partial) {
    for (const [k, v] of Object.entries(partial)) {
      localStorage.setItem(`g4f.${k}`, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }

  function applyTheme(theme) {
    let actual = theme;
    if (theme === 'system') {
      actual = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', actual);
    document.querySelectorAll('.theme-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.themeSet === theme);
    });
    // Toggle moon/sun icons
    const moon = document.querySelector('#theme-toggle .icon-moon');
    const sun  = document.querySelector('#theme-toggle .icon-sun');
    if (moon && sun) {
      moon.style.display = actual === 'dark' ? '' : 'none';
      sun.style.display  = actual === 'dark' ? 'none' : '';
    }
  }

  function openModal() {
    const s = load();
    document.getElementById('settings-base-url').value = s.baseUrl;
    document.getElementById('settings-api-key').value = s.apiKey;
    document.getElementById('settings-default-model').value = s.defaultModel;
    document.getElementById('settings-default-provider').value = s.defaultProvider;
    document.getElementById('settings-system-prompt').value = s.systemPrompt;
    document.getElementById('settings-temperature').value = s.temperature;
    document.getElementById('settings-max-tokens').value = s.maxTokens;
    document.getElementById('settings-stream').checked = s.stream;
    document.getElementById('settings-save-history').checked = s.saveHistory;
    applyTheme(s.theme);
    document.getElementById('settings-modal').hidden = false;
  }

  function closeModal() {
    document.getElementById('settings-modal').hidden = true;
  }

  function saveFromForm() {
    const partial = {
      baseUrl: document.getElementById('settings-base-url').value.trim() || DEFAULTS.baseUrl,
      apiKey: document.getElementById('settings-api-key').value.trim() || DEFAULTS.apiKey,
      defaultModel: document.getElementById('settings-default-model').value.trim() || 'auto',
      defaultProvider: document.getElementById('settings-default-provider').value,
      systemPrompt: document.getElementById('settings-system-prompt').value,
      temperature: parseFloat(document.getElementById('settings-temperature').value) || 0.7,
      maxTokens: parseInt(document.getElementById('settings-max-tokens').value) || 2048,
      stream: document.getElementById('settings-stream').checked,
      saveHistory: document.getElementById('settings-save-history').checked,
    };
    save(partial);
    closeModal();
    document.dispatchEvent(new CustomEvent('g4f:settings-saved', { detail: partial }));
    Toast.show('Settings saved', 'success');
  }

  async function testConnection() {
    const baseUrl = document.getElementById('settings-base-url').value.trim();
    const apiKey = document.getElementById('settings-api-key').value.trim() || 'any';
    const result = document.getElementById('connection-test-result');
    const btn = document.getElementById('test-connection-btn');
    result.textContent = 'testing…';
    result.className = 'connection-result';
    btn.disabled = true;
    try {
      const r = await fetch(`${baseUrl}/models`, {
        headers: { 'Authorization': `Bearer ${apiKey}` },
      });
      if (r.ok) {
        const data = await r.json();
        const n = (data.data || []).length;
        result.textContent = `OK — ${n} models`;
        result.className = 'connection-result ok';
      } else {
        result.textContent = `HTTP ${r.status}`;
        result.className = 'connection-result fail';
      }
    } catch (err) {
      result.textContent = `error: ${err.message}`;
      result.className = 'connection-result fail';
    } finally {
      btn.disabled = false;
    }
  }

  function init() {
    const s = load();
    applyTheme(s.theme);

    document.getElementById('settings-btn').addEventListener('click', openModal);
    document.getElementById('save-settings-btn').addEventListener('click', saveFromForm);
    document.getElementById('test-connection-btn').addEventListener('click', testConnection);
    document.querySelectorAll('[data-close-modal]').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.dataset.closeModal;
        document.getElementById(id).hidden = true;
      });
    });
    document.querySelectorAll('.theme-btn').forEach(b => {
      b.addEventListener('click', () => {
        const t = b.dataset.themeSet;
        applyTheme(t);
        save({ theme: t });
      });
    });
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const cur = load().theme === 'system'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : load().theme;
      const next = cur === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      save({ theme: next });
    });

    // Listen for system theme changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (load().theme === 'system') applyTheme('system');
    });
  }

  return { load, save, applyTheme, openModal, closeModal, init, DEFAULTS };
})();
