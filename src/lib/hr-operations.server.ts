import { memberHasFeature, type HrFeature } from './hr';
export async function operationsScope(userId: string, feature: HrFeature = 'candidates') {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const seat = (await db.from('hr_members').select('*').eq('user_id', userId).maybeSingle()).data;
  const agency = seat ? (await db.from('hr_agencies').select('*').eq('partner_id', seat.partner_id).maybeSingle()).data : (await db.from('hr_agencies').select('*').eq('owner_user_id', userId).maybeSingle()).data;
  if (!agency?.active || (seat && !seat.active)) throw new Error('Your agency access is not active.');
  await (await import('./hr-plan.server')).assertAgencyPlan(agency.partner_id);
  if (seat) {
    if (seat.role !== 'recruiter' && seat.role !== 'employee') throw new Error('Your agency owner has not enabled this tool for you.');
    if (!memberHasFeature(seat.role, seat.features, feature)) throw new Error('Your agency owner has not enabled this tool for you.');
  }
  if (feature === 'payroll' && seat) { const { agencyAddons } = await import('./hr-addons.server'); if (!(await agencyAddons(agency.partner_id)).payroll) throw new Error('Your agency needs the Payroll add-on.'); }
  return { db, partnerId: agency.partner_id, owner: !seat };
}
export async function assertAgencyRecord(scope: Awaited<ReturnType<typeof operationsScope>>, entity: 'clients'|'candidates'|'employees', id: string) {
  const tables = {clients:'recruit_clients', candidates:'recruit_candidates',employees:'recruit_employees'} as const;
  const { data } = await scope.db.from(tables[entity]).select('id').eq('id',id).eq('partner_id',scope.partnerId).maybeSingle();
  if (!data) throw new Error('Record not found in your agency.');
}
