import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { optionalModules, type BusinessModule } from './business-modules';

export const getMyModules = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const {modulesForUser} = await import('./business-modules.server');
  return modulesForUser(context.supabase,context.userId);
});

export const setMyModule = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({module:z.string(),enabled:z.boolean()}).strict().parse(d))
  .handler(async ({data,context})=>{
    if (!optionalModules.some(x=>x.key===data.module)) throw new Error('Invalid optional module.');
    const {modulesForUser} = await import('./business-modules.server');
    const summary = await modulesForUser(context.supabase,context.userId);
    const key = data.module as BusinessModule;
    if (data.enabled && !summary.available.includes(key)) throw new Error('This module is not available to your account yet.');
    if (!data.enabled && key==='agent' && summary.enabled.includes('assistants')) throw new Error('Turn off Virtual Assistants before the AI Business Agent.');
    if (data.enabled && key==='assistants' && !summary.enabled.includes('agent')) throw new Error('Enable the AI Business Agent first.');
    const {supabaseAdmin} = await import('@/integrations/supabase/client.server');
    const {error} = await supabaseAdmin.from('business_module_preferences').upsert({partner_id:summary.partnerId,module_id:key,enabled:data.enabled,updated_at:new Date().toISOString()},{onConflict:'partner_id,module_id'});
    if (error) throw new Error('Could not save your module selection.');
    return {ok:true};
  });

export const requestMyStore = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({plan:z.enum(['ignite','engine','enterprise'])}).strict().parse(d))
  .handler(async ({data,context})=>{
    const {modulesForUser} = await import('./business-modules.server');
    const summary = await modulesForUser(context.supabase,context.userId);
    if (summary.storeStatus!=='not_requested') throw new Error('Your store already has a request. Contact KnL for its review.');
    const {supabaseAdmin:db} = await import('@/integrations/supabase/client.server');
    const [{data:p},{data:me}] = await Promise.all([db.from('partners').select('name').eq('id',summary.partnerId).single(),db.from('profiles').select('email,full_name').eq('id',context.userId).single()]);
    if (!me?.email || !p) throw new Error('Complete your account details first.');
    const {data:existing,error:readError} = await db.from('seller_applications').select('id,status,wants_store').eq('email',me.email).maybeSingle();
    if (readError) throw new Error('Could not check your existing request.');
    if (existing?.wants_store || existing?.status==='declined') throw new Error('Contact KnL to review your existing request.');
    const row = {user_id:context.userId,email:me.email,full_name:me.full_name || p.name,business_name:p.name,wants_store:true,store_plan:data.plan,status:'pending',phone:'',region:'',about:''};
    const result = existing ? await db.from('seller_applications').update(row).eq('id',existing.id) : await db.from('seller_applications').insert(row);
    if (result.error) throw new Error('Could not submit your store request.');
    return {ok:true};
  });

export const getClientModules = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({partnerId:z.string().uuid()}).strict().parse(d))
  .handler(async ({data,context})=>{
    const {requireAdminScope} = await import('./account-scope.server');
    await requireAdminScope(context.supabase,context.userId);
    const {modulesForPartner} = await import('./business-modules.server');
    return modulesForPartner(data.partnerId);
  });
/** Client asks KnL admin to unlock an extra tool. No plan check — admin decides. */
export const requestModule = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({module:z.string(),note:z.string().max(500).optional()}).strict().parse(d))
  .handler(async ({data,context})=>{
    if (!optionalModules.some(x=>x.key===data.module) || data.module==='store') throw new Error('Invalid tool.');
    const {modulesForUser} = await import('./business-modules.server');
    const summary = await modulesForUser(context.supabase,context.userId);
    if (summary.available.includes(data.module as BusinessModule)) return {ok:true};
    const {supabaseAdmin:db} = await import('@/integrations/supabase/client.server');
    const {error} = await db.from('module_requests').upsert({partner_id:summary.partnerId,module_id:data.module,requested_by:context.userId,note:data.note ?? null,status:'pending',created_at:new Date().toISOString(),reviewed_at:null},{onConflict:'partner_id,module_id'});
    if (error) throw new Error('Could not send your request.');
    return {ok:true};
  });

export interface AdminRequestRow { id:string; kind:'tool'|'store'|'service'|'seller'; partner:string; title:string; detail:string|null; status:string; created_at:string }

/** Every request clients send to KnL, in one inbox. */
export const listAdminRequests = createServerFn({method:'GET'}).middleware([requireSupabaseAuth])
  .handler(async ({context}):Promise<AdminRequestRow[]>=>{
    const {requireAdminScope} = await import('./account-scope.server');
    await requireAdminScope(context.supabase,context.userId);
    const {supabaseAdmin:db} = await import('@/integrations/supabase/client.server');
    const [partners,mods,svc,apps] = await Promise.all([
      db.from('partners').select('id,name'),
      db.from('module_requests').select('*').order('created_at',{ascending:false}),
      db.from('service_requests').select('*').order('created_at',{ascending:false}).limit(200),
      db.from('seller_applications').select('id,business_name,full_name,email,status,wants_store,store_plan,created_at').order('created_at',{ascending:false}).limit(200),
    ]);
    const name = new Map((partners.data??[]).map(p=>[p.id,p.name]));
    const label = new Map(optionalModules.map(m=>[m.key as string,m.label]));
    const rows:AdminRequestRow[] = [
      ...(mods.data??[]).map(r=>({id:r.id,kind:'tool' as const,partner:name.get(r.partner_id)??'Unknown account',title:`Activate ${label.get(r.module_id)??r.module_id}`,detail:r.note,status:r.status,created_at:r.created_at})),
      ...(svc.data??[]).map(r=>({id:r.id,kind:'service' as const,partner:(r.partner_id&&name.get(r.partner_id))||r.requester_name||'Unknown',title:r.title,detail:[r.service,r.details].filter(Boolean).join(' — '),status:r.status,created_at:r.created_at})),
      ...(apps.data??[]).map(r=>({id:r.id,kind:(r.wants_store?'store':'seller') as 'store'|'seller',partner:r.business_name||r.full_name,title:r.wants_store?`KnL Mall store (${r.store_plan||'plan'})`:'Seller application',detail:r.email,status:r.status,created_at:r.created_at})),
    ];
    return rows.sort((a,b)=>b.created_at.localeCompare(a.created_at));
  });

export const reviewModuleRequest = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((d:unknown)=>z.object({id:z.string().uuid(),status:z.enum(['approved','declined'])}).strict().parse(d))
  .handler(async ({data,context})=>{
    const {requireAdminScope} = await import('./account-scope.server');
    await requireAdminScope(context.supabase,context.userId);
    const {supabaseAdmin:db} = await import('@/integrations/supabase/client.server');
    const {data:row,error} = await db.from('module_requests').update({status:data.status,reviewed_at:new Date().toISOString()}).eq('id',data.id).select('partner_id,module_id').single();
    if (error||!row) throw new Error('Could not update the request.');
    if (data.status==='approved') await db.from('business_module_preferences').upsert({partner_id:row.partner_id,module_id:row.module_id,enabled:true,updated_at:new Date().toISOString()},{onConflict:'partner_id,module_id'});
    return {ok:true};
  });
