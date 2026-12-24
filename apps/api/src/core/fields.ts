import { isoDate } from '@ps/shared';
import { z } from 'zod';
/** Request building blocks shared by the domain services. Messages are translation codes. */
export const id = z.uuid('REQUIRED');
export const date = isoDate;
export const count = z.coerce.number().int('WHOLE_NUMBER').min(0, 'TOO_SMALL').max(100_000_000, 'TOO_LARGE');
export const amount = z.coerce.number().min(0, 'TOO_SMALL').max(9_999_999_999, 'TOO_LARGE');
export const positive = amount.refine((x) => x > 0, 'TOO_SMALL');
export const n = <T extends z.ZodType>(s: T) => z.preprocess((v) => (v === '' ? null : v), s.nullish());
export const txt = (m = 500) => n(z.string().trim().max(m, 'TOO_LONG'));
export const need = (m = 200) => z.string('REQUIRED').trim().min(1, 'REQUIRED').max(m, 'TOO_LONG');
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'INVALID_DATE');
export const FarmQuery = z.object({ farmId: z.uuid().optional(), date: date.optional(), from: date.optional(), to: date.optional(), month: month.optional(), status: z.string().max(200).optional(), batchId: z.uuid().optional(), hatcheryId: z.uuid().optional(), mine: z.string().optional() });
export type FarmQ = z.infer<typeof FarmQuery>;
