import {useState} from 'react';
import {ExternalLink, ShieldAlert, ShieldCheck, ShieldQuestion} from 'lucide-react';
import type {CrossPostedGroup, PlatformComparisonRow} from '../utils/platformComparison.ts';
import {getSafeExternalUrl} from '../utils/storage.ts';

interface PlatformComparisonViewProps {
  rows: PlatformComparisonRow[];
  crossPostedGroups: CrossPostedGroup[];
  onFilterByPlatform: (source: string) => void;
  onSelectJob: (jobId: string) => void;
}

export default function PlatformComparisonView({
  rows,
  crossPostedGroups,
  onFilterByPlatform,
  onSelectJob,
}: PlatformComparisonViewProps) {
  const [subTab, setSubTab] = useState<'matrix' | 'crosspost'>('matrix');

  if (rows.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-sm font-medium text-slate-900">
          Aucune donnée à confronter pour ces filtres.
        </p>
        <p className="mt-1.5 text-sm text-slate-500">
          Relancez une recherche ou assouplissez vos filtres pour comparer les plateformes.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          role="tablist"
          aria-label="Mode de confrontation"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'matrix'}
            onClick={() => setSubTab('matrix')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'matrix'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Comparatif par plateforme ({rows.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'crosspost'}
            onClick={() => setSubTab('crosspost')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'crosspost'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Offres en commun ({crossPostedGroups.length})
          </button>
        </div>

        <p className="text-xs text-slate-500">
          Comparez la fiabilité, la transparence salariale et la fraîcheur des offres entre sources.
        </p>
      </div>

      {subTab === 'matrix' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-5">Plateforme</th>
                <th className="py-3 px-3 text-right">Offres</th>
                <th className="py-3 px-3 text-right">Fiables</th>
                <th className="py-3 px-3 text-right">À vérifier</th>
                <th className="py-3 px-3 text-right">Compatibilité élevée</th>
                <th className="py-3 px-3 text-right">Salaire indiqué</th>
                <th className="py-3 px-3 text-right">Télétravail</th>
                <th className="py-3 px-4 text-right">Plus récente</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((row) => (
                <tr key={row.source} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-5">
                    <p className="font-medium text-slate-900">{row.source}</p>
                    <p className="text-xs text-slate-500">{row.regionLabel}</p>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                    {row.count}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {row.fiableCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                    {row.cautionCount + row.suspectCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-700">
                    {row.highAcceptCount}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.withSalaryCount}/{row.count}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.remoteCount}
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {row.newestLabel}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onFilterByPlatform(row.source)}
                        className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Voir les offres
                      </button>
                      {row.searchUrl && (
                        <a
                          href={row.searchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100"
                          aria-label={`Ouvrir la recherche sur ${row.source}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : crossPostedGroups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            Aucun doublon exact détecté entre plateformes.
          </p>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Chaque annonce affichée provient actuellement d&apos;une source distincte. Si une même
            offre apparaît sur plusieurs sites, elle sera confrontée ici pour comparer les dates,
            salaires et niveaux de fiabilité.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {crossPostedGroups.map((group) => (
            <div
              key={group.key}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {group.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {group.company} · {group.location} · Présente sur{' '}
                    <span className="font-medium text-slate-900 tabular-nums">
                      {group.platforms.length} plateformes
                    </span>
                  </p>
                </div>
                {(group.hasSalaryDiff || group.hasTrustDiff) && (
                  <p className="text-xs text-amber-700 font-medium">
                    {[
                      group.hasSalaryDiff ? 'Écart de salaire affiché' : '',
                      group.hasTrustDiff ? 'Niveau de fiabilité différent' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {group.entries.map((entry) => {
                  const safeUrl = getSafeExternalUrl(entry.job.url);
                  return (
                    <div
                      key={entry.job.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                        <span className="font-semibold text-slate-900">{entry.job.source}</span>
                        <span className="inline-flex items-center gap-1">
                          {entry.trust.level === 'fiable' ? (
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                          ) : entry.trust.level === 'suspecte' ? (
                            <ShieldAlert className="h-3.5 w-3.5 text-red-700" />
                          ) : (
                            <ShieldQuestion className="h-3.5 w-3.5 text-amber-700" />
                          )}
                          <span
                            className={
                              entry.trust.level === 'fiable'
                                ? 'text-emerald-700'
                                : entry.trust.level === 'suspecte'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }
                          >
                            {entry.trust.label}
                          </span>
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {entry.job.postedDate ? `Publiée : ${entry.job.postedDate}` : 'Date non précisée'}
                        </span>
                        <span className="text-slate-700 tabular-nums">
                          {entry.job.salary || 'Salaire non précisé'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectJob(entry.job.id)}
                          className="text-blue-700 hover:underline font-medium cursor-pointer whitespace-nowrap"
                        >
                          Détails
                        </button>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 whitespace-nowrap"
                          >
                            Ouvrir
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
