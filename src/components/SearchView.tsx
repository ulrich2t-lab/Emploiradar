import {useMemo, useState, type FormEvent} from 'react';
import {
  BellPlus,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AcceptanceTier,
  CandidateProfile,
  ContractFilter,
  ExperienceFilter,
  JobListing,
  JobSortMode,
  PlatformRegion,
  PostedWithinFilter,
  RadiusFilter,
  SearchCriteria,
  SectorFilter,
  SourceLink,
  TrustLevel,
  WorkModeFilter,
} from '../types.ts';
import {
  analyzeJobTrust,
  estimateAcceptance,
  extractSourceDomains,
  parsePostedAgeDays,
  type AcceptanceAssessment,
  type TrustAssessment,
} from '../utils/jobAnalysis.ts';
import {formatFrenchDateTime, getJobDedupeKey, getSafeExternalUrl} from '../utils/storage.ts';
import {
  buildCrossPostedMap,
  buildPlatformComparisons,
  findCrossPostedGroups,
} from '../utils/platformComparison.ts';
import {getPlatformsForRegion, PLATFORM_REGIONS} from '../utils/platforms.ts';
import JobDetailPanel from './JobDetailPanel.tsx';
import PlatformComparisonView from './PlatformComparisonView.tsx';

interface SearchViewProps {
  criteria: SearchCriteria;
  onChangeCriteria: (next: SearchCriteria) => void;
  onSearch: (criteria: SearchCriteria) => Promise<void>;
  loading: boolean;
  error: string | null;
  jobs: JobListing[];
  sources: SourceLink[];
  summary: string;
  searchedAt: string | null;
  savedKeys: Set<string>;
  onToggleSave: (job: JobListing) => void;
  onCreateAlertFromCriteria: (criteria: SearchCriteria) => void;
  profile: CandidateProfile;
  onOpenProfile: () => void;
}

const CONTRACT_OPTIONS: ContractFilter[] = [
  'Tous',
  'CDI',
  'CDD',
  'Stage',
  'Alternance',
  'Freelance',
  'Temps partiel',
];

const WORK_MODE_OPTIONS: WorkModeFilter[] = ['Tous', 'Télétravail', 'Hybride', 'Sur site'];

const EXPERIENCE_OPTIONS: ExperienceFilter[] = [
  'Tous',
  'Débutant / Junior',
  'Intermédiaire (2–5 ans)',
  'Confirmé / Senior (5+ ans)',
];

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

const RADIUS_OPTIONS: RadiusFilter[] = [
  'Ville exacte',
  '+25 km',
  '+50 km',
  'Tout le pays',
  'International',
];

const POSTED_OPTIONS: Array<{id: PostedWithinFilter; label: string}> = [
  {id: '24h', label: 'Dernières 24 h'},
  {id: '7j', label: '7 derniers jours'},
  {id: '30j', label: '30 derniers jours'},
  {id: 'Toutes', label: 'Toutes dates'},
];

const QUICK_SEARCHES: Array<{label: string; role: string; location: string}> = [
  {label: 'Développeur web · Abidjan', role: 'Développeur web', location: 'Abidjan'},
  {label: 'Comptable · Dakar', role: 'Comptable', location: 'Dakar'},
  {label: 'Chef de projet · Paris', role: 'Chef de projet', location: 'Paris'},
  {label: 'Support client · Télétravail', role: 'Support client', location: 'Télétravail'},
];

const EDITORIAL_IMAGE = '/src/assets/images/career_desk_editorial_1797784906913.jpg';

