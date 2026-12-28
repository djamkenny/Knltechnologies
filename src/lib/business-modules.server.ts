import type { SupabaseClient } from '@supabase/supabase-js';
import { effectiveModules, moduleCatalogue, type BusinessModule, type ModuleSummary } from './business-modules';
import { featuresFor } from './plans';
import { resolveCallerScope } from './account-scope.server';
import { recruitModules } from './business-os';

export async function modulesForPartner(partnerId: string): Promise<ModuleSummary> {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const [p, profiles, prefs, reqs, bp] = await Promise.all([
    db.from('partners').select('plan,plan_price,is_internal,status').eq('id',partnerId).maybeSingle(),
    db.from('profiles').select('id,email').eq('partner_id',partnerId),
    db.from('business_module_preferences').select('module_id,enabled').eq('partner_id',partnerId),
    db.from('module_requests').select('module_id,status').eq('partner_id',partnerId),
    db.from('hr_agencies').select('active').eq('partner_id',partnerId).maybeSingle(),
  ]);
  if (p.error || profiles.error || prefs.error || !p.data) throw new Error('Could not load your account modules.');
  const partner = p.data;
  const ids = (profiles.data ?? []).map(x => x.id);
  const emails = (profiles.data ?? []).map(x => x.email).filter((x): x is string => Boolean(x));
  const [stores, byUser, byEmail] = await Promise.all([
    ids.length ? db.from('storefronts').select('id,user_id').in('user_id',ids) : Promise.resolve({data:[],error:null}),
    ids.length ? db.from('seller_applications').select('status,wants_store,store_id,store_plan,created_at').in('user_id',ids) : Promise.resolve({data:[],error:null}),
    emails.length ? db.from('seller_applications').select('status,wants_store,store_id,store_plan,created_at').in('email',emails) : Promise.resolve({data:[],error:null}),
  ]);
  if (stores.error || byUser.error || byEmail.error) throw new Error('Could not verify store access.');
  const apps = [...(byUser.data ?? []),...(byEmail.data ?? [])].sort((a,b)=>b.created_at.localeCompare(a.created_at));
  const app = apps[0];
  const storeStatus = app?.status === 'declined' ? 'declined' : app?.status === 'pending' && app.wants_store ? 'pending' : stores.data?.length && (!app || app.status === 'approved') ? 'approved' : 'not_requested';
  const subscription = Number(partner.plan_price) > 0 && ['ignite','engine','enterprise'].includes(partner.plan);
  const eligible = moduleCatalogue.filter(x => x.key !== 'store').map(x => x.key) as BusinessModule[];
  // Existing free business tools remain available; paid generation/social tools require a real subscription.
  const paid: BusinessModule[] = ['content','social','marketing'];
  const features = featuresFor(partner.plan,Boolean(partner.is_internal));
  const requests = Object.fromEntries((reqs.data ?? []).map(x => [x.module_id, x.status])) as Record<string,string>;
  // Extra tools are unlocked by admin approval of a request (or automatically on a plan that includes them).
  const available = eligible.filter(x => !paid.includes(x) || requests[x] === 'approved' || ((subscription || partner.is_internal) && features.includes('content')));
  // An agency's recruitment tools need both KnL registration and a paid month.
  const recruitOn = Boolean(bp.data?.active) && Boolean(await (await import('./hr-plan.server')).agencyPlanUntil(partnerId));
  const availableFinal = available.filter(x => recruitOn || !(recruitModules as readonly string[]).includes(x));
  available.length = 0; available.push(...availableFinal);
  if (storeStatus === 'approved' && (subscription || partner.is_internal) && features.includes('store')) available.push('store');
  const preferences = Object.fromEntries((prefs.data ?? []).map(x => [x.module_id,x.enabled]));
  // Recruitment tools belong only to HR agencies registered by KnL admins.
  const recruit = recruitOn;
  for (const k of recruitModules) if (!recruit) preferences[k] = false; else if (preferences[k] === undefined) preferences[k] = true;
  if (preferences['agent'] === false) preferences['assistants'] = false;
  return {partnerId,available,enabled:effectiveModules(preferences,available),storeStatus,billing:subscription || Boolean(app?.wants_store && app.store_plan !== ''),requests,recruit};
}

export async function modulesForUser(sb: SupabaseClient, userId: string) {
  let scope = await resolveCallerScope(sb,userId);
  if (!scope.partnerId) {
    const { ensureWorkspace } = await import('./workspace.server');
    await ensureWorkspace(userId);
    scope = await resolveCallerScope(sb,userId);
  }
  if (!scope.partnerId) throw new Error('No business account is linked to your login.');
  const summary = await modulesForPartner(scope.partnerId);
  if (scope.isAdmin) return { ...summary, recruit:false, requests:{}, enabled: moduleCatalogue.map(x=>x.key), available: moduleCatalogue.map(x=>x.key), billing:true };
  return summary;
}

export async function assertUserModule(sb: SupabaseClient, userId: string, key: BusinessModule) {
  const scope = await resolveCallerScope(sb,userId);
  if (scope.isAdmin) return;
  const summary = await modulesForUser(sb,userId);
  if (!summary.enabled.includes(key)) throw new Error('This tool is not enabled for your account. Manage modules in Settings.');
}

export async function storeModuleActive(storeId: string) {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const {data:store} = await db.from('storefronts').select('user_id').eq('id',storeId).maybeSingle();
  if (!store) return false;
  const {data:profile} = await db.from('profiles').select('partner_id').eq('id',store.user_id).maybeSingle();
  if (!profile?.partner_id) return false;
  return (await modulesForPartner(profile.partner_id)).enabled.includes('store');
}