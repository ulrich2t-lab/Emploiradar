import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Globe, Loader2, Menu, Plus} from 'lucide-react';
import {useLanguage} from './i18n/LanguageContext.tsx';
import PageTranslator from './i18n/PageTranslator.tsx';
import {SUPPORTED_LANGUAGES, type AppLanguageCode} from './i18n/translations.ts';
import AlertModal from './components/AlertModal.tsx';
import AlertsView from './components/AlertsView.tsx';
import ApplicationsView from './components/ApplicationsView.tsx';
import OfflineIndicator from './components/OfflineIndicator.tsx';
import ProfileView from './components/ProfileView.tsx';
import PWAInstallButton from './components/PWAInstallButton.tsx';
import SearchView from './components/SearchView.tsx';
import Sidebar from './components/Sidebar.tsx';
import TrainingsView from './components/TrainingsView.tsx';
import type {
  ApplicationStatus,
  AutoCheckInterval,
  CandidateProfile,
  JobListing,
  NavSection,
  SavedAlert,
  SearchCriteria,
  SearchResponse,
  SourceLink,
  TrackedApplication,
  TrainingListing,
  TrainingSearchCriteria,
  TrainingSearchResponse,
} from './types.ts';
import {
  getJobDedupeKey,
  loadAlerts,
  loadApplications,
  loadAutoInterval,
  loadProfile,
  saveAlerts,
  saveApplications,
  saveAutoInterval,
  saveProfile,
} from './utils/storage.ts';
import {getPlatformsForRegion} from './utils/platforms.ts';

const EMPTY_TRAINING_CRITERIA: TrainingSearchCriteria = {
  query: '',
  mode: 'Toutes',
  country: 'Tous',
  location: '',
  sector: 'Tous',
  cost: 'Toutes',
};

const EMPTY_CRITERIA: SearchCriteria = {
  role: '',
  location: '',
  contract: 'Tous',
  workMode: 'Tous',
  experience: 'Tous',
  keywords: '',
  region: 'Toutes',
  sector: 'Tous',
  radius: 'Ville exacte',
  postedWithin: '7j',
  salaryMin: '',
};

async function fetchJobsFromServer(criteria: SearchCriteria): Promise<SearchResponse> {
  const region = criteria.region ?? 'Toutes';
  const platforms = getPlatformsForRegion(region).map((p) => p.name);
  const response = await fetch('/api/jobs/search', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({...criteria, region, platforms}),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Impossible de récupérer les offres pour le moment.');
  }
  return data as SearchResponse;
}

async function fetchFeaturedJobs(): Promise<SearchResponse> {
  const response = await fetch('/api/jobs/featured');
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Impossible de charger les offres récentes.');
  }
  return data as SearchResponse;
}

async function fetchFeaturedTrainings(): Promise<TrainingSearchResponse> {
  const response = await fetch('/api/trainings/featured');
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Impossible de charger les formations disponibles.');
  }
  return data as TrainingSearchResponse;
}

async function fetchTrainingsFromServer(
  criteria: TrainingSearchCriteria,
): Promise<TrainingSearchResponse> {
  const response = await fetch('/api/trainings/search', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(criteria),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error || 'Impossible de rechercher des formations.');
  }
  return data as TrainingSearchResponse;
}

