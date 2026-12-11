import type { Metadata } from 'next';
import { JetBrains_Mono } from 'next/font/google';
import { clashGrotesk, switzer } from './fonts';
import './globals.css';
import { Frame } from './frame';
import { Loader } from './loader';
import { MotionBoot } from './motion-boot';

const jetbrains = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
});

export const metadata: Metadata = {
  title: {
    default: 'g4f Studio — a specimen book of 184+ models',
    template: '%s — g4f Studio',
  },
  description:
    'One interface for 184+ AI models from 95 providers. Free, MIT licensed, no API key. Built on gpt4free.',
  applicationName: 'g4f Studio',
  authors: [{ name: 'gpt4free contributors' }],
  keywords: ['gpt4free', 'g4f', 'LLM', 'AI', 'OpenAI compatible', 'chat'],
  openGraph: {
    title: 'g4f Studio — a specimen book of 184+ models',
    description: 'One interface for 184+ AI models from 95 providers. Free, MIT licensed, no API key.',
    type: 'website',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${clashGrotesk.variable} ${switzer.variable} ${jetbrains.variable} no-js`}>
      <head>
        <script
          // No-JS class is removed as soon as JS runs, enabling the hidden
          // pre-reveal state. Reduced motion still gets visible content.
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.remove('no-js');`,
          }}
        />
      </head>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <Loader />
        <Frame />
        <main id="main">{children}</main>
        <MotionBoot />
      </body>
    </html>
  );
}
