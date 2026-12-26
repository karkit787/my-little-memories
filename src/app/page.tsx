import { LegalLinks } from '@/components/LegalPage';

export default function HomePage() {
  return <main className="public-shell public-home">
    <section className="public-paper scrapbook-paper pixel-box">
      <div className="public-emblem" aria-hidden="true">♥</div>
      <p className="public-brand">A little place for treasured moments</p>
      <h1>Little Memories</h1>
      <p>A cozy pixel-art bedroom and digital scrapbook for two authorised users to revisit photographs, watch personal videos from a private Google Drive library, and enjoy music.</p>
      <p>This is a private, personal and non-commercial website. Access to the room and media library requires authorisation.</p>
      <a className="public-button" href="/room">Enter our room →</a>
      <LegalLinks />
    </section>
  </main>;
}
