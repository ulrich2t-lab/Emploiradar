import {useMemo, useState} from 'react';
import {Bookmark, Download, ExternalLink, Trash2} from 'lucide-react';
import type {ApplicationStatus, TrackedApplication} from '../types.ts';
import {
  exportApplicationsCsv,
  formatFrenchDate,
  getSafeExternalUrl,
} from '../utils/storage.ts';

interface ApplicationsViewProps {
  applications: TrackedApplication[];
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onDelete: (id: string) => void;
  onGoToSearch: () => void;
}

const STATUS_LIST: ApplicationStatus[] = [
  'Sauvegardée',
  'Postulée',
  'Entretien',
  'Offre reçue',
  'Refusée',
];

const STATUS_TEXT_COLOR: Record<ApplicationStatus, string> = {
  Sauvegardée: 'text-slate-700',
  Postulée: 'text-blue-700',
  Entretien: 'text-amber-700',
  'Offre reçue': 'text-emerald-700',
  Refusée: 'text-red-700',
};

export default function ApplicationsView({
  applications,
  onUpdateStatus,
  onUpdateNotes,
  onDelete,
  onGoToSearch,
}: ApplicationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'Toutes' | ApplicationStatus>('Toutes');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = {Toutes: applications.length};
    for (const s of STATUS_LIST) map[s] = 0;
    for (const a of applications) {
      map[a.status] = (map[a.status] ?? 0) + 1;
    }
    return map;
  }, [applications]);

  const filtered = useMemo(() => {
    if (statusFilter === 'Toutes') return applications;
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  if (applications.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <Bookmark className="h-8 w-8 text-slate-300 mx-auto mb-3" />
        <h3 className="font-display text-base font-semibold text-slate-900">
          Aucune candidature enregistrée
        </h3>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          Sauvegardez les offres qui vous intéressent depuis la recherche pour suivre vos démarches,
          entretiens et notes personnelles.
        </p>
        <button
          type="button"
          onClick={onGoToSearch}
          className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          Lancer une recherche
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(
          [
            {label: 'Total sauvegardé', value: counts.Toutes},
            {label: 'Candidatures envoyées', value: counts.Postulée},
            {label: 'Entretiens prévus', value: counts.Entretien},
            {label: 'Offres reçues', value: counts['Offre reçue']},
          ] as const
        ).map((stat) => (
          <div
            key={stat.label}
            className="bg-white border border-slate-200 rounded-xl px-5 py-4"
          >
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-slate-900 tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="Filtrer par statut"
        >
          {(['Toutes', ...STATUS_LIST] as const).map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status} <span className="tabular-nums text-slate-400">{counts[status] ?? 0}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => exportApplicationsCsv(applications)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="h-3.5 w-3.5" />
          Exporter en CSV
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="py-3 px-5">Poste</th>
              <th className="py-3 px-4">Entreprise</th>
              <th className="py-3 px-4">Lieu</th>
              <th className="py-3 px-4">Statut</th>
              <th className="py-3 px-4 text-right">Ajoutée le</th>
              <th className="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 px-5 text-center text-slate-500">
                  Aucune candidature dans cette catégorie.
                </td>
              </tr>
            ) : (
              filtered.map((app) => {
                const safeUrl = getSafeExternalUrl(app.job.url);
                const isExpanded = expandedId === app.id;
                return (
                  <tr
                    key={app.id}
                    className="hover:bg-slate-50/60 transition-colors align-top"
                  >
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : app.id)}
                        className="text-left font-medium text-slate-900 hover:text-blue-700 cursor-pointer"
                      >
                        {app.job.title}
                      </button>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {app.job.source}
                        {app.job.contract !== 'Non précisé' ? ` · ${app.job.contract}` : ''}
                      </p>
                      {isExpanded && (
                        <div className="mt-3 max-w-md space-y-2">
                          <label
                            htmlFor={`notes-${app.id}`}
                            className="block text-xs font-medium text-slate-600"
                          >
                            Notes personnelles
                          </label>
                          <textarea
                            id={`notes-${app.id}`}
                            value={app.notes}
                            onChange={(e) => onUpdateNotes(app.id, e.target.value)}
                            rows={3}
                            placeholder="Contact, date d'entretien, relance prévue…"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 leading-relaxed"
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{app.job.company}</td>
                    <td className="py-3.5 px-4 text-slate-600">{app.job.location}</td>
                    <td className="py-3.5 px-4">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          onUpdateStatus(app.id, e.target.value as ApplicationStatus)
                        }
                        aria-label={`Statut de la candidature ${app.job.title}`}
                        className={`text-xs font-medium bg-white border border-slate-200 rounded-md px-2.5 py-1.5 cursor-pointer ${STATUS_TEXT_COLOR[app.status]}`}
                      >
                        {STATUS_LIST.map((s) => (
                          <option key={s} value={s} className="text-slate-900">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatFrenchDate(app.savedAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100"
                            aria-label={`Ouvrir l'offre ${app.job.title}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(app.id)}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                          aria-label={`Supprimer ${app.job.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
