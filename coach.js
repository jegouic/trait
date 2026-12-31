import {day,iso,periods} from './history.js?v=25';
import {metrics} from './progression.js?v=25';
import {drills,theme} from './tactics.js?v=25';
import {openGame} from './review.js?v=25';

const stamp=g=>Date.parse(g.date);
const key=item=>theme(item)+' · '+(item.defend?'Défense':'Attaque');
const analyzed=(game,review)=>review?.line && review.scores?.length===review.line.split(' ').length+1 &&
  (!game.moves?.length || review.scores.length===game.moves.length+1);
const points=g=>g.result==='Victoire'?1:g.result==='Nulle'?0.5:0;
const rate=(n,total)=>total?n/total:null;
const percent=v=>v==null?'—':(100*v).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %';
const date=t=>iso(t).slice(5).split('-').reverse().join('/');
const count=(n,word)=>n+' '+word+(n===1?'':'s');

export function trainingStats(deck,log,until=Infinity) {
  const groups=new Map(), cards=new Map(deck.map(c=>[c.id,c]));
  const rows=Object.entries(log.base).map(([id,e])=>({id,time:e.time,grade:e.grade}));
  for(const e of Object.values(log.events)) {
    if(!log.base[e.id] || e.time>log.base[e.id].time) rows.push(e);
  }
  for(const e of rows.sort((a,b)=>a.time-b.time)) {
    const card=cards.get(e.id);
    if(!card || e.time>=until) continue;
    const k=key(card.item);
    if(!groups.has(k)) groups.set(k,{first:e.time,attempts:0,again:0,latest:new Map()});
    const group=groups.get(k);
    group.attempts++;
    if(e.grade===1) group.again++;
    group.latest.set(e.id,e.grade);
  }
  return groups;
}

function aggregate(games,reviews) {
  const motifs=new Map(), openings=new Map(), complete=[];
  for(const g of games) {
    const family=g.opening?.split(':')[0].trim();
    if(family && family!=='?') {
      const title=family+' · '+(g.side==='white'?'Blancs':'Noirs');
      if(!openings.has(title)) openings.set(title,{points:0,games:[]});
      const group=openings.get(title);
      group.points+=points(g);
      group.games.push(g);
    }
    const r=reviews[g.id];
    if(!analyzed(g,r)) continue;
    complete.push(g);
    for(const item of r.tactics||[]) {
      const title=key(item);
      if(!motifs.has(title)) motifs.set(title,new Map());
      const hits=motifs.get(title);
      if(!hits.has(g.id)||hits.get(g.id).item.loss<item.loss) hits.set(g.id,{game:g,item});
    }
  }
  return {motifs,openings,complete};
}

export function compare(recent,previous,reviews,training) {
  const a=aggregate(recent,reviews), b=aggregate(previous,reviews);
  const motifs=[];
  for(const title of new Set([...a.motifs.keys(),...b.motifs.keys(),...training.keys()])) {
    const hits=[...(a.motifs.get(title)?.values()||[])].sort((x,y)=>y.item.loss-x.item.loss);
    const prior=b.motifs.get(title)?.size||0;
    const current=rate(hits.length,a.complete.length), before=rate(prior,b.complete.length);
    const trained=training.get(title);
    const after=trained?hits.filter(x=>stamp(x.game)>trained.first):[];
    const played=trained?a.complete.filter(g=>stamp(g)>trained.first).length:0;
    const pre=trained?hits.filter(x=>stamp(x.game)<trained.first).length:0;
    const earlier=trained?a.complete.filter(g=>stamp(g)<trained.first).length:0;
    const delta=Math.min(a.complete.length,b.complete.length)>=10 ? current-before : null;
    const severity=hits.reduce((s,x)=>s+(x.item.loss>=20?2:1),0);
    motifs.push({title,hits,current,before,delta,trained,after,played,prior,pre,earlier,
      weight:severity+after.length+Math.min(3,trained?.again||0)});
  }
  motifs.sort((x,y)=>y.weight-x.weight||y.prior-x.prior);
  const openings=[];
  for(const [title,group] of a.openings) {
    const old=b.openings.get(title);
    const n=group.games.length, prev=old?.games.length||0;
    const current=group.points/n, before=prev?old.points/prev:null;
    const delta=Math.min(n,prev)>=3?current-before:null;
    const example=group.games.find(g=>g.result==='Défaite'&&g.moves?.length) || group.games.find(g=>g.moves?.length);
    openings.push({title,n,prev,current,before,delta,example});
  }
  openings.sort((x,y)=>Number(y.delta!==null)-Number(x.delta!==null)||Math.abs(y.delta)-Math.abs(x.delta)||y.n-x.n);
  return {motifs,openings,total:a.complete.length,prior:b.complete.length};
}

