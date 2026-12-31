const blitz=new URLSearchParams(location.search).get('mode')==='blitz';
const speed=blitz?'blitz':'rapid';
const analysisName=blitz?'trait.stockfish.blitz.v1':'trait.stockfish.v1';
const reviewed = new Set();
const find = selector => document.querySelector(selector);
find('#brand').textContent = document.title;

function summary(games) {
  const count = result => games.filter(g => g.result === result).length;
  const wins = count('Victoire'), draws = count('Nulle');
  const whites = games.filter(g => g.side === 'white').length;
  const points = games.length ? ((wins + draws / 2) / games.length)
    .toLocaleString('fr-FR', {style:'percent', maximumFractionDigits:2}) : '—';
  return [
    ['Parties', games.length],
    ['Blancs / Noirs', whites + ' / ' + (games.length - whites)],
    ['Victoires / Nulles / Défaites', [wins, draws, count('Défaite')].join(' / ')],
    ['Points marqués', points],
    ['Analyses Lichess', games.filter(g => g.analyzed).length]
  ];
}

function cadence(value) {
  const match = /^(\d+)\+(\d+)$/.exec(value);
  if (match) return Number(match[1])/60 + '+' + match[2];
  return ({rapid:'Rapide', classical:'Classique', correspondence:'Correspondance',
    blitz:'Blitz', bullet:'Bullet', ultraBullet:'UltraBullet'})[value] || '—';
}

let pageIndex=0, refreshRows=()=>{}, listScope=null, insightRows=[], insightReviews={};
let insights,directory;
const journalState={saved:{},available:false};
let storeMonths=()=>{};
async function openPawns(game,ply){
  const module=await import('./review.js?v=29');
  return module.openGame(game,game.pgn?null:reviewCache,ply,null,true);
}
function updateStats() {
  if(find('#workspace').hidden) return;
  if(location.hash==='#structures'){
    directory ||= import('./pawn-ui.js?v=29').then(m=>m.createDirectory(openPawns));
    directory.then(show=>show(insightRows,insightReviews)).catch(()=>{
      find('#pawnSummary').textContent='Répertoire indisponible. Recharge la page.';
    });
    return;
  }
  if(traitUI.active!=='statistiques') return;
  insights ||= import('./insights.js?v=29').then(m=>m.createStats(find('#statistiques'),{openPawns,
    showGames(scope) {
      const form=find('#parties form');
      form.reset();
      form.elements.result.value=scope.result||'';
      listScope=scope;
      pageIndex=0;
      refreshRows();
      location.hash='parties';
    },
    review: (game,ply,note)=>import('./review.js?v=29').then(m=>m.openGame(game,reviewCache,ply,note))
  }));
  insights.then(show=>show(insightRows,insightReviews,openingBook,journalState,blitz)).catch(()=>{
    find('#statSummary').textContent='Statistiques indisponibles. Recharge la page.';
  });
}
window.addEventListener('hashchange',updateStats);
async function openReview(game,button) {
  button.disabled=true;
  try {
    const module=await import('./review.js?v=29');
    await module.openGame(game,game.pgn?null:reviewCache);
  } catch {
    button.textContent='Réessayer';
  } finally { button.disabled=false; }
}

