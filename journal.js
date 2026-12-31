import {quality} from './pawns.js?v=27';

export const names=['Ouverture','Milieu de jeu','Finale'];
export const limits=[0,10,25,50,100,200,500,Infinity];
const ratio=(x,n)=>n?x/n:null;
const clip=cp=>Math.max(-1000,Math.min(1000,cp));
const chance=cp=>100/(1+Math.exp(-0.00368208*clip(cp)));

// Les coups UCI des analyses sont déjà validés. On ne suit que les pièces
// (hors pions) pour le matériel, sans recalculer tous les coups légaux.
export function material(line){
  const files='abcdefgh',back='rnbqkbnr',pieces=new Map();
  for(const rank of ['1','8']) for(let i=0;i<8;i++) pieces.set(files[i]+rank,back[i]);
  let value=62;
  const price={n:3,b:3,r:5,q:9,k:0};
  return line.map(move=>{
    const before=value;
    const src=move.slice(0,2),dst=move.slice(2,4),piece=pieces.get(src);
    value-=price[pieces.get(dst)]||0;
    pieces.delete(src);
    pieces.delete(dst);
    if(move[4]) value+=price[move[4]]||0;
    if(piece||move[4]) pieces.set(dst,move[4]||piece);
    if(piece==='k'&&src[0]==='e'&&'cg'.includes(dst[0])){
      const short=dst[0]==='g';
      pieces.delete((short?'h':'a')+src[1]);
      pieces.set((short?'f':'d')+src[1],'r');
    }
    return before;
  });
}
export function elapsed(g,i){
  const inc=String(g.speed).match(/^\d+\+(\d+)$/);
  const a=g.clocks?.[i-2],b=g.clocks?.[i];
  if(i<2||!inc||![a,b].every(v=>Number.isFinite(v)&&v>=0)) return null;
  const seconds=(a-b)/100+Number(inc[1]);
  return seconds<0?null:seconds;
}
function cell(){
  return {moves:0,loss:0,points:0,blunders:0,errors:0,perfect:0,seconds:0,timed:0,
    buckets:limits.map(()=>0),games:0,wins:0,draws:0,example:null};
}
function add(c,g,d,first){
  if(first){
    c.games++;
    if(g.result==='Victoire') c.wins++;
    if(g.result==='Nulle') c.draws++;
  }
  c.moves++;
  c.loss+=d.cp;
  c.points+=d.accuracy;
  c.buckets[limits.findIndex(n=>d.cp<=n)]++;
  if(!d.cp) c.perfect++;
  if(d.loss>=20) c.blunders++;
  else if(d.loss>=10) c.errors++;
  if(d.time!=null){c.seconds+=d.time;c.timed++;}
  if(d.loss>=5&&(!c.example||d.loss>c.example.loss)) c.example={game:g,...d};
}
function finish(c){
  c.accuracy=ratio(c.points,c.moves);
  c.acpl=ratio(c.loss,c.moves);
  c.time=ratio(c.seconds,c.timed);
  c.winRate=ratio(c.wins*100,c.games);
  c.critical=ratio((c.blunders+c.errors)*100,c.moves);
  return c;
}
const cache=new WeakMap();
function decisions(g,r){
  if(!r?.line||!r.scores) return null;
  const prev=cache.get(g);
  if(prev?.review===r&&prev.scores===r.scores&&prev.length===r.scores.length) return prev.data;
  const moves=r.line.split(' '),scores=r.scores;
  if((g.moves?.length&&g.moves.length!==moves.length)||moves.length+1!==scores.length||
      !scores.every(s=>Number.isFinite(s?.cp))) return null;
  const values=material(moves),data=[];
  for(let i=g.side==='black'?1:0;i<moves.length;i+=2){
    const from=scores[i],to=scores[i+1];
    const cp=from.best===moves[i]?0:Math.max(0,clip(from.cp)-clip(to.cp));
    const stage=values[i]<=26?2:i<20?0:1;
    data.push({i,stage,cp,time:elapsed(g,i),chance:chance(from.cp),...quality(from,to,moves[i])});
  }
  cache.set(g,{review:r,scores,length:scores.length,data});
  return data;
}

