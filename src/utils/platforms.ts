import type {PlatformRegion, SearchCriteria} from '../types.ts';

export interface JobPlatform {
  id: string;
  name: string;
  region: Exclude<PlatformRegion, 'Toutes'>;
  domain: string;
  buildSearchUrl: (criteria: Pick<SearchCriteria, 'role' | 'location' | 'keywords'>) => string;
}

function buildQuery(criteria: Pick<SearchCriteria, 'role' | 'location' | 'keywords'>): string {
  return [criteria.role, criteria.keywords].filter((v) => v && v.trim()).join(' ').trim();
}

export const PLATFORM_REGIONS: Array<{id: PlatformRegion; label: string}> = [
  {id: 'Toutes', label: 'Toutes (Mondial)'},
  {id: 'International', label: 'International'},
  {id: 'France / Europe', label: 'Europe'},
  {id: 'Afrique', label: 'Afrique'},
  {id: 'Amériques & Asie', label: 'Amériques & Asie'},
  {id: 'ONG / Organisations', label: 'ONG / ONU'},
  {id: 'Télétravail', label: 'Télétravail'},
];

export const JOB_PLATFORMS: JobPlatform[] = [
  {
    id: 'linkedin',
    name: 'LinkedIn',
    region: 'International',
    domain: 'linkedin.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      const loc = encodeURIComponent(c.location.trim());
      return `https://www.linkedin.com/jobs/search/?keywords=${q}${loc ? `&location=${loc}` : ''}`;
    },
  },
  {
    id: 'indeed',
    name: 'Indeed',
    region: 'International',
    domain: 'indeed.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      const loc = encodeURIComponent(c.location.trim());
      return `https://www.indeed.com/jobs?q=${q}${loc ? `&l=${loc}` : ''}`;
    },
  },
  {
    id: 'glassdoor',
    name: 'Glassdoor',
    region: 'International',
    domain: 'glassdoor.fr',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.glassdoor.fr/Emploi/index.htm?sc.keyword=${q}`;
    },
  },
  {
    id: 'optioncarriere',
    name: 'Optioncarriere',
    region: 'International',
    domain: 'optioncarriere.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      const loc = encodeURIComponent(c.location.trim());
      return `https://www.optioncarriere.com/recherche/emplois?s=${q}${loc ? `&l=${loc}` : ''}`;
    },
  },
  {
    id: 'monster',
    name: 'Monster',
    region: 'International',
    domain: 'monster.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      const loc = encodeURIComponent(c.location.trim());
      return `https://www.monster.com/jobs/search?q=${q}${loc ? `&where=${loc}` : ''}`;
    },
  },
  {
    id: 'googlejobs',
    name: 'Google Emplois',
    region: 'International',
    domain: 'google.com',
    buildSearchUrl: (c) => {
      const parts = [buildQuery(c), c.location.trim(), 'emploi'].filter(Boolean).join(' ');
      return `https://www.google.com/search?q=${encodeURIComponent(parts)}&ibp=htl;jobs`;
    },
  },
  {
    id: 'wttj',
    name: 'Welcome to the Jungle',
    region: 'France / Europe',
    domain: 'welcometothejungle.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.welcometothejungle.com/fr/jobs?query=${q}`;
    },
  },
  {
    id: 'francetravail',
    name: 'France Travail',
    region: 'France / Europe',
    domain: 'francetravail.fr',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://candidat.francetravail.fr/offres/recherche?motsCles=${q}`;
    },
  },
  {
    id: 'hellowork',
    name: 'HelloWork',
    region: 'France / Europe',
    domain: 'hellowork.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      const loc = encodeURIComponent(c.location.trim());
      return `https://www.hellowork.com/fr-fr/emploi/recherche.html?k=${q}${loc ? `&l=${loc}` : ''}`;
    },
  },
  {
    id: 'apec',
    name: 'Apec',
    region: 'France / Europe',
    domain: 'apec.fr',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.apec.fr/candidat/recherche-emploi.html/emploi?motsCles=${q}`;
    },
  },
  {
    id: 'eurojobs',
    name: 'Eurojobs',
    region: 'France / Europe',
    domain: 'eurojobs.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.eurojobs.com/search-results-jobs/?searchId=&action=search&keywords%5Ball_words%5D=${q}`;
    },
  },
  {
    id: 'emploici',
    name: 'Emploi.ci',
    region: 'Afrique',
    domain: 'emploi.ci',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.emploi.ci/recherche-jobs-cote-ivoire/${q}`;
    },
  },
  {
    id: 'emploisn',
    name: 'Emploi.sn',
    region: 'Afrique',
    domain: 'emploi.sn',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.emploi.sn/recherche-jobs-senegal/${q}`;
    },
  },
  {
    id: 'rekrute',
    name: 'ReKrute',
    region: 'Afrique',
    domain: 'rekrute.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.rekrute.com/offres.html?query=${q}`;
    },
  },
  {
    id: 'emploicm',
    name: 'Emploi.cm',
    region: 'Afrique',
    domain: 'emploi.cm',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.emploi.cm/recherche-jobs-cameroun/${q}`;
    },
  },
  {
    id: 'jobberman',
    name: 'Jobberman',
    region: 'Afrique',
    domain: 'jobberman.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.jobberman.com/jobs?q=${q}`;
    },
  },
  {
    id: 'jobbank',
    name: 'Guichet-Emplois Canada',
    region: 'Amériques & Asie',
    domain: 'guichetemplois.gc.ca',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.guichetemplois.gc.ca/jobsearch/jobsearch?searchstring=${q}`;
    },
  },
  {
    id: 'bayt',
    name: 'Bayt (Moyen-Orient)',
    region: 'Amériques & Asie',
    domain: 'bayt.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.bayt.com/en/international/jobs/${q ? `${q}-jobs/` : ''}`;
    },
  },
  {
    id: 'careerjet',
    name: 'Careerjet (Mondial)',
    region: 'Amériques & Asie',
    domain: 'careerjet.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      const loc = encodeURIComponent(c.location.trim());
      return `https://www.careerjet.com/search/jobs?s=${q}${loc ? `&l=${loc}` : ''}`;
    },
  },
  {
    id: 'unjobs',
    name: 'UNjobs (ONU)',
    region: 'ONG / Organisations',
    domain: 'unjobs.org',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://unjobs.org/search/${q || 'jobs'}`;
    },
  },
  {
    id: 'reliefweb',
    name: 'ReliefWeb (ONG)',
    region: 'ONG / Organisations',
    domain: 'reliefweb.int',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://reliefweb.int/jobs?search=${q}`;
    },
  },
  {
    id: 'malt',
    name: 'Malt',
    region: 'Télétravail',
    domain: 'malt.fr',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.malt.fr/s?q=${q}`;
    },
  },
  {
    id: 'weworkremotely',
    name: 'We Work Remotely',
    region: 'Télétravail',
    domain: 'weworkremotely.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://weworkremotely.com/remote-jobs/search?term=${q}`;
    },
  },
  {
    id: 'remoteok',
    name: 'RemoteOK',
    region: 'Télétravail',
    domain: 'remoteok.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c).replace(/\s+/g, '-').toLowerCase());
      return `https://remoteok.com/remote-${q}-jobs`;
    },
  },
  {
    id: 'remotive',
    name: 'Remotive',
    region: 'Télétravail',
    domain: 'remotive.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://remotive.com/remote-jobs${q ? `?search=${q}` : ''}`;
    },
  },
  {
    id: 'arbeitnow',
    name: 'Arbeitnow',
    region: 'France / Europe',
    domain: 'arbeitnow.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.arbeitnow.com/jobs${q ? `?search=${q}` : ''}`;
    },
  },
  {
    id: 'jobicy',
    name: 'Jobicy',
    region: 'Télétravail',
    domain: 'jobicy.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://jobicy.com/jobs${q ? `?search=${q}` : ''}`;
    },
  },
  {
    id: 'himalayas',
    name: 'Himalayas',
    region: 'Télétravail',
    domain: 'himalayas.app',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://himalayas.app/jobs${q ? `?q=${q}` : ''}`;
    },
  },
  {
    id: 'workingnomads',
    name: 'Working Nomads',
    region: 'Télétravail',
    domain: 'workingnomads.com',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://www.workingnomads.com/jobs${q ? `?q=${q}` : ''}`;
    },
  },
  {
    id: 'devitjobs',
    name: 'DevITjobs UK',
    region: 'France / Europe',
    domain: 'devitjobs.uk',
    buildSearchUrl: (c) => {
      const q = encodeURIComponent(buildQuery(c));
      return `https://devitjobs.uk/jobs${q ? `/all/all/${q}` : ''}`;
    },
  },
];

export const TRUSTED_DOMAINS: string[] = [
  ...JOB_PLATFORMS.map((p) => p.domain),
  'myworkdayjobs.com',
  'greenhouse.io',
  'lever.co',
  'smartrecruiters.com',
  'ashbyhq.com',
  'icims.com',
  'taleo.net',
  'recruitee.com',
  'workable.com',
  'bamboohr.com',
  'teamtailor.com',
  'jobs.un.org',
  'careers.who.int',
  'emploi.tg',
  'emploi.bf',
  'emploi.bj',
  'emploi.cd',
  'emploi.ml',
  'emploi.ga',
  'educarriere.ci',
  'pole-emploi.fr',
  'indeed.fr',
  'glassdoor.com',
  'ziprecruiter.com',
  'stepstone.fr',
  'cadremploi.fr',
  'meteojob.com',
  'pinpointhq.com',
  'jobvite.com',
  'applytojob.com',
];

export function getPlatformsForRegion(region?: PlatformRegion): JobPlatform[] {
  if (!region || region === 'Toutes') return JOB_PLATFORMS;
  return JOB_PLATFORMS.filter((p) => p.region === region);
}
