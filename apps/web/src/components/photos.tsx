'use client';
import { Camera, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, raw } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { reload, useData } from '@/lib/session';
import { Button, errorText, useToast } from './ui';

function Thumb({ file }: { file: any }) {
  const [url, set] = useState<string>();
  useEffect(() => { let u: string | undefined; let live = true; if (file.mime.startsWith('image/')) void raw(`files/${file.id}`).then((r) => r.blob()).then((b) => { if (live) { u = URL.createObjectURL(b); set(u); } }).catch(() => undefined); return () => { live = false; if (u) URL.revokeObjectURL(u); }; }, [file]);
  const open = async () => { const b = await (await raw(`files/${file.id}`)).blob(); window.open(URL.createObjectURL(b), '_blank', 'noopener'); };
  return <button type="button" onClick={open} aria-label={file.fileName} className="grid size-24 place-items-center overflow-hidden rounded-xl border border-line bg-sunken">{url ? <img src={url} alt="" className="size-full object-cover" /> : <FileText className="size-8 text-muted" aria-hidden />}</button>;
}
/** Phone cameras make very large pictures; they are made smaller here to save the farmer's data. */
async function shrink(f: File): Promise<Blob> {
  if (!f.type.startsWith('image/')) return f;
  try { const b = await createImageBitmap(f); const k = Math.min(1, 1600 / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); return await new Promise((ok) => c.toBlob((x) => ok(x ?? f), 'image/jpeg', 0.82)); } catch { return f; }
}
export function Photos({ entity, id, canAdd = true, label }: { entity: string; id: string; canAdd?: boolean; label?: string }) {
  const t = useT(); const toast = useToast(); const input = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false); const q = useData<any[]>(`files?entity=${entity}&entityId=${id}`, { farm: false });
  const add = async (f?: File) => { if (!f) return; setBusy(true); try { const d = new FormData(); const s = await shrink(f); d.append('file', s, s === f ? f.name : f.name.replace(/\.\w+$/, '.jpg')); await raw(`files?entity=${entity}&entityId=${id}`, { method: 'POST', body: d }); toast(t('ui.photoAdded')); void reload(); } catch (e) { toast(errorText(t, e as ApiError), 'bad'); } finally { setBusy(false); if (input.current) input.current.value = ''; } };
  return <div><p className="mb-2 font-medium">{label ?? t('ui.photos')}</p><div className="flex flex-wrap gap-3">{q.data?.map((f) => <Thumb key={f.id} file={f} />)}{canAdd && <><input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => add(e.target.files?.[0])} /><Button kind="soft" className="size-24 flex-col text-sm" busy={busy} onClick={() => input.current?.click()}><Camera aria-hidden />{t('ui.addPhoto')}</Button></>}</div></div>;
}