function render({user, updated, games}) {
  insightRows=games;
  traitUI.showWorkspace(blitz);
  traitUI.render(games,reviewed,openReview);
  const selection = find('[name=opening]');
  const previous = selection.value;
  selection.length = 1;
  find('#stats').replaceChildren();
  find('#openings').replaceChildren();
  find('#user').textContent = user;
  find('#sync').textContent = updated ?
    'Dernière synchronisation le ' + new Date(updated).toLocaleString('fr-FR') :
    'Aucune synchronisation Lichess';
  for (const [label, value] of summary(games)) {
    const card = document.createElement('article');
    const number = document.createElement('b');
    number.textContent = value;
    card.append(label, number);
    find('#stats').append(card);
  }
  const openings = new Map();
  for (const {opening} of games) {
    if (opening) openings.set(opening, (openings.get(opening) || 0) + 1);
  }
  const ranked = [...openings].sort((a,b) => b[1] - a[1]);
  if (ranked.length) {
    find('#openings').textContent = 'Ouvertures les plus jouées · ' +
      ranked.slice(0,3).map(([name,n]) => name + ' (' + n + ')').join('   ·   ');
  }
  for (const name of [...openings.keys()].sort()) {
    find('[name=opening]').add(new Option(name,name));
  }
  selection.value = openings.has(previous) ? previous : '';
  const form = find('#parties form');
  const pageSize=20;
  const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function filter() {
    const f = Object.fromEntries(new FormData(form));
    const query=normalize(f.query.trim());
    const body = find('#matches');
    body.replaceChildren();
    const active=['side','opening','from','to','engine'].filter(k=>f[k]).length;
    find('#filtersButton').textContent=active?'Filtres ('+active+')':'Filtres';
    find('#backStats').hidden=find('#clearScope').hidden=!listScope;
    find('#clearScope').textContent=listScope?listScope.label+' · Effacer ×':'';
    const candidates=games.filter(game=>{
      if(listScope && !listScope.matches(game)) return false;
      const day=game.date?.slice(0,10);
      if (['side','opening'].some(k=>f[k] && f[k]!==game[k]) ||
         (f.from && (!day || day<f.from)) || (f.to && (!day || day>f.to))) return false;
      if(f.engine && reviewed.has(game.id)!==(f.engine==='yes')) return false;
      return !query || normalize(game.opponent+' '+(game.opening||'')).includes(query);
    });
    for(const button of form.querySelectorAll('#outcomes button')) {
      const value=button.dataset.value;
      button.setAttribute('aria-pressed',String(f.result===value));
      button.querySelector('b').textContent=value?candidates.filter(g=>g.result===value).length:candidates.length;
    }
    const rows=candidates.filter(g=>!f.result || g.result===f.result);
    const pages=Math.ceil(rows.length/pageSize);
    pageIndex=Math.max(0,Math.min(pageIndex,pages-1));
    find('#pages').hidden=pages<2;
    find('#pageNo').textContent=(pageIndex+1)+' / '+pages;
    find('#prevPage').disabled=pageIndex===0;
    find('#nextPage').disabled=pageIndex>=pages-1;
    for(const game of rows.slice(pageIndex*pageSize,(pageIndex+1)*pageSize)) {
      const day=game.date?.slice(0,10);
      const row=document.createElement('li');
      body.append(row);
      const add=(parent,cls,text='')=>{
        const el=document.createElement('span');
        el.className=cls;
        el.textContent=text;
        parent.append(el);
        return el;
      };
      const tone=game.result==='Victoire'?'won':game.result==='Défaite'?'lost':'drawn';
      add(row,'outcome '+tone,game.result);
      const player=add(row,'rival');
      add(player,'name',game.opponent);
      if(game.rating) add(player,'elo',game.rating);
      add(player,'when',[day?.split('-').reverse().join('/'),cadence(game.speed)].filter(Boolean).join(' · '));
      const info=add(row,'matchInfo');
      add(info,'opening',game.opening||'Ouverture inconnue');
      add(info,'side',game.side==='white'?'○ Blancs':'● Noirs');
      if(game.moves?.length) add(info,'length',' · '+Math.ceil(game.moves.length/2)+(game.moves.length<=2?' coup':' coups'));

      const review = document.createElement('button');
      review.textContent = game.moves?.length || game.pgn ? 'Analyser' : 'Coups indisponibles';
      review.disabled = !game.moves?.length && !game.pgn;
      if (!game.pgn && reviewed.has(game.id)) review.textContent = 'Revoir';
      review.dataset.game = game.id;
      review.className = 'review';
      review.onclick=()=>openReview(game,review);
      review.setAttribute('aria-label',review.textContent+' · '+game.opponent);
      row.dataset.result=game.result;
      const tools=add(row,'matchTools');
      tools.append(review);
      if(!review.disabled){
        const pawns=document.createElement('button');
        pawns.textContent='Pions';
        pawns.className='pawnGame';
        pawns.setAttribute('aria-label','Structures contre '+game.opponent);
        pawns.onclick=async()=>{
          pawns.disabled=true;
          try { await openPawns(game); } catch { pawns.textContent='Réessayer'; }
          finally { pawns.disabled=false; }
        };
        tools.append(pawns);
      }
      if (/^[a-zA-Z0-9]{8}$/.test(game.id)) {
        const link = document.createElement('a');
        link.href = 'https://lichess.org/' + game.id;
        link.textContent = 'Lichess';
        link.setAttribute('aria-label','Voir la partie contre '+game.opponent+' sur Lichess');
        tools.append(link);
      }
    }
    find('#count').textContent = rows.length===games.length?games.length:rows.length+' / '+games.length;
    find('#message').textContent = !games.length ?
      'Aucune partie chargée. Vérifie la synchronisation dans les réglages.' :
      body.children.length ? '' : 'Aucune partie ne correspond aux filtres.';
  }
  const restart=()=>{pageIndex=0;filter();};
  form.onsubmit=event=>event.preventDefault();
  form.oninput=restart;
  for(const button of form.querySelectorAll('#outcomes button')) {
    button.onclick=()=>{
      form.elements.result.value=button.dataset.value;
      restart();
    };
  }
  form.onreset=()=>{listScope=null;setTimeout(restart);};
  find('#clearScope').onclick=()=>form.reset();
  function turnPage(step) {
    pageIndex+=step;
    filter();
    find('#parties').scrollIntoView();
    find('#matches button')?.focus({preventScroll:true});
  }
  find('#prevPage').onclick=()=>turnPage(-1);
  find('#nextPage').onclick=()=>turnPage(1);
  refreshRows=filter;
  updateStats();
  filter();
}

