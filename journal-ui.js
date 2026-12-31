import {names,csv,mergeMonths,months} from './journal.js?v=24';
const fmt=(n,d=1)=>n==null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:d});
const pct=n=>n==null?'—':fmt(n)+' %';
const signed=n=>(n>0?'+':'')+fmt(n);
const delta=(x,y)=>x==null||y==null?'':signed(x-y);
const date=m=>new Date(m+'-01').toLocaleDateString('fr-FR',{month:'short',year:'numeric',timeZone:'UTC'});
const add=(box,tag,value,cls='')=>{
  const e=document.createElement(tag);
  e.className=cls;
  e.textContent=value??'';
  box.append(e);
  return e;
};
function button(box,text,fn){
  const b=add(box,'button',text);
  b.type='button';
  b.onclick=fn;
  return b;
}
function table(box,headers,rows){
  const grid=add(box,'div','','jGrid');
  const t=add(grid,'table');
  const h=t.createTHead().insertRow();
  for(const name of headers) add(h,'th',name).scope='col';
  const body=t.createTBody();
  for(const row of rows){
    const tr=body.insertRow();
    row.forEach((v,i)=>{
      const td=add(tr,i?'td':'th',v??'—');
      if(!i) td.scope='row';
    });
  }
}
function replay(box,x,review,label){
  const g=x.game;
  const text=(Math.floor(x.i/2)+1)+(x.i%2?'…':'.')+' '+(g.moves?.[x.i]||'').replace(/[KQRBN]/g,c=>({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
  const note=label+' · '+text+' · '+pct(x.chance)+' → '+pct(x.chance-x.loss)+' de chances estimées de gain';
  button(box,text+' · '+g.result+' · '+g.date.slice(0,10).split('-').reverse().join('/')+' · −'+fmt(x.loss)+' pts ›',()=>review(g,x.i,note));
}
function fold(box,name){
  const part=add(box,'details');
  add(part,'summary',name);
  return part;
}
function bands(box,j,review){
  const c=j.edge;
  add(box,'h3','Finales avec 60 à 90 % de chances de gain');
  if(!c.games){
    add(box,'p','Aucune finale analysée dans cette plage.','jNote');
  }else{
    add(box,'strong',pct(c.winRate)+' de victoires','jNumber');
    add(box,'p',c.games+' parties · '+c.wins+' V / '+c.draws+' N / '+(c.games-c.wins-c.draws)+' D'+(c.games<5?' · Peu de recul':''),'jNote');
    const bar=add(box,'div','','resultsBar');
    for(const n of [c.wins,c.draws,c.games-c.wins-c.draws]) add(bar,'i').style.width=n*100/c.games+'%';
    if(j.missed.length){
      add(box,'p','Sur '+j.missed.length+' finales non gagnées, '+j.blown+' avec une perte d’au moins 10 points dans cette plage.');
      const choices=j.missed.filter(x=>x.loss>=5);
      if(choices.length){
        const list=fold(box,'Revoir les occasions manquées ('+choices.length+')');
        for(const x of choices) replay(list,x,review,'Finale à convertir');
      }
    }
  }
  const part=fold(box,'Détail par chances de gain');
  add(part,'p','Chaque coup est classé selon l’évaluation avant de jouer. Une même partie peut traverser plusieurs tranches.','jNote');
  table(part,['Avant','Coups','Précision','Perte (cp)'],j.bands.map((s,i)=>[i*10+'–'+(i+1)*10+' %',s.moves,pct(s.accuracy),fmt(s.acpl)]));
}
function compare(box,j,b,review){
  const reliable=j.analyzed>=3&&b.analyzed>=3;
  const rows=j.phases.map((s,i)=>({s,i})).filter(({s})=>s.moves>=30&&s.games>=3)
    .sort((a,b)=>b.s.critical-a.s.critical);
  const target=rows[0];
  const lead=add(box,'div','','jLead');
  add(lead,'small','Bilan de la période');
  add(lead,'h2',j.days+' jour'+(j.days>1?'s':'')+' de jeu · '+pct(j.winRate)+' de victoires');
  if(j.start!=null){
    const range=add(lead,'div','','jRange');
    add(range,'b','Classement · '+j.start+' → '+(j.end??'—'));
    add(range,'span','Min. '+j.min+' · Max. '+j.max);
    add(lead,'div','Classements observés sur les parties classées de la sélection.','jNote');
  }
  if(reliable){
    const gain=j.all.accuracy-b.all.accuracy;
    add(lead,'p','Sur les coups analysés, ta précision '+(Math.abs(gain)<0.05?'est stable':gain>0?'progresse de '+fmt(gain)+' points':'recule de '+fmt(-gain)+' points')+' par rapport à la période précédente. Perte moyenne de '+fmt(j.all.acpl)+' cp, contre '+fmt(b.all.acpl)+' auparavant.');
  }
  if(target?.s.example&&target.s.critical>0){
    const {s,i}=target;
    add(lead,'p',names[i]+' · '+fmt(s.critical)+' erreurs ou gaffes pour 100 coups, le taux le plus élevé des phases suffisamment jouées. '+(i===0?'Reprends la position avant de quitter ta préparation.':i===1?'Avant de jouer, cherche les échecs et les captures de ton adversaire.':'Compare les échanges possibles et vérifie la course des pions.'));
    replay(lead,s.example,review,names[i]);
  }
}
function qualityTable(box,j,b,review){
  add(box,'h3','Qualité et temps par phase');
  const rows=[j.all,...j.phases],prev=[b.all,...b.phases],labels=['Ensemble',...names];
  rows.forEach((c,i)=>{
    const row=add(box,'div','','jPhase');
    const key=add(row,'div');
    add(key,'b',labels[i]);
    add(key,'span',c.moves+' coups','jNote');
    const field=add(row,'div');
    add(field,'strong',pct(c.accuracy));
    const diff=c.games>=3&&prev[i].games>=3&&Math.min(c.moves,prev[i].moves)>=15?delta(c.accuracy,prev[i].accuracy):'';
    add(field,'span',diff?diff+' pts':'Précision','jNote');
    const cp=add(row,'div');
    add(cp,'b',fmt(c.acpl));
    add(cp,'span','cp perdus','jNote');
    const time=add(row,'div');
    add(time,'b',c.time==null?'—':fmt(c.time)+' s');
    add(time,'span',c.timed+' chronos','jNote');
  });
  const errors=fold(box,'Erreurs et pertes par coup');
  table(errors,['Phase','Erreurs','Gaffes','Pour 100¹'],rows.map((r,i)=>[labels[i],r.errors,r.blunders,fmt(r.critical)]));
  add(errors,'p','¹ Erreurs et gaffes pour 100 coups. Les tranches ci-dessous indiquent la perte en centipions.','jNote');
  table(errors,['Perte','Ouv.','Milieu','Finale'],['0 cp','1–10','11–25','26–50','51–100','101–200','201–500','> 500'].map((l,i)=>[l,...j.phases.map(r=>pct(r.moves?100*r.buckets[i]/r.moves:null))]));
  j.phases.forEach((c,i)=>{if(c.example) replay(errors,c.example,review,names[i]);});
}
export function renderJournal(box,j,b,review){
  const opened=[...box.querySelectorAll('details')].map(e=>e.open);
  box.replaceChildren();
  box.hidden=!j.n;
  if(!j.n) return;
  compare(box,j,b,review);
  if(!j.analyzed){
    add(box,'p','Une analyse complète est nécessaire pour mesurer la qualité des coups et les finales.','jNote');
    return;
  }
  const cols=add(box,'div','','jCols');
  qualityTable(add(cols,'div'),j,b,review);
  bands(add(cols,'div'),j,review);
  const part=fold(box,'Comment Trait identifie les finales');
  add(part,'p','Une position est une finale dès que les deux camps réunis ont au plus 26 points de matériel hors rois et pions. Dame 9, tour 5, fou et cavalier 3. Sinon, les dix premiers coups forment l’ouverture et le reste constitue le milieu de jeu. Cette lecture complète les tranches fixes du panneau d’entraînement.');
  add(part,'p','La conversion compte une partie une seule fois si tu as eu le trait en finale avec une estimation entre 60 % inclus et 90 % exclus. La victoire finale est comptée même si la position a ensuite changé. Les occasions montrent la plus forte perte de chaque partie non gagnée à partir de 5 points.');
  add(part,'p','La précision de Trait et les pertes moyennes en centipions (cp) sont calculées sur tes coups analysés. Les évaluations sont plafonnées à ±1 000 cp, y compris les mats. Le premier choix du moteur compte pour zéro perte. Les écarts de précision exigent 3 parties et 15 coups par phase et période. La priorité exige 3 parties et 30 coups. Le temps moyen utilise deux relevés de ta pendule et l’incrément, hors premier coup.');
  box.querySelectorAll('details').forEach((e,i)=>e.open=!!opened[i]);
}
const targets={
  days:['Jours de jeu',12,1,31,1,r=>r?.days??0],
  end:['Classement',1800,100,4000,1,r=>r?.end],
  accuracy:['Précision (%)',90,1,100,0.1,r=>r?.accuracy],
  gaffes:['Gaffes par partie au maximum',1,0,50,0.1,r=>r?.analyzed?r.gaffes/r.analyzed:null],
  conversion:['Finales converties (%)',70,1,100,1,r=>r?.conversion]
};
function objective(box,rows,state){
  const key=new Date().toISOString().slice(0,7);
  const target=add(box,'div','','jTarget');
  const label=add(target,'h3','Mon objectif mensuel');
  const report=add(target,'p');
  const controls=add(target,'div','','jSettings');
  const select=add(controls,'select');
  select.setAttribute('aria-label','Indicateur à suivre');
  for(const [k,[name]] of Object.entries(targets)) select.add(new Option(name,k));
  const value=add(controls,'input');
  value.type='number';
  value.required=true;
  value.setAttribute('aria-label','Valeur cible');
  function choose(){
    const [,initial,min,max,step]=targets[select.value];
    Object.assign(value,{min,max,step,value:initial});
  }
  select.onchange=choose;
  const message=add(target,'div','','jNote');
  message.setAttribute('role','status');
  function draw(){
    const goal=state.goal;
    report.hidden=!goal;
    controls.hidden=!!goal;
    edit.hidden=remove.hidden=!goal;
    message.textContent='Objectif reconduit chaque mois pour cette cadence, sur cet appareil.';
    if(!goal) return;
    const [name,,,,,get]=targets[goal.id];
    const current=get(rows[key]);
    const higher=goal.id!=='gaffes';
    const ok=current!=null&&(higher?current>=goal.value:current<=goal.value);
    label.textContent='Mon objectif · '+date(key);
    report.textContent=name+' · '+fmt(current,2)+' / '+fmt(goal.value,2)+(current==null?' · Données insuffisantes':ok?' · Objectif atteint à ce jour':' · En cours');
    if(goal.id==='conversion') message.textContent+=' '+(rows[key]?.eligible||0)+' finales concernées.';
    if(['accuracy','gaffes'].includes(goal.id)) message.textContent+=' '+(rows[key]?.analyzed||0)+' parties analysées.';
  }
  async function save(goal){
    try{
      await state.saveGoal(goal);
      state.goal=goal;
      label.textContent='Mon objectif mensuel';
      draw();
    }catch{message.textContent='Enregistrement indisponible sur cet appareil.';}
  }
  button(controls,'Définir',()=>{if(value.reportValidity()) save({id:select.value,value:value.valueAsNumber});});
  const edit=button(target,'Modifier',()=>{
    select.value=state.goal.id;
    choose();
    value.value=state.goal.value;
    controls.hidden=false;
    edit.hidden=true;
    value.focus();
  });
  const remove=button(target,'Retirer',()=>save(null));
  choose();
  draw();
}

export function timeline(box,games,reviews,history,blitz){
  const isOpen=box.open;
  const referenceOpen=box.querySelector('details')?.open;
  const pending=box.querySelector('.jSettings:not([hidden])');
  const draft=pending?[pending.querySelector('select').value,pending.querySelector('input').value]:null;
  box.replaceChildren();
  const data=mergeMonths(history?.saved||{},months(games,reviews));
  const keys=Object.keys(data).sort().reverse();
  add(box,'summary','Mon suivi mensuel · '+(blitz?'Blitz':'Rapides'));
  add(box,'p','Toutes couleurs et ouvertures de cette cadence. Les mois reflètent les parties chargées et peuvent être incomplets. '+(history?.available?'Les bilans sont conservés chiffrés sur cet appareil, même après six mois.':'Les bilans affichés dépendent des parties accessibles.'),'jNote');
  if(history?.saveGoal) objective(box,data,history);
  if(keys.length){
    table(box,['Mois','Parties','Fin','Précision','Perte (cp)'],keys.map(k=>{
      const r=data[k];
      return [date(k),r.n,r.end,pct(r.accuracy),fmt(r.acpl)];
    }));
    button(box,'Exporter pour Excel (.csv)',()=>{
      const a=add(box,'a');
      a.href=URL.createObjectURL(new Blob([csv(data)],{type:'text/csv;charset=utf-8'}));
      a.download='Trait-'+(blitz?'blitz':'rapides')+'-suivi.csv';
      a.click();
      setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
    });
  }
  if(!blitz&&history?.references?.length){
    const part=fold(box,'Mes repères de 2024 et 2025');
    add(part,'p','Classeur et bilans personnels · tes anciens calculs de précision et les cadences peuvent différer. Ces repères restent séparés des statistiques de Trait. Le mois de janvier ambigu est exclu.','jNote');
    table(part,['Mois','Début','Fin','Pic','Précision','Perte (cp)'],history.references.map(([m,start,end,min,max,acc,cp])=>[date(m),start,end,max,pct(acc),fmt(cp,2)]));
  }
  box.open=isOpen;
  if(referenceOpen&&box.querySelector('details')) box.querySelector('details').open=true;
  if(draft&&box.querySelector('.jSettings')){
    const controls=box.querySelector('.jSettings'),select=controls.querySelector('select');
    controls.hidden=false;
    select.value=draft[0];
    select.onchange();
    controls.querySelector('input').value=draft[1];
  }
}
