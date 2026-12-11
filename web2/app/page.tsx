// app/page.tsx — the home page: hero, statement, featured specimens,
// foundries, footer.

import Link from 'next/link';
import { featured, foundries, statement, site, colophon } from '@/lib/site';
import { ModelIndex } from './model-index';

export default function Home() {
  return (
    <div className="page">
      {/* ----- Hero ----- */}
      <section className="hero" aria-labelledby="hero-title">
        <h1 className="hero__display" id="hero-title" data-split="lines" data-intro>
          g4f <span className="accent">Studio</span>
        </h1>
        <p className="hero__sub" data-reveal>
          <span className="label">A specimen book of {site.providerCount === 95 ? '184+' : '184+'} models</span>
          One interface for 184+ AI models from 95 providers. Free, MIT licensed, no API key. Set the type, send a proof, see what comes back.
        </p>
        <div className="hero__cta" data-reveal>
          <Link href="/chat" className="btn">
            <span className="btn__fill" aria-hidden="true"></span>
            Open the studio <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {/* ----- Statement ----- */}
      <section className="section" aria-labelledby="statement-title">
        <div className="container">
          <div className="section-head">
            <span className="section-head__label" id="statement-title">01 · Statement</span>
            <h2 className="section-head__title" data-split="lines">What it is</h2>
          </div>
          <p className="statement" data-reveal>
            {statement.split('Free, MIT licensed, no API key.').map((part, i, arr) => (
              i < arr.length - 1 ? <span key={i}>{part}<span className="accent">Free, MIT licensed, no API key.</span></span> : <span key={i}>{part}</span>
            ))}
          </p>
        </div>
      </section>

      {/* ----- Featured specimens ----- */}
      <section className="section" aria-labelledby="featured-title">
        <div className="container">
          <div className="section-head">
            <span className="section-head__label" id="featured-title">02 · Specimens</span>
            <h2 className="section-head__title" data-split="lines">Featured models</h2>
          </div>
          <ModelIndex specimens={featured} />
          <p style={{ marginTop: '2rem', fontSize: 'var(--t-s)', color: 'var(--muted)' }}>
            <Link href="/models" className="link">View all 184+ in the catalog</Link> · Live from the g4f API.
          </p>
        </div>
      </section>

      {/* ----- Foundries ----- */}
      <section className="section" aria-labelledby="foundries-title">
        <div className="container">
          <div className="section-head">
            <span className="section-head__label" id="foundries-title">03 · Foundries</span>
            <h2 className="section-head__title" data-split="lines">Providers, as foundries</h2>
          </div>
          <ul className="foundries">
            {foundries.map((f) => (
              <li className="foundry" key={f.slug} data-reveal>
                <span className="foundry__name">{f.name}</span>
                <span className="foundry__count tabular">{f.models.toString().padStart(3, '0')}</span>
                <span className="foundry__family">{f.family}</span>
                <span className="foundry__note">{f.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ----- Footer ----- */}
      <footer className="footer" aria-labelledby="footer-title">
        <div className="container">
          <h2 className="footer__name" id="footer-title" data-split="lines">g4f Studio</h2>
          <div className="footer__cols">
            <div className="footer__col">
              <div className="footer__label">The studio</div>
              <p style={{ fontSize: 'var(--t-s)', color: 'var(--muted)', maxWidth: '24rem' }}>
                {site.description}
              </p>
            </div>
            <div className="footer__col">
              <div className="footer__label">Pages</div>
              <ul className="footer__list">
                <li><Link href="/">Index</Link></li>
                <li><Link href="/models">Catalog</Link></li>
                <li><Link href="/chat">Studio</Link></li>
                <li><Link href="/about">About</Link></li>
              </ul>
            </div>
            <div className="footer__col">
              <div className="footer__label">Source</div>
              <ul className="footer__list">
                <li><a href={site.sourceUrl} className="link" target="_blank" rel="noopener noreferrer">github.com/xtekky/gpt4free</a></li>
                <li>v{site.version} · {site.license}</li>
                <li>{site.providerCount} providers installed</li>
              </ul>
            </div>
          </div>
          <div className="footer__cols" style={{ marginTop: '3rem' }}>
            <div className="footer__col">
              <div className="footer__label">Colophon</div>
              <p style={{ fontSize: 'var(--t-s)', color: 'var(--muted)', fontFamily: 'var(--f-mono)' }}>
                Type: {colophon.type}<br />
                Built: {colophon.built}<br />
                Method: {colophon.method}
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
