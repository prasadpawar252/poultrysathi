'use client';
import type { Locale } from '@ps/shared';
import { NextIntlClientProvider, useLocale, useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export const LOCALE_NAMES: Record<Locale, string> = { mr: 'मराठी', hi: 'हिन्दी', en: 'English' };
const loaders: Record<Locale, () => Promise<{ default: any }>> = { en: () => import('@ps/shared/messages/en.json'), mr: () => import('@ps/shared/messages/mr.json'), hi: () => import('@ps/shared/messages/hi.json') };
const Switch = createContext<(l: Locale) => Promise<void>>(async () => undefined);
/** Changes language in place: the screen is not reloaded, so half-filled forms keep their values. */
export const useSetLocale = () => useContext(Switch);

export function I18n({ locale: first, messages: m, children }: { locale: Locale; messages: any; children: ReactNode }) {
  const [s, set] = useState({ locale: first, messages: m });
  const change = useCallback(async (l: Locale) => {
    const messages = (await loaders[l]()).default; set({ locale: l, messages });
    document.documentElement.lang = l; document.cookie = `ps_locale=${l};path=/;max-age=31536000;samesite=lax`;
  }, []);
  return <Switch value={change}><NextIntlClientProvider locale={s.locale} messages={s.messages} timeZone="Asia/Kolkata" onError={(e) => { if (process.env.NODE_ENV !== 'production') console.error(e.message); }} getMessageFallback={({ key, namespace }) => (namespace ? `${namespace}.${key}` : key)}>{children}</NextIntlClientProvider></Switch>;
}

/** Money and tenant settings that formatting depends on. */
export const Region = createContext({ currency: 'INR', timezone: 'Asia/Kolkata' });
export type T = ((key: string, params?: Record<string, any>) => string) & { has: (k: string) => boolean };
export function useT(): T {
  const t = useTranslations(); const f = useFmt();
  return useMemo(() => {
    const fn = (key: string, params?: Record<string, any>) => {
      if (!params) return t(key as never);
      const p: Record<string, any> = {};
      for (const [k, v] of Object.entries(params)) p[k] = typeof v === 'number' ? f.num(v) : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(v) ? f.date(v) : v ?? '-';
      // A task inside a sentence arrives as a key, because each reader has their own language.
      if (params.taskKey) p.task = t(params.taskKey as never, p as never);
      return t(key as never, p as never);
    };
    return Object.assign(fn, { has: (k: string) => t.has(k as never) });
  }, [t, f]);
}
export function useFmt() {
  const locale = useLocale() as Locale; const { currency, timezone } = useContext(Region);
  return useMemo(() => {
    // Digits stay 0-9 in every language, as on Indian bills and phone keypads.
    const n = (d: number, o: Intl.NumberFormatOptions = {}) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: d, ...o });
    const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
    const at = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: timezone });
    const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: timezone });
    const long = new Intl.DateTimeFormat(`${locale}-IN-u-nu-latn`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    const mon = new Intl.DateTimeFormat(`${locale}-IN-u-nu-latn`, { month: 'short', year: 'numeric', timeZone: 'UTC' });
    return {
      locale, num: (x: unknown, d = 2) => (x === null || x === undefined || x === '' ? '–' : n(d).format(Number(x))),
      money: (x: unknown) => (x === null || x === undefined ? '–' : n(2, { style: 'currency', currency, maximumFractionDigits: Math.abs(Number(x)) >= 1000 ? 0 : 2, minimumFractionDigits: 0 }).format(Number(x))),
      compact: (x: number) => n(1, { notation: 'compact' }).format(x),
      date: (x: string | Date | null | undefined) => (x ? day.format(new Date(x)) : '–'), time: (x: string | number | Date) => at.format(new Date(x)), clock: (x: string | number | Date) => clock.format(new Date(x)),
      long: (x: string) => long.format(new Date(x)), month: (x: string) => mon.format(new Date(`${x.slice(0, 7)}-01`)),
      short: (x: string) => day.format(new Date(x)).slice(0, 5),
      today: () => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date()),
      pick: (c: any) => c?.[{ en: 'nameEn', mr: 'nameMr', hi: 'nameHi' }[locale]] ?? c?.nameEn ?? '',
    };
  }, [locale, currency, timezone]);
}
export const addDays = (d: string, k: number) => new Date(Date.parse(d) + k * 86_400_000).toISOString().slice(0, 10);
