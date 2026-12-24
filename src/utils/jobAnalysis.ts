import type {
  AcceptanceTier,
  CandidateProfile,
  JobListing,
  SearchCriteria,
  SourceLink,
  TrustLevel,
} from '../types.ts';
import {TRUSTED_DOMAINS} from './platforms.ts';

export interface TrustAssessment {
  level: TrustLevel;
  label: string;
  reasons: string[];
  domainVerified: boolean;
  rank: number;
}

export interface AcceptanceAssessment {
  tier: AcceptanceTier;
  label: string;
  reasons: string[];
  profileUsed: boolean;
  rank: number;
}

const SCAM_PATTERNS: Array<{pattern: RegExp; reason: string}> = [
  {
    pattern:
      /(frais de dossier|payer pour postuler|frais d['’]inscription|caution demand[ée]e|avance d['’]argent|envoyer de l['’]argent|western union|moneygram|ticket\s?pcs|recharge\s?transcash|crypto\s?monnaie|bitcoin\s?requis|pay\s?upfront|registration fee|wire transfer|processing fee)/i,
    reason: 'Mention de frais, de paiement ou de transfert d’argent pour postuler.',
  },
  {
    pattern:
      /(gain facile|argent rapide|revenu garanti|sans aucune comp[ée]tence.*\d|travailler\s?1\s?h.*jour|\d+\s?(?:€|\$|fcfa)\s?par jour\s?(?:garanti|facile)|make money fast|guaranteed income)/i,
    reason: 'Promesse de rémunération inhabituellement élevée ou garantie sans prérequis.',
  },
  {
    pattern:
      /(contact.*(?:whatsapp|telegram)\s?(?:uniquement|seulement)|envoyez.*(?:pi[èe]ce d['’]identit[ée]|cni|passeport|rib).*whatsapp|embauche imm[ée]diate sans entretien)/i,
    reason: 'Procédure de contact ou d’embauche non conventionnelle sans entretien officiel.',
  },
  {
    pattern:
      /([a-z0-9._%+-]+@(?:gmail|yahoo|hotmail|outlook|ymail)\.(?:com|fr))(?:\s|$|[.,;:])/i,
    reason: 'Adresse e-mail personnelle détectée dans le texte de l’annonce.',
  },
];

const MONTHS_FR: Record<string, number> = {
  jan: 0,
  janv: 0,
  janvier: 0,
  fev: 1,
  févr: 1,
  fevrier: 1,
  février: 1,
  mar: 2,
  mars: 2,
  avr: 3,
  avril: 3,
  mai: 4,
  juin: 5,
  juil: 6,
  juillet: 6,
  aou: 7,
  aoû: 7,
  aout: 7,
  août: 7,
  sep: 8,
  sept: 8,
  septembre: 8,
  oct: 9,
  octobre: 9,
  nov: 10,
  novembre: 10,
  dec: 11,
  déc: 11,
  decembre: 11,
  décembre: 11,
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getHostname(urlStr?: string): string | null {
  if (!urlStr) return null;
  try {
    const parsed = new URL(urlStr.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

function isTrustedHostname(host: string, extraVerifiedDomains: Set<string>): boolean {
  if (extraVerifiedDomains.has(host)) return true;
  return TRUSTED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function extractSourceDomains(sources: SourceLink[]): Set<string> {
  const set = new Set<string>();
  for (const s of sources) {
    const host = getHostname(s.url);
    if (host) set.add(host);
  }
  return set;
}

export function parsePostedAgeDays(postedDate?: string): number | null {
  if (!postedDate) return null;
  const raw = postedDate.trim();
  if (!raw) return null;
  const lower = normalizeText(raw);

  if (
    lower.includes("aujourd'hui") ||
    lower.includes('aujourdhui') ||
    lower.includes('today') ||
    lower.includes("a l'instant") ||
    lower.includes('just now') ||
    /\b(\d+)\s*(h|heure|heures|hour|hours|min|minute|minutes)\b/.test(lower)
  ) {
    return 0;
  }
  if (lower.includes('hier') || lower.includes('yesterday')) {
    return 1;
  }

  const dayMatch = lower.match(/(\d+)\s*(j|jour|jours|day|days)\b/);
  if (dayMatch) return Number(dayMatch[1]);

  const weekMatch = lower.match(/(\d+)\s*(sem|semaine|semaines|week|weeks)\b/);
  if (weekMatch) return Number(weekMatch[1]) * 7;

  const monthMatch = lower.match(/(\d+)\s*(mois|month|months)\b/);
  if (monthMatch) return Number(monthMatch[1]) * 30;

  // ISO date YYYY-MM-DD
  const isoMatch = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const date = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(date.getTime())) {
      const diff = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24);
      return diff >= 0 ? Math.round(diff) : 0;
    }
  }

  // French DD/MM/YYYY
  const frNumeric = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (frNumeric) {
    const date = new Date(
      Number(frNumeric[3]),
      Number(frNumeric[2]) - 1,
      Number(frNumeric[1]),
    );
    if (!Number.isNaN(date.getTime())) {
      const diff = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24);
      return diff >= 0 ? Math.round(diff) : 0;
    }
  }

  // French month name (ex: "12 déc. 2026" or "Déc. 2026")
  const textMatch = lower.match(/(?:(\d{1,2})\s+)?([a-z]{3,10})\.?\s+(\d{4})/);
  if (textMatch) {
    const monthKey = textMatch[2];
    const monthIdx = MONTHS_FR[monthKey] ?? MONTHS_FR[monthKey.slice(0, 4)] ?? MONTHS_FR[monthKey.slice(0, 3)];
    if (monthIdx !== undefined) {
      const day = textMatch[1] ? Number(textMatch[1]) : 15;
      const date = new Date(Number(textMatch[3]), monthIdx, day);
      if (!Number.isNaN(date.getTime())) {
        const diff = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24);
        return diff >= 0 ? Math.round(diff) : 0;
      }
    }
  }

  return null;
}

export function analyzeJobTrust(
  job: JobListing,
  verifiedSourceDomains: Set<string>,
): TrustAssessment {
  const combinedText = [
    job.title,
    job.company,
    job.summary,
    job.requirements.join(' '),
  ].join(' ');

  const scamReasons: string[] = [];
  for (const rule of SCAM_PATTERNS) {
    if (rule.pattern.test(combinedText)) {
      scamReasons.push(rule.reason);
    }
  }

  const host = getHostname(job.url);
  const isHttps = job.url.trim().toLowerCase().startsWith('https://');
  const domainVerified = host ? isTrustedHostname(host, verifiedSourceDomains) : false;
  const hasCompany =
    Boolean(job.company) &&
    !normalizeText(job.company).includes('non precisee') &&
    !normalizeText(job.company).includes('confidentiel');

  if (scamReasons.length > 0) {
    return {
      level: 'suspecte',
      label: 'Risque élevé',
      reasons: scamReasons,
      domainVerified,
      rank: 0,
    };
  }

  const cautionReasons: string[] = [];
  if (!job.url || !host) {
    cautionReasons.push('Aucun lien direct vérifiable vers l’annonce d’origine.');
  } else if (!isHttps) {
    cautionReasons.push('Le lien source n’utilise pas une connexion sécurisée HTTPS.');
  }
  if (host && !domainVerified) {
    cautionReasons.push(`Domaine externe non listé parmi les plateformes connues (${host}).`);
  }
  if (!hasCompany) {
    cautionReasons.push('Nom de l’entreprise non précisé dans l’annonce.');
  }

  if (cautionReasons.length > 0) {
    return {
      level: 'a_verifier',
      label: 'À vérifier',
      reasons: cautionReasons,
      domainVerified,
      rank: 1,
    };
  }

  const positiveReasons = [
    `Lien HTTPS vérifié sur ${host}.`,
    'Entreprise identifiée dans l’annonce.',
    'Aucun signal courant de fausse offre détecté dans le texte.',
  ];
  return {
    level: 'fiable',
    label: 'Fiable',
    reasons: positiveReasons,
    domainVerified: true,
    rank: 2,
  };
}

function tokenizeKeywords(text: string): string[] {
  return Array.from(
    new Set(
      normalizeText(text)
        .split(/[\s,;:/()\-–—.+]+/)
        .filter((token) => token.length >= 3),
    ),
  );
}

export function estimateAcceptance(
  job: JobListing,
  profile: CandidateProfile,
  criteria: SearchCriteria,
): AcceptanceAssessment {
  const jobText = normalizeText(
    `${job.title} ${job.summary} ${job.requirements.join(' ')}`,
  );
  const jobTitleNorm = normalizeText(job.title);
  const jobLocNorm = normalizeText(job.location);
  const isRemote = normalizeText(job.workMode).includes('teletravail');

  const profileTitle = profile.targetTitle.trim();
  const profileSkills = profile.skills.trim();
  const profileLocation = profile.location.trim();
  const profileUsed = Boolean(profileTitle || profileSkills || profileLocation);

  let points = 0;
  const reasons: string[] = [];

  // 1. Role / title alignment
  const referenceRole = profileTitle || criteria.role;
  const roleTokens = tokenizeKeywords(referenceRole).filter(
    (t) => !['offres', 'recentes', 'emploi', 'poste', 'recherche'].includes(t),
  );
  if (roleTokens.length > 0) {
    const matchedRole = roleTokens.filter((t) => jobTitleNorm.includes(t) || jobText.includes(t));
    if (matchedRole.length === roleTokens.length) {
      points += 3;
      reasons.push(`Intitulé fortement aligné avec « ${referenceRole} ».`);
    } else if (matchedRole.length > 0) {
      points += 2;
      reasons.push(`Correspondance partielle avec le poste recherché (${matchedRole.join(', ')}).`);
    } else {
      reasons.push('Le titre du poste s’éloigne de votre intitulé cible.');
    }
  } else {
    points += 1;
  }

  // 2. Skills match (uses profile skills or search keywords)
  const skillsText = profileSkills || criteria.keywords;
  const skillTokens = tokenizeKeywords(skillsText).slice(0, 12);
  if (skillTokens.length > 0) {
    const hits = skillTokens.filter((t) => jobText.includes(t));
    const ratio = hits.length / skillTokens.length;
    if (ratio >= 0.5 && hits.length >= 1) {
      points += 3;
      reasons.push(`Compétences retrouvées dans l’annonce : ${hits.slice(0, 4).join(', ')}.`);
    } else if (hits.length >= 1) {
      points += 2;
      reasons.push(`Quelques compétences correspondantes (${hits.slice(0, 3).join(', ')}).`);
    } else {
      reasons.push('Aucune de vos compétences clés n’apparaît explicitement dans le résumé.');
    }
  }

  // 3. Location / remote accessibility
  const targetLoc = normalizeText(profileLocation || criteria.location);
  if (isRemote) {
    points += 2;
    reasons.push('Télétravail ouvert : accessible depuis votre localisation.');
  } else if (targetLoc) {
    const locTokens = tokenizeKeywords(targetLoc);
    if (locTokens.some((t) => jobLocNorm.includes(t))) {
      points += 2;
      reasons.push(`Localisation compatible (${job.location}).`);
    } else {
      reasons.push(`Localisation différente de votre zone (${job.location}).`);
    }
  } else {
    points += 1;
  }

  // 4. Experience compatibility
  const desiredExp = profile.experience !== 'Tous' ? profile.experience : criteria.experience;
  const wantsJunior = desiredExp.includes('Débutant') || desiredExp.includes('Junior');
  const asksSenior = /\b(senior|lead|directeur|director|principal|10\s?ans|8\s?ans|7\s?ans)\b/i.test(
    `${job.title} ${job.requirements.join(' ')}`,
  );
  const openJunior = /\b(junior|d[ée]butant|stage|alternance|graduate|entry)\b/i.test(
    `${job.title} ${job.contract} ${job.requirements.join(' ')}`,
  );
  if (wantsJunior && asksSenior) {
    points -= 1;
    reasons.push('Le poste semble exiger une forte séniorité.');
  } else if (wantsJunior && openJunior) {
    points += 2;
    reasons.push('Poste ouvert aux profils débutants ou juniors.');
  } else if (desiredExp !== 'Tous' && !asksSenior) {
    points += 1;
  }

  // 5. Recency bonus (fresher postings generally respond faster)
  const ageDays = parsePostedAgeDays(job.postedDate);
  if (ageDays !== null && ageDays <= 7) {
    points += 1;
    reasons.push('Offre très récente : chances de réponse généralement meilleures.');
  } else if (ageDays !== null && ageDays > 30) {
    points -= 1;
    reasons.push('Annonce plus ancienne (plus de 30 jours).');
  }

  if (!profileUsed) {
    reasons.push('Estimation indicative : complétez « Mon profil » pour affiner la correspondance.');
  }

  if (points >= 6) {
    return {
      tier: 'elevee',
      label: 'Élevée',
      reasons,
      profileUsed,
      rank: 3 + points / 100,
    };
  }
  if (points >= 3) {
    return {
      tier: 'moyenne',
      label: 'Moyenne',
      reasons,
      profileUsed,
      rank: 2 + points / 100,
    };
  }
  return {
    tier: 'faible',
    label: 'À tenter',
    reasons,
    profileUsed,
    rank: 1 + Math.max(0, points) / 100,
  };
}
