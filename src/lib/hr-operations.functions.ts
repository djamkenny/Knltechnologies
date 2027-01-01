import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
const uuid = z.string().uuid();
export const getHiringOperations = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const { operationsScope } = await import('./hr-operations.server'); const s = await operationsScope(context.userId,'hiring');
  const [events,members] = await Promise.all([s.db.from('hr_hiring_events').select('*').eq('partner_id',s.partnerId).order('scheduled_at').limit(1000),s.db.from('hr_members').select('id,name').eq('partner_id',s.partnerId).eq('active',true).eq('role','recruiter')]);
  if (events.error || members.error) throw new Error('Could not load appointments.'); return {events:events.data ?? [],members:members.data ?? []};
});
export const saveHiringEvent = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:uuid.optional(),candidate_id:uuid,client_id:uuid.nullable(),member_id:uuid.nullable(),kind:z.enum(['screening','employer_interview','follow_up']),scheduled_at:z.string().datetime({offset:true}),location:z.string().trim().max(300),outcome:z.enum(['scheduled','attended','passed','not_suitable','hired','no_show','reschedule']),notes:z.string().trim().max(4000)}).parse(d)).handler(async ({data,context})=>{
  const { operationsScope,assertAgencyRecord } = await import('./hr-operations.server'); const s = await operationsScope(context.userId,'hiring');
  await assertAgencyRecord(s,'candidates',data.candidate_id); if(data.client_id) await assertAgencyRecord(s,'clients',data.client_id);
  if(data.kind==='employer_interview'&&!data.client_id) throw new Error('Choose the hiring company for this interview.');
  if(data.member_id && !(await s.db.from('hr_members').select('id').eq('id',data.member_id).eq('partner_id',s.partnerId).eq('role','recruiter').eq('active',true).maybeSingle()).data) throw new Error('Choose an active recruiter.');
  const {id,...values}=data; const row={...values,partner_id:s.partnerId,created_by:context.userId};
  const r=id?await s.db.from('hr_hiring_events').update(row).eq('id',id).eq('partner_id',s.partnerId).select('id').single():await s.db.from('hr_hiring_events').insert(row).select('id').single();
  if(r.error) throw new Error('Could not save the appointment.'); return {ok:true};
});
export const listAgencyDocuments = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
 const {operationsScope}=await import('./hr-operations.server');const s=await operationsScope(context.userId,'documents');const r=await s.db.from('hr_documents').select('*').eq('partner_id',s.partnerId).order('created_at',{ascending:false}).limit(1000);if(r.error)throw new Error('Could not load documents.');return r.data??[];
});
export const getApplicationDocuments = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator((d: unknown) => z.object({ response_id: uuid, feature: z.enum(['candidates', 'forms']) }).parse(d))
 .handler(async ({ data, context }) => {
  const { operationsScope } = await import('./hr-operations.server');
  const s = await operationsScope(context.userId, data.feature);
  const response = await s.db.from('recruit_form_responses').select('answers').eq('id', data.response_id).eq('partner_id', s.partnerId).single();
  if (response.error || !response.data) throw new Error('Application not found in your agency.');
  const candidate = await s.db.from('recruit_candidates').select('id').eq('response_id', data.response_id).eq('partner_id', s.partnerId).maybeSingle();
  if (candidate.error) throw new Error('Could not load application files.');
  if (!candidate.data) return [];
  const docs = await s.db.from('hr_documents').select('name,path').eq('partner_id', s.partnerId).eq('entity', 'candidates').eq('record_id', candidate.data.id);
  if (docs.error) throw new Error('Could not load application files.');
  const names = new Set(Object.values(response.data.answers as Record<string, string>).filter(v => v.startsWith('File: ')).flatMap(v => v.slice(6).split(', ').filter(Boolean)));
  return Promise.all((docs.data ?? []).filter(d => names.has(d.name)).map(async d => {
   const signed = await s.db.storage.from('hr-documents').createSignedUrl(d.path, 300, { download: d.name });
   if (signed.error || !signed.data) throw new Error('Could not prepare the file download. Please try again.');
   return { name: d.name, url: signed.data.signedUrl };
  }));
 });
