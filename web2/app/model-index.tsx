// app/model-index.tsx — the index list of featured models, with the cursor-
// following floating specimen card on desktop (the signature moment of the
// specimen-book concept) and inline thumbnails on touch.

'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { gsap, ease, isTouch, prefersReducedMotion, onPage } from '@/lib/engine';
import { foundries, type Specimen } from '@/lib/site';

function foundryName(slug: string): string {
  return foundries.find((f) => f.slug === slug)?.name ?? slug;
}

export function ModelIndex({ specimens }: { specimens: Specimen[] }) {
  const previewRef = useRef<HTMLDivElement>(null);
  const previewNameRef = useRef<HTMLSpanElement>(null);
  const previewNoteRef = useRef<HTMLSpanElement>(null);
  const previewNoRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isTouch() || prefersReducedMotion()) return;
    const box = previewRef.current;
    if (!box) return;
    const nameEl = previewNameRef.current!;
    const noteEl = previewNoteRef.current!;
    const noEl = previewNoRef.current!;

    const x = gsap.quickTo(box, 'x', { duration: 0.6, ease: 'power3.out' });
    const y = gsap.quickTo(box, 'y', { duration: 0.6, ease: 'power3.out' });
    const rot = gsap.quickTo(box, 'rotate', { duration: 0.8, ease: 'power3.out' });
    let lastX = 0;

    const move = (e: PointerEvent) => {
      x(e.clientX);
      y(e.clientY);
      rot(gsap.utils.clamp(-6, 6, (e.clientX - lastX) * 0.3));
      lastX = e.clientX;
    };

    const show = (e: Event) => {
      const row = (e.currentTarget as HTMLElement).closest('[data-row]') as HTMLElement;
      if (!row) return;
      const title = row.dataset.title || '';
      const foundry = row.dataset.foundry || '';
      const note = row.dataset.note || '';
      const no = row.dataset.no || '';
      nameEl.textContent = title;
      noteEl.textContent = note;
      noEl.textContent = `spec. no. ${no}`;
      // Tag the foundry name to the title for the preview card
      nameEl.dataset.foundry = foundry;
      gsap.to(box, { autoAlpha: 1, scale: 1, duration: 0.5, ease: ease.out });
    };

    const hide = () => gsap.to(box, { autoAlpha: 0, scale: 0.85, duration: 0.4, ease: ease.out });

    const rows = document.querySelectorAll<HTMLElement>('[data-row]');
    rows.forEach((r) => {
      r.addEventListener('pointerenter', show);
      r.addEventListener('focus', show);
    });
    const list = document.querySelector('[data-index]');
    list?.addEventListener('pointerleave', hide);

    window.addEventListener('pointermove', move, { passive: true });

    return () => {
      rows.forEach((r) => {
        r.removeEventListener('pointerenter', show);
        r.removeEventListener('focus', show);
      });
      list?.removeEventListener('pointerleave', hide);
      window.removeEventListener('pointermove', move);
    };
  }, []);

  return (
    <>
      <ul className="index" data-index>
        {specimens.map((s, i) => (
          <li key={s.id}>
            <Link
              href={`/chat?model=${encodeURIComponent(s.id)}`}
              className="index__row"
              data-row
              data-title={s.id}
              data-foundry={foundryName(s.foundry)}
              data-note={s.character}
              data-no={String(i + 1).padStart(3, '0')}
            >
              <span className="index__num tabular">no. {String(i + 1).padStart(3, '0')}</span>
              <span className="index__title">{s.id}</span>
              <span className="index__foundry">{foundryName(s.foundry)}</span>
              <span className="index__arrow" aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
      {/* Floating preview card (desktop, no reduced motion) */}
      <div className="preview" ref={previewRef} aria-hidden="true">
        <span className="preview__no" ref={previewNoRef}>spec. no. 001</span>
        <span className="preview__name" ref={previewNameRef}>—</span>
        <span className="preview__note" ref={previewNoteRef}>—</span>
      </div>
    </>
  );
}
