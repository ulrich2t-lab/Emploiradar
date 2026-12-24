export interface AggregatedJobPayload {
  id: string;
  title: string;
  company: string;
  location: string;
  contract: string;
  workMode: string;
  salary?: string;
  postedDate?: string;
  deadline?: string;
  recruitmentStatus?: string;
  source: string;
  url: string;
  summary: string;
  requirements: string[];
}

export interface AggregatedSourceLink {
  url: string;
  title: string;
}

export interface PublicSearchInput {
  role: string;
  location: string;
  contract: string;
  workMode: string;
  experience: string;
  keywords: string;
  region: string;
  sector: string;
  radius: string;
  postedWithin: string;
  salaryMin: string;
  platforms: string[];
}

export interface PublicSearchOutput {
  jobs: AggregatedJobPayload[];
  sources: AggregatedSourceLink[];
  summary: string;
  searchedAt: string;
  providersUsed: string[];
}

interface RawNormalizedJob {
  title: string;
  company: string;
  location: string;
  contract: string;
  workMode: string;
  salary?: string;
  publishedAtMs: number | null;
  expiresAtMs: number | null;
  source: string;
  sourceUrl: string;
  url: string;
  summary: string;
  requirements: string[];
  tags: string[];
  rawText: string;
  isRemote: boolean;
  isVerified?: boolean;
  category?: string;
  seniorityText?: string;
}

interface ProviderCacheEntry {
  expiresAt: number;
  items: RawNormalizedJob[];
}

const PROVIDER_CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 7500;
const MAX_RETURNED_JOBS = 48;
const MAX_PER_SOURCE = 10;

const providerCache = new Map<string, ProviderCacheEntry>();

const FRENCH_TO_ENGLISH_TERMS: Array<[string, string[]]> = [
  ['developpeur', ['developer', 'engineer', 'software', 'dev', 'programmer', 'full stack', 'fullstack']],
  ['dev', ['developer', 'engineer', 'software']],
  ['programmeur', ['developer', 'programmer', 'software', 'engineer']],
  ['web', ['web', 'frontend', 'front-end', 'backend', 'back-end', 'full stack', 'react', 'node']],
  ['frontend', ['frontend', 'front-end', 'react', 'vue', 'angular', 'ui']],
  ['backend', ['backend', 'back-end', 'node', 'python', 'java', 'go', 'api', 'php']],
  ['fullstack', ['full stack', 'fullstack', 'full-stack', 'react', 'node']],
  ['mobile', ['mobile', 'ios', 'android', 'flutter', 'react native']],
  ['ingenieur', ['engineer', 'engineering', 'developer', 'architect']],
  ['data', ['data', 'analytics', 'analyst', 'machine learning', 'ml', 'ai', 'bi']],
  ['ia', ['ai', 'artificial intelligence', 'machine learning', 'llm', 'ml']],
  ['devops', ['devops', 'sre', 'cloud', 'infrastructure', 'platform', 'kubernetes']],
  ['cyber', ['security', 'cybersecurity', 'infosec', 'soc']],
  ['securite', ['security', 'cybersecurity', 'infosec', 'compliance']],
  ['reseau', ['network', 'sysadmin', 'system', 'infrastructure', 'cloud']],
  ['informatique', ['software', 'it', 'tech', 'engineer', 'developer', 'systems']],
  ['comptable', ['accountant', 'accounting', 'bookkeeper', 'payroll', 'finance']],
  ['comptabilite', ['accounting', 'accountant', 'finance', 'payroll', 'audit']],
  ['finance', ['finance', 'financial', 'accounting', 'treasury', 'audit', 'fp&a']],
  ['banque', ['banking', 'finance', 'fintech', 'credit', 'risk']],
  ['auditeur', ['audit', 'auditor', 'compliance', 'risk']],
  ['commercial', ['sales', 'account executive', 'business development', 'bdr', 'sdr']],
  ['vente', ['sales', 'account executive', 'retail', 'commercial']],
  ['marketing', ['marketing', 'growth', 'seo', 'content', 'digital', 'brand', 'demand']],
  ['communication', ['communications', 'pr', 'content', 'marketing', 'social media']],
  ['redacteur', ['writer', 'copywriter', 'content', 'editor']],
  ['designer', ['designer', 'design', 'ui', 'ux', 'product designer', 'graphic']],
  ['design', ['design', 'designer', 'ui', 'ux', 'figma', 'product']],
  ['graphiste', ['graphic', 'designer', 'visual', 'brand']],
  ['produit', ['product manager', 'product', 'pm']],
  ['chef de projet', ['project manager', 'program manager', 'delivery', 'scrum']],
  ['projet', ['project', 'program', 'manager', 'coordinator']],
  ['ressources humaines', ['hr', 'human resources', 'people', 'recruiter', 'talent']],
  ['recruteur', ['recruiter', 'talent acquisition', 'hr', 'people']],
  ['juriste', ['legal', 'counsel', 'attorney', 'compliance', 'paralegal']],
  ['juridique', ['legal', 'counsel', 'compliance', 'governance']],
  ['support', ['support', 'customer success', 'customer service', 'helpdesk', 'technical support']],
  ['client', ['customer', 'client', 'support', 'success', 'account manager']],
  ['service client', ['customer service', 'customer support', 'customer success', 'support']],
  ['logistique', ['logistics', 'supply chain', 'operations', 'procurement', 'warehouse']],
  ['operations', ['operations', 'ops', 'coordinator', 'manager']],
  ['achats', ['procurement', 'buyer', 'sourcing', 'supply chain']],
  ['sante', ['health', 'healthcare', 'medical', 'clinical', 'nurse']],
  ['medical', ['medical', 'health', 'clinical', 'pharma']],
  ['pharmacie', ['pharmacy', 'pharma', 'clinical', 'biotech']],
  ['enseignant', ['teacher', 'instructor', 'educator', 'tutor', 'education']],
  ['formation', ['training', 'learning', 'education', 'enablement', 'instructional']],
  ['assistant', ['assistant', 'executive assistant', 'coordinator', 'admin', 'administrative']],
  ['administratif', ['administrative', 'admin', 'operations', 'office', 'coordinator']],
  ['directeur', ['director', 'head of', 'vp', 'lead']],
  ['responsable', ['manager', 'lead', 'head']],
  ['analyste', ['analyst', 'analytics', 'specialist']],
  ['consultant', ['consultant', 'advisory', 'specialist', 'solutions']],
  ['stagiaire', ['intern', 'internship', 'trainee']],
  ['stage', ['intern', 'internship']],
  ['freelance', ['freelance', 'contractor', 'contract']],
  ['teletravail', ['remote', 'anywhere', 'worldwide']],
  ['energie', ['energy', 'renewable', 'solar', 'climate', 'sustainability']],
  ['ingenierie', ['engineering', 'engineer', 'civil', 'mechanical', 'electrical']],
  ['tourisme', ['travel', 'hospitality', 'tourism']],
  ['hotellerie', ['hospitality', 'hotel', 'travel']],
];

