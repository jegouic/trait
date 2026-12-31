import {journal} from './journal.js?v=29';
import {renderJournal,timeline} from './journal-ui.js?v=29';
import {phase} from './pawns.js?v=29';
import {day,iso,monthsAgo} from './history.js?v=29';
import {pawnPeriod} from './pawn-ui.js?v=29';
import {groupPositions} from './repertoire.js?v=29';
import {findings,french} from './review.js?v=29';

const utc=date=>Date.parse(date?.slice(0,10));
const sideName=side=>side==='white'?'Blancs':'Noirs';
const rate=(n,d)=>d?n/d:null;
const plural=(n,noun)=>n+' '+noun+(n>1?'s':'');
const fmt=(n,d=1)=>n.toLocaleString('fr-FR',{maximumFractionDigits:d});
const pct=n=>n==null?'—':fmt(n)+' %';
const signed=n=>(n>0?'+':'')+fmt(n,2);
const short=t=>iso(t).slice(5).split('-').reverse().join('/');
const month=t=>new Date(t).toLocaleDateString('fr-FR',{month:'short',timeZone:'UTC'});
const periodLabel=(t,unit)=>{
  if(unit==='week') return short(t)+' – '+short(t+6*day)+' '+new Date(t+6*day).getUTCFullYear();
  return new Date(t).toLocaleDateString('fr-FR',{timeZone:'UTC',day:unit==='day'?'numeric':undefined,month:'long',year:'numeric'});
};
export function bucket(t,unit){
  const date=new Date(iso(t));
  if(unit==='week') date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  if(unit==='month') date.setUTCDate(1);
  return +date;
}
export function shift(start,unit,n){
  return unit==='month'?monthsAgo(start,-n):start+day*n*(unit==='week'?7:1);
}
function opening(g,detail){
  const raw=g.opening?.trim();
  if(!raw||raw==='?'||raw==='-') return '';
  return detail==='family'?raw.split(':')[0].trim():raw;
}
export function matchScope({side='',family='',variant='',start=-Infinity,end=Infinity}){
  return game=>utc(game.date)>=start && utc(game.date)<end && (!side||game.side===side) &&
    (!family||opening(game,'family')===family) && (!variant||opening(game,'variant')===variant);
}

// Les scores sont déjà du point de vue du joueur. On n'attribue que ses propres coups.
function inspect(game,review){
  if(!review?.line||!review.scores?.length) return null;
  const moves=review.line.split(' ').map((lan,i)=>({lan,color:i%2?'b':'w'}));
  const scores=review.scores;
  if(scores.length!==moves.length+1 || (game.moves?.length && game.moves.length!==moves.length) ||
    !scores.every(s=>Number.isFinite(s?.cp))) return null;
  const issues=findings(moves,scores,game.side[0]).filter(x=>x.loss>=10);
  const counts=[0,0,0];
  let ahead=false;
  for(let i=game.side==='white'?0:1;i<moves.length;i+=2){
    counts[phase(i)]++;
    if(scores[i].cp>=200) ahead=true;
  }
  return {issues,counts,ahead};
}
function group(){
  return {n:0,w:0,d:0,l:0,points:0,rating:0,rated:0,analyzed:0,errors:0,blunders:0,early:0,
    ahead:0,converted:0,stages:[0,1,2].map(()=>({moves:0,hits:0,example:null}))};
}
function include(a,g,data){
  a.n++;
  if(g.result==='Victoire'){ a.w++;a.points++; }
  else if(g.result==='Nulle'){ a.d++;a.points+=0.5; }
  else a.l++;
  if(g.rated!==false && Number.isFinite(g.diff)){ a.rating+=g.diff;a.rated++; }
  if(!data) return;
  a.analyzed++;
  if(data.ahead){ a.ahead++;if(g.result==='Victoire') a.converted++; }
  if(data.issues.some(x=>x.i<20)) a.early++;
  data.counts.forEach((n,j)=>a.stages[j].moves+=n);
  for(const x of data.issues){
    if(x.label==='Gaffe') a.blunders++;else a.errors++;
    const stage=a.stages[phase(x.i)];
    stage.hits++;
    if(!stage.example || stage.example.loss<x.loss) stage.example={...x,game:g};
  }
}
function finish(a){
  a.score=rate(100*a.points,a.n);
  a.gaffes=rate(a.blunders,a.analyzed);
  a.faults=rate(a.errors,a.analyzed);
  a.earlyRate=rate(100*a.early,a.analyzed);
  a.delta=a.rated?a.rating:null;
  a.convert=rate(100*a.converted,a.ahead);
  a.priority=a.analyzed>=3&&a.early>=2;
  return a;
}
export function summarize(rows,reviews={},detail='family'){
  const total=group(), book=new Map(), colors={white:group(),black:group()};
  for(const g of rows){
    const data=inspect(g,reviews[g.id]);
    include(total,g,data);
    include(colors[g.side],g,data);
    const name=opening(g,detail);
    if(!name) continue;
    const key=g.side+'|'+name;
    if(!book.has(key)) book.set(key,{...group(),name,side:g.side,key});
    include(book.get(key),g,data);
  }
  const openings=Array.from(book.values(),finish).sort((a,b)=>b.priority-a.priority ||
    (a.priority?b.early-a.early:0)||b.n-a.n||a.name.localeCompare(b.name));
  return {...finish(total),openings,white:finish(colors.white),black:finish(colors.black)};
}

