// app/frame.tsx — the four-corner frame that wraps every page.
// Name top-left, nav top-right, specimen number bottom-left, meta bottom-right.

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

const NAV = [
  { href: '/', label: 'Index' },
  { href: '/models', label: 'Catalog' },
  { href: '/chat', label: 'Studio' },
  { href: '/about', label: 'About' },
];

export function Frame() {
  const pathname = usePathname();
  const numRef = useRef<HTMLSpanElement>(null);

  // Frame steps aside on scroll: hide all 4 corners as soon as the user
  // scrolls down a little, so they never collide with content (catalog cards,
  // studio composer). They return when the user scrolls back to the top.
  //
  // On content-heavy pages (catalog, studio, about), pre-hide the bottom row
  // because their content starts immediately and would overlap the corners at
  // the top of the page. The home page (with its hero's empty bottom) keeps
  // the full frame at the top.
  //
  // We use the native scroll listener (not the engine's onScroll, which is
  // Lenis-backed) because Frame's useEffect may run before the engine has
  // booted, and because the native event fires for both Lenis-driven and
  // programmatic scrolls.
  useEffect(() => {
    const alwaysAway = pathname === '/models' || pathname === '/chat' || pathname === '/about';
    if (alwaysAway) document.documentElement.classList.add('frame-away');
    let last = window.scrollY;
    const onNativeScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 4) return;
      document.documentElement.classList.toggle('frame-away', y > 8 && y > last);
      last = y;
    };
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onNativeScroll);
      document.documentElement.classList.remove('frame-away');
    };
  }, [pathname]);

  // The corner specimen number is the idle driver: counts up slowly while
  // the visitor reads, paused under reduced motion. Keep it subtle.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let count = 184;
    let last = performance.now();
    const tick = (now: number) => {
      // Drift +1 every ~2.4s; slow enough to be ambient.
      if (now - last > 2400) {
        count += 1;
        if (numRef.current) numRef.current.textContent = `no. ${count}`;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`frame${pathname === '/chat' ? ' frame--studio' : ''}`} aria-hidden={false}>
      <div className="frame__tl">
        <div className="frame__name">
          <Link href="/">g4f Studio</Link>
        </div>
      </div>
      <nav className="frame__tr frame__nav" aria-label="Primary">
        {NAV.map((n) => {
          const current = pathname === n.href || (n.href !== '/' && pathname?.startsWith(n.href));
          return (
            <Link key={n.href} href={n.href} aria-current={current ? 'page' : undefined}>
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="frame__bl">
        <span className="specimen-no" ref={numRef}>no. 184</span>
      </div>
      <div className="frame__br frame__meta">
        MIT · 2026
      </div>
    </div>
  );
}
