import {Chess} from './engine/chess.js';

const el = id => document.getElementById(id);
const pieces = {k:'Roi',q:'Dame',r:'Tour',b:'Fou',n:'Cavalier',p:'Pion'};
const french = san => san.replace(/[KQRBN]/g, c => ({K:'R',Q:'D',R:'T',B:'F',N:'C'})[c]);
const chance = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1000,Math.min(1000,cp))));
const score = s => s.checkmate ? (s.cp>0 ? 'mat donné' : 'mat subi') : s.mate ? 'mat ' + (s.cp > 0 ? 'pour toi' : 'contre toi') +
  ' en ' + Math.abs(s.mate) : (s.cp / 100).toLocaleString('fr-FR',{signDisplay:'exceptZero'});

function draw(fen, move, flipped) {
  const cells = new Chess(fen).board().flat();
  const board = el('board');
  board.replaceChildren();
  for (let i=0; i<64; i++) {
    const index = flipped ? 63-i : i;
    const square = 'abcdefgh'[index%8] + (8-Math.floor(index/8));
    const cell = document.createElement('div');
    if ((i%8+Math.floor(i/8))%2) cell.classList.add('dark');
    if (square===move?.from || square===move?.to) cell.classList.add('played');
    const piece = cells[index];
    if (piece) {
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
      const timer = setTimeout(() => cancel(),60000);
      cancel = () => { clearTimeout(timer); reject(Error('Moteur interrompu')); };
      worker.onerror = cancel;
      worker.onmessage = ({data}) => {
        const match = data.match(/score (cp|mate) (-?\d+)/);
        if (match) evaluation = {type:match[1], value:Number(match[2])};
        if (data.startsWith(end)) {
          clearTimeout(timer);
          resolve({evaluation, best:data.split(' ')[1]});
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
    async search(history, sign) {
      worker.postMessage('position startpos moves ' + history.join(' '));
      const {evaluation, best} = await request('go depth 10','bestmove');
      if (!evaluation) throw Error('Évaluation absente');
      const mate = evaluation.type==='mate' ? evaluation.value*sign : 0;
      return {best, mate, cp:mate ? Math.sign(mate)*1000 : evaluation.value*sign};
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

export async function openGame(game, cache, target, note) {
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
  if (previous?.line === moves.map(m => m.lan).join(' ')) scores = previous.scores;
  el('duel').textContent = 'Contre ' + game.opponent + (side==='w' ? ' · Blancs' : ' · Noirs');
  el('errors').replaceChildren();
  el('patterns').textContent = '';
  el('bar').max = fens.length;
  el('bar').value = scores.length;
  el('progress').textContent = 'Analyse sur cet appareil · environ 7 Mo au premier lancement';
  el('run').textContent = 'Analyser la partie';
  function go(n) {
    ply = Math.max(0,Math.min(n,moves.length));
    el("bookNote").hidden = !note || ply!==target;
    el("bookNote").textContent = note || "";
    draw(fens[ply],moves[ply-1],side==='b');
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
    el('advice').textContent = detail;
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
    for (const x of issues) {
      const button = document.createElement('button');
      button.value = x.i;
      button.textContent = label(x.i) + ' · ' + x.label + ' · −' + Math.round(x.loss) + ' pts';
      button.onclick = () => go(x.i);
      el('errors').append(button);
    }
    saved[id] = {line:moves.map(m=>m.lan).join(' '), scores,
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
    active?.stop();
    active = null;
  }
  dialog.onclose = () => { closed = true; stop(); };
  el('leave').onclick = () => dialog.close();
  el('first').onclick = () => go(0);
  el('last').onclick = () => go(moves.length);
  el('back').onclick = () => go(ply-1);
  el('next').onclick = () => go(ply+1);
  dialog.onkeydown = e => {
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
    if (scores.length===fens.length) scores = [];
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
          pos.isDraw() ? {cp:0} : await session.search(moves.slice(0,i).map(m=>m.lan),sign);
        if (active!==session) return;
        scores.push(result);
        el('bar').value = i+1;
        el('progress').textContent = 'Position ' + (i+1) + ' sur ' + fens.length;
        if (ply===i || ply===i-1) go(ply);
      }
      stop();
      report();
      if (cache && !game.pgn) {
        try { await cache.write(saved); }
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
}
