import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, CalendarDays, ShieldCheck, Syringe, type LucideIcon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui';

export default function Landing() {
  const { user } = useAuth();

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-immuniq-navy via-immuniq-navy-2 to-immuniq-navy-light text-white">
        <div className="absolute inset-0 opacity-[0.07]">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-immuniq-teal animate-[float_9s_ease-in-out_infinite]" />
          <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full bg-immuniq-teal-light animate-[float_12s_ease-in-out_infinite_reverse]" />
        </div>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur rounded-full px-4 py-1.5 text-xs font-medium mb-6">
            <span className="w-2 h-2 rounded-full bg-immuniq-teal-light" />
            Programme national de vaccination — Togo
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight !text-white">
            Votre santé vaccinale,
            <br />
            <span className="text-immuniq-teal-light">simple et sécurisée</span>
          </h1>
          <p className="mt-5 text-white/70 max-w-xl mx-auto text-sm sm:text-base">
            Consultez le dossier vaccinal de votre famille, suivez les échéances et recevez des rappels au bon moment.
          </p>
          <div className="mt-8">
            {user ? (
              <Link to="/espace">
                <Button className="!px-8 !py-3 !text-base">Accéder à mon espace</Button>
              </Link>
            ) : (
              <Link to="/connexion">
                <Button className="!px-8 !py-3 !text-base">Accéder à mon espace</Button>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Aperçu */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 -mt-10 relative z-10">
        <div className="grid sm:grid-cols-3 gap-4">
          {([
            { icon: Syringe, title: 'Dossier vaccinal', text: 'Historique complet des vaccinations de vos proches, vérifié par les professionnels de santé.' },
            { icon: CalendarDays, title: 'Échéancier', text: 'Les prochaines doses à faire, calculées automatiquement selon le calendrier officiel.' },
            { icon: Bell, title: 'Rappels', text: 'Recevez un rappel SMS ou notification avant chaque échéance importante.' },
          ] as { icon: LucideIcon; title: string; text: string }[]).map((f) => (
            <div key={f.title} className="bg-surface border border-line rounded-card shadow-card p-6">
              <div className="w-11 h-11 rounded-xl bg-immuniq-mist text-immuniq-teal-dark flex items-center justify-center mb-4">
                <f.icon size={22} />
              </div>
              <h3 className="text-base font-bold text-immuniq-navy mb-1.5">{f.title}</h3>
              <p className="text-sm text-muted leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>

        {/* Confiance */}
        <div className="mt-10 bg-surface border border-line rounded-card shadow-card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-immuniq-mist text-immuniq-teal-dark flex items-center justify-center shrink-0">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h2 className="text-base font-bold text-immuniq-navy">Vos données restent confidentielles</h2>
            <p className="text-sm text-muted mt-0.5">
              Chaque parent ne voit que les dossiers qu'il a explicitement liés. Aucun partage sans votre accord.
            </p>
          </div>
        </div>
      </section>

      {/* Le PEV togolais — informations réelles */}
      <section className="bg-immuniq-navy text-white mt-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-immuniq-teal-light mb-2">
            Programme Élargi de Vaccination — Togo
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold !text-white mb-3">
            La vaccination, gratuite et accessible à tous
          </h2>
          <p className="text-white/70 text-sm max-w-2xl mb-8">
            Le PEV couvre l'ensemble du territoire depuis 1984. Il protège les enfants de 0 à 23 mois,
            les femmes enceintes et les jeunes filles de 9 ans — et reste ouvert à toutes les tranches
            d'âge lors des campagnes.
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
    </div>
  );
}
