export const day=86400000;
export const iso=t=>new Date(t).toISOString().slice(0,10);
export function monthsAgo(t,n) {
  const d=new Date(t), date=d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth()-n);
  const end=new Date(d);
  end.setUTCMonth(end.getUTCMonth()+1,0);
  d.setUTCDate(Math.min(date,end.getUTCDate()));
  return +d;
}
export function periods(games,mode,from,to,now=Date.now()) {
  const today=Date.parse(iso(now)), floor=monthsAgo(today,6);
  if(mode.startsWith('n')) {
    const n=Number(mode.slice(1));
    return {recent:games.slice(0,n),previous:games.slice(n,2*n)};
  }
  const end=mode==='custom'?Date.parse(to):today;
  const start=mode==='custom'?Date.parse(from):mode==='7'?today-6*day:monthsAgo(today,Number(mode));
  if(!(floor<=start && start<=end && end<=today)) return null;
  const prevStart=start-(end-start+day);
  const between=(a,b)=>games.filter(g=>Date.parse(g.date)>=a && Date.parse(g.date)<b);
  return {start,end,recent:between(start,end+day),previous:prevStart<floor?[]:between(prevStart,start),prevStart};
}

let db;
export async function archive(name,bytes) {
  if(!db) db=new Promise((resolve,reject)=>{
    const req=indexedDB.open('trait.history',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('encrypted');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  const database=await db;
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('encrypted',bytes?'readwrite':'readonly');
    const store=tx.objectStore('encrypted');
    const request=bytes?store.put(bytes,name):store.get(name);
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=()=>reject(tx.error);
  });
}

export async function collect(user,since,until,onPage,latest=false) {
  let max=latest?40:300;
  while(since<=until) {
    const query=new URLSearchParams({since,until,max,sort:latest?'dateDesc':'dateAsc',perfType:'rapid,blitz',
      finished:true,ongoing:false,opening:true,evals:true,moves:true,clocks:true});
    const response=await fetch('https://lichess.org/api/games/user/'+encodeURIComponent(user)+'?'+query,{
      headers:{Accept:'application/x-ndjson'},credentials:'omit',referrerPolicy:'no-referrer',
      cache:'no-store',signal:AbortSignal.timeout(180000)
    });
    if(!response.ok) throw Object.assign(Error('HTTP '+response.status),{
      retry:Math.max(60,Number(response.headers.get('Retry-After'))||0)*1000
    });
    const rows=(await response.text()).split('\n').filter(s=>s.trim()).map(s=>JSON.parse(s));
    if(rows.some(r=>!Number.isFinite(r.createdAt)||r.createdAt<since||r.createdAt>until)) throw Error('Dates');
    const done=rows.length<max;
    if(latest) {
      const next=done?null:Math.min(...rows.map(r=>r.createdAt));
      if(!done && next>=until) throw Error('Pagination');
      await onPage(rows,next,done);
      if(done) return;
      until=next;
      max=300;
      continue;
    }
    const next=done?until:Math.max(...rows.map(r=>r.createdAt));
    if(!done && next<=since) throw Error('Pagination');
    await onPage(rows,next,done);
    if(done) return;
    since=next;
  }
}

// Dans le carnet Supabase, les parties restent distinctes du journal des révisions.
// Les fichiers PGN ouverts en local ne quittent pas l'appareil.
export function sharedGames(user,games,cutoff,changed) {
  let lastText,lastPacked;
  return {
    async receive(packed) {
      if(!packed || packed===lastPacked) return;
      const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const text=await new Response(stream).text();
      const data=JSON.parse(text);
      if(data.user!==user || !Array.isArray(data.games)) throw Error('Carnet incompatible');
      const start=cutoff();
      let added=0;
      for(const row of data.games) {
        if(!/^[a-zA-Z0-9]{8}$/.test(row.id) || !['rapid','blitz'].includes(row.mode) ||
           !['white','black'].includes(row.side) || !(Date.parse(row.date)>=start) || row.localOnly) continue;
        const old=games.get(row.id);
        if(old && !old.localOnly && !old.clocks?.length && row.clocks?.length){
          games.set(row.id,{...old,clocks:row.clocks});
          added++;
        }else if(!old || (!old.moves?.length && row.moves?.length && !old.localOnly)) {
          games.set(row.id,row);
          added++;
        }
      }
      lastText=text;
      lastPacked=packed;
      if(added) await changed(added);
    },
    async snapshot() {
      this.dirty=false;
      const start=cutoff();
      const rows=[...games.values()].filter(g=>!g.localOnly && Date.parse(g.date)>=start);
      rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
      const text=JSON.stringify({user,games:rows});
      this.size=rows.length;
      if(text===lastText) return lastPacked;
      const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
      const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
      let binary='';
      for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      lastText=text;
      lastPacked=btoa(binary);
      return lastPacked;
    }
  };
}
