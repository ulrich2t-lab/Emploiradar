import type {AppLanguageCode} from './translations.ts';

const CACHE_STORAGE_KEY = 'capemploi_tr_cache_v1';
const MAX_CACHE_ENTRIES = 1600;
const CHUNK_SIZE = 40;

let memoryCache: Map<string, string> | null = null;

function getCache(): Map<string, string> {
  if (memoryCache) return memoryCache;
  memoryCache = new Map<string, string>();
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string') memoryCache.set(k, v);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return memoryCache;
}

let saveTimer: number | null = null;
function scheduleSaveCache() {
  if (saveTimer !== null) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    try {
      const cache = getCache();
      while (cache.size > MAX_CACHE_ENTRIES) {
        const oldest = cache.keys().next().value;
        if (!oldest) break;
        cache.delete(oldest);
      }
      const obj: Record<string, string> = {};
      for (const [k, v] of cache.entries()) {
        obj[k] = v;
      }
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      // ignore storage quota errors
    }
  }, 800);
}

export function getCachedTranslation(lang: AppLanguageCode, text: string): string | null {
  const key = `${lang}|${text.trim()}`;
  return getCache().get(key) ?? null;
}

export async function translateTextsBatch(
  lang: AppLanguageCode,
  rawTexts: string[],
): Promise<Map<string, string>> {
  const cache = getCache();
  const result = new Map<string, string>();
  const missing: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawTexts) {
    const cleaned = raw.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    const cached = cache.get(`${lang}|${cleaned}`);
    if (cached) {
      result.set(cleaned, cached);
    } else {
      missing.push(cleaned);
    }
  }

  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const chunk = missing.slice(i, i + CHUNK_SIZE);
    try {
      const response = await fetch('/api/translate/batch', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({targetLang: lang, texts: chunk}),
      });
      if (!response.ok) continue;
      const data = (await response.json()) as {translations?: Record<string, string>};
      const map = data?.translations ?? {};
      let updated = false;
      for (const orig of chunk) {
        const tr = map[orig];
        if (typeof tr === 'string' && tr.trim()) {
          result.set(orig, tr);
          cache.set(`${lang}|${orig}`, tr);
          updated = true;
        }
      }
      if (updated) scheduleSaveCache();
    } catch {
      // keep originals on transient failure
    }
  }

  return result;
}
