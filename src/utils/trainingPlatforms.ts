export interface TrainingPortal {
  id: string;
  name: string;
  region: 'International' | 'France / Europe' | 'Afrique' | 'ONU / Santé';
  mode: 'En ligne' | 'Physique & En ligne';
  buildUrl: (query: string) => string;
}

export const TRAINING_PORTALS: TrainingPortal[] = [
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
    buildUrl: (q) =>
      `https://www.onisep.fr/recherche?text=${encodeURIComponent(q)}`,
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
    buildUrl: (q) =>
      `https://www.coursera.org/search?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'edx',
    name: 'edX',
    region: 'International',
    mode: 'En ligne',
    buildUrl: (q) =>
      `https://www.edx.org/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'mit',
    name: 'MIT Open Learning',
    region: 'International',
    mode: 'Physique & En ligne',
    buildUrl: (q) =>
      `https://learn.mit.edu/search${q ? `?q=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'mslearn',
    name: 'Microsoft Learn (FR)',
    region: 'International',
    mode: 'En ligne',
    buildUrl: (q) =>
      `https://learn.microsoft.com/fr-fr/training/browse/${q ? `?terms=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'openwho',
    name: 'OpenWHO (OMS)',
    region: 'ONU / Santé',
    mode: 'En ligne',
    buildUrl: (q) =>
      `https://openwho.org/courses${q ? `?q=${encodeURIComponent(q)}` : ''}`,
  },
  {
    id: 'uncclearn',
    name: 'UN CC:Learn (ONU)',
    region: 'ONU / Santé',
    mode: 'En ligne',
    buildUrl: () => 'https://www.uncclearn.org/courses/',
  },
];