// Lecture locale des en-têtes des exports Lichess, sans transfert du fichier.
function readExport(text,owner) {
  const entries = text.split(/(?=^\[Event ")/m).map(block => ({
    pgn:block, tags: Object.fromEntries([...block.matchAll(/^\[(\w+) "(.*)"\]\r?$/gm)]
      .map(m => [m[1], m[2]])),
    analyzed: block.includes('[%eval ')
  })).filter(({tags:t}) => t.White && t.Black && ['1-0','0-1','1/2-1/2'].includes(t.Result));
  if (!entries.length) throw Error();
  const first = entries[0].tags;
  const common = [first.White, first.Black].filter(name =>
    entries.every(({tags:t}) => [t.White,t.Black].includes(name)));
  const user = owner || (common.length === 1 ? common[0] : prompt('Quel est ton pseudo Lichess ?')?.trim());
  if (!user) throw Error();
  const unique = new Map();
  for (const {tags:t, pgn, analyzed} of entries) {
    if(owner && (!/^(rated|casual) (rapid|blitz) game$/i.test(t.Event) || (t.Variant && t.Variant!=='Standard'))) continue;
    const white = t.White.toLowerCase() === user.toLowerCase();
    if (!white && t.Black.toLowerCase() !== user.toLowerCase()) continue;
    const id = t.Site?.match(/^https?:\/\/lichess\.org\/(?:game\/)?([a-zA-Z0-9]{8})/)?.[1];
    if (!id) continue;
    const day = t.UTCDate || t.Date;
    unique.set(id, {id, pgn, analyzed, mode:/blitz/i.test(t.Event)?'blitz':'rapid',rated:/^rated/i.test(t.Event), date:day?.replaceAll('.', '-')+(t.UTCTime?'T'+t.UTCTime+'Z':''),
      own:Number(white?t.WhiteElo:t.BlackElo),diff:Number(white?t.WhiteRatingDiff:t.BlackRatingDiff)||0,
      side:white ? 'white' : 'black', opponent:white ? t.Black : t.White,
      rating:white ? t.BlackElo : t.WhiteElo, opening:t.Opening, speed:t.TimeControl,
      result:t.Result === '1/2-1/2' ? 'Nulle' :
        (t.Result === '1-0') === white ? 'Victoire' : 'Défaite'});
  }
  if (!unique.size) throw Error();
  return {user, games:[...unique.values()].sort((a,b) => (b.date || '').localeCompare(a.date || ''))};
}

