import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';
import {searchPublicJobBoards} from './serverJobSources.ts';
import {searchPublicTrainings, type TrainingSearchOutput} from './serverTrainingSources.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

interface JobPayload {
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

interface SourceLink {
  url: string;
  title: string;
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
  return val.trim().slice(0, maxLen);
}

function extractDomainLabel(urlStr: string): string {
  try {
    const host = new URL(urlStr).hostname.replace(/^www\./, '');
    return host;
  } catch {
    return 'Source web';
  }
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Try direct parse first
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // continue
  }

  // Try fenced JSON block
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    try {
      const parsed = JSON.parse(fenced[1].trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // continue
    }
  }

  // Try outermost braces
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // continue
    }
  }

  return null;
}

function normalizeJob(raw: unknown, index: number, fallbackSources: SourceLink[]): JobPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = clampString(obj.title, 140);
  const company = clampString(obj.company, 100);
  if (!title) return null;

  let url = sanitizeHttpUrl(obj.url);
  if (!url && fallbackSources.length > 0) {
    const companyLower = company.toLowerCase();
    const matched = fallbackSources.find((s) =>
      companyLower.length > 2 &&
      (s.title.toLowerCase().includes(companyLower) || s.url.toLowerCase().includes(companyLower)),
    );
    if (matched) {
      url = matched.url;
    }
  }

  const source =
    clampString(obj.source, 60) || (url ? extractDomainLabel(url) : 'Offre web');

  const reqs = Array.isArray(obj.requirements)
    ? obj.requirements
        .map((r) => clampString(r, 120))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const stableKey = `${title}-${company}-${url}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 64);

  return {
    id: `${stableKey || 'offre'}-${index}`,
    title,
    company: company || 'Entreprise non précisée',
    location: clampString(obj.location, 100) || 'Non précisée',
    contract: clampString(obj.contract, 50) || 'Non précisé',
    workMode: clampString(obj.workMode, 40) || 'Non précisé',
    salary: clampString(obj.salary, 80) || undefined,
    postedDate: clampString(obj.postedDate, 60) || undefined,
    deadline: clampString(obj.deadline, 60) || undefined,
    recruitmentStatus: clampString(obj.recruitmentStatus, 60) || undefined,
    source,
    url,
    summary: clampString(obj.summary, 600) || 'Consultez l’offre source pour les détails complets.',
    requirements: reqs,
  };
}

function extractErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const obj = err as Record<string, unknown>;
  if (typeof obj.statusCode === 'number') return obj.statusCode;
  if (typeof obj.status === 'number') return obj.status;
  return undefined;
}

function formatLogError(err: unknown): string {
  const status = extractErrorStatus(err);
  const name = err instanceof Error ? err.name : 'UnknownError';
  const raw = err instanceof Error ? err.message : String(err);
  const firstLine = raw.split('\n')[0]?.slice(0, 180) ?? '';
  return `[status=${status ?? 'n/a'} name=${name}] ${firstLine}`;
}

function getGeminiErrorMessage(err: unknown): {status: number; message: string} {
  const statusCode = extractErrorStatus(err);
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (
    statusCode === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied')
  ) {
    return {
      status: 403,
      message:
        "La clé API configurée n'est pas valide ou n'a pas les permissions nécessaires. Vérifiez-la dans le panneau Settings > Secrets.",
    };
  }
  if (
    statusCode === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('exceeded your current quota')
  ) {
    return {
      status: 429,
      message:
        "Le quota de recherche web est momentanément atteint (erreur 429). Patientez quelques instants ou sélectionnez une clé API avec facturation activée dans Settings > Secrets. Vous pouvez utiliser les liens directs vers les plateformes ci-dessous.",
    };
  }
  return {
    status: 502,
    message:
      "Impossible de joindre le service de recherche d'emploi pour le moment. Veuillez réessayer.",
  };
}

interface CachedSearchEntry {
  expiresAt: number;
  payload: {
    jobs: JobPayload[];
    sources: SourceLink[];
    summary: string;
    searchedAt: string;
  };
}

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const GEMINI_COOLDOWN_MS = 15 * 60 * 1000;
const searchCache = new Map<string, CachedSearchEntry>();
const trainingCache = new Map<string, {expiresAt: number; payload: TrainingSearchOutput}>();
const translationCache = new Map<string, string>();
let geminiGroundingCooldownUntil = 0;

const ALLOWED_TRANSLATE_LANGS: Record<string, string> = {
  fr: 'fr',
  en: 'en',
  es: 'es',
  pt: 'pt',
  ar: 'ar',
  de: 'de',
  it: 'it',
  zh: 'zh-CN',
  ru: 'ru',
  hi: 'hi',
  tr: 'tr',
  sw: 'sw',
};

function detectTextSourceLang(text: string): 'fr' | 'en' {
  if (/[éèêëàâîïôùûüçœÉÈÊÀÂÎÏÔÙÛÇŒ]/.test(text)) {
    return 'fr';
  }
  const lower = ` ${text.toLowerCase()} `;
  let frScore = 0;
  let enScore = 0;
  const frWords = [
    ' le ', ' la ', ' les ', ' des ', ' une ', ' un ', ' et ', ' est ', ' pour ', ' dans ',
    ' avec ', ' sur ', ' par ', ' votre ', ' vos ', ' vous ', ' nous ', ' cette ', ' tous ',
    ' offres ', ' offre ', ' emploi ', ' poste ', ' recherche ', ' formation ', ' formations ',
    ' en ligne ', ' presentiel ', ' physique ', ' gratuit ', ' gratuite ', ' filtre ', ' filtrer ',
    ' trier ', ' pays ', ' ville ', ' plateforme ', ' plateformes ', ' alerte ', ' alertes ',
    ' candidature ', ' candidatures ', ' profil ', ' sante ', ' humanitaire ', ' secourisme ',
    ' langue ', ' langues ', ' teletravail ', ' hybride ', ' resultat ', ' resultats ',
  ];
  const enWords = [
    ' the ', ' and ', ' for ', ' with ', ' from ', ' that ', ' this ', ' your ', ' our ', ' will ',
    ' are ', ' have ', ' senior ', ' junior ', ' developer ', ' engineer ', ' software ', ' manager ',
    ' remote ', ' worldwide ', ' anywhere ', ' full-time ', ' full time ', ' part-time ', ' hiring ',
    ' experience ', ' team ', ' build ', ' design ', ' product ', ' marketing ', ' sales ', ' data ',
    ' analyst ', ' support ', ' customer ', ' company ', ' role ', ' job ', ' jobs ', ' course ',
    ' learn ', ' training ', ' health ', ' global ', ' apply ', ' skills ', ' looking ', ' years ',
  ];
  for (const w of frWords) if (lower.includes(w)) frScore += 1;
  for (const w of enWords) if (lower.includes(w)) enScore += 1;
  if (frScore > enScore) return 'fr';
  if (enScore > frScore) return 'en';
  return 'fr';
}

function decodeBasicEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

async function translateSingleMyMemory(text: string, targetCode: string): Promise<string> {
  const cleaned = text.trim();
  if (!cleaned) return text;
  const source = detectTextSourceLang(cleaned);
  const targetBase = targetCode.split('-')[0].toLowerCase();
  if (source === targetBase) return text;

  const cacheKey = `${targetCode}|${cleaned}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleaned.slice(0, 480))}&langpair=${encodeURIComponent(`${source}|${targetCode}`)}`;
    const upstream = await fetch(url, {
      headers: {'User-Agent': 'EmploiRadar/1.0 (+https://emploiradar.app)'},
      signal: AbortSignal.timeout(5000),
    });
    if (!upstream.ok) return text;
    const data = (await upstream.json()) as {
      responseStatus?: number;
      quotaFinished?: boolean;
      responseData?: {translatedText?: string};
    };
    if (data?.quotaFinished || data?.responseStatus !== 200) return text;
    const translatedRaw = data?.responseData?.translatedText;
    if (typeof translatedRaw !== 'string' || !translatedRaw.trim()) return text;
    if (translatedRaw.toUpperCase().includes('MYMEMORY WARNING')) return text;

    const result = decodeBasicEntities(translatedRaw.trim());
    if (translationCache.size > 3000) {
      const oldest = translationCache.keys().next().value;
      if (oldest) translationCache.delete(oldest);
    }
    translationCache.set(cacheKey, result);
    return result;
  } catch {
    return text;
  }
}

function buildSearchCacheKey(parts: Record<string, string | string[]>): string {
  return JSON.stringify(parts);
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '100kb'}));

  const EUROPE_CODES = new Set([
    'fr', 'be', 'ch', 'lu', 'de', 'es', 'it', 'pt', 'nl', 'gb', 'ie', 'at', 'se', 'no', 'dk', 'fi', 'pl',
  ]);
  const AFRICA_CODES = new Set([
    'ci', 'sn', 'cm', 'ma', 'tn', 'dz', 'bf', 'ml', 'bj', 'tg', 'ga', 'cd', 'cg', 'gn', 'ne', 'ng', 'gh', 'ke', 'za', 'mg', 'rw', 'mr', 'td', 'cf', 'bi', 'dj', 'mu', 'eg',
  ]);

  app.post('/api/location/reverse', async (req: Request, res: Response) => {
    try {
      const lat = Number(req.body?.lat);
      const lon = Number(req.body?.lon);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        res.status(400).json({error: 'Coordonnées géographiques invalides.'});
        return;
      }

      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=fr&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`;
      const upstream = await fetch(url, {
        headers: {
          'User-Agent': 'EmploiRadar/1.0 (recherche-emploi)',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) {
        res.status(502).json({error: 'Impossible de déterminer la ville pour cette position.'});
        return;
      }

      const data = (await upstream.json()) as {
        address?: Record<string, string | undefined>;
      };
      const addr = data?.address ?? {};
      const city =
        addr.city || addr.town || addr.village || addr.municipality || addr.county || addr.state || '';
      const country = addr.country || '';
      const countryCode = (addr.country_code || '').toLowerCase();

      const label = [city, country].filter(Boolean).join(', ');
      if (!label) {
        res.status(404).json({error: 'Ville introuvable pour ces coordonnées.'});
        return;
      }

      const suggestedRegion = AFRICA_CODES.has(countryCode)
        ? 'Afrique'
        : EUROPE_CODES.has(countryCode)
          ? 'France / Europe'
          : 'International';

      res.json({
        city,
        country,
        countryCode,
        label,
        suggestedRegion,
      });
    } catch (err) {
      console.warn('Reverse geocode warning:', formatLogError(err));
      res.status(502).json({error: 'Service de géolocalisation temporairement indisponible.'});
    }
  });

  app.post('/api/translate/batch', async (req: Request, res: Response) => {
    try {
      const rawLang = clampString(req.body?.targetLang, 10).toLowerCase();
      const targetCode = ALLOWED_TRANSLATE_LANGS[rawLang];
      if (!targetCode) {
        res.status(400).json({error: 'Langue cible non prise en charge.'});
        return;
      }

      const rawTexts = Array.isArray(req.body?.texts) ? req.body.texts : [];
      const uniqueTexts: string[] = [];
      const seen = new Set<string>();
      for (const item of rawTexts) {
        if (typeof item !== 'string') continue;
        const trimmed = item.trim().slice(0, 480);
        if (!trimmed || trimmed.length < 2 || seen.has(trimmed)) continue;
        seen.add(trimmed);
        uniqueTexts.push(trimmed);
        if (uniqueTexts.length >= 60) break;
      }

      if (uniqueTexts.length === 0) {
        res.json({translations: {}});
        return;
      }

      const translations: Record<string, string> = {};
      const concurrency = 6;
      for (let i = 0; i < uniqueTexts.length; i += concurrency) {
        const chunk = uniqueTexts.slice(i, i + concurrency);
        const results = await Promise.all(
          chunk.map((t) => translateSingleMyMemory(t, targetCode)),
        );
        chunk.forEach((orig, idx) => {
          translations[orig] = results[idx];
        });
      }

      res.json({translations});
    } catch (err) {
      console.warn('Translate batch warning:', formatLogError(err));
      res.status(502).json({error: 'Service de traduction temporairement indisponible.'});
    }
  });

  app.get('/api/trainings/featured', async (_req: Request, res: Response) => {
    try {
      const cacheKey = '__featured_trainings_v1__';
      const cached = trainingCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const payload = await searchPublicTrainings({
        query: '',
        mode: 'Toutes',
        country: 'Tous',
        location: '',
        sector: 'Tous',
        cost: 'Toutes',
      });

      if (payload.trainings.length > 0) {
        trainingCache.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          payload,
        });
      }

      res.json(payload);
    } catch (err) {
      console.warn('Featured trainings warning:', formatLogError(err));
      res.status(502).json({
        error: 'Impossible de charger les formations disponibles pour le moment.',
      });
    }
  });

  app.post('/api/trainings/search', async (req: Request, res: Response) => {
    try {
      const query = clampString(req.body?.query, 120);
      const mode = clampString(req.body?.mode, 30) || 'Toutes';
      const country = clampString(req.body?.country, 60) || 'Tous';
      const location = clampString(req.body?.location, 80);
      const sector = clampString(req.body?.sector, 60) || 'Tous';
      const cost = clampString(req.body?.cost, 30) || 'Toutes';

      const cacheKey = JSON.stringify({
        query: query.toLowerCase(),
        mode,
        country: country.toLowerCase(),
        location: location.toLowerCase(),
        sector,
        cost,
      });

      const cached = trainingCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const payload = await searchPublicTrainings({
        query,
        mode,
        country,
        location,
        sector,
        cost,
      });

      if (payload.trainings.length > 0) {
        if (trainingCache.size > 40) {
          const oldest = trainingCache.keys().next().value;
          if (oldest) trainingCache.delete(oldest);
        }
        trainingCache.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          payload,
        });
      }

      res.json(payload);
    } catch (err) {
      console.warn('Training search warning:', formatLogError(err));
      res.status(502).json({
        error: 'Impossible de rechercher des formations pour le moment.',
      });
    }
  });

  app.get('/api/jobs/featured', async (_req: Request, res: Response) => {
    try {
      const cacheKey = '__featured_worldwide_v1__';
      const cached = searchCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const publicResult = await searchPublicJobBoards({
        role: '',
        location: '',
        contract: 'Tous',
        workMode: 'Tous',
        experience: 'Tous',
        keywords: '',
        region: 'Toutes',
        sector: 'Tous',
        radius: 'International',
        postedWithin: '30j',
        salaryMin: '',
        platforms: [],
      });

      const payload = {
        jobs: publicResult.jobs,
        sources: publicResult.sources,
        summary: publicResult.summary,
        searchedAt: publicResult.searchedAt,
      };

      if (payload.jobs.length > 0) {
        searchCache.set(cacheKey, {
          expiresAt: Date.now() + 5 * 60 * 1000,
          payload,
        });
      }

      res.json(payload);
    } catch (err) {
      console.warn('Featured jobs warning:', formatLogError(err));
      res.status(502).json({
        error: 'Impossible de charger les offres à la une pour le moment.',
      });
    }
  });

  app.post('/api/jobs/search', async (req: Request, res: Response) => {
    try {
      const role = clampString(req.body?.role, 120);
      const location = clampString(req.body?.location, 100);
      const contract = clampString(req.body?.contract, 40);
      const workMode = clampString(req.body?.workMode, 40);
      const experience = clampString(req.body?.experience, 60);
      const keywords = clampString(req.body?.keywords, 160);
      const region = clampString(req.body?.region, 40) || 'Toutes';
      const sector = clampString(req.body?.sector, 60);
      const radius = clampString(req.body?.radius, 40);
      const postedWithin = clampString(req.body?.postedWithin, 20);
      const salaryMin = clampString(req.body?.salaryMin, 60);
      const requestedPlatforms = Array.isArray(req.body?.platforms)
        ? req.body.platforms.map((p: unknown) => clampString(p, 50)).filter(Boolean).slice(0, 30)
        : [];

      if (!role && !keywords && (!sector || sector === 'Tous') && !location) {
        res.status(400).json({
          error: 'Indiquez au moins un poste, un secteur, des mots-clés ou un lieu.',
        });
        return;
      }

      const cacheKey = buildSearchCacheKey({
        role: role.toLowerCase(),
        location: location.toLowerCase(),
        contract,
        workMode,
        experience,
        keywords: keywords.toLowerCase(),
        region,
        sector,
        radius,
        postedWithin,
        salaryMin: salaryMin.toLowerCase(),
        platforms: [...requestedPlatforms].sort(),
      });

      const cached = searchCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      // 1. Primary live engine: 8 free public job APIs / RSS feeds (fast, zero Gemini quota)
      const publicResult = await searchPublicJobBoards({
        role,
        location,
        contract,
        workMode,
        experience,
        keywords,
        region,
        sector,
        radius,
        postedWithin,
        salaryMin,
        platforms: requestedPlatforms,
      });

      if (publicResult.jobs.length > 0) {
        const payload = {
          jobs: publicResult.jobs,
          sources: publicResult.sources,
          summary: publicResult.summary,
          searchedAt: publicResult.searchedAt,
        };
        if (searchCache.size > 50) {
          const oldestKey = searchCache.keys().next().value;
          if (oldestKey) searchCache.delete(oldestKey);
        }
        searchCache.set(cacheKey, {
          expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
          payload,
        });
        res.json(payload);
        return;
      }

      // 2. Fallback: Gemini Google Search Grounding only if configured and not cooling down from 429
      if (!process.env.GEMINI_API_KEY || Date.now() < geminiGroundingCooldownUntil) {
        res.json({
          jobs: [],
          sources: publicResult.sources,
          summary: publicResult.summary,
          searchedAt: publicResult.searchedAt,
        });
        return;
      }

      const defaultPlatformList = [
        'LinkedIn',
        'Indeed',
        'Glassdoor',
        'Optioncarriere',
        'Monster',
        'Welcome to the Jungle',
        'France Travail',
        'HelloWork',
        'Apec',
        'Eurojobs',
        'Emploi.ci',
        'Emploi.sn',
        'Emploi.cm',
        'ReKrute',
        'Jobberman',
        'Guichet-Emplois Canada',
        'Bayt',
        'Careerjet',
        'UNjobs',
        'ReliefWeb',
        'Malt',
        'We Work Remotely',
        'RemoteOK',
        'sites carrières officiels d’entreprises (Workday, Greenhouse, Lever, SmartRecruiters)',
      ];
      const platformLine =
        requestedPlatforms.length > 0
          ? requestedPlatforms.join(', ')
          : defaultPlatformList.join(', ');

      const recencyLabel =
        postedWithin === '24h'
          ? 'Publiées dans les dernières 24 heures'
          : postedWithin === '7j'
            ? 'Publiées au cours des 7 derniers jours'
            : postedWithin === '30j'
              ? 'Publiées au cours des 30 derniers jours'
              : '';

      const queryParts = [
        role ? `Poste / métier précis : ${role}` : 'Poste : offres récentes tous domaines pertinents',
        sector && sector !== 'Tous' ? `Domaine / secteur d'activité : ${sector}` : "Domaine : Tous les secteurs d'activité",
        location ? `Localisation exacte : ${location}` : 'Localisation : Recherche mondiale / internationale',
        radius && location ? `Rayon géographique accepté : ${radius}` : '',
        contract && contract !== 'Tous' ? `Type de contrat : ${contract}` : '',
        workMode && workMode !== 'Tous' ? `Mode de travail : ${workMode}` : '',
        experience && experience !== 'Tous' ? `Niveau d'expérience : ${experience}` : '',
        salaryMin ? `Salaire minimum / souhaité : ${salaryMin}` : '',
        recencyLabel ? `Récence exigée : ${recencyLabel}` : '',
        keywords ? `Mots-clés ou compétences : ${keywords}` : '',
        region && region !== 'Toutes' ? `Catégorie de plateformes ciblée : ${region}` : 'Périmètre : Mondial et international (toutes plateformes)',
      ].filter(Boolean);

      const currentDate = new Date().toISOString().slice(0, 10);

      const prompt = [
        `Date du jour : ${currentDate}.`,
        `Agis comme un moteur de veille emploi international haute précision et sécurisé.`,
        `Effectue une recherche exhaustive d'offres d'emploi RÉELLES, ACTUELLES, FIABLES et VÉRIFIABLES publiées sur le web en respectant strictement la localisation (ou l'échelle mondiale si aucun lieu n'est imposé) et les critères ci-dessous :`,
        ...queryParts.map((p) => `- ${p}`),
        '',
        `Plateformes à interroger et diversifier : ${platformLine}.`,
        `Règles strictes de qualité et de sécurité :`,
        `1. Respecte en priorité la localisation exacte et le rayon demandé (ou couvre plusieurs continents si la recherche est mondiale).`,
        `2. Retourne uniquement des offres réellement trouvées via la recherche web, sans jamais inventer de faux postes, de fausses entreprises, de faux salaires ou de fausses URL.`,
        `3. Privilégie les annonces officielles et sûres : écarte systématiquement les offres suspectes (frais de dossier demandés, contact uniquement via WhatsApp/Telegram/Gmail personnel, promesses d'argent rapide ou irréaliste).`,
        `4. Indique précisément la date de publication ("postedDate"), ainsi que la date limite de candidature ("deadline") et l'état du recrutement ("recruitmentStatus") si mentionnés.`,
        `5. Indique le salaire dans la devise locale réelle s'il apparaît sur l'annonce (ex. FCFA, EUR, USD, CAD, MAD), sinon laisse "".`,
        `6. Évite les doublons et diversifie au maximum les plateformes sources et les domaines demandés.`,
        '',
        `Réponds STRICTEMENT avec un objet JSON valide (sans texte avant ni après) au format suivant :`,
        `{`,
        `  "summary": "Court résumé professionnel en français (1 à 2 phrases) précisant la couverture géographique et les principales plateformes vérifiées.",`,
        `  "jobs": [`,
        `    {`,
        `      "title": "Intitulé exact du poste",`,
        `      "company": "Nom de l'entreprise ou organisation",`,
        `      "location": "Ville, Pays",`,
        `      "contract": "CDI | CDD | Stage | Alternance | Freelance | Temps partiel | Non précisé",`,
        `      "workMode": "Télétravail | Hybride | Sur site | Non précisé",`,
        `      "salary": "Fourchette salariale si indiquée, sinon chaîne vide",`,
        `      "postedDate": "Date ou récence exacte (ex: Il y a 2 jours, 18 déc. 2026), sinon vide",`,
        `      "deadline": "Date limite de candidature si précisée (ex: Jusqu'au 15 janv. 2027), sinon vide",`,
        `      "recruitmentStatus": "Statut si indiqué (ex: Recrutement actif, Urgent, Clôture proche), sinon vide",`,
        `      "source": "Nom exact de la plateforme (ex: LinkedIn, Indeed, Emploi.ci, UNjobs, France Travail)",`,
        `      "url": "URL https:// réelle de l'offre ou de la page trouvée",`,
        `      "summary": "Résumé précis en français des missions et du profil (2 à 3 phrases max).",`,
        `      "requirements": ["Compétence ou prérequis clé 1", "Compétence 2"]`,
        `    }`,
        `  ]`,
        `}`,
        `Essaie de fournir entre 12 et 15 offres pertinentes réparties sur le maximum de plateformes différentes.`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          "Tu es un moteur de veille emploi international factuel, sécurisé et haute précision. Tu t'appuies exclusivement sur les résultats de recherche Google Search fournis. Tu écartes les arnaques et offres suspectes, tu respectes strictement la zone demandée et n'inventes jamais de fausses offres, ni de fausses URL, ni de données personnelles. Tu réponds toujours en français au format JSON demandé.",
        tools: [{type: 'google_search'}],
        store: false,
      });

      const sourcesMap = new Map<string, SourceLink>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  const safe = sanitizeHttpUrl(ann.url);
                  if (safe && !sourcesMap.has(safe)) {
                    sourcesMap.set(safe, {
                      url: safe,
                      title: clampString(ann.title, 100) || extractDomainLabel(safe),
                    });
                  }
                }
              }
            }
          }
        }
      }
      const sources = Array.from(sourcesMap.values());

      const outputText = interaction.output_text ?? '';
      const parsed = extractJsonObject(outputText);

      const rawJobs = Array.isArray(parsed?.jobs) ? parsed.jobs : [];
      const jobs = rawJobs
        .map((item, idx) => normalizeJob(item, idx, sources))
        .filter((j): j is JobPayload => j !== null);

      const summary =
        clampString(parsed?.summary, 400) ||
        (jobs.length > 0
          ? `${jobs.length} opportunités trouvées sur le web pour votre recherche.`
          : 'Aucune offre structurée n’a pu être extraite pour ces critères. Consultez les sources ci-dessous ou élargissez votre recherche.');

      const payload = {
        jobs,
        sources,
        summary,
        searchedAt: new Date().toISOString(),
      };

      if (jobs.length > 0) {
        if (searchCache.size > 50) {
          const oldestKey = searchCache.keys().next().value;
          if (oldestKey) searchCache.delete(oldestKey);
        }
        searchCache.set(cacheKey, {
          expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
          payload,
        });
      }

      res.json(payload);
    } catch (err) {
      if (extractErrorStatus(err) === 429) {
        geminiGroundingCooldownUntil = Date.now() + GEMINI_COOLDOWN_MS;
      }
      console.warn('Job search warning:', formatLogError(err));
      const {status, message} = getGeminiErrorMessage(err);
      res.status(status).json({error: message});
    }
  });

  app.post('/api/jobs/cover-letter', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: "La clé d'API n'est pas configurée sur le serveur.",
        });
        return;
      }

      const jobTitle = clampString(req.body?.jobTitle, 140);
      const company = clampString(req.body?.company, 100);
      const location = clampString(req.body?.location, 100);
      const jobSummary = clampString(req.body?.jobSummary, 1000);
      const requirements = Array.isArray(req.body?.requirements)
        ? req.body.requirements.map((r: unknown) => clampString(r, 120)).filter(Boolean).slice(0, 8)
        : [];
      const candidateName = clampString(req.body?.candidateName, 80);
      const candidateTitle = clampString(req.body?.candidateTitle, 100);
      const candidateSkills = clampString(req.body?.candidateSkills, 400);
      const candidateBio = clampString(req.body?.candidateBio, 1200);
      const tone = clampString(req.body?.tone, 30) || 'professionnel';

      if (!jobTitle) {
        res.status(400).json({error: "Les informations de l'offre sont incomplètes."});
        return;
      }

      const prompt = [
        `Rédige un message de candidature court, naturel et prêt à envoyer en français (environ 130 à 220 mots) pour le poste suivant :`,
        `- Poste : ${jobTitle}`,
        company ? `- Entreprise : ${company}` : '',
        location ? `- Lieu : ${location}` : '',
        jobSummary ? `- Résumé de l'offre : ${jobSummary}` : '',
        requirements.length ? `- Prérequis mentionnés : ${requirements.join(', ')}` : '',
        '',
        `Profil du candidat :`,
        candidateName ? `- Nom : ${candidateName}` : '- Nom : [Votre nom]',
        candidateTitle ? `- Titre actuel / visé : ${candidateTitle}` : '',
        candidateSkills ? `- Compétences clés : ${candidateSkills}` : '',
        candidateBio ? `- Expérience / parcours : ${candidateBio}` : '- Expérience : non précisée (reste générique sans inventer de diplômes ni d’employeurs fictifs)',
        '',
        `Ton souhaité : ${tone}.`,
        `Consignes : n'invente aucune expérience fictive, aucun chiffre ni diplôme absent du profil fourni. Utilise des paragraphes courts et fluides, sans formules trop lourdes ni clichés.`,
      ]
        .filter((line) => line !== undefined)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          "Tu es un conseiller carrière francophone. Tu rédiges des messages de candidature directs, crédibles, humains et honnêtes, strictement fondés sur le profil fourni.",
        store: false,
      });

      const letter = (interaction.output_text ?? '').trim();
      if (!letter) {
        res.status(502).json({error: 'Le message de candidature est vide. Veuillez réessayer.'});
        return;
      }

      res.json({letter});
    } catch (err) {
      console.warn('Cover letter warning:', formatLogError(err));
      const {status, message} = getGeminiErrorMessage(err);
      res.status(status).json({error: message});
    }
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // In Vite 8 middleware mode, /@vite/client still opens an HMR WebSocket even when ws/hmr are false.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in middleware mode */',
        );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EmploiRadar server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