const SECTOR_KEYWORDS: Record<string, string[]> = {
  'Informatique & Tech': [
    'software', 'developer', 'engineer', 'devops', 'cloud', 'frontend', 'backend', 'full stack',
    'data', 'ai', 'ml', 'security', 'cyber', 'qa', 'product', 'tech', 'it', 'systems', 'mobile',
  ],
  'Finance, Banque & Comptabilité': [
    'finance', 'financial', 'accounting', 'accountant', 'payroll', 'tax', 'audit', 'fintech',
    'treasury', 'controller', 'billing', 'bookkeep', 'banking', 'risk', 'analyst',
  ],
  'Commerce, Vente & Retail': [
    'sales', 'account executive', 'business development', 'bdr', 'sdr', 'retail', 'commerce',
    'ecommerce', 'revenue', 'partnerships', 'commercial', 'customer acquisition',
  ],
  'Marketing, Médias & Communication': [
    'marketing', 'growth', 'seo', 'content', 'social', 'brand', 'copywriter', 'media', 'pr',
    'communications', 'demand', 'paid', 'email', 'creative', 'designer',
  ],
  'Santé, Médical & Pharmacie': [
    'health', 'healthcare', 'medical', 'clinical', 'pharma', 'nurse', 'doctor', 'therapist',
    'biotech', 'patient', 'care', 'wellness',
  ],
  'BTP, Architecture & Ingénierie': [
    'architect', 'civil', 'mechanical', 'electrical', 'construction', 'cad', 'structural',
    'hardware', 'manufacturing', 'field engineer',
  ],
  'Industrie, Énergie & Mines': [
    'energy', 'solar', 'renewable', 'industrial', 'manufacturing', 'climate', 'grid', 'mining',
    'oil', 'gas', 'battery', 'utility',
  ],
  'Agriculture & Agroalimentaire': [
    'agriculture', 'agritech', 'food', 'farm', 'supply', 'agronomy', 'sustainability',
  ],
  'Logistique, Transport & Maritime': [
    'logistics', 'supply chain', 'freight', 'shipping', 'transport', 'warehouse', 'procurement',
    'fleet', 'delivery', 'operations',
  ],
  'Administration, Juridique & RH': [
    'hr', 'human resources', 'recruiter', 'talent', 'people', 'legal', 'counsel', 'compliance',
    'admin', 'executive assistant', 'office', 'governance', 'privacy',
  ],
  'Éducation, Recherche & Formation': [
    'education', 'teacher', 'tutor', 'instructor', 'learning', 'research', 'curriculum',
    'training', 'enablement', 'academic', 'scientist',
  ],
  'ONG, Humanitaire & International': [
    'nonprofit', 'non-profit', 'ngo', 'humanitarian', 'impact', 'international', 'policy',
    'foundation', 'public sector', 'grant', 'sustainability',
  ],
  'Hôtellerie, Tourisme & Restauration': [
    'travel', 'hospitality', 'hotel', 'tourism', 'restaurant', 'guest', 'event', 'booking',
  ],
  'Artisanat, Maintenance & Services': [
    'maintenance', 'technician', 'service', 'installer', 'support', 'operations', 'facility',
  ],
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : ' ';
    });
}

