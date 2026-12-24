import {
  Bell,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {AutoCheckInterval, SavedAlert} from '../types.ts';
import {formatFrenchDateTime} from '../utils/storage.ts';

interface AlertsViewProps {
  alerts: SavedAlert[];
  runningAlertIds: Set<string>;
  autoInterval: AutoCheckInterval;
  onChangeAutoInterval: (interval: AutoCheckInterval) => void;
  onOpenNew: () => void;
  onEdit: (alert: SavedAlert) => void;
  onDelete: (id: string) => void;
  onToggleActive: (id: string) => void;
  onRunOne: (alert: SavedAlert) => Promise<void>;
  onRunAll: () => Promise<void>;
  onViewResults: (alert: SavedAlert) => void;
}

const INTERVAL_OPTIONS: Array<{id: AutoCheckInterval; label: string}> = [
  {id: 'manual', label: 'Manuelle'},
  {id: '15', label: 'Toutes les 15 min'},
  {id: '30', label: 'Toutes les 30 min'},
  {id: '60', label: 'Toutes les heures'},
];

export default function AlertsView({
  alerts,
  runningAlertIds,
  autoInterval,
  onChangeAutoInterval,
  onOpenNew,
  onEdit,
  onDelete,
  onToggleActive,
  onRunOne,
  onRunAll,
  onViewResults,
}: AlertsViewProps) {
  const isAnyRunning = runningAlertIds.size > 0;
  const activeCount = alerts.filter((a) => a.active).length;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Fréquence de vérification automatique
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Les alertes actives sont vérifiées automatiquement tant que cet onglet reste ouvert.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Fréquence de vérification"
          >
            {INTERVAL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAutoInterval(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  autoInterval === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {alerts.length > 0 && (
            <button
              type="button"
              onClick={() => void onRunAll()}
              disabled={isAnyRunning || activeCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isAnyRunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Vérification…
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Vérifier toutes les alertes
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {alerts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Bell className="h-8 w-8 text-slate-300 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-slate-900">
            Aucune alerte enregistrée
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Enregistrez un poste et une localisation pour détecter automatiquement les nouvelles
            offres publiées sans ressaisir vos critères.
          </p>
          <button
            type="button"
            onClick={onOpenNew}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Créer ma première alerte
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          {alerts.map((alert) => {
            const running = runningAlertIds.has(alert.id);
            const criteriaParts = [
              alert.criteria.role || alert.criteria.keywords,
              alert.criteria.location || 'Toutes zones',
              alert.criteria.contract !== 'Tous' ? alert.criteria.contract : '',
              alert.criteria.workMode !== 'Tous' ? alert.criteria.workMode : '',
              alert.criteria.experience !== 'Tous' ? alert.criteria.experience : '',
            ].filter(Boolean);

            return (
              <div
                key={alert.id}
                className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {alert.name}
                    </h3>
                    <span className="text-xs text-slate-500">
                      {alert.active ? 'Active' : 'En pause'}
                    </span>
                    {typeof alert.newCount === 'number' && alert.newCount > 0 && (
                      <span className="text-xs font-semibold text-blue-700 tabular-nums">
                        · {alert.newCount} {alert.newCount > 1 ? 'nouvelles offres' : 'nouvelle offre'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{criteriaParts.join(' · ')}</p>
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    Dernière vérification : {formatFrenchDateTime(alert.lastCheckedAt)}
                    {typeof alert.lastCount === 'number' && (
                      <> · {alert.lastCount} offres trouvées</>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {alert.results && alert.results.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onViewResults(alert)}
                      className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Voir les résultats
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void onRunOne(alert)}
                    disabled={running}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:border-slate-400 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {running ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        En cours…
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Lancer
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleActive(alert.id)}
                    className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg border border-transparent hover:border-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {alert.active ? 'Mettre en pause' : 'Activer'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(alert)}
                    className="p-2 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label={`Modifier l'alerte ${alert.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(alert.id)}
                    className="p-2 text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                    aria-label={`Supprimer l'alerte ${alert.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
