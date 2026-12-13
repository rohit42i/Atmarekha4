import './membership.css';

// Legacy compatibility page. Paid memberships have been retired; all published
// Atma Rekha and Pal Do Pal Ke Lamhe chapters are free to read.
export default function Membership() {
  return (
    <main className="membership-page" aria-label="Free chapter access">
      <header className="membership-page-header">
        <div>
          <span>ATMA REKHA · FREE READING</span>
          <h1>All chapters are free</h1>
          <p>Every published Atma Rekha and Pal Do Pal Ke Lamhe chapter is free to read. You do not need a paid membership.</p>
        </div>
      </header>
      <section className="membership-free-note">
        <strong>Start reading</strong>
        <span>Choose a story and continue reading without a subscription.</span>
        <a className="primary-button" href="/chapters">Read Atma Rekha</a>
        <a className="primary-button" href="/pal-do-pal-ke-lamhe">Read Pal Do Pal Ke Lamhe</a>
      </section>
    </main>
  );
}
