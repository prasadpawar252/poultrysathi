import type { ReactNode } from 'react';

/** Hand-drawn pictures so that a screen can be used without reading. All share one line weight and palette. */
const L = '#2b3a26', RED = '#e2553a', BEAK = '#f2a32b', CREAM = '#fff8e8', GREEN = '#4fa565', SUN = '#f8cf57', BLUE = '#6bb6e8', BROWN = '#c98a4b', GREY = '#cfd6cb';
const hen = (
  <>
    <path d="M27 15c-1-4 2-7 4-4 1-4 6-4 6 0 3-1 5 2 3 5" fill={RED} />
    <path d="M12 27c-2 14 5 25 20 25 13 0 20-8 20-20 0-5-2-9-4-13-3-6-17-7-19 1-1 5-1 9-6 10-5 0-8-6-11-3Z" fill={CREAM} />
    <path d="M22 35c4 8 14 8 18 0" fill="#f6dfb4" /><path d="m48 23 8 3-7 4" fill={BEAK} /><path d="M46 31c4 1 4 7 0 7-3 0-3-5 0-7Z" fill={RED} />
    <circle cx="41" cy="22" r="2" fill={L} stroke="none" /><path d="M27 52v6m-3 0h6m7-6v6m-3 0h6" />
  </>
);
const ART: Record<string, ReactNode> = {
  hen,
  chick: <><circle cx="32" cy="36" r="17" fill={SUN} /><path d="M31 19c-2-4 1-7 2-7m0 7c1-4 4-5 5-4" /><circle cx="26" cy="32" r="2" fill={L} stroke="none" /><circle cx="39" cy="32" r="2" fill={L} stroke="none" /><path d="m29 37 4-2 4 2-4 4Z" fill={BEAK} /><path d="M26 53v5m12-5v5M16 38c-3 1-4 4-3 7m35-7c3 1 4 4 3 7" /></>,
  egg: <><path d="M9 40c0 9 10 14 23 14s23-5 23-14Z" fill={BROWN} /><path d="M9 40h46M14 46h36" /><path d="M14 40c0-9 4-16 9-16s9 7 9 16Z" fill={CREAM} /><path d="M32 40c0-9 4-16 9-16s9 7 9 16Z" fill="#eec08f" /><path d="M23 40c0-12 4-21 9-21s9 9 9 21Z" fill="#fff" /></>,
  feed: <><path d="M17 17c-4 12-5 26-2 37h34c3-11 2-25-2-37Z" fill="#e6c48c" /><path d="M17 17c4-4 26-4 30 0-5 4-25 4-30 0Z" fill="#f5e2bd" /><path d="M32 46V29m0 6c-6 0-7-5-7-5 6 0 7 5 7 5Zm0-1c6 0 7-5 7-5-6 0-7 5-7 5Zm0 9c-6 0-7-5-7-5 6 0 7 5 7 5Zm0-1c6 0 7-5 7-5-6 0-7 5-7 5Z" fill={SUN} /></>,
  water: <><path d="M32 8c8 11 16 20 16 30a16 16 0 0 1-32 0c0-10 8-19 16-30Z" fill={BLUE} /><path d="M24 38c0 5 3 8 7 9" stroke="#fff" strokeWidth="3" /></>,
  dead: <><path d="M10 45c0-9 8-16 21-16 12 0 20 5 20 12 0 6-6 9-14 9H16c-4 0-6-2-6-5Z" fill={GREY} /><path d="M50 38c5-1 8 3 7 7-1 3-5 5-9 4" fill={GREY} /><path d="m50 41 3 3m0-3-3 3" /><path d="M56 47l4 2-5 1" fill={BEAK} /><path d="M24 29V17m-4 0h8m4 11 3-11m-3 0h7" /><path d="M20 41c5 4 13 4 17-1" /></>,
  scale: <><path d="M18 26c0-8 28-8 28 0" fill={CREAM} /><rect x="12" y="26" width="40" height="28" rx="5" fill={GREEN} /><path d="M10 26h44" /><circle cx="32" cy="40" r="9" fill="#fff" /><path d="m32 40 4-5" /></>,
  health: <><path d="m20 44 22-22 8 8-22 22Z" fill="#fff" /><path d="m24 40 4 4m1-9 4 4m1-9 4 4" /><path d="m28 52-8-8-3 11ZM42 22l8 8 4-4-8-8Zm6-1 5-5m-3-3 6 6M17 55l-7 5" fill={BLUE} /></>,
  truck: <><path d="M5 20h33v27H5Z" fill={GREEN} /><path d="M38 28h11l9 10v9H38Z" fill={CREAM} /><path d="M43 32h5l5 6H43Z" fill={BLUE} /><circle cx="17" cy="48" r="6" fill="#59624f" /><circle cx="47" cy="48" r="6" fill="#59624f" /><path d="M15 34c0-5 2-8 5-8s5 3 5 8c0 6-10 6-10 0Z" fill="#fff" /></>,
  money: <><rect x="7" y="17" width="44" height="27" rx="4" fill={GREEN} /><circle cx="29" cy="30" r="7" fill={CREAM} /><path d="M26 28h6m-6 3h6m-5 0 4 4" strokeWidth="2" /><ellipse cx="46" cy="50" rx="11" ry="4.5" fill={SUN} /><path d="M35 44v6m22-6v6" /><ellipse cx="46" cy="44" rx="11" ry="4.5" fill={SUN} /></>,
  people: <><circle cx="23" cy="22" r="8" fill="#d99a62" /><path d="M14 20c1-10 17-10 18 0-5 1-13 1-18 0Z" fill={SUN} /><path d="M8 54c0-14 30-14 30 0Z" fill={GREEN} /><circle cx="44" cy="26" r="7" fill="#b97845" /><path d="M36 27c0-13 17-13 16 1l-2 6-1-10c-5 0-9-1-13 3Z" fill={RED} /><path d="M39 54h18c0-12-10-16-19-11" fill={BLUE} /></>,
  shed: <><path d="M6 28 32 12l26 16" fill={RED} /><path d="M6 28 32 12l26 16Z" fill={RED} /><path d="M11 28h42v26H11Z" fill={CREAM} /><path d="M26 54V39h12v15" fill={BROWN} /><path d="M16 34h6v7h-6Zm26 0h6v7h-6Z" fill={BLUE} /></>,
  hatchery: <><rect x="9" y="10" width="46" height="46" rx="5" fill={GREY} /><rect x="15" y="16" width="34" height="28" rx="3" fill="#ffe4a3" /><path d="M19 40c0-11 4-17 7.5-17S34 29 34 40Z" fill="#fff" /><circle cx="40" cy="35" r="5" fill={SUN} /><path d="m45 35 3 1-3 1M15 41h34M16 50h12m14 0h.1m6 0h.1" /></>,
  tasks: <><rect x="13" y="12" width="38" height="46" rx="5" fill="#fff" /><rect x="24" y="7" width="16" height="10" rx="3" fill={SUN} /><path d="m20 28 3 3 5-6m-8 17 3 3 5-6" stroke={GREEN} strokeWidth="3.5" /><path d="M33 29h11M33 43h11" /></>,
  calendar: <><rect x="9" y="13" width="46" height="42" rx="5" fill="#fff" /><path d="M9 26h46V18a5 5 0 0 0-5-5H14a5 5 0 0 0-5 5Z" fill={RED} /><path d="M20 8v10M44 8v10" /><path d="M18 34h6m5 0h6m5 0h6m-28 10h6m5 0h6" strokeWidth="4" /></>,
  guide: <><path d="M32 18c-7-5-16-5-24-3v35c8-2 17-2 24 3 7-5 16-5 24-3V15c-8-2-17-2-24 3Z" fill={CREAM} /><path d="M32 18v35M15 25c4-1 8 0 11 1m-11 8c4-1 8 0 11 1" /><path d="M39 40c0-7 3-12 6-12s6 5 6 12c0 5-12 5-12 0Z" fill={SUN} /></>,
  report: <><rect x="11" y="8" width="42" height="48" rx="4" fill="#fff" /><path d="M19 46V34h6v12Zm10 0V26h6v20Zm10 0V20h6v26Z" fill={GREEN} /><path d="M17 46h30" /></>,
  stock: <><path d="M8 24 32 13l24 11v28H8Z" fill={GREY} /><path d="M15 34h16v18H15Z" fill="#e6c48c" /><path d="M33 34h16v18H33Zm-9-14h16v14H24Z" fill={BROWN} /><path d="M23 34v7m18-7v7m-9-21v6" /></>,
  heat: <><circle cx="42" cy="21" r="8" fill={SUN} /><path d="M42 6v3m13 12h3M53 11l-2 2m2 18-2-2" /><path d="M19 13a5 5 0 0 1 10 0v23a10 10 0 1 1-10 0Z" fill="#fff" /><path d="M24 25v15" stroke={RED} strokeWidth="4" /><circle cx="24" cy="44" r="5" fill={RED} stroke="none" /></>,
  alert: <><path d="M32 9 58 54H6Z" fill={SUN} /><path d="M32 25v14" strokeWidth="4.5" /><path d="M32 46v.5" strokeWidth="5" /></>,
  settings: <><path d="M10 20h44M10 33h44M10 46h44" strokeWidth="4" /><circle cx="42" cy="20" r="6" fill={SUN} /><circle cx="22" cy="33" r="6" fill={GREEN} /><circle cx="38" cy="46" r="6" fill={BLUE} /></>,
  ask: <><path d="M8 14h48v31H30L18 55V45H8Z" fill="#fff" /><path d="M27 25c0-7 11-7 11 0 0 5-6 4-6 9" strokeWidth="3.5" /><path d="M32 39.5v.1" strokeWidth="4.5" /></>,
  cart: <><path d="M7 14h7l6 27h28l6-20H17" fill={SUN} /><circle cx="24" cy="50" r="4" fill="#59624f" /><circle cx="44" cy="50" r="4" fill="#59624f" /></>,
  sync: <><path d="M20 45a12 12 0 0 1-2-24 15 15 0 0 1 29 3 11 11 0 0 1-2 21Z" fill={BLUE} /><path d="M32 52V32m-7 7 7-7 7 7" strokeWidth="3.5" /></>,
};
export type ArtName = keyof typeof ART;
export function Art({ name, className = 'size-14', plain }: { name: string; className?: string; plain?: boolean }) {
  return (
    <svg viewBox={plain ? '0 0 64 64' : '-5 -5 74 74'} aria-hidden className={`${className} shrink-0 ${plain ? '' : 'rounded-2xl bg-[#e7f2dd]'}`} fill="none" stroke={L} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {ART[name] ?? ART.hen}
    </svg>
  );
}
