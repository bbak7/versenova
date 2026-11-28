import Link from "next/link";

const values = [
  {
    number: "01",
    title: "Découvrir",
    description: "Des passages choisis avec soin, à parcourir simplement.",
  },
  {
    number: "02",
    title: "Prendre le temps",
    description: "Retrouver le contexte et lire sans se presser.",
  },
  {
    number: "03",
    title: "Garder près de soi",
    description: "Enregistrer les passages qui vous accompagnent.",
  },
];

function BrandMark() {
  return (
    <span aria-hidden="true" className="brand-mark">
      <svg viewBox="0 0 36 36" fill="none">
        <path d="M18 3.5 21.5 14.5 32.5 18l-11 3.5L18 32.5l-3.5-11L3.5 18l11-3.5L18 3.5Z" />
        <circle cx="18" cy="18" r="3.25" />
      </svg>
    </span>
  );
}

export default function Home() {
  return (
    <main id="top" className="site-shell">
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>

      <header className="site-header">
        <a className="brand" href="#top" aria-label="VerseNova, accueil">
          <BrandMark />
          <span>Verse<span className="brand-light">Nova</span></span>
        </a>
        <span className="header-note">
          <span className="status-dot" />
          Le projet prend forme
        </span>
      </header>

      <section id="contenu" className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow"><span /> Une nouvelle façon de découvrir la Bible</p>
          <h1 id="hero-title">
            La Parole,
            <br />
            <span>à votre rythme.</span>
          </h1>
          <p className="hero-description">
            VerseNova imagine une expérience simple et apaisée pour découvrir des
            passages bibliques, les lire dans leur contexte et garder ceux qui
            vous parlent.
          </p>
          <a className="text-link" href="#vision">
            Découvrir l’intention <span aria-hidden="true">↓</span>
          </a>
          {process.env.NODE_ENV === "development" && (
            <Link className="dev-preview-link" href="/decouvrir">
              Prévisualiser le flux <span aria-hidden="true">↗</span>
            </Link>
          )}
        </div>

        <div className="hero-art" aria-label="Illustration abstraite d’une carte de lecture">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="spark spark-one" />
          <div className="spark spark-two" />
          <div className="reading-card">
            <div className="card-topline">
              <span className="card-emblem"><BrandMark /></span>
              <span className="card-label">UN INSTANT POUR SOI</span>
              <span className="card-menu" aria-hidden="true">···</span>
            </div>
            <div className="card-artwork" aria-hidden="true">
              <div className="sun-glow" />
              <div className="hill hill-back" />
              <div className="hill hill-front" />
              <div className="card-star">✳</div>
            </div>
            <div className="card-bottomline">
              <span className="card-caption">Un passage à découvrir</span>
              <span className="card-arrow" aria-hidden="true">↗</span>
            </div>
          </div>
          <div className="art-note"><span className="note-line" /> Un moment de pause</div>
        </div>
      </section>

      <section id="vision" className="vision" aria-labelledby="vision-title">
        <div className="vision-heading">
          <p className="section-kicker">L’intention</p>
          <h2 id="vision-title">Moins de bruit.<br /><span>Plus de présence.</span></h2>
        </div>
        <div className="vision-content">
          <p className="vision-intro">
            Pas besoin de tout lire d’un seul coup. VerseNova veut offrir une
            porte d’entrée douce vers les Écritures, sans remplacer leur lecture
            approfondie ni le dialogue avec une communauté.
          </p>
          <div className="value-list">
            {values.map((value) => (
              <article className="value-item" key={value.number}>
                <span className="value-number">{value.number}</span>
                <div>
                  <h3>{value.title}</h3>
                  <p>{value.description}</p>
                </div>
                <span className="value-spark" aria-hidden="true">✳</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="closing-note" aria-label="État du projet">
        <div className="closing-mark"><BrandMark /></div>
        <p>Une expérience attentive est en préparation.</p>
        <span>VerseNova — bientôt sur le web</span>
      </section>

      <footer className="site-footer">
        <a className="footer-brand" href="#top">VerseNova</a>
        <span>Un projet en construction, avec soin.</span>
        <a href="#top" className="back-to-top">Retour en haut ↑</a>
      </footer>
    </main>
  );
}
