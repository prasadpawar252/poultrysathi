'use client';
import { Art } from '@/components/art';
import { LanguageButtons } from '@/components/language';
import { Logo } from '@/components/logo';
import { Button, Speak } from '@/components/ui';
import { useT } from '@/lib/i18n';

const DAY = [['tasks', 'land.d1', '6:30'], ['feed', 'land.d2', '8:00'], ['egg', 'land.d3', '11:00'], ['health', 'land.d4', '4:00'], ['money', 'land.d5', '7:30']] as const;
const MORE = [['shed', 'farms'], ['stock', 'stock'], ['people', 'people'], ['hatchery', 'hatchery'], ['truck', 'deliveries'], ['report', 'reports']] as const;
export default function Landing() {
  const t = useT();
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-4"><Logo /><Button asChild kind="outline"><a href="/login">{t('ui.logIn')}</a></Button></header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-14 pt-4 md:grid-cols-[1.1fr_1fr] md:pt-10">
          <div className="space-y-6"><h1 className="text-4xl leading-tight sm:text-5xl">{t('land.title')}</h1><p className="max-w-xl text-xl text-muted">{t('land.sub')}</p>
            <div className="max-w-md"><p className="mb-2 font-medium">{t('ui.chooseLanguage')}</p><LanguageButtons /></div>
            <div className="flex flex-wrap gap-3"><Button asChild size="lg"><a href="/register">{t('land.start')}</a></Button><Speak text={() => `${t('land.title')} ${t('land.sub')}`} label={t('ui.listen')} className="min-h-14 rounded-2xl px-6" /></div></div>
          <div className="relative mx-auto w-full max-w-sm">
            <Art name="hen" className="w-full rounded-[3rem]" />
            <p className="absolute -left-2 top-4 max-w-[13rem] rounded-2xl rounded-bl-none border border-line bg-surface p-3 text-lg font-semibold shadow-lg">{t('land.bubble1')}</p>
            <p className="absolute -bottom-4 right-0 max-w-[14rem] rounded-2xl rounded-tr-none bg-brand p-3 text-lg font-semibold text-brand-ink shadow-lg">{t('land.bubble2')}</p></div>
        </section>
        <section className="border-y border-line bg-surface"><div className="mx-auto max-w-6xl px-4 py-14"><h2 className="mb-8 text-3xl">{t('land.dayTitle')}</h2>
          <ol className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">{DAY.map(([art, key, at]) => <li key={key}><Art name={art} className="mb-3 size-20" /><p className="font-display font-bold text-brand-text"><time>{at}</time></p><p className="text-lg">{t(key)}</p></li>)}</ol></div></section>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2"><div><h2 className="mb-3 text-3xl">{t('land.businessTitle')}</h2><p className="text-lg text-muted">{t('land.businessText')}</p></div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">{MORE.map(([art, k]) => <li key={k} className="flex items-center gap-3 font-medium"><Art name={art} className="size-12" />{t(`nav.${k}`)}</li>)}</ul></section>
        <section className="mx-auto max-w-6xl px-4 pb-16"><div className="flex flex-wrap items-center gap-6 rounded-3xl bg-sun-soft p-6 text-sun-ink sm:p-10"><Art name="sync" className="size-24" /><div className="min-w-0 flex-1 basis-64"><h2 className="text-2xl">{t('land.offlineTitle')}</h2><p className="text-lg">{t('land.offlineText')}</p></div><Button asChild size="lg"><a href="/register">{t('land.start')}</a></Button></div></section>
      </main>
      <footer className="border-t border-line px-4 py-6 text-center text-muted">{t('land.tagline')}</footer>
    </div>
  );
}