function stripHtmlToText(raw: unknown, maxLen = 420): string {
  if (typeof raw !== 'string') return '';
  const decoded = decodeHtmlEntities(raw);
  const withoutTags = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?(?:p|div|li|br|h[1-6]|tr)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!withoutTags) return '';
  if (withoutTags.length <= maxLen) return withoutTags;
  const sliced = withoutTags.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = decodeHtmlEntities(raw).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return decodeHtmlEntities(val).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function parseTimestamp(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Unix seconds vs milliseconds
    return val < 10_000_000_000 ? val * 1000 : val;
  }
  if (typeof val === 'string' && val.trim()) {
    const ms = Date.parse(val.trim());
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function formatRelativeDateFr(ms: number | null): string | undefined {
  if (ms === null) return undefined;
  const diffMs = Date.now() - ms;
  if (diffMs < 0) return 'Aujourd’hui';
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return 'À l’instant';
  if (diffHours < 24) return `Il y a ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hier';
  if (diffDays < 30) return `Il y a ${diffDays} jours`;
  try {
    return new Date(ms).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return undefined;
  }
}

function formatDeadlineFr(ms: number | null): string | undefined {
  if (ms === null) return undefined;
  if (ms < Date.now() - 24 * 60 * 60 * 1000) return undefined;
  try {
    const formatted = new Date(ms).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return `Jusqu’au ${formatted}`;
  } catch {
    return undefined;
  }
}

function formatSalary(
  min?: unknown,
  max?: unknown,
  currency?: unknown,
  period?: unknown,
): string | undefined {
  const minNum = typeof min === 'number' && Number.isFinite(min) && min > 0 ? min : 0;
  const maxNum = typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : 0;
  if (!minNum && !maxNum) return undefined;
  const cur = typeof currency === 'string' && currency.trim() ? currency.trim().toUpperCase() : 'USD';
  const p = typeof period === 'string' ? period.toLowerCase() : '';
  const suffix = p.includes('month') ? ' / mois' : p.includes('hour') ? ' / h' : ' / an';
  const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (minNum && maxNum && maxNum !== minNum) {
    return `${fmt(minNum)} – ${fmt(maxNum)} ${cur}${suffix}`;
  }
  return `${fmt(maxNum || minNum)} ${cur}${suffix}`;
}

function normalizeContract(raw: unknown): string {
  const text = normalizeText(Array.isArray(raw) ? raw.join(' ') : typeof raw === 'string' ? raw : '');
  if (!text) return 'Non précisé';
  if (text.includes('full time') || text.includes('full-time') || text.includes('full_time') || text.includes('permanent') || text.includes('cdi')) {
    return 'CDI';
  }
  if (text.includes('part time') || text.includes('part-time') || text.includes('part_time') || text.includes('temps partiel')) {
    return 'Temps partiel';
  }
  if (text.includes('intern') || text.includes('stage')) {
    return 'Stage';
  }
  if (text.includes('apprentice') || text.includes('alternance')) {
    return 'Alternance';
  }
  if (text.includes('freelance') || text.includes('contract') || text.includes('consultant')) {
    return 'Freelance';
  }
  if (text.includes('temp') || text.includes('fixed') || text.includes('cdd')) {
    return 'CDD';
  }
  return 'Non précisé';
}

function normalizeWorkMode(rawMode: string, isRemote: boolean): string {
  const lower = normalizeText(rawMode);
  if (lower.includes('hybrid') || lower.includes('hybride')) return 'Hybride';
  if (lower.includes('remote') || lower.includes('teletravail') || lower.includes('anywhere') || isRemote) {
    return 'Télétravail';
  }
  if (lower.includes('office') || lower.includes('on-site') || lower.includes('onsite') || lower.includes('sur site')) {
    return 'Sur site';
  }
  return 'Sur site';
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EmploiRadar/1.0 (+https://emploiradar.app)',
      Accept: 'application/json, text/xml, application/rss+xml;q=0.9',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchTextWithTimeout(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EmploiRadar/1.0 (+https://emploiradar.app)',
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.text();
}

async function cachedLoad(
  key: string,
  loader: () => Promise<RawNormalizedJob[]>,
): Promise<RawNormalizedJob[]> {
  const existing = providerCache.get(key);
  if (existing && existing.expiresAt > Date.now()) {
    return existing.items;
  }
  const items = await loader();
  if (items.length > 0) {
    providerCache.set(key, {
      expiresAt: Date.now() + PROVIDER_CACHE_TTL_MS,
      items,
    });
  }
  return items;
}

function buildRequirements(tags: string[], extra?: string): string[] {
  const out: string[] = [];
  if (extra && extra.trim()) out.push(clampString(extra, 60));
  for (const t of tags) {
    const clean = clampString(t, 45);
    if (clean && !out.some((o) => o.toLowerCase() === clean.toLowerCase())) {
      out.push(clean);
    }
    if (out.length >= 6) break;
  }
  return out;
}

async function loadRemotive(): Promise<RawNormalizedJob[]> {
  return cachedLoad('remotive', async () => {
    const data = (await fetchJsonWithTimeout('https://remotive.com/api/remote-jobs?limit=150')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
    const results: RawNormalizedJob[] = [];
    for (const j of jobs) {
      const title = clampString(j.title, 140);
      const url = sanitizeHttpUrl(j.url);
      if (!title || !url) continue;
      const tags = Array.isArray(j.tags) ? j.tags.map((t) => clampString(t, 40)).filter(Boolean) : [];
      const company = clampString(j.company_name, 100) || 'Entreprise non précisée';
      const loc = clampString(j.candidate_required_location, 100) || 'Monde entier (Télétravail)';
      const salary = clampString(j.salary, 80) || undefined;
      const category = clampString(j.category, 60);
      const summary = stripHtmlToText(j.description, 380) || 'Consultez l’offre sur Remotive pour les détails complets.';
      results.push({
        title,
        company,
        location: loc,
        contract: normalizeContract(j.job_type),
        workMode: 'Télétravail',
        salary,
        publishedAtMs: parseTimestamp(j.publication_date),
        expiresAtMs: null,
        source: 'Remotive',
        sourceUrl: 'https://remotive.com',
        url,
        summary,
        requirements: buildRequirements(tags, category),
        tags,
        rawText: normalizeText(`${title} ${company} ${loc} ${category} ${tags.join(' ')} ${summary}`),
        isRemote: true,
        category,
      });
    }
    return results;
  });
}

async function loadArbeitnow(): Promise<RawNormalizedJob[]> {
  return cachedLoad('arbeitnow', async () => {
    const data = (await fetchJsonWithTimeout('https://www.arbeitnow.com/api/job-board-api')) as {
      data?: Array<Record<string, unknown>>;
    };
    const jobs = Array.isArray(data?.data) ? data.data : [];
    const results: RawNormalizedJob[] = [];
    for (const j of jobs.slice(0, 150)) {
      const title = clampString(j.title, 140);
      const url = sanitizeHttpUrl(j.url);
      if (!title || !url) continue;
      const tags = Array.isArray(j.tags) ? j.tags.map((t) => clampString(t, 40)).filter(Boolean) : [];
      const company = clampString(j.company_name, 100) || 'Entreprise non précisée';
      const loc = clampString(j.location, 100) || (j.remote ? 'Télétravail' : 'Europe');
      const isRemote = Boolean(j.remote);
      const summary = stripHtmlToText(j.description, 380) || 'Consultez l’offre sur Arbeitnow pour les détails complets.';
      results.push({
        title,
        company,
        location: isRemote && !normalizeText(loc).includes('remote') ? `${loc} (Télétravail)` : loc,
        contract: normalizeContract(j.job_types),
        workMode: isRemote ? 'Télétravail' : 'Sur site',
        publishedAtMs: parseTimestamp(j.created_at),
        expiresAtMs: null,
        source: 'Arbeitnow',
        sourceUrl: 'https://www.arbeitnow.com',
        url,
        summary,
        requirements: buildRequirements(tags),
        tags,
        rawText: normalizeText(`${title} ${company} ${loc} ${tags.join(' ')} ${summary}`),
        isRemote,
      });
    }
    return results;
  });
}

async function loadJobicy(): Promise<RawNormalizedJob[]> {
  return cachedLoad('jobicy', async () => {
    const data = (await fetchJsonWithTimeout('https://jobicy.com/api/jobs?count=100')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
    const results: RawNormalizedJob[] = [];
    for (const j of jobs) {
      const title = clampString(j.jobTitle, 140);
      const url = sanitizeHttpUrl(j.url);
      if (!title || !url) continue;
      const industries = Array.isArray(j.jobIndustry)
        ? j.jobIndustry.map((t) => clampString(t, 45)).filter(Boolean)
        : [];
      const level = clampString(j.jobLevel, 40);
      const company = clampString(j.companyName, 100) || 'Entreprise non précisée';
      const loc = clampString(j.jobGeo, 100) || 'Monde entier (Télétravail)';
      const salary = formatSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod);
      const summary =
        stripHtmlToText(j.jobExcerpt || j.jobDescription, 380) ||
        'Consultez l’offre sur Jobicy pour les détails complets.';
      results.push({
        title,
        company,
        location: loc,
        contract: normalizeContract(j.jobType),
        workMode: 'Télétravail',
        salary,
        publishedAtMs: parseTimestamp(j.pubDate),
        expiresAtMs: parseTimestamp(j.expiryDate),
        source: 'Jobicy',
        sourceUrl: 'https://jobicy.com',
        url,
        summary,
        requirements: buildRequirements(industries, level),
        tags: industries,
        rawText: normalizeText(`${title} ${company} ${loc} ${level} ${industries.join(' ')} ${summary}`),
        isRemote: true,
        category: industries.join(', '),
        seniorityText: level,
      });
    }
    return results;
  });
}

async function loadRemoteOK(): Promise<RawNormalizedJob[]> {
  return cachedLoad('remoteok', async () => {
    const data = await fetchJsonWithTimeout('https://remoteok.com/api');
    const arr = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    const results: RawNormalizedJob[] = [];
    for (const j of arr.slice(1, 140)) {
      const title = clampString(j.position, 140);
      const url = sanitizeHttpUrl(j.url || j.apply_url);
      if (!title || !url) continue;
      const tags = Array.isArray(j.tags) ? j.tags.map((t) => clampString(t, 40)).filter(Boolean) : [];
      const company = clampString(j.company, 100) || 'Entreprise non précisée';
      const loc = clampString(j.location, 100) || 'Monde entier (Télétravail)';
      const salary = formatSalary(j.salary_min, j.salary_max, 'USD', 'yearly');
      const summary = stripHtmlToText(j.description, 380) || 'Consultez l’offre sur RemoteOK pour les détails complets.';
      results.push({
        title,
        company,
        location: loc,
        contract: 'CDI',
        workMode: 'Télétravail',
        salary,
        publishedAtMs: parseTimestamp(j.epoch ?? j.date),
        expiresAtMs: null,
        source: 'RemoteOK',
        sourceUrl: 'https://remoteok.com',
        url,
        summary,
        requirements: buildRequirements(tags),
        tags,
        rawText: normalizeText(`${title} ${company} ${loc} ${tags.join(' ')} ${summary}`),
        isRemote: true,
        isVerified: Boolean(j.verified),
      });
    }
    return results;
  });
}

async function loadHimalayas(): Promise<RawNormalizedJob[]> {
  return cachedLoad('himalayas', async () => {
    const data = (await fetchJsonWithTimeout('https://himalayas.app/jobs/api?limit=80')) as {
      jobs?: Array<Record<string, unknown>>;
    };
    const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
    const results: RawNormalizedJob[] = [];
    for (const j of jobs) {
      const title = clampString(j.title, 140);
      const url = sanitizeHttpUrl(j.applicationLink || j.guid);
      if (!title || !url) continue;
      const categories = Array.isArray(j.categories)
        ? j.categories.map((t) => clampString(t, 45).replace(/-/g, ' ')).filter(Boolean)
        : [];
      const seniorityArr = Array.isArray(j.seniority)
        ? j.seniority.map((t) => clampString(t, 40)).filter(Boolean)
        : [];
      const restrictions = Array.isArray(j.locationRestrictions)
        ? j.locationRestrictions.map((t) => clampString(t, 40)).filter(Boolean)
        : [];
      const company = clampString(j.companyName, 100) || 'Entreprise non précisée';
      const loc = restrictions.length > 0 ? restrictions.slice(0, 4).join(', ') : 'Monde entier (Télétravail)';
      const salary = formatSalary(j.minSalary, j.maxSalary, j.currency, j.salaryPeriod);
      const summary =
        stripHtmlToText(j.excerpt || j.description, 380) ||
        'Consultez l’offre sur Himalayas pour les détails complets.';
      results.push({
        title,
        company,
        location: loc,
        contract: normalizeContract(j.employmentType),
        workMode: 'Télétravail',
        salary,
        publishedAtMs: parseTimestamp(j.pubDate),
        expiresAtMs: parseTimestamp(j.expiryDate),
        source: 'Himalayas',
        sourceUrl: 'https://himalayas.app',
        url,
        summary,
        requirements: buildRequirements(categories, seniorityArr.join(', ')),
        tags: categories,
        rawText: normalizeText(
          `${title} ${company} ${loc} ${seniorityArr.join(' ')} ${categories.join(' ')} ${summary}`,
        ),
        isRemote: true,
        category: categories.join(', '),
        seniorityText: seniorityArr.join(' '),
      });
    }
    return results;
  });
}

async function loadWorkingNomads(): Promise<RawNormalizedJob[]> {
  return cachedLoad('workingnomads', async () => {
    const data = await fetchJsonWithTimeout('https://www.workingnomads.com/api/exposed_jobs/');
    const jobs = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    const results: RawNormalizedJob[] = [];
    for (const j of jobs.slice(0, 150)) {
      const title = clampString(j.title, 140);
      const url = sanitizeHttpUrl(j.url);
      if (!title || !url) continue;
      const tagsStr = typeof j.tags === 'string' ? j.tags : '';
      const tags = tagsStr
        .split(',')
        .map((t) => clampString(t, 40))
        .filter(Boolean);
      const company = clampString(j.company_name, 100) || 'Entreprise non précisée';
      const loc = clampString(j.location, 100) || 'Monde entier (Télétravail)';
      const category = clampString(j.category_name, 60);
      const summary =
        stripHtmlToText(j.description, 380) ||
        'Consultez l’offre sur Working Nomads pour les détails complets.';
      results.push({
        title,
        company,
        location: loc,
        contract: 'CDI',
        workMode: 'Télétravail',
        publishedAtMs: parseTimestamp(j.pub_date),
        expiresAtMs: null,
        source: 'Working Nomads',
        sourceUrl: 'https://www.workingnomads.com',
        url,
        summary,
        requirements: buildRequirements(tags, category),
        tags,
        rawText: normalizeText(`${title} ${company} ${loc} ${category} ${tags.join(' ')} ${summary}`),
        isRemote: true,
        category,
      });
    }
    return results;
  });
}

function extractXmlTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!match || !match[1]) return '';
  return decodeHtmlEntities(match[1]).trim();
}

async function loadWeWorkRemotely(): Promise<RawNormalizedJob[]> {
  return cachedLoad('weworkremotely', async () => {
    const xml = await fetchTextWithTimeout('https://weworkremotely.com/remote-jobs.rss');
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const results: RawNormalizedJob[] = [];
    for (const block of items.slice(0, 120)) {
      const fullTitle = clampString(extractXmlTag(block, 'title'), 180);
      const url = sanitizeHttpUrl(extractXmlTag(block, 'link'));
      if (!fullTitle || !url) continue;

      let company = 'Entreprise non précisée';
      let title = fullTitle;
      const colonIdx = fullTitle.indexOf(':');
      if (colonIdx > 1 && colonIdx < 65) {
        company = fullTitle.slice(0, colonIdx).trim();
        title = fullTitle.slice(colonIdx + 1).trim();
      }
      if (!title) continue;

      const loc = clampString(extractXmlTag(block, 'region'), 100) || 'Monde entier (Télétravail)';
      const category = clampString(extractXmlTag(block, 'category'), 60);
      const skillsRaw = extractXmlTag(block, 'skills');
      const tags = skillsRaw
        .split(/[,;|]/)
        .map((t) => clampString(t, 40))
        .filter(Boolean);
      const summary =
        stripHtmlToText(extractXmlTag(block, 'description'), 380) ||
        'Consultez l’offre sur We Work Remotely pour les détails complets.';

      results.push({
        title,
        company,
        location: loc,
        contract: normalizeContract(extractXmlTag(block, 'type')),
        workMode: 'Télétravail',
        publishedAtMs: parseTimestamp(extractXmlTag(block, 'pubDate')),
        expiresAtMs: parseTimestamp(extractXmlTag(block, 'expires_at')),
        source: 'We Work Remotely',
        sourceUrl: 'https://weworkremotely.com',
        url,
        summary,
        requirements: buildRequirements(tags, category),
        tags,
        rawText: normalizeText(`${title} ${company} ${loc} ${category} ${tags.join(' ')} ${summary}`),
        isRemote: true,
        category,
      });
    }
    return results;
  });
}

async function loadDevITjobs(): Promise<RawNormalizedJob[]> {
  return cachedLoad('devitjobs', async () => {
    const data = await fetchJsonWithTimeout('https://devitjobs.uk/api/jobsLight');
    const jobs = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    const results: RawNormalizedJob[] = [];
    for (const j of jobs.slice(0, 150)) {
      if (j.isPaused) continue;
      const title = clampString(j.name, 140);
      const slug = clampString(j.jobUrl, 140);
      const url = sanitizeHttpUrl(j.redirectJobUrl || (slug ? `https://devitjobs.uk/jobs/${slug}` : ''));
      if (!title || !url) continue;
      const tags = Array.isArray(j.technologies)
        ? j.technologies.map((t) => clampString(t, 40)).filter(Boolean)
        : [];
      const company = clampString(j.company, 100) || 'Entreprise non précisée';
      const city = clampString(j.actualCity || j.cityCategory, 80);
      const workplace = clampString(j.workplace, 30);
      const isRemote = normalizeText(workplace).includes('remote');
      const loc = city ? `${city}, Royaume-Uni` : 'Royaume-Uni';
      const exp = clampString(j.expLevel, 40);
      const salary = formatSalary(j.annualSalaryFrom, j.annualSalaryTo, 'GBP', 'yearly');
      const techCat = clampString(j.techCategory, 50);
      const visa = clampString(j.hasVisaSponsorship, 10);
      const summaryParts = [
        `Poste ${techCat ? `${techCat} ` : ''}chez ${company} (${loc})`,
        exp ? `Niveau : ${exp}` : '',
        tags.length > 0 ? `Stack : ${tags.slice(0, 5).join(', ')}` : '',
        visa === 'Yes' ? 'Sponsoring visa mentionné.' : '',
      ].filter(Boolean);
      const summary = `${summaryParts.join(' · ')}.`;
      results.push({
        title,
        company,
        location: loc,
        contract: normalizeContract(j.jobType),
        workMode: normalizeWorkMode(workplace, isRemote),
        salary,
        publishedAtMs: parseTimestamp(j.activeFrom),
        expiresAtMs: null,
        source: 'DevITjobs UK',
        sourceUrl: 'https://devitjobs.uk',
        url,
        summary,
        requirements: buildRequirements(tags, exp),
        tags,
        rawText: normalizeText(`${title} ${company} ${loc} ${techCat} ${exp} ${tags.join(' ')} ${summary}`),
        isRemote,
        category: techCat,
        seniorityText: exp,
      });
    }
    return results;
  });
}

