import {Chess} from './engine/chess.js';

const fr = move => move.replace(/[KQRBN]/g,c=>({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
const memo = new Map();

// Les compteurs de coups ne changent pas les choix d'ouverture.
// chess.js ne conserve la case en passant que si la prise est légale.
function decisions(game) {
  const key = game.side + ':' + game.moves.slice(0,24).join(' ');
  if (memo.has(key)) return memo.get(key);
  const board = new Chess(), seen = new Set(), rows = [];
  for (const [ply,san] of game.moves.slice(0,24).entries()) {
    const fen = board.fen().split(' ').slice(0,4).join(' ');
    const turn = board.turn();
    const move = board.move(san);
    if (turn !== game.side[0] || seen.has(fen)) continue;
    seen.add(fen);
    rows.push({fen,ply,uci:move.lan,san:fr(move.san)});
  }
  memo.set(key,rows);
  return rows;
}

export function groupPositions(games,book={},reviews={}) {
  const groups = new Map();
  for (const game of games) {
    if (!game.moves?.length) continue;
    for (const step of decisions(game)) {
      const {fen,ply,uci,san} = step;
      if (!groups.has(fen)) groups.set(fen,{fen,side:game.side,moves:new Map(),count:0});
      const group = groups.get(fen);
      group.count++;
      if (!group.moves.has(uci)) group.moves.set(uci,{san,uci,entries:[],losses:[]});
      const response = group.moves.get(uci);
      response.entries.push({game,ply});
      const scores = reviews[game.id]?.scores;
      if (scores?.[ply+1]) response.losses.push(scores[ply].best===uci ? 0 :
        Math.max(0,scores[ply].cp-scores[ply+1].cp));
    }
  }
  const repeated = [...groups.values()].filter(g=>g.count>=2);
  for (const g of repeated) {
    const deep = book.deep?.[g.fen], first = book.first?.[g.fen];
    const scores = deep || first;
    g.depth = deep ? 20 : 16;
    g.moves = [...g.moves.values()].sort((a,b)=>b.entries.length-a.entries.length);
    if (scores) {
      const [uci,cp] = Object.entries(scores).sort((a,b)=>b[1]-a[1])[0];
      g.best = fr(new Chess(g.fen+' 0 1').move(uci).san);
      g.cp = cp;
    }
    for (const m of g.moves) {
      if (scores?.[m.uci] !== undefined) m.gap = g.cp-scores[m.uci];
      else if (m.losses.length) {
        m.gap = Math.round(m.losses.reduce((a,b)=>a+b)/m.losses.length);
        m.estimate = true;
      }
      m.flag = m.entries.length>=2 && m.gap>=50 &&
        (m.estimate ? m.losses.filter(x=>x>=50).length>=2 :
          !deep || Math.max(...Object.values(first))-first[m.uci]>=30);
    }
    g.flag = g.moves.some(m=>m.flag);
  }
  return repeated.sort((a,b)=>Number(b.flag)-Number(a.flag) ||
    Number(b.moves.length>1)-Number(a.moves.length>1) || b.count-a.count);
}

function add(parent,tag,text) {
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}

export function displayRepertoire(games,book,reviews,cache) {
  const panel=document.querySelector('#repertoire');
  const groups=groupPositions(games,book,reviews);
  const oldSide=panel.querySelector('select')?.value || '';
  const oldMode=panel.querySelector('select:last-of-type')?.value || 'focus';
  panel.replaceChildren();
  panel.hidden=false;
  add(panel,'small','Répertoire · 12 premiers coups');
  add(panel,'h2','Mes ouvertures');
  const filters=add(panel,'div','');
  filters.className='bookFilters';
  const side=add(filters,'select','');
  side.setAttribute('aria-label','Couleur des ouvertures');
  for (const [key,label] of [['','Deux couleurs'],['white','Blancs'],['black','Noirs']]) side.add(new Option(label,key));
  const mode=add(filters,'select','');
  mode.setAttribute('aria-label','Choix des positions');
  for (const [key,label] of [['focus','À revoir'],['varied','Réponses différentes'],['same','Même réponse'],['all','Toutes les positions répétées']]) mode.add(new Option(label,key));
  side.value=oldSide;
  mode.value=oldMode;
  const summary=add(panel,'p',''), list=add(panel,'div','');
  const more=add(panel,'button','Voir plus de positions');
  more.className='moreLines';
  const info=add(panel,'details','');
  add(info,'summary','Comment lire ces résultats ?');
  add(info,'p','Une position compte une fois par partie, même si les coups précédents diffèrent. Trait, roques et prise en passant doivent coïncider. Plusieurs réponses peuvent être bonnes. Les écarts, exprimés en pions, comparent les coups au meilleur choix trouvé par Stockfish. Le résultat final ne dépend pas seulement de l’ouverture.');
  add(info,'p','À revoir indique un coup joué au moins deux fois avec un écart de 0,50 pion ou plus. Les principaux écarts du lot initial sont revérifiés à profondeur 20 et doivent déjà atteindre 0,30 à profondeur 16. Les estimations locales utilisent la moyenne des évaluations enregistrées et nécessitent deux pertes de 0,50 ou plus. Les nouvelles parties sont comptées dès la synchronisation.');
  function update(limit=8) {
    const rows=groups.filter(g=>!side.value || g.side===side.value);
    const varied=rows.filter(g=>g.moves.length>1).length;
    const flagged=rows.filter(g=>g.flag).length;
    summary.textContent=rows.length+' positions répétées · '+varied+' avec plusieurs réponses · '+flagged+' à revoir';
    list.replaceChildren();
    const selected=rows.filter(g=>mode.value==='all' || (mode.value==='focus' ? g.flag :
      mode.value==='varied' ? g.moves.length>1 : g.moves.length===1));
    more.hidden=selected.length<=limit;
    more.textContent='Voir plus de positions ('+Math.min(limit,selected.length)+' / '+selected.length+')';
    more.onclick=()=>update(limit+8);
    if (!selected.length) {
      add(list,'p',mode.value==='focus'?'Aucune erreur répétée détectée avec ces filtres.':'Aucune position pour cette sélection.');
      if(rows.length && mode.value!=='all') add(list,'button','Voir toutes les positions répétées').onclick=()=>{mode.value='all';update();};
    }
    for (const g of selected.slice(0,limit)) {
      const {game,ply}=g.moves[0].entries[0];
      const line=game.moves.slice(0,ply).map((m,i)=>(i%2?'':(i/2+1)+'. ')+fr(m)).join(' ');
      const group=add(list,'details','');
      const heading=add(group,'summary','');
      add(heading,'b',(g.side==='white'?'Blancs':'Noirs')+' · '+g.count+' parties');
      if(g.flag) add(heading,'span','À revoir').className='flagMove';
      add(heading,'span',line||'Position initiale').className='bookLine';
      if (g.best) add(group,'p','Suggestion à profondeur '+g.depth+' · '+g.best);
      for (const m of g.moves) {
        const row=add(group,'div','');
        row.className='response';
        const n=m.entries.length;
        const desc=m.gap===undefined?'À analyser':m.gap===0?'Aucun écart mesuré':
          'Écart de '+(m.gap/100).toLocaleString('fr-FR',{minimumFractionDigits:2})+' pion'+(m.gap>=200?'s':'');
        const title=add(row,'strong',m.san+' · '+n+'/'+g.count+' ('+Math.round(100*n/g.count)+' %)');
        if (m.flag) title.className='warning';
        add(row,'span',desc+(m.estimate?' · estimation locale':'')+(m.flag?' · à revoir':''));
        const examples=add(row,'select','');
        examples.setAttribute('aria-label','Partie avec '+m.san);
        for (const {game} of m.entries) examples.add(new Option((game.date||'').slice(0,10)+' · '+game.opponent+' · '+game.result));
        const open=add(row,'button','Voir la position');
        open.onclick=async()=>{
          const entry=m.entries[examples.selectedIndex];
          const module=await import('./review.js?v=29');
          const note = g.best ? 'Ouverture · profondeur ' + g.depth + ' · ' + g.best + ' recommandé. ' + (m.estimate ? '' : desc) : '';
          await module.openGame(entry.game,cache,entry.ply,note);
        };
      }
    }
  }
  side.onchange=mode.onchange=()=>update();
  update();
}
