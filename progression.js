import {monthsAgo,periods,iso,day} from './history.js?v=20';
import {findings,engine,scanGame} from './review.js?v=20';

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
export function batch(games,cache) {
  const box=document.querySelector('#batch'), button=box.querySelector('button'), label=box.querySelector('span');
  if(box.dataset.running) return;
  box.hidden=!games.length;
  if(!games.length) return;
  let session;
  button.onclick=async()=>{
    if(session) {session.stop(); session=null; return;}
    const refresh=document.querySelector('#refresh');
    const input=document.querySelector('#reader input');
    box.dataset.running='yes';
    document.querySelector('#rebuild').disabled=input.disabled=refresh.disabled=true;
    button.textContent='Pause';
    try {
      session=engine();
      await session.ready();
      const reviews=await cache.read();
      const remaining=games.filter(g=>reviews[g.id]?.scores?.length!==g.moves.length+1);
      for(const [i,g] of remaining.entries()) {
        if(!session) break;
        const result=await scanGame(g,session,(ply,n)=>{
          label.textContent='Partie '+(i+1)+' / '+remaining.length+' · Position '+(ply+1)+' / '+(n+1);
        });
        if(!session) break;
        await cache.write({[g.id]:result});
      }
      label.textContent=session?'Analyse terminée sur cet appareil.':'En pause · Parties terminées conservées.';
    } catch(e) {
      label.textContent=!session?'En pause · Parties terminées conservées.':e.name==='QuotaExceededError'?'Stockage local plein.':'Analyse interrompue. Relance pour reprendre.';
    } finally {
      session?.stop();
      session=null;
      delete box.dataset.running;
      document.querySelector('#rebuild').disabled=input.disabled=refresh.disabled=false;
      button.textContent='Analyser les parties restantes';
    }
  };
}
