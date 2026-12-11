// app/about/page.tsx — what g4f Studio is, in plain words.

import Link from 'next/link';
import { site } from '@/lib/site';

export const metadata = {
  title: 'About',
  description: 'g4f Studio is a type specimen book for the gpt4free API. Built with the Awwwards skill.',
};

export default function AboutPage() {
  return (
    <div className="page">
      <section className="section" aria-labelledby="about-title">
        <div className="container">
          <div className="section-head">
            <span className="section-head__label" id="about-title">About</span>
            <h1 className="section-head__title" data-split="lines">A specimen book for 184+ models</h1>
          </div>
          <div className="prose" data-reveal>
            <p>
              <strong>g4f Studio</strong> is a front-end for <a href={site.sourceUrl} className="link" target="_blank" rel="noopener noreferrer">gpt4free (g4f) v{site.version}</a>, an open-source project that routes requests to 184+ AI models from {site.providerCount} providers, free, under the {site.license} license.
            </p>
            <p>
              The design treats the catalog as a <em>type specimen book</em>: each model is a specimen with a name, a foundry, a number, and a one-line character. Browsing the catalog flips through specimens. The chat is a proof, set in the chosen specimen. This concept is borrowed from type foundries because the relationship a foundry has to many typefaces is the same relationship g4f has to many AI models: one interface, many voices.
            </p>
            <h2>What works</h2>
            <ul>
              <li>184+ models from 95 providers, fetched live from the g4f API.</li>
              <li>Streaming chat via the OpenAI-compatible <code>/v1/chat/completions</code> endpoint.</li>
              <li>Same-origin proxy through Next.js route handlers, so the browser only ever calls relative URLs.</li>
              <li>Reduced-motion and no-JS paths keep all content visible.</li>
            </ul>
            <h2>What doesn&apos;t</h2>
            <ul>
              <li>Some models are rate-limited per provider. If a chat fails, switching providers in the g4f server config usually fixes it. The studio defaults to <code>Gemini</code>, which has been the most reliable in this build.</li>
              <li>The catalog updates whenever the g4f API changes. Numbers and counts in this site reflect the live API at the moment you load the page.</li>
            </ul>
            <h2>How it was built</h2>
            <p>
              Next.js 16, TypeScript, GSAP, Lenis. Plain CSS with design tokens, no Tailwind. Fonts from Fontshare (Clash Grotesk, Switzer) and Google (JetBrains Mono). The methodology is the <a href="https://github.com/juliobsz/skills" className="link" target="_blank" rel="noopener noreferrer">Awwwards skill</a> by juliobsz: concept first, art direction second, build third, QA in a browser.
            </p>
            <p>
              The concept, palette, type, motion verb and composition plan are written down in <Link href="/DESIGN.md" className="link">DESIGN.md</Link>. The source is on GitHub at <a href={site.sourceUrl} className="link" target="_blank" rel="noopener noreferrer">{site.sourceUrl.replace('https://', '')}</a>.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
