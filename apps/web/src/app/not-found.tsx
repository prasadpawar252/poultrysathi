'use client';
import { Button, Empty } from '@/components/ui';
import { useT } from '@/lib/i18n';
export default function NotFound() { const t = useT(); return <main className="mx-auto max-w-lg p-6"><Empty title={t('ui.pageNotFound')} action={<Button asChild><a href="/app">{t('nav.home')}</a></Button>} /></main>; }