export default function App() {
  const {lang, setLang, t, translating} = useLanguage();
  const [section, setSection] = useState<NavSection>('search');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sectionTitles: Record<NavSection, string> = {
    search: t.titleSearch,
    trainings: t.titleTrainings,
    alerts: t.titleAlerts,
    applications: t.titleApplications,
    profile: t.titleProfile,
  };

  const [profile, setProfile] = useState<CandidateProfile>(() => loadProfile());
  const [alerts, setAlerts] = useState<SavedAlert[]>(() => loadAlerts());
  const [applications, setApplications] = useState<TrackedApplication[]>(() => loadApplications());
  const [autoInterval, setAutoInterval] = useState<AutoCheckInterval>(() => loadAutoInterval());

  const [criteria, setCriteria] = useState<SearchCriteria>(() => {
    const initialProfile = loadProfile();
    return {
      ...EMPTY_CRITERIA,
      role: initialProfile.targetTitle,
      location: initialProfile.location,
      experience: initialProfile.experience,
    };
  });

  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [sources, setSources] = useState<SourceLink[]>([]);
  const [summary, setSummary] = useState('');
  const [searchedAt, setSearchedAt] = useState<string | null>(null);

  const [trainingCriteria, setTrainingCriteria] =
    useState<TrainingSearchCriteria>(EMPTY_TRAINING_CRITERIA);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [trainingError, setTrainingError] = useState<string | null>(null);
  const [trainings, setTrainings] = useState<TrainingListing[]>([]);
  const [trainingSources, setTrainingSources] = useState<SourceLink[]>([]);
  const [trainingSummary, setTrainingSummary] = useState('');
  const [trainingSearchedAt, setTrainingSearchedAt] = useState<string | null>(null);
  const trainingsLoadedRef = useRef(false);

  const [runningAlertIds, setRunningAlertIds] = useState<Set<string>>(new Set());
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<SavedAlert | null>(null);
  const [modalDefaultCriteria, setModalDefaultCriteria] = useState<SearchCriteria | undefined>(
    undefined,
  );

  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;

  useEffect(() => {
    saveAlerts(alerts);
  }, [alerts]);

  useEffect(() => {
    saveApplications(applications);
  }, [applications]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveAutoInterval(autoInterval);
  }, [autoInterval]);

  const savedKeys = useMemo(
    () => new Set(applications.map((a) => getJobDedupeKey(a.job))),
    [applications],
  );

  const newAlertHits = useMemo(
    () => alerts.reduce((acc, a) => acc + (a.newCount ?? 0), 0),
    [alerts],
  );

  const handleSearch = useCallback(async (nextCriteria: SearchCriteria) => {
    const hasFilter =
      Boolean(nextCriteria.role.trim()) ||
      Boolean(nextCriteria.keywords.trim()) ||
      Boolean(nextCriteria.location.trim()) ||
      (nextCriteria.sector !== undefined && nextCriteria.sector !== 'Tous');

    if (!hasFilter) {
      setSearchError('Indiquez au moins un poste, un secteur, des mots-clés ou une localisation.');
      return;
    }
    setSearchLoading(true);
    setSearchError(null);
    try {
      const data = await fetchJobsFromServer(nextCriteria);
      setJobs(data.jobs);
      setSources(data.sources);
      setSummary(data.summary);
      setSearchedAt(data.searchedAt);
      try {
        localStorage.setItem(
          'capemploi_last_search_v1',
          JSON.stringify({criteria: nextCriteria, data}),
        );
      } catch {
        // ignore storage quota errors
      }
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Une erreur est survenue lors de la recherche.',
      );
    } finally {
      setSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem('capemploi_last_search_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as {
          criteria?: SearchCriteria;
          data?: SearchResponse;
        };
        if (
          parsed?.data &&
          Array.isArray(parsed.data.jobs) &&
          parsed.data.jobs.length > 0 &&
          parsed.data.searchedAt
        ) {
          if (parsed.criteria) {
            setCriteria((prev) => ({...prev, ...parsed.criteria}));
          }
          setJobs(parsed.data.jobs);
          setSources(parsed.data.sources ?? []);
          setSummary(parsed.data.summary ?? '');
          setSearchedAt(parsed.data.searchedAt);
          restored = true;
        }
      }
    } catch {
      // ignore invalid saved state
    }

    if (restored) return;

    let cancelled = false;
    setSearchLoading(true);
    setSearchError(null);
    void fetchFeaturedJobs()
      .then((data) => {
        if (cancelled) return;
        setJobs(data.jobs);
        setSources(data.sources);
        setSummary(data.summary);
        setSearchedAt(data.searchedAt);
      })
      .catch(() => {
        if (cancelled) return;
        // Keep home screen usable with direct platform links even if upstream feeds fail
      })
      .finally(() => {
        if (!cancelled) setSearchLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleTrainingSearch = useCallback(async (nextCriteria: TrainingSearchCriteria) => {
    setTrainingLoading(true);
    setTrainingError(null);
    try {
      const data = await fetchTrainingsFromServer(nextCriteria);
      setTrainings(data.trainings);
      setTrainingSources(data.sources);
      setTrainingSummary(data.summary);
      setTrainingSearchedAt(data.searchedAt);
      trainingsLoadedRef.current = true;
    } catch (err) {
      setTrainingError(
        err instanceof Error ? err.message : 'Erreur lors de la recherche de formations.',
      );
    } finally {
      setTrainingLoading(false);
    }
  }, []);

  useEffect(() => {
    if (section !== 'trainings' || trainingsLoadedRef.current) return;
    trainingsLoadedRef.current = true;
    setTrainingLoading(true);
    setTrainingError(null);
    void fetchFeaturedTrainings()
      .then((data) => {
        setTrainings(data.trainings);
        setTrainingSources(data.sources);
        setTrainingSummary(data.summary);
        setTrainingSearchedAt(data.searchedAt);
      })
      .catch((err) => {
        trainingsLoadedRef.current = false;
        setTrainingError(
          err instanceof Error ? err.message : 'Impossible de charger les formations.',
        );
      })
      .finally(() => setTrainingLoading(false));
  }, [section]);

  const handleToggleSaveJob = useCallback((job: JobListing) => {
    const key = getJobDedupeKey(job);
    setApplications((prev) => {
      const exists = prev.find((a) => getJobDedupeKey(a.job) === key);
      if (exists) {
        return prev.filter((a) => a.id !== exists.id);
      }
      const created: TrackedApplication = {
        id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        job,
        status: 'Sauvegardée',
        savedAt: new Date().toISOString(),
        notes: '',
      };
      return [created, ...prev];
    });
  }, []);

  const handleRunAlert = useCallback(async (alert: SavedAlert) => {
    setRunningAlertIds((prev) => {
      const next = new Set(prev);
      next.add(alert.id);
      return next;
    });
    try {
      const data = await fetchJobsFromServer(alert.criteria);
      setAlerts((prev) =>
        prev.map((a) => {
          if (a.id !== alert.id) return a;
          const prevSeen = new Set(a.seenKeys);
          const freshKeys = data.jobs.map((j) => getJobDedupeKey(j));
          const newCount =
            a.lastCheckedAt === undefined
              ? data.jobs.length
              : freshKeys.filter((k) => !prevSeen.has(k)).length;
          const mergedSeen = Array.from(new Set([...a.seenKeys, ...freshKeys])).slice(-200);
          return {
            ...a,
            lastCheckedAt: data.searchedAt,
            lastCount: data.jobs.length,
            newCount,
            seenKeys: mergedSeen,
            results: data.jobs,
            sources: data.sources,
          };
        }),
      );
    } catch {
      // keep previous alert data intact on transient failures
    } finally {
      setRunningAlertIds((prev) => {
        const next = new Set(prev);
        next.delete(alert.id);
        return next;
      });
    }
  }, []);

  const handleRunAllActiveAlerts = useCallback(async () => {
    const activeAlerts = alertsRef.current.filter((a) => a.active);
    for (const alert of activeAlerts) {
      await handleRunAlert(alert);
    }
  }, [handleRunAlert]);

  useEffect(() => {
    if (autoInterval === 'manual') return;
    const ms = Number(autoInterval) * 60 * 1000;
    if (!Number.isFinite(ms) || ms <= 0) return;
    const timer = window.setInterval(() => {
      if (alertsRef.current.some((a) => a.active)) {
        void handleRunAllActiveAlerts();
      }
    }, ms);
    return () => window.clearInterval(timer);
  }, [autoInterval, handleRunAllActiveAlerts]);

  const handleSaveAlert = useCallback(
    (name: string, alertCriteria: SearchCriteria, existingId?: string) => {
      if (existingId) {
        setAlerts((prev) =>
          prev.map((a) => (a.id === existingId ? {...a, name, criteria: alertCriteria} : a)),
        );
      } else {
        const created: SavedAlert = {
          id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          criteria: alertCriteria,
          active: true,
          seenKeys: [],
          createdAt: new Date().toISOString(),
        };
        setAlerts((prev) => [created, ...prev]);
        setSection('alerts');
      }
    },
    [],
  );

  const handleViewAlertResults = useCallback((alert: SavedAlert) => {
    setCriteria(alert.criteria);
    setJobs(alert.results ?? []);
    setSources(alert.sources ?? []);
    setSummary(`Résultats de l'alerte « ${alert.name} ».`);
    setSearchedAt(alert.lastCheckedAt ?? new Date().toISOString());
    setSearchError(null);
    setAlerts((prev) => prev.map((a) => (a.id === alert.id ? {...a, newCount: 0} : a)));
    setSection('search');
  }, []);

  const handleUpdateAppStatus = useCallback((id: string, status: ApplicationStatus) => {
    setApplications((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status,
              appliedAt:
                status === 'Postulée' && !a.appliedAt ? new Date().toISOString() : a.appliedAt,
            }
          : a,
      ),
    );
  }, []);

  const handleUpdateAppNotes = useCallback((id: string, notes: string) => {
    setApplications((prev) => prev.map((a) => (a.id === id ? {...a, notes} : a)));
  }, []);

  const handleApplyProfileToSearch = useCallback(
    (nextProfile: CandidateProfile) => {
      setProfile(nextProfile);
      const nextCriteria: SearchCriteria = {
        ...criteria,
        role: nextProfile.targetTitle,
        location: nextProfile.location,
        experience: nextProfile.experience,
      };
      setCriteria(nextCriteria);
      setSection('search');
      void handleSearch(nextCriteria);
    },
    [criteria, handleSearch],
  );

  const openNewAlertModal = (preset?: SearchCriteria) => {
    setEditingAlert(null);
    setModalDefaultCriteria(preset);
    setAlertModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      <Sidebar
        activeSection={section}
        onSelect={setSection}
        alertCount={alerts.length}
        newAlertHits={newAlertHits}
        applicationCount={applications.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:ps-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
              aria-label={t.openMenu}
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
              {sectionTitles[section]}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative flex items-center" data-no-translate="true">
              {translating ? (
                <Loader2 className="h-4 w-4 text-blue-700 animate-spin absolute start-2.5 pointer-events-none" />
              ) : (
                <Globe className="h-4 w-4 text-slate-500 absolute start-2.5 pointer-events-none" />
              )}
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as AppLanguageCode)}
                aria-label={t.translateTooltip}
                title={t.translateTooltip}
                className="h-9 ps-8 pe-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => openNewAlertModal(section === 'search' ? criteria : undefined)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{t.newAlert}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8">
          {section === 'search' && (
            <SearchView
              criteria={criteria}
              onChangeCriteria={setCriteria}
              onSearch={handleSearch}
              loading={searchLoading}
              error={searchError}
              jobs={jobs}
              sources={sources}
              summary={summary}
              searchedAt={searchedAt}
              savedKeys={savedKeys}
              onToggleSave={handleToggleSaveJob}
              onCreateAlertFromCriteria={(c) => openNewAlertModal(c)}
              profile={profile}
              onOpenProfile={() => setSection('profile')}
            />
          )}

          {section === 'trainings' && (
            <TrainingsView
              criteria={trainingCriteria}
              onChangeCriteria={setTrainingCriteria}
              onSearch={handleTrainingSearch}
              loading={trainingLoading}
              error={trainingError}
              trainings={trainings}
              sources={trainingSources}
              summary={trainingSummary}
              searchedAt={trainingSearchedAt}
            />
          )}

          {section === 'alerts' && (
            <AlertsView
              alerts={alerts}
              runningAlertIds={runningAlertIds}
              autoInterval={autoInterval}
              onChangeAutoInterval={setAutoInterval}
              onOpenNew={() => openNewAlertModal()}
              onEdit={(alert) => {
                setEditingAlert(alert);
                setModalDefaultCriteria(undefined);
                setAlertModalOpen(true);
              }}
              onDelete={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
              onToggleActive={(id) =>
                setAlerts((prev) =>
                  prev.map((a) => (a.id === id ? {...a, active: !a.active} : a)),
                )
              }
              onRunOne={handleRunAlert}
              onRunAll={handleRunAllActiveAlerts}
              onViewResults={handleViewAlertResults}
            />
          )}

          {section === 'applications' && (
            <ApplicationsView
              applications={applications}
              onUpdateStatus={handleUpdateAppStatus}
              onUpdateNotes={handleUpdateAppNotes}
              onDelete={(id) => setApplications((prev) => prev.filter((a) => a.id !== id))}
              onGoToSearch={() => setSection('search')}
            />
          )}

          {section === 'profile' && (
            <ProfileView
              profile={profile}
              onSaveProfile={setProfile}
              onApplyToSearch={handleApplyProfileToSearch}
            />
          )}
        </main>
      </div>

      <AlertModal
        open={alertModalOpen}
        initialAlert={editingAlert}
        defaultCriteria={modalDefaultCriteria}
        onClose={() => setAlertModalOpen(false)}
        onSave={handleSaveAlert}
      />
      <OfflineIndicator />
      <PageTranslator />
    </div>
  );
}
