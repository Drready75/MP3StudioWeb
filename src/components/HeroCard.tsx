import { Gauge, LockKeyhole } from "lucide-react";

export function HeroCard() {
  return (
    <section className="hero-card" aria-labelledby="hero-title">
      <div className="hero-orb hero-orb-one" aria-hidden="true" />
      <div className="hero-orb hero-orb-two" aria-hidden="true" />
      <div className="hero-content">
        <span className="hero-eyebrow">CONVERTISSEUR AUDIO LOCAL</span>
        <h1 id="hero-title">
          Votre audio,
          <br />
          en MP3.
        </h1>
        <p className="hero-lede">
          Un fichier autorisé entre, un MP3 propre en sort. Tout se passe dans votre navigateur.
        </p>
        <ul className="hero-facts" aria-label="Points clés">
          <li>
            <LockKeyhole size={17} aria-hidden="true" />
            <span>100 % local</span>
          </li>
          <li>
            <Gauge size={17} aria-hidden="true" />
            <span>Jusqu'à 320 kb/s</span>
          </li>
        </ul>
      </div>
    </section>
  );
}

