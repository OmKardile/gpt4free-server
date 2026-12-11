// app/chat/page.tsx — the Studio. Chat UI that talks to the g4f API through
// the same-origin /v1/chat/completions proxy, with a model picker that lives
// in the specimen-book concept: every model is a specimen.

import { Suspense } from 'react';
import { Studio } from './studio';

export const metadata = {
  title: 'Studio',
  description: 'Chat with any of 184+ models from 95 providers. Set the specimen, send a proof.',
};

export default function ChatPage() {
  return (
    <div className="page">
      <Suspense fallback={<div className="section"><div className="container"><p style={{ color: 'var(--muted)', fontFamily: 'var(--f-mono)' }}>loading the studio…</p></div></div>}>
        <Studio />
      </Suspense>
    </div>
  );
}
