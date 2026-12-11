import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CURRENCIES, CurrencyCode, formatMoney } from '../types';

interface QuickGainModalProps {
  open: boolean;
  currency: CurrencyCode;
  onClose: () => void;
  onSubmitGain: (payload: {
    amount: number;
    source: string;
    note: string;
  }) => Promise<void>;
}

const GAIN_SOURCES = ['Gain rapide', 'Vente Express', 'Micro-mission', 'Service local'];

export const QuickGainModal: React.FC<QuickGainModalProps> = ({
  open,
  currency,
  onClose,
  onSubmitGain,
}) => {
  const [amount, setAmount] = useState<number>(CURRENCIES[currency].quickGainPresets[1]);
  const [source, setSource] = useState<string>('Gain rapide');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount(CURRENCIES[currency].quickGainPresets[1]);
    }
  }, [open, currency]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) return;
    setSubmitting(true);
    try {
      await onSubmitGain({
        amount,
        source,
        note: note.trim(),
      });
      setNote('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-gain-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl border border-[#E2E8E4] pb-safe">
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <h2 id="quick-gain-title" className="font-display text-xl font-bold text-[#0F241B]">
            Ajouter un gain
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Montants rapides ({CURRENCIES[currency].label})
            </p>
            <div className="grid grid-cols-4 gap-2">
              {CURRENCIES[currency].quickGainPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(preset)}
                  className={`min-h-[42px] rounded-xl font-mono tabular-nums text-xs font-bold transition-colors ${
                    amount === preset
                      ? 'bg-amber-500 text-white'
                      : 'bg-[#FAFBF9] border border-[#E2E8E4] text-[#0F241B] hover:border-amber-400'
                  }`}
                >
                  +{formatMoney(preset, currency)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-gain-amount"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Montant exact ({CURRENCIES[currency].symbol})
            </label>
            <input
              id="quick-gain-amount"
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 0))}
              className="w-full min-h-[48px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-4 font-mono tabular-nums text-lg font-bold text-[#064E3B] focus:border-[#064E3B] focus:outline-none"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">Source</p>
            <div className="flex flex-wrap gap-1.5">
              {GAIN_SOURCES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSource(s)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    source === s
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#FAFBF9] border border-[#E2E8E4] text-slate-700'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-gain-note"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Libellé court (optionnel)
            </label>
            <input
              id="quick-gain-note"
              type="text"
              maxLength={180}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex. Vente écouteurs, livraison quartier..."
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E4] bg-[#FAFBF9] px-3.5 text-sm text-[#0F241B] focus:border-[#064E3B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || amount <= 0}
            className="w-full min-h-[48px] rounded-xl bg-[#064E3B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4 text-amber-300" aria-hidden="true" />
            {submitting
              ? 'Enregistrement…'
              : `Enregistrer +${formatMoney(amount, currency)}`}
          </button>
        </form>
      </div>
    </div>
  );
};
