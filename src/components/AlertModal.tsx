import {useEffect, useState, type FormEvent} from 'react';
import {X} from 'lucide-react';
import type {
  ContractFilter,
  ExperienceFilter,
  SavedAlert,
  SearchCriteria,
  WorkModeFilter,
} from '../types.ts';

interface AlertModalProps {
  open: boolean;
  initialAlert?: SavedAlert | null;
  defaultCriteria?: SearchCriteria;
  onClose: () => void;
  onSave: (name: string, criteria: SearchCriteria, existingId?: string) => void;
}

const CONTRACT_OPTIONS: ContractFilter[] = [
  'Tous',
  'CDI',
  'CDD',
  'Stage',
  'Alternance',
  'Freelance',
  'Temps partiel',
];

const WORK_MODE_OPTIONS: WorkModeFilter[] = ['Tous', 'Télétravail', 'Hybride', 'Sur site'];

const EXPERIENCE_OPTIONS: ExperienceFilter[] = [
  'Tous',
  'Débutant / Junior',
  'Intermédiaire (2–5 ans)',
  'Confirmé / Senior (5+ ans)',
];

export default function AlertModal({
  open,
  initialAlert,
  defaultCriteria,
  onClose,
  onSave,
}: AlertModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [contract, setContract] = useState<ContractFilter>('Tous');
  const [workMode, setWorkMode] = useState<WorkModeFilter>('Tous');
  const [experience, setExperience] = useState<ExperienceFilter>('Tous');
  const [keywords, setKeywords] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (initialAlert) {
      setName(initialAlert.name);
      setRole(initialAlert.criteria.role);
      setLocation(initialAlert.criteria.location);
      setContract(initialAlert.criteria.contract);
      setWorkMode(initialAlert.criteria.workMode);
      setExperience(initialAlert.criteria.experience);
      setKeywords(initialAlert.criteria.keywords);
    } else {
      const base = defaultCriteria ?? {
        role: '',
        location: '',
        contract: 'Tous' as ContractFilter,
        workMode: 'Tous' as WorkModeFilter,
        experience: 'Tous' as ExperienceFilter,
        keywords: '',
      };
      setName(base.role ? `${base.role}${base.location ? ` · ${base.location}` : ''}` : '');
      setRole(base.role);
      setLocation(base.location);
      setContract(base.contract);
      setWorkMode(base.workMode);
      setExperience(base.experience);
      setKeywords(base.keywords);
    }
  }, [open, initialAlert, defaultCriteria]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedRole = role.trim();
    const trimmedKeywords = keywords.trim();
    if (!trimmedRole && !trimmedKeywords) {
      setFormError('Indiquez au moins un intitulé de poste ou des mots-clés.');
      return;
    }
    const cleanName =
      name.trim() ||
      `${trimmedRole || trimmedKeywords}${location.trim() ? ` · ${location.trim()}` : ''}`;

    onSave(
      cleanName,
      {
        role: trimmedRole,
        location: location.trim(),
        contract,
        workMode,
        experience,
        keywords: trimmedKeywords,
      },
      initialAlert?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            id="alert-modal-title"
            className="font-display text-lg font-semibold text-slate-900"
          >
            {initialAlert ? 'Modifier l’alerte' : 'Nouvelle alerte automatique'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 -mr-1.5 text-slate-400 hover:text-slate-900 rounded-md cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="alert-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nom de l&apos;alerte
            </label>
            <input
              id="alert-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Développeur web · Abidjan"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="alert-role" className="block text-sm font-medium text-slate-700 mb-1.5">
                Poste recherché
              </label>
              <input
                id="alert-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Ex. Comptable, Développeur..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="alert-location"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Ville ou pays
              </label>
              <input
                id="alert-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex. Paris, Abidjan, Dakar, Remote"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="alert-contract"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Contrat
              </label>
              <select
                id="alert-contract"
                value={contract}
                onChange={(e) => setContract(e.target.value as ContractFilter)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 bg-white"
              >
                {CONTRACT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="alert-workmode"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Mode
              </label>
              <select
                id="alert-workmode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkModeFilter)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 bg-white"
              >
                {WORK_MODE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="alert-exp" className="block text-sm font-medium text-slate-700 mb-1.5">
                Expérience
              </label>
              <select
                id="alert-exp"
                value={experience}
                onChange={(e) => setExperience(e.target.value as ExperienceFilter)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 bg-white"
              >
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="alert-keywords"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Mots-clés ou compétences (optionnel)
            </label>
            <input
              id="alert-keywords"
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="Ex. React, Excel, gestion de projet, bilingue"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {initialAlert ? 'Enregistrer' : 'Créer l’alerte'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
