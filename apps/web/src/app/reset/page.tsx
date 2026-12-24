'use client';
import { useState } from 'react';
import { AuthPage } from '@/components/auth-page';
import { Form } from '@/components/form';
import { Button, Notice } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

export default function Reset() {
  const t = useT(); const [done, set] = useState(false);
  return <AuthPage title={t('auth.newPassword')} help={t('auth.passwordHint')} art="settings">{done ? <div className="space-y-4"><Notice tone="good">{t('auth.passwordChanged')}</Notice><Button asChild size="lg" className="w-full"><a href="/login">{t('ui.logIn')}</a></Button></div>
    : <Form confirm={false} success={null} fields={[{ name: 'password', type: 'password', label: t('auth.newPassword'), required: true }]} submit={(v) => api('auth/reset', 'POST', { ...v, token: new URLSearchParams(location.search).get('token') ?? '' })} onDone={() => set(true)} />}</AuthPage>;
}
