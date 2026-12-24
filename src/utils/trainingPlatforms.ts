export interface TrainingPortal {
  id: string;
  name: string;
  region: 'ONG & Humanitaire' | 'Langues' | 'International' | 'France / Europe' | 'Afrique';
  mode: 'En ligne' | 'Physique & En ligne';
  buildUrl: (query: string) => string;
}

export const TRAINING_PORTALS: TrainingPortal[] = [
  {
    id: 'bbc-english',
    name: 'BBC Learning English',
    region: 'Langues',
    mode: 'En ligne',
    buildUrl: () => 'https://www.bbc.co.uk/learningenglish',
  },
  {
    id: 'cambridge-english',
    name: 'Cambridge English (FR)',
    region: 'Langues',
    mode: 'En ligne',
    buildUrl: () => 'https://www.cambridgeenglish.org/fr/',
  },
  {
    id: 'rfi-savoirs',
    name: 'RFI Savoirs (Français)',
    region: 'Langues',
    mode: 'En ligne',
    buildUrl: () => 'https://savoirs.rfi.fr',
  },
  {
    id: 'duolingo',
    name: 'Duolingo (40+ langues)',
    region: 'Langues',
    mode: 'En ligne',
    buildUrl: () => 'https://www.duolingo.com',
  },
  {
    id: 'cervantes',
    name: 'Instituto Cervantes (Espagnol)',
    region: 'Langues',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://www.cervantes.es',
  },
  {
    id: 'msf-academy',
    name: 'MSF Academy (Médecins Sans Frontières)',
    region: 'ONG & Humanitaire',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://academy.msf.org/fr/',
  },
  {
    id: 'msf-tembo',
    name: 'MSF Tembo',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: () => 'https://tembo.msf.org',
  },
  {
    id: 'croix-rouge',
    name: 'Croix-Rouge française',
    region: 'ONG & Humanitaire',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://www.croix-rouge.fr/formations',
  },
  {
    id: 'ifrc',
    name: 'IFRC (Croix-Rouge & Croissant-Rouge)',
    region: 'ONG & Humanitaire',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://ifrc.csod.com',
  },
  {
    id: 'bioforce',
    name: 'Institut Bioforce (Humanitaire)',
    region: 'ONG & Humanitaire',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://www.bioforce.org/formations/',
  },
  {
    id: 'unicef-agora',
    name: 'UNICEF Agora',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: () => 'https://agora.unicef.org',
  },
  {
    id: 'kaya',
    name: 'Kaya (Humanitarian Academy)',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: () => 'https://kayaconnect.org',
  },
  {
    id: 'disasterready',
    name: 'DisasterReady',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: () => 'https://www.disasterready.org',
  },
  {
    id: 'openwho',
    name: 'OpenWHO (OMS)',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: (q) => `https://openwho.org/courses${q ? `?q=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'unitar',
    name: 'UNITAR (Nations Unies)',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: () => 'https://www.unitar.org/free-and-open-courses',
  },
  {
    id: 'uncclearn',
    name: 'UN CC:Learn (ONU)',
    region: 'ONG & Humanitaire',
    mode: 'En ligne',
    buildUrl: () => 'https://www.uncclearn.org/courses/',
  },
  {
    id: 'funmooc',
    name: 'FUN-MOOC',
    region: 'France / Europe',
    mode: 'En ligne',
    buildUrl: (q) =>
      `https://www.fun-mooc.fr/fr/cours/${q ? `?query=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'cpf',
    name: 'Mon Compte Formation',
    region: 'France / Europe',
    mode: 'Physique & En ligne',
    buildUrl: (q) =>
      `https://www.moncompteformation.gouv.fr/espace-prive/html/#/formation/recherche/resultats?q=${encodeURIComponent(JSON.stringify({searchText: q || ''}))}`,
  },
  {
    id: 'openclassrooms',
    name: 'OpenClassrooms',
    region: 'France / Europe',
    mode: 'En ligne',
    buildUrl: (q) =>
      `https://openclassrooms.com/fr/courses${q ? `?search=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'cnam',
    name: 'CNAM Formation',
    region: 'France / Europe',
    mode: 'Physique & En ligne',
    buildUrl: (q) =>
      `https://formation.cnam.fr/rechercher-par-mots-cles/?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'onisep',
    name: 'Onisep',
    region: 'France / Europe',
    mode: 'Physique & En ligne',
    buildUrl: (q) => `https://www.onisep.fr/recherche?text=${encodeURIComponent(q)}`,
  },
  {
    id: 'agefop',
    name: 'AGEFOP (Côte d’Ivoire)',
    region: 'Afrique',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://agefop.ci',
  },
  {
    id: '3fpt',
    name: '3FPT (Sénégal)',
    region: 'Afrique',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://3fpt.sn',
  },
  {
    id: 'ofppt',
    name: 'OFPPT (Maroc)',
    region: 'Afrique',
    mode: 'Physique & En ligne',
    buildUrl: () => 'https://www.ofppt.ma/fr/formations',
  },
  {
    id: 'coursera',
    name: 'Coursera',
    region: 'International',
    mode: 'En ligne',
    buildUrl: (q) => `https://www.coursera.org/search?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'edx',
    name: 'edX',
    region: 'International',
    mode: 'En ligne',
    buildUrl: (q) => `https://www.edx.org/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'mit',
    name: 'MIT Open Learning',
    region: 'International',
    mode: 'Physique & En ligne',
    buildUrl: (q) => `https://learn.mit.edu/search${q ? `?q=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'mslearn',
    name: 'Microsoft Learn (FR)',
    region: 'International',
    mode: 'En ligne',
    buildUrl: (q) =>
      `https://learn.microsoft.com/fr-fr/training/browse/${q ? `?terms=${encodeURIComponent(q)}` : ''}`,
  },
];
