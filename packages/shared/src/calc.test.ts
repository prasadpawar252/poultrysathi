import { describe, expect, it } from 'vitest';
import * as c from './calc.js';

describe('birds', () => {
  it('balances the flock', () => expect(c.birdBalance({ opening: 5000, incoming: 100, mortality: 15, culls: 5, outgoing: 200 })).toBe(4880));
  it('daily mortality', () => expect(c.dailyMortalityPct(15, 5000).value).toBe(0.3));
  it('zero mortality is a real zero, not missing', () => expect(c.dailyMortalityPct(0, 5000)).toEqual({ value: 0, missing: [] }));
  it('names missing inputs', () => { expect(c.dailyMortalityPct(null, 5000).missing).toEqual(['mortality']); expect(c.dailyMortalityPct(3, 0).missing).toEqual(['openingBirds']); });
  it('cumulative mortality', () => expect(c.cumulativeMortalityPct(125, 5000).value).toBe(2.5));
  it('livability counts culls', () => expect(c.livabilityPct(100, 50, 5000).value).toBe(97));
  it('age and week', () => { expect(c.birdAgeDays('2026-12-01', '2026-12-24')).toBe(23); expect([0, 6, 7, 23].map(c.birdWeek)).toEqual([1, 1, 2, 4]); });
});
describe('growth', () => {
  it('average weight', () => { expect(c.averageWeight([1000, 1100, 1200]).value).toBe(1100); expect(c.averageWeight([]).value).toBeNull(); });
  it('daily gain needs two weighings', () => { expect(c.averageDailyGain({ ageDays: 7, averageG: 180 }, { ageDays: 14, averageG: 460 }).value).toBe(40); expect(c.averageDailyGain(null, { ageDays: 1, averageG: 1 }).missing).toEqual(['twoWeighings']); });
  it('feed per bird', () => expect(c.feedPerBird(500, 4900).value).toBe(0.102));
  it('FCR excludes chick weight and includes sold birds', () => {
    // 4,800 live x 2 kg = 9,600; + 200 kg sold; - 5,000 x 40 g = 200 -> 9,600 kg gain
    expect(c.fcr({ feedKg: 15360, liveBirds: 4800, averageG: 2000, soldKg: 200, placedBirds: 5000, placedAverageG: 40 }).value).toBe(1.6);
  });
  it('FCR flags gaps and never guesses weight', () => {
    expect(c.fcr({ feedKg: 100, liveBirds: 10, averageG: null }).missing).toEqual(['averageWeight']);
    expect(c.fcr({ feedKg: 100, liveBirds: 50, averageG: 1000, missingFeedDays: 2, hasTransfers: true }).notes).toEqual(['MISSING_FEED_DAYS', 'HAS_TRANSFERS']);
  });
  it('uniformity needs 30 birds', () => {
    expect(c.uniformityPct(Array(29).fill(1000)).value).toBeNull();
    expect(c.uniformityPct([...Array(27).fill(1000), 500, 1500, 1000]).value).toBe(93.33);
  });
});
describe('eggs and hatchery', () => {
  it('hen-day and hen-housed', () => { expect(c.henDayPct(900, 1000).value).toBe(90); expect(c.henHousedPct(27000, 1000, 30).value).toBe(90); });
  it('fertility', () => expect(c.fertilityPct(920, 1000).value).toBe(92));
  it('the two hatchabilities differ', () => { expect(c.hatchOfSetPct(828, 1000).value).toBe(82.8); expect(c.hatchOfFertilePct(828, 920).value).toBe(90); });
});
describe('money and stock', () => {
  it('unit costs', () => { expect(c.costPer(450000, 9600, 'kg').value).toBe(46.88); expect(c.costPer(100, 0, 'eggs').missing).toEqual(['eggs']); });
  it('stock cover ignores days without records', () => { expect(c.stockCoverDays(1000, [200, 0, 200]).value).toBe(5); expect(c.stockCoverDays(1000, []).missing).toEqual(['feedUse']); });
  it('invoice', () => expect(c.invoiceTotals(1000.5, 92.35, 5)).toEqual({ subtotal: 92396.18, tax: 4619.81, total: 97015.99 }));
  const pay = { rate: 15000, daysInMonth: 30, payableDays: 27, hours: 0, overtimeHours: 10, overtimeRate: 80, allowances: 500, bonus: 0, deductions: 0, advanceOutstanding: 2000 };
  it('monthly pay is prorated and recovers the advance', () => expect(c.payslip({ ...pay, basis: 'MONTHLY' })).toEqual({ basePay: 13500, overtimePay: 800, advanceRecovery: 2000, netPay: 12800 }));
  it('daily and hourly pay', () => { expect(c.payslip({ ...pay, basis: 'DAILY', rate: 450, advanceOutstanding: 0 }).basePay).toBe(12150); expect(c.payslip({ ...pay, basis: 'HOURLY', rate: 60, hours: 100, advanceOutstanding: 0 }).basePay).toBe(6000); });
  it('advance recovery is capped at half', () => expect(c.payslip({ ...pay, basis: 'DAILY', rate: 100, payableDays: 10, overtimeHours: 0, allowances: 0, advanceOutstanding: 9000 })).toMatchObject({ advanceRecovery: 500, netPay: 500 }));
  const lots = [
    { id: 'late', available: 100, expiresOn: '2027-06-01', receivedAt: '2026-01-01', status: 'AVAILABLE' },
    { id: 'soon', available: 30, expiresOn: '2027-01-01', receivedAt: '2026-02-01', status: 'AVAILABLE' },
    { id: 'expired', available: 99, expiresOn: '2026-12-01', receivedAt: '2025-01-01', status: 'AVAILABLE' },
    { id: 'held', available: 99, expiresOn: '2026-12-30', receivedAt: '2025-01-01', status: 'QUARANTINED' },
  ];
  const ids = (r: ReturnType<typeof c.allocateLots>) => r.picks.map((p) => [(p.lot as { id: string }).id, p.quantity]);
  it('FEFO skips expired and quarantined lots', () => expect(ids(c.allocateLots(lots, 50, 'FEFO', '2026-12-24'))).toEqual([['soon', 30], ['late', 20]]));
  it('FIFO uses receipt order', () => expect(ids(c.allocateLots(lots, 50, 'FIFO', '2026-12-24'))).toEqual([['late', 50]]));
  it('reports a shortfall', () => expect(c.allocateLots(lots, 500, 'FEFO', '2026-12-24').shortfall).toBe(370));
});
