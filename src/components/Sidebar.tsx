import {Bell, BookmarkCheck, Compass, ExternalLink, GraduationCap, UserRound, X} from 'lucide-react';
import type {NavSection} from '../types.ts';
import {useLanguage} from '../i18n/LanguageContext.tsx';
import PWAInstallButton from './PWAInstallButton.tsx';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  alertCount: number;
  newAlertHits: number;
  applicationCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  icon: typeof Compass;
}> = [
  {id: 'search', icon: Compass},
  {id: 'trainings', icon: GraduationCap},
  {id: 'alerts', icon: Bell},
  {id: 'applications', icon: BookmarkCheck},
  {id: 'profile', icon: UserRound},
];

export default function Sidebar({
  activeSection,
  onSelect,
  alertCount,
  newAlertHits,
  applicationCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const {t} = useLanguage();
  const handlePick = (section: NavSection) => {
    onSelect(section);
    onCloseMobile();
  };

  const navLabels: Record<NavSection, string> = {
    search: t.navSearch,
    trainings: t.navTrainings,
    alerts: t.navAlerts,
    applications: t.navApplications,
    profile: t.navProfile,
  };

  const googleTranslateUrl =
    typeof window !== 'undefined'
      ? `https://translate.google.com/translate?sl=auto&tl=en&u=${encodeURIComponent(window.location.href)}`
      : 'https://translate.google.com/';

  const navContent = (
    <div className="flex h-full flex-col bg-[#f7f8fa] border-r border-slate-200">
      <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => handlePick('search')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          EmploiRadar
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label={t.closeMenu}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navigation principale">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          let countLabel: string | null = null;
          if (item.id === 'alerts' && alertCount > 0) {
            countLabel = newAlertHits > 0 ? `${newAlertHits} ${t.newCountSuffix}` : String(alertCount);
          } else if (item.id === 'applications' && applicationCount > 0) {
            countLabel = String(applicationCount);
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePick(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white text-slate-900 border border-slate-200/90 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50 border border-transparent'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-500'
                  }`}
                />
                <span className="truncate">{navLabels[item.id]}</span>
              </span>
              {countLabel && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    item.id === 'alerts' && newAlertHits > 0
                      ? 'text-blue-700 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {countLabel}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-6 py-5 border-t border-slate-200 text-xs leading-relaxed text-slate-500 space-y-3">
        <PWAInstallButton variant="sidebar" />
        <p>{t.localStorageNote}</p>
        <a
          href={googleTranslateUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-800 hover:underline font-medium"
        >
          <span>{t.moreLanguages}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:start-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{navContent}</div>
        </div>
      )}
    </>
  );
}