function expandSearchTerms(rawQuery: string): string[] {
  const norm = normalizeText(rawQuery);
  if (!norm) return [];
  const expanded = new Set<string>();

  for (const [fr, ens] of FRENCH_TO_ENGLISH_TERMS) {
    if (norm.includes(fr)) {
      expanded.add(fr);
      for (const e of ens) expanded.add(e);
    }
  }

  const stopWords = new Set([
    'les', 'des', 'une', 'pour', 'dans', 'avec', 'sans', 'sur', 'par', 'and', 'the', 'for', 'chez', 'offres', 'emploi', 'poste',
  ]);
  const tokens = norm.split(/[\s,;:/()\-–—.+]+/).filter((t) => t.length >= 2 && !stopWords.has(t));
  for (const token of tokens) {
    expanded.add(token);
  }

  return Array.from(expanded);
}

function matchesRegion(job: RawNormalizedJob, region: string): boolean {
  if (!region || region === 'Toutes' || region === 'International') return true;
  if (region === 'Télétravail') return job.isRemote;
  const loc = normalizeText(job.location);
  const worldwide =
    loc.includes('anywhere') ||
    loc.includes('worldwide') ||
    loc.includes('monde') ||
    loc.includes('global') ||
    loc.includes('remote');
  if (region === 'France / Europe') {
    return (
      worldwide ||
      job.source === 'Arbeitnow' ||
      job.source === 'DevITjobs UK' ||
      /(europe|emea|france|paris|lyon|berlin|germany|munich|london|uk|united kingdom|spain|madrid|barcelona|italy|netherlands|amsterdam|belgium|swiss|switzerland|ireland|poland|portugal|sweden|austria|eu\b)/.test(loc)
    );
  }
  if (region === 'Afrique') {
    return (
      worldwide ||
      /(africa|afrique|morocco|maroc|south africa|kenya|nigeria|egypt|tunisia|senegal|cote|ivoire|abidjan|dakar|cameroon|ghana|rwanda|emea)/.test(loc)
    );
  }
  if (region === 'Amériques & Asie') {
    return (
      worldwide ||
      /(usa|united states|canada|americas|latam|latin america|brazil|mexico|argentina|colombia|apac|asia|india|japan|singapore|australia|taiwan|hong kong|middle east|dubai)/.test(loc)
    );
  }
  if (region === 'ONG / Organisations') {
    return /(nonprofit|non-profit|ngo|humanitarian|impact|foundation|climate|civic|public|policy|un\b)/.test(
      job.rawText,
    );
  }
  return true;
}

