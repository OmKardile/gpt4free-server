// app/not-found.tsx — the 404 carries the concept: an empty specimen slot.

import Link from 'next/link';

export const metadata = {
  title: 'Specimen not found',
};

export default function NotFound() {
  return (
    <div className="page">
      <section className="not-found" aria-labelledby="nf-title">
        <div className="not-found__slot">
          <p className="not-found__no">spec. no. —</p>
          <h1 className="not-found__title" id="nf-title">Specimen<br />not found</h1>
          <p className="not-found__body">
            The page you asked for is not in the catalog. The specimen book is intact; this slot is empty.
          </p>
          <div className="not-found__cta">
            <Link href="/" className="btn">
              <span className="btn__fill" aria-hidden="true"></span>
              Back to the index <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