const measures={
  score:['Score','Points marqués',pct],
  n:['Parties','Parties jouées',String],
  delta:['Δ classement','Gain ou perte de classement',signed],
  gaffes:['Gaffes / partie','Gaffes par partie analysée',n=>fmt(n,2)],
  faults:['Erreurs / partie','Erreurs par partie analysée',n=>fmt(n,2)],
  convert:['Conversion','Avantages convertis en victoires',pct],
  accuracy:['Précision','Précision moyenne des coups',pct],
  acpl:['Perte en cp','Centipions perdus par coup',n=>fmt(n)],
  endRate:['Finales 60–90','Victoires après un avantage en finale',pct],
  earlyRate:['Erreurs en ouverture','Parties avec une erreur en ouverture',pct]
};
const el=(box,tag,text='',cls='')=>{
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=text;
  box.append(node);
  return node;
};
const clear=box=>{box.replaceChildren();return box;};
function action(box,text,fn,cls=''){
  const btn=el(box,'button',text,cls);
  btn.onclick=fn;
  return btn;
}
function difference(a,b,key){
  if(a[key]==null||b[key]==null || !b.n || !a.n) return '—';
  const sample={accuracy:'analyzed',acpl:'analyzed',endRate:'eligible',score:'n',gaffes:'analyzed',faults:'analyzed',convert:'ahead',earlyRate:'analyzed'}[key];
  if(sample && Math.min(a[sample],b[sample])<3) return '—';
  const diff=a[key]-b[key];
  return signed(diff)+(['accuracy','endRate','score','convert','earlyRate'].includes(key)?' pt':'');
}
const stageNames=['Coups 1 à 10','Coups 11 à 30','Après le 30ᵉ'];

