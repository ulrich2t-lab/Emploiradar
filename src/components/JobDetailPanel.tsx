import {useEffect, useState} from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  X,
} from 'lucide-react';
import type {CandidateProfile, JobListing} from '../types.ts';
import type {AcceptanceAssessment, TrustAssessment} from '../utils/jobAnalysis.ts';
import {getSafeExternalUrl} from '../utils/storage.ts';

interface JobDetailPanelProps {
  job: JobListing | null;
  isSaved: boolean;
  profile: CandidateProfile;
  trust?: TrustAssessment;
  acceptance?: AcceptanceAssessment;
  onClose: () => void;
  onToggleSave: (job: JobListing) => void;
  onOpenProfile: () => void;
}

export default function JobDetailPanel({
  job,
  isSaved,
  profile,
  trust,
  acceptance,
  onClose,
  onToggleSave,
  onOpenProfile,
}: JobDetailPanelProps) {
  const [tone, setTone] = useState<'professionnel' | 'direct et concis' | 'enthousiaste'>(
    'professionnel',
  );
  const [draft, setDraft] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft('');
    setError(null);
    setCopied(false);
  }, [job?.id]);

  if (!job) return null;

  const safeUrl = getSafeExternalUrl(job.url);

  const handleGenerateLetter = async () => {
    setGenerating(true);
    setError(null);
    setCopied(false);
    try {
      const response = await fetch('/api/jobs/cover-letter', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          jobTitle: job.title,
          company: job.company,
          location: job.location,
          jobSummary: job.summary,
          requirements: job.requirements,
          candidateName: profile.fullName,
          candidateTitle: profile.targetTitle,
          candidateSkills: profile.skills,
          candidateBio: profile.bio,
          tone,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Impossible de rédiger le message.');
      }
      setDraft(data.letter ?? '');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Une erreur est survenue pendant la rédaction.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const metaParts = [
    job.company,
    job.location,
    job.contract !== 'Non précisé' ? job.contract : '',
    job.workMode !== 'Non précisé' ? job.workMode : '',
    job.postedDate ? `Publiée : ${job.postedDate}` : '',
    job.deadline ? `Limite : ${job.deadline}` : '',
    job.recruitmentStatus ?? '',
  ].filter(Boolean);

  return (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            {job.source}
            {job.salary ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{job.salary}</span>
              </>
            ) : null}
          </p>
          <h2 className="font-display text-xl font-semibold text-slate-900 leading-snug">
            {job.title}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {metaParts.join(' · ')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 -mr-2 -mt-1 text-slate-400 hover:text-slate-900 rounded-md transition-colors cursor-pointer shrink-0"
          aria-label="Fermer le détail de l'offre"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-3">
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Voir l&apos;offre originale
            <ExternalLink className="h-4 w-4" />
          </a>
        ) : (
          <span className="text-sm text-slate-500">Lien direct non disponible</span>
        )}
        <button
          type="button"
          onClick={() => onToggleSave(job)}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isSaved
              ? 'bg-white text-blue-700 border-blue-200 hover:bg-blue-50'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="h-4 w-4" />
              Enregistrée
            </>
          ) : (
            <>
              <Bookmark className="h-4 w-4" />
              Sauvegarder
            </>
          )}
        </button>
      </div>

      <div className="p-6 space-y-6 overflow-y-auto">
        <section>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Résumé du poste</h3>
          <p className="text-sm text-slate-600 leading-relaxed">{job.summary}</p>
        </section>

        {job.requirements.length > 0 && (
          <section className="pt-5 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Compétences et prérequis repérés
            </h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {job.requirements.map((req, i) => (
                <li key={`${job.id}-req-${i}`} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="text-slate-400 select-none" aria-hidden="true">
                    —
                  </span>
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {acceptance && (
          <section className="pt-5 border-t border-slate-100">
            <div className="flex items-baseline justify-between gap-3 mb-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Estimation de compatibilité
              </h3>
              <span
                className={`text-xs font-semibold ${
                  acceptance.tier === 'elevee'
                    ? 'text-emerald-700'
                    : acceptance.tier === 'moyenne'
                      ? 'text-blue-700'
                      : 'text-slate-600'
                }`}
              >
                Probabilité : {acceptance.label}
              </span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
              {acceptance.reasons.map((reason, i) => (
                <li key={`acc-${i}`} className="flex items-start gap-2">
                  <span className="text-slate-400 select-none" aria-hidden="true">
                    ·
                  </span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {trust && (
          <section className="pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                {trust.level === 'fiable' ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                ) : trust.level === 'suspecte' ? (
                  <ShieldAlert className="h-4 w-4 text-red-700" />
                ) : (
                  <ShieldQuestion className="h-4 w-4 text-amber-700" />
                )}
                Vérification anti-arnaques
              </h3>
              <span
                className={`text-xs font-semibold ${
                  trust.level === 'fiable'
                    ? 'text-emerald-700'
                    : trust.level === 'suspecte'
                      ? 'text-red-700'
                      : 'text-amber-700'
                }`}
              >
                {trust.label}
              </span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
              {trust.reasons.map((reason, i) => (
                <li key={`trust-${i}`} className="flex items-start gap-2">
                  <span className="text-slate-400 select-none" aria-hidden="true">
                    ·
                  </span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-[11px] text-slate-500">
              Ne versez jamais d&apos;argent ni de pièce d&apos;identité avant un entretien officiel.
            </p>
          </section>
        )}

        <section className="pt-5 border-t border-slate-200">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-500" />
              Message de candidature
            </h3>
            {!profile.skills && !profile.bio && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
              >
                Compléter mon profil
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed mb-4">
            Préparez un message court adapté à ce poste à partir de votre profil local.
          </p>

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
              role="group"
              aria-label="Ton du message"
            >
              {(
                [
                  {id: 'professionnel', label: 'Professionnel'},
                  {id: 'direct et concis', label: 'Direct'},
                  {id: 'enthousiaste', label: 'Enthousiaste'},
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTone(option.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tone === option.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGenerateLetter}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:border-slate-400 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Rédaction en cours…
                </>
              ) : draft ? (
                'Régénérer'
              ) : (
                'Rédiger un message'
              )}
            </button>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 mb-3">
              {error}
            </p>
          )}

          {draft && (
            <div className="space-y-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={9}
                aria-label="Message de candidature généré"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 leading-relaxed focus:bg-white"
              />
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 bg-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      Copié
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copier le texte
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
