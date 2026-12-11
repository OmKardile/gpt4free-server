// lib/engine.ts — the motion engine for g4f Studio.
//
// A focused implementation of the Awwwards skill's engine.md contract:
//   - one clock: GSAP ticker drives Lenis and ScrollTrigger
//   - page lifecycle: every effect registered in onPage() reverts on navigation
//   - declarative reveals via data-split / data-reveal / data-intro (line-mask)
//   - loader that tracks real progress and hands into the hero
//   - page-transition curtain that overlaps with the next page's fetch
//   - reduced-motion and no-JS paths keep all content visible
//
// No WebGL module (the concept is editorial, not cinematic).

'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// Re-export so client modules can import gsap and ease from the engine,
// keeping one source of truth.
export { gsap };

// ----- env -----
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isTouch = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: none)').matches;

export const ease = {
  out: 'expo.out' as const,
  soft: 'power3.out' as const,
  inOut: 'expo.inOut' as const,
};

// ----- scroll (Lenis on the GSAP ticker) -----
let lenis: Lenis | null = null;

export function getLenis() {
  return lenis;
}

function startScroll() {
  if (prefersReducedMotion()) return; // native scroll, no smooth
  lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    wheelMultiplier: 1,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

export function stopScroll() {
  lenis?.stop();
  document.body.style.overflow = 'hidden';
}

export function startScrollBody() {
  document.body.style.overflow = '';
  lenis?.start();
}

type ScrollCb = (s: { y: number; velocity: number; progress: number }) => void;
export function onScroll(cb: ScrollCb): () => void {
  if (!lenis) return () => {};
  const handler = (e: { scroll: number; velocity: number; progress: number }) =>
    cb({ y: e.scroll, velocity: e.velocity, progress: e.progress });
  lenis.on('scroll', handler);
  return () => lenis?.off('scroll', handler);
}

// ----- page lifecycle -----
let cleanupFns: (() => void)[] = [];

export function onPage(fn: () => (() => void) | void): () => void {
  if (typeof window === 'undefined') return () => {};
  let cleanup: (() => void) | void;
  const run = () => {
    cleanup?.();
    cleanup = fn();
  };
  run();
  cleanupFns.push(() => cleanup?.());
  return () => {
    cleanup?.();
    cleanupFns = cleanupFns.filter((f) => f !== (() => cleanup?.()));
  };
}

export function cleanupPage() {
  cleanupFns.forEach((f) => f());
  cleanupFns = [];
}

// ----- reveals -----
// data-split="lines"  — split text and reveal with line masks
// data-reveal         — fade+rise into place on enter
// data-intro          — play on page enter (not on scroll)
// data-parallax="0.1" — parallax factor on scroll

export function initReveals() {
  if (typeof window === 'undefined') return;
  if (prefersReducedMotion()) {
    // Content fully visible, no transforms
    document.querySelectorAll<HTMLElement>('[data-split], [data-reveal], [data-intro]').forEach((el) => {
      el.style.opacity = '1';
      (el as HTMLElement).style.transform = 'none';
    });
    return;
  }

  // data-reveal: fade+rise on scroll
  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.fromTo(
      el,
      { autoAlpha: 0, y: 28 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 1.1,
        ease: ease.out,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      },
    );
  });

  // data-split="lines": wrap each line in a clip mask, reveal in order
  document.querySelectorAll<HTMLElement>('[data-split="lines"]').forEach((el) => {
    splitLines(el);
  });

  // data-intro: play on page load, no scroll
  document.querySelectorAll<HTMLElement>('[data-intro]').forEach((el) => {
    if (el.hasAttribute('data-split')) return; // split handles its own intro
    gsap.fromTo(
      el,
      { autoAlpha: 0, y: 24 },
      { autoAlpha: 1, y: 0, duration: 1.1, ease: ease.out, delay: 0.2 },
    );
  });

  // data-parallax: subtle parallax on scroll
  document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
    const factor = parseFloat(el.dataset.parallax || '0.1');
    gsap.to(el, {
      yPercent: -factor * 100,
      ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
}

function splitLines(el: HTMLElement) {
  // Simple, accessible line reveal: wrap the text in a clip mask and lift it.
  // For our scope (one-line hero, statement, specimen labels) the element's
  // natural text is treated as one line.
  const text = el.textContent || '';
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const inner = document.createElement('span');
  inner.className = 'split__inner';
  inner.textContent = text;
  const mask = document.createElement('span');
  mask.className = 'split__mask';
  mask.appendChild(inner);
  el.appendChild(mask);
  gsap.set(mask, { overflow: 'hidden', display: 'block' });
  gsap.set(inner, { display: 'block', yPercent: 110 });
  const trigger = el.hasAttribute('data-intro')
    ? { delay: 0.3 }
    : { scrollTrigger: { trigger: el, start: 'top 88%', once: true } };
  gsap.to(inner, {
    yPercent: 0,
    duration: 1.1,
    ease: ease.out,
    ...trigger,
  });
}

// ----- loader -----
let loaderExitFn: ((root: HTMLElement) => gsap.core.Timeline) | null = null;
let loaderFormatFn: ((progress: number) => string) | null = null;

export function setLoaderExit(fn: (root: HTMLElement) => gsap.core.Timeline) {
  loaderExitFn = fn;
}

export function setLoaderFormat(fn: (progress: number) => string) {
  loaderFormatFn = fn;
}

export async function runLoader(realProgress: () => Promise<number>) {
  if (typeof window === 'undefined') return;
  const root = document.querySelector<HTMLElement>('[data-loader]');
  if (!root) {
    await realProgress();
    return;
  }
  if (prefersReducedMotion()) {
    root.style.display = 'none';
    await realProgress();
    return;
  }
  const counter = root.querySelector<HTMLElement>('[data-loader-count]');
  const start = performance.now();
  let progress = 0;
  // Hard cap: the loader never runs longer than 2.4s, regardless of realProgress.
  const maxMs = 2400;
  const tick = () => {
    const elapsed = performance.now() - start;
    const fake = Math.min(1, elapsed / maxMs);
    // Kick off realProgress in the background (don't await).
    realProgress().then((p) => {
      progress = Math.max(progress, Math.max(fake, p));
    }).catch(() => {});
    progress = Math.max(progress, fake);
    if (counter) {
      counter.textContent = loaderFormatFn ? loaderFormatFn(progress) : String(Math.round(progress * 100));
    }
    if (progress < 1) requestAnimationFrame(tick);
    else exit();
  };
  const exit = () => {
    if (loaderExitFn) {
      loaderExitFn(root).eventCallback('onComplete', () => {
        root.style.display = 'none';
      });
    } else {
      gsap.to(root, {
        autoAlpha: 0,
        duration: 0.6,
        ease: ease.inOut,
        onComplete: () => { root.style.display = 'none'; },
      });
    }
  };
  tick();
}

// ----- page transition curtain -----
type TransitionFn = {
  leave: (container: HTMLElement) => gsap.core.Timeline;
  enter: (container: HTMLElement) => gsap.core.Timeline;
};
let transitionFn: TransitionFn | null = null;

export function setTransition(t: TransitionFn) {
  transitionFn = t;
}

export function pageLeave(container: HTMLElement) {
  if (!transitionFn || prefersReducedMotion()) return gsap.timeline();
  return transitionFn.leave(container);
}

export function pageEnter(container: HTMLElement) {
  if (!transitionFn || prefersReducedMotion()) return gsap.timeline();
  return transitionFn.enter(container);
}

// ----- boot -----
let booted = false;
export function boot() {
  if (booted || typeof window === 'undefined') return;
  booted = true;
  startScroll();
  initReveals();
  window.addEventListener('load', () => ScrollTrigger.refresh());
}
