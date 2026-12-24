import {useMemo, useState, type FormEvent} from 'react';
import {
  Award,
  Clock,
  ExternalLink,
  Globe2,
  GraduationCap,
  Loader2,
  LocateFixed,
  MapPin,
  Monitor,
  Search,
} from 'lucide-react';
import type {
  SectorFilter,
  SourceLink,
  TrainingCostFilter,
  TrainingListing,
  TrainingMode,
  TrainingSearchCriteria,
  TrainingSortMode,
} from '../types.ts';
import {formatFrenchDateTime, getSafeExternalUrl} from '../utils/storage.ts';
import {locateUserWithFallback} from '../utils/locateUser.ts';
import {TRAINING_PORTALS} from '../utils/trainingPlatforms.ts';

interface TrainingsViewProps {
  criteria: TrainingSearchCriteria;
  onChangeCriteria: (next: TrainingSearchCriteria) => void;
  onSearch: (criteria: TrainingSearchCriteria) => Promise<void>;
  loading: boolean;
  error: string | null;
  trainings: TrainingListing[];
  sources: SourceLink[];
  summary: string;
  searchedAt: string | null;
}

const MODE_OPTIONS: TrainingMode[] = ['Toutes', 'En ligne', 'Physique', 'Hybride'];

const SECTOR_OPTIONS: SectorFilter[] = [
  'Tous',
  'Informatique & Tech',
  'Finance, Banque & Comptabilité',
  'Commerce, Vente & Retail',
  'Marketing, Médias & Communication',
  'Santé, Médical & Pharmacie',
  'BTP, Architecture & Ingénierie',
  'Industrie, Énergie & Mines',
  'Agriculture & Agroalimentaire',
  'Logistique, Transport & Maritime',
  'Administration, Juridique & RH',
  'Éducation, Recherche & Formation',
  'ONG, Humanitaire & International',
  'Hôtellerie, Tourisme & Restauration',
  'Artisanat, Maintenance & Services',
];

const COUNTRY_OPTIONS: string[] = [
  'Tous',
  'France',
  'États-Unis',
  'International',
  'Côte d’Ivoire',
  'Sénégal',
  'Maroc',
  'Cameroun',
  'Canada',
  'Belgique',
  'Suisse',
];

const COST_OPTIONS: Array<{id: TrainingCostFilter; label: string}> = [
  {id: 'Toutes', label: 'Gratuites & payantes'},
  {id: 'Gratuite', label: 'Gratuites / finançables'},
  {id: 'Payante', label: 'Payantes / certifiantes'},
];

