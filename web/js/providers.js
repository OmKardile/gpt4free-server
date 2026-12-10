/* ============================================================
   providers.js — providers & models browser tab
   ============================================================ */

const Providers = (() => {
  let allModels = [];

  async function init() {
    document.getElementById('refresh-providers-btn').addEventListener('click', load);
    document.getElementById('provider-search').addEventListener('input', render);
    document.addEventListener('g4f:connection-ok', load);
    await load();
  }

  async function load() {
    const grid = document.getElementById('providers-grid');
    grid.innerHTML = '<div class="providers-loading">Loading models from /v1/models…</div>';
    try {
      const models = await g4fAPI.listModels();
      allModels = models;
      render();
      // Update chat tab selects too
      populateChatSelects(models);
    } catch (err) {
      grid.innerHTML = `<div class="providers-empty">Failed to load models: ${escapeHtml(err.message)}<br><br><small>Check the connection in Settings (⚙️).</small></div>`;
    }
  }

  function populateChatSelects(models) {
    const modelSel = document.getElementById('model-select');
    const provSel  = document.getElementById('provider-select');

    // Build model options (top 60 to keep the dropdown manageable)
    const ids = models.map(m => m.id).slice(0, 80);
    const currentModel = Settings.load().defaultModel;
    modelSel.innerHTML = ids.map(id =>
      `<option value="${id}" ${id === currentModel ? 'selected' : ''}>${escapeHtml(id)}</option>`
    ).join('');

    // Provider select — fixed list (g4f exposes ~95 but only a handful
    // work no-auth; we show the commonly-used ones)
    const knownProviders = [
      ['', '(auto / server default)'],
      ['DuckDuckGo', 'DuckDuckGo (no auth)'],
      ['Gemini', 'Gemini (no auth)'],
      ['Perplexity', 'Perplexity (no auth)'],
      ['Pollinations', 'Pollinations (no auth)'],
      ['Yqcloud', 'Yqcloud (no auth)'],
      ['G4FSpace', 'G4FSpace (g4f.dev)'],
      ['OpenRouterFree', 'OpenRouterFree (needs key)'],
      ['OpenRouter', 'OpenRouter (needs key)'],
    ];
    const currentProv = Settings.load().defaultProvider;
    provSel.innerHTML = knownProviders.map(([v, label]) =>
      `<option value="${v}" ${v === currentProv ? 'selected' : ''}>${label}</option>`
    ).join('');

    provSel.addEventListener('change', () => {
      Settings.save({ defaultProvider: provSel.value });
      document.getElementById('sidebar-provider').textContent = provSel.value || 'auto';
    });
    modelSel.addEventListener('change', () => {
      Settings.save({ defaultModel: modelSel.value });
      document.getElementById('sidebar-model').textContent = modelSel.value;
    });
  }

  function render() {
    const grid = document.getElementById('providers-grid');
    const q = document.getElementById('provider-search').value.toLowerCase().trim();
    const filtered = allModels.filter(m => !q || m.id.toLowerCase().includes(q));
    if (filtered.length === 0) {
      grid.innerHTML = '<div class="providers-empty">No models match your search.</div>';
      return;
    }
    grid.innerHTML = filtered.map(m => {
      const tags = (m.tags || []).map(t => {
        const cls = `tag-${t}`;
        return `<span class="tag ${cls}">${escapeHtml(t)}</span>`;
      }).join('');
      return `<div class="provider-card" data-model-id="${escapeHtml(m.id)}">
        <div class="provider-card-name">${escapeHtml(m.id)}</div>
        <div class="provider-card-tags">${tags || '<span class="tag">text</span>'}</div>
      </div>`;
    }).join('');
    grid.querySelectorAll('.provider-card').forEach(c => {
      c.addEventListener('click', () => {
        const id = c.dataset.modelId;
        // Set as default model
        Settings.save({ defaultModel: id });
        const sel = document.getElementById('model-select');
        if (sel) sel.value = id;
        document.getElementById('sidebar-model').textContent = id;
        Toast.show(`Default model set to ${id}`, 'success', 1800);
      });
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  return { init, load };
})();
