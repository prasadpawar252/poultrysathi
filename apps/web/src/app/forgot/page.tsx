'use client';
import { useState } from 'react';
import { AuthPage } from '@/components/auth-page';
import { Form } from '@/components/form';
import { Notice } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

export default function Forgot() {
  const t = useT(); const [sent, set] = useState(false);
  return <AuthPage title={t('auth.forgot')} help={t('auth.forgotHelp')} art="ask" footer={<a className="font-semibold text-brand-text underline underline-offset-4" href="/login">{t('ui.logIn')}</a>}>
    {sent ? <Notice tone="good">{t('auth.linkSent')}</Notice> : <Form confirm={false} success={null} button={t('auth.sendLink')} fields={[{ name: 'identifier', type: 'text', label: t('auth.phoneOrEmail'), required: true }]} submit={(v) => api('auth/forgot', 'POST', v)} onDone={() => set(true)} />}</AuthPage>;
}
