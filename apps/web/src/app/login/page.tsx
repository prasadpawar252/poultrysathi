'use client';
import { AuthPage } from '@/components/auth-page';
import { Form } from '@/components/form';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';

export default function Login() {
  const t = useT(); const { locale } = useFmt();
  const done = () => { const n = new URLSearchParams(location.search).get('next'); location.assign(n && /^\/app(\/|\?|$)/.test(n) ? n : '/app'); };
  return <AuthPage title={t('auth.welcome')} help={t('auth.loginHelp')} art="hen" footer={<a className="font-semibold text-brand-text underline underline-offset-4" href="/register">{t('auth.newHere')}</a>}>
    <Form confirm={false} success={null} button={t('ui.logIn')} fields={[{ name: 'identifier', type: 'text', label: t('auth.phoneOrEmail'), required: true }, { name: 'password', type: 'password', required: true, min: 1 }]} submit={(v) => api('auth/login', 'POST', { ...v, locale })} onDone={done} />
    <p className="mt-4 text-center"><a className="inline-flex min-h-11 items-center text-brand-text underline underline-offset-4" href="/forgot">{t('auth.forgot')}</a></p></AuthPage>;
}
