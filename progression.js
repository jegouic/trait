import {findings,engine,scanGame} from './review.js?v=15';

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
  return [games.length?Math.round(points*100/games.length)+' %':'—',avg(errors),avg(blunders),total+'/'+games.length];
}

export function progress(games,reviews,blitz) {
  const panel=document.querySelector('#trajectory');
  panel.hidden=!games.length;
  if(!games.length) return;
  const draw=()=>{
    const size=+panel.querySelector('select').value;
    const recent=games.slice(0,size), previous=games.slice(size,size*2);
    const a=metrics(recent,reviews), b=metrics(previous,reviews);
    const list=panel.querySelector('.measures');
    list.replaceChildren();
    for(const [i,title] of ['Points marqués','Erreurs / partie','Gaffes / partie','Analyses Stockfish'].entries()) {
      const div=document.createElement('div');
      const strong=document.createElement('b');
      strong.textContent=a[i];
      div.append(title,strong,previous.length?'Avant · '+b[i]:'');
      list.append(div);
    }
    const period=rows=>rows.length+' parties du '+rows.at(-1).date.slice(0,10).split('-').reverse().join('/')+' au '+rows[0].date.slice(0,10).split('-').reverse().join('/');
    panel.querySelector('.period').textContent=period(recent)+(previous.length?' · Avant, '+period(previous):'');
    const data=games.slice(0,size*2).reverse().filter(g=>Number.isFinite(g.own));
    const values=data.map(g=>g.own+(g.diff??0));
    const svg=panel.querySelector('svg');
    svg.hidden=!values.length;
    svg.style.display=values.length?'block':'none';
    if(!values.length) return;
    const min=Math.min(...values), max=Math.max(...values);
    const delta=values.at(-1)-data[0].own;
    panel.querySelector('.rating').textContent='Classement '+(blitz?'blitz':'rapide')+' · '+values.at(-1)+' ('+(delta>0?'+':'')+delta+' sur '+values.length+' parties renseignées)';
    const coords=values.map((v,i)=>[4+592*i/Math.max(1,values.length-1),89-78*(v-min)/Math.max(1,max-min)]);
    svg.querySelector('polyline').setAttribute('points',coords.join(' '));
    svg.querySelector('circle').setAttribute('cx',coords.at(-1)[0]);
    svg.querySelector('circle').setAttribute('cy',coords.at(-1)[1]);
    panel.querySelector('.range').textContent='Minimum '+min+' · Maximum '+max;
  };
  panel.querySelector('select').onchange=draw;
  draw();
}

export function batch(games,cache) {
  const box=document.querySelector('#batch'), button=box.querySelector('button'), label=box.querySelector('span');
  box.hidden=!games.length;
  if(!games.length) return;
  let session;
  button.onclick=async()=>{
    if(session) {session.stop(); session=null; return;}
    const refresh=document.querySelector('#refresh');
    const input=document.querySelector('#reader input');
    input.disabled=refresh.disabled=true;
    button.textContent='Pause';
    try {
      session=engine();
      await session.ready();
      for(const [i,g] of games.entries()) {
        if(!session) break;
        const reviews=await cache.read();
        if(reviews[g.id]?.scores?.length===g.moves.length+1) continue;
        const result=await scanGame(g,session,(ply,n)=>{
          label.textContent='Blitz '+(i+1)+' / '+games.length+' · Position '+(ply+1)+' / '+(n+1);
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
      input.disabled=refresh.disabled=false;
      button.textContent='Analyser les blitz restants';
    }
  };
}
