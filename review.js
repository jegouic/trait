import {gameMap,gamePanel,livePanel,reviewChanges} from './pawn-ui.js?v=27';
import {inspect,describe} from './brilliance.js?v=27';
import {classify,explain} from './tactics.js?v=27';
import {Chess} from './engine/chess.js';

const el = id => document.getElementById(id);
const pieces = {k:'Roi',q:'Dame',r:'Tour',b:'Fou',n:'Cavalier',p:'Pion'};
const french = san => san.replace(/[KQRBN]/g, c => ({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
const chance = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1000,Math.min(1000,cp))));
const score = s => s.checkmate ? (s.cp>0 ? 'mat donné' : 'mat subi') : s.mate ? 'mat ' + (s.cp > 0 ? 'pour toi' : 'contre toi') +
  ' en ' + Math.abs(s.mate) : (s.cp / 100).toLocaleString('fr-FR',{signDisplay:'exceptZero'});

function pawnView(enabled=false){
  el('study').classList.toggle('pawnsOnly',enabled);
  el('pawnReport').hidden=!enabled;
  el('pawnToggle').setAttribute('aria-pressed',String(enabled));
  el('pawnToggle').textContent=enabled?'Toutes les pièces':'Pions seuls';
}
function draw(fen, move, flipped, only=false) {
  const cells = new Chess(fen).board().flat();
  const board = el('board');
  board.replaceChildren();
  for (let i=0; i<64; i++) {
    const index = flipped ? 63-i : i;
    const square = 'abcdefgh'[index%8] + (8-Math.floor(index/8));
    const cell = document.createElement('div');
    cell.dataset.square = square;
    if ((i%8+Math.floor(i/8))%2) cell.classList.add('dark');
    if (!only && (square===move?.from || square===move?.to)) cell.classList.add('played');
    const piece = cells[index];
    if (piece && (!only||piece.type==='p')) {
      const image = new Image();
      image.src = './pieces/' + piece.color + piece.type + '.svg';
      image.alt = pieces[piece.type] + (piece.color==='w' ? ' (blancs) ' : ' (noirs) ') + square;
      image.draggable = false;
      cell.append(image);
    }
    if (i%8===0) cell.dataset.rank = square[1];
    if (i>=56) cell.dataset.file = square[0];
    board.append(cell);
  }
}

// Une recherche UCI à la fois, depuis la position initiale pour conserver les répétitions.
function engine() {
  const worker = new Worker('./engine/stockfish-17.1-lite-single-03e3232.js');
  let cancel;
  function request(command, end) {
    return new Promise((resolve,reject) => {
      let evaluation;
      const lines=[];
      const timer = setTimeout(() => cancel(),60000);
      cancel = () => { clearTimeout(timer); reject(Error('Moteur interrompu')); };
      worker.onerror = cancel;
      worker.onmessage = ({data}) => {
        const match = data.match(/score (cp|mate) (-?\d+)/);
        if (match) evaluation = {type:match[1], value:Number(match[2]),pv:data.split(" pv ")[1]?.trim().split(/\s+/).slice(0,8)};
        if (match && evaluation.pv?.length) {
          const index=Number(data.match(/multipv (\d+)/)?.[1]||1)-1;
          const cp=evaluation.type==='mate' ? Math.sign(evaluation.value)*(10000-Math.abs(evaluation.value)) : evaluation.value;
          lines[index]={cp,best:evaluation.pv[0],pv:evaluation.pv};
        }
        if (data.startsWith(end)) {
          clearTimeout(timer);
          resolve({evaluation,lines, best:data.split(' ')[1]});
        }
      };
      worker.postMessage(command);
    });
  }
  return {
    stop() { cancel?.(); worker.terminate(); },
    async ready() {
      await request('uci','uciok');
      await request('isready','readyok');
    },
    async compare(history,depth) {
      worker.postMessage('setoption name MultiPV value 2');
      worker.postMessage('position startpos moves '+history.join(' '));
      const {lines}=await request('go depth '+depth,'bestmove');
      return lines;
    },
    async accept(history,captures,depth) {
      worker.postMessage('setoption name MultiPV value 1');
      worker.postMessage('position startpos moves '+history.join(' '));
      const {lines}=await request('go depth '+depth+' searchmoves '+captures.join(' '),'bestmove');
      return lines[0];
    },
    async search(history, sign, depth=10) {
      worker.postMessage('position startpos moves ' + history.join(' '));
      const {evaluation, best} = await request('go depth '+depth,'bestmove');
      if (!evaluation) throw Error('Évaluation absente');
      const mate = evaluation.type==='mate' ? evaluation.value*sign : 0;
      return {best, mate, pv:evaluation.pv?.[0]===best ? evaluation.pv : [best], cp:mate ? Math.sign(mate)*1000 : evaluation.value*sign};
    }
  };
}

