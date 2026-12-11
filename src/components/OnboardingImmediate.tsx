import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Loader2,
  MapPin,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  AdEstimateResult,
  CURRENCIES,
  CurrencyCode,
  formatMoney,
  ONBOARDING_EXAMPLES,
} from '../types';

interface OnboardingImmediateProps {
  initialCurrency: CurrencyCode;
  initialGoal: number;
  isSignedIn: boolean;
  onGoogleSignInAndFinish: (
    currency: CurrencyCode,
    dailyGoal: number,
    savedAd?: AdEstimateResult | null
  ) => Promise<void>;
  onContinueGuest: (
    currency: CurrencyCode,
    dailyGoal: number,
    savedAd?: AdEstimateResult | null
  ) => void;
}

export const OnboardingImmediate: React.FC<OnboardingImmediateProps> = ({
  initialCurrency,
  initialGoal,
  isSignedIn,
  onGoogleSignInAndFinish,
  onContinueGuest,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [dailyGoal, setDailyGoal] = useState<number>(initialGoal);
  const [customItem, setCustomItem] = useState<string>('');
  const [selectedExampleId, setSelectedExampleId] = useState<string | null>(null);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [estimateResult, setEstimateResult] = useState<AdEstimateResult | null>(null);
  const [copiedAd, setCopiedAd] = useState(false);
  const [saveAdToExpress, setSaveAdToExpress] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const runEstimation = async (
    text: string,
    targetCurrency: CurrencyCode,
    exampleId?: string
  ) => {
    setEstimateError(null);
    setLoadingEstimate(true);
    if (exampleId) {
      setSelectedExampleId(exampleId);
      setCustomItem(text);
    } else {
      setSelectedExampleId(null);
    }

    try {
      const res = await fetch('/api/ai/estimate-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemText: text,
          currency: targetCurrency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Impossible d'estimer cet objet.");
      }
      setEstimateResult(data as AdEstimateResult);
    } catch (err) {
      setEstimateError(
        err instanceof Error ? err.message : 'Erreur lors de l’estimation.'
      );
    } finally {
      setLoadingEstimate(false);
    }
  };

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
    setDailyGoal(CURRENCIES[next].defaultDailyGoal);
    if (customItem.trim() && estimateResult) {
      runEstimation(customItem, next, selectedExampleId ?? undefined);
    }
  };

  const handleCopyAd = async () => {
    if (!estimateResult) return;
    const textToCopy = `${estimateResult.title}\nPrix : ${formatMoney(
      estimateResult.suggestedPrice,
      estimateResult.currency
    )}\n\n${estimateResult.description}`;
    await navigator.clipboard.writeText(textToCopy);
    setCopiedAd(true);
    setTimeout(() => setCopiedAd(false), 2000);
  };

  const handleFinishGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await onGoogleSignInAndFinish(
        currency,
        dailyGoal > 0 ? dailyGoal : CURRENCIES[currency].defaultDailyGoal,
        saveAdToExpress ? estimateResult : null
      );
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Connexion Google interrompue. Réessayez ou continuez en aperçu.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#0F241B]">
      {/* Compact Brand Header */}
      <header className="border-b border-[#E2E8E4] bg-white/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/icon.svg"
              alt="Logo Gains Jour"
              className="w-8 h-8 rounded-lg shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#064E3B] whitespace-nowrap">
              Gains Jour
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span className={step === 1 ? 'text-[#064E3B] font-semibold' : ''}>
              1. Test immédiat
            </span>
            <span aria-hidden="true">/</span>
            <span className={step === 2 ? 'text-[#064E3B] font-semibold' : ''}>
              2. Zone & objectif
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {step === 1 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left column: Immediate action input & 3 clickable examples */}
            <section className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wide text-amber-700">
                  Action immédiate · 30 secondes
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F241B] leading-tight">
                  Transformez un objet qui dort chez vous en gain du jour.
                </h1>
                <p className="mt-3 text-base text-slate-600 leading-relaxed">
                  Touchez un des 3 exemples ci-dessous ou décrivez un objet inutilisé. L’IA estime le prix local et rédige votre annonce sur-le-champ.
                </p>
              </div>

              {/* Currency quick selector right on arrival */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 mr-1">
                  Devise du test :
                </span>
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleCurrencyChange(code)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      currency === code
                        ? 'bg-[#064E3B] text-white'
                        : 'bg-white border border-[#E2E8E4] text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    {CURRENCIES[code].label} · {CURRENCIES[code].region}
                  </button>
                ))}
              </div>

              {/* 3 Clickable Examples */}
              <div>
                <p className="text-sm font-semibold text-[#0F241B] mb-3">
                  Exemples prêts à tester en un clic
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {ONBOARDING_EXAMPLES.map((ex) => {
                    const isSelected = selectedExampleId === ex.id;
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => runEstimation(ex.prompt, currency, ex.id)}
                        disabled={loadingEstimate}
                        className={`group text-left rounded-2xl border bg-white p-2.5 transition-all focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                          isSelected
                            ? 'border-[#064E3B] ring-2 ring-emerald-700/20'
                            : 'border-[#E2E8E4] hover:border-emerald-400'
                        }`}
                      >
                        <div className="aspect-square w-full overflow-hidden rounded-xl bg-emerald-50 flex items-center justify-center">
                          {!brokenImages[ex.id] ? (
                            <img
                              src={ex.image}
                              alt={ex.label}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [ex.id]: true }))
                              }
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                            />
                          ) : (
                            <Tag className="w-7 h-7 text-emerald-700" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-2.5 text-sm font-semibold text-[#0F241B] leading-snug">
                          {ex.label}
                        </p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {ex.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Free text input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customItem.trim()) {
                    runEstimation(customItem.trim(), currency);
                  }
                }}
                className="bg-white rounded-2xl border border-[#E2E8E4] p-4 space-y-3"
              >
                <label
                  htmlFor="onboarding-item-input"
                  className="block text-sm font-semibold text-[#0F241B]"
                >
                  Ou décrivez votre propre objet
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="onboarding-item-input"
                    type="text"
                    value={customItem}
                    onChange={(e) => setCustomItem(e.target.value)}
                    placeholder="Ex. Machine à café, vélo enfant, manette PS5..."
                    className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 text-sm text-[#0F241B] placeholder:text-slate-400 focus:border-[#064E3B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loadingEstimate || !customItem.trim()}
                    className="min-h-[44px] px-5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#043927] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
                  >
                    {loadingEstimate ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        Estimation…
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />
                        Estimer
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>

            {/* Right column: Live AI Estimation & Ad Generation Result */}
            <section className="lg:col-span-6">
              <div className="rounded-3xl bg-white border border-[#E2E8E4] p-6 sm:p-7 shadow-sm">
                {!estimateResult && !loadingEstimate && !estimateError && (
                  <div className="py-10 text-center space-y-4">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#064E3B]">
                      <Tag className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#0F241B]">
                      Votre estimation apparaîtra ici
                    </h2>
                    <p className="text-sm text-slate-600 max-w-sm mx-auto">
                      Sélectionnez « Écouteurs », « Paire de baskets » ou « Ancien téléphone » à gauche pour voir le prix conseillé et l’annonce prête à publier.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] hover:underline pt-2"
                    >
                      Passer directement au choix de la devise
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {loadingEstimate && (
                  <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                    <Loader2 className="w-8 h-8 text-[#064E3B] animate-spin" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[#0F241B]">
                      Analyse du marché local ({CURRENCIES[currency].region})…
                    </p>
                    <p className="text-xs text-slate-500">
                      Calcul du prix juste et rédaction de l’annonce en cours
                    </p>
                  </div>
                )}

                {estimateError && (
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
                    {estimateError}
                  </div>
                )}

                {estimateResult && !loadingEstimate && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8E4]">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Plateforme conseillée : {estimateResult.recommendedPlatform} · Fourchette {estimateResult.priceRange}
                        </p>
                        <h2 className="mt-1 font-display text-xl font-bold text-[#0F241B]">
                          {estimateResult.title}
                        </h2>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-medium text-slate-500">Prix conseillé</p>
                        <p className="font-mono tabular-nums text-2xl font-bold text-[#064E3B]">
                          {formatMoney(estimateResult.suggestedPrice, estimateResult.currency)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FAFBF9] border border-[#E2E8E4] p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-semibold text-slate-600">
                          Annonce prête à publier
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyAd}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-white border border-[#E2E8E4] text-xs font-semibold text-[#064E3B] hover:border-emerald-400 transition-colors"
                        >
                          {copiedAd ? (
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
                        {estimateResult.description}
                      </p>
                    </div>

                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3.5 py-2.5">
                      <strong>Astuce 24h :</strong> {estimateResult.quickTip}
                    </p>

                    <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveAdToExpress}
                        onChange={(e) => setSaveAdToExpress(e.target.checked)}
                        className="w-4 h-4 accent-[#064E3B] rounded"
                      />
                      <span>Enregistrer cette annonce dans mon onglet Vente Express</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="w-full min-h-[48px] rounded-xl bg-[#064E3B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#043927] transition-colors inline-flex items-center justify-center gap-2"
                    >
                      Choisir ma devise et mon objectif
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Step 2: Currency/Zone & Daily Goal + Google Sign-In */
          <div className="max-w-2xl mx-auto">
            <div className="rounded-3xl bg-white border border-[#E2E8E4] p-6 sm:p-8 shadow-sm space-y-7">
              <div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-[#064E3B] hover:underline"
                >
                  ← Retour au test immédiat
                </button>
                <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-[#0F241B]">
                  Configurez votre zone et votre objectif quotidien
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Les plateformes de vente, les micro-missions et les paiements s’adaptent automatiquement à votre région.
                </p>
              </div>

              {/* Zone / Currency cards */}
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-[#0F241B]">
                  1. Devise & zone géographique
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
                    const cfg = CURRENCIES[code];
                    const active = currency === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setCurrency(code);
                          setDailyGoal(cfg.defaultDailyGoal);
                        }}
                        className={`text-left rounded-2xl border p-4 transition-all min-h-[96px] ${
                          active
                            ? 'border-[#064E3B] bg-emerald-50/60 ring-2 ring-emerald-700/20'
                            : 'border-[#E2E8E4] bg-white hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-base text-[#064E3B]">
                            {cfg.label}
                          </span>
                          <MapPin className="w-4 h-4 text-amber-600" aria-hidden="true" />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-[#0F241B]">
                          {cfg.region}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {cfg.platforms.slice(0, 2).join(', ')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily goal */}
              <div className="space-y-3">
                <label
                  htmlFor="onboarding-goal"
                  className="block text-sm font-semibold text-[#0F241B]"
                >
                  2. Objectif quotidien ({CURRENCIES[currency].label})
                </label>
                <div className="flex flex-wrap gap-2">
                  {CURRENCIES[currency].goalPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDailyGoal(preset)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-mono font-semibold tabular-nums transition-colors ${
                        dailyGoal === preset
                          ? 'bg-amber-500 text-white'
                          : 'bg-[#FAFBF9] border border-[#E2E8E4] text-slate-700 hover:border-amber-400'
                      }`}
                    >
                      {formatMoney(preset, currency)}
                    </button>
                  ))}
                </div>
                <input
                  id="onboarding-goal"
                  type="number"
                  min={1}
                  value={dailyGoal}
                  onChange={(e) => setDailyGoal(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full min-h-[46px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-4 font-mono tabular-nums text-base font-semibold text-[#0F241B] focus:border-[#064E3B] focus:outline-none"
                />
              </div>

              {authError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800">
                  {authError}
                </div>
              )}

              <div className="pt-2 space-y-3">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleFinishGoogle}
                  className="w-full min-h-[48px] rounded-xl bg-[#064E3B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5 shadow-sm"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Connexion en cours…
                    </>
                  ) : isSignedIn ? (
                    <>
                      Enregistrer et ouvrir Gains Jour
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#FFFFFF"
                          d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                        />
                      </svg>
                      Continuer avec Google (sauvegarde cloud)
                    </>
                  )}
                </button>

                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={() =>
                      onContinueGuest(
                        currency,
                        dailyGoal > 0 ? dailyGoal : CURRENCIES[currency].defaultDailyGoal,
                        saveAdToExpress ? estimateResult : null
                      )
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8E4] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-[#0F241B] hover:border-slate-300 transition-colors"
                  >
                    Explorer d’abord en mode local (sans compte Google)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
