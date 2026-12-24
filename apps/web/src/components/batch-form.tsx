'use client';
import { useMemo } from 'react';
import { useFmt, useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { Form, post, useRefChoices, type FormField } from './form';

/** Purpose, stage, sex, breed and shell colour stay separate questions; the bird type only fills in the usual answers. */
export function BatchForm({ onDone, farmId, simple }: { onDone: (b: any) => void; farmId?: string; simple?: boolean }) {
  const t = useT(); const f = useFmt(); const s = useSession(); const cats = useRefChoices('categories'); const of = (v: any) => cats.rows?.find((c) => c.id === v.categoryId);
  const fields = useMemo<FormField[]>(() => {
    const more = { more: true } as const; const live = (v: any) => (v.status || 'ACTIVE') === 'ACTIVE';
    return [
      { name: 'farmId', type: 'ref', ref: 'farms', required: true }, { name: 'categoryId', type: 'ref', ref: 'categories', required: true, label: t('batch.whichBirds') }, { name: 'shedId', type: 'ref', ref: 'sheds', required: true },
      { name: 'initialCount', type: 'int', required: true, min: 1, show: (v) => !of(v)?.tracksSex }, { name: 'femaleCount', type: 'int', required: true, min: 1, show: (v) => !!of(v)?.tracksSex }, { name: 'maleCount', type: 'int', required: true, show: (v) => !!of(v)?.tracksSex },
      { name: 'hatchDate', type: 'date', required: true, hint: t('batch.hatchHint') }, { name: 'placementDate', type: 'date', required: true, default: f.today() }, { name: 'purchaseCost', type: 'money' },
      { name: 'breedId', type: 'ref', ref: 'breeds', ...more }, { name: 'supplierId', type: 'ref', ref: 'suppliers', ...more }, { name: 'sex', type: 'enum', options: ['MALE', 'FEMALE', 'MIXED', 'UNKNOWN'], ...more, show: (v) => !of(v)?.tracksSex }, { name: 'stage', type: 'enum', options: ['CHICK', 'GROWER', 'PULLET', 'ADULT', 'LAYING', 'BREEDER'], ...more }, { name: 'eggShellColour', type: 'enum', options: ['WHITE', 'BROWN', 'OTHER', 'NOT_APPLICABLE'], ...more },
      ...(simple ? [] : [{ name: 'targetWeightG', type: 'int', ...more }, { name: 'feedProgramme', type: 'long', label: t('batch.feedProgramme'), ...more }, { name: 'vetProgramme', type: 'long', label: t('batch.vetProgramme'), ...more }, { name: 'status', type: 'enum', options: ['ACTIVE', 'PLANNED', 'ORDERED', 'RECEIVED'], default: 'ACTIVE', required: true, hint: t('batch.statusHint'), ...more } as FormField] as FormField[]), { name: 'notes', type: 'long', ...more, show: live },
    ];
  }, [cats.rows, t, f, simple]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Form fields={fields} values={{ farmId: farmId ?? s.farmId }} override={{ SHED_OVER_CAPACITY: 'acceptOverCapacity' }} submit={(v, id) => post('batches')({ ...v, initialCount: v.initialCount ?? Number(v.maleCount ?? 0) + Number(v.femaleCount ?? 0) }, id)} onDone={onDone} button={t('batch.start')} />;
}
