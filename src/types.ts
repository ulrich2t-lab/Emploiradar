export type NavSection = 'search' | 'trainings' | 'alerts' | 'applications' | 'profile';

export type ContractFilter =
  | 'Tous'
  | 'CDI'
  | 'CDD'
  | 'Stage'
  | 'Alternance'
  | 'Freelance'
  | 'Temps partiel';

export type WorkModeFilter = 'Tous' | 'Télétravail' | 'Hybride' | 'Sur site';

export type ExperienceFilter =
  | 'Tous'
  | 'Débutant / Junior'
  | 'Intermédiaire (2–5 ans)'
  | 'Confirmé / Senior (5+ ans)';

export type ApplicationStatus =
  | 'Sauvegardée'
  | 'Postulée'
  | 'Entretien'
  | 'Offre reçue'
  | 'Refusée';

export type PlatformRegion =
  | 'Toutes'
  | 'International'
  | 'France / Europe'
  | 'Afrique'
  | 'Amériques & Asie'
  | 'ONG / Organisations'
  | 'Télétravail';

export type RadiusFilter =
  | 'Ville exacte'
  | '+25 km'
  | '+50 km'
  | 'Tout le pays'
  | 'International';

export type PostedWithinFilter = 'Toutes' | '24h' | '7j' | '30j';

export type AcceptanceTier = 'elevee' | 'moyenne' | 'faible';

export type TrustLevel = 'fiable' | 'a_verifier' | 'suspecte';

export type JobSortMode = 'pertinence' | 'recent' | 'fiabilite';

export type SectorFilter =
  | 'Tous'
  | 'Informatique & Tech'
  | 'Finance, Banque & Comptabilité'
  | 'Commerce, Vente & Retail'
  | 'Marketing, Médias & Communication'
  | 'Santé, Médical & Pharmacie'
  | 'BTP, Architecture & Ingénierie'
  | 'Industrie, Énergie & Mines'
  | 'Agriculture & Agroalimentaire'
  | 'Logistique, Transport & Maritime'
  | 'Administration, Juridique & RH'
  | 'Éducation, Recherche & Formation'
  | 'ONG, Humanitaire & International'
  | 'Hôtellerie, Tourisme & Restauration'
  | 'Artisanat, Maintenance & Services';

export interface SearchCriteria {
  role: string;
  location: string;
  contract: ContractFilter;
  workMode: WorkModeFilter;
  experience: ExperienceFilter;
  keywords: string;
  region?: PlatformRegion;
  sector?: SectorFilter;
  radius?: RadiusFilter;
  postedWithin?: PostedWithinFilter;
  salaryMin?: string;
}

export interface JobListing {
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

export interface SourceLink {
  url: string;
  title: string;
}

export interface SearchResponse {
  jobs: JobListing[];
  sources: SourceLink[];
  summary: string;
  searchedAt: string;
}

export interface SavedAlert {
  id: string;
  name: string;
  criteria: SearchCriteria;
  active: boolean;
  lastCheckedAt?: string;
  lastCount?: number;
  newCount?: number;
  seenKeys: string[];
  results?: JobListing[];
  sources?: SourceLink[];
  createdAt: string;
}

export interface TrackedApplication {
  id: string;
  job: JobListing;
  status: ApplicationStatus;
  savedAt: string;
  appliedAt?: string;
  notes: string;
}

export interface CandidateProfile {
  fullName: string;
  targetTitle: string;
  location: string;
  experience: ExperienceFilter;
  skills: string;
  bio: string;
}

export type AutoCheckInterval = 'manual' | '15' | '30' | '60';

export type TrainingMode = 'Toutes' | 'En ligne' | 'Physique' | 'Hybride';

export type TrainingCostFilter = 'Toutes' | 'Gratuite' | 'Payante';

export type TrainingSortMode = 'pertinence' | 'mode' | 'pays' | 'recent';

export interface TrainingSearchCriteria {
  query: string;
  mode: TrainingMode;
  country: string;
  location: string;
  sector: SectorFilter;
  cost: TrainingCostFilter;
}

export interface TrainingListing {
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

export interface TrainingSearchResponse {
  trainings: TrainingListing[];
  sources: SourceLink[];
  summary: string;
  searchedAt: string;
}
