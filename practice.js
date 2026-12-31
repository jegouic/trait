import {merge,replay,setupCloud} from './sync.js?v=29';
import {Chess} from './engine/chess.js';
import {blindBoard,draw,french} from './review.js?v=29';

const el=id=>document.getElementById(id);
import {fsrs,createEmptyCard,Rating} from './fsrs/fsrs.js';

const storage='trait.practice.fsrs.v1';
const legacy='trait.practice.v1';
const scheduler=fsrs({request_retention:0.90,enable_fuzz:false});
const grades=[[Rating.Again,'À revoir'],[Rating.Hard,'Difficile'],[Rating.Good,'Bien'],[Rating.Easy,'Facile']];
const when=date=>new Date(date).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'});

export function schedule(previous,grade,time) {
  const now=new Date(time);
  const card=previous?.card ?? createEmptyCard(now);
  const next=scheduler.next(card,now,grade).card;
  return {time,grade,retry:grade===Rating.Again,card:next};
}

export function migrate(history) {
  return Object.fromEntries(Object.entries(history).map(([id,row])=>[
    id,row.card ? row : schedule(null,row.retry?Rating.Again:Rating.Good,row.time)
  ]));
}

export function queue(deck,history,now=Date.now()) {
  const fresh=[],due=[],later=[];
  for (const problem of deck) {
    const row=history[problem.id];
    if (!row) fresh.push(problem);
    else if (new Date(row.card.due).getTime()<=now) due.push(problem);
    else later.push(problem);
  }
  const byDue=(a,b)=>new Date(history[a.id].card.due)-new Date(history[b.id].card.due);
  return {fresh,due:due.sort(byDue),later:later.sort(byDue)};
}

function interval(due,time) {
  const mins=Math.ceil((due-time)/60000);
  if (mins<60) return mins+' min';
  if (mins<1440) return Math.round(mins/60)+' h';
  return Math.round(mins/1440)+' j';
}

export function makeDeck(reviews) {
  const unique=new Map();
  for (const review of Object.values(reviews)) {
    for (const item of review.tactics || []) {
      if (!item.solution?.length || !item.mistake?.length) continue;
      const prefix=review.line.split(' ').slice(0,item.ply);
      const board=new Chess();
      for (const move of prefix) board.move(move);
      const fen=board.fen();
      const position=fen.split(' ').slice(0,4).join(' ');
      if (!unique.has(position)) unique.set(position,{
        item, prefix, fen, flipped:board.turn()==='b', id:item.id+'-'+item.ply
      });
    }
  }
  return [...unique.values()];
}

export function selectSeries(deck,history,retry=false,now=Date.now()) {
  if (retry) return deck.filter(x=>history[x.id]?.retry)
    .sort((a,b)=>history[a.id].time-history[b.id].time).slice(0,5);
  const {fresh,due}=queue(deck,history,now);
  for (let i=fresh.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [fresh[i],fresh[j]]=[fresh[j],fresh[i]];
  }
  return due.concat(fresh).slice(0,5);
}

export function matches(move,item) {
  return !!move && (move.lan===item.solution[0] || move.san.endsWith('#'));
}

export async function setupPractice(reviews,key,save,raw,coach,blitz=false,library) {
  const deck=makeDeck(reviews);
  if (!deck.length) return;
  let log={base:{},events:{}}, notify=()=>{}, history={}, writing=Promise.resolve(), writable=true, timer;
  function warn(message) {
    el('storageNotice').textContent=message;
  }
  function persist() {
    if (!writable) return;
    const snapshot=structuredClone(log);
    writing=writing.then(()=>save(key,snapshot,'trait.practice.fsrs.v2')).catch(()=>{
      warn('Progression conservée uniquement pour cette session.');
    });
  }
  try {
    const current=localStorage.getItem("trait.practice.fsrs.v2");
    const data=current ?? localStorage.getItem(storage) ?? localStorage.getItem(legacy);
    if (data) {
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
      const value=JSON.parse(new TextDecoder().decode(clear));
      log=current ? value : {base:migrate(value),events:{}};
      history=replay(log,schedule);
      if (!current) persist();
    }
  } catch {
    writable=false;
    warn('Historique illisible. Les résultats restent dans cette session.');
  }
  function update() {
    clearTimeout(timer);
    const now=Date.now();
    const {fresh,due,later}=queue(deck,history,now);
    const retry=deck.filter(x=>history[x.id]?.retry).length;
    const total=Math.min(5,due.length+fresh.length);
    const viewed=deck.length-fresh.length;
    const count=(n,label)=>n+' '+label+(n>1?'s':'');
    el('deckProgress').max=deck.length||1;
    el('deckProgress').value=viewed;
    el('drillStats').textContent=viewed+' / '+deck.length+' positions vues · '+count(fresh.length,'inédite');
    const next=later.length ? new Date(history[later[0].id].card.due) : null;
    el('dueStats').textContent=(due.length?due.length+' à réviser maintenant':'Révisions à jour')+(next?' · Prochaine échéance le '+when(next):'');
    el('practice').disabled=!total;
    el('practice').textContent=total ? (due.length?'Réviser':'Commencer')+' · '+total+(total===1?' position':' positions') : 'À jour';
    el('retryDrills').hidden=!retry;
    el('retryDrills').textContent='Reprendre mes difficultés ('+retry+')';
    coach?.practice({deck,log,play(cards) {
      // Priorité aux cartes difficiles, puis aux échéances les plus proches.
      const order=c=>history[c.id]?.retry?-1:history[c.id]?Date.parse(history[c.id].card.due):0;
      start(cards.slice().sort((a,b)=>order(a)-order(b)).slice(0,3),record);
    }});
    if (next) timer=setTimeout(update,Math.min(2147483647,next-now+100));
  }
  function record(id,correct) {
    // Une correction de note remplace la tentative, sans compter une deuxième révision.
    const previous=history[id], time=Date.now();
    const controls=el('grades').querySelector('div');
    controls.replaceChildren();
    const uid=crypto.randomUUID();
    let revision=0;
    function choose(grade) {
      log.events[uid]={id,time,grade,revision:++revision};
      history=replay(log,schedule);
      const row=history[id];
      notify();
      for (const button of controls.children) button.setAttribute('aria-pressed',String(+button.value===grade));
      el('nextDue').textContent='Prochaine révision le '+when(row.card.due);
      update();
      persist();
    }
    for (const [grade,label] of grades) {
      const button=document.createElement('button');
      button.type='button';
      button.value=grade;
      const delay=document.createElement('span');
      delay.textContent=interval(schedule(previous,grade,time).card.due,time);
      button.append(label,delay);
      button.onclick=()=>choose(grade);
      controls.append(button);
    }
    choose(correct?Rating.Good:Rating.Again);
  }
  el('training').hidden=blitz;
  if(writable && raw) {
    notify=setupCloud(raw,key,()=>log,remote=>{
      const merged=merge(remote,log);
      const next=replay(merged,schedule);
      log=merged;
      history=next;
      persist();
      update();
    },library);
    el('cloud').hidden=false;
  }
  update();
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) update(); });
  el('practice').onclick=()=>start(selectSeries(deck,history),record);
  el('retryDrills').onclick=()=>start(selectSeries(deck,history,true),record);
}