export function createStats(panel,{showGames,review,openPawns}){
  const q=id=>panel.querySelector('#'+id);
  const side=q('statSide'),choice=q('statOpening'),detail=q('statGroup'),date=q('statDate');
  let games=[],reviews={},repertoire={},unit='week',metric='score',anchor=null,limit=5;
  const pick=()=>choice.value?JSON.parse(choice.value):{};
  const selected=()=>({...pick(),side:side.value});
  const latest=()=>games.find(matchScope(selected()));
  const jump=()=>{anchor=null;draw();};
  function populate(){
    const saved=choice.value;
    choice.length=1;
    for(const mode of ['family','variant']){
      const names=new Set(games.map(g=>opening(g,mode)).filter(Boolean));
      const group=el(choice,'optgroup');
      group.label=mode==='family'?'Familles':'Variantes';
      for(const name of [...names].sort()) group.append(new Option(name,JSON.stringify({[mode]:name})));
    }
    choice.value=saved;
    if(choice.selectedIndex<0) choice.selectedIndex=0;
  }
  function changePeriod(t){
    anchor=Math.min(Date.parse(date.max),Math.max(Date.parse(date.min),t));
    draw();
  }
  q('older').onclick=()=>changePeriod(bucket(utc(date.value),unit)-day);
  q('newer').onclick=()=>changePeriod(shift(bucket(utc(date.value),unit),unit,1));
  date.onchange=()=>date.value?changePeriod(utc(date.value)):draw();
  q('statLatest').onclick=jump;
  const toggle=q('statFilterToggle');
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
  const metricChoice=q('statMetric');
  const primary=['score','accuracy','gaffes'];
  for(const [key,[,title]] of Object.entries(measures)) metricChoice.add(new Option(title,key));
  metricChoice.onchange=()=>{metric=metricChoice.value;draw();};
  q('statReset').onclick=()=>{
    choice.value=side.value='';
    detail.value='family';
    limit=5;
    draw();
    (side.offsetWidth?side:toggle).focus({preventScroll:true});
  };
  for(const btn of panel.querySelectorAll('[data-step]')) btn.onclick=()=>{
    unit=btn.dataset.step;
    draw();
  };
  side.onchange=choice.onchange=()=>{limit=5;draw();};
  detail.onchange=()=>{limit=5;draw();};
  q('statMore').onclick=()=>{limit=limit===5?Infinity:5;draw();};
  function draw(){
    const today=utc(iso(Date.now()));
    const floor=monthsAgo(today,6);
    date.min=iso(floor); date.max=iso(today);
    const last=latest();
    q('statLatest').disabled=!last;
    const fallback=last||games[0];
    const t=Math.max(floor,Math.min(anchor??(fallback?utc(fallback.date):today),today));
    date.value=iso(t);
    const start=bucket(t,unit),end=shift(start,unit,1),prev=shift(start,unit,-1);
    const first=bucket(floor,unit),final=bucket(today,unit);
    q('older').disabled=start<=first;
    q('newer').disabled=start>=final;
    q('statDateLabel').textContent=periodLabel(start,unit);
    for(const btn of panel.querySelectorAll('[data-step]')) btn.setAttribute('aria-pressed',String(btn.dataset.step===unit));
    const filters=selected();
    const count=Number(!!side.value)+Number(!!choice.value);
    toggle.textContent=count?'Filtres ('+count+')':'Filtres';
    q('statReset').hidden=!count;
    q('statReset').textContent=[filters.family||filters.variant,side.value&&sideName(side.value)].filter(Boolean).join(' · ')+' ×';
    q('statReset').setAttribute('aria-label','Effacer les filtres de couleur et d’ouverture');
    const subset=games.filter(matchScope({...filters,start:floor,end:today+day}));
    const bins=new Map();
    for(const game of subset){
      const k=bucket(utc(game.date),unit);
      if(!bins.has(k)) bins.set(k,[]);
      bins.get(k).push(game);
    }
    const stats=new Map();
    function at(k){
      if(!stats.has(k)){
        const rows=bins.get(k)||[],report=journal(rows,reviews,detail.value);
        stats.set(k,{...summarize(rows,reviews,detail.value),report,accuracy:report.all.accuracy,
          acpl:report.all.acpl,endRate:report.edge.winRate,eligible:report.edge.games});
      }
      return stats.get(k);
    }
    const a=at(start),b=at(prev);
    const summary=clear(q('statSummary'));
    if(!a.n) el(summary,'span','Aucune partie sur cette sélection');
    if(a.n){
      const strip=el(summary,'div','','resultStrip');
      const inPeriod=matchScope({...filters,start:Math.max(start,floor),end:Math.min(end,today+day)});
      for(const [n,result,cls] of [[a.w,'Victoire','won'],[a.d,'Nulle','drawn'],[a.l,'Défaite','lost']]){
        const btn=action(strip,plural(n,result.toLowerCase()),()=>showGames({
          matches:inPeriod,result,
          label:[periodLabel(start,unit),filters.side&&sideName(filters.side),filters.family||filters.variant].filter(Boolean).join(' · ')
        }));
        btn.classList.add(cls);
        btn.disabled=!n;
        btn.setAttribute('aria-label','Voir '+plural(n,result.toLowerCase()));
      }
      const bar=el(summary,'div','','resultsBar');
      for(const n of [a.w,a.d,a.l]) el(bar,'i').style.width=n*100/a.n+'%';
    }
    const shown=clear(q('statKpis'));
    for(const key of primary){
      const [label,,format]=measures[key];
      const btn=action(shown,'',()=>{metric=key;draw();q('statKpis').querySelector('[aria-pressed=true]').focus({preventScroll:true});});
      btn.setAttribute('aria-pressed',String(key===metric));
      el(btn,'span',label);
      el(btn,'b',a[key]==null?'—':format(a[key]));
      const diff=difference(a,b,key);
      const dir=(a[key]-b[key])*(key==='gaffes'?-1:1);
      if(diff!=='—') el(btn,'span',diff,!dir?'':dir>0?'up':'down');
    }
    const note=(start===final?' · Période en cours':start===first?' · Période partielle':'');
    const before=b.n?'Comparaison avec '+periodLabel(prev,unit)+' ('+plural(b.n,'partie')+')'+(prev===first?' · Période précédente partielle':''):'Pas de parties sur la période précédente';
    el(summary,'span',before+note,'compareNote');
    // Garder la période choisie visible, avec deux points de contexte à droite si possible.
    const recent=bucket(fallback?utc(fallback.date):today,unit);
    const stop=Math.min(final,Math.max(shift(first,unit,6),start,Math.min(shift(start,unit,2),recent)));
    const series=Array.from({length:7},(_,i)=>shift(stop,unit,i-6)).filter(k=>k>=first);
    chart(series,at,start);
    if(!primary.includes(metric)){
      const [label,,format]=measures[metric],change=difference(a,b,metric);
      const value=a[metric]==null?'—':format(a[metric]);
      const caption=q('statCaption');
      caption.textContent=label+' · '+value+(change==='—'?'':' ('+change+')')+' · '+caption.textContent;
    }
    const list=q('statGames');
    list.hidden=!a.n;
    q('emptyPhase').hidden=!!a.n;
    q('phaseHint').textContent=a.eligible?a.report.edge.wins+' / '+a.eligible+' finales converties':'Précision et temps';
    q('errorHint').textContent=a.analyzed?plural(a.errors,'erreur')+' · '+plural(a.blunders,'gaffe'):'Coups à revoir';
    q('bookHint').textContent=plural(new Set(a.openings.map(o=>o.name)).size,detail.value==='family'?'famille':'variante');
    list.textContent='Voir '+(a.n===1?'la partie':'les '+a.n+' parties')+' →';
    list.onclick=()=>showGames({
      matches:matchScope({...filters,start:Math.max(start,floor),end:Math.min(end,today+day)}),
      label:[periodLabel(start,unit),filters.side&&sideName(filters.side),filters.family||filters.variant].filter(Boolean).join(' · ')
    });
    renderJournal(q('journal'),q('takeaway'),a.report,b.report,review);
    work(a,b);
    repeated(bins.get(start)||[]);
    book(a,b);
    const structures=pawnPeriod(q('pawnStats'),bins.get(start)||[],reviews,bins.get(prev)||[],openPawns);
    q('pawnHint').textContent=plural(structures,'structure');
  }
  function chart(series,at,start){
    const box=clear(q('statChart'));
    const [,title,format]=measures[metric];
    metricChoice.value=metric;
    metricChoice.title=title;
    box.classList.toggle('signedChart',metric==='delta');
    const peak=['accuracy','endRate','score','convert','earlyRate'].includes(metric)?100:Math.max(1,...series.map(t=>Math.abs(at(t)[metric]??0)));
    for(const t of series){
      const a=at(t),value=a[metric];
      const label=value==null?'—':format(value);
      const btn=action(box,'',()=>{
        changePeriod(t);
        q('statChart').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      });
      btn.setAttribute('aria-pressed',String(t===start));
      btn.setAttribute('aria-label',periodLabel(t,unit)+' · '+label+' · '+plural(a.n,'partie'));
      el(btn,'span',label.replace(' %',''));
      const track=el(btn,'div','','track');
      if(value!=null){
        const bar=el(track,'i','',metric==='delta'&&value<0?'negative':'');
        bar.style.height=Math.abs(value)*(metric==='delta'?50:100)/peak+'%';
      }
      el(btn,'span',unit==='month'?month(t):short(t));
    }
    const a=at(start);
    q('statCaption').textContent=({
      score:'En % des points possibles · nulle = ½ point',
      delta:plural(a.rated,'partie')+' avec variation renseignée',
      n:'Toutes les parties de la sélection',
      endRate:a.report.edge.wins+' / '+a.eligible+' parties gagnées après une finale entre 60 et 90 % de chances de gain',
      accuracy:plural(a.report.all.moves,'coup')+' évalués · '+a.analyzed+' / '+a.n+' parties analysées',
      acpl:'Perte moyenne · '+plural(a.report.all.moves,'coup')+' évalués',
      earlyRate:'En % · '+a.early+' / '+a.analyzed+' avec une erreur ou une gaffe dans les 10 premiers coups',
      convert:'En % · '+a.converted+' / '+a.ahead+' après un avantage de +2 ou plus'
    })[metric]??'Stockfish · '+a.analyzed+' / '+a.n+' parties analysées';
  }
  function repeated(rows){
    const box=clear(q('statRepeat'));
    box.hidden=true;
    if(rows.length<2) return;
    // Une importation avec des coups illisibles ne doit pas masquer les résultats.
    let groups;
    try { groups=groupPositions(rows,repertoire,reviews); } catch { return; }
    const candidates=groups.flatMap(g=>g.moves.filter(m=>m.flag && m.entries[0].ply<20).map(m=>({g,m})));
    const hit=candidates.sort((a,b)=>b.m.entries.length-a.m.entries.length || b.m.gap-a.m.gap)[0];
    if(!hit) return;
    const {g,m}=hit;
    const {game,ply}=m.entries[0];
    const move=(Math.floor(ply/2)+1)+(ply%2?'… ':'. ')+m.san;
    box.hidden=false;
    el(box,'h3','Un coup à vérifier · '+move);
    const note='Dans la même position, tu as joué '+m.san+' '+m.entries.length+' fois sur '+g.count+'. '+
      (g.best && !m.estimate?'Compare avec '+g.best+' à la profondeur '+g.depth+'.':'Perte moyenne estimée à '+fmt(m.gap/100,2)+' pion sur les coups analysés.');
    el(box,'p',note);
    action(box,'Revoir la position →',()=>review(game,ply,note));
  }
  function work(a,b){
    const box=clear(q('statFocus')),phases=clear(q('statPhases')),conv=clear(q('statConvert'));
    if(!a.n){ el(box,'p','Choisis une autre période ou élargis les filtres.');return; }
    el(box,'p','Stockfish · '+a.analyzed+' / '+a.n+' parties analysées','coverage');
    if(!a.analyzed){
      el(box,'p','Analyse les parties pour voir où tu perds le plus souvent l’avantage.');
      el(box,'a','Ouvrir les analyses →').href='#batch';
    }else{
      const priority=a.openings.find(x=>x.priority);
      const phaseIndex=a.stages.reduce((best,s,i)=>s.hits>a.stages[best].hits?i:best,0);
      const stage=priority?priority.stages[0]:a.stages[phaseIndex];
      if(stage.example){
        const {game,i,label}=stage.example;
        el(box,'b',priority?priority.name+' · '+sideName(priority.side):stageNames[phaseIndex]);
        el(box,'p',priority?priority.early+' parties sur '+priority.analyzed+' analysées avec une erreur ou une gaffe dès les dix premiers coups.':
          (stage.hits===1?'1 erreur ou gaffe':stage.hits+' erreurs ou gaffes')+' sur '+plural(stage.moves,'coup')+' dans cette tranche. Revois la plus coûteuse.');
        const move=(Math.floor(i/2)+1)+(i%2?'…':'.')+' '+french(game.moves?.[i]||'');
        action(box,'Revoir le coup '+move,()=>review(game,i,label+' · '+stageNames[phase(i)]+' · '+game.opponent),'statReplay');
      }else el(box,'p','Aucune erreur ni gaffe relevée sur les parties analysées.');
      el(phases,'h3','Erreurs et gaffes pour 100 coups');
      const rates=a.stages.map(s=>s.moves?100*s.hits/s.moves:null);
      const peak=Math.max(1,...rates);
      rates.forEach((v,i)=>{
        const row=el(phases,'div','','phaseLine');
        el(row,'span',stageNames[i]);
        const bar=el(row,'div');
        if(v!=null) el(bar,'i').style.width=v*100/peak+'%';
        el(row,'b',v==null?'—':fmt(v));
      });
      el(conv,'p',a.ahead?a.converted+' / '+a.ahead+' parties gagnées après avoir eu au moins +2.':'Aucune position à +2 avant un de tes coups.');
    }
    el(conv,'h3','Points par couleur');
    for(const key of ['white','black']) if(a[key].n){
      const row=el(conv,'div','','colorLine');
      el(row,'span',sideName(key)+' · '+plural(a[key].n,'partie'));
      el(row,'b',pct(a[key].score));
      el(row,'span',difference(a[key],b[key],'score'));
    }
  }
  function book(a,b){
    const expanded=new Set([...q('statRows').querySelectorAll('details[open]')].map(e=>e.dataset.item));
    const rows=clear(q('statRows'));
    const before=new Map(b.openings.map(x=>[x.key,x]));
    q('statBookHint').textContent=a.openings.length?'Ouvre une ligne pour voir la précision par phase ou filtrer le bilan.':'Aucune ouverture renseignée sur cette sélection.';
    for(const item of a.openings.slice(0,limit)){
      const old=before.get(item.key);
      const group=el(rows,'details','','openingGroup');
      group.dataset.item=item.key;
      group.open=expanded.has(item.key);
      const row=el(group,'summary','','openingLine');
      const text=el(row,'span');
      el(text,'b',item.name);
      el(text,'span',sideName(item.side)+' · '+plural(item.n,'partie'));
      if(item.priority) el(text,'em','À revoir');
      const stats=el(row,'span');
      el(stats,'b',pct(item.score));
      el(stats,'span','des points');
      el(row,'span','›','bookArrow');
      const body=el(group,'div','','openingStats');
      const diff=old?difference(item,old,'score'):'—';
      el(body,'p',item.w+' V / '+item.d+' N / '+item.l+' D · '+pct(100*item.w/item.n)+' de victoires'+(item.n<3?' · Peu joué':''));
      if(diff!=='—') el(body,'p','Écart de score sur la période · '+diff);
      const parts=a.report.openings.get(item.key);
      if(parts){
        const grid=el(body,'div','','openingGrid');
        for(const title of ['Phase','Précision','Perte / coup']) el(grid,'b',title);
        parts.forEach((v,i)=>{
          el(grid,'span',['Ensemble','Ouverture','Milieu','Finale'][i]);
          el(grid,'span',pct(v.accuracy));
          el(grid,'span',v.acpl==null?'—':fmt(v.acpl)+' cp');
        });
      }
      el(body,'p',item.analyzed?'Erreur ou gaffe avant le 11ᵉ coup · '+item.early+' / '+item.analyzed+' analysées':'Aucune analyse complète');
      action(body,'Filtrer le bilan sur cette ouverture →',()=>{
        side.value=item.side;
        choice.value=JSON.stringify({[detail.value]:item.name});
        if(detail.value==='family') detail.value='variant';
        limit=5;
        draw();
        location.hash='statistiques';
      });
    }
    q('statMore').hidden=a.openings.length<=5;
    q('statMore').textContent=limit===5?'Tout afficher ('+a.openings.length+')':'Réduire';
  }
  return (rows,analysis,openingBook,history,blitz)=>{
    repertoire=openingBook||{};
    games=rows.filter(g=>Number.isFinite(utc(g.date))).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    reviews=analysis;
    timeline(q("monthly"),games,reviews,history,blitz);
    populate();
    draw();
  };
}
