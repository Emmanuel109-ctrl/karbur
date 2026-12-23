import { useEffect, useState } from 'react';
import { KarburLogo, KarburMark } from '../brand.jsx';
import '../landing.css';

const SLIDES = [
  {
    src: 'welcome/accueil-station-agent.jpg',
    alt: 'Agent d’une station-service au Bénin au poste de distribution',
    caption: 'Des stations-service proches de vous, au Bénin',
  },
  {
    src: 'welcome/accueil-station-moto.jpg',
    alt: 'Conducteur de moto-taxi ravitaillant son engin dans une station',
    caption: 'Moto, tricycle, voiture, pick-up ou camion : chaque engin a son créneau',
  },
  {
    src: 'welcome/accueil-station-voitures.jpg',
    alt: 'Voitures alignées devant une station-service',
    caption: 'Réservez au prix affiché, payez par Mobile Money, retirez avec votre QR code',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Trouvez une station',
    text: 'Les stations du réseau et la disponibilité réelle de chaque produit s’affichent autour de vous.',
  },
  {
    number: '02',
    title: 'Réservez au prix affiché',
    text: 'Choisissez la quantité, le créneau de retrait et le type d’engin concerné. Le prix est figé dès la réservation.',
  },
  {
    number: '03',
    title: 'Payez et retirez',
    text: 'Payez par Mobile Money depuis l’application, puis présentez votre QR code à l’agent de la station.',
  },
];

const SPACES = [
  {
    tag: 'Application mobile',
    title: 'Espace client',
    text: 'Cherchez une station, réservez votre carburant, suivez votre portefeuille et présentez votre QR code de retrait.',
    points: ['Carte des stations et disponibilités', 'Réservation au prix figé', 'Paiement Mobile Money et QR code'],
  },
  {
    tag: 'Application mobile',
    title: 'Espace agent de station',
    text: 'L’agent embauché par l’administrateur de sa station met à jour les produits et valide les retraits par QR code.',
    points: ['Prix, disponibilité et stock réservable', 'Suivi des réservations de la station', 'Validation du retrait par scan'],
  },
  {
    tag: 'Tableau de bord web',
    title: 'Espace administrateur',
    text: 'Le super administrateur pilote le réseau et crée les administrateurs de station. Chaque administrateur gère ensuite sa station, ses agents et ses clients.',
    points: ['Stations, administrateurs et agents', 'Clients, réservations et transactions', 'Remboursements et journal d’audit'],
  },
];