function start(series,record) {
  const dialog=el('study');
  if (dialog.open || !series.length) return;
  let index=0, found=0, input, answered=false;
  const clearInput=()=>{
    input?.dispose();
    input=null;
    el('explore').hidden=true;
  };
  function ask() {
    answered=false;
    const problem=series[index];
    el('duel').textContent='Problème à l’aveugle';
    el('drillCount').textContent='Position '+(index+1)+' sur '+series.length;
    el('drillHeading').textContent=problem.flipped?'Aux noirs de jouer':'Aux blancs de jouer';
    el('question').hidden=false;
    el('correction').hidden=true;
    input=blindBoard(problem.prefix,problem.flipped,answer);
    el('reveal').onclick=()=>answer(null);
    dialog.scrollTop=0;
  }
  function answer(move) {
    if (answered) return;
    answered=true;
    clearInput();
    const {item,fen,flipped,id}=series[index];
    const hit=matches(move,item);
    if (hit) found++;
    record(id,hit);
    el('question').hidden=true;
    el('correction').hidden=false;
    el('drillHeading').textContent=hit?'Bien joué !':move?'Un autre coup à étudier':'Solution';
    const prompt=move?'Tu as joué '+french(move.san)+'. ':'';
    el('answer').textContent=prompt+'Stockfish propose '+item.best+'. En partie, tu avais joué '+item.played+'.';
    el('theme').textContent=item.title+' · '+(item.defend?'Menace à éviter':'Occasion manquée');
    el('rationale').textContent=(item.defend?'Dans la variante « Coup de partie », voici la menace que tu as laissée. ':'')+item.why;
    const last=index===series.length-1;
    el('advance').textContent=last?'Terminer · '+found+'/'+series.length+' trouvés':'Problème suivant';
    el('advance').onclick=()=>{
      if (last) dialog.close();
      else { index++; ask(); }
    };
    let line, step;
    function show(n) {
      step=Math.max(0,Math.min(n,line.length));
      const board=new Chess(fen);
      let current;
      const moves=line.map((uci,i)=>{
        const m=board.move(uci);
        if (i===step-1) current=m;
        return french(m.san);
      });
      draw(current?.after || fen,current,flipped);
      el('drillLine').replaceChildren();
      el('drillLine').append((line===item.mistake?'Coup de partie':'Solution')+' · ');
      moves.forEach((san,i)=>{
        const token=document.createElement(i===step-1?'b':'span');
        token.textContent=san+' ';
        el('drillLine').append(token);
      });
      el('rewind').disabled=el('prevStep').disabled=step===0;
      el('nextStep').disabled=step===line.length;
    }
    function choose(bad) {
      line=bad?item.mistake:item.solution;
      el('goodLine').setAttribute('aria-pressed',String(!bad));
      el('badLine').setAttribute('aria-pressed',String(bad));
      show(1);
    }
    el('goodLine').onclick=()=>choose(false);
    el('badLine').onclick=()=>choose(true);
    el('rewind').onclick=()=>show(0);
    el('prevStep').onclick=()=>show(step-1);
    el('nextStep').onclick=()=>show(step+1);
    choose(false);
  }
  dialog.classList.add('practicing');
  el('drill').hidden=false;
  el('leave').onclick=()=>dialog.close();
  dialog.onkeydown=e=>{
    if (!answered) return;
    if (e.key==='ArrowRight') el('nextStep').click();
    if (e.key==='ArrowLeft') el('prevStep').click();
  };
  dialog.onclose=()=>{
    clearInput();
    el('explore').hidden=false;
    dialog.classList.remove('practicing');
    el('drill').hidden=true;
    dialog.onkeydown=null;
  };
  ask();
  dialog.showModal();
}
