import {Chess} from './engine/chess.js';

const price={p:1,n:3,b:3,r:5,q:9,k:0};
const fr=san=>san.replace(/[KQRBN]/g,c=>({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
const format=n=>Math.abs(n)>9000 ? (n>0?'mat pour toi':'mat contre toi') :
  (n/100).toLocaleString('fr-FR',{minimumFractionDigits:2,signDisplay:'exceptZero'});

export function offers(move) {
  const exposed=price[move.piece]-(price[move.captured]||0);
  if (exposed<2 || new Chess(move.before).moves().length<2) return [];
  const after=new Chess(move.after);
  return after.moves({verbose:true}).filter(take=>{
    if (take.to!==move.to) return false;
    const recapture=new Chess(take.after).moves({verbose:true}).some(r=>r.to===move.to);
    return exposed-(recapture?price[take.piece]:0)>=2;
  }).map(take=>take.lan);
}

export function qualifies(move,top,alternative) {
  return top?.best===move.lan && !!alternative && top.cp>=0 && alternative.cp<=150 &&
    top.cp-alternative.cp>=50;
}

export async function inspect(session,history,move,ply) {
  const captures=offers(move);
  if (!captures.length) return;
  let result;
  for (const depth of [17,21]) {
    const [top,alternative]=await session.compare(history,depth);
    if (!qualifies(move,top,alternative)) return;
    const reply=await session.accept(history.concat(move.lan),captures,depth);
    if (!reply || reply.cp>0 || !captures.includes(reply.best)) return;
    result={ply,m:move.lan,played:fr(move.san),cp:top.cp,alt:alternative.cp,
      other:fr(new Chess(move.before).move(alternative.best).san),
      accept:[move.lan,...reply.pv],accepted:-reply.cp};
  }
  return result;
}

export function describe(row,fen) {
  const board=new Chess(fen);
  const moves=row.accept.map(uci=>board.move(uci));
  const [first,reply,next]=moves;
  const name={q:'dame',r:'tour',n:'cavalier',b:'fou'}[first.piece];
  const intro='Tu offres '+(first.piece==='n'||first.piece==='b'?'ton ':'ta ')+name+' en '+first.to+'. ';
  let why='Après '+fr(reply.san)+', '+(next?'la suite commence par '+fr(next.san)+'. ':'')+
    'Stockfish évalue cette variante à '+format(row.accepted)+' pour toi.';
  if (first.lan==='g1g6' && reply.lan==='f7g6' && next?.san==='Qxg6+' && moves[4]?.san==='Qxh5+') {
    why='Si le pion f7 prend ta tour, il quitte la protection du roi. Ta dame reprend en g6 avec échec, puis prend le pion h5 avec un nouvel échec. La colonne g est ouverte pour ton autre tour.';
  }
  if (first.lan==='c6e5' && reply.lan==='f4e5' && next?.san==='Bxb5' && next.from==='d7') {
    why='En quittant c6, ton cavalier ouvre la diagonale du fou d7 vers b5. Si les blancs prennent ton cavalier avec le pion f4, tu récupères leur fou en b5 et conserves un pion de plus dans cet échange.';
  }
  return {why:intro+why,line:row.accept,sequence:moves.map(m=>fr(m.san)).join(' '),
    comparison:row.played+'  '+format(row.cp)+'  ·  '+row.other+'  '+format(row.alt)+' (2ᵉ choix)'};
}

export function displayBrilliance(games,reviews,cache) {
  const box=document.querySelector('#highlights');
  const list=box.querySelector('div');
  list.replaceChildren();
  for (const game of games) {
    for (const row of reviews[game.id]?.brilliant || []) {
      const button=document.createElement('button');
      const move=document.createElement('b');
      move.textContent=(Math.floor(row.ply/2)+1)+(row.ply%2?'… ':'. ')+row.played+' !!';
      const who=document.createElement('span');
      who.textContent=game.opponent+' · '+(game.side==='white'?'Blancs':'Noirs')+' →';
      button.append(move,who);
      button.onclick=async()=>{
        const {openGame}=await import('./review.js?v=20');
        await openGame(game,cache,row.ply);
      };
      list.append(button);
    }
  }
  box.hidden=!list.childElementCount;
  document.querySelector('#bestMoves').hidden=box.hidden;
  document.querySelector('#bestMoves summary span').textContent=list.childElementCount;
}