export default function SearchView({
  criteria,
  onChangeCriteria,
  onSearch,
  loading,
  error,
  jobs,
  sources,
  summary,
  searchedAt,
  savedKeys,
  onToggleSave,
  onCreateAlertFromCriteria,
  profile,
  onOpenProfile,
}: SearchViewProps) {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(true);
  const [resultFilterText, setResultFilterText] = useState('');
  const [modeTab, setModeTab] = useState<'all' | 'remote' | 'saved'>('all');
  const [selectedSource, setSelectedSource] = useState<string>('Toutes');
  const [acceptanceFilter, setAcceptanceFilter] = useState<'all' | AcceptanceTier>('all');
  const [trustFilter, setTrustFilter] = useState<'all' | TrustLevel>('all');
  const [hideSuspects, setHideSuspects] = useState(true);
  const [resultDateFilter, setResultDateFilter] = useState<PostedWithinFilter>('Toutes');
  const [sortMode, setSortMode] = useState<JobSortMode>('pertinence');
  const [resultsView, setResultsView] = useState<'list' | 'compare'>('list');
  const [imageError, setImageError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const activeRegion: PlatformRegion = criteria.region ?? 'Toutes';
  const activePlatforms = useMemo(() => getPlatformsForRegion(activeRegion), [activeRegion]);

  const verifiedSourceDomains = useMemo(() => extractSourceDomains(sources), [sources]);

  const enrichedJobs = useMemo(() => {
    return jobs.map((job) => ({
      job,
      trust: analyzeJobTrust(job, verifiedSourceDomains) as TrustAssessment,
      acceptance: estimateAcceptance(job, profile, criteria) as AcceptanceAssessment,
      ageDays: parsePostedAgeDays(job.postedDate),
    }));
  }, [jobs, verifiedSourceDomains, profile, criteria]);

  const suspectCount = useMemo(
    () => enrichedJobs.filter((item) => item.trust.level === 'suspecte').length,
    [enrichedJobs],
  );

  const availableSources = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enrichedJobs) {
      if (hideSuspects && item.trust.level === 'suspecte') continue;
      const name = item.job.source || 'Autre';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [enrichedJobs, hideSuspects]);

  const visibleForComparison = useMemo(
    () => (hideSuspects ? enrichedJobs.filter((i) => i.trust.level !== 'suspecte') : enrichedJobs),
    [enrichedJobs, hideSuspects],
  );

  const platformComparisons = useMemo(
    () => buildPlatformComparisons(visibleForComparison, criteria),
    [visibleForComparison, criteria],
  );

  const crossPostedGroups = useMemo(
    () => findCrossPostedGroups(visibleForComparison),
    [visibleForComparison],
  );

  const crossPostedMap = useMemo(
    () => buildCrossPostedMap(crossPostedGroups),
    [crossPostedGroups],
  );

  const filteredItems = useMemo(() => {
    const q = resultFilterText.trim().toLowerCase();
    const list = enrichedJobs.filter((item) => {
      const {job, trust, acceptance, ageDays} = item;
      if (hideSuspects && trust.level === 'suspecte') {
        return false;
      }
      if (trustFilter !== 'all' && trust.level !== trustFilter) {
        return false;
      }
      if (acceptanceFilter !== 'all' && acceptance.tier !== acceptanceFilter) {
        return false;
      }
      if (resultDateFilter !== 'Toutes') {
        const maxDays =
          resultDateFilter === '24h' ? 1 : resultDateFilter === '7j' ? 7 : 30;
        if (ageDays !== null && ageDays > maxDays) {
          return false;
        }
        if (ageDays === null && resultDateFilter === '24h') {
          return false;
        }
      }
      if (selectedSource !== 'Toutes' && (job.source || 'Autre') !== selectedSource) {
        return false;
      }
      if (modeTab === 'remote' && !job.workMode.toLowerCase().includes('télétravail')) {
        return false;
      }
      if (modeTab === 'saved' && !savedKeys.has(getJobDedupeKey(job))) {
        return false;
      }
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.source.toLowerCase().includes(q) ||
        (job.deadline ?? '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortMode === 'pertinence') {
      sorted.sort((a, b) => b.acceptance.rank - a.acceptance.rank || b.trust.rank - a.trust.rank);
    } else if (sortMode === 'recent') {
      sorted.sort((a, b) => (a.ageDays ?? 9999) - (b.ageDays ?? 9999));
    } else if (sortMode === 'fiabilite') {
      sorted.sort((a, b) => b.trust.rank - a.trust.rank || b.acceptance.rank - a.acceptance.rank);
    }
    return sorted;
  }, [
    enrichedJobs,
    resultFilterText,
    modeTab,
    savedKeys,
    selectedSource,
    hideSuspects,
    trustFilter,
    acceptanceFilter,
    resultDateFilter,
    sortMode,
  ]);

  const selectedEntry = useMemo(
    () => enrichedJobs.find((item) => item.job.id === selectedJobId) ?? null,
    [enrichedJobs, selectedJobId],
  );

  const selectedJob = selectedEntry?.job ?? null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSelectedJobId(null);
    setSelectedSource('Toutes');
    void onSearch(criteria);
  };

  const handleQuickSearch = (role: string, location: string) => {
    const next: SearchCriteria = {
      ...criteria,
      role,
      location: location === 'Télétravail' ? '' : location,
      workMode: location === 'Télétravail' ? 'Télétravail' : 'Tous',
    };
    onChangeCriteria(next);
    setSelectedJobId(null);
    setSelectedSource('Toutes');
    void onSearch(next);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocationError("La géolocalisation n'est pas prise en charge par ce navigateur.");
      return;
    }
    setLocating(true);
    setLocationError(null);
    setLocationNote(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const response = await fetch('/api/location/reverse', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              lat: position.coords.latitude,
              lon: position.coords.longitude,
            }),
          });
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data?.error || 'Impossible de reconnaître votre ville.');
          }
          const nextRegion: PlatformRegion =
            data.suggestedRegion === 'Afrique' ||
            data.suggestedRegion === 'France / Europe' ||
            data.suggestedRegion === 'International'
              ? data.suggestedRegion
              : 'Toutes';
          const nextCriteria: SearchCriteria = {
            ...criteria,
            location: data.label,
            region: nextRegion,
            radius: criteria.radius ?? '+25 km',
          };
          onChangeCriteria(nextCriteria);
          setLocationNote(`Position appliquée : ${data.label}`);
          setSelectedJobId(null);
          setSelectedSource('Toutes');
          void onSearch(nextCriteria);
        } catch (err) {
          setLocationError(
            err instanceof Error
              ? err.message
              : 'Impossible de déterminer votre localisation.',
          );
        } finally {
          setLocating(false);
        }
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setLocationError(
            "Autorisation de localisation refusée. Vous pouvez saisir votre ville manuellement.",
          );
        } else {
          setLocationError(
            "Position indisponible pour le moment. Saisissez votre ville manuellement.",
          );
        }
      },
      {enableHighAccuracy: false, timeout: 10000, maximumAge: 300000},
    );
  };

  const hasSearched = searchedAt !== null || loading || error !== null;

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={criteria.role}
                onChange={(e) => onChangeCriteria({...criteria, role: e.target.value})}
                placeholder="Poste recherché (ex. Développeur, Commercial, Infirmier)"
                aria-label="Poste recherché"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 bg-white"
              />
            </div>

            <div className="md:col-span-4 relative flex items-center">
              <MapPin
                className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={criteria.location}
                onChange={(e) => {
                  onChangeCriteria({...criteria, location: e.target.value});
                  setLocationNote(null);
                }}
                placeholder="Ville, pays (ex. Abidjan, Paris)"
                aria-label="Ville ou pays"
                className="w-full pl-10 pr-28 py-2.5 text-sm rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 bg-white"
              />
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={locating}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                title="Utiliser ma position actuelle"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" />
                )}
                <span>{locating ? 'GPS…' : 'Ma position'}</span>
              </button>
            </div>

            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Recherche…
                  </>
                ) : (
                  'Rechercher'
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className={`p-2.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  showFilters
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-300 hover:text-slate-900'
                }`}
                aria-label="Afficher ou masquer les critères avancés"
                aria-expanded={showFilters}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          {(locationNote || locationError) && (
            <p
              className={`text-xs ${
                locationError ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {locationError ?? locationNote}
            </p>
          )}

          {showFilters && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="search-sector" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Secteur d&apos;activité
                </label>
                <select
                  id="search-sector"
                  value={criteria.sector ?? 'Tous'}
                  onChange={(e) =>
                    onChangeCriteria({...criteria, sector: e.target.value as SectorFilter})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {SECTOR_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="search-radius" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Rayon géographique
                </label>
                <select
                  id="search-radius"
                  value={criteria.radius ?? 'Ville exacte'}
                  onChange={(e) =>
                    onChangeCriteria({...criteria, radius: e.target.value as RadiusFilter})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {RADIUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="search-posted" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Date de publication
                </label>
                <select
                  id="search-posted"
                  value={criteria.postedWithin ?? '7j'}
                  onChange={(e) =>
                    onChangeCriteria({
                      ...criteria,
                      postedWithin: e.target.value as PostedWithinFilter,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {POSTED_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="search-contract" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Type de contrat
                </label>
                <select
                  id="search-contract"
                  value={criteria.contract}
                  onChange={(e) =>
                    onChangeCriteria({...criteria, contract: e.target.value as ContractFilter})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {CONTRACT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="search-mode" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Mode de travail
                </label>
                <select
                  id="search-mode"
                  value={criteria.workMode}
                  onChange={(e) =>
                    onChangeCriteria({...criteria, workMode: e.target.value as WorkModeFilter})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {WORK_MODE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="search-exp" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Expérience
                </label>
                <select
                  id="search-exp"
                  value={criteria.experience}
                  onChange={(e) =>
                    onChangeCriteria({...criteria, experience: e.target.value as ExperienceFilter})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {EXPERIENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="search-salary" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Salaire minimum (optionnel)
                </label>
                <input
                  id="search-salary"
                  type="text"
                  value={criteria.salaryMin ?? ''}
                  onChange={(e) => onChangeCriteria({...criteria, salaryMin: e.target.value})}
                  placeholder="Ex. 450 000 FCFA, 40k€"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label htmlFor="search-keywords" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Mots-clés précis
                </label>
                <input
                  id="search-keywords"
                  type="text"
                  value={criteria.keywords}
                  onChange={(e) => onChangeCriteria({...criteria, keywords: e.target.value})}
                  placeholder="Ex. Python, anglais, Sage..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 mr-1">Plateformes :</span>
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="group"
                aria-label="Choisir les plateformes d'emploi"
              >
                {PLATFORM_REGIONS.map((region) => (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => onChangeCriteria({...criteria, region: region.id})}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      activeRegion === region.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {region.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {activePlatforms.length} plateformes ciblées
              </span>
            </div>

            {(criteria.role.trim() || criteria.keywords.trim()) && (
              <button
                type="button"
                onClick={() => onCreateAlertFromCriteria(criteria)}
                className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-800 font-medium cursor-pointer whitespace-nowrap self-start lg:self-auto"
              >
                <BellPlus className="h-3.5 w-3.5" />
                Enregistrer en alerte
              </button>
            )}
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <span>Exemples :</span>
            {QUICK_SEARCHES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => handleQuickSearch(sample.role, sample.location)}
                className="text-slate-700 hover:text-blue-700 underline decoration-slate-300 underline-offset-4 hover:decoration-blue-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </form>
      </section>

      {!hasSearched && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="lg:col-span-6 p-8 lg:p-10 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-700 mb-3">
              Veille emploi multi-plateformes
            </p>
            <h2 className="font-display text-2xl lg:text-3xl font-semibold text-slate-900 leading-tight max-w-lg">
              Centralisez les offres publiées sur le web en une seule recherche.
            </h2>
            <p className="mt-4 text-sm lg:text-base text-slate-600 leading-relaxed max-w-lg">
              Lancez une recherche par poste, secteur ou ville pour comparer en direct les offres
              de Remotive, Arbeitnow, Jobicy, RemoteOK, We Work Remotely, Himalayas, Working Nomads
              et DevITjobs, avec accès direct vers LinkedIn, Indeed et les portails régionaux.
            </p>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-slate-100">
              <div>
                <p className="text-sm font-semibold text-slate-900">Sources vérifiées</p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Liens directs vers les plateformes d&apos;emploi d&apos;origine.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Alertes locales</p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Relancez vos recherches favorites d&apos;un clic ou à intervalle choisi.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Suivi structuré</p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Statuts, notes personnelles et messages adaptés à chaque poste.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[380px] bg-slate-100">
            {!imageError ? (
              <img
                src={EDITORIAL_IMAGE}
                alt="Bureau lumineux préparé pour la recherche d'emploi"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8 bg-slate-100 text-slate-500 text-sm">
                Espace de recherche d&apos;emploi EmploiRadar
              </div>
            )}
          </div>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-6 py-4 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="space-y-3" aria-busy="true" aria-label="Chargement des offres">
          <p className="text-sm text-slate-600">
            Recherche d&apos;offres récentes sur le web en cours…
          </p>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-3"
            >
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-5 w-2/3 bg-slate-200 rounded" />
              <div className="h-4 w-1/2 bg-slate-100 rounded" />
              <div className="h-4 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && searchedAt && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                <span className="tabular-nums">{filteredItems.length}</span>{' '}
                {filteredItems.length > 1 ? 'offres affichées' : 'offre affichée'}
                {hideSuspects && suspectCount > 0 && (
                  <span className="ml-2 text-xs font-normal text-amber-700 tabular-nums">
                    ({suspectCount}{' '}
                    {suspectCount > 1 ? 'offres suspectes masquées' : 'offre suspecte masquée'})
                  </span>
                )}
              </h2>
              <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                {summary}{' '}
                <span className="text-slate-400 tabular-nums">
                  · Mis à jour le {formatFrenchDateTime(searchedAt)}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {jobs.length > 0 && (
                <div
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                  role="tablist"
                  aria-label="Affichage des résultats"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultsView === 'list'}
                    onClick={() => setResultsView('list')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      resultsView === 'list'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Liste des offres
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={resultsView === 'compare'}
                    onClick={() => setResultsView('compare')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      resultsView === 'compare'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Confrontation ({platformComparisons.length})
                  </button>
                </div>
              )}

              {resultsView === 'list' && (
                <>
                  <div
                    className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                    role="tablist"
                    aria-label="Filtrer les résultats"
                  >
                    {(
                      [
                        {id: 'all', label: 'Toutes'},
                        {id: 'remote', label: 'Télétravail'},
                        {id: 'saved', label: 'Sauvegardées'},
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={modeTab === tab.id}
                        onClick={() => setModeTab(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          modeTab === tab.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {jobs.length > 0 && (
                    <input
                      type="text"
                      value={resultFilterText}
                      onChange={(e) => setResultFilterText(e.target.value)}
                      placeholder="Filtrer dans la liste…"
                      aria-label="Filtrer dans les résultats"
                      className="w-48 px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400"
                    />
                  )}
                </>
              )}
            </div>
          </div>

          {jobs.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 whitespace-nowrap">
                <span>Probabilité :</span>
                <select
                  value={acceptanceFilter}
                  onChange={(e) => setAcceptanceFilter(e.target.value as 'all' | AcceptanceTier)}
                  aria-label="Filtrer par probabilité d'acceptation"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="all">Toutes</option>
                  <option value="elevee">Élevée</option>
                  <option value="moyenne">Moyenne</option>
                  <option value="faible">À tenter</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-600 whitespace-nowrap">
                <span>Fiabilité :</span>
                <select
                  value={trustFilter}
                  onChange={(e) => setTrustFilter(e.target.value as 'all' | TrustLevel)}
                  aria-label="Filtrer par fiabilité"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="all">Toutes</option>
                  <option value="fiable">Fiables uniquement</option>
                  <option value="a_verifier">À vérifier</option>
                  <option value="suspecte">Suspectes</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-600 whitespace-nowrap">
                <span>Publication :</span>
                <select
                  value={resultDateFilter}
                  onChange={(e) => setResultDateFilter(e.target.value as PostedWithinFilter)}
                  aria-label="Filtrer par date de publication"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="Toutes">Toutes dates</option>
                  <option value="24h">Dernières 24 h</option>
                  <option value="7j">7 derniers jours</option>
                  <option value="30j">30 derniers jours</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-600 whitespace-nowrap">
                <span>Trier par :</span>
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as JobSortMode)}
                  aria-label="Trier les résultats"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="pertinence">Meilleure compatibilité</option>
                  <option value="recent">Plus récentes</option>
                  <option value="fiabilite">Plus fiables</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer whitespace-nowrap ml-auto">
                <input
                  type="checkbox"
                  checked={hideSuspects}
                  onChange={(e) => setHideSuspects(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Masquer fausses offres / suspectes</span>
              </label>
            </div>
          )}

          {availableSources.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 mr-1">Filtrer par plateforme :</span>
              <button
                type="button"
                onClick={() => setSelectedSource('Toutes')}
                className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedSource === 'Toutes'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                Toutes ({hideSuspects ? jobs.length - suspectCount : jobs.length})
              </button>
              {availableSources.map(([srcName, count]) => (
                <button
                  key={srcName}
                  type="button"
                  onClick={() => setSelectedSource(srcName)}
                  className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedSource === srcName
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {srcName} <span className="tabular-nums opacity-75">({count})</span>
                </button>
              ))}
            </div>
          )}

          {resultsView === 'compare' ? (
            <PlatformComparisonView
              rows={platformComparisons}
              crossPostedGroups={crossPostedGroups}
              onFilterByPlatform={(source) => {
                setSelectedSource(source);
                setResultsView('list');
              }}
              onSelectJob={(jobId) => {
                setSelectedJobId(jobId);
                setResultsView('list');
              }}
            />
          ) : filteredItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm font-medium text-slate-900">
                Aucune offre ne correspond à ces filtres.
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                Essayez d&apos;assouplir la probabilité, la date de publication ou le filtre de
                plateforme.
              </p>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-6 items-start ${
                selectedJob ? 'xl:grid-cols-12' : ''
              }`}
            >
              <div
                className={`divide-y divide-slate-200 bg-white border border-slate-200 rounded-xl overflow-hidden ${
                  selectedJob ? 'xl:col-span-6' : ''
                }`}
              >
                {filteredItems.map(({job, trust, acceptance}) => {
                  const key = getJobDedupeKey(job);
                  const isSaved = savedKeys.has(key);
                  const isSelected = selectedJob?.id === job.id;
                  const safeUrl = getSafeExternalUrl(job.url);

                  const meta = [
                    job.company,
                    job.location,
                    job.contract !== 'Non précisé' ? job.contract : '',
                    job.workMode !== 'Non précisé' ? job.workMode : '',
                    job.postedDate ? `Publiée : ${job.postedDate}` : '',
                    job.deadline ? `Limite : ${job.deadline}` : '',
                    job.recruitmentStatus ?? '',
                  ].filter(Boolean);

                  return (
                    <article
                      key={job.id}
                      onClick={() => setSelectedJobId(job.id)}
                      className={`p-5 sm:p-6 transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500 mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>{job.source}</span>
                            {job.salary ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums text-slate-700 font-medium">
                                  {job.salary}
                                </span>
                              </>
                            ) : null}
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                trust.level === 'fiable'
                                  ? 'text-emerald-700 font-medium'
                                  : trust.level === 'suspecte'
                                    ? 'text-red-700 font-medium'
                                    : 'text-amber-700 font-medium'
                              }
                            >
                              {trust.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                acceptance.tier === 'elevee'
                                  ? 'text-emerald-700 font-medium'
                                  : acceptance.tier === 'moyenne'
                                    ? 'text-blue-700 font-medium'
                                    : 'text-slate-600'
                              }
                            >
                              Compatibilité : {acceptance.label}
                            </span>
                          </p>
                          <h3 className="font-display text-base font-semibold text-slate-900 leading-snug">
                            {job.title}
                          </h3>
                          <p className="mt-1 text-sm text-slate-600">{meta.join(' · ')}</p>
                          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed line-clamp-2">
                            {job.summary}
                          </p>
                          {crossPostedMap.has(job.id) && (
                            <p className="mt-2 text-xs text-blue-700">
                              Aussi repérée sur : {crossPostedMap.get(job.id)?.join(', ')}
                            </p>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleSave(job)}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              isSaved
                                ? 'text-blue-700 bg-blue-50 hover:bg-blue-100'
                                : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                            aria-label={
                              isSaved
                                ? 'Retirer des candidatures sauvegardées'
                                : 'Sauvegarder cette offre'
                            }
                          >
                            {isSaved ? (
                              <BookmarkCheck className="h-4 w-4" />
                            ) : (
                              <Bookmark className="h-4 w-4" />
                            )}
                          </button>
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                              aria-label={`Ouvrir l'offre ${job.title} sur ${job.source}`}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {selectedEntry && (
                <div className="xl:col-span-6 xl:sticky xl:top-20">
                  <JobDetailPanel
                    job={selectedEntry.job}
                    isSaved={savedKeys.has(getJobDedupeKey(selectedEntry.job))}
                    profile={profile}
                    trust={selectedEntry.trust}
                    acceptance={selectedEntry.acceptance}
                    onClose={() => setSelectedJobId(null)}
                    onToggleSave={onToggleSave}
                    onOpenProfile={onOpenProfile}
                  />
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Vérification indicative basée sur la source HTTPS, les plateformes connues et les
            signaux courants de fausses annonces. Ne versez jamais d&apos;argent pour postuler.
          </p>

          {sources.length > 0 && (
            <section className="pt-6 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-500 mb-3">
                Sources en direct interrogées ({sources.length})
              </h3>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                {sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-700 hover:underline"
                    >
                      <span className="truncate max-w-[260px]">{src.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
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
              Ouvrir directement votre recherche sur toutes les plateformes ({activePlatforms.length})
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Chaque lien ouvre directement la page de résultats avec vos critères pré-remplis.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {activePlatforms.map((platform) => {
              const href = platform.buildSearchUrl(criteria);
              return (
                <a
                  key={platform.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-700 rounded-lg text-xs transition-colors"
                >
                  <span className="min-w-0">
                    <span className="block font-medium text-slate-900 truncate">
                      {platform.name}
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {platform.region}
                    </span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
