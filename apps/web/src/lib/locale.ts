import { LOCALES, type Locale } from '@ps/shared';
/** Usable on the server and in the browser. */
export const isLocale = (x: unknown): x is Locale => LOCALES.includes(x as Locale);
