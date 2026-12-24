'use client';
import { LOCALES } from '@ps/shared';
import { Languages } from 'lucide-react';
import { useState } from 'react';
import { LOCALE_NAMES, useFmt, useSetLocale, useT } from '@/lib/i18n';
import { Button, Dialog, cn } from './ui';

/** Language names are always written in their own script, so anyone can find their language. */
export function LanguageButtons({ onPick }: { onPick?: (l: string) => void }) {
  const { locale } = useFmt(); const set = useSetLocale(); const t = useT();
  return <div role="group" aria-label={t('ui.language')} className="grid grid-cols-3 gap-2">{(['mr', 'hi', 'en'] as const satisfies readonly (typeof LOCALES)[number][]).map((l) => <button key={l} type="button" lang={l} aria-pressed={locale === l} onClick={() => { void set(l); onPick?.(l); }} className={cn('min-h-12 rounded-xl border px-2 text-lg font-semibold', locale === l ? 'border-brand bg-brand text-brand-ink' : 'border-field bg-surface hover:bg-sunken')}>{LOCALE_NAMES[l]}</button>)}</div>;
}
export function LanguageMenu({ onPick, compact }: { onPick?: (l: string) => void; compact?: boolean }) {
  const t = useT(); const { locale } = useFmt(); const [open, set] = useState(false);
  return <><Button kind="ghost" className="px-2.5" onClick={() => set(true)} aria-label={`${t('ui.language')}: ${LOCALE_NAMES[locale]}`}><Languages className="size-6" aria-hidden /><span className={compact ? 'max-md:sr-only' : ''}>{LOCALE_NAMES[locale]}</span></Button><Dialog open={open} onClose={() => set(false)} title={t('ui.chooseLanguage')}><LanguageButtons onPick={(l) => { onPick?.(l); set(false); }} /></Dialog></>;
}
