'use client';
import { useEffect, useRef } from 'react';
import { useT } from '@/lib/i18n';
import { Button } from './ui';

/** Draws with finger, pen or mouse. The strokes are always dark on white so that they can be read later. */
export function Signature({ onChange }: { onChange: (png: string | null) => void }) {
  const t = useT(); const ref = useRef<HTMLCanvasElement>(null); const drawing = useRef(false);
  const clear = () => { const c = ref.current!; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); onChange(null); };
  useEffect(() => { clear(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (e: React.PointerEvent) => { const c = ref.current!; const r = c.getBoundingClientRect(); return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height] as const; };
  return <div><canvas ref={ref} width={600} height={220} aria-label={t('del.signHere')} role="img" className="w-full touch-none rounded-xl border-2 border-dashed border-field bg-white"
    onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); const x = ref.current!.getContext('2d')!; x.strokeStyle = '#111'; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(...at(e)); }}
    onPointerMove={(e) => { if (!drawing.current) return; const x = ref.current!.getContext('2d')!; x.lineTo(...at(e)); x.stroke(); }} onPointerUp={() => { drawing.current = false; onChange(ref.current!.toDataURL('image/png')); }} /><Button kind="ghost" size="sm" onClick={clear}>{t('del.clearSign')}</Button></div>;
}
