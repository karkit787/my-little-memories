import type { ReactNode } from 'react';

export function LegalLinks() {
  return <nav className="public-links" aria-label="Legal information">
    <a href="/privacy">Privacy Policy</a>
    <span aria-hidden="true">·</span>
    <a href="/terms">Terms of Service</a>
  </nav>;
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className="public-shell">
    <article className="public-paper scrapbook-paper pixel-box">
      <a className="public-button" href="/">← Return home</a>
      <p className="public-brand">Little Memories</p>
      <h1>{title}</h1>
      <div className="legal-copy">{children}</div>
      <LegalLinks />
    </article>
  </main>;
}
