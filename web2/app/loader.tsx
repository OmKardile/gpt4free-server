// app/loader.tsx — first-visit loader. The specimen number ticks up to 184
// while assets load, then fades to reveal the hero. The handoff is continuous:
// the loader's number sits in the same place and style as the hero display,
// so the eye reads it as one motion.

'use client';

import { useEffect, useRef } from 'react';
import { runLoader, setLoaderExit, setLoaderFormat, gsap, ease } from '@/lib/engine';

setLoaderFormat((p) => `no. ${String(Math.round(p * 184)).padStart(3, '0')}`);

setLoaderExit((root) =>
  gsap.timeline()
    .to(root.querySelector('[data-loader-count]'), {
      yPercent: -110,
      duration: 0.7,
      ease: ease.inOut,
    })
    .to(root, {
      backgroundColor: 'transparent',
      duration: 0.8,
      ease: ease.inOut,
    }, '<0.1')
    .set(root, { display: 'none' }),
);

export function Loader() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The "real progress" is whether fonts are ready and DOM is loaded.
    const realProgress = async () => {
      if (typeof document === 'undefined') return 1;
      if ((document as any).fonts?.ready) {
        await (document as any).fonts.ready;
      }
      return document.readyState === 'complete' ? 1 : 0.6;
    };
    runLoader(realProgress);
  }, []);
  return (
    <div className="loader" data-loader ref={ref}>
      <div className="loader__no" data-loader-count>no. 000</div>
      <div className="loader__label">g4f Studio · loading the specimen book</div>
    </div>
  );
}
