'use client';
import { AuthPage } from '@/components/auth-page';
import { Form } from '@/components/form';
import { api } from '@/lib/api';
import { useFmt, useT } from '@/lib/i18n';

export default function Register() {
  const t = useT(); const { locale } = useFmt();
  return <AuthPage title={t('auth.create')} help={t('auth.createHelp')} art="shed" footer={<a className="font-semibold text-brand-text underline underline-offset-4" href="/login">{t('auth.haveAccount')}</a>}>
    <Form confirm={false} success={null} button={t('auth.create')} fields={[{ name: 'name', type: 'text', label: t('auth.yourName'), required: true }, { name: 'businessName', type: 'text', required: true }, { name: 'phone', type: 'phone', required: true, hint: t('auth.phoneHint') }, { name: 'password', type: 'password', required: true, hint: t('auth.passwordHint') }, { name: 'email', type: 'email', more: true }]} submit={(v) => api('auth/register', 'POST', { ...v, locale })} onDone={() => location.assign('/app/start')} /></AuthPage>;
}
