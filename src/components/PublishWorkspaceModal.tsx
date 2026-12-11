import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  formatMoney,
  getPublishPlatforms,
  Listing,
  PublishKit,
  PublishPlatformInfo,
} from '../types';

interface PublishWorkspaceModalProps {
  listing: Listing | null;
  initialPlatformId?: string | null;
  initialBoostMode?: boolean;
  onClose: () => void;
  onConfirmPublished: (listing: Listing, platformName: string) => Promise<void>;
}

export const PublishWorkspaceModal: React.FC<PublishWorkspaceModalProps> = ({
  listing,
  initialPlatformId = null,
  initialBoostMode = false,
  onClose,
  onConfirmPublished,
}) => {
  const [selectedPlatform, setSelectedPlatform] =
    useState<PublishPlatformInfo | null>(null);
  const [boostVisibility, setBoostVisibility] = useState<boolean>(initialBoostMode);
  const [loadingKit, setLoadingKit] = useState(false);
  const [kitError, setKitError] = useState<string | null>(null);
  const [kit, setKit] = useState<PublishKit | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [markingPublished, setMarkingPublished] = useState(false);

  const platforms = listing ? getPublishPlatforms(listing.currency) : [];

  const loadKitForPlatform = async (
    targetListing: Listing,
    platformInfo: PublishPlatformInfo,
    withBoost: boolean
  ) => {
    setSelectedPlatform(platformInfo);
    setKitError(null);
    setLoadingKit(true);
    try {
      const res = await fetch('/api/ai/publish-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: targetListing.title,
          description: targetListing.description,
          price: targetListing.suggestedPrice,
          currency: targetListing.currency,
          platform: platformInfo.name,
          boostVisibility: withBoost,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Impossible de préparer l’espace de publication.');
      }
      setKit(data as PublishKit);
    } catch (err) {
      setKitError(err instanceof Error ? err.message : 'Erreur IA.');
    } finally {
      setLoadingKit(false);
    }
  };

  useEffect(() => {
    if (!listing) {
      setSelectedPlatform(null);
      setKit(null);
      return;
    }
    setBoostVisibility(initialBoostMode);
    if (initialPlatformId) {
      const found = getPublishPlatforms(listing.currency).find(
        (p) => p.id.toLowerCase() === initialPlatformId.toLowerCase()
      );
      if (found) {
        loadKitForPlatform(listing, found, initialBoostMode);
        return;
      }
    }
    setSelectedPlatform(null);
    setKit(null);
  }, [listing, initialPlatformId, initialBoostMode]);

  if (!listing) return null;

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const fullFormattedText = kit
    ? `${kit.copyTitle}\nPrix : ${formatMoney(
        listing.suggestedPrice,
        listing.currency
      )}\n\n${kit.copyBody}\n\n${kit.copyHashtags}`
    : `${listing.title} — ${formatMoney(
        listing.suggestedPrice,
        listing.currency
      )}\n\n${listing.description}`;

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: kit?.copyTitle || listing.title,
        text: fullFormattedText,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleMarkPublished = async () => {
    if (!selectedPlatform) return;
    setMarkingPublished(true);
    try {
      await onConfirmPublished(listing, selectedPlatform.name);
      onClose();
    } finally {
      setMarkingPublished(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-workspace-title"
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FAFBF9] shadow-2xl border border-[#E2E8E4]">
        {/* Sticky Top Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-[#E2E8E4] px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {selectedPlatform && (
              <button
                type="button"
                onClick={() => {
                  setSelectedPlatform(null);
                  setKit(null);
                }}
                aria-label="Choisir une autre plateforme"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E2E8E4] text-slate-700 hover:bg-slate-50 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-700 truncate">
                {selectedPlatform
                  ? `Espace de publication · ${selectedPlatform.name}`
                  : 'Espace de publication multi-plateformes'}
              </p>
              <h2
                id="publish-workspace-title"
                className="font-display text-lg font-bold text-[#0F241B] truncate"
              >
                {listing.title} · {formatMoney(listing.suggestedPrice, listing.currency)}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'espace de publication"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {!selectedPlatform ? (
            /* Step 1: Choose where to publish */
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-xl font-bold text-[#0F241B]">
                  Où voulez-vous publier maintenant ?
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Choisissez une plateforme ci-dessous : nous préparons le lien direct d’ouverture, les textes optimisés prêts à copier-coller et les instructions pas à pas.
                </p>
              </div>

              <label className="flex items-center justify-between gap-4 rounded-2xl bg-amber-50 border border-amber-200 p-4 cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <Flame className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-amber-950">
                      Activer le mode Boost Visibilité sur la plateforme choisie
                    </p>
                    <p className="text-xs text-amber-800">
                      Accroches algorithmiques, hashtags locaux et tactiques pour faire un maximum de vues dès la mise en ligne.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={boostVisibility}
                  onChange={(e) => setBoostVisibility(e.target.checked)}
                  className="w-5 h-5 accent-amber-600 rounded shrink-0"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {platforms.map((plat) => {
                  const alreadyOn =
                    listing.platform === plat.name ||
                    listing.platforms?.includes(plat.name);
                  return (
                    <button
                      key={plat.id}
                      type="button"
                      onClick={() => loadKitForPlatform(listing, plat, boostVisibility)}
                      className="text-left rounded-2xl bg-white border border-[#E2E8E4] hover:border-[#064E3B] p-4 transition-all flex items-start justify-between gap-3 group"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-[#0F241B] group-hover:text-[#064E3B]">
                            {plat.name}
                          </span>
                          {alreadyOn && (
                            <span className="text-[11px] font-semibold text-[#064E3B]">
                              · Déjà ciblée
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {plat.subtitle}
                        </p>
                      </div>
                      <ExternalLink
                        className="w-4 h-4 text-slate-400 group-hover:text-[#064E3B] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Step 2: Dedicated Platform Publish Workspace */
            <div className="space-y-5">
              {/* Primary Action Links Bar */}
              <div className="rounded-3xl bg-[#064E3B] text-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-emerald-200 font-medium">
                      Étape 1 · Ouvrez la plateforme dans un nouvel onglet, puis revenez ici copier chaque champ
                    </p>
                    <h3 className="font-display text-lg font-bold mt-0.5">
                      Publier sur {selectedPlatform.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextBoost = !boostVisibility;
                      setBoostVisibility(nextBoost);
                      loadKitForPlatform(listing, selectedPlatform, nextBoost);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                      boostVisibility
                        ? 'bg-amber-400 text-[#0F241B]'
                        : 'bg-emerald-800 text-emerald-100 hover:bg-emerald-700'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    {boostVisibility ? 'Boost Visibilité activé' : 'Booster la visibilité'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={selectedPlatform.getUrl(fullFormattedText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F241B] px-4 py-3 text-sm font-bold transition-colors flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    {selectedPlatform.actionLabel}
                  </a>

                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="min-h-[48px] rounded-xl bg-white/15 hover:bg-white/25 text-white px-4 py-3 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <Share2 className="w-4 h-4" aria-hidden="true" />
                      Partage rapide téléphone
                    </button>
                  )}
                </div>
              </div>

              {loadingKit && (
                <div className="rounded-2xl bg-white border border-[#E2E8E4] py-10 text-center space-y-3">
                  <Loader2 className="w-7 h-7 text-[#064E3B] animate-spin mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#0F241B]">
                    Préparation des textes et instructions pour {selectedPlatform.name}…
                  </p>
                </div>
              )}

              {kitError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
                  {kitError}
                </div>
              )}

              {kit && !loadingKit && (
                <>
                  {/* Copy-paste individual blocks */}
                  <div className="rounded-3xl bg-white border border-[#E2E8E4] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-base font-bold text-[#0F241B]">
                        Étape 2 · Blocs prêts à copier-coller
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleCopy('all', fullFormattedText)}
                        className="min-h-[36px] px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1.5"
                      >
                        {copiedField === 'all' ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Tout copié
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            Tout copier
                          </>
                        )}
                      </button>
                    </div>

                    {/* Title block */}
                    <div className="rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-500">
                          Titre / Accroche
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('title', kit.copyTitle)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1"
                        >
                          {copiedField === 'title' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedField === 'title' ? 'Copié' : 'Copier'}
                        </button>
                      </div>
                      <p className="text-sm font-bold text-[#0F241B]">{kit.copyTitle}</p>
                    </div>

                    {/* Body block */}
                    <div className="rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-500">
                          Description / Texte principal
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('body', kit.copyBody)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1"
                        >
                          {copiedField === 'body' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedField === 'body' ? 'Copié' : 'Copier'}
                        </button>
                      </div>
                      <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                        {kit.copyBody}
                      </p>
                    </div>

                    {/* Hashtags + First Comment */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-3.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-slate-500">
                            Hashtags / Mots-clés
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('tags', kit.copyHashtags)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1"
                          >
                            {copiedField === 'tags' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedField === 'tags' ? 'Copié' : 'Copier'}
                          </button>
                        </div>
                        <p className="text-xs text-slate-700 break-words">{kit.copyHashtags}</p>
                      </div>

                      <div className="rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-3.5">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-slate-500">
                            Message / 1er commentaire
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('comment', kit.copyFirstComment)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] inline-flex items-center gap-1"
                          >
                            {copiedField === 'comment' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedField === 'comment' ? 'Copié' : 'Copier'}
                          </button>
                        </div>
                        <p className="text-xs text-slate-700">{kit.copyFirstComment}</p>
                      </div>
                    </div>
                  </div>

                  {/* Step-by-step instructions & photo/visibility tips */}
                  <div className="rounded-3xl bg-white border border-[#E2E8E4] p-5 space-y-4">
                    <h4 className="font-display text-base font-bold text-[#0F241B]">
                      Étape 3 · Instructions à suivre sur {selectedPlatform.name}
                    </h4>

                    <ol className="space-y-2 text-sm text-slate-700">
                      {kit.steps.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-mono text-xs font-bold text-[#064E3B] mt-0.5">
                            0{idx + 1}.
                          </span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ol>

                    <div className="pt-3 border-t border-[#E2E8E4] space-y-2">
                      <p className="text-xs font-bold text-slate-700">
                        Conseils photo / présentation pour attirer les acheteurs :
                      </p>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {kit.photoVideoTips.map((tip, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-amber-600 font-bold">•</span>
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5">
                      <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="text-xs text-amber-950">
                        <strong>Astuce visibilité {selectedPlatform.name} :</strong>{' '}
                        {kit.visibilityBoostTip}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={markingPublished}
                      onClick={handleMarkPublished}
                      className="w-full min-h-[48px] rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#043927] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
                    >
                      {markingPublished ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-amber-300" aria-hidden="true" />
                      )}
                      Confirmer la publication sur {selectedPlatform.name}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
