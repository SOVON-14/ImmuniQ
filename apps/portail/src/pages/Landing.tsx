import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, Bell, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Home,
  ShieldCheck, Snowflake, Syringe, Users, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui';

const PRO_URL = import.meta.env.VITE_PRO_URL ?? '#services';

const GALLERY = Array.from({ length: 10 }, (_, i) => `/img/galerie/photo-${i + 1}.webp`);

function GalleryCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const slideWidth = () => trackRef.current?.firstElementChild?.getBoundingClientRect().width ?? 320;

  const scrollTo = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(GALLERY.length - 1, i));
    el.scrollTo({ left: next * (slideWidth() + 12), behavior: 'smooth' });
  };

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const w = slideWidth();
        if (!w) return;
        setActive(Math.round(el.scrollLeft / (w + 12)));
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="relative">
      <div
        ref={trackRef}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {GALLERY.map((src, i) => (
          <div
            key={src}
            className="relative shrink-0 snap-center w-[78%] sm:w-[46%] lg:w-[31%] h-52 sm:h-64 overflow-hidden rounded-2xl bg-immuniq-mist group"
          >
            <img
              src={src}
              alt={`Vaccination au Togo — photo ${i + 1}`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-immuniq-navy/60 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="absolute bottom-3 left-3 right-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur px-3 py-1 text-[11px] font-semibold text-immuniq-navy">
                <Syringe className="w-3 h-3 text-immuniq-teal-dark" />
                Vaccination au Togo
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Contrôles */}
      <button
        onClick={() => scrollTo(active - 1)}
        aria-label="Photo précédente"
        className="absolute -left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white shadow-lg border border-line flex items-center justify-center text-immuniq-navy hover:bg-immuniq-teal hover:text-white transition-colors"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button
        onClick={() => scrollTo(active + 1)}
        aria-label="Photo suivante"
        className="absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white shadow-lg border border-line flex items-center justify-center text-immuniq-navy hover:bg-immuniq-teal hover:text-white transition-colors"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Points */}
      <div className="flex justify-center gap-1.5 mt-4">
        {GALLERY.map((_, i) => (
          <button
            key={i}
            onClick={() => scrollTo(i)}
            aria-label={`Aller à la photo ${i + 1}`}
            className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-6 bg-immuniq-teal' : 'w-1.5 bg-immuniq-navy/20 hover:bg-immuniq-navy/40'}`}
          />
        ))}
      </div>
    </div>
  );
}

const SERVICES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Home, title: 'Portail famille', text: 'Dossier vaccinal des enfants, échéancier et rappels pour les parents et tuteurs.' },
  { icon: Users, title: 'Espace vaccinateur', text: 'Saisie des actes hors ligne, file « à vacciner » et dossiers familiaux sur le terrain.' },
  { icon: ClipboardList, title: 'Back-office sanitaire', text: 'Pilotage national : bénéficiaires, campagnes, stocks et rapports de couverture.' },
  { icon: Snowflake, title: 'Chaîne du froid', text: 'Relevés de température, incidents et traçabilité des vaccins jusqu’au dernier kilomètre.' },
];