function scoreJob(job: RawNormalizedJob, input: PublicSearchInput): {score: number; locationHit: boolean; termHit: boolean} {
  const roleTerms = expandSearchTerms(input.role);
  const kwTerms = expandSearchTerms(input.keywords);
  const sectorTerms = input.sector && input.sector !== 'Tous' ? SECTOR_KEYWORDS[input.sector] ?? [] : [];
  const titleNorm = normalizeText(job.title);
  const locNorm = normalizeText(job.location);
  const targetLocNorm = normalizeText(input.location);

  let score = 0;
  let termHit = roleTerms.length === 0 && kwTerms.length === 0 && sectorTerms.length === 0;

  if (roleTerms.length > 0) {
    let roleMatches = 0;
    for (const term of roleTerms) {
      if (titleNorm.includes(term)) {
        score += 12;
        roleMatches += 1;
        termHit = true;
      } else if (job.rawText.includes(term)) {
        score += 4;
        roleMatches += 1;
        termHit = true;
      }
    }
    if (roleMatches >= 2) score += 8;
  }

  if (kwTerms.length > 0) {
    for (const term of kwTerms) {
      if (titleNorm.includes(term)) {
        score += 7;
        termHit = true;
      } else if (job.tags.some((t) => normalizeText(t).includes(term))) {
        score += 6;
        termHit = true;
      } else if (job.rawText.includes(term)) {
        score += 3;
        termHit = true;
      }
    }
  }

  if (sectorTerms.length > 0) {
    let sectorHits = 0;
    for (const term of sectorTerms) {
      if (titleNorm.includes(term)) {
        score += 6;
        sectorHits += 1;
      } else if (job.rawText.includes(term)) {
        score += 2;
        sectorHits += 1;
      }
    }
    if (sectorHits > 0) termHit = true;
  }

  let locationHit = !targetLocNorm;
  if (targetLocNorm) {
    const locTokens = targetLocNorm
      .split(/[\s,;:/()\-–—]+/)
      .filter((t) => t.length >= 2);
    if (locTokens.some((t) => locNorm.includes(t))) {
      score += 10;
      locationHit = true;
    } else if (
      job.isRemote &&
      (locNorm.includes('anywhere') ||
        locNorm.includes('worldwide') ||
        locNorm.includes('monde') ||
        locNorm.includes('global') ||
        locNorm.includes('teletravail'))
    ) {
      score += 4;
      locationHit = true;
    } else if (job.isRemote && targetLocNorm.includes('teletravail')) {
      score += 8;
      locationHit = true;
    }
  }

  if (input.contract && input.contract !== 'Tous') {
    if (job.contract.toLowerCase() === input.contract.toLowerCase()) score += 5;
  }

  if (input.workMode && input.workMode !== 'Tous') {
    if (job.workMode.toLowerCase() === input.workMode.toLowerCase()) score += 5;
    else score -= 4;
  }

  if (input.experience && input.experience !== 'Tous') {
    const expText = normalizeText(`${job.title} ${job.seniorityText ?? ''}`);
    const wantsJunior = input.experience.includes('Débutant') || input.experience.includes('Junior');
    const wantsSenior = input.experience.includes('Senior');
    if (wantsJunior && /(junior|entry|graduate|intern|associate|trainee)/.test(expText)) score += 5;
    if (wantsSenior && /(senior|lead|staff|principal|director|head|architect)/.test(expText)) score += 5;
  }

  if (matchesRegion(job, input.region)) {
    score += 3;
  }

  if (job.salary) score += 2;
  if (job.expiresAtMs) score += 1;
  if (job.isVerified) score += 1;

  // Freshness boost
  if (job.publishedAtMs !== null) {
    const ageDays = (Date.now() - job.publishedAtMs) / (1000 * 60 * 60 * 24);
    if (ageDays <= 1) score += 4;
    else if (ageDays <= 7) score += 3;
    else if (ageDays <= 14) score += 2;
    else if (ageDays <= 30) score += 1;
  }

  return {score, locationHit, termHit};
}

