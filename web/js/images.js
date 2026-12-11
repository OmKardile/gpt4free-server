/* ============================================================
   images.js — image generation tab
   ============================================================ */

const Images = (() => {
  function init() {
    document.getElementById('generate-image-btn').addEventListener('click', generate);
    document.getElementById('image-prompt').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate();
    });
  }

  async function generate() {
    const prompt = document.getElementById('image-prompt').value.trim();
    if (!prompt) {
      Toast.show('Enter a prompt first', 'warn');
      return;
    }
    const model   = document.getElementById('image-model').value;
    const aspect  = document.getElementById('image-aspect').value;
    const fmt     = document.getElementById('image-format').value;
    const count   = parseInt(document.getElementById('image-count').value) || 1;

    const btn = document.getElementById('generate-image-btn');
    const label = btn.querySelector('.btn-label');
    const spinner = btn.querySelector('.btn-spinner');
    const results = document.getElementById('image-results');

    btn.disabled = true;
    label.textContent = 'Generating…';
    spinner.style.display = '';

    // Show placeholders
    const placeholders = [];
    for (let i = 0; i < count; i++) {
      const ph = document.createElement('div');
      ph.className = 'image-card-loading';
      ph.innerHTML = '<div class="btn-spinner"></div><div>Generating image ' + (i + 1) + '…</div>';
      results.appendChild(ph);
      placeholders.push(ph);
    }
    // Clear the empty placeholder if present
    const empty = results.querySelector('.image-empty');
    if (empty) empty.remove();

    try {
      const resp = await g4fAPI.generateImage({
        prompt, model, aspect_ratio: aspect,
        response_format: fmt, n: count,
      });
      const data = resp.data || [];
      placeholders.forEach(ph => ph.remove());
      if (data.length === 0) {
        Toast.show('No images returned', 'error');
        return;
      }
      data.forEach((item, i) => {
        const card = document.createElement('div');
        card.className = 'image-card';
        let src;
        if (item.b64_json) src = `data:image/png;base64,${item.b64_json}`;
        else src = item.url;
        card.innerHTML = `<img src="${src}" alt="${escapeHtml(prompt)}">`;
        const actions = document.createElement('div');
        actions.className = 'image-card-actions';
        const dl = document.createElement('button');
        dl.className = 'msg-action-btn';
        dl.textContent = 'Download';
        dl.addEventListener('click', () => downloadImage(src, `g4f-image-${Date.now()}-${i}.png`));
        const copyUrl = document.createElement('button');
        copyUrl.className = 'msg-action-btn';
        copyUrl.textContent = 'Copy URL';
        copyUrl.addEventListener('click', () => {
          navigator.clipboard.writeText(src);
          Toast.show('Image URL copied', 'success', 1500);
        });
        actions.appendChild(dl);
        if (item.url) actions.appendChild(copyUrl);
        card.appendChild(actions);
        results.appendChild(card);
      });
      Toast.show(`Generated ${data.length} image${data.length > 1 ? 's' : ''}`, 'success');
    } catch (err) {
      placeholders.forEach(ph => ph.remove());
      const msg = err.message || 'Unknown error';
      const card = document.createElement('div');
      card.className = 'image-card-loading';
      card.style.color = 'var(--danger)';
      card.style.width = '320px';
      card.style.height = 'auto';
      card.style.padding = '20px';
      card.innerHTML = `<div>❌</div><div>Generation failed: ${escapeHtml(msg)}<br><br><small style="color: var(--text-dim);">Free tier rate limit: 1 image / 45s / IP. Try again in a minute, or change model.</small></div>`;
      results.appendChild(card);
      Toast.show('Image generation failed', 'error');
    } finally {
      btn.disabled = false;
      label.textContent = 'Generate image';
      spinner.style.display = 'none';
    }
  }

  function downloadImage(src, filename) {
    if (src.startsWith('data:')) {
      const a = document.createElement('a');
      a.href = src;
      a.download = filename;
      a.click();
    } else {
      // Fetch then download (avoids CORS issues)
      fetch(src).then(r => r.blob()).then(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }).catch(() => {
        // Fallback — open in new tab
        window.open(src, '_blank');
      });
    }
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  return { init };
})();
