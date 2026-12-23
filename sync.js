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
export async function sync(config,key,token,get,apply) {
  async function rpc(p_version=null,p_payload=null) {
    const res=await fetch(config.url+'/rest/v1/rpc/trait_sync',{
      method:'POST',headers:{apikey:config.api,'Content-Type':'application/json'},
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),
      body:JSON.stringify({p_token:token,p_version,p_payload})
    });
    if(!res.ok) throw Error('RPC');
    return res.json();
  }
  let remote=await rpc();
  for(let i=0;i<5;i++) {
    if(!Number.isSafeInteger(remote.version)) throw Error('Version');
    let clear='';
    if(remote.payload) {
      const bytes=Uint8Array.from(atob(remote.payload),c=>c.charCodeAt(0));
      clear=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',additionalData,iv:bytes.slice(0,12)},key,bytes.slice(12)));
      apply(JSON.parse(clear));
    } else if(remote.version!==0) throw Error('Missing payload');
    const data=JSON.stringify(get());
    if(data===clear) return;
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',additionalData,iv},key,enc.encode(data));
    const payload=btoa(Array.from(new Uint8Array([...iv,...new Uint8Array(cipher)]),c=>String.fromCharCode(c)).join(''));
    remote=await rpc(remote.version,payload);
    if(remote.payload===payload) return;
  }
  throw Error('Conflict');
}

export function setupCloud(raw,key,get,apply) {
  const el=id=>document.getElementById(id);
  const name='trait.supabase.v1',status=msg=>el('syncStatus').textContent=msg;
  const url=()=>el('projectUrl').value.trim().replace(/\/$/,'');
  const valid=s=>/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(s);
  let busy=false,pending=false,timer;
  function schedule() {
    clearTimeout(timer);
    if(localStorage.getItem(name)) {
      status('Révisions en attente de synchronisation');
      timer=setTimeout(run,800);
    }
  }
  async function run() {
    if(busy) { pending=true; return; }
    busy=true;
    try {
      const config=JSON.parse(localStorage.getItem(name));
      if(!config || !valid(config.url)) return;
      status('Synchronisation…');
      await sync(config,key,await tokenFor(raw,config.url),get,apply);
      status('Révisions synchronisées à '+new Date().toLocaleTimeString('fr-FR'));
    } catch {
      status('Synchronisation en attente. Vérifie la connexion, la configuration et le script SQL.');
    } finally {
      busy=false;
      if(pending) { pending=false; schedule(); }
    }
  }
  el('copySql').onclick=async()=>{
    if(!valid(url())) return status('Vérifie l’URL du projet Supabase.');
    const sql=await installation(await tokenFor(raw,url()));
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
    const api=el('publicKey').value.trim();
    if(!valid(url()) || !/^sb_publishable_[\w-]{15,}$/.test(api)) return status('Vérifie l’URL et la clé publique sb_publishable_…');
    localStorage.setItem(name,JSON.stringify({url:url(),api}));
    run();
  };
  el('disconnectCloud').onclick=()=>{
    if(busy) return;
    localStorage.removeItem(name);
    status('Synchronisation désactivée sur cet appareil.');
  };
  const config=JSON.parse(localStorage.getItem(name));
  if(config) {
    el('projectUrl').value=config.url;
    el('publicKey').value=config.api;
    run();
  }
  window.addEventListener('online',run);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) run();});
  return schedule;
}
