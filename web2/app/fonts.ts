// app/fonts.ts — local Fontshare families wired through next/font/local.
// Clash Grotesk for display, Switzer for body and UI.
// JetBrains Mono comes from next/font/google (in layout.tsx) since it's on Google.

import localFont from 'next/font/local';

export const clashGrotesk = localFont({
  src: [
    { path: './fonts/clash-grotesk-200-normal.woff2', weight: '200', style: 'normal' },
    { path: './fonts/clash-grotesk-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/clash-grotesk-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/clash-grotesk-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/clash-grotesk-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-clash-grotesk',
  display: 'swap',
});

export const switzer = localFont({
  src: [
    { path: './fonts/switzer-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/switzer-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/switzer-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/switzer-700-normal.woff2', weight: '700', style: 'normal' },
    { path: './fonts/switzer-400-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-switzer',
  display: 'swap',
});
