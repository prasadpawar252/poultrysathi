import type { Locale } from '@ps/shared';

/** Speech in and out sit behind these two interfaces, so another provider can replace the browser's own. */
export interface SpeechIn { available(): boolean; listen(locale: Locale, onPartial: (s: string) => void): { result: Promise<string>; stop: () => void } }
export interface SpeechOut { speak(text: string, locale: Locale): Promise<'OK' | 'NO_VOICE'>; stop(): void }
const TAG: Record<Locale, string> = { en: 'en-IN', mr: 'mr-IN', hi: 'hi-IN' };

const browserIn: SpeechIn = {
  available: () => typeof window !== 'undefined' && !!((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition),
  listen(locale, onPartial) {
    const R = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition; const r = new R();
    r.lang = TAG[locale]; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    const result = new Promise<string>((ok, bad) => {
      let text = '';
      r.onresult = (e: any) => { text = Array.from(e.results as ArrayLike<any>).map((x) => x[0].transcript).join(' '); onPartial(text); };
      r.onerror = (e: any) => bad(new Error(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'MIC_BLOCKED' : e.error === 'network' ? 'VOICE_OFFLINE' : 'NOT_HEARD'));
      r.onend = () => (text ? ok(text) : bad(new Error('NOT_HEARD')));
    });
    r.start(); return { result, stop: () => r.stop() };
  },
};
const voices = () => new Promise<SpeechSynthesisVoice[]>((ok) => { const v = speechSynthesis.getVoices(); if (v.length) return ok(v); const t = setTimeout(() => ok(speechSynthesis.getVoices()), 800); speechSynthesis.onvoiceschanged = () => { clearTimeout(t); ok(speechSynthesis.getVoices()); }; });
const browserOut: SpeechOut = {
  async speak(text, locale) {
    if (typeof speechSynthesis === 'undefined') return 'NO_VOICE';
    speechSynthesis.cancel(); const all = await voices(); const lang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
    // A Hindi voice can read Marathi text; an English voice cannot, so silence with a notice is more honest.
    const v = all.find((x) => lang(x) === TAG[locale].toLowerCase()) ?? all.find((x) => lang(x).startsWith(locale)) ?? (locale === 'mr' ? all.find((x) => lang(x).startsWith('hi')) : undefined);
    if (!v) return 'NO_VOICE';
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.9;
    return new Promise((ok) => { u.onend = () => ok('OK'); u.onerror = () => ok('OK'); speechSynthesis.speak(u); });
  },
  stop() { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); },
};
export const speechIn: SpeechIn = browserIn;
export const speechOut: SpeechOut = browserOut;
