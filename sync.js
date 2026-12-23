const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');

export async function tokenFor(raw,url) {
  const key=await crypto.subtle.importKey('raw',raw,'HKDF',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:enc.encode(url),info:enc.encode('trait.fsrs.rpc.v1')},key,256));
}

export async function installation(token) {
  const hash=hex(await crypto.subtle.digest('SHA-256',enc.encode(token)));
  return `begin;
create schema if not exists trait_private;
revoke all on schema trait_private from public, anon, authenticated;
create table if not exists trait_private.reviews (
  singleton boolean primary key check(singleton),
  version bigint not null default 0,
  payload text
);
alter table trait_private.reviews enable row level security;
revoke all on trait_private.reviews from public, anon, authenticated;
insert into trait_private.reviews(singleton) values(true) on conflict do nothing;
create or replace function public.trait_sync(p_token text,p_version bigint,p_payload text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r trait_private.reviews%rowtype;
begin
  if encode(sha256(convert_to(p_token,'UTF8')),'hex') is distinct from '${hash}' then
    raise insufficient_privilege;
  end if;
  select * into strict r from trait_private.reviews where singleton for update;
  if p_version=r.version and p_payload is not null then
    if length(p_payload) not between 40 and 8000000 then raise data_exception; end if;
    update trait_private.reviews set version=version+1,payload=p_payload where singleton returning * into r;
  end if;
  return jsonb_build_object('version',r.version,'payload',r.payload);
end $$;
revoke all on function public.trait_sync(text,bigint,text) from public, anon, authenticated;
grant execute on function public.trait_sync(text,bigint,text) to anon;
notify pgrst, 'reload schema';
commit;`;
}

export function merge(a,b) {
  const base={...a.base},events={...a.events};
  for(const [id,row] of Object.entries(b.base))
    if(!base[id] || row.time>base[id].time) base[id]=row;
  for(const [uid,event] of Object.entries(b.events))
    if(!events[uid] || event.revision>events[uid].revision) events[uid]=event;
  return {base,events};
}

export function replay(log,schedule) {
  const history={...log.base};
  const ordered=Object.entries(log.events).sort(([a,x],[b,y])=>x.time-y.time || a.localeCompare(b));
  for(const [,e] of ordered) {
    if(!log.base[e.id] || e.time>log.base[e.id].time)
      history[e.id]=schedule(history[e.id],e.grade,e.time);
  }
  return history;
}

const additionalData=enc.encode('trait.fsrs.cloud.v1');
export async function sync(config,key,token,get,apply,library) {
  async function rpc(p_version=null,p_payload=null) {
    const res=await fetch(config.url+'/rest/v1/rpc/trait_sync',{
      method:'POST',headers:{apikey:config.api,'Content-Type':'application/json'},
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),
      body:JSON.stringify({p_token:token,p_version,p_payload})
    });
    if(!res.ok) {
      const body=await res.json().catch(()=>null);
      throw Object.assign(Error('RPC'),{http:res.status,code:body?.code});
    }
    return res.json();
  }
  let remote=await rpc(), history;
  let shared=false;
  for(let i=0;i<5;i++) {
    if(!Number.isSafeInteger(remote.version)) throw Error('Version');
    let clear='';
    if(remote.payload) {
      const bytes=Uint8Array.from(atob(remote.payload),c=>c.charCodeAt(0));
      clear=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',additionalData,iv:bytes.slice(0,12)},key,bytes.slice(12)));
      const state=JSON.parse(clear);
      apply(state);
      history=state.history;
    } else if(remote.version!==0) throw Error('Missing payload');
    if(library && typeof CompressionStream==='function' && typeof DecompressionStream==='function') {
      await library.receive(history);
      const snapshot=await library.snapshot();
      // Conserver une marge pour le journal FSRS sous la limite SQL de 8 Mo.
      if(snapshot.length<4800000) {
        history=snapshot;
        shared=true;
      }
    }
    const data=JSON.stringify({...get(),history});
    if(data===clear) return shared;
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',additionalData,iv},key,enc.encode(data));
    const bytes=new Uint8Array(cipher);
    let binary=String.fromCharCode(...iv);
    for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    const payload=btoa(binary);
    remote=await rpc(remote.version,payload);
    if(remote.payload===payload) return shared;
  }
  throw Error('Conflict');
}

