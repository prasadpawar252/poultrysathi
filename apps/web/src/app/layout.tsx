import './globals.css';
import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import { I18n } from '@/lib/i18n';
import { isLocale } from '@/lib/locale';
import { ToastProvider } from '@/components/ui';

export const metadata: Metadata = { title: { default: 'PoultrySaathi', template: '%s · PoultrySaathi' }, description: 'Your Farm. Your Birds. Your Saathi.', manifest: '/manifest.webmanifest', icons: { icon: '/icons/icon.svg', apple: '/icons/icon-192.png' }, appleWebApp: { capable: true, title: 'PoultrySaathi' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: light)', color: '#fbf6ea' }, { media: '(prefers-color-scheme: dark)', color: '#121710' }] };

/** First visit: the phone's own language if we have it, otherwise Marathi. */
async function firstLocale() {
  const c = (await cookies()).get('ps_locale')?.value; if (isLocale(c)) return c;
  const a = (await headers()).get('accept-language') ?? ''; return /^hi/i.test(a) ? 'hi' : /^mr/i.test(a) ? 'mr' : /^en/i.test(a) ? 'en' : 'mr';
}
export default async function Root({ children }: { children: ReactNode }) {
  const locale = await firstLocale(); const nonce = (await headers()).get('x-nonce') ?? undefined; const theme = (await cookies()).get('ps_theme')?.value;
  const messages = (await import(`@ps/shared/messages/${locale}.json`)).default;
  return (
    <html lang={locale} data-ui="SIMPLE" data-theme={theme === 'dark' ? 'dark' : 'light'} suppressHydrationWarning>
      <head><script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('ps_theme')||'system';document.documentElement.dataset.theme=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;var m=JSON.parse(localStorage.getItem('ps_me')||'null');if(m&&location.pathname.indexOf('/app')===0)document.documentElement.dataset.ui=m.uiMode}catch(e){}` }} /></head>
      <body><I18n locale={locale} messages={messages}><ToastProvider>{children}</ToastProvider></I18n></body>
    </html>
  );
}