function findings(moves, scores, side) {
  const list = [];
  moves.forEach((move,i) => {
    if (move.color !== side || !scores[i+1] || scores[i].best===move.lan) return;
    const loss = chance(scores[i].cp) - chance(scores[i+1].cp);
    if (loss < 5) return;
    const phase = i<20 ? '10 premiers coups' : i<60 ? 'coups 11 à 30' : 'après le 30ᵉ coup';
    const label = loss>=20 ? 'Gaffe' : loss>=10 ? 'Erreur' : 'Imprécision';
    list.push({i, label, phase, loss});
  });
  return list.sort((a,b) => b.loss-a.loss);
}

export async function openGame(game, cache, target, note, only=false) {
  const dialog = el('study');
  if (dialog.open) return;
  const board = new Chess();
  let moves;
  if (game.pgn) {
    board.loadPgn(game.pgn);
    moves = board.history({verbose:true});
  } else {
    moves = (game.moves || []).map(san => board.move(san));
  }
  if (!moves.length || moves[0].before !== new Chess().fen()) throw Error('Position non prise en charge');
  const fens = [moves[0].before,...moves.map(m => m.after)];
  const side = game.side[0];
  const label = i => (Math.floor(i/2)+1) + (i%2 ? '… ' : '. ') + french(moves[i].san);
  let ply = 0, scores = [], active, closed = false;
  const saved = cache ? await cache.read() : {};
  const id = game.id;
  const previous = Object.hasOwn(saved,id) ? saved[id] : null;
  const selector=el('gameDepth');
  let depth=previous ? previous.depth||10 : Number(el('batchDepth').value);
  selector.value=String(depth);
  let tactics=previous?.tactics || [];
  let brilliant=previous?.brilliant || [];
  if (previous?.line === moves.map(m => m.lan).join(' ')) scores = previous.scores;
  el('duel').textContent = 'Contre ' + game.opponent + (side==='w' ? ' · Blancs' : ' · Noirs');
  el('errors').replaceChildren();
  el('patterns').textContent = '';
  el('bar').max = fens.length;
  el('bar').value = scores.length;
  el('progress').textContent = 'Analyse sur cet appareil · environ 7 Mo au premier lancement';
  el('run').textContent = 'Analyser la partie';
  const history=gameMap(fens);
  const comment=reviewChanges(history,game.side,label,go);
  function go(n) {
    pawnView(only);
    el('pawnToggle').onclick=()=>{only=!only;go(ply);};
    ply = Math.max(0,Math.min(n,moves.length));
    el("bookNote").hidden = !note || ply!==target;
    el("bookNote").textContent = note || "";
    draw(fens[ply],moves[ply-1],side==='b',only);
    if(only){

      gamePanel(game,history,ply,scores,moves,go);
    }
    el('ply').textContent = ply ? label(ply-1) : 'Départ';
    el('first').disabled = el('back').disabled = !ply;
    el('last').disabled = el('next').disabled = ply===moves.length;
    const current = scores[ply], played = moves[ply];
    let detail = played ? 'Coup joué · ' + label(ply) : 'Fin de partie · ' + game.result;
    if (current?.best && played) {
      const best = new Chess(fens[ply]).move(current.best);
      detail += '\nStockfish propose ' + french(best.san) + ' (' + best.from + ' → ' + best.to + ')';
    }
    if (played && scores[ply+1]?.best && played.color===side) {
      const reply = new Chess(fens[ply+1]).move(scores[ply+1].best);
      detail += '\nMeilleure réponse à ton coup · ' + french(reply.san);
    }
    if (current) detail += '\nÉvaluation pour toi · ' + score(current) +
      (scores[ply+1] ? ' → ' + score(scores[ply+1]) : '');
    const item = tactics.find(x=>x.ply===ply);
    explain(item,fens[ply]);
    const highlight=brilliant.find(x=>x.ply===ply);
    el('replay').textContent=highlight?'Rejouer le sacrifice':'Rejouer la tactique';
    if (highlight) {
      const idea=describe(highlight,fens[ply]);
      el('reason').hidden=false;
      el('motif').textContent=label(ply)+' !! · Coup brillant';
      el('comparison').textContent='Profondeur 21 · '+idea.comparison;
      el('why').textContent=idea.why;
      el('sequence').textContent='Si la pièce est prise · '+idea.sequence;
    }
    el('advice').hidden = !!item || !!highlight;
    if (!item && played?.color===side && current && scores[ply+1] && current.best!==played.lan &&
        chance(current.cp)-chance(scores[ply+1].cp)>=10) {
      detail += '\nAucun motif tactique confirmé pour ce coup.';
    }
    el('advice').textContent = detail;
    comment(ply);
    for (const b of el('errors').children) b.classList.toggle('active',Number(b.value)===ply);
  }
  function report() {
    el('bar').value = fens.length;
    const issues = findings(moves,scores,side);
    el('progress').textContent = ['Gaffe','Erreur','Imprécision'].map(name => {
      const n = issues.filter(x=>x.label===name).length;
      return n + ' ' + name.toLowerCase() + (n>1?'s':'');
    }).join(' · ');
    el('run').textContent = 'Relancer l’analyse';
    el('errors').replaceChildren();
    for (const {ply:i} of brilliant) {
      const button=document.createElement('button');
      button.value=i;
      button.className='brilliant';
      button.textContent=label(i)+' !! · Coup brillant';
      button.onclick=()=>go(i);
      el('errors').append(button);
    }
    for (const x of issues) {
      const button = document.createElement('button');
      button.value = x.i;
      const theme=tactics.find(t=>t.ply===x.i)?.title;
      button.textContent = label(x.i)+' · '+x.label+' · −'+Math.round(x.loss)+' pts'+(theme?' · '+theme:'');
      button.onclick = () => go(x.i);
      el('errors').append(button);
    }
    saved[id] = {depth,brilliant,tactics,line:moves.map(m=>m.lan).join(' '), scores,
      phases:[...new Set(issues.filter(x=>x.loss>=10).map(x=>x.phase))]};
    const counts = new Map();
    for (const entry of Object.values(saved)) {
      for (const phase of entry.phases) counts.set(phase,(counts.get(phase)||0)+1);
    }
    const repeats = [...counts].filter(([,n])=>n>=2).map(([phase,n])=>phase+' ('+n+' parties)');
    el('patterns').textContent = repeats.length ?
      'Erreurs ou gaffes récurrentes · ' + repeats.join(' · ') :
      'Aucune période avec erreur ou gaffe sur plusieurs parties analysées.';
    go(issues[0]?.i ?? 0);
  }
  function stop() {
    selector.disabled=false;
    active?.stop();
    active = null;
  }
  let live;
  el('replay').onclick = () => {
    const highlight=brilliant.find(x=>x.ply===ply);
    const item=highlight?describe(highlight,fens[ply]):tactics.find(x=>x.ply===ply);
    if (!item || live) return;
    if (active) el('run').click();
    live = explore(moves.slice(0,ply).map(m=>m.lan),side==='b',false,item);
  };
  el('explore').onclick = () => {
    if (live) {
      live.dispose();
      live = null;
      go(ply);
      return;
    }
    if (active) el('run').click();
    live = explore(moves.slice(0,ply).map(m => m.lan), side==='b');
  };
  dialog.onclose = () => { closed = true; stop(); live?.dispose(); pawnView(); };
  el('leave').onclick = () => dialog.close();
  el('first').onclick = () => go(0);
  el('last').onclick = () => go(moves.length);
  el('back').onclick = () => go(ply-1);
  el('next').onclick = () => go(ply+1);
  dialog.onkeydown = e => {
    if (e.target?.tagName==='SELECT') return;
    if (live) return live.keys(e);
    if (e.key==='ArrowRight') go(ply+1);
    if (e.key==='ArrowLeft') go(ply-1);
  };
  el('run').onclick = async () => {
    if (active) {
      stop();
      el('run').textContent = 'Reprendre';
      el('progress').textContent = 'Analyse en pause';
      return;
    }
    if (scores.length===fens.length || depth!==Number(selector.value)) scores = [];
    depth=Number(selector.value);
    selector.disabled=true;
    el('errors').replaceChildren();
    el('patterns').textContent = '';
    el('progress').textContent = 'Chargement du moteur…';
    el('run').textContent = 'Pause';
    let session;
    try {
      session = active = engine();
      await session.ready();
      for (let i=scores.length; i<fens.length; i++) {
        const pos = new Chess(fens[i]);
        const sign = pos.turn()===side ? 1 : -1;
        const result = pos.isCheckmate() ? {cp:-1000*sign,checkmate:true} :
          pos.isDraw() ? {cp:0} : await session.search(moves.slice(0,i).map(m=>m.lan),sign,depth);
        if (active!==session) return;
        scores.push(result);
        el('bar').value = i+1;
        el('progress').textContent = 'Position ' + (i+1) + ' sur ' + fens.length;
        if (ply===i || ply===i-1) go(ply);
      }
      if (!brilliant.length) {
        const hits=[];
        el('progress').textContent='Vérification des sacrifices…';
        for (const [i,move] of moves.entries()) {
          if (move.color!==side) continue;
          const hit=await inspect(session,moves.slice(0,i).map(m=>m.lan),move,i);
          if (active!==session) return;
          if (hit) hits.push(hit);
        }
        brilliant=hits;
      }
      stop();
      if (!tactics.some(t=>t.depth===17)) {
        tactics = [];
        for (const [i,move] of moves.entries()) {
          if (move.color!==side) continue;
          const item = classify(id,i,move,[scores[i],scores[i+1]],depth);
          if (item) tactics.push(item);
        }
      }
      for (const entry of scores) delete entry.pv;
      report();
      if (cache && !game.pgn) {
        try { await cache.write({[id]:saved[id]}); }
        catch { if (!closed) el('patterns').textContent += ' Sauvegarde locale indisponible.'; }
      }
    } catch {
      if (session && active!==session) return;
      stop();
      el('progress').textContent = 'Moteur interrompu. Vérifie ta connexion et réessaie.';
      el('run').textContent = 'Reprendre';
    }
  };
  dialog.showModal();
  dialog.scrollTop = 0;
  if (scores.length===fens.length) report();
  else go(0);
  if (Number.isInteger(target)) go(target);
  else if(only) go(history.chapters.find(c=>c.family.id!=='start')?.at??0);
}

