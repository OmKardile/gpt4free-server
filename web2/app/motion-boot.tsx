// app/motion-boot.tsx — a client component that boots the engine after mount.
// Layout effects run after the first paint, so the static HTML is visible
// (no-JS / reduced-motion safe) before motion takes over.

'use client';

import { useEffect } from 'react';
import { boot } from '@/lib/engine';

export function MotionBoot() {
  useEffect(() => {
    boot();
  }, []);
  return null;
}
