import {useState, type FormEvent} from 'react';
import {Check} from 'lucide-react';
import type {CandidateProfile, ExperienceFilter} from '../types.ts';

interface ProfileViewProps {
  profile: CandidateProfile;
  onSaveProfile: (next: CandidateProfile) => void;
  onApplyToSearch: (profile: CandidateProfile) => void;
}

const EXPERIENCE_OPTIONS: ExperienceFilter[] = [
  'Tous',
  'Débutant / Junior',
  'Intermédiaire (2–5 ans)',
  'Confirmé / Senior (5+ ans)',
];

export default function ProfileView({
  profile,
  onSaveProfile,
  onApplyToSearch,
}: ProfileViewProps) {
  const [form, setForm] = useState<CandidateProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      fullName: form.fullName.trim(),
      targetTitle: form.targetTitle.trim(),
      location: form.location.trim(),
      experience: form.experience,
      skills: form.skills.trim(),
      bio: form.bio.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="max-w-2xl">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Votre profil de recherche
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Ces informations restent stockées uniquement sur votre appareil et servent à affiner
            l&apos;estimation de compatibilité (probabilité de réponse), pré-remplir vos recherches
            et rédiger vos messages de candidature.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Nom complet
              </label>
              <input
                id="profile-name"
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({...form, fullName: e.target.value})}
                placeholder="Ex. Marie Koné"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="profile-title"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Poste visé
              </label>
              <input
                id="profile-title"
                type="text"
                value={form.targetTitle}
                onChange={(e) => setForm({...form, targetTitle: e.target.value})}
                placeholder="Ex. Chargée marketing digital"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-location"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Ville ou pays souhaité
              </label>
              <input
                id="profile-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm({...form, location: e.target.value})}
                placeholder="Ex. Abidjan, Paris, Télétravail"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="profile-exp" className="block text-sm font-medium text-slate-700 mb-1.5">
                Niveau d&apos;expérience
              </label>
              <select
                id="profile-exp"
                value={form.experience}
                onChange={(e) =>
                  setForm({...form, experience: e.target.value as ExperienceFilter})
                }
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
              htmlFor="profile-skills"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Compétences principales
            </label>
            <input
              id="profile-skills"
              type="text"
              value={form.skills}
              onChange={(e) => setForm({...form, skills: e.target.value})}
              placeholder="Ex. Excel, SEO, relation client, JavaScript, gestion de stock"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="profile-bio" className="block text-sm font-medium text-slate-700 mb-1.5">
              Résumé de parcours (optionnel)
            </label>
            <textarea
              id="profile-bio"
              value={form.bio}
              onChange={(e) => setForm({...form, bio: e.target.value})}
              rows={5}
              placeholder="Résumez en quelques lignes vos expériences récentes, formations et ce que vous recherchez."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Enregistrer le profil
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <Check className="h-4 w-4" />
                  Profil enregistré
                </span>
              )}
            </div>

            {form.targetTitle.trim() && (
              <button
                type="button"
                onClick={() => onApplyToSearch(form)}
                className="text-sm font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
              >
                Rechercher ce poste maintenant
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
