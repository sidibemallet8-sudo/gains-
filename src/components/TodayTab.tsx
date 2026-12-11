import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Loader2,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  CareerKit,
  CURRENCIES,
  CurrencyCode,
  DIGITAL_SKILL_PRESETS,
  formatMoney,
  GeneratedMissionDraft,
  getTodayDateKey,
  MicroMission,
} from '../types';

interface TodayTabProps {
  currency: CurrencyCode;
  skills: string[];
  digitalFocus: string;
  bioNote: string;
  missions: MicroMission[];
  onSaveSkillsProfile: (payload: {
    skills: string[];
    digitalFocus: string;
    bioNote: string;
  }) => Promise<void>;
  onSaveGeneratedMissions: (drafts: GeneratedMissionDraft[]) => Promise<void>;
  onCompleteMission: (mission: MicroMission) => Promise<void>;
  onSkipMission: (mission: MicroMission) => Promise<void>;
}

const TIME_OPTIONS = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 h' },
  { minutes: 120, label: '2 h' },
  { minutes: 180, label: '3 h+' },
];

const ASSET_OPTIONS = [
  'Téléphone & Internet',
  'Ordinateur portable',
  'WhatsApp Business / Réseaux sociaux',
  'Objets inutilisés à la maison',
  'Vélo / Mobilité douce',
  'Réseau local / Commerçants',
];