const FIGURES = [
  { value: '15+', label: 'maladies couvertes par le PEV' },
  { value: '1984', label: 'vaccination sur tout le territoire' },
  { value: '0 F', label: 'vaccination gratuite pour tous' },
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-immuniq-mist-light">
      {/* Barre institutionnelle */}
      <div className="bg-immuniq-navy text-white/80 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-immuniq-teal-light live-dot" />
            République Togolaise — Portail de la vaccination
          </span>
          <a
            href="https://www.pev.tg"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 hover:text-white transition-colors"
          >
            Calendrier officiel PEV <ArrowUpRight size={12} />
          </a>
        </div>
      </div>

      {/* En-tête */}
      <header className="bg-surface/75 backdrop-blur-md border-b border-line/60 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src="/img/monogramme.png" alt="ImmuniQ" className="h-9 w-auto" />
            <span className="leading-tight">
              <span className="block font-heading font-bold text-immuniq-navy text-lg">ImmuniQ</span>
              <span className="block text-[11px] text-muted -mt-0.5">Plateforme nationale de vaccination</span>
            </span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted">
            <a href="#services" className="hover:text-immuniq-navy transition-colors">Services</a>
            <a href="#pev" className="hover:text-immuniq-navy transition-colors">Couverture PEV</a>
            <a href={PRO_URL} className="hover:text-immuniq-navy transition-colors">Espace professionnel</a>
          </nav>
          {user ? (
            <Link to="/espace"><Button>Mon espace</Button></Link>
          ) : (
            <Link to="/connexion"><Button>Mon espace</Button></Link>
          )}
        </div>
      </header>

      {/* Hero — photo de fond comme sur le portail national */}
      <section className="relative overflow-hidden bg-immuniq-navy text-white">
        <img
          src="/img/hero.webp"
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* Voile allégé : la photo reste visible, le texte garde son contraste */}
        <div className="absolute inset-0 bg-gradient-to-br from-immuniq-navy/80 via-immuniq-navy-2/65 to-immuniq-navy/45" />
        <div className="absolute inset-0 opacity-[0.07]">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-immuniq-teal animate-[float_9s_ease-in-out_infinite]" />
          <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full bg-immuniq-teal-light animate-[float_12s_ease-in-out_infinite_reverse]" />
        </div>
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur rounded-full px-4 py-1.5 text-xs font-medium mb-6">
            <span className="w-2 h-2 rounded-full bg-immuniq-teal-light live-dot" />
            Au service du Programme Élargi de Vaccination — Togo
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight !text-white [text-shadow:0_2px_16px_rgba(3,20,38,0.55)]">
            La vaccination togolaise,
            <br />
            <span className="text-immuniq-teal-light">numérique et traçable</span>
          </h1>
          <p className="mt-5 text-white/85 max-w-2xl mx-auto text-sm sm:text-base [text-shadow:0_1px_10px_rgba(3,20,38,0.6)]">
            ImmuniQ centralise le dossier vaccinal national : les familles suivent les échéances de leurs
            enfants, les vaccinateurs enregistrent les actes même hors ligne, et le ministère pilote la
            couverture en temps réel.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            {user ? (
              <Link to="/espace"><Button className="!px-8 !py-3 !text-base">Accéder à mon espace</Button></Link>
            ) : (
              <Link to="/connexion"><Button className="!px-8 !py-3 !text-base">Accéder à mon espace</Button></Link>
            )}
            <a href={PRO_URL}>
              <Button variant="ghost" className="!px-8 !py-3 !text-base !bg-white/10 !border-white/20 !text-white hover:!bg-white/20">
                Espace professionnel
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Galerie — la vaccination sur le terrain */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-end justify-between mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-immuniq-teal-dark mb-1">Sur le terrain</p>
            <h2 className="text-xl sm:text-2xl font-bold text-immuniq-navy">La vaccination au quotidien au Togo</h2>
          </div>
        </div>
        <GalleryCarousel />
      </section>

      {/* Chiffres clés */}
      <section className="bg-surface border-b border-line mt-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center stagger">
          {FIGURES.map((f) => (
            <div key={f.label}>
              <div className="text-3xl sm:text-4xl font-bold text-immuniq-teal-dark">{f.value}</div>
              <div className="text-sm text-muted mt-1">{f.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Services */}
      <section id="services" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-immuniq-teal-dark mb-2">Nos services</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-immuniq-navy">Une plateforme, quatre publics</h2>
          <p className="text-muted text-sm mt-2 max-w-xl mx-auto">
            Du parent au niveau central, chacun accède à l’outil adapté à son rôle.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger">
          {SERVICES.map((s) => (
            <div key={s.title} className="bg-surface border border-line rounded-card shadow-card p-6 lift">
              <div className="w-11 h-11 rounded-xl bg-immuniq-mist text-immuniq-teal-dark flex items-center justify-center mb-4">
                <s.icon size={22} />
              </div>
              <h3 className="text-base font-bold text-immuniq-navy mb-1.5">{s.title}</h3>
              <p className="text-sm text-muted leading-relaxed">{s.text}</p>
            </div>
          ))}
        </div>

        {/* Confiance */}
        <div className="mt-8 bg-surface border border-line rounded-card shadow-card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-immuniq-mist text-immuniq-teal-dark flex items-center justify-center shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h2 className="text-base font-bold text-immuniq-navy">Vos données restent confidentielles</h2>
            <p className="text-sm text-muted mt-0.5">
              Chaque parent ne voit que les dossiers qu’il a explicitement liés. Aucun partage sans votre accord,
              et les notifications ne contiennent jamais de détail médical.
            </p>
          </div>
        </div>
      </section>

      {/* Le PEV togolais — informations réelles */}
      <section id="pev" className="bg-immuniq-navy text-white mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-immuniq-teal-light mb-2">
            Programme Élargi de Vaccination — Togo
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold !text-white mb-3">
            La vaccination, gratuite et accessible à tous
          </h2>
          <p className="text-white/70 text-sm max-w-2xl mb-8">
            Le PEV couvre l’ensemble du territoire depuis 1984. Il protège les enfants de 0 à 23 mois,
            les femmes enceintes et les jeunes filles de 9 ans — et reste ouvert à toutes les tranches
            d’âge lors des campagnes.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 stagger">
            {[
              'Tuberculose (BCG)', 'Diphtérie', 'Tétanos', 'Coqueluche',
              'Poliomyélite', 'Hépatite B', 'Pneumocoque', 'Rotavirus',
              'Rougeole', 'Rubéole', 'Oreillons', 'Fièvre jaune',
              'Méningite A', 'VPH (9 ans)', 'Tétanos maternel',
            ].map((d) => (
              <div
                key={d}
                className="bg-white/10 border border-white/10 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-white/90"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
            <a
              href="https://www.pev.tg"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-immuniq-teal-light hover:text-white transition-colors"
            >
              Calendrier officiel sur pev.tg <ArrowUpRight size={15} />
            </a>
            <span className="text-white/40 text-xs">
              Source : Programme Élargi de Vaccination du Togo — informations vérifiées
            </span>
          </div>
        </div>
      </section>

      {/* Campagne nationale — exemple de riposte vaccinale */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid lg:grid-cols-5 gap-8 items-start">
          <div className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-immuniq-teal-dark mb-2">
              Actualité — riposte vaccinale
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-immuniq-navy mb-4">
              Le Togo lance une campagne nationale contre la polio
            </h2>
            <p className="text-sm text-muted leading-relaxed mb-4">
              Le <strong className="text-immuniq-navy">12 mars 2026</strong>, le Togo a lancé le premier passage
              d’une campagne nationale de vaccination contre la poliomyélite, du <strong className="text-immuniq-navy">12 au 14 mars</strong>,
              sur l’ensemble du territoire — <strong className="text-immuniq-navy">gratuite</strong> et menée de
              maison en maison par les vaccinateurs et mobilisateurs.
            </p>
            <p className="text-sm text-muted leading-relaxed mb-4">
              Cette riposte fait suite à la confirmation, le <strong className="text-immuniq-navy">20 février 2026</strong>,
              d’un cas de poliovirus variant de type 2 dans le district sanitaire de Mô (région Centrale), et à la
              détection de poliovirus au Bénin en octobre 2025 — un risque d’importation évalué comme élevé.
              L’initiative s’inscrit dans l’<strong className="text-immuniq-navy">IMEP</strong> (Initiative Mondiale
              pour l’Éradication de la Poliomyélite) avec l’OMS, l’UNICEF, Gavi et les partenaires.
            </p>
            <p className="text-sm text-muted leading-relaxed">
              Cible : <strong className="text-immuniq-navy">tous les enfants de 0 à 5 ans</strong>, vaccinés ou non
              encore vaccinés. La polio se transmet par l’eau et les aliments souillés ; la vaccination reste le
              seul moyen de prévention efficace. Le ministère de la Santé invite les parents et tuteurs à ne laisser
              aucun enfant de côté.
            </p>
            <a
              href="https://www.unicef.org/togo/communiqu%C3%A9s-de-presse/le-togo-lance-une-campagne-nationale-contre-la-polio"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 mt-4 text-sm font-semibold text-immuniq-teal-dark hover:text-immuniq-navy transition-colors"
            >
              Lire le communiqué conjoint MSHPCSUA–UNICEF <ArrowUpRight size={15} />
            </a>
          </div>

          {/* Encadré cible + signes */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-immuniq-mist border border-line rounded-card p-5">
              <h3 className="text-sm font-bold text-immuniq-navy mb-2">Qui est concerné ?</h3>
              <ul className="text-sm text-muted space-y-1.5">
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Enfants de <strong>0 mois à 5 ans</strong>, tous statuts vaccinaux</li>
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Passage <strong>de porte en porte</strong> + lieux publics</li>
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Vaccin <strong>gratuit, sûr et efficace</strong></li>
              </ul>
            </div>
            <div className="bg-surface border border-line rounded-card p-5">
              <h3 className="text-sm font-bold text-immuniq-navy mb-2">Signes de la polio à surveiller</h3>
              <ul className="text-sm text-muted space-y-1.5">
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Fièvre</li>
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Troubles digestifs</li>
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Douleurs musculaires</li>
                <li className="flex gap-2"><span className="text-immuniq-teal-dark font-bold">•</span> Paralysie rapide (moins de 24 h)</li>
              </ul>
              <p className="text-xs text-muted mt-3 pt-3 border-t border-line">
                Source : communiqué de presse conjoint MSHPCSUA–UNICEF, 12 mars 2026.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pied de page */}
      <footer className="bg-immuniq-navy-2 text-white/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-8 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <img src="/img/logo-inverse.png" alt="ImmuniQ" className="h-10 w-auto" />
            </div>
            <p className="text-xs leading-relaxed max-w-xs">
              Plateforme de gestion de la vaccination — dossiers nominaux, actes vaccinateurs,
              chaîne du froid et rappels pour les familles togolaises.
            </p>
          </div>
          <div>
            <h4 className="text-white text-sm font-semibold mb-3">Plateforme</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#services" className="hover:text-white transition-colors">Services</a></li>
              <li><a href="#pev" className="hover:text-white transition-colors">Couverture PEV</a></li>
              <li><Link to="/connexion" className="hover:text-white transition-colors">Espace famille</Link></li>
              <li><a href={PRO_URL} className="hover:text-white transition-colors">Espace professionnel</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white text-sm font-semibold mb-3">Références officielles</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="https://www.pev.tg" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  pev.tg — PEV & calendrier national <ArrowUpRight size={12} />
                </a>
              </li>
              <li>
                <a href="https://sante-assurances.gouv.tg/actualites" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  sante-assurances.gouv.tg — MSP <ArrowUpRight size={12} />
                </a>
              </li>
              <li>
                <a href="https://www.unicef.org/togo" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  unicef.org/togo — vaccination <ArrowUpRight size={12} />
                </a>
              </li>
              <li>
                <a href="https://www.who.int/fr/news-room/fact-sheets/detail/poliomyelite" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  OMS — poliomyélite <ArrowUpRight size={12} />
                </a>
              </li>
              <li>
                <a href="https://www.gavi.org" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  Gavi, l’Alliance du Vaccin <ArrowUpRight size={12} />
                </a>
              </li>
              <li>
                <a href="https://togo.gouv.tg" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  Portail de la République <ArrowUpRight size={12} />
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/40">
            <span>© 2026 ImmuniQ — Plateforme de vaccination, Togo</span>
            <span className="inline-flex items-center gap-1.5">
              <Syringe size={12} /> Données de santé protégées — aucun partage sans consentement
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