function localReader() {
  find('#reader').hidden = false;
  find('#message').textContent = 'Ouvre ton export PGN Lichess pour afficher tes parties.';
  find('#reader input').onchange = async event => {
    const input = event.target;
    if (!input.files.length) return;
    try {
      const data = readExport(await input.files[0].text());
      find('#stats').replaceChildren();
      find('#openings').replaceChildren();
      find('[name=opening]').length = 1;
      find('#parties form').onreset = null;
      find('#parties form').reset();
      find('#updates').hidden = true;
      generation++;
      find('#trajectory').hidden=find('#batch').hidden=true;
      find('#repertoire').hidden = true;
      find('#trends').hidden = true;
      find('#tactics').hidden = true;
      find('#highlights').hidden = true;
      find('#training').hidden = true;
      render(data);
      find('#sync').textContent = 'Fichier local · À rouvrir après actualisation';
    } catch {
      find('#message').textContent = 'Vérifie le fichier PGN Lichess et le pseudo.';
    } finally {
      input.value = '';
    }
  };
}

let coach, reviewCache, currentGames, openingBook, generation=0;
async function refreshBook(games) {
  currentGames = games;
  const revision = ++generation;
  try {
    const module = await import('./repertoire.js?v=29');
    const reviews = await reviewCache.read();
    const {progress}=await import('./progression.js?v=29');
    if(revision===generation) {
      insightReviews=reviews;
      storeMonths(games,reviews);
      updateStats();
      progress(games,reviews,blitz,coach);
    }
    const {displayTactics} = await import('./tactics.js?v=29');
    const {displayBrilliance}=await import('./brilliance.js?v=29');
    if (revision===generation) displayBrilliance(games,reviews,reviewCache);
    if (revision===generation) displayTactics(games,reviews,reviewCache);
    if (revision===generation) module.displayRepertoire(games,openingBook,reviews,reviewCache);
  } catch {
    const panel = find('#repertoire');
    panel.hidden = false;
    panel.textContent = 'Répertoire indisponible. Recharge la page.';
  }
}
const memory = 'trait.carnet.v1';
function forget() {
  try { localStorage.removeItem(memory); } catch {}
}
async function personalReader() {
  const gate = find('#gate'), notice = find('#notice'), form = find('#unlock');
  find('#parties').hidden = true;
  gate.hidden = false;
  find('#sync').textContent = 'Carnet verrouillé';
  find('#lock').onclick = () => {
    forget();
    location.reload();
  };
  async function open(saved) {
    const button = form.querySelector('button');
    button.disabled = true;
    notice.textContent = 'Ouverture…';
    try {
      const response = await fetch('carnet.bin', {cache:'no-store'});
      if (!response.ok) throw Error();
      const bytes = new Uint8Array(await response.arrayBuffer());
      // 16 octets de sel, 12 octets de nonce, puis contenu et tag GCM.
      let raw;
      if (saved) {
        raw = Uint8Array.from(atob(saved), c => c.charCodeAt(0));
      } else {
        const code = find('#code').value.toUpperCase().replace(/[\s-]/g,'');
        const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code),
          'PBKDF2', false, ['deriveBits']);
        raw = new Uint8Array(await crypto.subtle.deriveBits({
          name:'PBKDF2', salt:bytes.slice(0,16), iterations:600000, hash:'SHA-256'
        }, base, 256));
      }
      const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt','decrypt']);
      const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},
        key, bytes.slice(28));
      const carnet = JSON.parse(new TextDecoder().decode(clear));
      journalState.references=carnet.references;
      delete carnet.references;
      const monthly='trait.history.months.v1.'+carnet.user+'.'+speed;
      try {
        const {archive}=await import('./history.js?v=29');
        const {mergeMonths,months}=await import('./journal.js?v=29');
        const stored=await archive(monthly);
        if(stored) {
          const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:stored.slice(0,12)},key,stored.slice(12));
          journalState.saved=JSON.parse(new TextDecoder().decode(plain));
        }
        const goalKey=monthly+'.objective';
        const bytes=await archive(goalKey);
        if(bytes){
          const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
          journalState.goal=JSON.parse(new TextDecoder().decode(plain));
        }
        journalState.saveGoal=goal=>saveCache(key,goal,goalKey);
        journalState.available=true;
        let writing=Promise.resolve();
        storeMonths=(rows,reviews)=>{
          const next=mergeMonths(journalState.saved,months(rows,reviews));
          if(JSON.stringify(next)===JSON.stringify(journalState.saved)) return;
          journalState.saved=next;
          writing=writing.then(()=>saveCache(key,next,monthly)).catch(()=>{journalState.available=false;updateStats();});
        };
      } catch {journalState.available=false;}
      openingBook = carnet.book;
      delete carnet.book;
      find('#speeds').hidden=false;
      find('#speeds a[href="?mode='+speed+'"]').setAttribute('aria-current','page');

      const originalGames=carnet.games;
      const originalReviews=carnet.study?.reviews||{};
      if(blitz) { carnet.games=[]; carnet.updated=null; }
      const study = blitz ? null : carnet.study;
      delete carnet.study;

      async function loadReviews(name,base,strict=false) {
          try {
            const {archive}=await import('./history.js?v=29');
            const bytes = await archive(name) || Uint8Array.from(atob(localStorage.getItem(name)||''), c => c.charCodeAt(0));
            if(!bytes.length) return {...base};
            const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)}, key, bytes.slice(12));
            const all = {...base, ...JSON.parse(new TextDecoder().decode(clear))};
            for (const [id,row] of Object.entries(base)) {
              if (row.brilliant && all[id]!==row) all[id].brilliant = row.brilliant;
              if (row.tactics && all[id]!==row) all[id].tactics = row.tactics;
            }
            return all;
          } catch {
            if(strict) throw Error('Cache d’analyses illisible');
            return {...base};
          }
      }
      function cacheFor(name,reference) {
        const read=(strict=false)=>loadReviews(name,reference,strict);
        let pending=Promise.resolve();
        return {read,write(data,onlyMissing=false) {
          async function commit() {
            const current=await read(true);
            if(onlyMissing) {
              const [id,row]=Object.entries(data)[0];
              if(current[id]?.scores?.length===row.scores.length) return;
            }
            const merged={...current,...data};
            const changes=Object.fromEntries(Object.entries(merged).filter(([id,row])=>reference[id]!==row));
            await saveCache(key,changes,name);
            if(name===analysisName) {
              for(const id of Object.keys(data)) reviewed.add(id);
              refreshRows();
              traitUI.coverage();
              refreshBook(currentGames);
            } else {
              Object.assign(otherReviews,data);
            }
          }
          pending=pending.catch(()=>{}).then(()=>navigator.locks
            ? navigator.locks.request(name,commit) : commit());
          return pending;
        }};
      }
      const caches={
        rapid:cacheFor('trait.stockfish.v1',originalReviews),
        blitz:cacheFor('trait.stockfish.blitz.v1',{})
      };
      reviewCache=caches[speed];
      for (const id of Object.keys(await reviewCache.read())) reviewed.add(id);
      render(carnet);
      if (study) displayStudy(study, carnet.games);
      const otherName=blitz?'trait.stockfish.v1':'trait.stockfish.blitz.v1';
      const otherReviews=await loadReviews(otherName,blitz?originalReviews:{});
      try {
        const {createCoach}=await import('./coach.js?v=29');
        coach=createCoach(blitz,reviewCache);
      } catch {
        find('#coach').hidden=false;
        find('#coach').textContent='Bilan indisponible. Recharge la page.';
      }
      find('#sync').textContent = 'Carnet personnel · Export du 22 décembre 2026';
      if (!saved && find('#remember').checked) {
        try { localStorage.setItem(memory,btoa(String.fromCharCode(...raw))); }
        catch { find('#sync').textContent += ' · Mémorisation indisponible'; }
      }
      form.reset();
      gate.hidden = true;
      find('#parties').hidden = false;
      find('#lock').hidden = false;
      localReader();
      find('#message').textContent = '';
      const library=await startSync(carnet,key,originalGames,otherReviews,caches);
      import('./practice.js?v=29').then(module=>module.setupPractice(originalReviews,key,saveCache,raw,coach,blitz,library))
        .catch(()=>{ find('#training').hidden=false; find('#practice').disabled=true; find('#dueStats').textContent='Exercices indisponibles. Recharge la page.'; })
        .finally(()=>{ find('#training').dataset.loaded='yes'; });

    } catch (error) {
      if (saved && error.name === 'OperationError') forget();
      notice.textContent = error.name === 'OperationError' ?
        'Code incorrect ou carnet modifié. Réessaie.' : 'Carnet indisponible. Recharge la page.';
    } finally {
      button.disabled = false;
    }
  }
  form.onsubmit = event => { event.preventDefault(); open(); };
  let saved;
  try { saved = localStorage.getItem(memory); } catch {}
  if (saved) await open(saved);
}