export function weekly(games,reviews,training,now=Date.now()) {
  const today=Date.parse(iso(now));
  const monday=today-((new Date(today).getUTCDay()+6)%7)*day;
  const start=monday-28*day;
  const rows=games.filter(g=>stamp(g)>=start && stamp(g)<=now);
  const prior=games.filter(g=>stamp(g)>=start-28*day && stamp(g)<start);
  const report=compare(rows,prior,reviews,training);
  const plans=[];
  const motifs=report.motifs.filter(m=>m.hits.length);
  const weak=report.openings.filter(o=>o.n>=4 && (o.current<0.5 || (o.delta!=null && o.delta<=-0.1)))
    .sort((a,b)=>(0.5-b.current)*b.n-(0.5-a.current)*a.n)[0];
  const addMotif=m=>{
    const {item,game}=m.after[0]||m.hits[0];
    const reason=count(m.hits.length,'partie')+' sur '+report.total+(m.after.length?' · '+m.after.length+' après révision':'');
    plans.push({title:m.title,reason,action:drills[theme(item)],game,item});
  };
  motifs.slice(0,2).forEach(addMotif);
  if(weak) plans.push({title:weak.title,reason:percent(weak.current)+' des points en '+count(weak.n,'partie'),
    action:'Rejoue les dix premiers coups. Repère ta première hésitation et choisis une réponse pour la prochaine partie.',game:weak.example});
  for(const m of motifs.slice(2)) if(plans.length<3) addMotif(m);
  if(plans.length<3 && rows.length>report.total) plans.push({title:'Compléter les analyses',
    reason:report.total+' / '+rows.length+' parties analysées',action:'Lance Stockfish pour intégrer les parties manquantes au bilan.',link:'#batch'});
  for(const [title,t] of training) {
    if(plans.length>=3) break;
    const remaining=[...t.latest.values()].filter(g=>g===1).length;
    if(remaining && !plans.some(p=>p.title===title)) plans.push({title,reason:count(remaining,'position')+' à revoir',action:'Rejoue les positions difficiles sans afficher la solution.'});
  }
  return {monday,start,plans};
}

function add(parent,tag,text='',cls='') {
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=text;
  parent.append(node);
  return node;
}
function button(parent,label,fn) {
  const control=add(parent,'button',label);
  control.type='button';
  control.onclick=fn;
  return control;
}
function change(parent,delta,lower=false) {
  if(delta===null) return add(parent,'span','Peu de recul','neutral');
  const diff=Math.round(delta*1000)/10;
  if(!diff) return add(parent,'span','Stable','neutral');
  const better=lower?diff<0:diff>0;
  add(parent,'span',(diff>0?'+':'')+diff.toLocaleString('fr-FR')+' pts',better?'better':'worse');
}