export const TodayTab: React.FC<TodayTabProps> = ({
  currency,
  skills,
  digitalFocus,
  bioNote,
  missions,
  onSaveSkillsProfile,
  onSaveGeneratedMissions,
  onCompleteMission,
  onSkipMission,
}) => {
  // Profile skills state
  const [localSkills, setLocalSkills] = useState<string[]>(skills);
  const [localFocus, setLocalFocus] = useState<string>(digitalFocus);
  const [localBio, setLocalBio] = useState<string>(bioNote);
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [profileOpen, setProfileOpen] = useState<boolean>(skills.length === 0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Mission generation state
  const [availableMinutes, setAvailableMinutes] = useState<number>(60);
  const [selectedAssets, setSelectedAssets] = useState<string[]>([
    'Téléphone & Internet',
    'WhatsApp Business / Réseaux sociaux',
  ]);
  const [customSkill, setCustomSkill] = useState('');
  const [zeroBudget, setZeroBudget] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyMissionId, setBusyMissionId] = useState<string | null>(null);

  // Career / Executive Approach Kit modal state
  const [careerModalOpen, setCareerModalOpen] = useState(false);
  const [careerLoading, setCareerLoading] = useState(false);
  const [careerError, setCareerError] = useState<string | null>(null);
  const [careerKit, setCareerKit] = useState<CareerKit | null>(null);
  const [careerTitleContext, setCareerTitleContext] = useState<string>('');

  useEffect(() => {
    setLocalSkills(skills);
    setLocalFocus(digitalFocus);
    setLocalBio(bioNote);
  }, [skills, digitalFocus, bioNote]);

  const toggleSkill = (skill: string) => {
    setLocalSkills((prev) =>
      prev.includes(skill)
        ? prev.filter((s) => s !== skill)
        : prev.length < 12
        ? [...prev, skill]
        : prev
    );
  };

  const addCustomSkillToProfile = () => {
    const trimmed = customSkillInput.trim().slice(0, 80);
    if (!trimmed) return;
    if (!localSkills.includes(trimmed) && localSkills.length < 12) {
      setLocalSkills((prev) => [...prev, trimmed]);
    }
    setCustomSkillInput('');
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setProfileSavedMsg(false);
    try {
      await onSaveSkillsProfile({
        skills: localSkills,
        digitalFocus: localFocus.trim().slice(0, 160),
        bioNote: localBio.trim().slice(0, 400),
      });
      setProfileSavedMsg(true);
      setTimeout(() => setProfileSavedMsg(false), 2500);
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleAsset = (asset: string) => {
    setSelectedAssets((prev) =>
      prev.includes(asset) ? prev.filter((a) => a !== asset) : [...prev, asset]
    );
  };

  const handleGenerateMissions = async () => {
    setError(null);
    setLoading(true);
    try {
      // Auto-save profile if modified
      await onSaveSkillsProfile({
        skills: localSkills,
        digitalFocus: localFocus.trim().slice(0, 160),
        bioNote: localBio.trim().slice(0, 400),
      });

      const res = await fetch('/api/ai/missions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          availableMinutes,
          assets: selectedAssets,
          skills: localSkills,
          digitalFocus: localFocus,
          bioNote: localBio,
          zeroBudget,
          currency,
          customSkill,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Impossible de générer les micro-services.');
      }
      const drafts = (data.missions || []) as GeneratedMissionDraft[];
      if (drafts.length === 0) {
        throw new Error('Aucun micro-service généré. Réessayez.');
      }
      await onSaveGeneratedMissions(drafts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la génération IA.'
      );
    } finally {
      setLoading(false);
    }
  };

  const openCareerKit = async (missionTitle?: string) => {
    setCareerModalOpen(true);
    setCareerTitleContext(missionTitle || localFocus || 'Services digitaux & prospection');
    setCareerError(null);
    setCareerLoading(true);
    try {
      const res = await fetch('/api/ai/career-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skills: localSkills,
          digitalFocus: localFocus,
          bioNote: localBio,
          missionTitle,
          currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors de la création de la démarche.');
      }
      setCareerKit(data as CareerKit);
    } catch (err) {
      setCareerError(err instanceof Error ? err.message : 'Erreur IA.');
    } finally {
      setCareerLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const todayKey = getTodayDateKey();
  const todayMissions = missions.filter((m) => m.dateKey === todayKey);
  const activeMissions = todayMissions.filter((m) => m.status === 'active');
  const completedToday = todayMissions.filter((m) => m.status === 'completed');

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-amber-700">
            Micro-services & actions du jour · {CURRENCIES[currency].region} ({CURRENCIES[currency].label})
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#0F241B]">
            Aujourd’hui
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-slate-600">
            {activeMissions.length} actif{activeMissions.length > 1 ? 's' : ''} · {completedToday.length} validé
            {completedToday.length > 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={() => openCareerKit()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-950 hover:bg-amber-100 transition-colors inline-flex items-center gap-1.5"
          >
            <Briefcase className="w-4 h-4 text-amber-700" aria-hidden="true" />
            Profil & démarche dirigeant
          </button>
        </div>
      </div>

      {/* Skills & Digital Profile Card (Ensures AI never suggests random missions) */}
      <section className="rounded-3xl bg-white border border-[#E2E8E4] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#064E3B] shrink-0">
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F241B]">
                Ce que je sais faire · Mon profil micro-services
              </h2>
              <p className="text-xs text-slate-500">
                {localSkills.length > 0
                  ? `${localSkills.length} compétence${localSkills.length > 1 ? 's' : ''} active${localSkills.length > 1 ? 's' : ''}${localFocus ? ` · Cap : ${localFocus}` : ''}`
                  : 'Sélectionnez vos compétences pour recevoir des micro-services adaptés à votre profil'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] hover:bg-emerald-50 transition-colors"
          >
            {profileOpen ? 'Masquer mon profil' : 'Modifier mes compétences'}
          </button>
        </div>

        {profileOpen && (
          <div className="mt-5 pt-5 border-t border-[#E2E8E4] space-y-5">
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2.5">
                Compétences & services digitaux ou locaux que vous pouvez proposer
              </p>
              <div className="flex flex-wrap gap-2">
                {DIGITAL_SKILL_PRESETS.map((skill) => {
                  const active = localSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                        active
                          ? 'bg-[#064E3B] text-white'
                          : 'bg-[#FAFBF9] border border-[#E2E8E4] text-slate-700 hover:border-emerald-300'
                      }`}
                    >
                      {skill}
                    </button>
                  );
                })}
                {localSkills
                  .filter((s) => !(DIGITAL_SKILL_PRESETS as readonly string[]).includes(s))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      onClick={() => toggleSkill(custom)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#064E3B] text-white"
                    >
                      {custom} ×
                    </button>
                  ))}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={customSkillInput}
                  onChange={(e) => setCustomSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomSkillToProfile();
                    }
                  }}
                  placeholder="Ajouter une autre compétence (ex. Excel, traduction, coiffure…)"
                  className="flex-1 min-h-[42px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 text-sm text-[#0F241B] focus:border-[#064E3B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCustomSkillToProfile}
                  className="min-h-[42px] px-4 rounded-xl border border-[#E2E8E4] bg-white text-xs font-semibold text-[#064E3B] hover:bg-emerald-50"
                >
                  Ajouter
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="digital-focus"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Poste ou service que vous voulez développer
                </label>
                <input
                  id="digital-focus"
                  type="text"
                  maxLength={160}
                  value={localFocus}
                  onChange={(e) => setLocalFocus(e.target.value)}
                  placeholder="Ex. Agent commercial B2B, closer WhatsApp, monteur TikTok…"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 text-sm text-[#0F241B] focus:border-[#064E3B] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bio-note"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Ce que vous savez et pouvez faire concrètement
                </label>
                <input
                  id="bio-note"
                  type="text"
                  maxLength={400}
                  value={localBio}
                  onChange={(e) => setLocalBio(e.target.value)}
                  placeholder="Ex. Je sais convaincre par message, gérer une page Facebook et faire des visuels Canva"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 text-sm text-[#0F241B] focus:border-[#064E3B] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => openCareerKit()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition-colors inline-flex items-center gap-2"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                Générer mon profil pro & comment parler aux dirigeants
              </button>

              <div className="flex items-center gap-3">
                {profileSavedMsg && (
                  <span className="text-xs font-semibold text-[#064E3B]">
                    Profil sauvegardé
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={handleSaveProfile}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043927] disabled:opacity-60 transition-colors"
                >
                  {savingProfile ? 'Sauvegarde…' : 'Enregistrer mon profil'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Responsive 2-column layout on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration panel */}
        <section className="lg:col-span-5 rounded-3xl bg-white border border-[#E2E8E4] p-5 sm:p-6 space-y-6">
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#0F241B] mb-3">
              <Clock className="w-4 h-4 text-[#064E3B]" aria-hidden="true" />
              Temps disponible aujourd’hui
            </label>
            <div className="grid grid-cols-5 gap-1.5 bg-[#FAFBF9] p-1.5 rounded-2xl border border-[#E2E8E4]">
              {TIME_OPTIONS.map((opt) => (
                <button
                  key={opt.minutes}
                  type="button"
                  onClick={() => setAvailableMinutes(opt.minutes)}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    availableMinutes === opt.minutes
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0F241B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-[#0F241B] mb-3">
              Outils & ressources sous la main
            </p>
            <div className="flex flex-wrap gap-2">
              {ASSET_OPTIONS.map((asset) => {
                const selected = selectedAssets.includes(asset);
                return (
                  <button
                    key={asset}
                    type="button"
                    onClick={() => toggleAsset(asset)}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-left ${
                      selected
                        ? 'bg-emerald-50 border border-[#064E3B] text-[#064E3B]'
                        : 'bg-[#FAFBF9] border border-[#E2E8E4] text-slate-600 hover:border-emerald-300'
                    }`}
                  >
                    {asset}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-skill"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Objectif précis du jour (optionnel)
            </label>
            <input
              id="custom-skill"
              type="text"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              placeholder="Ex. Trouver un client e-commerce, démarcher 5 boutiques…"
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 text-sm text-[#0F241B] placeholder:text-slate-400 focus:border-[#064E3B] focus:outline-none"
            />
          </div>

          {/* Zero Budget Toggle */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#0F241B]">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>Zéro frais / Sans budget</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Interdit carburant, achats de stock ou avance d’argent. Uniquement des services et actions sans aucune dépense.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={zeroBudget}
                aria-label="Activer le mode Zéro frais / Sans budget"
                onClick={() => setZeroBudget((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  zeroBudget ? 'bg-[#064E3B]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    zeroBudget ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerateMissions}
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl bg-[#064E3B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Préparation selon vos compétences…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
                Proposer des micro-services adaptés
              </>
            )}
          </button>
        </section>

        {/* Right: Generated Missions Feed */}
        <section className="lg:col-span-7 space-y-4">
          {todayMissions.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#E2E8E4] p-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 flex items-center justify-center text-[#064E3B]">
                <Briefcase className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#0F241B]">
                Des micro-services basés sur ce que vous savez faire
              </h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Renseignez vos compétences au-dessus, puis générez des micro-services concrets avec étapes d’exécution, messages de prospection et démarche pour convaincre les dirigeants.
              </p>
            </div>
          ) : (
            todayMissions.map((mission) => {
              const isCompleted = mission.status === 'completed';
              const isSkipped = mission.status === 'skipped';
              const isBusy = busyMissionId === mission.id;

              return (
                <article
                  key={mission.id}
                  className={`rounded-3xl border bg-white p-5 sm:p-6 transition-opacity ${
                    isSkipped
                      ? 'border-[#E2E8E4] opacity-60'
                      : isCompleted
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : 'border-[#E2E8E4]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">
                        {mission.category} · {mission.durationMinutes} min ·{' '}
                        {mission.zeroBudget ? 'Zéro frais garanti' : 'Budget libre'}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#0F241B]">
                        {mission.title}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-medium text-slate-500">Gain estimé</p>
                      <p className="font-mono tabular-nums text-xl font-bold text-[#064E3B]">
                        +{formatMoney(mission.estimatedGain, mission.currency)}
                      </p>
                    </div>
                  </div>

                  <ol className="mt-4 space-y-2 text-sm text-slate-700">
                    {mission.steps.map((stepText, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono text-xs font-semibold text-amber-700 mt-0.5">
                          0{idx + 1}.
                        </span>
                        <span>{stepText}</span>
                      </li>
                    ))}
                  </ol>

                  {/* Ready-to-copy outreach message */}
                  <div className="mt-4 rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-slate-600">
                        Message prêt à copier (prospect / client)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(mission.id, mission.copyMessage)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] hover:border-emerald-400 transition-colors"
                      >
                        {copiedId === mission.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Copié
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            Copier
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {mission.copyMessage}
                    </p>
                  </div>

                  {/* Action footer */}
                  <div className="mt-4 pt-4 border-t border-[#E2E8E4] flex flex-wrap items-center justify-between gap-2.5">
                    {mission.status === 'active' ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCareerKit(mission.title)}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-950 hover:bg-amber-100 transition-colors inline-flex items-center gap-1.5"
                          >
                            <Compass className="w-4 h-4 text-amber-700" aria-hidden="true" />
                            Préparer profil & démarche
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyMissionId(mission.id);
                              try {
                                await onSkipMission(mission);
                              } finally {
                                setBusyMissionId(null);
                              }
                            }}
                            className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E8E4] text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            Passer
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyMissionId(mission.id);
                            try {
                              await onCompleteMission(mission);
                            } finally {
                              setBusyMissionId(null);
                            }
                          }}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#064E3B] text-xs font-semibold text-white hover:bg-[#043927] transition-colors inline-flex items-center gap-2"
                        >
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-amber-300" aria-hidden="true" />
                          )}
                          Encaisser {formatMoney(mission.estimatedGain, mission.currency)}
                        </button>
                      </>
                    ) : (
                      <p className="text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        {isCompleted
                          ? `Gain validé et ajouté à Mes Gains (+${formatMoney(
                              mission.estimatedGain,
                              mission.currency
                            )})`
                          : 'Mission ignorée'}
                      </p>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>

      {/* Career & Executive Approach Kit Modal */}
      {careerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="career-kit-title"
        >
          <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl border border-[#E2E8E4] space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E2E8E4]">
              <div>
                <p className="text-xs font-semibold text-amber-700">
                  Plan d’action & positionnement professionnel
                </p>
                <h2 id="career-kit-title" className="font-display text-xl font-bold text-[#0F241B]">
                  {careerTitleContext}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCareerModalOpen(false)}
                aria-label="Fermer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {careerLoading && (
              <div className="py-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-[#064E3B] animate-spin mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#0F241B]">
                  Préparation de votre profil, démarche et script dirigeant…
                </p>
              </div>
            )}

            {careerError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
                {careerError}
              </div>
            )}

            {careerKit && !careerLoading && (
              <div className="space-y-5">
                {/* Headline & Bio */}
                <div className="rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#064E3B]">
                      1. Profil professionnel prêt à copier (WhatsApp Business / LinkedIn)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'career_bio',
                          `${careerKit.profileHeadline}\n\n${careerKit.readyBio}`
                        )
                      }
                      className="min-h-[34px] px-3 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1.5"
                    >
                      {copiedId === 'career_bio' ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copier
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm font-bold text-[#0F241B]">
                    {careerKit.profileHeadline}
                  </p>
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {careerKit.readyBio}
                  </p>
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    <strong>Offre conseillée :</strong> {careerKit.serviceOffer}
                  </p>
                </div>

                {/* Roadmap steps */}
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-[#0F241B]">
                    2. Démarche à suivre étape par étape
                  </h3>
                  <ol className="space-y-2 text-sm text-slate-700">
                    {careerKit.roadmapSteps.map((st, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl bg-[#FAFBF9] border border-[#E2E8E4] px-3.5 py-2.5 flex items-start gap-2.5"
                      >
                        <span className="font-mono text-xs font-bold text-[#064E3B] mt-0.5">
                          0{idx + 1}.
                        </span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Executive Outreach Script */}
                <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#064E3B] inline-flex items-center gap-1.5">
                      <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                      3. Comment parler aux dirigeants / décideurs (Script)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('career_exec', careerKit.executiveScript)}
                      className="min-h-[34px] px-3 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1.5"
                    >
                      {copiedId === 'career_exec' ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copier
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-[#0F241B] whitespace-pre-line leading-relaxed">
                    {careerKit.executiveScript}
                  </p>
                </div>

                {/* Tips & objections */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-[#0F241B]">
                    4. Conseils clés pour convaincre et décrocher le contrat
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    {careerKit.objectionTips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-600 font-bold">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
