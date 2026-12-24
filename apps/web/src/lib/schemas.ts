import { BATCH_STATUSES, RESOURCES, type Resource } from '@ps/shared';
import type { FormField } from '@/components/form';

/** Turns a shared resource definition into form fields: what is required comes first, the rest is under "more details". Simple Mode asks only what is required. */
export const resourceFields = (r: Resource, simple = false): FormField[] => r.fields.filter((f) => !r.readOnly?.includes(f.name)).map((f) => ({ ...f, more: !f.required && (simple || !f.list || !!f.auto) }));
export const fieldsOf = (key: string, only: string[]): FormField[] => only.map((n) => ({ ...RESOURCES[key].fields.find((f) => f.name === n)! }));
export const NEXT: Record<string, string[]> = { PLANNED: ['ORDERED', 'RECEIVED', 'ACTIVE'], ORDERED: ['RECEIVED', 'ACTIVE'], RECEIVED: ['ACTIVE'], ACTIVE: ['COMPLETED', 'CLOSED'], TRANSFERRED: ['CLOSED'], COMPLETED: ['CLOSED', 'ACTIVE'], SOLD: ['CLOSED'], CLOSED: ['ARCHIVED'], ARCHIVED: [] } satisfies Record<(typeof BATCH_STATUSES)[number], string[]>;
export const choices = (t: (k: string) => string, list: readonly string[]) => list.map((v) => ({ value: v, label: t(`e.${v}`) }));
