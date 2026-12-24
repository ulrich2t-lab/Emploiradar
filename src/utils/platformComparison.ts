import type {JobListing, SearchCriteria} from '../types.ts';
import type {AcceptanceAssessment, TrustAssessment} from './jobAnalysis.ts';
import {JOB_PLATFORMS} from './platforms.ts';

export interface EnrichedJobEntry {
  job: JobListing;
  trust: TrustAssessment;
  acceptance: AcceptanceAssessment;
  ageDays: number | null;
}

export interface PlatformComparisonRow {
  source: string;
  regionLabel: string;
  count: number;
  fiableCount: number;
  cautionCount: number;
  suspectCount: number;
  highAcceptCount: number;
  remoteCount: number;
  withSalaryCount: number;
  newestAgeDays: number | null;
  newestLabel: string;
  searchUrl: string | null;
}

export interface CrossPostedGroup {
  key: string;
  title: string;
  company: string;
  location: string;
  platforms: string[];
  entries: EnrichedJobEntry[];
  hasSalaryDiff: boolean;
  hasTrustDiff: boolean;
}

function normalizeMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(h\/f|f\/h|m\/f|cdi|cdd|stage|alternance|freelance|remote|teletravail)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findMatchingPlatformMeta(sourceName: string) {
  const norm = normalizeMatchText(sourceName);
  return JOB_PLATFORMS.find((p) => {
    const pNorm = normalizeMatchText(p.name);
    const domainBase = normalizeMatchText(p.domain.split('.')[0] ?? '');
    return (
      norm === pNorm ||
      norm.includes(pNorm) ||
      pNorm.includes(norm) ||
      (domainBase.length >= 4 && norm.includes(domainBase))
    );
  });
}

function formatAgeLabel(ageDays: number | null): string {
  if (ageDays === null) return '—';
  if (ageDays <= 0) return "Aujourd'hui";
  if (ageDays === 1) return 'Il y a 1 j';
  return `Il y a ${ageDays} j`;
}

export function buildPlatformComparisons(
  items: EnrichedJobEntry[],
  criteria: SearchCriteria,
): PlatformComparisonRow[] {
  const grouped = new Map<string, EnrichedJobEntry[]>();
  for (const item of items) {
    const source = item.job.source?.trim() || 'Autre source';
    const existing = grouped.get(source);
    if (existing) {
      existing.push(item);
    } else {
      grouped.set(source, [item]);
    }
  }

  const rows: PlatformComparisonRow[] = [];
  for (const [source, entries] of grouped.entries()) {
    const meta = findMatchingPlatformMeta(source);
    let fiableCount = 0;
    let cautionCount = 0;
    let suspectCount = 0;
    let highAcceptCount = 0;
    let remoteCount = 0;
    let withSalaryCount = 0;
    let newestAgeDays: number | null = null;

    for (const entry of entries) {
      if (entry.trust.level === 'fiable') fiableCount += 1;
      else if (entry.trust.level === 'a_verifier') cautionCount += 1;
      else suspectCount += 1;

      if (entry.acceptance.tier === 'elevee') highAcceptCount += 1;
      if (entry.job.workMode.toLowerCase().includes('télétravail')) remoteCount += 1;
      if (entry.job.salary && entry.job.salary.trim()) withSalaryCount += 1;
      if (entry.ageDays !== null) {
        newestAgeDays = newestAgeDays === null ? entry.ageDays : Math.min(newestAgeDays, entry.ageDays);
      }
    }

    rows.push({
      source,
      regionLabel: meta?.region ?? 'Web / Externe',
      count: entries.length,
      fiableCount,
      cautionCount,
      suspectCount,
      highAcceptCount,
      remoteCount,
      withSalaryCount,
      newestAgeDays,
      newestLabel: formatAgeLabel(newestAgeDays),
      searchUrl: meta ? meta.buildSearchUrl(criteria) : null,
    });
  }

  return rows.sort(
    (a, b) =>
      b.count - a.count ||
      b.fiableCount - a.fiableCount ||
      b.highAcceptCount - a.highAcceptCount,
  );
}

export function findCrossPostedGroups(items: EnrichedJobEntry[]): CrossPostedGroup[] {
  const buckets = new Map<string, EnrichedJobEntry[]>();

  for (const item of items) {
    const titleKey = normalizeMatchText(item.job.title).split(' ').slice(0, 6).join(' ');
    const companyKey = normalizeMatchText(item.job.company);
    if (!titleKey || !companyKey || companyKey.includes('non precisee')) continue;
    const key = `${companyKey}::${titleKey}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  const groups: CrossPostedGroup[] = [];
  for (const [key, entries] of buckets.entries()) {
    const distinctPlatforms = Array.from(
      new Set(entries.map((e) => e.job.source?.trim() || 'Autre')),
    );
    if (distinctPlatforms.length < 2) continue;

    const salaries = new Set(entries.map((e) => (e.job.salary ?? '').trim().toLowerCase()));
    const trusts = new Set(entries.map((e) => e.trust.level));

    groups.push({
      key,
      title: entries[0].job.title,
      company: entries[0].job.company,
      location: entries[0].job.location,
      platforms: distinctPlatforms,
      entries: [...entries].sort((a, b) => b.trust.rank - a.trust.rank),
      hasSalaryDiff: salaries.size > 1,
      hasTrustDiff: trusts.size > 1,
    });
  }

  return groups.sort((a, b) => b.platforms.length - a.platforms.length);
}

export function buildCrossPostedMap(groups: CrossPostedGroup[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const group of groups) {
    for (const entry of group.entries) {
      const others = group.platforms.filter((p) => p !== (entry.job.source?.trim() || 'Autre'));
      if (others.length > 0) {
        map.set(entry.job.id, others);
      }
    }
  }
  return map;
}
