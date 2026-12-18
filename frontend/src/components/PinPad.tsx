import React, { useEffect, useState } from 'react';
import { Check, Delete } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface PinPadProps {
  onSubmit: (pin: string) => Promise<void> | void;
  loading?: boolean;
  error?: string | null;
  onClearError?: () => void;
}

export const PinPad: React.FC<PinPadProps> = ({
  onSubmit,
  loading = false,
  error = null,
  onClearError,
}) => {
  const [pin, setPin] = useState('');
  const { t } = useLanguage();

  useEffect(() => {
    if (error) {
      setPin('');
    }
  }, [error]);

  const handleDigit = (digit: string) => {
    if (loading || pin.length >= 4) return;
    if (onClearError) onClearError();
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      void onSubmit(next);
    }
  };

  const handleReset = () => {
    if (loading) return;
    if (onClearError) onClearError();
    setPin('');
  };

  const handleValidate = () => {
    if (loading || pin.length < 4) return;
    void onSubmit(pin);
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="w-full">
      {/* 4 dots indicator */}
      <div
        className="flex h-20 items-center justify-center gap-5 rounded-2xl border-2 border-slate-200 bg-slate-50 px-6"
        aria-label={`${pin.length}/4`}
      >
        {[0, 1, 2, 3].map((index) => {
          const filled = index < pin.length;
          return (
            <span
              key={index}
              className={`h-5 w-5 rounded-full transition-colors ${
                filled ? 'bg-slate-900' : 'border-2 border-slate-300 bg-white'
              }`}
              aria-hidden="true"
            />
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-center text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {/* Grid 3x4 */}
      <div className="mt-5 grid grid-cols-3 gap-3">
        {digits.map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={loading}
            onClick={() => handleDigit(digit)}
            className="flex min-h-[68px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white font-mono text-2xl font-bold text-slate-900 transition-transform hover:bg-slate-50 active:scale-[0.97] disabled:opacity-50"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          disabled={loading}
          onClick={handleReset}
          className="flex min-h-[68px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-slate-100 text-sm font-bold text-slate-800 transition-transform hover:bg-slate-200 active:scale-[0.97] disabled:opacity-50"
        >
          <Delete className="h-5 w-5" />
          {t('pinClear')}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => handleDigit('0')}
          className="flex min-h-[68px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white font-mono text-2xl font-bold text-slate-900 transition-transform hover:bg-slate-50 active:scale-[0.97] disabled:opacity-50"
        >
          0
        </button>

        <button
          type="button"
          disabled={loading || pin.length < 4}
          onClick={handleValidate}
          className="flex min-h-[68px] items-center justify-center gap-1.5 rounded-2xl bg-teal-700 text-sm font-bold text-white transition-transform hover:bg-teal-800 active:scale-[0.97] disabled:bg-slate-200 disabled:text-slate-500"
        >
          <Check className="h-5 w-5" />
          {t('pinSubmit')}
        </button>
      </div>
    </div>
  );
};