if (location.hostname.endsWith('.github.io')) personalReader();
else fetch('games.json', {cache:'no-store'}).then(response => {
  if (!response.ok) throw Error();
  return response.json();
}).then(render).catch(personalReader);

function lichessRow(game, user) {
  if (!['rapid','blitz'].includes(game.speed) || (game.variant && game.variant!=='standard') ||
      ['started','created','aborted','noStart'].includes(game.status)) return null;
  const side = ['white','black'].find(s =>
    [game.players?.[s]?.user?.name,game.players?.[s]?.user?.id].some(n=>n?.toLowerCase()===user.toLowerCase()));
  if (!side || !/^[a-zA-Z0-9]{8}$/.test(game.id)) return null;
  const opponent = game.players[side === 'white' ? 'black' : 'white'] || {};
  return {
    mode:game.speed,rated:game.rated,own:game.players[side].rating,diff:game.players[side].ratingDiff,id:game.id, date:new Date(game.createdAt).toISOString(), side,
    result:!game.winner ? 'Nulle' : game.winner === side ? 'Victoire' : 'Défaite',
    opponent:opponent.user?.name || opponent.name || 'Anonyme', rating:opponent.rating,
    clocks:Array.isArray(game.clocks)?game.clocks:undefined,
    moves:game.moves?.split(" "), opening:game.opening?.name, analyzed:!!game.analysis?.length,
    speed:game.clock ? game.clock.initial + '+' + game.clock.increment : game.speed
  };
}

