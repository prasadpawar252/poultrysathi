'use client';
import { Button, Empty } from '@/components/ui';
import { useT } from '@/lib/i18n';
export default function Failed({ reset }: { error: Error; reset: () => void }) { const t = useT(); return <main className="mx-auto max-w-lg p-6"><Empty art="alert" title={t('err.INTERNAL')} action={<Button onClick={reset}>{t('ui.tryAgain')}</Button>} /></main>; }
