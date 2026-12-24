import type {
  AutoCheckInterval,
  CandidateProfile,
  JobListing,
  SavedAlert,
  TrackedApplication,
} from '../types.ts';

const ALERTS_KEY = 'capemploi_alerts_v1';
const APPS_KEY = 'capemploi_applications_v1';
const PROFILE_KEY = 'capemploi_profile_v1';
const INTERVAL_KEY = 'capemploi_interval_v1';

export const DEFAULT_PROFILE: CandidateProfile = {
  fullName: '',
  targetTitle: '',
  location: '',
  experience: 'Tous',
  skills: '',
  bio: '',
};

export function loadAlerts(): SavedAlert[] {
  try {
    const raw = localStorage.getItem(ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAlerts(alerts: SavedAlert[]): void {
  try {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  } catch {
    // storage full or unavailable
  }
}

export function loadApplications(): TrackedApplication[] {
  try {
    const raw = localStorage.getItem(APPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveApplications(apps: TrackedApplication[]): void {
  try {
    localStorage.setItem(APPS_KEY, JSON.stringify(apps));
  } catch {
    // storage full or unavailable
  }
}

export function loadProfile(): CandidateProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROFILE,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: CandidateProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // storage full or unavailable
  }
}

export function loadAutoInterval(): AutoCheckInterval {
  try {
    const raw = localStorage.getItem(INTERVAL_KEY);
    if (raw === '15' || raw === '30' || raw === '60' || raw === 'manual') {
      return raw;
    }
    return 'manual';
  } catch {
    return 'manual';
  }
}

export function saveAutoInterval(interval: AutoCheckInterval): void {
  try {
    localStorage.setItem(INTERVAL_KEY, interval);
  } catch {
    // ignore
  }
}

export function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getJobDedupeKey(job: JobListing): string {
  if (job.url) return job.url.toLowerCase().trim();
  return `${job.title}::${job.company}::${job.location}`.toLowerCase().trim();
}

export function formatFrenchDateTime(iso?: string): string {
  if (!iso) return 'Jamais vérifiée';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date inconnue';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatFrenchDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function exportApplicationsCsv(apps: TrackedApplication[]): void {
  const headers = ['Poste', 'Entreprise', 'Lieu', 'Contrat', 'Mode', 'Statut', 'Date ajout', 'Source', 'Lien', 'Notes'];
  const escapeCsv = (val: string) => `"${(val ?? '').replace(/"/g, '""')}"`;
  const rows = apps.map((a) =>
    [
      a.job.title,
      a.job.company,
      a.job.location,
      a.job.contract,
      a.job.workMode,
      a.status,
      formatFrenchDate(a.savedAt),
      a.job.source,
      getSafeExternalUrl(a.job.url) ?? '',
      a.notes,
    ]
      .map(escapeCsv)
      .join(';'),
  );
  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `candidatures-emploiradar-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