function getPostedWithinDays(postedWithin: string): number | null {
  if (postedWithin === '24h') return 1.5;
  if (postedWithin === '7j') return 7.5;
  if (postedWithin === '30j') return 31;
  return null;
}

function buildDedupeWithinSourceKey(job: RawNormalizedJob): string {
  return `${normalizeText(job.source)}|${normalizeText(job.title)}|${normalizeText(job.company)}`;
}

function roundRobinSelect(
  scored: Array<{job: RawNormalizedJob; score: number}>,
  maxTotal: number,
  maxPerSource: number,
): RawNormalizedJob[] {
  const bySource = new Map<string, Array<{job: RawNormalizedJob; score: number}>>();
  for (const item of scored) {
    const key = item.job.source;
    const list = bySource.get(key) ?? [];
    list.push(item);
    bySource.set(key, list);
  }

  // Sort each source's list by score desc, then newest first
  const sourceOrder = Array.from(bySource.entries())
    .map(([source, list]) => {
      list.sort(
        (a, b) =>
          b.score - a.score || (b.job.publishedAtMs ?? 0) - (a.job.publishedAtMs ?? 0),
      );
      return {source, list, topScore: list[0]?.score ?? 0};
    })
    .sort((a, b) => b.topScore - a.topScore);

  const selected: RawNormalizedJob[] = [];
  let round = 0;
  while (selected.length < maxTotal && round < maxPerSource) {
    let addedInRound = false;
    for (const bucket of sourceOrder) {
      const candidate = bucket.list[round];
      if (candidate) {
        selected.push(candidate.job);
        addedInRound = true;
        if (selected.length >= maxTotal) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return selected;
}

export async function searchPublicJobBoards(input: PublicSearchInput): Promise<PublicSearchOutput> {
  const loaders: Array<{name: string; url: string; run: () => Promise<RawNormalizedJob[]>}> = [
    {name: 'Remotive', url: 'https://remotive.com', run: loadRemotive},
    {name: 'Arbeitnow', url: 'https://www.arbeitnow.com', run: loadArbeitnow},
    {name: 'Jobicy', url: 'https://jobicy.com', run: loadJobicy},
    {name: 'RemoteOK', url: 'https://remoteok.com', run: loadRemoteOK},
    {name: 'Himalayas', url: 'https://himalayas.app', run: loadHimalayas},
    {name: 'Working Nomads', url: 'https://www.workingnomads.com', run: loadWorkingNomads},
    {name: 'We Work Remotely', url: 'https://weworkremotely.com', run: loadWeWorkRemotely},
    {name: 'DevITjobs UK', url: 'https://devitjobs.uk', run: loadDevITjobs},
  ];

  const settled = await Promise.allSettled(loaders.map((l) => l.run()));
  const allRaw: RawNormalizedJob[] = [];
  const providersUsed: string[] = [];
  const sources: AggregatedSourceLink[] = [];

  settled.forEach((res, idx) => {
    const loader = loaders[idx];
    if (res.status === 'fulfilled' && res.value.length > 0) {
      allRaw.push(...res.value);
      providersUsed.push(loader.name);
      sources.push({url: loader.url, title: loader.name});
    } else if (res.status === 'rejected') {
      console.warn(`Public job source ${loader.name} unavailable:`, String(res.reason).slice(0, 120));
    }
  });

  // Deduplicate within the SAME platform only, so cross-platform overlaps remain visible
  const seenWithinSource = new Set<string>();
  const uniquePerSource: RawNormalizedJob[] = [];
  for (const job of allRaw) {
    const k = buildDedupeWithinSourceKey(job);
    if (seenWithinSource.has(k)) continue;
    seenWithinSource.add(k);
    uniquePerSource.push(job);
  }

  const maxAgeDays = getPostedWithinDays(input.postedWithin);
  const now = Date.now();
  const hasSearchQuery =
    Boolean(input.role.trim()) ||
    Boolean(input.keywords.trim()) ||
    (Boolean(input.sector) && input.sector !== 'Tous');

  const scoredAll = uniquePerSource.map((job) => ({
    job,
    ...scoreJob(job, input),
  }));

  // 1. Strict pass: respects recency, work mode, region, search query & location
  const strict = scoredAll.filter((item) => {
    if (maxAgeDays !== null && item.job.publishedAtMs !== null) {
      const age = (now - item.job.publishedAtMs) / (1000 * 60 * 60 * 24);
      if (age > maxAgeDays) return false;
    }
    if (input.workMode && input.workMode !== 'Tous') {
      if (item.job.workMode.toLowerCase() !== input.workMode.toLowerCase()) return false;
    }
    if (hasSearchQuery && !item.termHit) return false;
    if (input.location.trim() && !item.locationHit) return false;
    if (!matchesRegion(item.job, input.region)) return false;
    return true;
  });

  let candidates = strict;
  let broadened = false;

  // 2. If too few results, keep query relevance and widen location/date so the user always sees real options
  if (candidates.length < 8) {
    broadened = true;
    const wider = scoredAll.filter((item) => {
      if (hasSearchQuery && !item.termHit) return false;
      if (input.workMode && input.workMode !== 'Tous') {
        if (item.job.workMode.toLowerCase() !== input.workMode.toLowerCase()) return false;
      }
      return true;
    });
    if (wider.length > candidates.length) {
      candidates = wider;
    }
  }

  // 3. Final graceful fallback: latest verified postings across all live platforms
  if (candidates.length === 0 && scoredAll.length > 0) {
    broadened = true;
    candidates = scoredAll;
  }

  const chosen = roundRobinSelect(
    candidates.map((c) => ({job: c.job, score: c.score})),
    MAX_RETURNED_JOBS,
    MAX_PER_SOURCE,
  );

  // Check how many cross-posted groups exist in the chosen set
  const crossCountMap = new Map<string, Set<string>>();
  for (const job of chosen) {
    const crossKey = `${normalizeText(job.title)}|${normalizeText(job.company)}`;
    const set = crossCountMap.get(crossKey) ?? new Set<string>();
    set.add(job.source);
    crossCountMap.set(crossKey, set);
  }
  const overlapCount = Array.from(crossCountMap.values()).filter((s) => s.size > 1).length;

  const jobs: AggregatedJobPayload[] = chosen.map((job, idx) => {
    const stableKey = `${job.source}-${job.title}-${job.company}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 64);
    let recruitmentStatus: string | undefined;
    if (job.expiresAtMs !== null) {
      const daysLeft = Math.ceil((job.expiresAtMs - Date.now()) / (1000 * 60 * 60 * 24));
      if (daysLeft >= 0 && daysLeft <= 7) recruitmentStatus = 'Clôture proche';
      else if (daysLeft > 7) recruitmentStatus = 'Recrutement actif';
    } else if (job.isVerified) {
      recruitmentStatus = 'Annonce vérifiée';
    }
    return {
      id: `${stableKey || 'offre'}-${idx}`,
      title: job.title,
      company: job.company,
      location: job.location,
      contract: job.contract,
      workMode: job.workMode,
      salary: job.salary,
      postedDate: formatRelativeDateFr(job.publishedAtMs),
      deadline: formatDeadlineFr(job.expiresAtMs),
      recruitmentStatus,
      source: job.source,
      url: job.url,
      summary: job.summary,
      requirements: job.requirements,
    };
  });

  const activeSourceNames = Array.from(new Set(jobs.map((j) => j.source)));
  const activeSources = activeSourceNames.length;
  const overlapNote =
    overlapCount > 0
      ? ` ${overlapCount} annonce${overlapCount > 1 ? 's apparaissent' : ' apparaît'} sur plusieurs plateformes à la fois (voir l’onglet Confrontation).`
      : '';
  const broadenNote = broadened
    ? ' Résultats élargis aux offres internationales et en télétravail compatibles.'
    : '';

  const summary =
    jobs.length > 0
      ? `${jobs.length} offres réelles agrégées en direct sur ${activeSources} plateforme${activeSources > 1 ? 's' : ''} publique${activeSources > 1 ? 's' : ''} (${activeSourceNames.join(', ')}), sans quota de recherche.${overlapNote}${broadenNote}`
      : 'Aucune offre publique ne correspond actuellement à ces critères. Essayez d’élargir la zone ou d’utiliser les liens directs ci-dessous.';

  return {
    jobs,
    sources,
    summary,
    searchedAt: new Date().toISOString(),
    providersUsed,
  };
}
