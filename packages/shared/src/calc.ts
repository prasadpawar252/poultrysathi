/** Deterministic poultry and business formulas. See docs/SPECIFICATION.md for definitions. */
export interface Result { value: number | null; missing: string[]; notes?: string[] }

const ok = (value: number, dp = 2, notes?: string[]): Result => ({ value: round(value, dp), missing: [], ...(notes?.length ? { notes } : {}) });
const miss = (...missing: string[]): Result => ({ value: null, missing });
type N = number | null | undefined;
const has = (x: N): x is number => typeof x === 'number' && Number.isFinite(x);

export function round(n: number, dp = 2): number {
  // toPrecision removes binary noise (1000.5 * 92.35 is stored as 92396.17499...) so that halves round up as on an invoice.
  const scaled = Number((Math.abs(n) * 10 ** dp).toPrecision(15));
  return n < 0 ? -Math.round(scaled) / 10 ** dp : Math.round(scaled) / 10 ** dp;
}
function ratio(num: N, den: N, numName: string, denName: string, scale = 100, dp = 2): Result {
  const m = [...(has(num) ? [] : [numName]), ...(has(den) && den > 0 ? [] : [denName])];
  return m.length ? miss(...m) : ok(((num as number) / (den as number)) * scale, dp);
}

/** Whole days from `from` to `to`; both are calendar dates (YYYY-MM-DD or midnight UTC). */
export function daysBetween(from: string | Date, to: string | Date): number {
  const d = (x: string | Date) => Date.parse((typeof x === 'string' ? x : x.toISOString()).slice(0, 10) + 'T00:00:00Z');
  return Math.round((d(to) - d(from)) / 86_400_000);
}
export const birdAgeDays = (hatchDate: string | Date, on: string | Date) => daysBetween(hatchDate, on);
/** Day 0 to 6 is week 1. */
export const birdWeek = (ageDays: number) => Math.floor(Math.max(0, ageDays) / 7) + 1;

export function birdBalance(b: { opening: number; incoming?: number; mortality?: number; culls?: number; outgoing?: number }): number {
  return b.opening + (b.incoming ?? 0) - (b.mortality ?? 0) - (b.culls ?? 0) - (b.outgoing ?? 0);
}
export const dailyMortalityPct = (deaths: N, opening: N) => ratio(deaths, opening, 'mortality', 'openingBirds');
export const cumulativeMortalityPct = (deaths: N, birdsIn: N) => ratio(deaths, birdsIn, 'mortality', 'birdsPlaced');
export function livabilityPct(deaths: N, culls: N, birdsIn: N): Result {
  const r = ratio((deaths ?? 0) + (culls ?? 0), birdsIn, 'mortality', 'birdsPlaced');
  return r.value === null ? r : ok(100 - r.value);
}
export function averageWeight(weights: readonly number[]): Result {
  return weights.length ? ok(weights.reduce((a, b) => a + b, 0) / weights.length) : miss('weights');
}
export function averageDailyGain(first: { ageDays: number; averageG: number } | null, last: { ageDays: number; averageG: number } | null): Result {
  if (!first || !last || last.ageDays <= first.ageDays) return miss('twoWeighings');
  return ok((last.averageG - first.averageG) / (last.ageDays - first.ageDays));
}
export const feedPerBird = (feedKg: N, birds: N) => ratio(feedKg, birds, 'feedKg', 'liveBirds', 1, 3);

/**
 * FCR = feed consumed / live weight gained, where gain = weight of live birds + weight of birds sold - weight placed.
 * Dead and culled birds add feed but no weight, so losses worsen the ratio. Transfers make the ratio incomplete.
 */
