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

function render({user, updated, games}) {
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
  const form = find('#parties form');
  function filter() {
    const f = Object.fromEntries(new FormData(form));
    const body = find('tbody');
    body.replaceChildren();
    for (const game of games) {
      const day = game.date?.slice(0,10);
      if (['side','result','opening'].some(k => f[k] && f[k] !== game[k]) ||
          (f.from && (!day || day < f.from)) || (f.to && (!day || day > f.to))) continue;
      const row = body.insertRow();
      const fields = [day?.split('-').reverse().join('/'),
        game.opponent + (game.rating ? ' · ' + game.rating : ''),
        game.side === 'white' ? '○ Blancs' : '● Noirs', game.result, game.opening,
        cadence(game.speed)];
      for (const field of fields) row.insertCell().textContent = field || '—';
      const cell = row.insertCell();
      if (/^[a-zA-Z0-9]{8}$/.test(game.id)) {
        const link = document.createElement('a');
        link.href = 'https://lichess.org/' + game.id;
        link.textContent = 'Voir ↗';
        cell.append(link);
      }
    }
    find('#count').textContent = body.rows.length + ' / ' + games.length;
    find('#message').textContent = !games.length ?
      'Aucune partie importée. Lancez « python trait.py sync » ou importez un fichier PGN depuis le terminal.' :
      body.rows.length ? '' : 'Aucune partie ne correspond aux filtres.';
  }
  form.oninput = filter;
  form.onreset = () => setTimeout(filter);
  filter();
}

// Lecture locale des en-têtes des exports Lichess, sans transfert du fichier.
function readExport(text) {
  const entries = text.split(/(?=^\[Event ")/m).map(block => ({
    tags: Object.fromEntries([...block.matchAll(/^\[(\w+) "(.*)"\]\r?$/gm)]
      .map(m => [m[1], m[2]])),
    analyzed: block.includes('[%eval ')
  })).filter(({tags:t}) => t.White && t.Black && ['1-0','0-1','1/2-1/2'].includes(t.Result));
  if (!entries.length) throw Error();
  const first = entries[0].tags;
  const common = [first.White, first.Black].filter(name =>
    entries.every(({tags:t}) => [t.White,t.Black].includes(name)));
  const user = common.length === 1 ? common[0] : prompt('Quel est ton pseudo Lichess ?')?.trim();
  if (!user) throw Error();
  const unique = new Map();
  for (const {tags:t, analyzed} of entries) {
    const white = t.White.toLowerCase() === user.toLowerCase();
    if (!white && t.Black.toLowerCase() !== user.toLowerCase()) continue;
    const id = t.Site?.match(/^https?:\/\/lichess\.org\/(?:game\/)?([a-zA-Z0-9]{8})/)?.[1];
    if (!id) continue;
    const day = t.UTCDate || t.Date;
    unique.set(id, {id, analyzed, date:day?.replaceAll('.', '-'),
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
      render(data);
      find('#sync').textContent = 'Fichier local · À rouvrir après actualisation';
    } catch {
      find('#message').textContent = 'Vérifie le fichier PGN Lichess et le pseudo.';
    } finally {
      input.value = '';
    }
  };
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
      const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},
        key, bytes.slice(28));
      render(JSON.parse(new TextDecoder().decode(clear)));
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
