import { useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { getMyModules,setMyModule,requestMyStore,getClientModules,requestModule } from '@/lib/business-modules.functions';
import { optionalModules } from '@/lib/business-modules';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { plans,type PlanId } from '@/lib/plans';

export function ManageModules() {
  const fetch = useServerFn(getMyModules), save = useServerFn(setMyModule), request = useServerFn(requestMyStore), ask = useServerFn(requestModule);
  const qc = useQueryClient();
  const {data,error} = useQuery({queryKey:['business-modules'],queryFn:()=>fetch()});
  const [busy,setBusy] = useState<string|null>(null);
  const [plan,setPlan] = useState<PlanId>('ignite');
  const refresh = async()=>{await Promise.all([qc.invalidateQueries({queryKey:['business-modules']}),qc.invalidateQueries({queryKey:['os-home']}),qc.invalidateQueries({queryKey:['business-overview']})]);};
  async function change(key:string,enabled:boolean) {
    setBusy(key);
    try {await save({data:{module:key,enabled}});await refresh();toast.success(enabled?'Module enabled':'Module disabled');}
    catch(e){toast.error(e instanceof Error?e.message:'Could not save.');}finally{setBusy(null);}
  }
  async function ask_(key:string){
    setBusy(key);
    try{await ask({data:{module:key}});await refresh();toast.success('Request sent — KnL will switch it on after approval');}
    catch(e){toast.error(e instanceof Error?e.message:'Request failed');}finally{setBusy(null);}
  }
  return <section className="mb-6 border border-border bg-card p-5">
    <h2 className="text-lg font-semibold">Your tools</h2>
    <p className="mt-1 text-xs text-muted-foreground">Flip a switch to turn a tool on. Tools you don't have yet are sent to KnL for a quick approval.</p>
    {error && <p className="mt-3 text-sm text-destructive">Could not load your modules.</p>}
    {!data ? <p className="mt-3 text-sm text-muted-foreground">Loading modules…</p> : <>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {optionalModules.map(x=>{
          const has=data.available.includes(x.key), req=data.requests?.[x.key], isStore=x.key==='store';
          const pending=!has&&req==='pending';
          const tag=isStore?`Store: ${data.storeStatus.replaceAll('_',' ')}`:has?(data.enabled.includes(x.key)?'Active':'Off'):pending?'Awaiting approval':req==='declined'?'Declined — toggle to ask again':'Toggle to request';
          const tone=has&&data.enabled.includes(x.key)?'text-[hsl(var(--tier1))]':pending?'text-[hsl(var(--tier2))]':'text-muted-foreground';
          return <div key={x.key} className="flex items-center justify-between gap-4 border border-border p-3">
            <div className="min-w-0"><label htmlFor={`module-${x.key}`} className="text-sm font-medium">{x.label}</label><p className={`text-[10px] uppercase tracking-[0.12em] ${tone}`}>{tag}</p></div>
            <Switch id={`module-${x.key}`} aria-label={x.label}
              checked={has?data.enabled.includes(x.key):pending}
              disabled={busy!==null||pending||(isStore&&!has)}
              onCheckedChange={on=>{ if(has) void change(x.key,on); else if(on) void ask_(x.key); }}/>
          </div>;})}
      </div>
      {data.storeStatus==='not_requested' && <div className="mt-5 border-t border-border pt-4">
        <h3 className="font-semibold">Add a KnL Mall store</h3>
        <div className="mt-3 flex flex-wrap gap-3"><select aria-label="Store plan" value={plan} onChange={e=>setPlan(e.target.value as PlanId)} className="min-w-0 border border-input bg-background p-2 text-sm">{plans.map(p=><option key={p.id} value={p.id}>{p.name} · GHS {p.priceGhs}/month</option>)}</select>
        <Button disabled={busy!==null} onClick={async()=>{setBusy('request');try{await request({data:{plan}});await refresh();toast.success('Store request sent for approval');}catch(e){toast.error(e instanceof Error?e.message:'Request failed');}finally{setBusy(null);}}}>Request store</Button></div>
      </div>}
      {data.storeStatus==='pending' && <p className="mt-4 text-sm text-muted-foreground">Your store request is awaiting approval.</p>}
      {data.storeStatus==='declined' && <p className="mt-4 text-sm text-muted-foreground">Contact KnL to review your declined store request.</p>}
    </>}
  </section>;
}

export function ClientModuleSummary({partnerId}:{partnerId:string}) {
  const fn = useServerFn(getClientModules);
  const {data} = useQuery({queryKey:['client-modules',partnerId],queryFn:()=>fn({data:{partnerId}})});
  return <section className="mb-4 border border-border bg-card p-4"><h2 className="text-sm font-semibold">Enabled modules</h2><p className="mt-2 text-xs text-muted-foreground">{data?optionalModules.filter(x=>data.enabled.includes(x.key)).map(x=>x.label).join(' · '):'Loading…'}</p>{data && <p className="mt-2 text-xs">Store: {data.storeStatus.replaceAll('_',' ')}</p>}</section>;
}