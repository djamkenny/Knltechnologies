import { osModules } from './business-os';

export const moduleCatalogue = [
  ...osModules.map(x => ({ ...x, essential: x.key === 'home' || x.key === 'setup' || x.key === 'work' })),
  { key: 'store', label: 'My storefront', essential: false },
] as const;
export type BusinessModule = (typeof moduleCatalogue)[number]['key'];
export type ModuleSummary = { enabled: BusinessModule[]; available: BusinessModule[]; storeStatus: string; billing: boolean; partnerId: string; requests?: Record<string, string>; recruit?: boolean };
export const optionalModules = moduleCatalogue.filter(x => !x.essential);
export function effectiveModules(preferences: Record<string, boolean>, eligible: BusinessModule[]): BusinessModule[] {
  return moduleCatalogue.filter(x => x.essential || (eligible.includes(x.key) && preferences[x.key] !== false)).map(x => x.key);
}