export function setupCloud(raw,key,get,apply,library) {
  const el=id=>document.getElementById(id);
  const name='trait.supabase.v1',status=msg=>el('syncStatus').textContent=msg;
  const config={
    url:'https://klibwikaryebnskaiqwf.supabase.co',
    api:'sb_publishable_V3_DeYZjdd3eQR7Rhde62A_HBAm8Sj7'
  };
  const historyStatus=message=>{if(library) el('sharedStatus').textContent=message;};
  const enabled=()=>localStorage.getItem(name)!=='disabled';
  let busy=false,pending=false,timer;
  function schedule() {
    clearTimeout(timer);
    if(enabled()) {
      status('Révisions en attente de synchronisation');
      timer=setTimeout(run,800);
    }
  }
  async function run() {
    if(busy) { pending=true; return; }
    busy=true;
    el('connectCloud').disabled=el('disconnectCloud').disabled=true;
    el('connectCloud').textContent='Synchronisation…';
    try {
      if(!enabled()) return;
      status('Synchronisation…');
      const shared=await sync(config,key,await tokenFor(raw,config.url),get,apply,library);
      historyStatus(shared?'Supabase · '+library.size+' parties synchronisées sur les deux cadences':'Historique conservé sur cet appareil');
      el('sqlSetup').hidden=true;
      const log=get();
      const count=new Set([...Object.keys(log.base),...Object.values(log.events).map(e=>String(e.id))]).size;
      status('✓ Supabase · '+count+' position'+(count===1?' synchronisée':'s synchronisées')+' à '+new Date().toLocaleTimeString('fr-FR'));
    } catch (error) {
      historyStatus('Historique Supabase en attente · '+(error.http?'HTTP '+error.http:'vérifie la connexion'));
      const missing=error.code==='PGRST202';
      el('sqlSetup').hidden=!missing;
      const reason=missing ? 'Fonction de synchronisation absente. Ouvre les instructions ci-dessous.' :
        error.http ? 'Supabase a refusé la requête (HTTP '+error.http+').' :
        error.name==='TimeoutError' ? 'Supabase ne répond pas à temps.' :
        error.name==='OperationError' ? 'Impossible de déchiffrer les révisions.' :
        error.message==='Conflict' ? 'Modifications simultanées. Réessaie.' :
        'Connexion ou lecture impossible. Vérifie le réseau et réessaie.';
      status('Synchronisation en attente · '+reason);
    } finally {
      busy=false;
      el('connectCloud').disabled=el('disconnectCloud').disabled=false;
      el('connectCloud').textContent='Synchroniser maintenant';
      if(pending) { pending=false; schedule(); }
    }
  }
  el('copySql').onclick=async()=>{
    const sql=await installation(await tokenFor(raw,config.url));
    try {
      await navigator.clipboard.writeText(sql);
      status('Script copié. Exécute-le dans SQL Editor sur Supabase.');
    } catch {
      el('sqlText').hidden=false;
      el('sqlText').value=sql;
      el('sqlText').select();
    }
  };
  el('connectCloud').onclick=()=>{
    if(busy) return;
    localStorage.setItem(name,'enabled');
    run();
  };
  el('disconnectCloud').onclick=()=>{
    if(busy) return;
    localStorage.setItem(name,'disabled');
    historyStatus('Synchronisation Supabase désactivée');
    status('Synchronisation désactivée sur cet appareil.');
  };
  if(library) library.notify=schedule;
  if(enabled()) run();
  else { status('Synchronisation désactivée sur cet appareil.'); historyStatus('Synchronisation Supabase désactivée'); }
  window.addEventListener('online',run);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) run();});
  return schedule;
}