// Attendre le bestmove de la recherche interrompue avant d'envoyer la suivante.
// Ainsi, une ancienne évaluation ne peut pas se retrouver sur le nouvel échiquier.
function liveEngine(onScore, onFailure) {
  const worker = new Worker('./engine/stockfish-17.1-lite-single-03e3232.js');
  let ready = false, busy = false, pending = null, disposed = false, stopping = false;
  function start() {
    if (!ready || busy || !pending) return;
    busy = true;
    worker.postMessage('position startpos moves ' + pending.join(' '));
    pending = null;
    worker.postMessage('go depth 18 movetime 5000');
  }
  worker.onerror = () => { if (!disposed) onFailure(); };
  worker.onmessage = ({data}) => {
    if (disposed) return;
    if (data==='uciok') worker.postMessage('isready');
    if (data==='readyok') { ready = true; start(); }
    if (data.startsWith('bestmove')) {
      busy = stopping = false;
      start();
      return;
    }
    if (!busy || stopping) return;
    const info = data.match(/^info depth (\d+).*? score (cp|mate) (-?\d+) .*?\bpv (.+)/);
    if (info) onScore(Number(info[1]),info[2],Number(info[3]),info[4].trim().split(/\s+/));
  };
  worker.postMessage('uci');
  return {
    evaluate(history) {
      if (busy && !stopping) { stopping = true; worker.postMessage('stop'); }
      pending = history;
      start();
    },
    dispose() { disposed = true; worker.terminate(); }
  };
}