const cacheName = 'trait.'+speed+'.v1';
const cooldownName = 'trait.retry';
let retryAt = 0;

async function saveCache(key, data, name = cacheName) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, bytes);
  const buffer = new Uint8Array(12 + encrypted.byteLength);
  buffer.set(iv);
  buffer.set(new Uint8Array(encrypted),12);
  if(name.startsWith('trait.history.') || name.startsWith('trait.stockfish.')) {
    const {archive}=await import('./history.js?v=29');
    return archive(name,buffer);
  }
  let binary = '';
  for (let i=0; i<buffer.length; i+=8192) {
    binary += String.fromCharCode(...buffer.subarray(i,i+8192));
  }
  localStorage.setItem(name, btoa(binary));
}

async function startSync(carnet,key,originalGames,otherReviews,caches) {
  const button = find('#refresh'), feedback = find('#feedback');
  const input = find('#reader input');
  const {collect,monthsAgo,iso,archive,day,sharedGames}=await import('./history.js?v=29');
  const games=new Map(originalGames.map(g=>[g.id,{...g,mode:'rapid'}]));
  const name='trait.history.v2.'+carnet.user;
  let cursor,checkpoint,stored=true,writing=Promise.resolve();
  const rebuild=find('#rebuild');
  const floor=()=>monthsAgo(Date.parse(iso(Date.now())),6);
  const visible=()=>{ const start=floor(); return [...games.values()].filter(g=>Date.parse(g.date)>=start); };
  const count=()=>{
    const rows=visible(), fast=rows.filter(g=>g.mode==='blitz').length;
    return (rows.length-fast)+' rapides · '+fast+' blitz';
  };
  function show() {
    const sorted=visible().sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    carnet.games=sorted.filter(g=>g.mode===speed);
    coach?.other(sorted.filter(g=>g.mode!==speed),otherReviews);
    render(carnet);
    if(!carnet.games.length) find('#message').textContent='Aucune partie chargée pour cette cadence.';
    import('./progression.js?v=29').then(m=>m.batch(()=>[...games.values()].filter(g=>g.moves?.length && ['rapid','blitz'].includes(g.mode)),caches,()=>coach?.other(visible().filter(g=>g.mode!==speed),otherReviews)));
    refreshBook(carnet.games);
  }
  let initial=true,remoteUpdate=false;
  const library=sharedGames(carnet.user,games,floor,async()=>{
    remoteUpdate=true;
    show();
    if(!button.disabled) feedback.textContent='Historique récupéré · '+count();
    await persist();
  });
  async function restore() {
    for(const mode of ['rapid','blitz','shared']) {
      try {
        const bytes=mode==='shared'?await archive(name):Uint8Array.from(atob(localStorage.getItem('trait.'+mode+'.v1')),c=>c.charCodeAt(0));
        if(!bytes?.length) continue;
        const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
        const data=JSON.parse(new TextDecoder().decode(clear));
        if(data.user!==carnet.user) continue;
        for(const row of data.games) {
          // Un ancien PGN local a une date à la seconde, sans les millisecondes de l’API.
          if(mode==='shared' && !data.format && !games.has(row.id) && !row.date?.includes('.')) row.localOnly=true;
          games.set(row.id,{...games.get(row.id),...row,clocks:row.clocks||games.get(row.id)?.clocks,mode:row.mode||mode});
        }
        if(mode==='shared') {
          cursor=data.format===3 ? data.cursor : undefined;
          checkpoint=data.format===3 ? data.checkpoint : undefined;
          carnet.updated=data.updated;
        }
      } catch { if(mode==='shared') stored=false; }
    }
    show();
  }
  function persist() {
    const snapshot={format:3,user:carnet.user,updated:carnet.updated,cursor,checkpoint,games:visible()};
    writing=writing.then(()=>saveCache(key,snapshot,name)).catch(()=>{stored=false;});
    return writing;
  }
  async function update(force) {
    if(!initial) await restore();
    initial=false;
    if(!navigator.onLine) {
      feedback.textContent='Hors connexion · '+count()+' sur cet appareil';
      return;
    }
    try { retryAt=Math.max(retryAt,Number(localStorage.getItem(cooldownName))||0); } catch {}
    if(Date.now()<retryAt) throw Error('HTTP 429');
    if(force) checkpoint=cursor=undefined;
    const until=Date.now();
    const since=Math.max(floor(),(cursor||0)-day);
    let first=true;
    feedback.textContent='Import sur six mois… '+count();
    // À la reprise, récupérer aussi les parties jouées depuis l’interruption.
    const ranges=checkpoint && checkpoint.before>since && checkpoint.top<until ?
      [[checkpoint.top,until],[since,checkpoint.before]]:[[since,until]];
    for(const [low,high] of ranges) {
      await collect(carnet.user,low,high,async(rows,next,done)=>{
        for(const game of rows) {
          const row=lichessRow(game,carnet.user);
          if(!row) continue;
          const old=games.get(row.id);
          row.moves ||= old?.moves;
          row.clocks ||= old?.clocks;
          row.analyzed ||= !!old?.analyzed;
          row.opening ||= old?.opening;
          games.set(row.id,row);
          if(!old || JSON.stringify(old)!==JSON.stringify(row)) library.dirty=true;
        }
        if(low===since) {
          checkpoint=done?undefined:{before:next,top:until};
          if(done) {
            cursor=until;
            carnet.updated=new Date(until).toISOString();
          }
        }
        await persist();
        if(first || done) show();
        first=false;
        const progress=done&&low===since?'6 mois':'Import en cours';
        feedback.textContent=progress+' · '+count()+(stored?'':' · Stockage indisponible');
      },true);
    }
  }
  async function refresh(force=false) {
    if (button.disabled) return;
    rebuild.disabled = button.disabled = input.disabled = true;
    find('#batch button').disabled=true;
    feedback.textContent = 'Synchronisation avec Lichess…';
    try {
      if (navigator.locks) await navigator.locks.request('trait.lichess',()=>update(force));
      else await update(force);
    } catch (error) {
      show();
      if(error.message==='HTTP 429') {
        retryAt=Math.max(retryAt,Date.now()+(error.retry||60000));
        try {localStorage.setItem(cooldownName,retryAt);} catch {}
        feedback.textContent='Limite Lichess · Réessaie après '+new Date(retryAt).toLocaleTimeString('fr-FR')+' · '+count();
        return;
      }
      const reason=/^HTTP [0-9]+$/.test(error.message)?error.message:
        error.name==='TimeoutError'?'délai dépassé':
        error.name==='SyntaxError'?'réponse illisible':
        error.message==='Dates'?'dates inattendues':
        error.message==='Pagination'?'lot incomplet':
        error.name==='TypeError'?'connexion interrompue':error.name;
      feedback.textContent='Lichess · '+reason+' · '+count()+(remoteUpdate?' après récupération':' sur cet appareil');
    } finally {
      rebuild.disabled = button.disabled = input.disabled = false;
      if(navigator.onLine && library.dirty) library.notify?.();
      find('#batch button').disabled=false;
    }
  }
  rebuild.disabled=button.disabled=input.disabled=true;
  find('#updates').hidden = false;
  {
    find('.picker').firstChild.textContent='Importer un PGN sur 6 mois';
    input.onchange=async()=>{
      if(!input.files.length) return;
      rebuild.disabled=input.disabled=button.disabled=true;
      try {
        const {Chess}=await import('./engine/chess.js');
        const rows=readExport(await input.files[0].text(),carnet.user).games.filter(row=>Date.parse(row.date)>=floor());
        for(const row of rows) {
          const board=new Chess();
          board.loadPgn(row.pgn);
          row.moves=board.history();
          delete row.pgn;
          row.localOnly=true;
          if(!row.moves.length || !Number.isFinite(Date.parse(row.date))) throw Error();
        }
        for(const row of rows) if(!games.get(row.id)?.moves?.length) games.set(row.id,row);
        if(!rows.length) throw Error();
        show();
        await persist();
        feedback.textContent=count()+' · PGN'+(stored?'':' · Stockage indisponible');
      } catch {
        feedback.textContent='Vérifie le PGN des six derniers mois de '+carnet.user+'.';
      } finally { input.value=''; rebuild.disabled=input.disabled=button.disabled=false; }
    };
  }
  button.onclick=()=>refresh();
  rebuild.onclick=()=>refresh(true);
  window.addEventListener('online',()=>refresh());
  await restore();
  button.disabled=false;
  refresh();
  return library;
}

