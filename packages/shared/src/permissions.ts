export const MODULES = ['farm', 'batch', 'daily', 'employee', 'attendance', 'payroll', 'task', 'inventory', 'purchase', 'health', 'authorize', 'hatchery', 'logistics', 'finance', 'report', 'ai', 'admin'] as const;
export type Module = (typeof MODULES)[number];
export type Permission = `${Module}:${'read' | 'write'}`;

export const ROLES = ['BUSINESS_OWNER', 'FARM_OWNER', 'FARM_MANAGER', 'SHED_SUPERVISOR', 'FARM_EMPLOYEE', 'HATCHERY_MANAGER', 'HATCHERY_EMPLOYEE', 'VETERINARIAN', 'ACCOUNTANT', 'FEED_STORE_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'DRIVER', 'AUDITOR'] as const;
export type Role = (typeof ROLES)[number];

const rw = (...m: Module[]): Permission[] => m.flatMap((x) => [`${x}:read`, `${x}:write`] as Permission[]);
const r = (...m: Module[]): Permission[] => m.map((x) => `${x}:read` as Permission);

/** `authorize` is the right to approve health protocols and release quarantined stock. Only a veterinarian holds it. */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  BUSINESS_OWNER: rw('farm', 'batch', 'daily', 'employee', 'attendance', 'payroll', 'task', 'inventory', 'purchase', 'health', 'hatchery', 'logistics', 'finance', 'report', 'ai', 'admin'),
  FARM_OWNER: rw('farm', 'batch', 'daily', 'employee', 'attendance', 'payroll', 'task', 'inventory', 'purchase', 'health', 'hatchery', 'logistics', 'finance', 'report', 'ai'),
  FARM_MANAGER: [...rw('farm', 'batch', 'daily', 'employee', 'attendance', 'task', 'inventory', 'purchase', 'health', 'logistics', 'ai'), ...r('hatchery', 'report')],
  SHED_SUPERVISOR: [...rw('daily', 'attendance', 'task', 'ai'), ...r('farm', 'batch', 'inventory', 'health')],
  FARM_EMPLOYEE: [...rw('daily'), ...r('farm', 'batch', 'task')],
  HATCHERY_MANAGER: [...rw('hatchery', 'task', 'attendance', 'logistics', 'ai'), ...r('farm', 'batch', 'inventory', 'employee', 'report')],
  HATCHERY_EMPLOYEE: [...rw('hatchery'), ...r('farm', 'task')],
  VETERINARIAN: [...rw('health', 'authorize', 'ai'), ...r('farm', 'batch', 'daily', 'inventory', 'hatchery', 'report', 'task')],
  ACCOUNTANT: [...rw('finance', 'payroll', 'report'), ...r('farm', 'batch', 'employee', 'attendance', 'purchase', 'inventory', 'logistics')],
  FEED_STORE_MANAGER: [...rw('inventory', 'purchase'), ...r('farm', 'batch', 'task')],
  INVENTORY_MANAGER: [...rw('inventory', 'purchase', 'report'), ...r('farm', 'batch', 'task', 'health')],
  DELIVERY_MANAGER: [...rw('logistics', 'task'), ...r('farm', 'batch', 'hatchery', 'employee')],
  DRIVER: r('farm', 'task', 'logistics'),
  AUDITOR: r('farm', 'batch', 'daily', 'employee', 'attendance', 'payroll', 'task', 'inventory', 'purchase', 'health', 'hatchery', 'logistics', 'finance', 'report'),
};
/** Roles that may switch to Professional Mode. */
export const PRO_ROLES: readonly Role[] = ROLES.filter((x) => !['FARM_EMPLOYEE', 'HATCHERY_EMPLOYEE', 'DRIVER'].includes(x));