function explore(prefix, flipped, free=false, lesson=null, attempt=null) {
  const dialog = el('study'), board = el('board'), chess = new Chess();
  for (const move of prefix) chess.move(move);
  const local = [], future = lesson ? lesson.line.map(lan=>({lan})).reverse() : [];
  el('guide').hidden = !lesson;
  el('guide').textContent = lesson?.why || '';
  let selected, press, promotion, best, finished, only=false, engineFailed = false;
  pawnView();
  if(!attempt) el('pawnToggle').onclick=()=>{
    only=!only;
    selected=press=promotion=null;
    el('promotion').hidden=true;
    pawnView(only);
    paint();
  };
  const events = new AbortController();
  const listen = (element,type,fn) => element.addEventListener(type,fn,{signal:events.signal});
  dialog.classList.add('exploring');
  el('live').hidden = !!attempt;
  el('explore').hidden = free;
  el('explore').textContent = 'Retour à la partie';
  const help = 'Touche une pièce puis sa destination, ou fais-la glisser.';
  function showScore(text, ratio) {
    el('score').textContent = text;
    el('balance').style.width = ratio + '%';
  }
  function showInfo(depth,type,value,pv) {
    if (finished) return;
    const sign = chess.turn()==='w' ? 1 : -1;
    const trial = new Chess(chess.fen());
    const line = [];
    for (const uci of pv.slice(0,8)) {
      try { line.push(french(trial.move(uci).san)); }
      catch { break; }
    }
    if (!line.length) return;
    best = pv[0];
    const cp = value*sign;
    if (type==='mate') {
      showScore('Mat en '+Math.abs(value)+' · '+(cp>0?'Blancs':'Noirs'),cp>0?100:0);
    } else {
      showScore((cp/100).toLocaleString('fr-FR',{signDisplay:'exceptZero',minimumFractionDigits:2}),chance(cp));
    }
    el('depth').textContent = 'Profondeur '+depth;
    el('playBest').textContent = 'Jouer '+line[0];
    el('playBest').disabled = !!promotion;
    el('variation').textContent = 'Suite proposée · '+line.join('  ');
  }
  function fail() {
    engineFailed = true;
    el('playBest').disabled = true;
    el('playBest').textContent = 'Moteur indisponible';
    el('variation').textContent = 'Ferme puis rouvre l’échiquier pour réessayer.';
  }
  let worker;
  if (!attempt) try { worker = liveEngine(showInfo,fail); } catch { fail(); }
  function paint() {
    const history = chess.history({verbose:true});
    draw(chess.fen(),attempt ? null : history.at(-1),flipped,only);
    if(only) return livePanel(chess.fen(),flipped);
    if (!selected) return;
    const targets = new Set(chess.moves({square:selected,verbose:true}).map(m=>m.to));
    for (const cell of board.children) {
      cell.classList.toggle('selected',cell.dataset.square===selected);
      cell.classList.toggle('target',targets.has(cell.dataset.square));
    }
  }
  function refresh() {
    selected = promotion = best = press = null;
    el('promotion').hidden = true;
    paint();
    if (attempt) return;
    el('undo').disabled = el('resetLine').disabled = !local.length;
    el('redo').disabled = !future.length;
    el('redo').textContent = lesson ? 'Coup suivant →' : 'Rétablir';
    if (lesson) {
      const expected = lesson.line[local.length];
      el('guide').textContent = lesson.why + (expected ?
        ' Suite · '+french(new Chess(chess.fen()).move(expected).san) : ' Fin de la ligne.');
    }
    el('line').textContent = local.map((m,i)=>{
      const ply = prefix.length+i;
      return (ply%2 ? (i===0?Math.floor(ply/2)+1+'… ':'') : (ply/2+1)+'. ')+french(m.san);
    }).join(' ') || 'Position de départ de la variante';
    el('line').scrollTop = el('line').scrollHeight;
    el('playBest').disabled = true;
    el('depth').textContent = el('variation').textContent = '';
    el('help').textContent = help;
    finished = chess.isGameOver();
    const white = chess.turn()==='w';
    if (finished) {
      const mate = chess.isCheckmate();
      el('turn').textContent = mate ? 'Échec et mat' : chess.isStalemate() ? 'Pat' : 'Partie nulle';
      showScore(mate ? (white?'Les noirs gagnent':'Les blancs gagnent') : '½ – ½',mate?(white?0:100):50);
      el('playBest').textContent = 'Fin de variante';
      el('help').textContent = 'Annule un coup pour essayer une autre suite.';
      worker?.evaluate(null);
      return;
    }
    el('turn').textContent = (white?'Aux blancs':'Aux noirs') + (chess.inCheck()?' · Échec':'');
    el('playBest').textContent = 'Calcul en cours…';
    showScore('…',50);
    if (engineFailed) fail();
    else worker.evaluate(prefix.concat(local.map(m=>m.lan)));
  }
  function play(move) {
    const actual=chess.move(move);
    if (attempt) return attempt(actual);
    local.push(actual);
    if (lesson && future.at(-1)?.lan===actual.lan) future.pop();
    else {
      lesson=null;
      el('guide').hidden=true;
      future.length=0;
    }
    refresh();
  }
  function choose(square) {
    if (finished || !square) return;
    promotion = null;
    el('promotion').hidden = true;
    el('playBest').disabled = !best;
    if (selected) {
      const move = chess.moves({square:selected,verbose:true}).find(m=>m.to===square);
      if (move?.promotion) {
        promotion = {from:selected,to:square};
        el('promotion').hidden = false;
        el('playBest').disabled = true;
        return;
      }
      if (move) return play(move.lan);
    }
    selected = selected!==square && chess.get(square)?.color===chess.turn() ? square : null;
    paint();
  }
  const squareAt = e => document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]')?.dataset.square;
  listen(board,'pointerdown',e=>{
    if (only || finished || !e.isPrimary || e.button!==0) return;
    const square = squareAt(e);
    if (!square) return;
    board.setPointerCapture(e.pointerId);
    press = {square, x:e.clientX, y:e.clientY, own:chess.get(square)?.color===chess.turn()};
    if (press.own && square!==selected) {
      press.chosen = true;
      choose(square);
    }
  });
  listen(board,'pointermove',e=>{
    if (!press?.own || !e.isPrimary) return;
    const img = board.querySelector('.selected img');
    if (!img) return;
    img.style.zIndex = '2';
    img.style.transform = 'translate('+(e.clientX-press.x)+'px,'+(e.clientY-press.y)+'px)';
  });
  listen(board,'pointercancel',()=>{ press=null; paint(); });
  listen(board,'pointerup',e=>{
    if (!press || !e.isPrimary) return;
    const to = squareAt(e);
    if (to && (to!==press.square || !press.chosen)) choose(to);
    else paint();
    press = null;
  });
  for (const button of el('promotion').querySelectorAll('button')) {
    listen(button,'click',()=>{ if (promotion) play({...promotion,promotion:button.value}); });
  }
  listen(el('playBest'),'click',()=>{ if (best) play(best); });
  listen(el('flip'),'click',()=>{ flipped=!flipped; paint(); });
  listen(el('undo'),'click',()=>{
    if (!local.length) return;
    future.push(local.pop());
    chess.undo();
    refresh();
  });
  listen(el('redo'),'click',()=>{
    if (!future.length) return;
    local.push(chess.move(future.pop().lan));
    refresh();
  });
  listen(el('resetLine'),'click',()=>{
    while (local.length) { future.push(local.pop()); chess.undo(); }
    refresh();
  });
  refresh();
  dialog.scrollTop = 0;
  return {
    keys(e) {
      if (e.key==='ArrowLeft') el('undo').click();
      if (e.key==='ArrowRight') el('redo').click();
    },
    dispose() {
      el("promotion").hidden = true;
      pawnView();
      events.abort();
      worker?.dispose();
      dialog.classList.remove('exploring');
      el('live').hidden = true;
      el('explore').hidden = false;
      el('explore').textContent = 'Explorer cette position';
    }
  };
}