export function createCoach(blitz,cache) {
  const panel=document.querySelector('#coach'), plan=document.querySelector('#week');
  const q=s=>panel.querySelector(s), body=q('.coachBody');
  let practice,selection,all=[],otherReviews={},tab='motifs';
  const label=blitz?'Blitz':'Rapides';

  function example(parent,game,item) {
    if(!game?.moves?.length) return;
    button(parent,'Revoir le '+date(game.date),async e=>{
      const control=e.currentTarget;
      try { await openGame(game,cache,item?.ply,item?.why); }
      catch { control.textContent='Exemple indisponible'; }
    });
  }
  function train(parent,title) {
    if(!practice) return;
    const cards=practice.deck.filter(card=>key(card.item)===title);
    if(!cards.length) return;
    button(parent,'S’entraîner',()=>practice.play(cards));
  }
  function drawPlan() {
    if(!selection) return;
    const {games,reviews}=selection;
    const t=practice?trainingStats(practice.deck,practice.log,Date.now()+1):new Map();
    const {monday,start,plans}=weekly(games,reviews,t);
    plan.hidden=!plans.length;
    plan.querySelector('.weekLabel').textContent=label+' · Semaine du '+date(monday)+' au '+date(monday+6*day);
    plan.querySelector('.basis').textContent='Depuis le '+date(start)+' · Priorité aux motifs fréquents, aux gaffes et aux erreurs répétées après révision. Les résultats d’ouverture comptent à partir de quatre parties.';
    const grid=plan.querySelector('.planGrid');
    grid.replaceChildren();
    plans.forEach((p,i)=>{
      const card=add(grid,'div','','task');
      add(card,'small','0'+(i+1)+'   /   '+p.reason);
      add(card,'h3',p.title);
      add(card,'p',p.action);
      const controls=add(card,'div','','actions');
      train(controls,p.title);
      example(controls,p.game,p.item);
      if(p.link) add(controls,'a','Aller aux analyses').href=p.link;
    });
  }

  function draw() {
    if(!selection) return;
    const {result,reviews,mode,from,to}=selection;
    panel.hidden=!result?.recent.length;
    if(panel.hidden) return;
    const {recent,previous,start,end}=result;
    const until=end===undefined?Date.now()+1:Math.min(Date.now()+1,end+day);
    const training=practice?trainingStats(practice.deck,practice.log,until):new Map();
    const report=compare(recent,previous,reviews,training);
    const windowName=start===undefined?count(recent.length,'partie'):date(start)+' – '+date(end);
    q('.scope').textContent=label+' · '+windowName+' · '+report.total+'/'+recent.length+' analysées';
    body.replaceChildren();
    for(const control of panel.querySelectorAll('[data-tab]')) control.setAttribute('aria-pressed',String(tab===control.dataset.tab));
    function line(title,info) {
      const row=add(body,'div','','fact');
      const text=add(row,'div');
      add(text,'b',title);
      add(text,'p',info);
      return add(row,'div','','actions');
    }
    function more(rows,render) {
      rows.slice(0,5).forEach(render);
      if(rows.length>5) button(body,'Voir les '+rows.length+' lignes',e=>{
        e.currentTarget.remove();
        rows.slice(5).forEach(render);
      });
    }
    if(tab==='speeds') {
      const other=periods(all,mode,from,to).recent;
      const rapid=blitz?other:recent, fast=blitz?recent:other;
      const r=metrics(rapid,blitz?otherReviews:reviews), b=metrics(fast,blitz?reviews:otherReviews);
      const table=add(body,'table');
      const header=table.createTHead().insertRow();
      for(const s of ['Indicateur','Rapides','Blitz']) add(header,'th',s);
      const tbody=table.createTBody();
      for(const [i,name] of ['Points marqués','Erreurs / partie','Gaffes / partie','Analysées'].entries()) {
        const row=tbody.insertRow();
        for(const v of [name,r[i],b[i]]) row.insertCell().textContent=v;
      }
      const both=compare(rapid,fast,{...otherReviews,...reviews},new Map());
      const gap=both.motifs.filter(m=>m.delta!==null && Math.abs(m.delta)>=0.01)
        .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0];
      if(gap) add(body,'p',gap.title+' présente le plus grand écart entre les deux cadences. Ce motif apparaît dans '+percent(gap.current)+' des rapides analysées et '+percent(gap.before)+' des blitz analysés.','insight');
      const info=add(body,'p',mode.startsWith('n')?'Dernières parties de chaque cadence, sur des dates potentiellement différentes.':'Même période pour les deux cadences.');
      if(!other.length) info.append(' Aucune partie disponible dans l’autre cadence.');
      else if(!other.some(g=>analyzed(g,otherReviews[g.id]))) info.append(' Lance les analyses dans l’autre cadence pour comparer les erreurs.');
      const link=add(body,'a',blitz?'Ouvrir les rapides':'Ouvrir les blitz');
      link.href='?mode='+(blitz?'rapid':'blitz')+'#progression';
      return;
    }
    if(tab==='fsrs') {
      const rows=report.motifs.filter(m=>m.trained).sort((a,b)=>b.after.length-a.after.length);
      add(body,'p','Depuis la première révision connue du motif, seules les parties analysées de la sélection commencées ensuite sont comptées. Les notes FSRS incluent tes corrections. Une réapparition ne mesure pas à elle seule l’effet de l’entraînement.');
      if(!rows.length) add(body,'p','Aucune révision connue à cette date. Lance une série depuis les rapides pour commencer le suivi.');
      more(rows,m=>{
        const t=m.trained;
        const good=[...t.latest.values()].filter(g=>g>=3).length;
        const summary='Bien ou Facile au dernier passage sur '+good+'/'+t.latest.size+' · '+count(t.attempts,'révision')+' depuis le '+date(t.first);
        const row=line(m.title,summary);
        if(m.earlier && m.played) {
          const info='Parties touchées avant · '+m.pre+'/'+m.earlier+' ('+percent(m.pre/m.earlier)+') · Après · '+m.after.length+'/'+m.played+' ('+percent(m.after.length/m.played)+')';
          add(row.previousElementSibling,'p',info);
        }
        const status=m.played?count(m.after.length,'récidive')+' en '+count(m.played,'partie'):'Aucune partie analysée après dans la sélection';
        add(row,'span',status,m.after.length?'worse':'neutral');
        const hit=m.after[0];
        if(hit) example(row,hit.game,hit.item);
        train(row,m.title);
      });
      return;
    }
    const tactical=tab==='motifs';
    add(body,'p',tactical?
      'Part des parties analysées avec au moins une erreur du motif. Une baisse est favorable. Les détections locales à profondeur 10 restent à confirmer.':
      'Points marqués par famille d’ouverture et par couleur, nulles comprises. Le résultat de la partie dépend aussi des coups joués après l’ouverture.');
    const candidates=(tactical?report.motifs:report.openings)
      .filter(x=>x.delta!==null && Math.abs(x.delta)>=0.01)
      .sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta));
    const gains=candidates.find(x=>tactical?x.delta<0:x.delta>0);
    const losses=candidates.find(x=>tactical?x.delta>0:x.delta<0);
    if(gains || losses) {
      const insights=add(body,'div','','insight');
      for(const row of [gains,losses]) {
        if(!row) continue;
        const text=add(insights,'div');
        add(text,'b',row===gains?'En progrès':'À surveiller');
        add(text,'div',row.title+' · '+percent(row.before)+' → '+percent(row.current));
      }
    }
    if(!previous.length) {
      add(body,'p','Pas de période précédente disponible pour cette sélection.');
      if(selection.games.length>=40) button(body,'Comparer les 20 dernières aux 20 précédentes',()=>{
        const select=document.querySelector('#window');
        select.value='n20';
        select.onchange();
      });
    }
    if(tactical) {
      const rows=report.motifs.filter(m=>m.hits.length||m.prior);
      if(!rows.length) add(body,'p',report.total?'Aucun motif détecté.':'Analyse des parties pour faire apparaître les motifs.');
      more(rows,m=>{
        const summary=(report.total?percent(m.current)+' ('+m.hits.length+'/'+report.total+')':'Aucune analyse')+(report.prior?' · Avant '+percent(m.before)+' ('+m.prior+'/'+report.prior+')':'');
        const row=line(m.title,summary);
        change(row,m.delta,true);
        const hit=m.hits[0];
        if(hit) example(row,hit.game,hit.item);
        train(row,m.title);
      });
    } else {
      if(!report.openings.length) add(body,'p','Aucune ouverture identifiée sur cette période.');
      more(report.openings,o=>{
        const summary=percent(o.current)+' sur '+count(o.n,'partie')+(o.prev?' · Avant '+percent(o.before)+' sur '+count(o.prev,'partie'):'');
        const row=line(o.title,summary);
        change(row,o.delta);
        example(row,o.example);
      });
    }
    add(body,'p',tactical?'Écart en points de pourcentage dès 10 parties analysées de chaque côté. Les occasions de jouer un motif varient d’une partie à l’autre.':'Écart en points de pourcentage dès trois parties de chaque côté. Les petits échantillons restent fragiles.','footnote');
  }
  for(const control of panel.querySelectorAll('[data-tab]')) control.onclick=()=>{tab=control.dataset.tab;draw();};
  let lastGames,lastReviews;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) drawPlan();});
  return {
    practice(state){practice=state; draw(); drawPlan();},
    other(games,reviews){all=games;otherReviews=reviews;draw();},
    update(data) {
      selection=data;
      draw();
      if(lastGames!==data.games || lastReviews!==data.reviews) drawPlan();
      lastGames=data.games;
      lastReviews=data.reviews;
    }
  };
}
