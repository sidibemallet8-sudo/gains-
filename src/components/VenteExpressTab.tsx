import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Flame,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AdEstimateResult,
  BoostProposal,
  CURRENCIES,
  CurrencyCode,
  formatMoney,
  getPublishPlatforms,
  Listing,
  ListingStatus,
  SalesStrategy,
} from '../types';
import { PublishWorkspaceModal } from './PublishWorkspaceModal';

interface VenteExpressTabProps {
  currency: CurrencyCode;
  listings: Listing[];
  onCreateListing: (payload: {
    title: string;
    description: string;
    suggestedPrice: number;
    currency: CurrencyCode;
    platform: string;
    platforms: string[];
    strategySummary?: string;
    status: 'brouillon' | 'publiee';
    hasPhoto: boolean;
  }) => Promise<Listing>;
  onUpdateListing: (
    listing: Listing,
    patch: Partial<
      Pick<
        Listing,
        | 'title'
        | 'description'
        | 'suggestedPrice'
        | 'platform'
        | 'platforms'
        | 'strategySummary'
        | 'status'
        | 'boostApplied'
        | 'publishedAtMs'
      >
    >,
    logSaleAsGain?: boolean
  ) => Promise<void>;
  onDeleteListing: (listing: Listing) => Promise<void>;
}

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Impossible de traiter la photo.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve({ base64: dataUrl, mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('Image non reconnue.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(file);
  });
}

