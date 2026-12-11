/* ============================================================
   app.js — main app bootstrap
   - tab switching
   - sidebar toggle
   - keyboard shortcuts
   - connection polling
   ============================================================ */

const App = (() => {
  let pollTimer = null;

  function init() {
    // Init modules in order
    Tooltip.init();
    Settings.init();
    Guidance.init();
    Chat.init();
    Images.init();
    Providers.init();

    // Tabs
    document.querySelectorAll('.tab').forEach(t => {
      t.addEventListener('click', () => switchTab(t.dataset.tab));
    });

    // Sidebar toggle
    document.getElementById('sidebar-toggle').addEventListener('click', toggleSidebar);

    // Keyboard shortcuts
    document.addEventListener('keydown', handleShortcuts);

    // Apply settings to UI
    applySettingsToUI();

    // Start polling connection
    pollConnection();
    pollTimer = setInterval(pollConnection, 30000);

    // Listen for settings changes
    document.addEventListener('g4f:settings-saved', () => {
      applySettingsToUI();
      pollConnection();
    });
  }

  function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === tab));
    document.querySelectorAll('.tab-panel').forEach(p =>
      p.classList.toggle('active', p.dataset.panel === tab));
  }

  function toggleSidebar() {
    document.querySelector('.layout').classList.toggle('sidebar-hidden');
  }

  function handleShortcuts(e) {
    const isMod = e.ctrlKey || e.metaKey;
    if (isMod && !e.shiftKey) {
      const map = { '1': 'chat', '2': 'images', '3': 'providers', '4': 'docs' };
      if (map[e.key]) { e.preventDefault(); switchTab(map[e.key]); return; }
      if (e.key === 'b') { e.preventDefault(); toggleSidebar(); return; }
      if (e.key === ',') { e.preventDefault(); Settings.openModal(); return; }
    }
    if (isMod && e.shiftKey && e.key === 'N') {
      e.preventDefault(); Chat.newChat();
    }
    if (e.key === '?' && !isMod && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      Guidance.openHelp();
    }
  }

  function applySettingsToUI() {
    const s = Settings.load();
    document.getElementById('sidebar-model').textContent = s.defaultModel;
    document.getElementById('sidebar-provider').textContent = s.defaultProvider || 'auto';
    document.getElementById('stream-toggle').checked = s.stream;
  }

  async function pollConnection() {
    Guidance.announceReady();
    const r = await g4fAPI.checkConnection();
    if (r.ok) {
      Guidance.announceConnected(r.count);
      document.dispatchEvent(new CustomEvent('g4f:connection-ok', { detail: r }));
    } else {
      Guidance.announceDisconnected(r.error);
    }
  }

  return { init, pollConnection };
})();

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
