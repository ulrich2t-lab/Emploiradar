import {useEffect, useState} from 'react';
import {Download, MoreVertical, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export default function PWAInstallButton({variant = 'header'}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={buttonClass}
        title="Installer EmploiRadar"
        aria-label="Installer l'application"
      >
        <Download className="h-3.5 w-3.5 text-blue-700 shrink-0" />
        <span className={variant === 'sidebar' ? '' : 'hidden md:inline'}>
          Installer l&apos;app
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="EmploiRadar"
                  className="h-10 w-10 rounded-lg shrink-0"
                />
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="font-display text-base font-semibold text-slate-900"
                  >
                    Installer EmploiRadar
                  </h3>
                  <p className="text-xs text-slate-500">
                    Accès rapide depuis votre écran d&apos;accueil ou bureau
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded h-5 w-5 flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Appuyez sur le bouton <Share className="inline h-4 w-4 text-slate-700 mx-0.5" />{' '}
                    <strong>Partager</strong> dans la barre de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded h-5 w-5 flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Faites défiler puis choisissez <strong>Sur l&apos;écran d&apos;accueil</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded h-5 w-5 flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Confirmez en appuyant sur <strong>Ajouter</strong> en haut à droite.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="mt-5 space-y-3 text-sm text-slate-700">
                <p className="text-slate-600">
                  Vous pouvez installer EmploiRadar sur téléphone ou ordinateur directement depuis
                  votre navigateur :
                </p>
                <ol className="space-y-2.5">
                  <li className="flex items-start gap-2.5">
                    <Smartphone className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Chrome / Edge (mobile)</strong> : ouvrez le menu{' '}
                      <MoreVertical className="inline h-3.5 w-3.5 text-slate-700" /> puis{' '}
                      <strong>Installer l&apos;application</strong> ou{' '}
                      <strong>Ajouter à l&apos;écran d&apos;accueil</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Download className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Ordinateur (Chrome / Edge)</strong> : cliquez sur l&apos;icône
                      d&apos;installation dans la barre d&apos;adresse (à droite de l&apos;URL) ou
                      dans le menu du navigateur.
                    </span>
                  </li>
                </ol>
                <p className="text-xs text-slate-500 pt-1">
                  Note : si vous consultez l&apos;application dans un aperçu intégré, ouvrez-la
                  d&apos;abord dans son propre onglet pour activer l&apos;installation en un clic.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-lg bg-slate-100 hover:bg-slate-200 py-2 text-sm font-medium text-slate-800 transition-colors cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </>
  );
}
