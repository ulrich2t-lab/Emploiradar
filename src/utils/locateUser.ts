import type {PlatformRegion} from '../types.ts';

export interface LocatedPosition {
  city: string;
  country: string;
  countryCode: string;
  label: string;
  suggestedRegion: Exclude<PlatformRegion, 'Toutes'>;
  source: 'gps' | 'network';
}

const EUROPE_CODES = new Set([
  'fr', 'be', 'ch', 'lu', 'de', 'es', 'it', 'pt', 'nl', 'gb', 'ie', 'at', 'se', 'no', 'dk', 'fi', 'pl',
]);

const AFRICA_CODES = new Set([
  'ci', 'sn', 'cm', 'ma', 'tn', 'dz', 'bf', 'ml', 'bj', 'tg', 'ga', 'cd', 'cg', 'gn', 'ne',
  'ng', 'gh', 'ke', 'za', 'mg', 'rw', 'mr', 'td', 'cf', 'bi', 'dj', 'mu', 'eg', 'ug', 'et',
]);

function suggestRegion(countryCode: string): Exclude<PlatformRegion, 'Toutes'> {
  const code = countryCode.toLowerCase();
  if (AFRICA_CODES.has(code)) return 'Afrique';
  if (EUROPE_CODES.has(code)) return 'France / Europe';
  return 'International';
}

function tryBrowserGps(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 60000,
    });
  });
}

async function reverseGeocodeServer(lat: number, lon: number): Promise<LocatedPosition> {
  const response = await fetch('/api/location/reverse', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({lat, lon}),
  });
  const data = await response.json();
  if (!response.ok || !data?.label) {
    throw new Error(data?.error || 'Reverse geocoding failed');
  }
  const countryCode = String(data.countryCode || '').toLowerCase();
  return {
    city: String(data.city || ''),
    country: String(data.country || ''),
    countryCode,
    label: String(data.label),
    suggestedRegion: (data.suggestedRegion as Exclude<PlatformRegion, 'Toutes'>) || suggestRegion(countryCode),
    source: 'gps',
  };
}

async function locateByClientIp(): Promise<LocatedPosition> {
  // Primary: GeoJS (fast, free, CORS-enabled, no API key)
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        country?: string;
        country_code?: string;
        region?: string;
      };
      const city = (data.city || data.region || '').trim();
      const country = (data.country || '').trim();
      const countryCode = (data.country_code || '').toLowerCase();
      const label = [city, country].filter(Boolean).join(', ');
      if (label) {
        return {
          city,
          country,
          countryCode,
          label,
          suggestedRegion: suggestRegion(countryCode),
          source: 'network',
        };
      }
    }
  } catch {
    // fallback below
  }

  // Secondary: ipwho.is (fast, free, CORS-enabled, no API key)
  const res2 = await fetch('https://ipwho.is/', {
    signal: AbortSignal.timeout(5000),
  });
  if (!res2.ok) {
    throw new Error('Impossible de déterminer votre localisation automatiquement.');
  }
  const data2 = (await res2.json()) as {
    success?: boolean;
    city?: string;
    country?: string;
    country_code?: string;
    region?: string;
  };
  if (data2.success === false) {
    throw new Error('Impossible de déterminer votre localisation automatiquement.');
  }
  const city = (data2.city || data2.region || '').trim();
  const country = (data2.country || '').trim();
  const countryCode = (data2.country_code || '').toLowerCase();
  const label = [city, country].filter(Boolean).join(', ');
  if (!label) {
    throw new Error('Ville introuvable. Saisissez votre localisation manuellement.');
  }
  return {
    city,
    country,
    countryCode,
    label,
    suggestedRegion: suggestRegion(countryCode),
    source: 'network',
  };
}

/**
 * Consent-triggered location detector: tries browser GPS first, then safely falls
 * back to client-side IP geolocation when GPS is blocked (e.g., in an iframe) or unavailable.
 */
export async function locateUserWithFallback(): Promise<LocatedPosition> {
  try {
    const pos = await tryBrowserGps();
    return await reverseGeocodeServer(pos.coords.latitude, pos.coords.longitude);
  } catch {
    return await locateByClientIp();
  }
}
