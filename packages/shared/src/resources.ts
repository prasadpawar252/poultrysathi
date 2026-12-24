import { z } from 'zod';
import * as E from './enums.js';
import type { Module } from './permissions.js';

/** One definition drives API validation, database access, forms and tables for master data. */
export type FieldType = 'text' | 'long' | 'int' | 'number' | 'money' | 'date' | 'time' | 'bool' | 'enum' | 'ref' | 'phone' | 'email';
export interface Field { name: string; type: FieldType; required?: boolean; options?: readonly string[]; ref?: string; min?: number; max?: number; list?: boolean; default?: unknown; /** Prefix of a code the server gives when the person leaves it empty. */ auto?: string }
export interface Resource { key: string; model: string; module: Module; farm: 'required' | 'optional' | 'none' | 'self'; title: string; search: string[]; fields: Field[]; readOnly?: string[]; create?: boolean; update?: boolean; order?: string; archive?: string; /** A second module whose writers may add (but not see or change) rows. */ addWith?: Module; /** resources whose farm is authoritative when it names both */ }

type Opt = Partial<Field> & { l?: boolean };
const f = (type: FieldType) => (name: string, o: Opt = {}): Field => { const { l, ...rest } = o; return { name, type, list: l, ...rest }; };
const text = f('text'), long = f('long'), int = f('int'), num = f('number'), money = f('money'), date = f('date'), bool = f('bool'), phone = f('phone'), email = f('email'), time = f('time');
const en = (name: string, options: readonly string[], o: Opt = {}) => f('enum')(name, { options, ...o });
const ref = (name: string, r: string, o: Opt = {}) => f('ref')(name, { ref: r, ...o });
const R = { required: true, l: true } as const; const L = { l: true } as const;
const farm = ref('farmId', 'farms', R);
const WORKING = ['WORKING', 'NEEDS_SERVICE', 'BROKEN', 'RETIRED'] as const;
const ACTIVE = ['ACTIVE', 'INACTIVE', 'ARCHIVED'] as const;