export function journal(games,reviews={},detail='family'){
  const all=cell(),phases=names.map(cell),bands=Array.from({length:10},cell),edge=cell();
  const openings=new Map(),missed=[],days=new Set();
  let first,last,low=Infinity,high=-Infinity,analyzed=0,wins=0,draws=0,blown=0;
  for(const g of games){
    days.add(g.date.slice(0,10));
    if(g.result==='Victoire') wins++;
    if(g.result==='Nulle') draws++;
    if(g.rated!==false&&Number.isFinite(g.own)&&g.own>0){
      const after=Number.isFinite(g.diff)?g.own+g.diff:null;
      low=Math.min(low,g.own,after??Infinity);
      high=Math.max(high,g.own,after??-Infinity);
      if(!first||g.date<first.date) first=g;
      if(!last||g.date>last.date) last={date:g.date,after};
    }
    const data=decisions(g,reviews[g.id]);
    if(!data?.length) continue;
    analyzed++;
    const name=detail==='family'?g.opening?.split(':')[0].trim():g.opening?.trim();
    const key=g.side+'|'+name;
    if(!openings.has(key)) openings.set(key,[cell(),...names.map(cell)]);
    const book=openings.get(key),seen=new Set();
    function visit(c,d){add(c,g,d,!seen.has(c));seen.add(c);}
    let worst=null;
    for(const d of data){
      visit(all,d);
      visit(phases[d.stage],d);
      visit(book[0],d);
      visit(book[1+d.stage],d);
      if(d.stage!==2) continue;
      visit(bands[Math.floor(d.chance/10)],d);
      if(d.chance>=60&&d.chance<90){
        visit(edge,d);
        if(!worst||d.loss>worst.loss) worst=d;
      }
    }
    if(worst&&g.result!=='Victoire'){
      if(worst.loss>=10) blown++;
      missed.push({game:g,...worst});
    }
  }
  missed.sort((a,b)=>b.loss-a.loss);
  for(const items of openings.values()) items.forEach(finish);
  return {all:finish(all),phases:phases.map(finish),bands:bands.map(finish),edge:finish(edge),
    openings,missed,blown,days:days.size,n:games.length,analyzed,wins,draws,
    start:first?.own??null,end:last?.after??null,min:first?low:null,max:first?high:null,
    winRate:ratio(wins*100,games.length)};
}

export function snapshot(j){
  return {n:j.n,analyzed:j.analyzed,days:j.days,start:j.start,end:j.end,min:j.min,max:j.max,
    wins:j.wins,draws:j.draws,accuracy:j.all.accuracy,acpl:j.all.acpl,
    gaffes:j.all.blunders,conversion:j.edge.winRate,eligible:j.edge.games,
    phases:j.phases.map(p=>[p.moves,p.accuracy,p.acpl,p.blunders,p.time])};
}
export function months(games,reviews){
  const groups=new Map();
  for(const g of games){
    if(!g.date||g.localOnly||g.pgn) continue;
    const m=g.date.slice(0,7);
    if(!groups.has(m)) groups.set(m,[]);
    groups.get(m).push(g);
  }
  return Object.fromEntries([...groups].map(([m,rows])=>[m,snapshot(journal(rows,reviews))]));
}
export function mergeMonths(saved,current){
  const next={...saved};
  for(const [key,row] of Object.entries(current)){
    const old=saved[key];
    // Le premier mois finit par sortir de la fenêtre glissante de six mois.
    if(!old||row.n>old.n||(row.n===old.n&&row.analyzed>=old.analyzed)) next[key]=row;
  }
  return next;
}
export function csv(rows){
  const header=['Mois','Parties','Analysées','Jours joués','Elo début','Fin','Min','Max','Victoires','Nulles','Défaites','Précision (%)','Perte moyenne (cp)','Gaffes','Finales 60–90 (%)','Finales concernées',
    ...names.flatMap(n=>['Coups','Précision (%)','Perte (cp)','Gaffes','Temps (s)'].map(k=>n+' · '+k))];
  const values=Object.entries(rows).sort().map(([m,r])=>[m,r.n,r.analyzed,r.days,r.start,r.end,r.min,r.max,r.wins,r.draws,r.n-r.wins-r.draws,r.accuracy,r.acpl,r.gaffes,r.conversion,r.eligible,...r.phases.flat()]);
  return '\uFEFF'+[header,...values].map(line=>line.map(v=>typeof v==='number'?String(+v.toFixed(2)).replace('.',','):v??'').join(';')).join('\r\n');
}