function EngineIcon({ type }) {
  const common = { width: 26, height: 26, viewBox: '0 0 32 32', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' };
  switch (type) {
    case 'moto':
      return (
        <svg {...common}>
          <circle cx="8" cy="22" r="5" />
          <circle cx="24" cy="22" r="5" />
          <path d="M8 22l4-7h6l4 7M13 15l3 7M18 15l2-4h3" />
        </svg>
      );
    case 'tricycle':
      return (
        <svg {...common}>
          <circle cx="7" cy="23" r="4" />
          <circle cx="21" cy="23" r="4" />
          <circle cx="26" cy="21" r="3" />
          <path d="M7 23l3-8h9l2 8M12 15v-3h5l2 5" />
        </svg>
      );
    case 'voiture':
      return (
        <svg {...common}>
          <path d="M4 21v-5l3-6h14l4 6h3v5zM8 10v5h17" />
          <circle cx="10" cy="21" r="2.4" />
          <circle cx="23" cy="21" r="2.4" />
        </svg>
      );
    case 'pickup':
      return (
        <svg {...common}>
          <path d="M4 21v-6h9l2-5h7l3 5h2v6M13 15h13M13 15v6" />
          <circle cx="10" cy="21" r="2.4" />
          <circle cx="24" cy="21" r="2.4" />
        </svg>
      );
    case 'camion':
      return (
        <svg {...common}>
          <rect x="4" y="9" width="14" height="11" rx="1.5" />
          <path d="M18 13h5l4 4v3h-9M4 20h3M21 20h2" />
          <circle cx="10" cy="22" r="2.4" />
          <circle cx="24" cy="22" r="2.4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="8" y="8" width="15" height="18" rx="2.5" />
          <path d="M12 8V5.5h4V8M12 14l7 7M19 14l-7 7M11 5h6" />
        </svg>
      );
  }
}

const ENGINES = [
  { type: 'moto', label: 'Moto' },
  { type: 'tricycle', label: 'Tricycle' },
  { type: 'voiture', label: 'Voiture' },
  { type: 'pickup', label: 'Pick-up' },
  { type: 'camion', label: 'Camion' },
  { type: 'jerrican', label: 'Jerricans' },
];

function asset(path) {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/?$/, '/')}${path}`;
}

export default function LandingPage({ onLoginClick }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((current) => (current + 1) % SLIDES.length), 6000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="lp">
      <header className="lp-nav">
        <a className="lp-nav-brand" href="#accueil" aria-label="Karbur, accueil">
          <KarburLogo size={34} />
          <span>Karbur</span>
        </a>
        <nav className="lp-nav-links" aria-label="Sections de la page d’accueil">
          <a href="#service">Le service</a>
          <a href="#etapes">Comment ça marche</a>
          <a href="#engins">Vos engins</a>
          <a href="#espaces">Les espaces</a>
        </nav>
        <button type="button" className="lp-nav-cta" onClick={onLoginClick}>
          Se connecter
        </button>
      </header>

      <section className="lp-hero" id="accueil" aria-label="Présentation de Karbur">
        <div className="lp-hero-media">
          {SLIDES.map((slide, i) => (
            <img
              key={slide.src}
              src={asset(slide.src)}
              alt={slide.alt}
              className={i === index ? 'lp-hero-img is-active' : 'lp-hero-img'}
              loading={i === 0 ? 'eager' : 'lazy'}
            />
          ))}
          <div className="lp-hero-veil" aria-hidden="true" />
        </div>

        <div className="lp-hero-inner">
          <div className="lp-hero-copy">
            <span className="lp-eyebrow">Disponibilité des produits pétroliers et réservation · Bénin</span>
            <h1>Le plein, sans attente.</h1>
            <p className="lp-hero-text">
              Karbur réunit les stations-service, les automobilistes et les agents autour d’une même promesse :
              <strong> vérifier la disponibilité des produits pétroliers</strong> (essence, gasoil, gaz) avant de partir,
              réserver son carburant au prix affiché, payer par Mobile Money et le retirer en quelques minutes avec un QR code.
            </p>
            <div className="lp-hero-actions">
              <button type="button" className="lp-btn lp-btn--light" onClick={onLoginClick}>
                Se connecter à mon espace
              </button>
              <a className="lp-btn lp-btn--ghost" href="#etapes">
                Découvrir le fonctionnement
              </a>
            </div>
            <p className="lp-hero-note">
              Espace web réservé aux administrateurs de station et au super administrateur. Les clients et les agents utilisent
              l’application mobile Karbur.
            </p>
          </div>

          <div className="lp-hero-card" aria-label="Aperçu du parcours">
            <div className="lp-hero-card-head">
              <span className="lp-card-pill">Parcours client</span>
              <span className="lp-card-live">En temps réel</span>
            </div>
            <ol className="lp-mini-steps">
              <li>
                <span className="lp-mini-index">1</span>
                <div>
                  <strong>Disponibilité vérifiée</strong>
                  <span>Essence, gasoil ou gaz : le produit est disponible avant le départ</span>
                </div>
              </li>
              <li>
                <span className="lp-mini-index">2</span>
                <div>
                  <strong>Prix figé, engin précisé</strong>
                  <span>Moto, tricycle, voiture, pick-up, camion ou jerricans</span>
                </div>
              </li>
              <li>
                <span className="lp-mini-index">3</span>
                <div>
                  <strong>QR code présenté à l’agent</strong>
                  <span>Retrait validé sur place, sans supplément</span>
                </div>
              </li>
            </ol>
          </div>
        </div>

        <div className="lp-hero-foot">
          <div className="lp-dots" role="tablist" aria-label="Photos des stations">
            {SLIDES.map((slide, i) => (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Photo ${i + 1} sur ${SLIDES.length}`}
                className={i === index ? 'lp-dot is-active' : 'lp-dot'}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <p className="lp-caption">{SLIDES[index].caption}</p>
        </div>
      </section>

      <section className="lp-section lp-service" id="service">
        <div className="lp-section-head">
          <span className="lp-kicker">Le service</span>
          <h2>Une plateforme pensée pour les stations-service béninoises</h2>
          <p>
            Karbur relie trois usages complémentaires : le client prépare et paie son plein, l’agent de station maîtrise sa
            disponibilité et valide les retraits, l’administrateur garde la vue d’ensemble de son activité.
          </p>
        </div>
        <div className="lp-service-grid">
          <article className="lp-service-card">
            <KarburMark label="Disponibilité en temps réel" />
            <p>Chaque station publie ses produits, ses prix et son stock réservable. Le client sait avant de partir si le carburant est disponible.</p>
          </article>
          <article className="lp-service-card">
            <KarburMark label="Prix figé à la réservation" />
            <p>Le montant est arrêté au moment où le client réserve. Modifier un prix plus tard n’affecte jamais une réservation déjà payée.</p>
          </article>
          <article className="lp-service-card">
            <KarburMark label="Retrait par QR code" />
            <p>L’agent scanne le code de retrait depuis l’application mobile. Une réservation confirmée et non retirée dans les délais est clôturée automatiquement.</p>
          </article>
        </div>
      </section>

      <section className="lp-section lp-steps" id="etapes">
        <div className="lp-section-head">
          <span className="lp-kicker">Comment ça marche</span>
          <h2>Du besoin de carburant au retrait, en trois étapes</h2>
        </div>
        <div className="lp-steps-grid">
          {STEPS.map((step) => (
            <article className="lp-step" key={step.number}>
              <span className="lp-step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section lp-engines" id="engins">
        <div className="lp-engines-copy">
          <span className="lp-kicker">Vos engins</span>
          <h2>Chaque engin a sa place sur Karbur</h2>
          <p>
            À l’inscription ou depuis son profil, le client renseigne son engin principal : type d’engin et description
            facultative (modèle, plaque). Au moment de réserver, il précise l’engin concerné par le retrait pour que l’agent
            prépare la bonne quantité et le bon contenant.
          </p>
        </div>
        <ul className="lp-engine-list" aria-label="Types d’engins pris en charge">
          {ENGINES.map((engine) => (
            <li key={engine.label}>
              <EngineIcon type={engine.type} />
              {engine.label}
            </li>
          ))}
        </ul>
      </section>

      <section className="lp-section lp-spaces" id="espaces">
        <div className="lp-section-head">
          <span className="lp-kicker">Les espaces</span>
          <h2>Trois espaces, une seule plateforme</h2>
          <p>L’accès à chaque espace dépend du rôle du compte. Les comptes agents et administrateurs sont créés par l’administration, jamais par auto-inscription.</p>
        </div>
        <div className="lp-spaces-grid">
          {SPACES.map((space) => (
            <article className="lp-space-card" key={space.title}>
              <span className="lp-space-tag">{space.tag}</span>
              <h3>{space.title}</h3>
              <p>{space.text}</p>
              <ul>
                {space.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-cta">
        <div>
          <span className="lp-kicker">Administration</span>
          <h2>Accéder au tableau de bord</h2>
          <p>Super administrateur du réseau ou administrateur de station : connectez-vous avec le numéro de téléphone et le mot de passe fournis par l’administration.</p>
        </div>
        <button type="button" className="lp-btn lp-btn--dark" onClick={onLoginClick}>
          Se connecter
        </button>
      </section>

      <footer className="lp-footer">
        <div className="lp-footer-brand">
          <KarburLogo size={30} />
          <div>
            <strong>Karbur</strong>
            <span>Disponibilité des produits pétroliers et réservation · Bénin</span>
          </div>
        </div>
        <p>Karbur — Paiement Mobile Money · Retrait par QR code</p>
      </footer>
    </div>
  );
}
