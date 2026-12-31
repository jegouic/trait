import {monthsAgo,periods,iso,day} from './history.js?v=27';
import {findings,engine,scanGame} from './review.js?v=27';

export function metrics(games,reviews) {
  let errors=0,blunders=0,total=0;
  for(const game of games) {
    const row=reviews[game.id];
    if(!row?.scores?.length || !row.line) continue;
    const moves=row.line.split(' ').map((lan,i)=>({lan,color:i%2?'b':'w'}));
    if(row.scores.length!==moves.length+1) continue;
    total++;
    for(const item of findings(moves,row.scores,game.side[0])) {
      if(item.label==='Gaffe') blunders++;
      if(item.label==='Erreur') errors++;
    }
  }
  const points=games.reduce((n,g)=>n+(g.result==='Victoire'?1:g.result==='Nulle'?0.5:0),0);
  const avg=n=>total?(n/total).toFixed(2).replace('.',','):'—';
  return [games.length?(points*100/games.length).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—',avg(errors),avg(blunders),total+'/'+games.length];
}

export function progress(games,reviews,blitz,coach) {
  const panel=document.querySelector('#trajectory');
  panel.hidden=!games.length;
  if(!games.length) {
    coach?.update({games,reviews,result:null});
    return;
  }
  const q=s=>panel.querySelector(s),choice=q('#window'),from=q('#startPeriod'),to=q('#endPeriod');
  const today=Date.parse(iso(Date.now()));
  for(const field of [from,to]) {
    field.min=iso(monthsAgo(today,6));
    field.max=iso(today);
  }
  from.value ||= iso(monthsAgo(today,1));
  to.value ||= iso(today);
  const date=t=>iso(t).split('-').reverse().join('/');
  function draw() {
    q('.dates').hidden=choice.value!=='custom';
    const result=periods(games,choice.value,from.value,to.value);
    coach?.update({games,reviews,result,mode:choice.value,from:from.value,to:to.value});
    const list=q('.measures');
    list.replaceChildren();
    q('.plot').hidden=true;
    list.hidden=true;
    if(!result) {
      q('.period').textContent='Choisis deux dates dans l’ordre, entre le '+date(from.min)+' et le '+date(today)+'.';
      return;
    }
    const {recent,previous,start,end,prevStart}=result;
    const label=(rows,a,b)=>rows.length+' parties · '+date(a??rows.at(-1).date)+' – '+date(b??rows[0].date);
    if(!recent.length) {
      q('.period').textContent='Aucune partie disponible sur cette période.';
      return;
    }
    q('.period').textContent=label(recent,start,end)+(previous.length?'   /   Avant · '+label(previous,prevStart,start===undefined?undefined:start-day):'   /   Pas de période précédente disponible');
    list.hidden=false;
    const a=metrics(recent,reviews), b=metrics(previous,reviews);
    for(const [i,title] of ['Points marqués','Erreurs / partie','Gaffes / partie','Analyses Stockfish'].entries()) {
      const div=document.createElement('div'), strong=document.createElement('b');
      strong.textContent=a[i];
      div.append(title,strong,previous.length?'Avant · '+b[i]:'');
      list.append(div);
    }
    const data=recent.filter(g=>g.rated!==false && Number.isFinite(g.own)).reverse();
    if(!data.length) return;
    q('.plot').hidden=false;
    const values=data.map(g=>g.own+(g.diff??0));
    const min=Math.min(...values),max=Math.max(...values),delta=values.at(-1)-data[0].own;
    q('.rating').textContent='Classement '+(blitz?'blitz':'rapide')+' · '+values.at(-1)+' ('+(delta>0?'+':'')+delta+')';
    q('.range').textContent='Min. '+min+'   ·   Max. '+max+'   ·   '+values.length+' parties';
    const hi=Math.ceil((max+4)/10)*10, low=Math.floor((min-4)/10)*10;
    const times=data.map(g=>Date.parse(g.date)), span=times.at(-1)-times[0];
    const coords=values.map((v,i)=>[span?1000*(times[i]-times[0])/span:1000*(i+1)/values.length,160*(hi-v)/(hi-low)]);
    q('polyline').setAttribute('points',coords.join(' '));
    q('polygon').setAttribute('points',coords[0][0]+',160 '+coords.join(' ')+' 1000,160');
    for(const [selector,labels] of [['.scale',[hi,(hi+low)/2,low]],['.ticks',[times[0],times[0]+span/2,times.at(-1)].map(t=>date(t).slice(0,5))]]) {
      q(selector).replaceChildren(...labels.map(v=>{const el=document.createElement('span');el.textContent=v;return el;}));
    }
    const slider=q('.scrub');
    slider.max=values.length-1;
    slider.value=slider.max;
    slider.oninput=()=>{
      const i=+slider.value,g=data[i];
      q('i').style.left=coords[i][0]/10+'%';
      q('i').style.top=coords[i][1]/1.6+'%';
      q('output').textContent=date(g.date)+' · '+values[i]+' · '+g.result+' contre '+g.opponent;
    };
    q('svg').onpointerdown=e=>{
      const rect=e.currentTarget.getBoundingClientRect(), x=1000*(e.clientX-rect.left)/rect.width;
      slider.value=coords.reduce((best,p,i)=>Math.abs(p[0]-x)<Math.abs(coords[best][0]-x)?i:best,0);
      slider.oninput();
    };
    slider.oninput();
  }
  choice.onchange=from.onchange=to.onchange=draw;
  draw();
}
export function batch(list,caches,refresh) {
  const box=document.querySelector('#batch'), button=box.querySelector('button');
  const label=box.querySelector('span'), bar=box.querySelector('progress');
  const count=document.querySelector('#batchCount');
  box.hidden=!list().length;
  if(box.dataset.running) return;
  const depth=box.querySelector('#batchDepth');
  try {
    const saved=localStorage.getItem('trait.batch.depth');
    if([...depth.options].some(o=>o.value===saved)) depth.value=saved;
  } catch {}
  depth.onchange=()=>{
    try { localStorage.setItem('trait.batch.depth',depth.value); } catch {}
  };
  const controls=['#batchDepth','#refresh','#reader input','#rebuild'].map(s=>document.querySelector(s));
  let paused=false,session;
  function show(done,total) {
    bar.max=total||1;
    bar.value=done;
    count.textContent=done+' / '+total+' analysées';
  }
  async function queue() {
    const reviews={rapid:await caches.rapid.read(true),blitz:await caches.blitz.read(true)};
    const games=list();
    const remaining=games.filter(g=>reviews[g.mode][g.id]?.scores?.length!==g.moves.length+1);
    show(games.length-remaining.length,games.length);
    return remaining;
  }
  queue().catch(()=>{label.textContent='Cache illisible. Analyse suspendue.';});
  async function run() {
    while(!paused) {
      // La synchronisation peut ajouter des parties pendant le calcul.
      const remaining=await queue();
      if(paused || !remaining.length) return;
      if(!session) {
        session=engine();
        await session.ready();
      }
      for(const g of remaining) {
        if(paused) return;
        const result=await scanGame(g,session,(ply,n)=>{
          label.textContent=(g.mode==='rapid'?'Rapide':'Blitz')+' · Partie '+(bar.value+1)+' / '+bar.max+' · Position '+(ply+1)+' / '+(n+1);
        },Number(depth.value));
        if(paused) return;
        await caches[g.mode].write({[g.id]:result},true);
        show(bar.value+1,bar.max);
      }
    }
  }
  button.onclick=async()=>{
    if(box.dataset.running) {
      paused=true;
      button.disabled=true;
      session?.stop();
      return;
    }
    paused=false;
    box.dataset.running='yes';
    for(const el of controls) el.disabled=true;
    button.textContent='Pause';
    label.textContent='Vérification des analyses…';
    let complete=false;
    try {
      if(navigator.locks) {
        await navigator.locks.request('trait.batch',{ifAvailable:true},lock=>{
          if(!lock) throw Error('Une analyse est déjà en cours dans un autre onglet.');
          return run();
        });
      } else await run();
      complete=!paused;
      if(complete) label.textContent='Toutes les parties disponibles sont analysées.';
    } catch(e) {
      label.textContent=e.name==='QuotaExceededError'?'Stockage local plein.':
        e.message.startsWith('Une analyse')?e.message:'Analyse interrompue. Vérifie le stockage et réessaie.';
    } finally {
      if(paused) label.textContent='En pause · Parties terminées conservées.';
      session?.stop();
      session=null;
      delete box.dataset.running;
      for(const el of controls) el.disabled=false;
      button.disabled=false;
      button.textContent=complete?'Tout analyser':'Reprendre';
      refresh();
    }
  };
}