function displayStudy({totals,stats,motifs,reviews}, games) {
  const panel = find('#trends');
  panel.hidden = false;
  function add(tag, text, parent=panel) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  add('small','Stockfish 17.1 Lite · profondeur 10 · ' + Object.keys(reviews).length + ' parties de référence');
  add('h2','Mes erreurs récurrentes');
  add('p',totals.gaffe + ' gaffes · ' + totals.erreur + ' erreurs · ' + totals.imprécision +
    ' imprécisions sur ' + Object.values(totals).reduce((a,b)=>a+b,0).toLocaleString('fr-FR') + ' coups joués');
  add('h3','Fréquence des erreurs et gaffes');
  for (const phase of ['10 premiers coups','coups 11 à 30','après le 30ᵉ coup']) {
    const row = stats[phase];
    const total = Object.values(row).reduce((a,b)=>a+b,0);
    const mistakes = (row.erreur||0) + (row.gaffe||0);
    const line = add('div','');
    line.className = 'phase';
    add('span',phase,line);
    const bar = add('progress','',line);
    bar.max = 0.2;
    bar.value = mistakes/total;
    add('b',(mistakes/total).toLocaleString('fr-FR',{style:'percent',maximumFractionDigits:1}),line);
  }
  add('h3','Positions à revoir');
  add('p','Déplie un thème pour retrouver les positions avant ton coup. Une même position peut illustrer plusieurs thèmes.');
  for (const motif of [...motifs].sort((a,b)=>b.games-a.games)) {
    const group = add('details','');
    add('summary',motif.tag + ' · ' + motif.count + ' cas sur ' + motif.games +
      (motif.games>1 ? ' parties' : ' partie'),group);
    for (const item of motif.items) {
      const game = games.find(g=>g.id===item.id);
      if (!game) continue;
      const move = (1+Math.floor(item.i/2))+(item.i%2?'… ':'. ')+item.played;
      const button = add('button',game.opponent+' · '+move+' → '+item.best,group);
      button.onclick = async () => {
        const module = await import('./review.js?v=29');
        const snapshot = await reviewCache.read();
        snapshot[game.id] = reviews[game.id];
        await module.openGame(game,{read:async()=>snapshot, write:reviewCache.write.bind(reviewCache)},item.i);
      };
    }
  }
  add('p','Bilan initial fixe. Une prise sans reprise indique qu’aucune reprise immédiate sur la même case n’est légale. Un avantage dissipé passe de +2 pions ou plus à +0,50 ou moins. Les mats en un sont recensés même si la position reste gagnante.');
}

find('#freeBoard').onclick = async () => {
  const {freeBoard} = await import('./review.js?v=29');
  freeBoard();
};
