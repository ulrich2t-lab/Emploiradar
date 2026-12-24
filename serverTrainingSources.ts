export interface AggregatedTrainingPayload {
  id: string;
  title: string;
  provider: string;
  institution: string;
  mode: 'En ligne' | 'Physique' | 'Hybride';
  country: string;
  location: string;
  domain: string;
  duration?: string;
  costLabel?: string;
  isFree?: boolean;
  level?: string;
  language?: string;
  startDate?: string;
  deadline?: string;
  certification?: boolean;
  summary: string;
  url: string;
}

export interface TrainingSourceLink {
  url: string;
  title: string;
}

export interface TrainingSearchInput {
  query: string;
  mode: string;
  country: string;
  location: string;
  sector: string;
  cost: string;
}

export interface TrainingSearchOutput {
  trainings: AggregatedTrainingPayload[];
  sources: TrainingSourceLink[];
  summary: string;
  searchedAt: string;
}

interface RawTraining {
  title: string;
  provider: string;
  providerUrl: string;
  institution: string;
  mode: 'En ligne' | 'Physique' | 'Hybride';
  country: string;
  location: string;
  domain: string;
  duration?: string;
  costLabel?: string;
  isFree?: boolean;
  level?: string;
  language?: string;
  startAtMs: number | null;
  deadlineAtMs: number | null;
  certification?: boolean;
  summary: string;
  url: string;
  rawText: string;
}

interface CacheEntry {
  expiresAt: number;
  items: RawTraining[];
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8500;
const MAX_RETURNED = 60;
const MAX_PER_SOURCE = 12;

const cache = new Map<string, CacheEntry>();

const SECTOR_KEYWORDS: Record<string, string[]> = {
  'Informatique & Tech': [
    'informatique', 'software', 'developpement', 'programmation', 'python', 'javascript', 'web',
    'cloud', 'azure', 'devops', 'data', 'intelligence artificielle', 'ai', 'machine learning',
    'cyber', 'securite', 'reseau', 'systeme', 'computer', 'algorithm', 'github', 'sql', 'docker',
  ],
  'Finance, Banque & Comptabilité': [
    'finance', 'comptabilite', 'comptable', 'banque', 'economie', 'economics', 'accounting',
    'audit', 'gestion financiere', 'fiscalite', 'investissement', 'marche', 'budget', 'assurance',
  ],
  'Commerce, Vente & Retail': [
    'commerce', 'vente', 'retail', 'negociation', 'relation client', 'sales', 'business',
    'ecommerce', 'distribution', 'magasin', 'commercial', 'marketing digital',
  ],
  'Marketing, Médias & Communication': [
    'marketing', 'communication', 'media', 'journalisme', 'design', 'graphique', 'ux', 'ui',
    'redaction', 'publicite', 'digital', 'brand', 'social', 'audiovisuel',
  ],
  'Santé, Médical & Pharmacie': [
    'sante', 'medical', 'medecine', 'pharmacie', 'biologie', 'health', 'infirmier', 'soins',
    'hygiene', 'prevention', 'epidemiologie', 'psychologie', 'nutrition', 'dentaire', 'social',
  ],
  'BTP, Architecture & Ingénierie': [
    'btp', 'architecture', 'genie civil', 'construction', 'batiment', 'mecanique', 'electrique',
    'engineering', 'conception', 'industrial', 'electronique', 'chantier', 'civil', 'structural',
  ],
  'Industrie, Énergie & Mines': [
    'industrie', 'energie', 'solaire', 'electrotechnique', 'maintenance', 'usine', 'production',
    'climat', 'environnement', 'energy', 'renewable', 'materials', 'chemical', 'chimie', 'mines',
  ],
  'Agriculture & Agroalimentaire': [
    'agriculture', 'agronomie', 'agroalimentaire', 'elevage', 'food', 'forest', 'viticulture',
    'environnement', 'rural', 'alimentation', 'ecologie', 'horticulture',
  ],
  'Logistique, Transport & Maritime': [
    'logistique', 'transport', 'supply chain', 'maritime', 'automobile', 'aeronautique',
    'ferroviaire', 'douane', 'stock', 'fret', 'distribution', 'mobility',
  ],
  'Administration, Juridique & RH': [
    'droit', 'juridique', 'administration', 'ressources humaines', 'rh', 'management', 'leadership',
    'gestion', 'politique', 'law', 'legal', 'public', 'fonction publique', 'gouvernance', 'paie',
  ],
  'Éducation, Recherche & Formation': [
    'education', 'pedagogie', 'formation', 'enseignement', 'recherche', 'science', 'histoire',
    'mathematiques', 'physique', 'litterature', 'langue', 'anglais', 'learning', 'teaching',
  ],
  'ONG, Humanitaire & International': [
    'humanitaire', 'international', 'developpement durable', 'solidarite', 'social', 'educateur',
    'ong', 'climat', 'migration', 'sante publique', 'policy', 'global', 'sustainability', 'onu',
  ],
  'Hôtellerie, Tourisme & Restauration': [
    'tourisme', 'hotellerie', 'restauration', 'cuisine', 'boulangerie', 'patisserie', 'service',
    'hospitality', 'travel', 'evenementiel', 'accueil',
  ],
  'Artisanat, Maintenance & Services': [
    'artisanat', 'coiffure', 'esthetique', 'plomberie', 'menuiserie', 'maintenance', 'mecanique',
    'reparation', 'couture', 'boulangerie', 'installation', 'electricien', 'service', 'technicien',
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
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : ' ';
    });
}

