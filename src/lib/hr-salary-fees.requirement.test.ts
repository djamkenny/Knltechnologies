import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createClient } from '@supabase/supabase-js';
const state=vi.hoisted(()=>({db:null as unknown, bodies:[] as Record<string,unknown>[]}));
vi.mock('@tanstack/react-start',()=>({createServerFn:()=>{
 let validator:(d:unknown)=>unknown=(d)=>d;
 const builder={middleware:()=>builder,inputValidator:(v:typeof validator)=>{validator=v;return builder;},handler:(h:(d:unknown)=>unknown)=>(input:{data:unknown})=>h({data:validator(input.data),context:{userId:'00000000-0000-4000-8000-000000000001'}})};return builder;
}}));
vi.mock('@/integrations/supabase/auth-middleware',()=>({requireSupabaseAuth:{}}));
vi.mock('@/integrations/supabase/client.server',()=>({get supabaseAdmin(){return state.db;}}));
import { saveSalaryFee } from './hr-operations.functions';
const employee='00000000-0000-4000-8000-000000000002';
beforeEach(()=>{
 state.bodies.length=0;
 const db=createClient('https://agency.example.test','public-test-key',{global:{fetch:async(url,init)=>{
 const address=String(url); if(!init?.body){const row=address.includes('hr_plan_payments')?[{status:'paid',active_until:'2999-01-01T00:00:00Z'}]:address.includes('hr_members')?null:address.includes('hr_agencies')?{partner_id:employee,active:true}:{id:employee};return new Response(JSON.stringify(row),{status:200,headers:{'Content-Type':'application/json'}});}
 const row=JSON.parse(String(init?.body)) as Record<string,unknown>;state.bodies.push(row);
 return new Response(JSON.stringify({...row,id:'fee',amount:Math.round(Number(row['salary'])*Number(row['percentage']))/100}),{status:200,headers:{'Content-Type':'application/json'}});
 }}});state.db=db;
});
const data={employee_id:employee,period:'2026-12-01',salary:2000,percentage:10,paid:0,agreement:'Employee agreed to the collection schedule.',notes:''};
describe('The agency fee is a percentage of the first salary, paid once or spread over months',()=>{
 it('The owner records a 10 percent fee on a first-month salary of GHS 2000 as GHS 200',async()=>{
 const result=await saveSalaryFee({data:{...data,collection_months:1}});expect(Number(result.amount)).toBe(200);expect(state.bodies).toHaveLength(1);expect(state.bodies[0]?.['collection_months']).toBe(1);
 });
 it('The owner spreads the same GHS 200 fee over three months without increasing the total',async()=>{
 const result=await saveSalaryFee({data:{...data,collection_months:3}});expect(Number(result.amount)).toBe(200);expect(state.bodies).toHaveLength(1);expect(state.bodies[0]?.['salary']).toBe(2000);expect(state.bodies[0]?.['collection_months']).toBe(3);
 });
});