const list: Resource[] = [
  { key: 'business-units', model: 'businessUnit', module: 'admin', farm: 'none', title: 'name', search: ['name'], fields: [text('name', R), long('notes', L)] },
  { key: 'farms', model: 'farm', module: 'farm', farm: 'self', title: 'name', search: ['name', 'village', 'district'], archive: 'ARCHIVED', fields: [text('name', R), text('ownerName', L), phone('phone', L), text('village', L), text('taluka'), text('district', L), text('state'), text('pinCode'), long('address'), int('capacity', L), ref('businessUnitId', 'business-units'), text('registrationNo'), num('latitude', { min: -90, max: 90 }), num('longitude', { min: -180, max: 180 }), en('status', ACTIVE, L)] },
  { key: 'sheds', model: 'shed', module: 'farm', farm: 'required', title: 'name', search: ['name', 'code'], archive: 'ARCHIVED', fields: [farm, text('code', { auto: 'S' }), text('name', R), int('capacity', { ...R, min: 1 }), num('lengthM'), num('widthM'), en('ventilation', ['OPEN_SIDED', 'TUNNEL', 'ENVIRONMENT_CONTROLLED']), text('coolingSystem'), text('heatingSystem'), int('feeders'), int('drinkers'), text('waterSystem'), en('status', ['ACTIVE', 'CLEANING', 'EMPTY', 'ARCHIVED'], L)] },
  { key: 'equipment', model: 'equipment', module: 'farm', farm: 'required', title: 'name', search: ['name'], fields: [farm, ref('shedId', 'sheds', L), text('name', R), en('type', ['FAN', 'COOLING_PAD', 'HEATER', 'FEEDER', 'DRINKER', 'GENERATOR', 'SENSOR', 'REFRIGERATOR', 'OTHER_ITEM'], R), text('serialNo'), date('purchaseDate'), date('lastServiceDate', L), date('nextServiceDate', L), en('status', WORKING, L), long('notes')] },
  { key: 'care-logs', model: 'careLog', module: 'daily', farm: 'required', title: 'subject', search: ['subject'], update: false, order: 'date', fields: [farm, ref('shedId', 'sheds', L), ref('hatcheryId', 'hatcheries'), en('type', ['CLEANING', 'DISINFECTION', 'VISITOR', 'PEST_CONTROL', 'MAINTENANCE', 'CALIBRATION', 'PROTECTIVE_GEAR', 'HYGIENE', 'FARM_CHECK'], R), date('date', R), text('subject', R), text('doneBy', L), bool('passed', { l: true, default: true }), long('notes')] },
  { key: 'alert-thresholds', model: 'alertThreshold', module: 'farm', farm: 'optional', title: 'metric', search: ['metric'], fields: [ref('farmId', 'farms', L), en('metric', ['SHED_TEMPERATURE', 'SHED_HUMIDITY', 'SHED_AMMONIA', 'OUTSIDE_TEMPERATURE', 'DAILY_MORTALITY_PCT', 'STOCK_COVER_DAYS'], R), num('minValue', L), num('maxValue', L), text('approvedBy', R), text('source', R), bool('active', { default: true })] },
  { key: 'categories', model: 'poultryCategory', module: 'batch', farm: 'none', title: 'nameEn', search: ['nameEn', 'nameMr', 'nameHi', 'aliases'], fields: [text('code', R), text('purpose', R), text('nameEn', R), text('nameMr', L), text('nameHi', L), text('aliases', L), en('eggShellColour', E.SHELL_COLOURS, R), en('defaultStage', E.STAGES), en('defaultSex', E.SEXES), bool('tracksEggs'), bool('tracksHatchingEggs'), bool('tracksSex'), bool('marketsByWeight'), bool('active', { default: true })] },
  { key: 'breeds', model: 'breed', module: 'batch', farm: 'none', title: 'name', search: ['name', 'localAlias'], fields: [text('name', R), ref('categoryId', 'categories', L), en('eggShellColour', E.SHELL_COLOURS, { l: true, default: 'NOT_APPLICABLE' }), text('localAlias', L), text('manualSource', L), long('notes')] },
  { key: 'breed-targets', model: 'breedTarget', module: 'batch', farm: 'none', title: 'metric', search: ['metric'], order: 'ageDays', fields: [ref('breedId', 'breeds', R), int('ageDays', R), en('metric', ['BODY_WEIGHT_G', 'DAILY_FEED_G', 'CUMULATIVE_FEED_G', 'FCR', 'HEN_DAY_PCT', 'LIVABILITY_PCT'], R), en('sex', E.SEXES, { l: true, default: 'MIXED' }), num('value', R), text('source', R)] },
  { key: 'employees', model: 'employee', module: 'employee', farm: 'required', title: 'name', search: ['name', 'code', 'phone'], archive: 'LEFT', fields: [farm, text('code', { auto: 'E' }), text('name', R), en('position', E.POSITIONS, R), phone('phone', L), email('email'), long('address'), text('emergencyContact'), ref('shedId', 'sheds'), ref('managerId', 'employees'), text('department'), date('joiningDate', { required: true }), en('employmentType', ['PERMANENT', 'CONTRACT', 'DAILY_WAGE', 'SEASONAL']), int('annualLeaveDays', { default: 12 }), en('status', ['ACTIVE', 'ON_LEAVE', 'LEFT'], L)] },
  { key: 'pay-rates', model: 'employee', module: 'payroll', farm: 'required', title: 'name', search: ['name', 'code'], create: false, readOnly: ['code', 'name'], fields: [farm, text('code', L), text('name', L), en('payBasis', ['MONTHLY', 'DAILY', 'HOURLY'], R), money('payRate', R), money('overtimeRate', L), money('monthlyAllowance', L)] },
  { key: 'shifts', model: 'shift', module: 'attendance', farm: 'required', title: 'name', search: ['name'], fields: [farm, text('name', R), en('type', ['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL', 'CUSTOM'], R), time('startTime', R), time('endTime', R)] },
  { key: 'shift-assignments', model: 'shiftAssignment', module: 'attendance', farm: 'required', title: 'id', search: [], fields: [farm, ref('employeeId', 'employees', R), ref('shiftId', 'shifts', R), date('fromDate', R), date('toDate', L)] },
  { key: 'holidays', model: 'holiday', module: 'attendance', farm: 'optional', title: 'name', search: ['name'], order: 'date', fields: [date('date', R), text('name', R), ref('farmId', 'farms', L)] },
  { key: 'advances', model: 'employeeAdvance', module: 'payroll', farm: 'required', title: 'date', search: ['notes'], update: false, order: 'date', readOnly: ['recovered'], fields: [farm, ref('employeeId', 'employees', R), date('date', R), money('amount', { ...R, min: 1 }), money('recovered', L), long('notes')] },
  { key: 'trainings', model: 'trainingRecord', module: 'employee', farm: 'required', title: 'topic', search: ['topic'], order: 'date', fields: [farm, ref('employeeId', 'employees', R), text('topic', R), en('type', ['SAFETY', 'HYGIENE', 'CLEANING', 'DISINFECTION', 'BIOSECURITY', 'PROTECTIVE_GEAR', 'VISITOR', 'SKILL'], R), date('date', R), date('expiresOn', L), text('trainer'), bool('completed', { l: true, default: true }), long('notes')] },
  { key: 'reminder-rules', model: 'reminderRule', module: 'task', farm: 'required', title: 'title', search: ['title'], fields: [farm, text('title', R), long('instructions'), en('frequency', ['ONCE', 'DAILY', 'WEEKLY', 'EVERY_N_DAYS', 'BIRD_AGE'], R), int('everyDays', { l: true, min: 1 }), int('fromAgeDays'), int('toAgeDays'), date('startDate', L), date('endDate'), ref('categoryId', 'categories'), ref('employeeId', 'employees', L), bool('active', { l: true, default: true })] },
  { key: 'suppliers', model: 'supplier', module: 'purchase', farm: 'none', title: 'name', search: ['name', 'phone', 'categories'], archive: 'ARCHIVED', fields: [text('name', R), text('categories', L), text('contactName', L), phone('phone', L), email('email'), long('address'), text('gstin'), text('paymentTerms'), en('status', ACTIVE, L)] },
  { key: 'products', model: 'product', module: 'inventory', farm: 'none', title: 'name', search: ['name', 'code', 'brand'], fields: [text('code', { auto: 'P' }), text('name', R), en('category', E.PRODUCT_CATEGORIES, R), en('feedType', E.FEED_TYPES), en('unit', E.UNITS, R), text('brand', L), text('manufacturer'), ref('supplierId', 'suppliers'), num('packSize'), num('reorderLevel', { l: true, default: 0 }), en('issueRule', ['FEFO', 'FIFO'], { default: 'FEFO' }), money('purchasePrice', L), num('storageMinC', { min: -100 }), num('storageMaxC', { min: -100 }), int('withdrawalDays'), long('specification'), long('storageInstructions'), bool('active', { default: true })] },
  { key: 'locations', model: 'stockLocation', module: 'inventory', farm: 'required', title: 'name', search: ['name'], archive: 'ARCHIVED', fields: [farm, text('name', R), en('type', ['STORE', 'REFRIGERATOR', 'FREEZER', 'SHED_STORE', 'EGG_ROOM'], R), ref('hatcheryId', 'hatcheries'), num('minC', { l: true, min: -100 }), num('maxC', { l: true, min: -100 }), en('status', ACTIVE, L)] },
  { key: 'health-programmes', model: 'healthProgrammeItem', module: 'health', farm: 'optional', title: 'name', search: ['name'], order: 'ageDays', readOnly: ['status', 'authorizedByName'], fields: [text('name', R), en('kind', ['VACCINE', 'HEALTH_CHECK'], R), int('ageDays', R), ref('categoryId', 'categories', L), ref('breedId', 'breeds'), ref('farmId', 'farms', L), ref('productId', 'products', L), text('route'), text('sourceProtocol', R), long('instructions'), text('status', L), text('authorizedByName', L)] },
  { key: 'health-observations', model: 'healthObservation', module: 'health', addWith: 'daily', farm: 'required', title: 'signs', search: ['signs'], order: 'date', fields: [farm, ref('batchId', 'batches', R), date('date', R), long('signs', R), en('severity', ['LOW', 'MEDIUM', 'HIGH'], R), int('affectedCount', L), bool('vetRequired', L), en('status', ['OPEN', 'VET_INFORMED', 'RESOLVED'], L), long('outcome')] },
  { key: 'hatcheries', model: 'hatchery', module: 'hatchery', farm: 'required', title: 'name', search: ['name'], fields: [farm, text('name', R), int('capacity', R), text('location', L), en('status', ACTIVE, L)] },
  { key: 'machines', model: 'hatcheryMachine', module: 'hatchery', farm: 'required', title: 'code', search: ['code'], fields: [farm, ref('hatcheryId', 'hatcheries', R), text('code', R), en('type', ['SETTER', 'HATCHER'], R), int('capacity', { ...R, min: 1 }), en('status', WORKING, L), date('lastCalibrated', L)] },
  { key: 'customers', model: 'customer', module: 'logistics', farm: 'none', title: 'name', search: ['name', 'phone'], archive: 'ARCHIVED', fields: [text('name', R), phone('phone', L), long('address', L), text('gstin'), money('creditLimit'), en('status', ACTIVE, L)] },
  { key: 'vehicles', model: 'vehicle', module: 'logistics', farm: 'none', title: 'number', search: ['number'], fields: [text('number', R), en('type', ['TRUCK', 'PICKUP', 'VAN', 'TEMPO', 'TWO_WHEELER'], R), text('capacity', L), ref('driverId', 'employees', L), date('insuranceExpiry', L), date('permitExpiry', L), date('lastServiceDate'), en('status', ['AVAILABLE', 'IN_USE', 'NEEDS_SERVICE', 'RETIRED'], L)] },
];
/** Read-only here; written by domain services. Lets pickers resolve them. */
list.push({ key: 'batches', model: 'batch', module: 'batch', farm: 'required', title: 'code', search: ['code'], create: false, update: false, fields: [farm, text('code', L), en('status', E.BATCH_STATUSES, L), date('placementDate', L), int('liveCount', L)] });

