import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, BarChart3, Bell, Boxes, CalendarDays, CornerDownLeft, Flag,
  LayoutDashboard, ScrollText, Search, Settings, Syringe, ThermometerSnowflake,
  UserCog, Users, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../lib/auth';

export interface PaletteItem {
  to: string;
  label: string;
  icon: LucideIcon;
  section: string;
  keywords?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  items: PaletteItem[];
}

/**
 * Palette de commandes style Spotlight : Ctrl+K ou clic sur la recherche.
 * Navigation clavier : ↑/↓ pour choisir, Entrée pour aller, Échap pour fermer.
 */
export default function CommandPalette({ open, onClose, items }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.section.toLowerCase().includes(q) ||
        (i.keywords ?? '').toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => setIndex(0), [query]);

  useEffect(() => {
    const el = listRef.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[index]) {
      e.preventDefault();
      go(filtered[index].to);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let lastSection = '';

  return (
    <div
      className="fixed inset-0 z-50 bg-immuniq-navy/40 backdrop-blur-sm flex items-start justify-center pt-[15vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-surface rounded-2xl shadow-2xl border border-line overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 px-4 border-b border-line">
          <Search size={18} strokeWidth={2} className="text-muted shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une page, une action…"
            className="flex-1 py-4 bg-transparent text-sm focus:outline-none"
          />
          <kbd className="text-[10px] text-muted border border-line rounded px-1.5 py-0.5">Échap</kbd>
        </div>

        <div ref={listRef} className="max-h-80 overflow-y-auto py-2">
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-muted">
              Aucun résultat pour « {query} »
            </div>
          )}
          {filtered.map((item, i) => {
            const header = item.section !== lastSection ? item.section : null;
            lastSection = item.section;
            return (
              <div key={item.to}>
                {header && (
                  <div className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
                    {header}
                  </div>
                )}
                <button
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => go(item.to)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors ${
                    i === index ? 'bg-immuniq-mist text-immuniq-navy' : 'text-ink'
                  }`}
                >
                  <item.icon size={16} strokeWidth={1.8} className="shrink-0 text-muted" />
                  <span className="flex-1">{item.label}</span>
                  {i === index && (
                    <CornerDownLeft size={13} className="text-muted" aria-hidden />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2.5 border-t border-line flex items-center gap-4 text-[10px] text-muted">
          <span className="inline-flex items-center gap-1"><ArrowUp size={10} /> <ArrowDown size={10} /> naviguer</span>
          <span className="inline-flex items-center gap-1"><CornerDownLeft size={10} /> ouvrir</span>
          <span>Échap fermer</span>
        </div>
      </div>
    </div>
  );
}

/** Expose les items de navigation filtrés par permission (partagé Layout + palette). */
export function usePaletteItems(): PaletteItem[] {
  const { hasPermission } = useAuth();
  // La structure NAV vit dans Layout — on la duplique ici volontairement
  // pour garder la palette autonome et testable.
  return useMemo(() => {
    const all: (PaletteItem & { permission?: string })[] = [
      { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, section: 'Pilotage', keywords: 'home dashboard accueil' },
      { to: '/beneficiaires', label: 'Bénéficiaires', icon: Users, section: 'Pilotage', permission: 'beneficiary.read', keywords: 'patients dossier immuniq' },
      { to: '/vaccination', label: 'Vaccination', icon: Syringe, section: 'Pilotage', permission: 'act.read', keywords: 'acte dose vaccin' },
      { to: '/campagnes', label: 'Campagnes', icon: Flag, section: 'Pilotage', permission: 'campaign.read', keywords: 'campagne seance' },
      { to: '/referentiels', label: 'Calendriers & règles', icon: CalendarDays, section: 'Référentiels', permission: 'referential.read', keywords: 'vaccin calendrier regle' },
      { to: '/stocks', label: 'Stocks & lots', icon: Boxes, section: 'Logistique', permission: 'stock.read', keywords: 'stock lot produit' },
      { to: '/froid', label: 'Chaîne du froid', icon: ThermometerSnowflake, section: 'Logistique', permission: 'coldchain.read', keywords: 'temperature froid equipement' },
      { to: '/rapports', label: 'Rapports & exports', icon: BarChart3, section: 'Analyse', permission: 'report.read', keywords: 'rapport statistique export csv' },
      { to: '/notifications', label: 'Notifications', icon: Bell, section: 'Analyse', permission: 'notification.read', keywords: 'sms rappel message' },
      { to: '/utilisateurs', label: 'Utilisateurs & rôles', icon: UserCog, section: 'Système', permission: 'account.read', keywords: 'compte role utilisateur' },
      { to: '/admin', label: 'Administration', icon: Settings, section: 'Système', permission: 'settings.read', keywords: 'parametre nomenclature sauvegarde' },
      { to: '/audit', label: "Journal d'audit", icon: ScrollText, section: 'Système', permission: 'audit.read', keywords: 'audit log trace' },
    ];
    return all
      .filter((i) => !i.permission || hasPermission(i.permission))
      .map(({ permission: _p, ...i }) => i);
  }, [hasPermission]);
}
