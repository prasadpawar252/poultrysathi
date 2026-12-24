'use client';
import type { ReactNode } from 'react';
import { useT } from '@/lib/i18n';
import { Art } from './art';
import { LanguageButtons } from './language';
import { Logo } from './logo';
import { Card, Speak } from './ui';

export function AuthPage({ title, help, art, children, footer }: { title: string; help: string; art: string; children: ReactNode; footer?: ReactNode }) {
  const t = useT();
  return <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-5 p-4"><header className="flex items-center justify-between"><a href="/" className="rounded-xl"><Logo /></a><Speak text={() => `${title}. ${help}`} /></header>
    <section aria-label={t('ui.language')}><LanguageButtons /></section>
    <main><Card className="p-5 sm:p-7"><div className="mb-5 flex items-center gap-4"><Art name={art} className="size-16" /><div><h1 className="text-2xl">{title}</h1><p className="text-muted">{help}</p></div></div>{children}</Card></main>{footer && <footer className="text-center text-lg">{footer}</footer>}</div>;
}