export const VenteExpressTab: React.FC<VenteExpressTabProps> = ({
  currency,
  listings,
  onCreateListing,
  onUpdateListing,
  onDeleteListing,
}) => {
  const [inputMode, setInputMode] = useState<'text' | 'photo'>('photo');
  const [itemText, setItemText] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>('image/jpeg');
  const [includeStrategyOnEstimate, setIncludeStrategyOnEstimate] = useState<boolean>(false);

  const [estimating, setEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdEstimateResult | null>(null);

  const availablePlatforms = getPublishPlatforms(currency).map((p) => p.name);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    CURRENCIES[currency].platforms[0],
  ]);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedPrice, setEditedPrice] = useState<number>(0);
  const [editedDescription, setEditedDescription] = useState('');
  const [draftStrategy, setDraftStrategy] = useState<SalesStrategy | null>(null);
  const [loadingDraftStrategy, setLoadingDraftStrategy] = useState(false);
  const [saving, setSaving] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [boostLoadingId, setBoostLoadingId] = useState<string | null>(null);
  const [boostProposals, setBoostProposals] = useState<Record<string, BoostProposal>>({});
  const [boostError, setBoostError] = useState<string | null>(null);
  const [strategyLoadingId, setStrategyLoadingId] = useState<string | null>(null);
  const [listingStrategies, setListingStrategies] = useState<Record<string, SalesStrategy>>({});

  // Publish Workspace modal state
  const [publishTargetListing, setPublishTargetListing] = useState<Listing | null>(null);
  const [publishInitialPlatform, setPublishInitialPlatform] = useState<string | null>(null);
  const [publishInitialBoost, setPublishInitialBoost] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleDraftPlatform = (name: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(name)
        ? prev.length > 1
          ? prev.filter((p) => p !== name)
          : prev
        : prev.length < 8
        ? [...prev, name]
        : prev
    );
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEstimateError(null);
    try {
      const compressed = await compressImageToBase64(file);
      setPhotoPreview(compressed.base64);
      setPhotoMime(compressed.mimeType);
    } catch (err) {
      setEstimateError(err instanceof Error ? err.message : 'Erreur photo.');
    }
  };

  const handleEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inputMode === 'text' && !itemText.trim()) return;
    if (inputMode === 'photo' && !photoPreview) return;

    setEstimateError(null);
    setEstimating(true);
    try {
      const res = await fetch('/api/ai/estimate-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemText: itemText.trim() || undefined,
          imageBase64: inputMode === 'photo' ? photoPreview : undefined,
          imageMimeType: inputMode === 'photo' ? photoMime : undefined,
          currency,
          includeStrategy: includeStrategyOnEstimate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erreur d'estimation.");
      }
      const result = data as AdEstimateResult;
      setDraft(result);
      setEditedTitle(result.title);
      setEditedPrice(result.suggestedPrice);
      setEditedDescription(result.description);
      setDraftStrategy(result.strategy || null);
      const primary = result.recommendedPlatform || availablePlatforms[0];
      setSelectedPlatforms([primary]);
    } catch (err) {
      setEstimateError(err instanceof Error ? err.message : 'Erreur IA.');
    } finally {
      setEstimating(false);
    }
  };

  const handleGenerateDraftStrategy = async () => {
    if (!editedTitle.trim()) return;
    setLoadingDraftStrategy(true);
    try {
      const res = await fetch('/api/ai/sales-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editedTitle,
          description: editedDescription,
          price: editedPrice,
          currency,
          platform: selectedPlatforms[0] || availablePlatforms[0],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur stratégie.');
      setDraftStrategy(data as SalesStrategy);
    } catch (err) {
      setEstimateError(err instanceof Error ? err.message : 'Erreur stratégie.');
    } finally {
      setLoadingDraftStrategy(false);
    }
  };

  const handleSaveAndMaybePublish = async (
    targetStatus: 'brouillon' | 'publiee',
    openPublishWorkspace = false
  ) => {
    if (!editedTitle.trim() || editedPrice <= 0) return;
    setSaving(true);
    try {
      const created = await onCreateListing({
        title: editedTitle.trim().slice(0, 140),
        description: editedDescription.trim().slice(0, 1500),
        suggestedPrice: Number(editedPrice),
        currency,
        platform: selectedPlatforms[0] || availablePlatforms[0],
        platforms: selectedPlatforms,
        strategySummary: draftStrategy?.summaryText
          ? draftStrategy.summaryText.slice(0, 1900)
          : undefined,
        status: targetStatus,
        hasPhoto: inputMode === 'photo' && Boolean(photoPreview),
      });
      setDraft(null);
      setDraftStrategy(null);
      setItemText('');
      setPhotoPreview(null);
      if (openPublishWorkspace) {
        setPublishInitialPlatform(null);
        setPublishInitialBoost(false);
        setPublishTargetListing(created);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateListingStrategy = async (listing: Listing) => {
    setStrategyLoadingId(listing.id);
    try {
      const res = await fetch('/api/ai/sales-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: listing.title,
          description: listing.description,
          price: listing.suggestedPrice,
          currency: listing.currency,
          platform: listing.platform,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur stratégie.');
      const strat = data as SalesStrategy;
      setListingStrategies((prev) => ({ ...prev, [listing.id]: strat }));
      if (listing.status !== 'vendue') {
        await onUpdateListing(listing, {
          strategySummary: strat.summaryText.slice(0, 1900),
        });
      }
    } catch (err) {
      setBoostError(err instanceof Error ? err.message : 'Erreur stratégie.');
    } finally {
      setStrategyLoadingId(null);
    }
  };

  const handleRequestBoost = async (
    listing: Listing,
    targetPlatform?: string,
    applyPriceDrop = true
  ) => {
    setBoostError(null);
    setBoostLoadingId(listing.id);
    try {
      const res = await fetch('/api/ai/boost-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: listing.title,
          description: listing.description,
          currentPrice: listing.suggestedPrice,
          currency: listing.currency,
          platform: targetPlatform || listing.platform,
          applyPriceDrop,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erreur lors du boost IA.');
      }
      setBoostProposals((prev) => ({ ...prev, [listing.id]: data as BoostProposal }));
    } catch (err) {
      setBoostError(err instanceof Error ? err.message : 'Erreur boost.');
    } finally {
      setBoostLoadingId(null);
    }
  };

  const handleApplyBoost = async (listing: Listing, proposal: BoostProposal) => {
    await onUpdateListing(listing, {
      title: proposal.boostedTitle,
      description: proposal.boostedDescription,
      suggestedPrice: proposal.newPrice,
      boostApplied: true,
      publishedAtMs: listing.publishedAtMs > 0 ? Date.now() : 0,
    });
    setBoostProposals((prev) => {
      const copy = { ...prev };
      delete copy[listing.id];
      return copy;
    });
  };

  const handleConfirmPublishedOnPlatform = async (
    listing: Listing,
    platformName: string
  ) => {
    const existingPlats = listing.platforms?.length
      ? listing.platforms
      : [listing.platform];
    const nextPlatforms = Array.from(new Set([...existingPlats, platformName])).slice(0, 8);
    await onUpdateListing(listing, {
      status: 'publiee',
      platform: listing.platform || platformName,
      platforms: nextPlatforms,
      publishedAtMs: listing.publishedAtMs > 0 ? listing.publishedAtMs : Date.now(),
    });
  };

  const handleCopyListing = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredListings =
    statusFilter === 'all'
      ? listings
      : listings.filter((l) => l.status === statusFilter);

  const now = Date.now();

  const statusLabel: Record<ListingStatus, string> = {
    brouillon: 'Brouillon',
    publiee: 'Publiée',
    vendue: 'Vendue',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-amber-700">
            Photo ou texte · Publication guidée sur WhatsApp, Facebook, TikTok, YouTube & sites locaux
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#0F241B]">
            Vente Express
          </h1>
        </div>
        <p className="text-sm text-slate-600">
          {listings.filter((l) => l.status === 'publiee').length} publiée
          {listings.filter((l) => l.status === 'publiee').length > 1 ? 's' : ''} ·{' '}
          {listings.filter((l) => l.status === 'vendue').length} vendue
          {listings.filter((l) => l.status === 'vendue').length > 1 ? 's' : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create listing by photo or text */}
        <section className="lg:col-span-5 rounded-3xl bg-white border border-[#E2E8E4] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#0F241B]">
              Nouveau produit à vendre
            </h2>
            <div className="flex items-center gap-1 bg-[#FAFBF9] p-1 rounded-xl border border-[#E2E8E4]">
              <button
                type="button"
                onClick={() => setInputMode('photo')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  inputMode === 'photo'
                    ? 'bg-[#064E3B] text-white'
                    : 'text-slate-600 hover:text-[#0F241B]'
                }`}
              >
                Par photo
              </button>
              <button
                type="button"
                onClick={() => setInputMode('text')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  inputMode === 'text'
                    ? 'bg-[#064E3B] text-white'
                    : 'text-slate-600 hover:text-[#0F241B]'
                }`}
              >
                Par texte
              </button>
            </div>
          </div>

          <form onSubmit={handleEstimate} className="space-y-4">
            {inputMode === 'photo' && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[140px] rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 transition-colors flex flex-col items-center justify-center p-4 gap-2"
                >
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Aperçu du produit"
                      referrerPolicy="no-referrer"
                      className="max-h-44 rounded-xl object-contain"
                    />
                  ) : (
                    <>
                      <Camera className="w-7 h-7 text-[#064E3B]" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[#064E3B]">
                        Prendre une photo (chaussures, téléphone, sac…)
                      </span>
                      <span className="text-xs text-slate-500">
                        Prix conseillé + description vendeuse générés automatiquement
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="vente-item-text"
                className="block text-xs font-semibold text-slate-600 mb-1.5"
              >
                {inputMode === 'photo'
                  ? 'Détails utiles (pointure, état, marque…)'
                  : 'Décrivez le produit à vendre'}
              </label>
              <textarea
                id="vente-item-text"
                rows={3}
                value={itemText}
                onChange={(e) => setItemText(e.target.value)}
                placeholder="Ex. Paire de chaussures cuir taille 42, portées 2 fois, boîte incluse"
                className="w-full rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] p-3.5 text-sm text-[#0F241B] placeholder:text-slate-400 focus:border-[#064E3B] focus:outline-none"
              />
            </div>

            {/* Optional Sales Strategy checkbox */}
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeStrategyOnEstimate}
                onChange={(e) => setIncludeStrategyOnEstimate(e.target.checked)}
                className="w-4 h-4 accent-[#064E3B] rounded"
              />
              <span>
                Me proposer aussi une stratégie de vente (optionnel)
              </span>
            </label>

            {estimateError && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                {estimateError}
              </div>
            )}

            <button
              type="submit"
              disabled={
                estimating ||
                (inputMode === 'text' ? !itemText.trim() : !photoPreview)
              }
              className="w-full min-h-[46px] rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {estimating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Estimation & rédaction…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  Estimer prix & créer l’annonce
                </>
              )}
            </button>
          </form>

          {/* Editable AI Draft */}
          {draft && (
            <div className="pt-4 border-t border-[#E2E8E4] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-700">
                  Estimation : {draft.priceRange}
                </span>
                {!draftStrategy && (
                  <button
                    type="button"
                    disabled={loadingDraftStrategy}
                    onClick={handleGenerateDraftStrategy}
                    className="text-xs font-semibold text-[#064E3B] hover:underline inline-flex items-center gap-1"
                  >
                    {loadingDraftStrategy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Compass className="w-3.5 h-3.5" />
                    )}
                    + Stratégie de vente (optionnel)
                  </button>
                )}
              </div>

              {/* Multi-platform picker */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Plateformes ciblées (vous pouvez en ajouter plusieurs)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {availablePlatforms.map((plat) => {
                    const active = selectedPlatforms.includes(plat);
                    return (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => toggleDraftPlatform(plat)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-amber-500 text-white'
                            : 'bg-[#FAFBF9] border border-[#E2E8E4] text-slate-700'
                        }`}
                      >
                        {plat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Titre
                  </label>
                  <input
                    type="text"
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3 text-sm font-semibold text-[#0F241B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Prix ({CURRENCIES[currency].symbol})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editedPrice}
                    onChange={(e) => setEditedPrice(Math.max(1, Number(e.target.value) || 0))}
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3 font-mono tabular-nums text-sm font-bold text-[#064E3B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Description du produit
                </label>
                <textarea
                  rows={4}
                  value={editedDescription}
                  onChange={(e) => setEditedDescription(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] p-3 text-sm text-slate-700"
                />
              </div>

              {/* Optional Sales Strategy Panel */}
              {draftStrategy && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#064E3B]">Stratégie de vente générée</span>
                    <button
                      type="button"
                      onClick={() => setDraftStrategy(null)}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      Fermer
                    </button>
                  </div>
                  <p className="text-slate-700">
                    <strong>Angle :</strong> {draftStrategy.positioning}
                  </p>
                  <p className="text-slate-700">
                    <strong>Meilleur créneau :</strong> {draftStrategy.bestTiming}
                  </p>
                  <div>
                    <strong className="text-slate-800">Photos conseillées :</strong>
                    <ul className="mt-1 space-y-0.5 text-slate-700">
                      {draftStrategy.photoChecklist.map((ph, idx) => (
                        <li key={idx}>• {ph}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-slate-700 bg-white rounded-xl p-2.5 border border-emerald-100">
                    <strong>Réponse négociation :</strong> « {draftStrategy.negotiationReply} »
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveAndMaybePublish('brouillon', false)}
                  className="min-h-[44px] rounded-xl border border-[#E2E8E4] bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Brouillon
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveAndMaybePublish('brouillon', true)}
                  className="min-h-[44px] rounded-xl bg-[#064E3B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#043927] transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  Publier maintenant
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Listings tracking, On-demand strategy, Publish Workspace & Boost */}
        <section className="lg:col-span-7 space-y-4">
          {/* Status filter tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#E2E8E4]">
            {(
              [
                { key: 'all', label: 'Toutes' },
                { key: 'brouillon', label: 'Brouillons' },
                { key: 'publiee', label: 'Publiées' },
                { key: 'vendue', label: 'Vendues' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === tab.key
                    ? 'bg-[#064E3B] text-white'
                    : 'text-slate-600 hover:text-[#0F241B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {boostError && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
              {boostError}
            </div>
          )}

          {filteredListings.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#E2E8E4] p-8 text-center space-y-2">
              <p className="font-display text-lg font-bold text-[#0F241B]">
                Aucune annonce dans cette catégorie
              </p>
              <p className="text-sm text-slate-600">
                Prenez une photo ou décrivez un article à gauche pour lancer votre vente sur WhatsApp, Facebook, TikTok ou les sites locaux.
              </p>
            </div>
          ) : (
            filteredListings.map((listing) => {
              const isPublished = listing.status === 'publiee';
              const elapsedMs =
                isPublished && listing.publishedAtMs > 0
                  ? now - listing.publishedAtMs
                  : 0;
              const eligibleFor48hBoost =
                isPublished && elapsedMs >= FORTY_EIGHT_HOURS_MS;
              const hoursPublished = Math.floor(elapsedMs / (60 * 60 * 1000));
              const proposal = boostProposals[listing.id];
              const expandedStrategy = listingStrategies[listing.id];
              const platformsUsed =
                listing.platforms && listing.platforms.length > 0
                  ? listing.platforms
                  : [listing.platform];

              return (
                <article
                  key={listing.id}
                  className="rounded-3xl bg-white border border-[#E2E8E4] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500">
                        {platformsUsed.join(', ')} · Statut :{' '}
                        <span
                          className={
                            listing.status === 'vendue'
                              ? 'text-[#064E3B] font-semibold'
                              : listing.status === 'publiee'
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-700 font-semibold'
                          }
                        >
                          {statusLabel[listing.status]}
                        </span>
                        {isPublished && listing.publishedAtMs > 0 && (
                          <> · En ligne depuis {hoursPublished}h</>
                        )}
                        {listing.boostApplied && <> · Boost appliqué</>}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#0F241B]">
                        {listing.title}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-xl font-bold text-[#064E3B]">
                        {formatMoney(listing.suggestedPrice, listing.currency)}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                    {listing.description}
                  </p>

                  {/* Saved or Generated Strategy display */}
                  {expandedStrategy ? (
                    <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2 text-xs">
                      <p className="font-bold text-[#064E3B]">Stratégie de vente sur mesure</p>
                      <p className="text-slate-700">
                        <strong>Angle :</strong> {expandedStrategy.positioning}
                      </p>
                      <p className="text-slate-700">
                        <strong>Créneau :</strong> {expandedStrategy.bestTiming}
                      </p>
                      <p className="text-slate-700">
                        <strong>Réponse négo :</strong> « {expandedStrategy.negotiationReply} »
                      </p>
                    </div>
                  ) : listing.strategySummary ? (
                    <p className="text-xs text-emerald-900 bg-emerald-50/60 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                      <strong>Stratégie :</strong> {listing.strategySummary}
                    </p>
                  ) : null}

                  {/* 48h+ Booster la vente badge/CTA */}
                  {eligibleFor48hBoost && !proposal && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <Flame className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-bold text-amber-950">
                            Booster la vente (+48h sans vente)
                          </p>
                          <p className="text-xs text-amber-800">
                            Titre plus percutant, baisse ciblée de 10 % à 15 % et tactiques sur {listing.platform}.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={boostLoadingId === listing.id}
                        onClick={() => handleRequestBoost(listing, listing.platform, true)}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
                      >
                        {boostLoadingId === listing.id ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            Calcul…
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                            Booster (-10 à -15%)
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* AI Boost Proposal Preview */}
                  {proposal && (
                    <div className="rounded-2xl bg-amber-50/70 border border-amber-300 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-900">
                          {proposal.discountPercent > 0
                            ? `Proposition Boost (-${proposal.discountPercent} %)`
                            : 'Boost Visibilité & Accroche'}
                        </span>
                        <span className="font-mono tabular-nums text-sm font-bold text-[#064E3B]">
                          {proposal.discountPercent > 0
                            ? `${formatMoney(listing.suggestedPrice, listing.currency)} → ${formatMoney(
                                proposal.newPrice,
                                listing.currency
                              )}`
                            : formatMoney(listing.suggestedPrice, listing.currency)}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#0F241B]">
                        {proposal.boostedTitle}
                      </p>
                      <p className="text-xs text-slate-700">{proposal.boostedDescription}</p>
                      {proposal.platformTips && proposal.platformTips.length > 0 && (
                        <ul className="text-xs text-amber-950 space-y-1 bg-white/80 rounded-xl p-3 border border-amber-200">
                          {proposal.platformTips.map((t, idx) => (
                            <li key={idx}>• {t}</li>
                          ))}
                        </ul>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApplyBoost(listing, proposal)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043927] transition-colors"
                        >
                          Appliquer ce boost
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBoostProposals((prev) => {
                              const next = { ...prev };
                              delete next[listing.id];
                              return next;
                            })
                          }
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-[#E2E8E4] bg-white text-xs font-semibold text-slate-600"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Controls */}
                  <div className="pt-3 border-t border-[#E2E8E4] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {listing.status !== 'vendue' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPublishInitialPlatform(null);
                            setPublishInitialBoost(false);
                            setPublishTargetListing(listing);
                          }}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          Publier / Multi-plateformes
                        </button>
                      )}

                      {listing.status !== 'vendue' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPublishInitialPlatform(null);
                            setPublishInitialBoost(true);
                            setPublishTargetListing(listing);
                          }}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-950 hover:bg-amber-100 inline-flex items-center gap-1.5"
                        >
                          <Flame className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                          Booster vues
                        </button>
                      )}

                      {listing.status !== 'vendue' && !expandedStrategy && (
                        <button
                          type="button"
                          disabled={strategyLoadingId === listing.id}
                          onClick={() => handleGenerateListingStrategy(listing)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] hover:bg-emerald-50 inline-flex items-center gap-1.5"
                        >
                          {strategyLoadingId === listing.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Compass className="w-3.5 h-3.5" />
                          )}
                          Stratégie
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyListing(
                            listing.id,
                            `${listing.title} — ${formatMoney(
                              listing.suggestedPrice,
                              listing.currency
                            )}\n\n${listing.description}`
                          )
                        }
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2E8E4] text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                      >
                        {copiedId === listing.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#064E3B]" aria-hidden="true" />
                            Copié
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            Copier
                          </>
                        )}
                      </button>

                      {isPublished && !eligibleFor48hBoost && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateListing(listing, {
                              publishedAtMs: Date.now() - 49 * 60 * 60 * 1000,
                            })
                          }
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2E8E4] text-xs font-semibold text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5"
                        >
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          Simuler 48h+
                        </button>
                      )}

                      {listing.status !== 'vendue' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateListing(listing, { status: 'vendue' }, true)
                          }
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#043927] inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                          Vendue (+gain)
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteListing(listing)}
                      aria-label="Supprimer l'annonce"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>

      <PublishWorkspaceModal
        listing={publishTargetListing}
        initialPlatformId={publishInitialPlatform}
        initialBoostMode={publishInitialBoost}
        onClose={() => setPublishTargetListing(null)}
        onConfirmPublished={handleConfirmPublishedOnPlatform}
      />
    </div>
  );
};