export function fcr(i: { feedKg: N; liveBirds: N; averageG: N; soldKg?: number; placedBirds?: number; placedAverageG?: number; missingFeedDays?: number; hasTransfers?: boolean }): Result {
  const m: string[] = [];
  if (!has(i.feedKg) || i.feedKg <= 0) m.push('feedKg');
  if (!has(i.liveBirds)) m.push('liveBirds');
  if (!has(i.averageG) && (i.liveBirds ?? 0) > 0) m.push('averageWeight');
  if (m.length) return miss(...m);
  const gainKg = ((i.liveBirds as number) * (i.averageG ?? 0)) / 1000 + (i.soldKg ?? 0) - ((i.placedBirds ?? 0) * (i.placedAverageG ?? 0)) / 1000;
  if (gainKg <= 0) return miss('weightGain');
  const notes = [...(i.missingFeedDays ? ['MISSING_FEED_DAYS'] : []), ...(i.hasTransfers ? ['HAS_TRANSFERS'] : [])];
  return ok((i.feedKg as number) / gainKg, 3, notes);
}
export const UNIFORMITY_MIN_SAMPLE = 30;
export function uniformityPct(weights: readonly number[] | null | undefined): Result {
  if (!weights || weights.length < UNIFORMITY_MIN_SAMPLE) return miss('thirtyWeights');
  const mean = weights.reduce((a, b) => a + b, 0) / weights.length;
  return ok((weights.filter((w) => Math.abs(w - mean) <= mean * 0.1).length / weights.length) * 100);
}
export const henDayPct = (eggs: N, hensAlive: N) => ratio(eggs, hensAlive, 'eggs', 'hens');
export const henHousedPct = (totalEggs: N, hensHoused: N, days: N) =>
  ratio(totalEggs, has(hensHoused) && has(days) ? hensHoused * days : null, 'eggs', 'hensHoused');
export const fertilityPct = (fertile: N, checked: N) => ratio(fertile, checked, 'fertileEggs', 'eggsChecked');
export const hatchOfSetPct = (hatched: N, eggsSet: N) => ratio(hatched, eggsSet, 'chicksHatched', 'eggsSet');
export const hatchOfFertilePct = (hatched: N, fertile: N) => ratio(hatched, fertile, 'chicksHatched', 'fertileEggs');
export const costPer = (cost: N, units: N, unitName: string) => ratio(cost, units, 'cost', unitName, 1, 2);

/** Average uses only days with a record, so a forgotten entry does not make stock look as if it lasts longer. */
export function stockCoverDays(stock: N, dailyUse: readonly number[]): Result {
  if (!has(stock)) return miss('stock');
  const used = dailyUse.filter((x) => x > 0);
  if (!used.length) return miss('feedUse');
  return ok(stock / (used.reduce((a, b) => a + b, 0) / used.length), 1);
}

export interface PayInput { basis: 'MONTHLY' | 'DAILY' | 'HOURLY'; rate: number; daysInMonth: number; payableDays: number; hours: number; overtimeHours: number; overtimeRate: number; allowances: number; bonus: number; deductions: number; advanceOutstanding: number; maxAdvanceRecoveryPct?: number }
/** Advance recovery is capped (default 50% of earnings) so that a payslip never goes negative. */
export function payslip(i: PayInput) {
  const basePay = i.basis === 'MONTHLY' ? (i.rate * Math.min(i.payableDays, i.daysInMonth)) / i.daysInMonth : i.basis === 'DAILY' ? i.rate * i.payableDays : i.rate * i.hours;
  const overtimePay = i.overtimeHours * i.overtimeRate;
  const earned = basePay + overtimePay + i.allowances + i.bonus - i.deductions;
  const advanceRecovery = Math.max(0, Math.min(i.advanceOutstanding, (Math.max(0, earned) * (i.maxAdvanceRecoveryPct ?? 50)) / 100));
  return { basePay: round(basePay), overtimePay: round(overtimePay), advanceRecovery: round(advanceRecovery), netPay: round(Math.max(0, round(earned) - round(advanceRecovery))) };
}
export function invoiceTotals(units: number, unitPrice: number, taxRate: number) {
  const subtotal = round(units * unitPrice); const tax = round((subtotal * taxRate) / 100);
  return { subtotal, tax, total: round(subtotal + tax) };
}

/** Splits an issue across lots. FEFO: earliest expiry first; FIFO: earliest received first. Expired and held lots are skipped. */
export function allocateLots<T extends { id: string; available: number; expiresOn: string | null; receivedAt: string; status: string }>(lots: readonly T[], quantity: number, rule: string, today: string) {
  const usable = lots.filter((l) => l.available > 0 && l.status === 'AVAILABLE' && (!l.expiresOn || l.expiresOn >= today));
  usable.sort((a, b) => (rule === 'FIFO' ? 0 : (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999')) || a.receivedAt.localeCompare(b.receivedAt));
  const picks: { lot: T; quantity: number }[] = []; let left = quantity;
  for (const lot of usable) { if (left <= 0) break; const q = Math.min(left, lot.available); picks.push({ lot, quantity: round(q, 3) }); left = round(left - q, 3); }
  return { picks, shortfall: Math.max(0, left) };
}
