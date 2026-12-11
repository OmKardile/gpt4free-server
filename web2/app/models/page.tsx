// app/models/page.tsx — the catalog. A live grid of every specimen from the
// g4f API, rendered as specimen sheets with a 1px frame.

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

function foundryFor(modelId: string): { name: string; family: string } {
  const id = modelId.toLowerCase();
  if (id.startsWith('gpt') || id.startsWith('o1') || id.startsWith('o3') || id.startsWith('o4')) return { name: 'OpenAI', family: 'GPT · o-series' };
  if (id.startsWith('gemini')) return { name: 'Google', family: 'Gemini' };
  if (id.startsWith('deepseek')) return { name: 'DeepSeek', family: 'DeepSeek · R1' };
  if (id.startsWith('qwen')) return { name: 'Qwen', family: 'Qwen 2.5 · 3' };
  if (id.startsWith('llama')) return { name: 'Meta', family: 'Llama' };
  if (id.startsWith('mistral') || id.startsWith('mixtral')) return { name: 'Mistral', family: 'Mistral · Mixtral' };
  if (id.startsWith('flux')) return { name: 'Black Forest Labs', family: 'FLUX' };
  if (id.startsWith('grok')) return { name: 'xAI', family: 'Grok' };
  if (id.startsWith('command')) return { name: 'Cohere', family: 'Command' };
  if (id.startsWith('phi')) return { name: 'Microsoft', family: 'Phi' };
  return { name: 'Other', family: 'various' };
}

export default function CatalogPage() {
  const [models, setModels] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('');

  useEffect(() => {
    fetch('/v1/models', { headers: { Authorization: 'Bearer any' } })
      .then((r) => r.json())
      .then((d) => setModels((d.data || []).map((m: any) => m.id)))
      .catch((e) => setError(String(e?.message ?? e)));
  }, []);

  const visible = models.filter((id) => !filter || id.includes(filter.toLowerCase()));

  return (
    <div className="page">
      <section className="section" aria-labelledby="catalog-title">
        <div className="container">
          <div className="section-head">
            <span className="section-head__label" id="catalog-title">Catalog</span>
            <h1 className="section-head__title" data-split="lines">
              {models.length > 0 ? `${models.length} specimens` : 'Catalog'}
            </h1>
          </div>
          <p style={{ fontSize: 'var(--t-s)', color: 'var(--muted)', marginBottom: '2rem', maxWidth: '38rem' }}>
            Live from the g4f API. Every model is a specimen: a name, a foundry, a number. Click any to open it in the studio.
          </p>
          <div style={{ marginBottom: '2rem', display: 'flex', gap: '0.6rem', alignItems: 'baseline' }}>
            <label htmlFor="filter" style={{ fontFamily: 'var(--f-mono)', fontSize: 'var(--t-xs)', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Filter
            </label>
            <input
              id="filter"
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="gpt, gemini, flux…"
              style={{
                flex: '0 1 18rem',
                padding: '0.5rem 0.8rem',
                border: '1px solid var(--line)',
                background: 'var(--ground)',
                fontFamily: 'var(--f-mono)',
                fontSize: 'var(--t-s)',
                color: 'var(--ink)',
              }}
            />
          </div>
          {error && (
            <p style={{ color: 'var(--accent)', fontFamily: 'var(--f-mono)', fontSize: 'var(--t-s)' }}>
              Could not load the catalog: {error}
            </p>
          )}
          <div className="catalog" data-reveal>
            {visible.map((id, i) => {
              const f = foundryFor(id);
              return (
                <Link
                  key={id}
                  href={`/chat?model=${encodeURIComponent(id)}`}
                  className="specimen-card"
                >
                  <span className="specimen-card__no">no. {String(i + 1).padStart(3, '0')}</span>
                  <span className="specimen-card__name">{id}</span>
                  <span className="specimen-card__foundry">{f.name} · {f.family}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