export default function TrainingsView({
  criteria,
  onChangeCriteria,
  onSearch,
  loading,
  error,
  trainings,
  sources,
  summary,
  searchedAt,
}: TrainingsViewProps) {
  const [quickFilter, setQuickFilter] = useState('');
  const [modeTab, setModeTab] = useState<TrainingMode>('Toutes');
  const [countryChip, setCountryChip] = useState<string>('Tous');
  const [providerFilter, setProviderFilter] = useState<string>('Tous');
  const [sortMode, setSortMode] = useState<TrainingSortMode>('pertinence');
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setModeTab(criteria.mode);
    setCountryChip('Tous');
    setProviderFilter('Tous');
    void onSearch(criteria);
  };

  const handleQuickTopic = (topic: string) => {
    const next: TrainingSearchCriteria = {
      ...criteria,
      query: topic,
      mode: 'Toutes',
      country: 'Tous',
      location: '',
      sector: 'Tous',
    };
    onChangeCriteria(next);
    setModeTab('Toutes');
    setCountryChip('Tous');
    setProviderFilter('Tous');
    void onSearch(next);
  };

  const handleLocateMe = async () => {
    setLocating(true);
    setLocationError(null);
    setLocationNote(null);
    try {
      const located = await locateUserWithFallback();
      onChangeCriteria({
        ...criteria,
        location: located.city || located.label,
        country: located.country || criteria.country,
      });
      setLocationNote(
        located.source === 'gps'
          ? `Position GPS détectée : ${located.label}`
          : `Position approximative détectée via votre réseau : ${located.label} (modifiable)`,
      );
    } catch (err) {
      setLocationError(
        err instanceof Error
          ? err.message
          : 'Position indisponible. Saisissez votre ville manuellement.',
      );
    } finally {
      setLocating(false);
    }
  };

  const stats = useMemo(() => {
    const online = trainings.filter((t) => t.mode === 'En ligne').length;
    const physical = trainings.filter((t) => t.mode === 'Physique').length;
    const hybrid = trainings.filter((t) => t.mode === 'Hybride').length;
    const countries = new Map<string, number>();
    const providers = new Map<string, number>();
    for (const t of trainings) {
      countries.set(t.country, (countries.get(t.country) ?? 0) + 1);
      providers.set(t.provider, (providers.get(t.provider) ?? 0) + 1);
    }
    const sortedCountries = Array.from(countries.entries()).sort((a, b) => b[1] - a[1]);
    const sortedProviders = Array.from(providers.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], 'fr'),
    );
    return {online, physical, hybrid, sortedCountries, sortedProviders};
  }, [trainings]);

  const filteredTrainings = useMemo(() => {
    const q = quickFilter.trim().toLowerCase();
    const list = trainings.filter((t) => {
      if (modeTab !== 'Toutes' && t.mode !== modeTab) return false;
      if (countryChip !== 'Tous' && t.country !== countryChip) return false;
      if (providerFilter !== 'Tous' && t.provider !== providerFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.institution.toLowerCase().includes(q) ||
        t.provider.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q) ||
        t.domain.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortMode === 'mode') {
      const order: Record<string, number> = {Physique: 0, Hybride: 1, 'En ligne': 2};
      sorted.sort((a, b) => (order[a.mode] ?? 3) - (order[b.mode] ?? 3));
    } else if (sortMode === 'pays') {
      sorted.sort(
        (a, b) =>
          a.country.localeCompare(b.country, 'fr') || a.location.localeCompare(b.location, 'fr'),
      );
    } else if (sortMode === 'recent') {
      sorted.sort((a, b) => (b.startDate ? 1 : 0) - (a.startDate ? 1 : 0));
    }
    return sorted;
  }, [trainings, modeTab, countryChip, providerFilter, quickFilter, sortMode]);

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="mb-5">
          <p className="text-xs font-medium text-blue-700 mb-1">
            Formations réelles · En ligne &amp; présentiel
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900">
            Trouvez des formations vérifiées dans tous les domaines
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
            Parcourez en direct les catalogues officiels de <strong>MSF Academy</strong>,{' '}
            <strong>Croix-Rouge française</strong>, <strong>Institut Bioforce</strong>,{' '}
            <strong>OMS</strong>, FUN-MOOC, Intercarif-Oref, Parcoursup, MIT Open Learning, Coursera
            et Microsoft Learn — en ligne ou en présentiel, par pays et par ville.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label
                htmlFor="training-query"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Formation, métier ou compétence
              </label>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="training-query"
                  type="text"
                  value={criteria.query}
                  onChange={(e) => onChangeCriteria({...criteria, query: e.target.value})}
                  placeholder="Ex. comptabilité, Python, santé, marketing, BTS…"
                  className="w-full h-11 pl-10 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="training-country"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Pays
              </label>
              <select
                id="training-country"
                value={criteria.country}
                onChange={(e) => onChangeCriteria({...criteria, country: e.target.value})}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Tous' ? 'Tous les pays' : c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="training-location"
                  className="text-xs font-medium text-slate-700"
                >
                  Ville / région
                </label>
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locating}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer disabled:opacity-60"
                >
                  {locating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <LocateFixed className="h-3 w-3" />
                  )}
                  Ma position
                </button>
              </div>
              <div className="relative">
                <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="training-location"
                  type="text"
                  value={criteria.location}
                  onChange={(e) => onChangeCriteria({...criteria, location: e.target.value})}
                  placeholder="Ex. Paris, Lyon, Abidjan, Cambridge…"
                  className="w-full h-11 pl-10 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          {(locationNote || locationError) && (
            <p className={`text-xs ${locationError ? 'text-red-700' : 'text-slate-600'}`}>
              {locationError || locationNote}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label
                htmlFor="training-mode"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Format
              </label>
              <select
                id="training-mode"
                value={criteria.mode}
                onChange={(e) =>
                  onChangeCriteria({...criteria, mode: e.target.value as TrainingMode})
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {MODE_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m === 'Toutes' ? 'En ligne & Physique' : m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="training-sector"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Domaine
              </label>
              <select
                id="training-sector"
                value={criteria.sector}
                onChange={(e) =>
                  onChangeCriteria({...criteria, sector: e.target.value as SectorFilter})
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {SECTOR_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'Tous' ? 'Tous les domaines' : s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="training-cost"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Coût / financement
              </label>
              <select
                id="training-cost"
                value={criteria.cost}
                onChange={(e) =>
                  onChangeCriteria({...criteria, cost: e.target.value as TrainingCostFilter})
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {COST_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 inline-flex items-center justify-center gap-2 px-5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Recherche…
                  </>
                ) : (
                  <>
                    <GraduationCap className="h-4 w-4" />
                    Rechercher
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-slate-500">
            <span>Accès rapide :</span>
            {[
              {label: 'Langues (Anglais, Arabe, Chinois…)', query: 'Langue'},
              {label: 'Médecins Sans Frontières', query: 'MSF'},
              {label: 'Croix-Rouge / Secourisme', query: 'Croix-Rouge'},
              {label: 'Humanitaire (Bioforce)', query: 'Humanitaire'},
              {label: 'Santé & OMS', query: 'OMS'},
              {label: 'Informatique & IA', query: 'Informatique'},
              {label: 'Comptabilité & Finance', query: 'Finance'},
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleQuickTopic(item.query)}
                className="text-slate-700 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 hover:decoration-blue-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>
        </form>
      </section>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-6 py-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="space-y-3" aria-busy="true">
          <p className="text-sm text-slate-600">
            Chargement des formations réelles en ligne et en présentiel…
          </p>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-3"
            >
              <div className="h-3 w-36 bg-slate-200 rounded" />
              <div className="h-5 w-2/3 bg-slate-200 rounded" />
              <div className="h-4 w-1/2 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && searchedAt && (
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900">
                <span className="tabular-nums">{filteredTrainings.length}</span>{' '}
                {filteredTrainings.length > 1 ? 'formations affichées' : 'formation affichée'}
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-2xl">{summary}</p>
            </div>
            <p className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
              Actualisé le {formatFrenchDateTime(searchedAt)}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setModeTab('Toutes')}
              className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                modeTab === 'Toutes'
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
              }`}
            >
              <span className="block text-[11px] text-slate-500">Total disponible</span>
              <span className="block text-lg font-semibold tabular-nums mt-0.5">
                {trainings.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('En ligne')}
              className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                modeTab === 'En ligne'
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
              }`}
            >
              <span className="block text-[11px] text-slate-500">En ligne</span>
              <span className="block text-lg font-semibold tabular-nums mt-0.5">
                {stats.online}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('Physique')}
              className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                modeTab === 'Physique'
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
              }`}
            >
              <span className="block text-[11px] text-slate-500">Physique / présentiel</span>
              <span className="block text-lg font-semibold tabular-nums mt-0.5">
                {stats.physical}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('Hybride')}
              className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                modeTab === 'Hybride'
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
              }`}
            >
              <span className="block text-[11px] text-slate-500">Hybride</span>
              <span className="block text-lg font-semibold tabular-nums mt-0.5">
                {stats.hybrid}
              </span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCountryChip('Tous')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  countryChip === 'Tous'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                Tous les pays
              </button>
              {stats.sortedCountries.map(([country, count]) => (
                <button
                  key={country}
                  type="button"
                  onClick={() => setCountryChip(country)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                    countryChip === country
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {country} ({count})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value)}
                aria-label="Filtrer par organisme"
                className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                <option value="Tous">Tous les organismes</option>
                {stats.sortedProviders.map(([provider, count]) => (
                  <option key={provider} value={provider}>
                    {provider} ({count})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={quickFilter}
                onChange={(e) => setQuickFilter(e.target.value)}
                placeholder="Filtrer dans la liste…"
                aria-label="Filtrer les formations"
                className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as TrainingSortMode)}
                aria-label="Trier les formations"
                className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                <option value="pertinence">Trier : Pertinence</option>
                <option value="mode">Trier : Physique / En ligne</option>
                <option value="pays">Trier : Pays / Lieu</option>
                <option value="recent">Trier : Dates disponibles</option>
              </select>
            </div>
          </div>

          {filteredTrainings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">
                Aucune formation ne correspond à ce filtre.
              </p>
              <button
                type="button"
                onClick={() => {
                  setModeTab('Toutes');
                  setCountryChip('Tous');
                  setProviderFilter('Tous');
                  setQuickFilter('');
                }}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Réinitialiser les filtres d&apos;affichage
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTrainings.map((t) => {
                const safeUrl = getSafeExternalUrl(t.url);
                const ModeIcon =
                  t.mode === 'En ligne' ? Monitor : t.mode === 'Physique' ? MapPin : Globe2;
                return (
                  <article
                    key={t.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-xs text-slate-500 min-w-0">
                          <span className="font-semibold text-slate-700">{t.provider}</span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span>{t.domain}</span>
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                            t.mode === 'Physique'
                              ? 'text-emerald-700'
                              : t.mode === 'Hybride'
                                ? 'text-amber-700'
                                : 'text-blue-700'
                          }`}
                        >
                          <ModeIcon className="h-3.5 w-3.5" />
                          {t.mode}
                        </span>
                      </div>

                      <h4 className="font-display text-base font-semibold text-slate-900 leading-snug">
                        {t.title}
                      </h4>

                      <p className="text-xs font-medium text-slate-700">
                        {t.institution}
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-600 font-normal">
                          {t.location} ({t.country})
                        </span>
                      </p>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {t.summary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        {t.costLabel && (
                          <span className={t.isFree ? 'font-medium text-emerald-700' : ''}>
                            {t.costLabel}
                          </span>
                        )}
                        {t.duration && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {t.duration}
                          </span>
                        )}
                        {t.certification && (
                          <span className="inline-flex items-center gap-1">
                            <Award className="h-3 w-3" />
                            Certifiante
                          </span>
                        )}
                        {t.startDate && <span>Début : {t.startDate}</span>}
                        {t.deadline && <span>Clôture : {t.deadline}</span>}
                      </div>

                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap"
                        >
                          Voir la formation
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {sources.length > 0 && (
            <section className="pt-4 border-t border-slate-200">
              <h4 className="text-xs font-semibold text-slate-500 mb-2">
                Catalogues officiels interrogés ({sources.length})
              </h4>
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                {sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 hover:underline"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!loading && (
        <section className="pt-6 border-t border-slate-200 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Accès direct aux plateformes de formation par pays et zone ({TRAINING_PORTALS.length})
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Explorez aussi les catalogues nationaux africains, européens et internationaux en un
              clic.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {TRAINING_PORTALS.map((portal) => (
              <a
                key={portal.id}
                href={portal.buildUrl(criteria.query)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-700 rounded-lg text-xs transition-colors"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900 truncate">{portal.name}</span>
                  <span className="block text-[11px] text-slate-500 truncate">
                    {portal.region} · {portal.mode}
                  </span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
