/* ============================================================
   api.js — g4f API client wrapper
   A tiny OpenAI-compatible client for the g4f server. Handles:
     - GET /v1/models
     - POST /v1/chat/completions (streaming + non-streaming)
     - POST /v1/images/generations
     - AbortController-based cancellation
   ============================================================ */

const g4fAPI = (() => {
  // Default base URL — relative path so the SPA talks to the SAME origin
  // it's served from. The web server (scripts/serve_web.py) proxies /v1/*
  // to the g4f API at http://127.0.0.1:8080/v1 inside the sandbox.
  // This works whether the SPA is opened via http://localhost:3000/ or a
  // public preview URL — no CORS issues, no localhost mismatch.
  // Users can still override this in Settings (e.g. http://localhost:8080/v1
  // for direct LAN access). Stored in localStorage.
  const DEFAULT_BASE_URL = '/v1';
  const DEFAULT_API_KEY   = 'any';

  function getBaseUrl() {
    return localStorage.getItem('g4f.baseUrl') || DEFAULT_BASE_URL;
  }
  function getApiKey() {
    return localStorage.getItem('g4f.apiKey') || DEFAULT_API_KEY;
  }
  function setConfig(baseUrl, apiKey) {
    localStorage.setItem('g4f.baseUrl', baseUrl);
    localStorage.setItem('g4f.apiKey', apiKey);
  }

  function headers(json = true) {
    const h = {
      'Authorization': `Bearer ${getApiKey()}`,
    };
    if (json) h['Content-Type'] = 'application/json';
    return h;
  }

  async function checkConnection() {
    // Returns { ok, status, models, error }
    try {
      const r = await fetch(`${getBaseUrl()}/models`, {
        method: 'GET',
        headers: headers(false),
      });
      if (!r.ok) {
        return { ok: false, status: r.status, error: `HTTP ${r.status}` };
      }
      const data = await r.json();
      return {
        ok: true,
        status: 200,
        models: (data.data || []).map(m => m.id),
        count: (data.data || []).length,
      };
    } catch (err) {
      return { ok: false, status: 0, error: err.message };
    }
  }

  async function listModels() {
    const r = await fetch(`${getBaseUrl()}/models`, { headers: headers(false) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    return data.data || [];
  }

  /**
   * Send a chat completion.
   * @param {object} opts
   *   - messages: array of {role, content}
   *   - model: string (default "auto")
   *   - provider: string (optional, e.g. "Gemini")
   *   - stream: bool (default false)
   *   - temperature, max_tokens, etc.
   *   - signal: AbortSignal (for cancellation)
   *   - onToken: function(contentDelta) — called per token when streaming
   *   - onDone: function(fullResponse) — called with full text when finished
   *   - onError: function(error)
   * @returns {Promise<object>} — full response (for non-streaming)
   *         or { streamed: true } (for streaming, after onDone fires)
   */
  async function chat(opts) {
    const body = {
      model: opts.model || 'auto',
      messages: opts.messages,
      stream: !!opts.stream,
    };
    if (opts.temperature !== undefined) body.temperature = opts.temperature;
    if (opts.max_tokens  !== undefined) body.max_tokens  = opts.max_tokens;

    const url = new URL(`${getBaseUrl()}/chat/completions`);
    if (opts.provider) url.searchParams.set('provider', opts.provider);

    if (opts.stream) {
      return streamChat(url, body, opts);
    } else {
      const r = await fetch(url, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(body),
        signal: opts.signal,
      });
      if (!r.ok) {
        let msg = `HTTP ${r.status}`;
        try { const j = await r.json(); msg = j.error?.message || msg; } catch {}
        throw new Error(msg);
      }
      return r.json();
    }
  }

  async function streamChat(url, body, opts) {
    const r = await fetch(url, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body),
      signal: opts.signal,
    });
    if (!r.ok) {
      let msg = `HTTP ${r.status}`;
      try { const j = await r.json(); msg = j.error?.message || msg; } catch {}
      throw new Error(msg);
    }
    if (!r.body) {
      // No streaming support in this browser — fall back to JSON
      const j = await r.json();
      const text = j.choices?.[0]?.message?.content || '';
      if (opts.onToken) opts.onToken(text);
      if (opts.onDone) opts.onDone(text, j);
      return { streamed: true, response: j };
    }

    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let full = '';
    let lastProvider = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;
        const payload = trimmed.slice(6);
        if (payload === '[DONE]') {
          if (opts.onDone) opts.onDone(full, { provider: lastProvider });
          return { streamed: true };
        }
        try {
          const chunk = JSON.parse(payload);
          lastProvider = chunk.provider || lastProvider;
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            if (opts.onToken) opts.onToken(delta);
          }
          const finish = chunk.choices?.[0]?.finish_reason;
          if (finish === 'stop' && opts.onDone) {
            opts.onDone(full, { provider: lastProvider });
            return { streamed: true };
          }
        } catch (e) {
          // ignore malformed chunk
        }
      }
    }
    if (opts.onDone) opts.onDone(full, { provider: lastProvider });
    return { streamed: true };
  }

  /**
   * Generate an image.
   * @param {object} opts
   *   - prompt, model, n, response_format, width, height, aspect_ratio
   *   - signal: AbortSignal
   * @returns {Promise<object>} — { created, data: [{url|b64_json}] }
   */
  async function generateImage(opts) {
    const body = {
      model: opts.model || 'flux',
      prompt: opts.prompt,
      n: opts.n || 1,
      response_format: opts.response_format || 'b64_json',
    };
    if (opts.width)  body.width  = opts.width;
    if (opts.height) body.height = opts.height;
    if (opts.aspect_ratio) body.aspect_ratio = opts.aspect_ratio;

    const r = await fetch(`${getBaseUrl()}/images/generations`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body),
      signal: opts.signal,
    });
    if (!r.ok) {
      let msg = `HTTP ${r.status}`;
      try { const j = await r.json(); msg = j.error?.message || msg; } catch {}
      throw new Error(msg);
    }
    return r.json();
  }

  return {
    getBaseUrl, getApiKey, setConfig,
    checkConnection, listModels,
    chat, generateImage,
  };
})();
