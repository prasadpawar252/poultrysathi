/**
 * Age-based management activities. They say WHAT to check and WHEN to look, never a target number: feed quantity,
 * temperature, weight and vaccination come from the farm's own breed manual and veterinarian-approved programme.
 * titleKey and reasonKey are translated by the client.
 */
export interface Activity { code: string; purposes: string[] | '*'; from: number; to: number; every: number; sop?: string; priority?: 'HIGH' }
const MEAT = ['BROILER', 'COCKEREL_GROWOUT'];
const LAY = ['LAYER', 'LAYER_BREEDER', 'BROILER_BREEDER'];
const BREED = ['LAYER_BREEDER', 'BROILER_BREEDER'];
const YOUNG = ['LAYER', 'LAYER_BREEDER', 'BROILER_BREEDER', 'PULLET_GROWOUT'];

export const ACTIVITIES: Activity[] = [
  { code: 'DAILY_RECORD', purposes: '*', from: 0, to: 9999, every: 1, sop: 'MORTALITY_RECORDING', priority: 'HIGH' },
  { code: 'CHICK_PLACEMENT', purposes: '*', from: 0, to: 0, every: 1, sop: 'CHICK_PLACEMENT', priority: 'HIGH' },
  { code: 'BROODING_CHECK', purposes: '*', from: 0, to: 14, every: 1, sop: 'DAILY_INSPECTION', priority: 'HIGH' },
  { code: 'WATER_CHECK', purposes: '*', from: 0, to: 9999, every: 2, sop: 'WATER_INSPECTION' },
  { code: 'WEIGHING', purposes: '*', from: 7, to: 126, every: 7, sop: 'WEIGHT_SAMPLING' },
  { code: 'WEIGHING_MONTHLY', purposes: LAY, from: 154, to: 9999, every: 28, sop: 'WEIGHT_SAMPLING' },
  { code: 'LITTER_CHECK', purposes: '*', from: 3, to: 9999, every: 3, sop: 'DAILY_INSPECTION' },
  { code: 'VENTILATION_CHECK', purposes: '*', from: 7, to: 9999, every: 3, sop: 'DAILY_INSPECTION' },
  { code: 'MORTALITY_REVIEW', purposes: '*', from: 7, to: 9999, every: 7 },
  { code: 'FEED_STOCK_CHECK', purposes: '*', from: 0, to: 9999, every: 7, sop: 'FEED_STORAGE' },
  { code: 'SHED_CLEANING', purposes: '*', from: 7, to: 9999, every: 7, sop: 'SHED_CLEANING' },
  { code: 'MARKET_PLANNING', purposes: MEAT, from: 28, to: 9999, every: 7 },
  { code: 'UNIFORMITY_REVIEW', purposes: YOUNG, from: 28, to: 126, every: 28, sop: 'WEIGHT_SAMPLING' },
  { code: 'LAY_TRANSITION', purposes: YOUNG, from: 105, to: 133, every: 14 },
  { code: 'EGG_COLLECTION', purposes: LAY, from: 126, to: 9999, every: 1, sop: 'EGG_COLLECTION', priority: 'HIGH' },
  { code: 'EGG_QUALITY', purposes: LAY, from: 133, to: 9999, every: 7, sop: 'EGG_GRADING' },
  { code: 'MALE_FEMALE_REVIEW', purposes: BREED, from: 140, to: 9999, every: 14 },
  { code: 'FERTILITY_REVIEW', purposes: BREED, from: 182, to: 9999, every: 14 },
];
export function activitiesOn(purpose: string, ageDays: number): Activity[] {
  return ACTIVITIES.filter((a) => (a.purposes === '*' || a.purposes.includes(purpose)) && ageDays >= a.from && ageDays <= a.to && (ageDays - a.from) % a.every === 0);
}
