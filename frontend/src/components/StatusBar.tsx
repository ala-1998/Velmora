import React from 'react';
import { Coffee, Lock, LogOut } from 'lucide-react';
import { LanguageSwitcher, useLanguage } from '../context/LanguageContext';

interface StatusBarProps {
  cashierName: string;
  shiftType: 'DAY' | 'NIGHT';
  onCloseShift: () => void;
  onLogout: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({ cashierName, shiftType, onCloseShift, onLogout }) => {
  const { t } = useLanguage();
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white"><Coffee className="h-5 w-5" /></div>
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-bold text-slate-900 sm:text-base">{cashierName}</div>
          <div className="text-xs font-medium text-slate-500">{shiftType === 'NIGHT' ? t('night') : t('day')}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <LanguageSwitcher />
        <button type="button" onClick={onCloseShift} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white sm:text-sm">
          <Lock className="h-4 w-4" /> {t('closeShift')}
        </button>
        <button type="button" onClick={onLogout} aria-label={t('logout')} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
