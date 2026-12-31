import {analyzePawns,fromFen,classify,features,splitKey,families,quality,lineScores,resultRule,structureChanges} from './pawns.js?v=29';

const $=id=>document.getElementById(id);
function add(box,tag,text='',cls=''){
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=cls;
  box.append(el);
  return el;
}
function button(box,text,fn,cls=''){
  const el=add(box,'button',text,cls);
  el.type='button';
  el.onclick=fn;
  return el;
}
const fmt=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:1});
const percent=x=>x==null?'—':fmt(x)+' %';
const count=(n,label)=>n+' '+label+(n>1?'s':'');
const generic=new Set(['start','fluid','sparse','bare']);
const color=side=>side==='white'?'Blancs':'Noirs';
const number=i=>Math.floor(i/2)+1+(i%2?'…':'.');
const moveName=(game,i)=>number(i)+' '+(game.moves?.[i]||'').replace(/[KQRBN]/g,c=>({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
const date=game=>game.date?.slice(0,10).split('-').reverse().join('/')||'';
function diagram(box,key,side){
  const grid=add(box,'div','','pawnDiagram');
  const lists=splitKey(key);
  grid.setAttribute('role','img');
  grid.setAttribute('aria-label','Pions blancs '+(lists[0].join(', ')||'absents')+' · Pions noirs '+(lists[1].join(', ')||'absents'));
  for(const [j,pawns] of lists.entries()) for(const sq of pawns){
    const piece=add(grid,'img');
    piece.alt='';
    piece.src='./pieces/'+(j?'b':'w')+'p.svg';
    const x=sq.charCodeAt(0)-97,y=8-Number(sq[1]);
    piece.style.left=12.5*(side==='black'?7-x:x)+'%';
    piece.style.top=12.5*(side==='black'?7-y:y)+'%';
  }
}
function plans(box,f,key,side){
  add(box,'p',f.idea,'pawnIdea');
  for(const camp of [side,side==='white'?'black':'white']){
    const row=add(box,'div','','pawnPlan');
    add(row,'b',color(camp));
    add(row,'span',f[camp]);
  }
  const info=add(box,'div','','pawnTraits');
  for(const [i,t] of features(key).entries()){
    const data=[count(t.islands,'îlot')];
    if(t.alone.length) data.push('isolés en '+t.alone.join(', '));
    if(t.doubled.length) data.push('doublés sur '+t.doubled.join(', '));
    if(t.passed.length) data.push('passés en '+t.passed.join(', '));
    add(info,'div',(i?'Noirs':'Blancs')+' · '+data.join(' · '));
  }
}
function outcome(r){
  const {wins,draws,losses,games}=r.results;
  return games.length?wins+' V · '+draws+' N · '+losses+' D':'Aucune partie retenue';
}
function resultList(box,r,open){
  if(!r.results.games.length) return;
  const list=add(box,'details','','pawnResults');
  add(list,'summary','Voir les parties retenues ('+r.results.games.length+')');
  list.ontoggle=()=>{
    if(!list.open||list.childElementCount>1) return;
    add(list,'p',resultRule,'pawnMuted');
    for(const {game,i,count,total} of r.results.games){
      const row=button(list,'',()=>open(game,i));
      add(row,'b',game.result);
      add(row,'span',date(game)+' · '+game.opponent);
      add(row,'span',count+'/'+total+' coups ›');
    }
  };
}
function metrics(box,r,withResults=true){
  const panel=add(box,'div','','pawnMeasures');
  const entries=[['Bons coups',percent(r?.rate)],['Précision',percent(r?.accuracy)]];
  if(withResults) entries.push(['Victoires',percent(r.results.rate)]);
  for(const [title,value] of entries){
    const item=add(panel,'span',title);
    add(item,'b',value);
  }
  if(r) add(box,'div',r.moves?r.good+' / '+r.moves+' bons coups · '+r.analyzed+' / '+r.seen+(r.seen>1?' parties analysées':' partie analysée'):count(r.seen,'partie')+' · Aucune analyse complète','pawnMuted');
  if(withResults){
    const n=r.results.games.length;
    const label=add(box,'span',n?outcome(r)+' · '+count(n,'partie')+' retenue'+(n>1?'s':'')+(n<5?' · Peu de recul':''):'Aucune partie au seuil du milieu de jeu','pawnMuted pawnOutcome');
    label.title=resultRule;
  }
}
function badge(box,row){
  const text=row?.status||'Non rencontrée';
  add(box,'span',text,'pawnBadge'+(text==='Solide'?' strong':text==='À travailler'?' weak':''));
}
function trend(box,r,compact=false){
  if(!r?.trend) return;
  const {before,after,delta,mid}=r.trend;
  const label=delta>=3?'En progrès':delta<=-3?'En recul':'Stable';
  add(box,'span',label+' · '+(delta>0?'+':'')+fmt(delta)+' pts','pawnDelta'+(delta<=-3?' loss':''));
  if(!compact) add(box,'p','Précision des '+mid+' premières parties analysées avec cette structure puis des '+mid+' dernières · '+percent(before)+' → '+percent(after),'pawnMuted');
}

// Dans la revue, la chronologie suit tous les demi-coups, même ceux de l’adversaire.
export function gameMap(fens){
  const chapters=[],map=[];
  for(const [i,fen] of fens.entries()){
    const key=fromFen(fen),family=classify(key);
    if(chapters.at(-1)?.family!==family) chapters.push({family,at:i});
    map.push({key,family,index:chapters.length-1});
  }
  return {chapters,map};
}
// Les commentaires accompagnent aussi les parties sans analyse Stockfish.
export function reviewChanges(history,side,label,go){
  const changes=structureChanges(history,side);
  const panel=$('pawnChanges'),note=$('pawnComment');
  panel.replaceChildren();
  panel.open=false;
  panel.hidden=!changes.length;
  add(panel,'summary','Changements de structure ('+changes.length+')');
  const stamp=c=>label(c.first-1)+(c.first===c.at?'':' → '+label(c.at-1));
  for(const c of changes){
    const row=button(panel,'',()=>{go(c.at);$('study').scrollTop=0;});
    add(row,'b',stamp(c));
    add(row,'span',c.to+' ›');
  }
  return ply=>{
    const change=changes.find(c=>c.at===ply) || changes.find(c=>c.first<=ply+1 && c.at>ply);
    note.replaceChildren();
    note.hidden=!change;
    if(!change) return;
    const {from,to,first,at,idea,plan}=change;
    add(note,'b','Changement de structure · '+stamp(change));
    add(note,'strong',from+' → '+to);
    add(note,'p',idea);
    add(note,'p','Ton plan avec les '+color(side)+' · '+plan);
    const target=ply===at?first-1:at;
    button(note,ply===at?'Avant la transformation':'Après la transformation',()=>{go(target);$('study').scrollTop=0;},'pawnLink');
  };
}
export function gamePanel(game,history,ply,scores,moves,go){
  const box=$('pawnReport');
  box.replaceChildren();
  const {family,key,index}=history.map[ply];
  const played=game.moves?.length?game:{...game,moves:moves.map(m=>m.san)};
  const nav=add(box,'div','','pawnNav');
  const back=button(nav,'‹',()=>go(history.chapters[index-1].at));
  back.disabled=!index;
  back.setAttribute('aria-label','Structure précédente');
  const list=add(nav,'select');
  list.setAttribute('aria-label','Structures de cette partie');
  for(const c of history.chapters) list.add(new Option((c.at?'Après '+moveName(played,c.at-1):'Départ')+' · '+c.family.name,c.at));
  list.selectedIndex=index;
  list.onchange=()=>go(+list.value);
  const next=button(nav,'›',()=>go(history.chapters[index+1].at));
  next.disabled=index===history.chapters.length-1;
  next.setAttribute('aria-label','Structure suivante');
  add(box,'div','Étape '+(index+1)+' / '+history.chapters.length+' · '+color(game.side),'pawnMuted');
  add(box,'h3',family.name);
  const review={scores,line:moves.map(m=>m.lan).join(' ')};
  const rows=analyzePawns([game],{[game.id]:review}).rows;
  const data=rows.get(game.side+'/'+family.id);
  if(data?.moves){
    metrics(box,data,false);
    if(moves[ply]?.color===game.side[0]&&lineScores(review,moves.length)){
      const q=quality(scores[ply],scores[ply+1],moves[ply].lan);
      add(box,'div','Coup joué · '+moveName(played,ply)+' · '+percent(q.accuracy)+' de précision','pawnMuted');
    }
  }
  if(data){
    const visit=data.results.games[0];
    add(box,'div',visit?'Partie retenue · '+game.result+' · '+visit.count+' / '+visit.total+' coups du milieu de jeu':'Partie exclue du taux de victoires pour cette famille.','pawnMuted pawnOutcome').title=resultRule;
  }
  if(!data?.moves) add(box,'p',data?'Analyse la partie pour mesurer tes coups dans cette structure.':'Tu n’as pas eu le trait dans cette structure.','pawnMuted');
  plans(box,family,key,game.side);
  const journey=add(box,'div','','pawnJourney');
  add(journey,'h4','Parcours de la partie');
  for(const [j,c] of history.chapters.entries()){
    const btn=button(journey,'',()=>{go(c.at);$('study').scrollTop=0;});
    if(j===index) btn.setAttribute('aria-current','step');
    add(btn,'span',c.at?number(c.at-1):'Début');
    add(btn,'b',c.family.name);
    const last=history.chapters[j+1]?.at??moves.length;
    const steps=[];
    for(let i=c.at;i<last;i++) if(moves[i].color===game.side[0]&&scores.length===moves.length+1){
      steps.push(quality(scores[i],scores[i+1],moves[i].lan));
    }
    const value=steps.length&&steps.every(Boolean)?steps.reduce((s,q)=>s+q.accuracy,0)/steps.length:null;
    add(btn,'span',percent(value));
  }
  add(journey,'div','Précision par étape · touche une ligne pour revoir la position.','pawnMuted');
}
export function livePanel(fen,flipped){
  const box=$('pawnReport'),key=fromFen(fen),family=classify(key);
  box.replaceChildren();
  add(box,'small','Position explorée');
  add(box,'h3',family.name);
  plans(box,family,key,flipped?'black':'white');
  add(box,'p','Repasse à la position complète pour jouer un coup.','pawnMuted');
  button(box,'Retourner',()=>$('flip').click(),'pawnLink');
}
export function pawnPeriod(box,games,reviews,previous,review){
  box.replaceChildren();
  const rows=[...analyzePawns(games,reviews).rows.values()].filter(r=>r.family.id!=='start');
  const prior=analyzePawns(previous,reviews).rows;
  add(box,'p','Tes coups dans la sélection · évolution de la précision par rapport à la période précédente.','pawnMuted');
  add(box,'p','Victoires · '+resultRule,'pawnMuted');
  rows.sort((a,b)=>generic.has(a.family.id)-generic.has(b.family.id)||b.decisions-a.decisions);
  const list=add(box,'div','','pawnPeriodRows');
  for(const [i,r] of rows.entries()){
    const old=prior.get(r.side+'/'+r.family.id);
    const target=r.example||r.first;
    const row=button(list,'',()=>review(target.game,target.i),'pawnPeriodRow');
    row.hidden=i>=4;
    diagram(row,r.family.sample,r.side);
    const info=add(row,'span');
    add(info,'b',r.family.name+' · '+color(r.side));
    add(info,'span',count(r.seen,'partie')+' · '+count(r.moves,'coup')+' analysé'+(r.moves>1?'s':''),'pawnMuted');
    const values=add(row,'span');
    add(values,'b',percent(r.rate)+' bons coups');
    add(info,'span',r.results.games.length?percent(r.results.rate)+' de victoires · '+outcome(r):'Aucune partie retenue pour les victoires','pawnMuted pawnOutcome');
    const diff=r.enough&&old?.enough?r.accuracy-old.accuracy:null;
    add(values,'span','Précision '+percent(r.accuracy)+(diff==null?'':' ('+(diff>0?'+':'')+fmt(diff)+' pts)'),'pawnMuted');
  }
  if(!rows.length) add(list,'p','Pas de structure après la mise en place pour cette sélection.');
  if(rows.length>4) button(box,'Voir les '+rows.length+' structures',e=>{
    for(const row of list.children) row.hidden=false;
    e.currentTarget.hidden=true;
  },'pawnLink');
  add(box,'a','Répertoire et plans des deux camps →','pawnLink').href='#structures';
  return new Set(rows.map(r=>r.family.id)).size;
}
export function createDirectory(open){
  $('pawnRule').textContent=resultRule;
  let side='white',groups,skipped,all,analysis;
  const search=$('pawnSearch'),mode=$('pawnSort'),period=$('pawnPeriod');
  const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function compute(){
    const since=period.value==='all'?-Infinity:Date.parse(new Date().toISOString().slice(0,10))-(+period.value-1)*86400000;
    const result=analyzePawns(all.filter(g=>g.side===side&&Date.parse(g.date)>=since),analysis,true);
    groups=result.rows;
    skipped=result.skipped;
    draw();
  }
  function detail(box,f,row){
    const left=add(box,'div','','pawnPosition');
    const right=add(box,'div','','pawnLesson');
    const variants=[...(row?.variants.values()||[])].sort((a,b)=>b.decisions-a.decisions);
    const board=add(left,'div');
    const where=add(left,'div','','pawnMuted');
    const actions=add(left,'div','','pawnNav');
    let index=-1;
    const prev=button(actions,'‹',()=>show(index-1));
    prev.setAttribute('aria-label','Configuration précédente');
    const pick=add(actions,'select');
    pick.setAttribute('aria-label','Configuration des pions');
    pick.add(new Option('Modèle de référence','-1'));
    variants.forEach((v,i)=>{
      const target=v.example||v.first;
      pick.add(new Option((i+1)+' / '+variants.length+' · '+count(v.decisions,'coup')+' · '+date(target.game)+' · '+moveName(target.game,target.i),i));
    });
    pick.onchange=()=>show(+pick.value);
    const next=button(actions,'›',()=>show(index+1));
    next.setAttribute('aria-label','Configuration suivante');
    const sample=add(left,'div','','pawnSample');
    const lesson=add(right,'div');
    const track=add(right,'div','','pawnTrack');
    if(row){
      add(track,'h4','Tes résultats dans cette famille');
      metrics(track,row);resultList(track,row,open);trend(track,row);
      if(!row.trend) add(track,'div','Évolution disponible à partir de deux groupes de 3 parties et 15 coups analysés chacun.','pawnMuted');
      const target=row.example||row.first;
      button(track,row.example?.loss>=5?'Revoir le coup le plus coûteux →':'Revoir un exemple →',()=>open(target.game,target.i),'pawnAction');
    }
    function show(i){
      index=i;
      pick.value=String(i);
      prev.disabled=i===-1;next.disabled=i===variants.length-1;
      const v=variants[i],key=v?.key||f.sample;
      board.replaceChildren();
      diagram(board,key,side);
      where.textContent=v?'Dans tes parties · '+color(side):'Exemple type · '+color(side)+' en bas';
      sample.replaceChildren();
      if(v){
        const {game,i:ply}=v.example||v.first;
        metrics(sample,v);resultList(sample,v,open);
        button(sample,'Voir '+moveName(game,ply)+' · '+date(game),()=>open(game,ply),'pawnLink');
      }
      lesson.replaceChildren();
      plans(lesson,f,key,side);
    }
    show(-1);
  }
  let limit=6;
  function draw(){
    const box=$('pawnFamilies');
    const expanded=box.querySelector('details[open]')?.dataset.id;
    box.replaceChildren();
    const get=f=>groups.get(side+'/'+f.id);
    const list=families.filter(f=>plain(f.name).includes(plain(search.value.trim()))).filter(f=>{
      if(mode.value==='results') return !!get(f)?.results.games.length;
      if(mode.value==='played') return !!get(f);
      if(mode.value==='work') return ['À travailler','À consolider'].includes(get(f)?.status);
      if(mode.value==='improving') return get(f)?.trend?.delta>=3;
      return true;
    });
    if(mode.value==='results') list.sort((a,b)=>get(b).results.games.length-get(a).results.games.length);
    else if(mode.value==='alpha') list.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
    else if(mode.value==='work') list.sort((a,b)=>get(a).rate-get(b).rate);
    else list.sort((a,b)=>Number(!!get(b))-Number(!!get(a))||
      generic.has(a.id)-generic.has(b.id)||(get(b)?.decisions||0)-(get(a)?.decisions||0));
    const total=[...groups.values()].reduce((s,r)=>s+r.moves,0);
    $('pawnSummary').textContent=groups.size+' / '+families.length+' familles rencontrées · '+count(total,'coup')+' évalué'+(total>1?'s':'')+(skipped?' · '+skipped+' sans historique de coups':'');
    if(!list.length) add(box,'p','Aucun résultat avec ces filtres. Essaie « Toutes les familles ».','tile');
    const more=$('moreFamilies');
    more.hidden=list.length<=limit;
    more.textContent='Voir plus de structures ('+Math.min(limit,list.length)+' / '+list.length+')';
    more.onclick=()=>{
      const next=limit;
      limit+=6;
      draw();
      box.children[next]?.querySelector('summary')?.focus({preventScroll:true});
    };
    for(const f of list.slice(0,limit)){
      const row=get(f),fold=add(box,'details','','pawnCard');
      fold.dataset.id=f.id;
      const head=add(fold,'summary');
      diagram(head,f.sample,side);
      const info=add(head,'span','','pawnLabel');
      add(info,'b',f.name);
      add(info,'span',row?count(row.seen,'partie')+' · '+count(row.variants.size,'configuration'):'Découvrir les plans','pawnMuted');
      badge(info,row);trend(info,row,true);
      if(row) metrics(add(head,'span','','pawnValues'),row);
      add(head,'span','›','pawnArrow');
      const body=add(fold,'div','','pawnBody');
      fold.ontoggle=()=>{
        if(fold.open&&!body.childElementCount) detail(body,f,row);
      };
      if(expanded===f.id) fold.open=true;
    }
  }
  for(const btn of document.querySelectorAll('[data-pawn-side]')) btn.onclick=()=>{
    limit=6;
    side=btn.dataset.pawnSide;
    for(const b of document.querySelectorAll('[data-pawn-side]')) b.setAttribute('aria-pressed',String(b===btn));
    compute();
  };
  search.oninput=mode.onchange=()=>{limit=6;draw();};
  period.onchange=()=>{limit=6;compute();};
  return (games,reviews)=>{all=games;analysis=reviews;compute();};
}
