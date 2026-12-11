import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Plus,
  Settings2,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  formatMoney,
  GainEntry,
  getLast7Days,
  getTodayDateKey,
} from '../types';

interface MesGainsTabProps {
  currency: CurrencyCode;
  dailyGoal: number;
  gains: GainEntry[];
  onOpenQuickGain: () => void;
  onDeleteGain: (gain: GainEntry) => Promise<void>;
  onUpdateSettings: (currency: CurrencyCode, dailyGoal: number) => Promise<void>;
}

export const MesGainsTab: React.FC<MesGainsTabProps> = ({
  currency,
  dailyGoal,
  gains,
  onOpenQuickGain,
  onDeleteGain,
  onUpdateSettings,
}) => {
  const [editCurrency, setEditCurrency] = useState<CurrencyCode>(currency);
  const [editGoal, setEditGoal] = useState<number>(dailyGoal);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [selectedDayKey, setSelectedDayKey] = useState<string>(getTodayDateKey());

  useEffect(() => {
    setEditCurrency(currency);
    setEditGoal(dailyGoal);
  }, [currency, dailyGoal]);

  const todayKey = getTodayDateKey();
  const todayTotal = gains
    .filter((g) => g.dateKey === todayKey)
    .reduce((sum, g) => sum + g.amount, 0);

  const progressPct = Math.min(100, Math.round((todayTotal / Math.max(1, dailyGoal)) * 100));
  const remaining = Math.max(0, dailyGoal - todayTotal);

  const last7Days = getLast7Days();
  const dailyTotals = last7Days.map((day) => {
    const total = gains
      .filter((g) => g.dateKey === day.dateKey)
      .reduce((sum, g) => sum + g.amount, 0);
    return { ...day, total };
  });

  const weekTotal = dailyTotals.reduce((s, d) => s + d.total, 0);
  const maxChartVal = Math.max(
    dailyGoal * 1.15,
    ...dailyTotals.map((d) => d.total),
    1
  );

  const selectedDayInfo =
    dailyTotals.find((d) => d.dateKey === selectedDayKey) ||
    dailyTotals[dailyTotals.length - 1];

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    try {
      await onUpdateSettings(
        editCurrency,
        editGoal > 0 ? editGoal : CURRENCIES[editCurrency].defaultDailyGoal
      );
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Quick Gain+ button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-amber-700">
            Suivi personnel · {CURRENCIES[currency].label}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#0F241B]">
            Mes Gains
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenQuickGain}
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#043927] transition-colors inline-flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-amber-300" aria-hidden="true" />
          Gain +
        </button>
      </div>

      {/* Daily Goal Progress Card */}
      <section className="rounded-3xl bg-[#064E3B] text-white p-6 sm:p-7 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-200">
              Objectif du jour
            </p>
            <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
              <span className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-white">
                {formatMoney(todayTotal, currency)}
              </span>
              <span className="font-mono tabular-nums text-sm text-emerald-200">
                / {formatMoney(dailyGoal, currency)}
              </span>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-mono tabular-nums text-2xl font-bold text-amber-300">
              {progressPct} %
            </span>
            <p className="text-xs text-emerald-100 mt-0.5">
              {remaining === 0
                ? 'Objectif quotidien atteint !'
                : `Encore ${formatMoney(remaining, currency)} pour atteindre l’objectif`}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div
          className="mt-5 h-3.5 w-full rounded-full bg-emerald-950/60 overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-300 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 7-day chart */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-[#E2E8E4] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F241B] flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#064E3B]" aria-hidden="true" />
                Activité sur 7 jours
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedDayInfo.fullLabel} :{' '}
                <strong className="font-mono tabular-nums text-[#064E3B]">
                  {formatMoney(selectedDayInfo.total, currency)}
                </strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-slate-500">Total 7 jours</p>
              <p className="font-mono tabular-nums text-lg font-bold text-[#064E3B]">
                {formatMoney(weekTotal, currency)}
              </p>
            </div>
          </div>

          {/* Responsive Bar Chart with Goal Threshold Line */}
          <div className="relative pt-6 pb-2">
            {/* Goal reference line */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-amber-500/80 pointer-events-none flex justify-end"
              style={{
                bottom: `${Math.min(
                  92,
                  Math.max(12, (dailyGoal / maxChartVal) * 160 + 28)
                )}px`,
              }}
            >
              <span className="text-[10px] font-mono font-semibold text-amber-700 bg-white px-1 -mt-2.5">
                Objectif {formatMoney(dailyGoal, currency)}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44">
              {dailyTotals.map((day) => {
                const barPx = Math.max(6, Math.round((day.total / maxChartVal) * 160));
                const hitGoal = day.total >= dailyGoal;
                const isSelected = day.dateKey === selectedDayKey;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setSelectedDayKey(day.dateKey)}
                    className="group flex flex-col items-center justify-end h-full focus-visible:outline-2 focus-visible:outline-emerald-700 rounded-xl"
                  >
                    <div className="w-full flex-1 flex items-end justify-center pb-2">
                      <div
                        style={{ height: `${barPx}px` }}
                        className={`w-full max-w-[36px] rounded-t-xl transition-all duration-200 ${
                          hitGoal
                            ? 'bg-amber-500 group-hover:bg-amber-600'
                            : day.total > 0
                            ? 'bg-[#064E3B] group-hover:bg-[#047857]'
                            : 'bg-emerald-100'
                        } ${isSelected ? 'ring-2 ring-emerald-800/30' : ''}`}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'text-[#064E3B]' : 'text-slate-500'
                      }`}
                    >
                      {day.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Gains History */}
          <div className="pt-4 border-t border-[#E2E8E4]">
            <h3 className="text-sm font-semibold text-[#0F241B] mb-3">
              Derniers gains enregistrés
            </h3>
            {gains.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">
                Aucun gain encaissé pour le moment. Touchez « Gain + » pour ajouter votre premier revenu.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8E4]">
                {gains.slice(0, 10).map((g) => (
                  <div
                    key={g.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F241B] truncate">
                        {g.note || g.source}
                      </p>
                      <p className="text-xs text-slate-500">
                        {g.source} · {g.dateKey}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-bold text-[#064E3B]">
                        +{formatMoney(g.amount, g.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteGain(g)}
                        aria-label="Supprimer ce gain"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Currency & Daily Goal Settings */}
        <section className="lg:col-span-5 rounded-3xl bg-white border border-[#E2E8E4] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-[#064E3B]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#0F241B]">
              Devise & objectif quotidien
            </h2>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                Zone géographique & devise
              </label>
              <div className="space-y-2">
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
                  const cfg = CURRENCIES[code];
                  const active = editCurrency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setEditCurrency(code);
                        setEditGoal(cfg.defaultDailyGoal);
                      }}
                      className={`w-full min-h-[48px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between transition-colors ${
                        active
                          ? 'border-[#064E3B] bg-emerald-50/70'
                          : 'border-[#E2E8E4] bg-[#FAFBF9] hover:border-emerald-300'
                      }`}
                    >
                      <div>
                        <span className="font-mono font-bold text-sm text-[#064E3B]">
                          {cfg.label}
                        </span>
                        <span className="text-xs text-slate-600 ml-2">
                          {cfg.region}
                        </span>
                      </div>
                      <MapPin
                        className={`w-4 h-4 ${active ? 'text-amber-600' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="settings-goal-input"
                className="block text-xs font-semibold text-slate-600"
              >
                Objectif quotidien ({CURRENCIES[editCurrency].label})
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CURRENCIES[editCurrency].goalPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setEditGoal(preset)}
                    className={`min-h-[36px] px-3 py-1 rounded-xl font-mono tabular-nums text-xs font-semibold ${
                      editGoal === preset
                        ? 'bg-amber-500 text-white'
                        : 'bg-[#FAFBF9] border border-[#E2E8E4] text-slate-700'
                    }`}
                  >
                    {formatMoney(preset, editCurrency)}
                  </button>
                ))}
              </div>
              <input
                id="settings-goal-input"
                type="number"
                min={1}
                value={editGoal}
                onChange={(e) => setEditGoal(Math.max(1, Number(e.target.value) || 0))}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 font-mono tabular-nums text-sm font-bold text-[#0F241B]"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full min-h-[46px] rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60 transition-colors"
            >
              {savingSettings ? 'Enregistrement…' : 'Mettre à jour mes réglages'}
            </button>

            {settingsSaved && (
              <p className="text-xs font-semibold text-[#064E3B] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Réglages enregistrés
              </p>
            )}
          </form>
        </section>
      </div>
    </div>
  );
};
