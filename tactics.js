import {Chess} from './engine/chess.js';

const names={k:'le roi',q:'la dame',r:'la tour',n:'le cavalier',b:'le fou',p:'le pion'};
const value={k:0,q:9,r:5,n:3,b:3,p:1};
const side=c=>c==='w'?'b':'w';
const chance=cp=>100/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,cp))));
const fr=san=>san.replace(/[KQRBN]/g,c=>({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
const pieces=b=>b.board().flat().filter(Boolean);
const king=(b,c)=>pieces(b).find(p=>p.type==='k' && p.color===c).square;
const attacks=(b,from,to)=>b.attackers(to,b.get(from).color).includes(from);
const describe=(b,sq)=>names[b.get(sq).type]+' en '+sq;
const material=(b,c)=>pieces(b).reduce((s,p)=>s+(p.color===c?1:-1)*value[p.type],0);
const center=(a,b,c)=>{
  const x=s=>s.charCodeAt(0), y=s=>Number(s[1]);
  return (x(b)-x(a))*(y(c)-y(a))===(y(b)-y(a))*(x(c)-x(a)) &&
    (x(b)-x(a))*(x(c)-x(b))+(y(b)-y(a))*(y(c)-y(b))>0;
};

function play(fen,pv) {
  const b=new Chess(fen);
  return pv.slice(0,8).map(uci=>b.move(uci));
}

function terminal(line) {
  const last=line.at(-1);
  if (!last || !last.san.endsWith('#') || line.length%2===0) return;
  const b=new Chess(last.after), k=king(b,b.turn());
  const rank=b.turn()==='w'?'1':'8';
  const back=k[1]===rank && last.to[1]===rank && 'rq'.includes(last.piece)
    && attacks(b,last.to,k) && [-1,0,1].every(dx=>{
      const file=k.charCodeAt(0)+dx;
      if(file<97 || file>104) return true;
      const sq=String.fromCharCode(file)+(rank==='1'?'2':'7');
      return b.get(sq)?.color===b.turn() || b.isAttacked(sq,last.color);
    });
  const title=back?'Mat du couloir':line.length===1?'Mat en un':'Réseau de mat';
  const number=(line.length+1)/2;
  return {title,why:'Après '+fr(last.san)+', '+describe(b,k)+' ne peut ni fuir ni faire parer l’échec.'+
    (back?' La dernière rangée est balayée par '+describe(b,last.to)+'.':'')+
    ' Mat en '+number+' coup'+(number>1?'s':'')+' dans cette ligne.'};
}

// Seul un gain visible dans la ligne est retenu. Le bilan inclut le coup joué
// pour ne pas étiqueter une reprise ordinaire comme une pièce offerte.
export function detect(fen,pv,baseline=fen) {
  const line=play(fen,pv);
  const mate=terminal(line);
  if (mate) return mate;
  if (!line.length || line.at(-1).san.endsWith('#')) return;
  const us=line[0].color, them=side(us);
  const start=material(new Chess(baseline),us);
  const gain=i=>material(new Chess(line[i].after),us)-start;
  if (gain(line.length-1)<1) return;
  for (let i=0;i<=2 && i+2<line.length;i+=2) {
    const [m,answer,take]=line.slice(i,i+3);
    if (!take.captured || gain(Math.min(i+3,line.length-1))<1) continue;
    const b=new Chess(m.after), target=take.to;
    if (answer.to===target || !b.get(target) || b.get(target).color!==them) continue;
    const actor=describe(b,m.to), victim=describe(b,target);
    const k=king(b,them);
    if (take.from===m.to && attacks(b,m.to,target)) {
      const other=pieces(b).filter(p=>p.color===them && p.square!==target &&
        (p.type==='k'||(p.square===answer.from && value[p.type]>=3)) && attacks(b,m.to,p.square))
        .sort((a,b)=>Number(b.type==='k')-Number(a.type==='k'))[0];
      if (other) return {title:'Fourchette',why:'Avec '+fr(m.san)+', '+actor+' attaque à la fois '+
        describe(b,other.square)+' et '+victim+'. Après '+fr(answer.san)+', '+fr(take.san)+' gagne du matériel.'};
    }
    if (take.from===m.to && 'brq'.includes(m.piece) && center(m.to,answer.from,target) &&
        attacks(b,m.to,answer.from) && (answer.piece==='k'||value[answer.piece]>value[take.captured])) {
      return {title:'Enfilade',why:'Après '+fr(m.san)+', '+actor+' attaque '+describe(b,answer.from)+
        '. Son déplacement libère la ligne vers '+victim+', avec la prise '+fr(take.san)+'.'};
    }
    if (take.from!==m.to && b.get(take.from) && 'brq'.includes(take.piece) &&
        center(take.from,m.from,target) && attacks(b,take.from,target) && b.inCheck()) {
      return {title:'Attaque à la découverte',why:fr(m.san)+' donne échec et libère une ligne. Désormais, '+
        describe(b,take.from)+' vise '+victim+'. Après '+fr(answer.san)+', la prise '+fr(take.san)+' devient possible.'};
    }
    if (take.from===m.to && 'brq'.includes(m.piece) && center(m.to,target,k) &&
        attacks(b,m.to,target) && answer.piece!=='k') {
      return {title:'Clouage absolu',why:'Après '+fr(m.san)+', '+actor+' cloue '+victim+
        ' devant le roi en '+k+'. La pièce ne peut pas quitter cet axe. La suite montre '+fr(take.san)+'.'};
    }
  }
  const m=line[0];
  if (!m.captured || !'nbrq'.includes(m.captured) || gain(Math.min(1,line.length-1))<2) return;
  const before=new Chess(fen), after=new Chess(m.after);
  const victim=describe(before,m.to);
  const defenders=after.attackers(m.to,them);
  if (after.moves({verbose:true}).some(r=>r.to===m.to)) return;
  for (const sq of defenders) {
    const k=king(after,them);
    if (sq===k) continue;
    const test=new Chess(m.after);
    test.remove(sq);
    const pin=test.attackers(k,us).find(a=>center(a,sq,k));
    if (pin) return {title:'Défenseur cloué',why:fr(m.san)+' prend '+victim+' mais '+describe(after,sq)+
      ' ne peut pas reprendre sans exposer le roi en '+k+' à '+describe(after,pin)+'.'};
  }
  if (!defenders.length) return {title:'Pièce sans défense',why:fr(m.san)+' capture '+victim+
    '. Aucune pièce du même camp ne contrôle la case '+m.to+' après la prise. La suite conserve un gain matériel.'};
  if (after.inCheck()) return {title:'Prise avec échec',why:fr(m.san)+' prend '+victim+
    ' avec échec. Aucune reprise immédiate n’est légale. Le roi en '+king(after,them)+' doit être protégé.'};
}

export function classify(id,ply,move,pair,depth) {
  const [before,after]=pair;
  if (!before?.pv?.length || !after?.pv || before.pv[0]===move.lan) return;
  const loss=Math.max(0,chance(before.cp)-chance(after.cp));
  const immediate=before.mate===1 && !move.san.endsWith('#');
  if (loss<10 && !immediate) return;
  const missed=detect(move.before,before.pv);
  const allowed=detect(move.after,after.pv,move.before);
  const defend=!!allowed && !immediate;
  const reason=defend?allowed:missed;
  if (!reason) return;
  const moves=play(defend?move.after:move.before,defend?after.pv:before.pv);
  return {...reason,id,ply,depth,defend,loss:Math.round(loss*10)/10,played:fr(move.san),
    best:fr(new Chess(move.before).move(before.pv[0]).san),
    line:(defend?[move]:[]).concat(moves).map(m=>m.lan),
    before:before.cp,after:after.cp};
}

export const theme=item=>/mat/i.test(item.title) ? 'Mats' : item.title;

export function rank(items) {
  const groups = new Map();
  for (const item of items) {
    const title = theme(item);
    if (!groups.has(title)) groups.set(title,{title,items:[],games:new Map()});
    const group=groups.get(title);
    group.items.push(item);
    const weight=item.loss>=20?2:1;
    group.games.set(item.id,Math.max(weight,group.games.get(item.id)||0));
  }
  for (const g of groups.values()) {
    g.weight=[...g.games.values()].reduce((a,b)=>a+b,0);
    g.items.sort((a,b)=>b.loss-a.loss);
  }
  return [...groups.values()].sort((a,b)=>b.weight-a.weight || b.games.size-a.games.size);
}

export const drills={
  'Mats':'Avant chaque échec, vérifie les cases de fuite, les captures et les interpositions. Fais le même contrôle pour ton roi.',
  'Pièce sans défense':'Après ton coup candidat, cherche toutes les prises adverses. Pour chaque pièce attaquée, identifie une reprise légale.',
  'Fourchette':'Cherche une case depuis laquelle une pièce attaque deux cibles. Commence par les échecs de cavalier des deux camps.',
  'Défenseur cloué':'Vérifie si la pièce qui semble défendre une case peut bouger sans découvrir son roi.',
  'Clouage absolu':'Cherche une pièce alignée avec son roi et essaie de l’attaquer une deuxième fois.',
  'Attaque à la découverte':'Repère les tours, fous et dames masqués par une pièce qui peut se déplacer avec échec.',
  'Enfilade':'Cherche une pièce de grande valeur qui en cache une autre sur la même ligne.',
  'Prise avec échec':'Cherche les captures qui obligent le roi à réagir immédiatement.'
};

function add(parent,tag,text) {
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}

export function displayTactics(games,reviews,cache) {
  const byId=new Map(games.map(game=>[game.id,game]));
  const items=Object.entries(reviews).flatMap(([id,r])=>byId.has(id)?r.tactics||[]:[]);
  const panel=document.querySelector('#tactics');
  panel.replaceChildren();
  panel.hidden=!items.length;
  add(panel,'small','Entraînement · Stockfish');
  add(panel,'h2','Mes priorités tactiques');
  const verified=items.filter(x=>x.depth===17).length;
  add(panel,'p',verified+' cas confirmés à deux profondeurs sur les 120 parties initiales. '+
    (items.length>verified?(items.length-verified)+' cas locaux à confirmer. ':'')+
    'Les variantes montrent ce qui était possible, même si ton adversaire a joué autrement.');
  const filter=add(panel,'select','');
  filter.setAttribute('aria-label','Type de tactique');
  filter.add(new Option('Attaque et défense','all'));
  filter.add(new Option('Occasions manquées','attack'));
  filter.add(new Option('Menaces laissées à l’adversaire','defense'));
  const list=add(panel,'div','');
  function populate() {
    list.replaceChildren();
    const rows=items.filter(x=>filter.value==='all'||x.defend===(filter.value==='defense'));
    for (const [i,group] of rank(rows).entries()) {
      const details=add(list,'details','');
      const summary=add(details,'summary','');
      add(summary,'b',(i+1)+'. '+group.title);
      add(summary,'span',group.games.size+(group.games.size===1?' partie':' parties'));
      const threats=group.items.filter(x=>x.defend).length;
      add(details,'p','En défense · '+threats+'   /   En attaque · '+(group.items.length-threats));
      add(details,'p',drills[group.title]);
      for (const item of group.items) {
        const game=byId.get(item.id);
        const button=add(details,'button','');
        const label=Math.floor(item.ply/2)+1+(item.ply%2?'… ':'. ')+item.played;
        add(button,'b',label+' · '+game.opponent);
        add(button,'span',item.title+' · '+(item.defend?'Défense':'Attaque')+
          (item.depth===10?' · Local':'')+' ↗');
        button.onclick=async()=>{
          const {openGame}=await import('./review.js?v=19');
          await openGame(game,cache,item.ply);
        };
      }
    }
  }
  filter.onchange=populate;
  populate();
  const info=add(panel,'details','');
  add(info,'summary','Comment les priorités sont-elles calculées ?');
  add(info,'p','Chaque thème compte une fois par partie, avec un poids double si la perte estimée atteint 20 points de chances de gain. Un seul motif est retenu par coup. Une menace adverse est prioritaire, sauf si tu pouvais mater en un.');
  add(info,'p','Sur le lot initial, les erreurs et gaffes à profondeur 10 ainsi que les mats immédiats manqués sont revus à profondeur 14. Les motifs candidats sont revus à 17. Il faut retrouver le même thème dans le même sens et perdre au moins 10 points aux deux profondeurs, sauf pour un mat en un. Les nouvelles analyses locales à profondeur 10 restent indicatives.');
  add(info,'p','Les motifs sont détectés sur les premiers coups des variantes. Une position non classée peut aussi contenir une tactique. Le classement mesure les difficultés observées, sans compter toutes les occasions réussies.');
}

export function explain(item,fen) {
  const box=document.querySelector('#reason');
  box.hidden=!item;
  if (!item) return;
  const board=new Chess(fen);
  const line=item.line.map(uci=>board.move(uci));
  const label=item.defend?'Menace permise':'Occasion manquée';
  const format=cp=>Math.abs(cp)>9000?'mat '+(cp>0?'pour toi':'contre toi'):
    (cp/100).toLocaleString('fr-FR',{signDisplay:'exceptZero',minimumFractionDigits:2});
  document.querySelector('#motif').textContent=item.title+' · '+label;
  document.querySelector('#why').textContent=item.why;
  document.querySelector('#comparison').textContent='Profondeur '+item.depth+' · '+format(item.before)+
    ' → '+format(item.after)+' après '+item.played+'. Coup conseillé · '+item.best;
  document.querySelector('#sequence').textContent=(item.defend?'Après ton coup · ':'Variante à jouer · ')+
    line.map(m=>fr(m.san)).join(' ');
}
