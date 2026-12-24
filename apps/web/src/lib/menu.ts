import type { Permission } from '@ps/shared';
export interface Item { key: string; href: string; art: string; need?: Permission }
/** One menu for both modes: a sidebar in Professional Mode, picture tiles in Simple Mode. */
export const MENU: { group: string; items: Item[] }[] = [
  { group: 'daily', items: [{ key: 'home', href: '/app', art: 'hen' }, { key: 'entry', href: '/app/entry', art: 'tasks', need: 'daily:write' }, { key: 'tasks', href: '/app/tasks', art: 'calendar', need: 'task:read' }, { key: 'advisor', href: '/app/advisor', art: 'ask', need: 'ai:read' }] },
  { group: 'birds', items: [{ key: 'batches', href: '/app/batches', art: 'chick', need: 'batch:read' }, { key: 'farms', href: '/app/farms', art: 'shed', need: 'farm:read' }, { key: 'health', href: '/app/health', art: 'health', need: 'health:read' }, { key: 'calendar', href: '/app/calendar', art: 'calendar', need: 'batch:read' }, { key: 'hatchery', href: '/app/hatchery', art: 'hatchery', need: 'hatchery:read' }] },
  { group: 'store', items: [{ key: 'stock', href: '/app/stock', art: 'stock', need: 'inventory:read' }, { key: 'purchases', href: '/app/purchases', art: 'cart', need: 'purchase:read' }] },
  { group: 'team', items: [{ key: 'people', href: '/app/people', art: 'people', need: 'attendance:read' }, { key: 'guides', href: '/app/guides', art: 'guide' }] },
  { group: 'business', items: [{ key: 'sales', href: '/app/sales', art: 'egg', need: 'finance:read' }, { key: 'deliveries', href: '/app/deliveries', art: 'truck', need: 'logistics:read' }, { key: 'finance', href: '/app/finance', art: 'money', need: 'finance:read' }, { key: 'reports', href: '/app/reports', art: 'report', need: 'report:read' }] },
  { group: 'other', items: [{ key: 'sync', href: '/app/sync', art: 'sync' }, { key: 'settings', href: '/app/settings', art: 'settings' }] },
];
