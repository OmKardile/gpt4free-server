// app/chat/studio.tsx — the chat client. Talks to the g4f API through the
// same-origin /v1 proxy. Streams chat completions as SSE. Keeps history
// in component state (no localStorage yet — the studio is the proof, the
// proof is set fresh each session).
//
// Reads ?model=<id> from the URL so the home index can deep-link in.

'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useCallback } from 'react';
import { foundries, defaultModel } from '@/lib/site';

type Msg = { role: 'system' | 'user' | 'assistant' | 'error'; content: string };

function foundryFor(modelId: string): string {
  const id = modelId.toLowerCase();
  if (id.startsWith('gpt') || id.startsWith('o1') || id.startsWith('o3') || id.startsWith('o4')) return 'openai';
  if (id.startsWith('gemini')) return 'google';
  if (id.startsWith('deepseek')) return 'deepseek';
  if (id.startsWith('qwen')) return 'qwen';
  if (id.startsWith('llama')) return 'meta';
  if (id.startsWith('mistral') || id.startsWith('mixtral')) return 'mistral';
  if (id.startsWith('flux')) return 'flux';
  if (id.startsWith('grok')) return 'xai';
  if (id.startsWith('command')) return 'cohere';
  if (id.startsWith('phi')) return 'microsoft';
  return 'other';
}

function foundryName(slug: string): string {
  return foundries.find((f) => f.slug === slug)?.name ?? slug;
}

export function Studio() {
  const params = useSearchParams();
  const initialModel = params.get('model') || defaultModel;

  const [models, setModels] = useState<string[]>([]);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [selected, setSelected] = useState(initialModel);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  // Fetch the live model list once.
  useEffect(() => {
    let cancelled = false;
    fetch('/v1/models', { headers: { Authorization: 'Bearer any' } })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const ids: string[] = (d.data || []).map((m: any) => m.id);
        // Drop the auto-router and the agent-tools placeholder from the picker.
        const filtered = ids.filter((id) => id !== 'auto' && id !== 'agent-tools');
        setModels(filtered);
      })
      .catch((e) => {
        if (cancelled) return;
        setModelsError(String(e?.message ?? e));
      });
    return () => { cancelled = true; };
  }, []);

  // Auto-scroll the log to the bottom as messages grow.
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;
    const userMsg: Msg = { role: 'user', content: text };
    const assistantMsg: Msg = { role: 'assistant', content: '' };
    setMessages((m) => [...m, userMsg, assistantMsg]);
    setInput('');
    setStreaming(true);
    abortRef.current = new AbortController();

    try {
      const r = await fetch('/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer any',
        },
        // No `provider` field: g4f auto-routes to the best available
        // provider for the chosen model. Earlier we hardcoded "Gemini"
        // because it was the most reliable in this build, but it gets
        // rate-limited after a few requests; auto-routing gives us a
        // fallback chain through other providers.
        body: JSON.stringify({
          model: selected,
          stream: true,
          messages: [{ role: 'user', content: text }],
        }),
        signal: abortRef.current.signal,
      });

      if (!r.ok || !r.body) {
        const txt = await r.text().catch(() => '');
        throw new Error(`HTTP ${r.status} ${txt.slice(0, 200)}`);
      }

      // Read SSE chunks: lines like `data: {...}` and `data: [DONE]`.
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith('data:')) continue;
          const data = t.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const j = JSON.parse(data);
            const delta: string = j.choices?.[0]?.delta?.content ?? '';
            if (delta) {
              setMessages((m) => {
                const next = m.slice();
                next[next.length - 1] = {
                  role: 'assistant',
                  content: (next[next.length - 1]?.content || '') + delta,
                };
                return next;
              });
            }
          } catch {
            // Ignore non-JSON keep-alive lines.
          }
        }
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        setMessages((m) => {
          const next = m.slice();
          next[next.length - 1] = {
            role: 'error',
            content: 'Cancelled.',
          };
          return next;
        });
      } else {
        setMessages((m) => {
          const next = m.slice();
          next[next.length - 1] = {
            role: 'error',
            content: `Failed: ${e?.message ?? e}. Try a different provider in the g4f server, or wait and retry.`,
          };
          return next;
        });
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [input, selected, streaming]);

  const stop = () => abortRef.current?.abort();

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const selectedFoundry = foundryFor(selected);

  return (
    <section className="studio" aria-labelledby="studio-title">
      <div className="studio__head">
        <h1 className="studio__title" id="studio-title">
          Studio
          <small>the proof</small>
        </h1>
        <div className="studio__model" aria-live="polite">
          spec. {selected} · {foundryName(selectedFoundry)}
        </div>
      </div>

      <div className="studio__body">
        <aside className="studio__picker" aria-label="Pick a specimen">
          <div className="studio__picker-head">
            {models.length > 0 ? `${models.length} specimens` : 'loading specimens…'}
          </div>
          {modelsError && (
            <p style={{ color: 'var(--accent)', fontFamily: 'var(--f-mono)', fontSize: 'var(--t-xs)' }}>
              Could not load the catalog. {modelsError}
            </p>
          )}
          <ul className="studio__picker-list">
            {models.map((id) => (
              <li
                key={id}
                className="studio__picker-item"
                role="button"
                tabIndex={0}
                aria-current={id === selected ? 'true' : undefined}
                onClick={() => setSelected(id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(id); } }}
              >
                <span className="studio__picker-name">{id}</span>
                <span className="studio__picker-foundry">{foundryName(foundryFor(id))}</span>
              </li>
            ))}
          </ul>
        </aside>

        <div className="studio__proof">
          <div className="studio__log" ref={logRef} aria-live="polite" aria-atomic={false}>
            {messages.length === 0 ? (
              <p className="studio__empty">
                Set a specimen, type a proof, send. Streaming is on by default. The model is set in the panel to the left.
              </p>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`studio__msg studio__msg--${m.role}`}
                >
                  <span className="role">{m.role === 'error' ? 'error' : m.role}</span>
                  <span>{m.content || (streaming && m.role === 'assistant' && i === messages.length - 1 ? '…' : '')}</span>
                </div>
              ))
            )}
          </div>

          <div className="studio__composer">
            <textarea
              className="studio__input"
              placeholder="type a proof…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              rows={2}
              disabled={streaming}
              aria-label="Message"
            />
            {streaming ? (
              <button className="studio__send" onClick={stop} aria-label="Stop">
                <span className="btn__fill" aria-hidden="true"></span>
                Stop
              </button>
            ) : (
              <button
                className="studio__send"
                onClick={send}
                disabled={!input.trim()}
                aria-label="Send"
              >
                <span className="btn__fill" aria-hidden="true"></span>
                Send
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
