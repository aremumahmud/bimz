const STATS = [
  { k: "100%", v: "Human hair" },
  { k: "1:1", v: "Personal fittings" },
  { k: "Frisco, TX", v: "& worldwide" },
];

export default function About() {
  return (
    <div id="bimz-experience" className="wrap section">
      <div className="about2">
        <div className="about2-media">
          <img src="/images/bimpe-portrait.jpg" alt="Bimpe, founder of Bimz Hair" />
          <span className="about2-tag">Oakville → Frisco</span>
        </div>
        <div className="about2-copy">
          <div className="eyebrow">The Bimz experience</div>
          <h2>Hair, handled personally.</h2>
          <p>
            Bimz Hair began in Oakville, Ontario and now calls Frisco, Texas home. Every wig is 100%
            human hair, every fitting is one-on-one, and every client is guided by a real person who
            remembers her name.
          </p>
          <blockquote className="about2-quote">
            <p>
              Every hair journey is personal. My team and I are here to listen, support and guide you
              — with honesty, care and no pressure.
            </p>
            <footer>
              <span className="about2-avatar" aria-hidden="true">
                B
              </span>
              <span className="about2-by">
                <b>Bimz</b>
                <span>Founder</span>
              </span>
            </footer>
          </blockquote>
          <div className="about2-stats">
            {STATS.map((s) => (
              <div key={s.v}>
                <b>{s.k}</b>
                <span>{s.v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