export function freeBoard() {
  const dialog = el('study');
  if (dialog.open) return;
  el('duel').textContent = 'Échiquier libre';
  el('leave').onclick = () => dialog.close();
  const live = explore([],false,true);
  dialog.onkeydown = live.keys;
  dialog.onclose = live.dispose;
  dialog.showModal();
}


export function blindBoard(prefix,flipped,attempt) {
  return explore(prefix,flipped,true,null,attempt);
}
export {draw, french};

export {engine,findings};
export async function scanGame(game,session,progress,depth=10) {
  const pos=new Chess(), line=[], scores=[], tactics=[], moves=[];
  const side=game.side[0];
  for(let i=0;i<=game.moves.length;i++) {
    progress(i,game.moves.length);
    const sign=pos.turn()===side ? 1 : -1;
    scores.push(pos.isCheckmate()?{cp:-1000*sign,checkmate:true}:
      pos.isDraw()?{cp:0}:await session.search(line,sign,depth));
    if(i<game.moves.length) {
      const move=pos.move(game.moves[i]);
      moves.push(move);
      line.push(move.lan);
    }
  }
  for(const [i,move] of moves.entries()) {
    if(move.color!==side) continue;
    const item=classify(game.id,i,move,[scores[i],scores[i+1]],depth);
    if(item) tactics.push(item);
  }
  for(const score of scores) delete score.pv;
  const phases=[...new Set(findings(moves,scores,side).filter(x=>x.loss>=10).map(x=>x.phase))];
  return {depth,scores,line:line.join(' '),phases,tactics};
}