function stripHtml(raw: unknown, maxLen = 340): string {
  if (typeof raw !== 'string') return '';
  const cleaned = decodeHtmlEntities(raw)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?(?:p|div|li|br|h[1-6])[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const idx = sliced.lastIndexOf(' ');
  return `${(idx > maxLen * 0.6 ? sliced.slice(0, idx) : sliced).trim()}…`;
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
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

function parseDateMs(val: unknown): number | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const ms = Date.parse(val.trim());
  return Number.isNaN(ms) ? null : ms;
}

function formatDateFr(ms: number | null): string | undefined {
  if (ms === null) return undefined;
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

function inferSectorLabel(rawText: string): string {
  const norm = normalizeText(rawText);
  let bestSector = 'Tous domaines';
  let bestHits = 0;
  for (const [sector, keywords] of Object.entries(SECTOR_KEYWORDS)) {
    let hits = 0;
    for (const kw of keywords) {
      if (norm.includes(kw)) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestSector = sector;
    }
  }
  return bestSector;
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EmploiRadar/1.0 (+https://emploiradar.app)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'EmploiRadar/1.0 (+https://emploiradar.app)',
      Accept: 'application/xml, text/xml, */*;q=0.8',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function titleCaseFrench(slug: string): string {
  const cleaned = slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (['psc1', 'pse1', 'pse2', 'pse', 'bnssa', 'sst', 'afgsu', 'afgsu1', 'afgsu2', 'deaes', 'idec', 'smms', 'vae', 'rh', 'msf', 'onu', 'oms', 'who', 'mdro'].includes(lower)) {
        return lower.toUpperCase();
      }
      if (i > 0 && ['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'a', 'ou', 'pour', 'par', 'sur'].includes(lower)) {
        return lower;
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

async function cachedFetch(key: string, loader: () => Promise<RawTraining[]>): Promise<RawTraining[]> {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.items;
  const items = await loader();
  if (items.length > 0) {
    if (cache.size > 40) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, {expiresAt: Date.now() + CACHE_TTL_MS, items});
  }
  return items;
}

async function loadFunMooc(query: string): Promise<RawTraining[]> {
  const q = query.trim().slice(0, 60);
  const key = `funmooc:${q.toLowerCase()}`;
  return cachedFetch(key, async () => {
    const endpoint = q
      ? `https://www.fun-mooc.fr/api/v1.0/courses/?limit=40&query=${encodeURIComponent(q)}`
      : 'https://www.fun-mooc.fr/api/v1.0/courses/?limit=50';
    const data = (await fetchJson(endpoint)) as {
      objects?: Array<Record<string, unknown>>;
    };
    const objects = Array.isArray(data?.objects) ? data.objects : [];
    const results: RawTraining[] = [];
    for (const c of objects) {
      const title = clampString(c.title, 150);
      const absUrl = clampString(c.absolute_url, 250);
      const url = sanitizeHttpUrl(
        absUrl.startsWith('http') ? absUrl : absUrl ? `https://www.fun-mooc.fr${absUrl}` : '',
      );
      if (!title || !url) continue;
      const org = clampString(c.organization_highlighted, 100) || 'Université partenaire FUN';
      const duration = clampString(c.duration, 40);
      const effort = clampString(c.effort, 40);
      const runs = Array.isArray(c.course_runs)
        ? (c.course_runs as Array<Record<string, unknown>>)
        : [];
      const activeRun = runs[0];
      const startAtMs = parseDateMs(activeRun?.start);
      const deadlineAtMs = parseDateMs(activeRun?.enrollment_end);
      const offer = clampString(c.offer, 30);
      const isFree = !offer || offer === 'free';
      const langs = Array.isArray(activeRun?.languages)
        ? (activeRun.languages as string[]).join(', ').toUpperCase()
        : 'FR';
      const combined = `${title} ${org}`;
      const summary = [
        `MOOC universitaire proposé par ${org}`,
        duration ? `Durée : ${duration}` : '',
        effort ? `Effort : ${effort}` : '',
      ]
        .filter(Boolean)
        .join(' · ') + '.';
      results.push({
        title,
        provider: 'FUN-MOOC',
        providerUrl: 'https://www.fun-mooc.fr',
        institution: org,
        mode: 'En ligne',
        country: 'France',
        location: 'En ligne (Francophone)',
        domain: inferSectorLabel(combined),
        duration: duration || effort || undefined,
        costLabel: isFree ? 'Gratuit' : 'Payant / Certifiant',
        isFree,
        level: 'Tous niveaux',
        language: langs || 'FR',
        startAtMs,
        deadlineAtMs,
        certification: Boolean(activeRun?.certificate_offer),
        summary,
        url,
        rawText: normalizeText(`${title} ${org} france mooc en ligne`),
      });
    }
    return results;
  });
}

async function loadIntercarifOref(query: string): Promise<RawTraining[]> {
  const q = query.trim().slice(0, 60);
  const key = `carif:${q.toLowerCase()}`;
  return cachedFetch(key, async () => {
    let endpoint =
      'https://catalogue-apprentissage.intercariforef.org/api/v1/entity/formations?limit=60';
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '');
      if (safe.length >= 2) {
        const mongoQuery = JSON.stringify({
          $or: [
            {intitule_long: {$regex: safe, $options: 'i'}},
            {localite: {$regex: safe, $options: 'i'}},
            {region: {$regex: safe, $options: 'i'}},
          ],
        });
        endpoint += `&query=${encodeURIComponent(mongoQuery)}`;
      }
    }
    const data = (await fetchJson(endpoint)) as {
      formations?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(data?.formations) ? data.formations : [];
    const results: RawTraining[] = [];
    for (const f of rows) {
      const title = clampString(f.intitule_long || f.intitule_rco, 160);
      if (!title) continue;
      const url = sanitizeHttpUrl(
        f.onisep_url ||
          f.onisep_lien_site_onisepfr ||
          `https://www.onisep.fr/recherche?text=${encodeURIComponent(title.slice(0, 60))}`,
      );
      if (!url) continue;
      const inst =
        clampString(f.etablissement_formateur_entreprise_raison_sociale, 110) ||
        clampString(f.etablissement_gestionnaire_entreprise_raison_sociale, 110) ||
        'Organisme de formation agréé';
      const city = clampString(f.localite, 60);
      const dept = clampString(f.nom_departement, 60);
      const region = clampString(f.region, 60);
      const isRemote = Boolean(f.entierement_a_distance);
      const mode: 'En ligne' | 'Physique' = isRemote ? 'En ligne' : 'Physique';
      const locParts = [city, dept || region].filter(Boolean);
      const locLabel = isRemote
        ? 'À distance (France)'
        : locParts.length > 0
          ? locParts.join(', ')
          : 'France';
      const niveau = clampString(f.niveau, 50);
      const diplome = clampString(f.diplome, 70);
      const dureeNum = clampString(f.duree, 15);
      const datesArr = Array.isArray(f.date_debut) ? (f.date_debut as string[]) : [];
      const startAtMs = parseDateMs(datesArr[0]);
      const objectif = stripHtml(f.objectif || f.contenu, 280);
      const rncp = clampString(f.rncp_code, 30);
      const combined = `${title} ${diplome} ${objectif} ${city} ${dept} ${region}`;
      results.push({
        title: diplome && !normalizeText(title).includes(normalizeText(diplome))
          ? `${title}`
          : title,
        provider: 'Intercarif-Oref',
        providerUrl: 'https://catalogue-apprentissage.intercariforef.org',
        institution: inst,
        mode,
        country: 'France',
        location: locLabel,
        domain: inferSectorLabel(combined),
        duration: dureeNum ? `${dureeNum} an${Number(dureeNum) > 1 ? 's' : ''}` : undefined,
        costLabel: 'Alternance / Finançable',
        isFree: true,
        level: niveau || diplome || undefined,
        language: 'FR',
        startAtMs,
        deadlineAtMs: null,
        certification: Boolean(rncp),
        summary:
          objectif ||
          `Formation certifiante (${diplome || niveau || 'diplôme'}) dispensée par ${inst} à ${locLabel}.`,
        url,
        rawText: normalizeText(`${title} ${inst} ${locLabel} ${region} ${diplome} ${objectif} france`),
      });
    }
    return results;
  });
}

async function loadParcoursup(query: string): Promise<RawTraining[]> {
  const q = query.trim().slice(0, 60);
  const key = `parcoursup:${q.toLowerCase()}`;
  return cachedFetch(key, async () => {
    let endpoint =
      'https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/fr-esr-cartographie_formations_parcoursup/records?limit=50&refine=annee%3A2024';
    if (q) {
      const safe = q.replace(/["'\\]/g, ' ').trim();
      if (safe.length >= 2) {
        endpoint += `&where=${encodeURIComponent(`search(nm, "${safe}") OR search(commune, "${safe}") OR search(region, "${safe}")`)}`;
      }
    }
    const data = (await fetchJson(endpoint)) as {
      results?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(data?.results) ? data.results : [];
    const results: RawTraining[] = [];
    for (const r of rows) {
      const nmArr = Array.isArray(r.nm) ? (r.nm as string[]) : [];
      const flArr = Array.isArray(r.fl) ? (r.fl as string[]) : [];
      const tfArr = Array.isArray(r.tf) ? (r.tf as string[]) : [];
      const amgArr = Array.isArray(r.amg) ? (r.amg as string[]) : [];
      const title = clampString(nmArr[0] || flArr[0], 150);
      if (!title) continue;
      const url = sanitizeHttpUrl(r.fiche || r.etab_url);
      if (!url) continue;
      const inst = clampString(r.etab_nom, 110) || 'Établissement supérieur';
      const city = clampString(r.commune, 60);
      const dept = clampString(r.departement, 60);
      const region = clampString(r.region, 60);
      const country = clampString(r.pays, 50) || 'France';
      const amgText = normalizeText(amgArr.join(' '));
      const mode: 'En ligne' | 'Physique' | 'Hybride' = amgText.includes('distance')
        ? amgText.includes('presentiel')
          ? 'Hybride'
          : 'En ligne'
        : 'Physique';
      const locLabel = [city, dept || region].filter(Boolean).join(', ') || country;
      const tc = clampString(r.tc, 40);
      const isPublic = normalizeText(tc).includes('public');
      const tfLabel = clampString(tfArr[0], 60);
      const combined = `${title} ${tfLabel} ${inst} ${locLabel} ${country}`;
      results.push({
        title,
        provider: 'Parcoursup (ESR)',
        providerUrl: 'https://www.parcoursup.gouv.fr',
        institution: inst,
        mode,
        country,
        location: locLabel,
        domain: inferSectorLabel(combined),
        costLabel: isPublic ? 'Public / Frais nationaux' : 'Établissement privé',
        isFree: isPublic,
        level: tfLabel || undefined,
        language: 'FR',
        startAtMs: null,
        deadlineAtMs: null,
        certification: true,
        summary: `Formation ${tfLabel ? `${tfLabel} ` : ''}dispensée en ${mode.toLowerCase()} par ${inst} (${locLabel}, ${country}).`,
        url,
        rawText: normalizeText(`${title} ${inst} ${locLabel} ${region} ${country} ${tfLabel}`),
      });
    }
    return results;
  });
}

async function loadMitOpen(query: string, onlyInPerson: boolean): Promise<RawTraining[]> {
  const q = query.trim().slice(0, 60);
  const key = `mit:${onlyInPerson ? 'inperson' : 'all'}:${q.toLowerCase()}`;
  return cachedFetch(key, async () => {
    const params = new URLSearchParams({
      limit: '40',
      resource_type: 'course',
    });
    if (q) params.set('q', q);
    if (onlyInPerson) params.set('delivery', 'in_person');
    const data = (await fetchJson(
      `https://api.learn.mit.edu/api/v1/learning_resources/?${params.toString()}`,
    )) as {
      results?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(data?.results) ? data.results : [];
    const results: RawTraining[] = [];
    for (const c of rows) {
      const title = clampString(c.title, 150);
      const url = sanitizeHttpUrl(c.url || c.learn_url);
      if (!title || !url) continue;
      const offeredBy = c.offered_by as {name?: string} | undefined;
      const inst = clampString(offeredBy?.name, 80) || 'MIT';
      const deliveryArr = Array.isArray(c.delivery)
        ? (c.delivery as Array<{code?: string; name?: string}>)
        : [];
      const deliveryCodes = deliveryArr.map((d) => (d.code || '').toLowerCase());
      const hasInPerson = deliveryCodes.includes('in_person');
      const hasOnline = deliveryCodes.includes('online');
      const mode: 'En ligne' | 'Physique' | 'Hybride' =
        hasInPerson && hasOnline ? 'Hybride' : hasInPerson ? 'Physique' : 'En ligne';
      const isFree = Boolean(c.free);
      const prices = Array.isArray(c.prices) ? (c.prices as string[]) : [];
      const firstPrice = prices.find((p) => Number(p) > 0);
      const costLabel = isFree
        ? 'Gratuit'
        : firstPrice
          ? `${Math.round(Number(firstPrice))} USD`
          : 'Payant';
      const topics = Array.isArray(c.topics)
        ? (c.topics as Array<{name?: string}>).map((t) => t.name || '').filter(Boolean)
        : [];
      const locRaw = clampString(c.location, 80);
      const country = mode === 'Physique' || mode === 'Hybride' ? 'États-Unis' : 'International';
      const location =
        mode === 'Physique' || mode === 'Hybride'
          ? locRaw || 'Cambridge, Massachusetts (États-Unis)'
          : 'En ligne (International)';
      const summary =
        stripHtml(c.description, 320) ||
        `Cours ${inst}${topics.length ? ` — Thèmes : ${topics.slice(0, 3).join(', ')}` : ''}.`;
      const startAtMs = parseDateMs(c.next_start_date);
      const runs = Array.isArray(c.runs) ? (c.runs as Array<Record<string, unknown>>) : [];
      const deadlineAtMs = parseDateMs(runs[0]?.enrollment_end);
      results.push({
        title,
        provider: 'MIT Open Learning',
        providerUrl: 'https://learn.mit.edu',
        institution: inst,
        mode,
        country,
        location,
        domain: inferSectorLabel(`${title} ${topics.join(' ')} ${summary}`),
        duration: clampString(c.duration, 40) || undefined,
        costLabel,
        isFree,
        level: c.professional ? 'Professionnel' : 'Universitaire',
        language: 'EN',
        startAtMs,
        deadlineAtMs,
        certification: Boolean(c.certification),
        summary,
        url,
        rawText: normalizeText(`${title} ${inst} ${topics.join(' ')} ${location} ${country} ${summary}`),
      });
    }
    return results;
  });
}

async function loadCoursera(): Promise<RawTraining[]> {
  return cachedFetch('coursera_catalog', async () => {
    const endpoint =
      'https://api.coursera.org/api/courses.v1?limit=100&fields=name,slug,description,primaryLanguages,domainTypes,workload';
    const data = (await fetchJson(endpoint)) as {
      elements?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(data?.elements) ? data.elements : [];
    const results: RawTraining[] = [];
    for (const c of rows) {
      const title = clampString(c.name, 150);
      const slug = clampString(c.slug, 150);
      if (!title || !slug) continue;
      const url = sanitizeHttpUrl(`https://www.coursera.org/learn/${slug}`);
      if (!url) continue;
      const domains = Array.isArray(c.domainTypes)
        ? (c.domainTypes as Array<{domainId?: string; subdomainId?: string}>)
            .map((d) => `${d.domainId || ''} ${d.subdomainId || ''}`.replace(/-/g, ' '))
            .join(' ')
        : '';
      const langs = Array.isArray(c.primaryLanguages)
        ? (c.primaryLanguages as string[]).slice(0, 2).join(', ').toUpperCase()
        : 'EN';
      const summary =
        stripHtml(c.description, 320) ||
        'Formation certifiante en ligne disponible sur Coursera.';
      results.push({
        title,
        provider: 'Coursera',
        providerUrl: 'https://www.coursera.org',
        institution: 'Université / Partenaire Coursera',
        mode: 'En ligne',
        country: 'International',
        location: 'En ligne (Monde entier)',
        domain: inferSectorLabel(`${title} ${domains} ${summary}`),
        duration: clampString(c.workload, 60) || undefined,
        costLabel: 'Gratuit (audit) / Certifiant',
        isFree: true,
        level: 'Tous niveaux',
        language: langs || 'EN',
        startAtMs: null,
        deadlineAtMs: null,
        certification: true,
        summary,
        url,
        rawText: normalizeText(`${title} ${domains} ${summary} coursera international`),
      });
    }
    return results;
  });
}

const KNOWN_FR_CITIES = [
  'lyon', 'paris', 'marseille', 'toulouse', 'bordeaux', 'lille', 'rennes', 'nantes',
  'strasbourg', 'nice', 'montpellier', 'grenoble', 'albi', 'alencon', 'valence',
  'bethune', 'gueret', 'moulins', 'vesoul', 'caen', 'mondeville', 'la-rochelle',
  'saint-etienne', 'grabels', 'brignoles', 'ollioules', 'bois-guillaume', 'luneville',
  'lons-le-saunier', 'chambray-les-tours', 'beaumont-de-lomagne', 'polynesie',
  'angers', 'tours', 'reims', 'dijon', 'metz', 'nancy', 'brest', 'clermont-ferrand',
  'toulon', 'orleans', 'rouen', 'poitiers', 'limoges', 'besancon', 'pau', 'bayonne',
  'avignon', 'nimes', 'perpignan', 'amiens', 'mulhouse', 'quimper', 'dunkerque',
  'bourges', 'troyes', 'colmar', 'annecy', 'chambery', 'saint-brieuc', 'lorient',
];

function extractCityFromSlug(slug: string): string | null {
  for (const city of KNOWN_FR_CITIES) {
    if (slug.endsWith(`-${city}`)) {
      return titleCaseFrench(city);
    }
  }
  const parts = slug.split('-');
  const last = parts[parts.length - 1];
  if (last && last.length >= 4 && !/^(psc1|pse1|pse2|sst|afgsu1|afgsu2|ips|vae|deaes|idec|smms|\d+)$/i.test(last)) {
    return titleCaseFrench(last);
  }
  return null;
}

async function loadCroixRouge(): Promise<RawTraining[]> {
  return cachedFetch('croix_rouge_fr', async () => {
    const [publicXml, proXml] = await Promise.all([
      fetchText('https://www.croix-rouge.fr/sitemap-formations.xml').catch(() => ''),
      fetchText('https://www.croix-rouge.fr/sitemap-formations-professionnelles.xml').catch(() => ''),
    ]);
    const results: RawTraining[] = [];

    const pubLocs = (publicXml.match(/<loc>([^<]+)<\/loc>/g) ?? []).map((m) =>
      m.replace(/<\/?loc>/g, '').trim(),
    );
    for (const rawUrl of pubLocs) {
      const url = sanitizeHttpUrl(rawUrl);
      if (!url) continue;
      const slug = rawUrl.split('/').filter(Boolean).pop() ?? '';
      if (!slug || slug === 'formation') continue;
      const title = titleCaseFrench(slug);
      results.push({
        title,
        provider: 'Croix-Rouge française',
        providerUrl: 'https://www.croix-rouge.fr/formations',
        institution: 'Croix-Rouge française',
        mode: 'Physique',
        country: 'France',
        location: 'Centres Croix-Rouge (France)',
        domain: 'Santé, Médical & Pharmacie',
        costLabel: 'Variable selon centre',
        isFree: false,
        level: 'Grand public / Secourisme',
        language: 'FR',
        startAtMs: null,
        deadlineAtMs: null,
        certification: true,
        summary: `Formation officielle aux premiers secours et à l’urgence dispensée dans les unités locales de la Croix-Rouge française : ${title}.`,
        url,
        rawText: normalizeText(`croix rouge croix-rouge secourisme premiers secours ${title} france sante humanitaire`),
      });
    }

    const proLocs = (proXml.match(/<loc>([^<]+)<\/loc>/g) ?? []).map((m) =>
      m.replace(/<\/?loc>/g, '').trim(),
    );
    // Spread evenly across the 553 professional trainings for rich city + job diversity
    const step = proLocs.length > 60 ? Math.floor(proLocs.length / 60) : 1;
    for (let i = 0; i < proLocs.length; i += step) {
      const rawUrl = proLocs[i];
      const url = sanitizeHttpUrl(rawUrl);
      if (!url) continue;
      const slug = rawUrl.split('/').filter(Boolean).pop() ?? '';
      if (!slug) continue;
      const isOnline = slug.includes('distanciel') || slug.includes('e-learning');
      const city = extractCityFromSlug(slug);
      const title = titleCaseFrench(slug);
      const location = isOnline
        ? city
          ? `À distance (antenne ${city})`
          : 'À distance (France)'
        : city || 'Institut Croix-Rouge (France)';
      results.push({
        title,
        provider: 'Croix-Rouge française',
        providerUrl: 'https://www.croix-rouge.fr/formations',
        institution: 'Croix-Rouge Compétence',
        mode: isOnline ? 'En ligne' : 'Physique',
        country: 'France',
        location,
        domain: inferSectorLabel(`${title} sante medical social`),
        costLabel: 'Finançable / Alternance',
        isFree: false,
        level: 'Professionnel / Diplômant',
        language: 'FR',
        startAtMs: null,
        deadlineAtMs: null,
        certification: true,
        summary: `Formation professionnelle diplômante santé & social proposée par Croix-Rouge Compétence (${location}).`,
        url,
        rawText: normalizeText(`croix rouge croix-rouge competence ${title} ${location} france sante social humanitaire`),
      });
    }

    return results;
  });
}

const MSF_COUNTRY_MAP: Record<string, string> = {
  ethiopia: 'Éthiopie',
  afghanistan: 'Afghanistan',
  bangladesh: 'Bangladesh',
  india: 'Inde',
  uganda: 'Ouganda',
  syria: 'Syrie',
  libya: 'Libye',
  libye: 'Libye',
  mexico: 'Mexique',
  sudan: 'Soudan',
  cameroon: 'Cameroun',
  pakistan: 'Pakistan',
  papuanewguinea: 'Papouasie-Nouvelle-Guinée',
  lebanon: 'Liban',
  armenie: 'Arménie',
  egypt: 'Égypte',
  kenya: 'Kenya',
  mozambique: 'Mozambique',
  somalia: 'Somalie',
  nigeria: 'Nigeria',
  niger: 'Niger',
  mali: 'Mali',
  chad: 'Tchad',
  tchad: 'Tchad',
  haiti: 'Haïti',
  yemen: 'Yémen',
  southsudan: 'Soudan du Sud',
  sierraleone: 'Sierra Leone',
  drc: 'RD Congo',
  rdc: 'RD Congo',
  car: 'Centrafrique',
};

const MSF_PROGRAM_LABELS: Array<[RegExp, string, string]> = [
  [/nursing-maternity-care\/maternity-clinical-care/i, 'Soins cliniques de maternité (MSF Academy)', 'Physique'],
  [/nursing-maternity-care\/basic-clinical-nursing-care/i, 'Soins infirmiers cliniques de base (MSF Academy)', 'Physique'],
  [/nursing-maternity-care\/specialised-nursing-care/i, 'Soins infirmiers spécialisés (MSF Academy)', 'Physique'],
  [/targeted-scholarship-programmes/i, 'Programmes de bourses de formation infirmière et obstétricale', 'Hybride'],
  [/antimicrobial-resistance/i, 'Résistance aux antimicrobiens (AMR) — MSF Academy', 'Hybride'],
  [/infectious-diseases/i, 'Prise en charge des maladies infectieuses — MSF Academy', 'Hybride'],
  [/medical-humanitarian-leadership/i, 'Leadership médical humanitaire — MSF Academy', 'Hybride'],
  [/outpatient-care/i, 'Soins ambulatoires et consultations (OPD) — MSF Academy', 'Physique'],
  [/mdro-outbreak-management/i, 'Gestion des épidémies et bactéries multirésistantes (MDRO)', 'En ligne'],
  [/o2-therapy/i, 'Oxygénothérapie clinique — Ressource de formation MSF', 'En ligne'],
  [/e-learning-activities/i, 'Activités de formation en ligne — MSF Academy', 'En ligne'],
  [/calculation-book/i, 'Calculs de doses et soins cliniques — MSF Academy', 'En ligne'],
];

async function loadMsfAcademy(): Promise<RawTraining[]> {
  return cachedFetch('msf_academy', async () => {
    const [pagesXml, countriesXml] = await Promise.all([
      fetchText('https://academy.msf.org/page-sitemap.xml').catch(() => ''),
      fetchText('https://academy.msf.org/country-sitemap.xml').catch(() => ''),
    ]);
    const results: RawTraining[] = [];
    const seen = new Set<string>();

    const pageLocs = (pagesXml.match(/<loc>([^<]+)<\/loc>/g) ?? []).map((m) =>
      m.replace(/<\/?loc>/g, '').trim(),
    );
    // Prefer French pages when available
    const orderedPages = [
      ...pageLocs.filter((u) => u.includes('/fr/')),
      ...pageLocs.filter((u) => !u.includes('/fr/')),
    ];

    for (const rawUrl of orderedPages) {
      const url = sanitizeHttpUrl(rawUrl);
      if (!url) continue;
      for (const [re, label, modeStr] of MSF_PROGRAM_LABELS) {
        if (re.test(url) && !seen.has(label)) {
          seen.add(label);
          const mode = modeStr as 'En ligne' | 'Physique' | 'Hybride';
          results.push({
            title: label,
            provider: 'MSF Academy',
            providerUrl: 'https://academy.msf.org/fr/',
            institution: 'Médecins Sans Frontières (MSF)',
            mode,
            country: 'International',
            location: mode === 'En ligne' ? 'En ligne (International)' : 'Terrains MSF (Afrique, Asie, Moyen-Orient)',
            domain: 'ONG, Humanitaire & International',
            costLabel: 'Programme humanitaire / Équipes MSF',
            isFree: true,
            level: 'Professionnels de santé & humanitaires',
            language: url.includes('/fr/') ? 'FR' : 'EN / FR',
            startAtMs: null,
            deadlineAtMs: null,
            certification: true,
            summary: `Parcours officiel de la MSF Academy for Healthcare (Médecins Sans Frontières) dédié au renforcement des compétences cliniques et humanitaires.`,
            url,
            rawText: normalizeText(`msf medecins sans frontieres academy healthcare ${label} sante humanitaire ong`),
          });
        }
      }
    }

    const countryLocs = (countriesXml.match(/<loc>([^<]+)<\/loc>/g) ?? []).map((m) =>
      m.replace(/<\/?loc>/g, '').trim(),
    );
    const orderedCountries = [
      ...countryLocs.filter((u) => u.includes('/fr/')),
      ...countryLocs.filter((u) => !u.includes('/fr/')),
    ];
    for (const rawUrl of orderedCountries) {
      const url = sanitizeHttpUrl(rawUrl);
      if (!url) continue;
      const slug = (rawUrl.split('/').filter(Boolean).pop() ?? '').toLowerCase();
      if (!slug || seen.has(`country:${slug}`)) continue;
      const frCountry = MSF_COUNTRY_MAP[slug] || titleCaseFrench(slug);
      seen.add(`country:${slug}`);
      results.push({
        title: `Formations médicales MSF Academy — ${frCountry}`,
        provider: 'MSF Academy',
        providerUrl: 'https://academy.msf.org/fr/',
        institution: 'Médecins Sans Frontières (MSF)',
        mode: 'Physique',
        country: frCountry,
        location: `${frCountry} (Sur le terrain)`,
        domain: 'ONG, Humanitaire & International',
        costLabel: 'Programme terrain MSF',
        isFree: true,
        level: 'Soignants & équipes locales',
        language: url.includes('/fr/') ? 'FR' : 'EN',
        startAtMs: null,
        deadlineAtMs: null,
        certification: true,
        summary: `Programmes de formation médicale et clinique déployés par Médecins Sans Frontières (MSF Academy) en ${frCountry}.`,
        url,
        rawText: normalizeText(`msf medecins sans frontieres academy ${frCountry} sante humanitaire ong terrain`),
      });
    }

    return results;
  });
}

async function loadBioforce(): Promise<RawTraining[]> {
  return cachedFetch('bioforce_humanitaire', async () => {
    const xml = await fetchText('https://www.bioforce.org/formation-sitemap.xml');
    const locs = (xml.match(/<loc>([^<]+)<\/loc>/g) ?? []).map((m) =>
      m.replace(/<\/?loc>/g, '').trim(),
    );
    const results: RawTraining[] = [];
    for (const rawUrl of locs) {
      const url = sanitizeHttpUrl(rawUrl);
      if (!url) continue;
      const slug = rawUrl.split('/').filter(Boolean).pop() ?? '';
      if (
        !slug ||
        slug.includes('demandez-un-diagnostic') ||
        slug.includes('construisons-ensemble') ||
        slug.includes('request-an-organisational')
      ) {
        continue;
      }
      const isEn = url.includes('/en/formation/');
      const isOnline = slug.includes('e-learning') || slug.includes('a-distance');
      const isVae = slug.includes('vae');
      const title = titleCaseFrench(slug).slice(0, 140);
      const mode: 'En ligne' | 'Physique' | 'Hybride' = isOnline
        ? 'En ligne'
        : isVae
          ? 'Hybride'
          : 'Physique';
      results.push({
        title,
        provider: 'Institut Bioforce',
        providerUrl: 'https://www.bioforce.org',
        institution: 'Institut Bioforce (Partenaire MSF, Croix-Rouge, ACF)',
        mode,
        country: isOnline ? 'International' : 'France',
        location: isOnline
          ? 'En ligne (International)'
          : 'Lyon (France) & Dakar (Sénégal)',
        domain: 'ONG, Humanitaire & International',
        costLabel: 'Finançable / Bourses disponibles',
        isFree: false,
        level: 'Professionnel / Métiers humanitaires',
        language: isEn ? 'EN' : 'FR',
        startAtMs: null,
        deadlineAtMs: null,
        certification: true,
        summary: `Formation reconnue aux métiers de l’humanitaire (logistique, RH, finances, coordination, santé) dispensée par l’Institut Bioforce.`,
        url,
        rawText: normalizeText(`bioforce humanitaire ong msf croix rouge acf ${title} lyon dakar senegal france`),
      });
    }
    return results;
  });
}

async function loadWhoEvents(): Promise<RawTraining[]> {
  return cachedFetch('who_oms_events', async () => {
    const endpoint =
      'https://www.who.int/api/hubs/events?sf_provider=OpenAccessDataProvider&$top=25&$orderby=PublicationDate%20desc';
    const data = (await fetchJson(endpoint)) as {
      value?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(data?.value) ? data.value : [];
    const results: RawTraining[] = [];
    for (const e of rows) {
      const title = clampString(e.Title, 150);
      const defaultPath = clampString(e.ItemDefaultUrl, 250);
      const url = sanitizeHttpUrl(
        defaultPath.startsWith('http')
          ? defaultPath
          : defaultPath
            ? `https://www.who.int/news-room/events/detail${defaultPath}`
            : '',
      );
      if (!title || !url) continue;
      const desc = stripHtml(e.Description, 300);
      const loc = clampString(e.Location, 80);
      const isOnline =
        !loc ||
        /webinar|online|virtual|zoom/i.test(`${title} ${loc} ${desc}`);
      results.push({
        title,
        provider: 'OMS (WHO)',
        providerUrl: 'https://www.who.int',
        institution: 'Organisation mondiale de la Santé (OMS)',
        mode: isOnline ? 'En ligne' : 'Physique',
        country: isOnline ? 'International' : loc || 'International',
        location: isOnline ? 'En ligne (Mondial)' : loc || 'Genève / International',
        domain: 'Santé, Médical & Pharmacie',
        costLabel: 'Gratuit / Ouvert',
        isFree: true,
        level: 'Professionnels de santé & public',
        language: 'EN',
        startAtMs: parseDateMs(e.EventStart),
        deadlineAtMs: parseDateMs(e.EventEnd),
        certification: false,
        summary:
          desc ||
          `Session officielle, webinaire ou événement de formation organisé par l’Organisation mondiale de la Santé (OMS).`,
        url,
        rawText: normalizeText(`oms who organisation mondiale sante ${title} ${desc} ${loc} humanitaire medical`),
      });
    }
    return results;
  });
}

async function loadLanguageCourses(): Promise<RawTraining[]> {
  return cachedFetch('language_courses_all', async () => {
    const [funRes, psRes] = await Promise.allSettled([
      fetchJson('https://www.fun-mooc.fr/api/v1.0/courses/?limit=30&query=langue'),
      fetchJson(
        'https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/fr-esr-cartographie_formations_parcoursup/records?limit=30&refine=annee%3A2024&where=' +
          encodeURIComponent('search(nm, "Anglais") OR search(nm, "Espagnol") OR search(nm, "Allemand") OR search(nm, "Langues")'),
      ),
    ]);
    const results: RawTraining[] = [];

    if (funRes.status === 'fulfilled') {
      const data = funRes.value as {objects?: Array<Record<string, unknown>>};
      for (const c of Array.isArray(data?.objects) ? data.objects : []) {
        const title = clampString(c.title, 150);
        const absUrl = clampString(c.absolute_url, 250);
        const url = sanitizeHttpUrl(
          absUrl.startsWith('http') ? absUrl : absUrl ? `https://www.fun-mooc.fr${absUrl}` : '',
        );
        if (!title || !url) continue;
        const org = clampString(c.organization_highlighted, 100) || 'INALCO / Université partenaire';
        const duration = clampString(c.duration, 40);
        results.push({
          title,
          provider: 'Langues (FUN-MOOC)',
          providerUrl: 'https://www.fun-mooc.fr/fr/cours/?query=langue',
          institution: org,
          mode: 'En ligne',
          country: 'International',
          location: 'En ligne (Francophone)',
          domain: 'Éducation, Recherche & Formation',
          duration: duration || undefined,
          costLabel: 'Gratuit',
          isFree: true,
          level: 'Débutant / Tous niveaux',
          language: 'FR / Multilingue',
          startAtMs: null,
          deadlineAtMs: null,
          certification: true,
          summary: `Formation de langue en ligne proposée par ${org} : ${title}.`,
          url,
          rawText: normalizeText(`langue langues anglais francais arabe chinois espagnol allemand moore malgache turc tcheque ${title} ${org}`),
        });
      }
    }

    if (psRes.status === 'fulfilled') {
      const data = psRes.value as {results?: Array<Record<string, unknown>>};
      for (const r of Array.isArray(data?.results) ? data.results : []) {
        const nmArr = Array.isArray(r.nm) ? (r.nm as string[]) : [];
        const tfArr = Array.isArray(r.tf) ? (r.tf as string[]) : [];
        const title = clampString(nmArr[0], 150);
        const url = sanitizeHttpUrl(r.fiche || r.etab_url);
        if (!title || !url) continue;
        const inst = clampString(r.etab_nom, 110) || 'Université';
        const city = clampString(r.commune, 60);
        const dept = clampString(r.departement, 60);
        const country = clampString(r.pays, 50) || 'France';
        const locLabel = [city, dept].filter(Boolean).join(', ') || country;
        results.push({
          title,
          provider: 'Langues (Universités)',
          providerUrl: 'https://www.parcoursup.gouv.fr',
          institution: inst,
          mode: 'Physique',
          country,
          location: locLabel,
          domain: 'Éducation, Recherche & Formation',
          costLabel: 'Public / Frais nationaux',
          isFree: true,
          level: clampString(tfArr[0], 50) || 'Licence',
          language: 'FR / Multilingue',
          startAtMs: null,
          deadlineAtMs: null,
          certification: true,
          summary: `Diplôme universitaire de langues dispensé en présentiel par ${inst} (${locLabel}, ${country}).`,
          url,
          rawText: normalizeText(`langue langues anglais espagnol allemand arabe chinois lea llcer ${title} ${inst} ${locLabel} ${country}`),
        });
      }
    }

    return results;
  });
}

async function loadMsLearn(): Promise<RawTraining[]> {
  return cachedFetch('mslearn_fr_courses', async () => {
    const data = (await fetchJson(
      'https://learn.microsoft.com/api/catalog/?locale=fr-fr&type=courses',
    )) as {
      courses?: Array<Record<string, unknown>>;
    };
    const rows = Array.isArray(data?.courses) ? data.courses : [];
    const results: RawTraining[] = [];
    for (const c of rows.slice(0, 120)) {
      const title = clampString(c.title, 150);
      const url = sanitizeHttpUrl(c.url);
      if (!title || !url) continue;
      const hours = typeof c.duration_in_hours === 'number' ? Math.round(c.duration_in_hours) : 0;
      const levels = Array.isArray(c.levels) ? (c.levels as string[]).join(', ') : '';
      const products = Array.isArray(c.products) ? (c.products as string[]).slice(0, 3).join(', ') : '';
      const summary =
        stripHtml(c.summary, 300) ||
        `Cours officiel Microsoft Learn en français${products ? ` (${products})` : ''}.`;
      results.push({
        title,
        provider: 'Microsoft Learn',
        providerUrl: 'https://learn.microsoft.com/fr-fr/training/',
        institution: 'Microsoft',
        mode: 'En ligne',
        country: 'International',
        location: 'En ligne (Francophone)',
        domain: inferSectorLabel(`${title} ${products} ${summary}`),
        duration: hours > 0 ? `${hours} h` : undefined,
        costLabel: 'Gratuit',
        isFree: true,
        level: levels || 'Tous niveaux',
        language: 'FR',
        startAtMs: parseDateMs(c.last_modified),
        deadlineAtMs: null,
        certification: true,
        summary,
        url,
        rawText: normalizeText(`${title} ${products} microsoft learn ${summary}`),
      });
    }
    return results;
  });
}

function roundRobinSelect(
  items: RawTraining[],
  maxTotal: number,
  maxPerSource: number,
): RawTraining[] {
  const bySource = new Map<string, RawTraining[]>();
  for (const item of items) {
    const list = bySource.get(item.provider) ?? [];
    list.push(item);
    bySource.set(item.provider, list);
  }
  const buckets = Array.from(bySource.values());
  const selected: RawTraining[] = [];
  let idx = 0;
  while (selected.length < maxTotal && idx < maxPerSource) {
    let added = false;
    for (const bucket of buckets) {
      if (bucket[idx]) {
        selected.push(bucket[idx]);
        added = true;
        if (selected.length >= maxTotal) break;
      }
    }
    if (!added) break;
    idx += 1;
  }
  return selected;
}

export async function searchPublicTrainings(
  input: TrainingSearchInput,
): Promise<TrainingSearchOutput> {
  const q = input.query.trim();
  const modeFilter = input.mode.trim() || 'Toutes';
  const countryFilter = normalizeText(input.country === 'Tous' ? '' : input.country);
  const locationFilter = normalizeText(input.location);
  const sectorFilter = input.sector && input.sector !== 'Tous' ? input.sector : '';
  const costFilter = input.cost || 'Toutes';

  const loaders: Array<{name: string; url: string; run: () => Promise<RawTraining[]>}> = [
    {name: 'MSF Academy', url: 'https://academy.msf.org/fr/', run: () => loadMsfAcademy()},
    {
      name: 'Croix-Rouge française',
      url: 'https://www.croix-rouge.fr/formations',
      run: () => loadCroixRouge(),
    },
    {
      name: 'Institut Bioforce',
      url: 'https://www.bioforce.org',
      run: () => loadBioforce(),
    },
    {name: 'OMS (WHO)', url: 'https://www.who.int', run: () => loadWhoEvents()},
    {
      name: 'Formations en langues',
      url: 'https://www.fun-mooc.fr/fr/cours/?query=langue',
      run: () => loadLanguageCourses(),
    },
    {name: 'FUN-MOOC', url: 'https://www.fun-mooc.fr', run: () => loadFunMooc(q)},
    {
      name: 'Intercarif-Oref',
      url: 'https://catalogue-apprentissage.intercariforef.org',
      run: () => loadIntercarifOref(q || input.location),
    },
    {
      name: 'Parcoursup (ESR)',
      url: 'https://www.parcoursup.gouv.fr',
      run: () => loadParcoursup(q || input.location),
    },
    {
      name: 'MIT Open Learning',
      url: 'https://learn.mit.edu',
      run: () => loadMitOpen(q, modeFilter === 'Physique'),
    },
    {name: 'Coursera', url: 'https://www.coursera.org', run: () => loadCoursera()},
    {
      name: 'Microsoft Learn',
      url: 'https://learn.microsoft.com/fr-fr/training/',
      run: () => loadMsLearn(),
    },
  ];

  // Also grab a small batch of in-person MIT courses when showing all/featured
  if (modeFilter !== 'En ligne' && !q) {
    loaders.push({
      name: 'MIT Open Learning (Présentiel)',
      url: 'https://learn.mit.edu',
      run: () => loadMitOpen('', true),
    });
  }

  const settled = await Promise.allSettled(loaders.map((l) => l.run()));
  const allRaw: RawTraining[] = [];
  const sourceMap = new Map<string, string>();

  settled.forEach((res, i) => {
    const loader = loaders[i];
    if (res.status === 'fulfilled' && res.value.length > 0) {
      allRaw.push(...res.value);
      const baseTitle = loader.name.replace(' (Présentiel)', '');
      sourceMap.set(baseTitle, loader.url);
    } else if (res.status === 'rejected') {
      console.warn(`Training source ${loader.name} unavailable:`, String(res.reason).slice(0, 120));
    }
  });

  // Dedupe exact same provider+title+location
  const seen = new Set<string>();
  const unique: RawTraining[] = [];
  for (const t of allRaw) {
    const k = `${normalizeText(t.provider)}|${normalizeText(t.title)}|${normalizeText(t.location)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(t);
  }

  const qTokens = q
    ? normalizeText(q)
        .split(/[\s,;:/()\-–—]+/)
        .filter((tok) => tok.length >= 2)
    : [];
  const locTokens = locationFilter
    ? locationFilter.split(/[\s,;:/()\-–—]+/).filter((tok) => tok.length >= 2)
    : [];
  const sectorTerms = sectorFilter ? SECTOR_KEYWORDS[sectorFilter] ?? [] : [];

  const filtered = unique.filter((t) => {
    if (modeFilter !== 'Toutes' && t.mode !== modeFilter) {
      return false;
    }
    if (costFilter === 'Gratuite' && !t.isFree) {
      return false;
    }
    if (costFilter === 'Payante' && t.isFree) {
      return false;
    }
    if (countryFilter) {
      const cNorm = normalizeText(t.country);
      if (countryFilter === 'international') {
        // include online international and worldwide programs
        if (!cNorm.includes('international') && t.mode !== 'En ligne') return false;
      } else if (!cNorm.includes(countryFilter) && !normalizeText(t.location).includes(countryFilter)) {
        return false;
      }
    }
    if (locTokens.length > 0) {
      const locText = normalizeText(`${t.location} ${t.country}`);
      if (!locTokens.some((tok) => locText.includes(tok))) {
        return false;
      }
    }
    if (sectorFilter) {
      const matchDomain = t.domain === sectorFilter;
      const matchKw = sectorTerms.some((kw) => t.rawText.includes(kw));
      if (!matchDomain && !matchKw) return false;
    }
    if (qTokens.length > 0) {
      if (!qTokens.some((tok) => t.rawText.includes(tok))) {
        return false;
      }
    }
    return true;
  });

  // Fallback gracefully if strict filter yields 0 while keeping mode filter respected
  let pool = filtered;
  let broadened = false;
  if (pool.length === 0) {
    broadened = true;
    pool = unique.filter((t) => {
      if (modeFilter !== 'Toutes' && t.mode !== modeFilter) return false;
      if (costFilter === 'Gratuite' && !t.isFree) return false;
      return true;
    });
    if (pool.length === 0) pool = unique;
  }

  const chosen = roundRobinSelect(pool, MAX_RETURNED, MAX_PER_SOURCE);

  const trainings: AggregatedTrainingPayload[] = chosen.map((t, idx) => ({
    id: `${normalizeText(t.provider).replace(/[^a-z0-9]+/g, '-')}-${idx}-${normalizeText(t.title).slice(0, 24).replace(/[^a-z0-9]+/g, '-')}`,
    title: t.title,
    provider: t.provider,
    institution: t.institution,
    mode: t.mode,
    country: t.country,
    location: t.location,
    domain: t.domain,
    duration: t.duration,
    costLabel: t.costLabel,
    isFree: t.isFree,
    level: t.level,
    language: t.language,
    startDate: formatDateFr(t.startAtMs),
    deadline: formatDateFr(t.deadlineAtMs),
    certification: t.certification,
    summary: t.summary,
    url: t.url,
  }));

  const sources: TrainingSourceLink[] = Array.from(sourceMap.entries()).map(([title, url]) => ({
    title,
    url,
  }));

  const onlineCount = trainings.filter((t) => t.mode === 'En ligne').length;
  const physicalCount = trainings.filter((t) => t.mode === 'Physique').length;
  const hybridCount = trainings.filter((t) => t.mode === 'Hybride').length;
  const activeProviders = Array.from(new Set(trainings.map((t) => t.provider)));

  const parts: string[] = [];
  if (onlineCount > 0) parts.push(`${onlineCount} en ligne`);
  if (physicalCount > 0) parts.push(`${physicalCount} en présentiel`);
  if (hybridCount > 0) parts.push(`${hybridCount} hybrides`);

  const summary =
    trainings.length > 0
      ? `${trainings.length} formations réelles disponibles (${parts.join(' · ')}) issues de ${activeProviders.join(', ')}.${broadened ? ' Sélection élargie pour afficher les formations actives correspondantes.' : ''}`
      : 'Aucune formation active ne correspond actuellement à ces critères.';

  return {
    trainings,
    sources,
    summary,
    searchedAt: new Date().toISOString(),
  };
}