export const RESOURCES: Record<string, Resource> = Object.fromEntries(list.map((r) => [r.key, r]));

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'INVALID_DATE').refine((s) => !Number.isNaN(Date.parse(s)), 'INVALID_DATE');
const blank = (v: unknown) => (v === '' || v === undefined ? null : v);
export function fieldSchema(x: Field): z.ZodType {
  let s: z.ZodType;
  switch (x.type) {
    case 'int': s = z.coerce.number('REQUIRED').int('WHOLE_NUMBER').min(x.min ?? 0, 'TOO_SMALL').max(x.max ?? 2_000_000_000, 'TOO_LARGE'); break;
    case 'number': case 'money': s = z.coerce.number('REQUIRED').min(x.min ?? 0, 'TOO_SMALL').max(x.max ?? 99_999_999_999, 'TOO_LARGE'); break;
    case 'date': s = isoDate; break;
    case 'time': s = z.string().regex(/^\d{2}:\d{2}$/, 'INVALID_TIME'); break;
    case 'bool': s = z.boolean(); break;
    case 'enum': s = z.enum(x.options as [string, ...string[]], 'REQUIRED'); break;
    case 'ref': s = z.uuid('REQUIRED'); break;
    case 'email': s = z.email('INVALID_EMAIL'); break;
    case 'phone': s = z.string().regex(/^\+?[0-9 -]{7,16}$/, 'INVALID_PHONE'); break;
    case 'long': s = z.string().trim().max(4000, 'TOO_LONG'); break;
    default: s = z.string().trim().max(200, 'TOO_LONG');
  }
  if (x.required) return x.type === 'text' || x.type === 'long' ? (s as z.ZodString).min(1, 'REQUIRED') : z.preprocess((v) => (v === '' || v === null ? undefined : v), s);
  return z.preprocess(blank, s.nullable()).optional();
}
export function resourceSchema(r: Resource, partial = false) {
  const shape = Object.fromEntries(r.fields.filter((x) => !r.readOnly?.includes(x.name)).map((x) => [x.name, fieldSchema(x)]));
  const s = z.strictObject(shape);
  return partial ? s.partial() : s;
}