export const uploadAgencyDocument = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>{
 if(!(d instanceof FormData))throw new Error('Choose a document.'); const meta=z.object({entity:z.enum(['clients','candidates','employees']),record_id:uuid,category:z.string().trim().min(1).max(80)}).parse(Object.fromEntries(d));const file=d.get('file');if(!(file instanceof File)||file.size===0||file.size>10*1024*1024)throw new Error('Choose a file under 10 MB.');return {...meta,file};
}).handler(async ({data,context})=>{
 const {operationsScope,assertAgencyRecord}=await import('./hr-operations.server');const s=await operationsScope(context.userId,'documents');await assertAgencyRecord(s,data.entity,data.record_id);
 const allowed=['application/pdf','image/jpeg','image/png','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain','text/csv'];if(!allowed.includes(data.file.type))throw new Error('Use PDF, Word, images, text or CSV.');
 const name=data.file.name.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,150);const path=`${s.partnerId}/${crypto.randomUUID()}/${name}`;const bucket=s.db.storage.from('hr-documents');const up=await bucket.upload(path,await data.file.arrayBuffer(),{contentType:data.file.type,upsert:false});if(up.error)throw new Error('Document upload failed.');
 const r=await s.db.from('hr_documents').insert({partner_id:s.partnerId,entity:data.entity,record_id:data.record_id,category:data.category,name,path,mime_type:data.file.type,size_bytes:data.file.size,uploaded_by:context.userId});if(r.error){await bucket.remove([path]);throw new Error('Could not save document details.');}return {ok:true};
});
export const downloadAgencyDocument = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:uuid}).parse(d)).handler(async ({data,context})=>{
 const {operationsScope}=await import('./hr-operations.server');const s=await operationsScope(context.userId,'documents');const d=await s.db.from('hr_documents').select('path,name').eq('id',data.id).eq('partner_id',s.partnerId).single();if(!d.data)throw new Error('Document not found.');const r=await s.db.storage.from('hr-documents').createSignedUrl(d.data.path,60,{download:d.data.name});if(!r.data)throw new Error('Could not download.');return {url:r.data.signedUrl};
});
export const deleteAgencyDocument = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:uuid}).parse(d)).handler(async ({data,context})=>{
 const {operationsScope}=await import('./hr-operations.server');const s=await operationsScope(context.userId,'documents');if(!s.owner)throw new Error('Only the owner can delete documents.');const d=await s.db.from('hr_documents').select('path').eq('id',data.id).eq('partner_id',s.partnerId).single();if(!d.data)throw new Error('Document not found.');const rm=await s.db.storage.from('hr-documents').remove([d.data.path]);if(rm.error)throw new Error('Could not remove file.');const r=await s.db.from('hr_documents').delete().eq('id',data.id).eq('partner_id',s.partnerId);if(r.error)throw new Error('Could not remove document.');return {ok:true};
});
export const getSalaryFees = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
 const {operationsScope}=await import('./hr-operations.server');const s=await operationsScope(context.userId,'fees');const r=await s.db.from('hr_salary_fees').select('*').eq('partner_id',s.partnerId).order('period',{ascending:false}).limit(1000);if(r.error)throw new Error('Could not load fees.');return r.data??[];
});
export const saveSalaryFee = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:uuid.optional(),employee_id:uuid,period:z.string().regex(/^\d{4}-\d{2}-01$/),collection_months:z.number().int().min(1).max(60),salary:z.number().finite().min(0).max(1e9),percentage:z.number().finite().min(0).max(100),paid:z.number().finite().min(0),agreement:z.string().trim().min(1,'Record the agreed fee terms.').max(2000),notes:z.string().trim().max(2000)}).parse(d)).handler(async ({data,context})=>{
 const {operationsScope,assertAgencyRecord}=await import('./hr-operations.server');const s=await operationsScope(context.userId,'fees');await assertAgencyRecord(s,'employees',data.employee_id);const amount=Math.round(data.salary*data.percentage)/100;if(data.paid>amount)throw new Error('Received payment cannot exceed the agreed fee.');const {id,...v}=data;const r=id?await s.db.from('hr_salary_fees').update(v).eq('id',id).eq('partner_id',s.partnerId).select('*').single():await s.db.from('hr_salary_fees').insert({...v,partner_id:s.partnerId,created_by:context.userId}).select('*').single();if(r.error)throw new Error(r.error.code==='23505'?'This employee already has a fee for that month. Edit the existing record.':'Could not save the fee.');return r.data;
});
