import {Chess} from './engine/chess.js';

// Un squelette contient uniquement les cases des pions blancs et noirs, triées.
export const keyOf=(white,black)=>[white,black].map(p=>[...p].sort().join('')).join('/');
export const splitKey=key=>key.split('/').map(s=>s.match(/../g)||[]);
export function fromFen(fen){
  const sides=[[],[]];
  fen.split(' ')[0].split('/').forEach((row,i)=>{
    let f=0;
    for(const c of row){
      if(c==='p'||c==='P') sides[+(c==='p')].push('abcdefgh'[f]+(8-i));
      f+=Number(c)||1;
    }
  });
  return keyOf(...sides);
}
const initial='a2b2c2d2e2f2g2h2/a7b7c7d7e7f7g7h7';
const cached=new WeakMap();

// Les captures et les déplacements de pion suffisent pour mettre à jour le squelette
// à partir de la notation SAN standard des exports Lichess.
export function trace(game){
  if(cached.has(game)) return cached.get(game);
  let moves=game.moves;
  if(!moves?.length && game.pgn){
    const board=new Chess();
    board.loadPgn(game.pgn);
    moves=board.history();
  }
  if(!moves?.length) return [];
  let key=initial;
  const keys=[key],sets=splitKey(key).map(p=>new Set(p));
  for(let i=0;i<moves.length;i++){
    const san=moves[i].replace(/[+#!?]+$/,'');
    const mine=sets[i%2],other=sets[1-i%2],step=i%2?-1:1;
    if(/^[a-h]/.test(san)){
      const match=san.match(/^([a-h])(?:x([a-h]))?([1-8])(?:=?[QRBN])?$/);
      if(!match) throw Error('Coup de pion illisible');
      const [,file,capture,rank]=match, to=(capture||file)+rank;
      const one=file+(+rank-step);
      if(!mine.delete(one) && (capture || !mine.delete(file+(+rank-step*2)))) throw Error('Pion absent');
      if(capture && !other.delete(to) && +rank===(step===1?6:3)){
        const adjacent=capture+(+rank-step);
        if(moves[i-1]?.replace(/[+#!?]+$/,'')===adjacent) other.delete(adjacent);
      }
      if(!/[18]/.test(rank)) mine.add(to);
      key=keyOf(...sets);
    }else if(san.includes('x') && other.delete(san.slice(-2))) key=keyOf(...sets);
    keys.push(key);
  }
  cached.set(game,keys);
  return keys;
}

const files='abcdefgh';
const has=(s,...squares)=>squares.every(sq=>s.includes(sq));
const file=(s,f)=>s.some(sq=>sq[0]===f);
const empty=(s,columns)=>![...columns].some(f=>file(s,f));
const isolated=(s,f)=>file(s,f)&&empty(s,[files[files.indexOf(f)-1],files[files.indexOf(f)+1]]);
const iqp=(s,sq)=>s.includes(sq)&&isolated(s,'d')&&s.filter(x=>x[0]==='d').length===1;
const hanging=(s,c,d)=>has(s,c,d)&&empty(s,'be')&&s.filter(x=>'cd'.includes(x[0])).length===2;
const carlsbad=(w,b)=>has(w,'d4','e3')&&has(b,'c6','d5')&&empty(w,'c')&&empty(b,'e');
const wall=(s,rank,base)=>has(s,'c'+base,'d'+rank,'e'+base,'f'+rank);
const countCenter=s=>s.filter(x=>'de'.includes(x[0])).length;
const locked=(w,b)=>w.filter(sq=>'cdef'.includes(sq[0])&&b.includes(sq[0]+(+sq[1]+1))).length;
const phalanx=(s,rank)=>has(s,'d'+rank,'e'+rank);
const pair=(w,b)=>w.length+b.length;

// Ordre de priorité explicite : une famille par position, puis des caractéristiques
// complémentaires. Les noms désignent des formes, indépendamment de l'ouverture jouée.
const families=[];
function add(id,name,sample,test,idea,white,black){
  families.push({id,name,sample,test,idea,white,black});
}
add('bare','Sans pions','/',(w,b)=>!pair(w,b),
 'Plus de levier de pion. Le rapport de matériel et les rois déterminent le plan.',
 'Réaffiche les pièces et vérifie les possibilités de mat ou de perpétuel.',
 'Réaffiche les pièces et cherche les échanges menant à une finale favorable.');
add('sparse','Pions rares','a5g3/d4h6',(w,b)=>pair(w,b)<=4,
 'Compte les temps jusqu’à promotion. La place des rois peut inverser la course.',
 'Calcule la course des pions blancs et vérifie si ton roi peut arrêter le pion noir le plus avancé.',
 'Compare une poussée immédiate avec le blocage du pion blanc. Vérifie les échecs intermédiaires.');
add('start','Mise en place',initial,(w,b)=>pair(w,b)===16&&w.filter(x=>x[1]!=='2').length+b.filter(x=>x[1]!=='7').length<3,
 'Le centre peut encore prendre plusieurs formes. Observe quelles cases contrôlent les premiers pions.',
 'Choisis le soutien de ton centre avant une nouvelle poussée sur une aile.',
 'Repère la poussée qui conteste le centre blanc sans laisser de base faible.');
add('stoneW','Mur de pierre blanc','a2b2c3d4e3f4g2h2/a7b7c7d5e6f7g7h7',w=>wall(w,4,3),
 'La chaîne c3–d4–e3–f4 soutient e5 et laisse e4 moins accessible aux pions blancs.',
 'Prépare un cavalier en e5. Cherche une diagonale pour le fou c1 avant d’attaquer.',
 'Conteste e5 et cherche un poste en e4. Examine …c5 contre d4.');
add('stoneB','Mur de pierre noir','a2b2c4d4e2f2g3h2/a7b7c6d5e6f5g7h7',(w,b)=>wall(b,5,6),
 'Le mur noir c6–d5–e6–f5 contrôle e4. Le fou c8 risque de manquer de jeu.',
 'Contrôle e4, exploite e5 et cherche à échanger le fou noir de cases noires.',
 'Installe une pièce en e4 si possible. Prépare la sortie du fou c8 par d7 ou b7.');
add('dragon','Fianchetto du Dragon','a2b2c2e4f2g2h2/a7b7d6e7f7g6h7',(w,b)=>has(w,'c2','e4')&&has(b,'d6','e7','g6')&&empty(w,'d')&&empty(b,'c'),
 'Le pion g6 ouvre la diagonale du fou f8. La colonne c est disponible pour le contre-jeu noir.',
 'Si les roques sont opposés, compare l’attaque par h4–h5 avec les menaces sur c2. Contrôle …d5.',
 'Vérifie si le fou peut rayonner depuis g7. Prépare …d5 ou la pression sur c2 selon la position des rois.');
add('botvinnik','Triangle de Botvinnik','a2b2c4d3e4f2g3h2/a7b7c5d6e5f7g7h7',(w,b)=>has(w,'c4','d3','e4','g3')&&file(b,'c'),
 'Le triangle c4–d3–e4 contrôle d5 mais concède d4. Les ailes offrent deux directions de jeu.',
 'Contrôle d4 avec tes pièces. Compare b4 à l’aile dame et f4 pour attaquer le centre.',
 'Occupe d4 si tu peux t’y maintenir. Cherche …b5 ou …f5 avant que les Blancs gagnent trop d’espace.');
add('slavExchange','Slave d’échange','a2b2d4e3f2g2h2/a7b7d5e6f7g7h7',(w,b)=>w.includes('d4')&&b.includes('d5')&&empty([...w,...b],'c')&&file(w,'e')&&file(b,'e'),
 'La colonne c est ouverte et les pions d se font face. Les tempos de développement comptent beaucoup.',
 'Conteste c7 par la colonne c. Avant de pousser e4, vérifie les échanges sur d4.',
 'Ne laisse pas les Blancs monopoliser la colonne c. Examine …e5 ou une installation en e4.');
add('reversedFrench','Chaînes françaises inversées','a2b2c3d4e3f2g2h2/a7b7c6d5e4f7g7h7',(w,b)=>has(w,'d4','e3')&&has(b,'d5','e4'),
 'La chaîne noire d5–e4 limite le développement blanc. La base d5 et la pointe e4 sont des cibles différentes.',
 'Prépare c4 contre la base d5 ou f3 contre la pointe e4. Vérifie la diagonale vers ton roi.',
 'Soutiens d5 si les Blancs poussent c4. Exploite le gain d’espace sur l’aile roi avant que le centre s’ouvre.');
add('benko','Colonnes du Benko','b2d5e4f2g2h2/c5d6e7f7g6h7',(w,b)=>w.includes('d5')&&file(w,'b')&&empty(w,'ac')&&has(b,'c5','d6')&&empty(b,'ab'),
 'Les colonnes a et b libérées par les pions noirs donnent du jeu à l’aile dame. Le pion b blanc peut devenir la cible principale.',
 'Protège b2, cherche une case pour les tours et mesure si rendre un pion simplifie la défense.',
 'Utilise les colonnes a et b et la longue diagonale. Surveille la poussée centrale e5.');
add('carlsbad','Carlsbad','a2b2d4e3f2g2h2/a7b7c6d5f7g7h7',carlsbad,
 'La colonne c est semi-ouverte pour les Blancs. La chaîne c6–d5 donne une cible à la minorité blanche.',
 'Prépare b4–b5 pour créer une faiblesse en c6, ou soutiens e4 si tes pièces contrôlent le centre.',
 'Anticipe b5, recherche …c5 dans de bonnes conditions ou du jeu sur l’aile roi.');
add('reverse','Carlsbad inversée','a2b2c3d4f2g2h2/a7b7d5e6f7g7h7',(w,b)=>has(w,'c3','d4')&&has(b,'d5','e6')&&empty(w,'e')&&empty(b,'c'),
 'Les Noirs disposent de la colonne c semi-ouverte et peuvent attaquer la base c3.',
 'Surveille …b5–b4. Cherche c4 pour dissoudre la faiblesse ou un point d’appui en e5.',
 'Prépare …b5–b4 pour fixer c3. Vérifie aussi si …e5 libère ton jeu.');
add('french','Chaînes françaises','a2b2c3d4e5f2g2h2/a7b7c5d5e6f7g7h7',(w,b)=>has(w,'d4','e5')&&has(b,'d5','e6'),
 'Le verrou d4–e5 contre d5–e6 oriente les attaques vers les bases des chaînes.',
 'Soutiens d4 face à …c5. Compare une initiative à l’aile roi et le maintien du centre contre …f6.',
 'Examine …c5 contre d4, puis …f6 contre e5. Vérifie la sécurité du roi avant d’ouvrir la colonne f.');
add('indian','Centre est-indien fermé','a2b2c4d5e4f2g2h2/a7b7c7d6e5f7g6h7',(w,b)=>has(w,'d5','e4')&&has(b,'d6','e5'),
 'Les deux chaînes se bloquent. Le temps nécessaire aux ruptures sur les ailes devient crucial.',
 'Prépare c5, souvent avec b4. Surveille la vitesse du contre-jeu noir par …f5.',
 'Évalue …f5 contre e4 et prépare tes pièces derrière la poussée. Contrôle l’entrée blanche par c5.');
add('benoni','Benoni','a2b2c4d5e4f2g2h2/a7b7c5d6f7g6h7',(w,b)=>has(w,'d5','e4')&&has(b,'c5','d6')&&empty(b,'e'),
 'Le pion blanc d5 donne de l’espace. Les Noirs ont du jeu sur les colonnes e et b.',
 'Prépare e5, freine …b5 et évalue la case c4 pour un cavalier.',
 'Cherche …b5 si la préparation suffit. Mets e4 sous pression et surveille e5.');
add('benoniClosed','Benoni fermée','a2b2c4d5e4f2g2h2/a7b7c5d6e6f7g7h7',(w,b)=>has(w,'c4','d5')&&has(b,'c5','d6','e6'),
 'Les pions c4 et c5 se bloquent. La tension entre d5 et e6 peut transformer le centre.',
 'Calcule les conséquences de dxe6 et le soutien de d5. Anticipe …b5.',
 'Compare …exd5 avec le maintien de la tension. Prépare une rupture sur l’aile dame.');
add('hedgehog','Hérisson','a2b2c4e4f2g2h2/a6b6d6e6f7g7h7',(w,b)=>has(b,'a6','b6','d6','e6')&&has(w,'c4','e4')&&empty(b,'c')&&empty(w,'d'),
 'La rangée a6–b6–d6–e6 laisse peu d’espace aux Noirs mais prépare deux ruptures.',
 'Contiens …b5 et …d5. Améliore ta pièce la moins active avant d’ouvrir le jeu.',
 'Coordonne tes pièces pour …b5 ou …d5. Ne pousse pas tant que les reprises te sont défavorables.');
add('maroczy','Étau de Maróczy','a2b2c4e4f2g2h2/a7b7d6e7f7g6h7',(w,b)=>has(w,'c4','e4')&&empty(w,'d')&&empty(b,'c')&&file(b,'d'),
 'Les pions c4 et e4 contrôlent ensemble d5. Les Noirs cherchent à desserrer l’étau.',
 'Contrôle d5 et b5. Préserve l’espace sans exposer c4 à une attaque.',
 'Cherche à échanger les pièces à court d’espace, puis prépare …b5 ou …d5.');
add('schev','Petit centre de Scheveningue','a2b2c2e4f2g2h2/a7b7d6e6f7g7h7',(w,b)=>has(b,'d6','e6')&&w.includes('e4')&&empty(b,'c')&&empty(w,'d'),
 'Les pions d6 et e6 contrôlent c5, d5, e5 et f5. La colonne c est semi-ouverte pour les Noirs.',
 'Surveille …d5. Étudie f4–f5 ou e5 selon le placement des rois.',
 'Prépare …d5 et utilise la colonne c. Avant …b5, calcule les conséquences de e5.');
add('sicilianE5','Sicilienne avec …e5','a2b2c2e4f2g2h2/a6b7d6e5f7g7h7',(w,b)=>w.includes('e4')&&has(b,'d6','e5')&&empty(w,'d')&&empty(b,'c'),
 'Le pion e5 prend de l’espace mais d5 n’est plus contrôlée par les pions c et e noirs.',
 'Cherche à occuper d5 et à fixer d6. Évalue ce que tu concèdes sur l’aile dame.',
 'Conteste d5 avec tes pièces. Examine …b5 et la rupture …d5 si elle devient possible.');
add('sicilian','Sicilienne ouverte','a2b2c2e4f2g2h2/a7b7d6e7f7g7h7',(w,b)=>w.includes('e4')&&empty(w,'d')&&empty(b,'c')&&file(w,'c')&&file(b,'d'),
 'L’échange du pion d blanc contre le pion c noir laisse deux colonnes semi-ouvertes opposées.',
 'Utilise la colonne d et contrôle la libération …d5. Compare f4 et la consolidation de e4.',
 'Fais pression sur la colonne c et prépare …d5. Vérifie la sécurité du roi avant toute course de pions.');
add('hangingW','Pions pendants blancs','a2c4d4f2g2h2/a7b7e6f7g7h7',w=>hanging(w,'c4','d4'),
 'Les pions c4 et d4 avancent ensemble, sans soutien par les colonnes b ou e.',
 'Choisis entre d5 et c5 en fonction des lignes ouvertes. Évite une avance qui laisse l’autre pion bloqué.',
 'Attaque les deux pions pour provoquer une avance. Occupe alors la case libérée devant le pion resté en arrière.');
add('hangingB','Pions pendants noirs','a2b2e3f2g2h2/a7c5d5f7g7h7',(w,b)=>hanging(b,'c5','d5'),
 'Les pions c5 et d5 contrôlent de l’espace mais doivent être défendus par les pièces.',
 'Multiplie les pressions sur c5 et d5. Bloque le pion qui reste en retrait après une poussée.',
 'Prépare …d4 ou …c4 pour activer tes pièces. Garde le duo côte à côte si aucune poussée ne fonctionne.');
add('iqpBoth','Isolanis face à face','a2b2d4f2g2h2/a7b7d5f7g7h7',(w,b)=>iqp(w,'d4')&&iqp(b,'d5'),
 'Deux pions d isolés se bloquent. La bataille se déplace vers les colonnes c et e.',
 'Compare le jeu sur e5 avec la pression sur d5. Ne laisse pas d4 sans défense.',
 'Utilise e4 ou c4 comme points d’appui. Évalue qui profite d’un échange de pièces.');
add('iqpW','Pion dame isolé blanc','a2b2d4f2g2h2/a7b7e6f7g7h7',w=>iqp(w,'d4'),
 'Le pion d4 n’a plus de voisin sur c ou e. Il donne de l’activité mais peut devenir une cible.',
 'Prépare d5 avec tes pièces et exploite e5. Vérifie si les échanges laissent d4 vulnérable.',
 'Bloque d5, puis multiplie les attaques sur d4. Les échanges de pièces peuvent faciliter le blocus.');
add('iqpB','Pion dame isolé noir','a2b2e3f2g2h2/a7b7d5f7g7h7',(w,b)=>iqp(b,'d5'),
 'Le pion noir d5 contrôle e4 et c4 mais ne peut plus être soutenu par un pion voisin.',
 'Bloque d4, puis fais pression sur d5. Surveille les menaces autour de ton roi.',
 'Examine …d4 avant les échanges. Utilise e4 pour activer une pièce et créer des menaces.');
add('slav','Centre slave','a2b2c4d4e3f2g2h2/a7b7c6d5e6f7g7h7',(w,b)=>has(w,'c4','d4')&&has(b,'c6','d5'),
 'Le pion c6 soutient d5. L’échange en d5 peut conduire à une structure symétrique.',
 'Calcule cxd5 et prépare e4 si tu peux tenir d4. Surveille la prise en c4 suivie de …b5.',
 'Cherche le bon moment pour …c5 ou …e5. Prévois une case active pour le fou c8.');
add('queens','Tension du gambit dame','a2b2c4d4e3f2g2h2/a7b7c7d5e6f7g7h7',(w,b)=>has(w,'c4','d4')&&has(b,'d5','e6'),
 'La pression en d5 crée un choix entre conserver la tension et transformer la structure.',
 'Compare cxd5 et le maintien du contact. Surveille la libération …c5.',
 'Évalue …c5 pour contester d4. Avant …dxc4, vérifie si cela aide le développement blanc.');
add('sicilianClosed','Tension e4 contre c5','a2b2c2d3e4f2g3h2/a7b7c5d6e7f7g6h7',(w,b)=>w.includes('e4')&&b.includes('c5')&&file(w,'d')&&!b.includes('e5'),
 'Les pions e4 et c5 contrôlent d5 et d4. Le choix de la poussée d détermine la suite.',
 'Compare d4, qui ouvre le centre, avec d3 et une préparation de f4. Vérifie le contrôle de d5.',
 'Contrôle d4 et surveille la poussée e5. Compare …d5 avec le développement sur l’aile dame.');
add('symE','Centre e4–e5','a2b2c2d3e4f2g2h2/a7b7c7d7e5f7g7h7',(w,b)=>w.includes('e4')&&b.includes('e5'),
 'Les deux pions e se bloquent et contrôlent les cases d et f voisines.',
 'Prépare d4, parfois avec c3. Contrôle e4 si une colonne doit s’ouvrir.',
 'Étudie …d5 pour libérer tes pièces. Vérifie le sort du pion e5 après les échanges.');
add('symD','Centre d4–d5','a2b2c3d4e3f2g2h2/a7b7c7d5e6f7g7h7',(w,b)=>w.includes('d4')&&b.includes('d5'),
 'La paire d4–d5 fixe le centre. La tension vient souvent des pions c ou e.',
 'Examine c4 ou e4 et la case e5. Prévois la reprise après une attaque de d4.',
 'Cherche …c5 ou …e5. Contrôle e4 et anticipe les changements de colonne ouverte.');
add('locked','Centre bloqué','a2b2c5d3e3f2g2h2/a7b7c6d4e4f7g7h7',(w,b)=>locked(w,b)>=2,
 'Plusieurs pions centraux se bloquent. Les ruptures sur les flancs prennent de l’importance.',
 'Repère la base de la chaîne noire. Prépare une poussée adjacente avec des pièces derrière.',
 'Cherche un levier contre la base blanche. Avant une attaque de flanc, vérifie que le centre reste fermé.');
add('duoW','Duo central blanc','a2b2c2d4e4f2g2h2/a7b7c7d6e7f7g6h7',w=>phalanx(w,4),
 'Les pions blancs d4 et e4 prennent de l’espace et peuvent avancer ou être attaqués.',
 'Renforce le pion le plus attaqué. N’avance d5 ou e5 que si tu gagnes un temps ou une case utile.',
 'Conteste le duo par …c5 ou …e5. Vise la base qui restera après une poussée.');
add('duoB','Duo central noir','a2b2c2d3e2f2g3h2/a7b7c7d5e5f7g7h7',(w,b)=>phalanx(b,5),
 'Les pions d5 et e5 limitent le jeu blanc et offrent des cibles de rupture.',
 'Prépare c4 ou e4 pour contester le centre. Utilise les cases laissées par une poussée.',
 'Maintiens le duo tant qu’il gêne les Blancs. Calcule les conséquences de …e4 ou …d4.');
add('open','Colonnes d et e ouvertes','a2b2c3f2g2h2/a7b7c7f7g7h7',(w,b)=>!countCenter(w)&&!countCenter(b),
 'Aucun pion sur les colonnes d et e. Les lignes centrales sont disponibles pour les pièces.',
 'Cherche une entrée sur la 7ᵉ rangée et protège ton roi avant une poussée de majorité.',
 'Conteste les colonnes ouvertes et la 2ᵉ rangée. Crée un pion passé sur ton aile majoritaire.');
add('majorityW','Majorité centrale blanche','a2b2d4e3f2g2h2/a7b7c6f7g7h7',(w,b)=>file(w,'d')&&file(w,'e')&&!countCenter(b),
 'Les Blancs possèdent les deux pions centraux face à des colonnes d et e sans pions noirs.',
 'Soutiens le duo avec les pièces. Vérifie si une poussée peut créer un pion passé sans exposer l’autre.',
 'Bloque les pions avant leur avance et cherche une rupture de flanc contre la base du duo.');
add('majorityB','Majorité centrale noire','a2b2c3f2g2h2/a7b7d6e5f7g7h7',(w,b)=>file(b,'d')&&file(b,'e')&&!countCenter(w),
 'Les Noirs possèdent les deux pions centraux. Les pièces blanches peuvent encore freiner leur avance.',
 'Place un bloqueur devant le pion le plus avancé. Cherche une attaque latérale contre son soutien.',
 'Soutiens tes pions avec tes pièces. Avance celui qui peut créer un pion passé sans isoler son voisin.');
add('doubleD','Pions doublés sur d','a2b2c2e4f2g2h2/a7b7c6d4d6f7g7h7',(w,b)=>[w,b].some(s=>s.filter(x=>x[0]==='d').length>1),
 'Deux pions de même couleur occupent la colonne d. Le plus avancé limite la mobilité du suivant.',
 'Si tes pions sont doublés, prépare un échange qui les sépare. Sinon, bloque le premier et attaque le second.',
 'Vérifie si les pions doublés t’offrent des cases ou des colonnes semi-ouvertes avant de chercher à les échanger.');
add('doubleE','Pions doublés sur e','a2b2c2e3e4g2h2/a7b7c6d6f7g7h7',(w,b)=>[w,b].some(s=>s.filter(x=>x[0]==='e').length>1),
 'La colonne e contient deux pions du même camp. Leur influence sur d et f peut compenser le manque de mobilité.',
 'Vérifie les cases fortes sur d et f. Si tu as les pions doublés, cherche une prise vers une colonne voisine.',
 'Calcule si tu peux exploiter la colonne voisine libérée ou fixer les pions ennemis avant de les attaquer.');
add('duelE4','Pions croisés · e4 contre d6','a2b2c3e4f2g2h2/a7b7c6d6f7g7h7',(w,b)=>w.includes('e4')&&b.includes('d6')&&empty(w,'d')&&empty(b,'e'),
 'Le pion blanc e4 et le pion noir d6 laissent chacun une colonne centrale semi-ouverte.',
 'Vise d6 et contrôle d5. Calcule si e5 gagne un temps ou permet simplement …dxe5.',
 'Vise e4 et prépare …d5 si la reprise te libère. Contrôle les entrées sur la colonne d.');
add('duelD4','Pions croisés · d4 contre e6','a2b2c3d4f2g2h2/a7b7c7e6f7g7h7',(w,b)=>w.includes('d4')&&b.includes('e6')&&empty(w,'e')&&empty(b,'d'),
 'Chaque camp a une colonne centrale semi-ouverte. La poussée d5 transforme la tension.',
 'Contrôle e5 et regarde si d5 ouvre la colonne e sur une cible.',
 'Surveille d5. Calcule si …e5 ou une attaque sur d4 libère ton jeu.');
add('small','Petits centres opposés','a2b2c2d3f2g2h2/a7b7c7e6f7g7h7',(w,b)=>w.includes('d3')&&b.includes('e6')&&empty(w,'e')&&empty(b,'d'),
 'Les pions d3 et e6 sont encore séparés. Qui peut occuper le centre sans devenir une cible ?',
 'Prépare d4, puis vérifie la pression sur e6. Évite que le pion d3 reste fixé sur une colonne semi-ouverte.',
 'Examine …e5 pour contrôler d4. Si les Blancs poussent, attaque la base ou profite de la colonne d.');
add('centralTension','Contact direct au centre','a2b2c2e4f2g2h2/a7b7c7d5f7g7h7',(w,b)=>(w.includes('e4')&&b.includes('d5'))||(w.includes('d4')&&b.includes('e5')),
 'Des pions centraux peuvent se prendre. Leur échange modifie les colonnes et la place des pièces.',
 'Calcule d’abord la reprise adverse. Compare la colonne qui s’ouvre avec l’espace gagné en avançant.',
 'Vérifie si la prise développe une pièce blanche gratuitement et si le maintien de la tension gêne l’adversaire.');
add('eOnly','Colonne d ouverte','a2b2c2e4f2g2h2/a7b7c6e6f7g7h7',(w,b)=>empty([...w,...b],'d'),
 'Aucun pion sur la colonne d. Les pions e peuvent contrôler des cases d’entrée.',
 'Cherche un relais sur d5 ou d6. Vérifie si tu peux doubler les tours avant que les Noirs ne contestent la colonne.',
 'Conteste la colonne d et surveille les intrusions en d7. Calcule les conséquences des échanges de tours.');
add('dOnly','Colonne e ouverte','a2b2c2d3f2g2h2/a7b7c6d6f7g7h7',(w,b)=>empty([...w,...b],'e'),
 'La colonne e est libre de pions. Les rois non roqués et les entrées en septième peuvent devenir des cibles.',
 'Vérifie les échecs et les clouages sur e. Cherche à contrôler la case d’entrée avant de doubler tes tours.',
 'Conteste la colonne e et surveille la sécurité de ton roi. Examine un échange si le contrôle adverse est durable.');
add('fluid','Centre mobile ou asymétrique','a2b2c3d3e4f2g2h2/a7b7c7d6e6f7g7h7',()=>true,
 'Plusieurs transformations restent possibles. Observe les îlots et les pions qui ne peuvent plus se protéger.',
 'Compare la capture, la poussée et le maintien de la tension. Quel pion blanc resterait sans soutien ?',
 'Prévois la rupture blanche, puis choisis entre la prévenir et créer une menace sur l’autre aile.');
export {families};
export function classify(key){
  const [w,b]=splitKey(key);
  return families.find(f=>f.test(w,b));
}

export function features(key){
  const pair=splitKey(key);
  return pair.map((p,i)=>{
    const occupied=[...files].filter(f=>file(p,f));
    const islands=occupied.filter(f=>!occupied.includes(files[files.indexOf(f)-1])).length;
    const doubled=occupied.filter(f=>p.filter(s=>s[0]===f).length>1);
    const alone=p.filter(s=>isolated(p,s[0]));
    const passed=p.filter(s=>!pair[1-i].some(t=>Math.abs(s.charCodeAt(0)-t.charCodeAt(0))<=1 &&
      (i?t[1]<s[1]:t[1]>s[1])) && !p.some(t=>t[0]===s[0]&&(i?t[1]<s[1]:t[1]>s[1])));
    return {islands,doubled,alone,passed};
  });
}
const chance=cp=>100/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,cp))));
export function quality(before,after,move){
  if(!Number.isFinite(before?.cp)||!Number.isFinite(after?.cp)) return null;
  const loss=move&&before.best===move?0:Math.max(0,chance(before.cp)-chance(after.cp));
  const accuracy=Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*loss)-3.1668));
  return {loss,accuracy};
}
// Même découpage que le panneau Statistiques. i est le demi-coup avant la décision.
export const phase=i=>i<20?0:i<60?1:2;
export const resultRule='Du 11ᵉ au 30ᵉ coup, la structure doit être présente avant au moins 30 % de tes coups joués sur cette période, avec un minimum de 5 coups.';
const outcomes=new Map([['Victoire','wins'],['Nulle','draws'],['Défaite','losses']]);
function recordResults(game,visits,total){
  const field=outcomes.get(game.result);
  if(!field) return;
  for(const [row,visit] of visits){
    if(visit.count<5 || visit.count*10<total*3) continue;
    const r=row.results;
    r[field]++;
    r.games.push({game,...visit,total});
    r.rate=100*r.wins/r.games.length;
  }
}
function visit(visits,row,i){
  if(!visits.has(row)) visits.set(row,{i,count:0});
  visits.get(row).count++;
}
function group(family,side){
  return {family,side,seen:0,analyzed:0,decisions:0,moves:0,good:0,sum:0,example:null,samples:[],
    results:{games:[],wins:0,draws:0,losses:0,rate:null}};
}
function append(row,game,i,q){
  if(row.last!==game.id){row.seen++;row.last=game.id;}
  row.decisions++;
  row.first??={game,i};
  if(!q) return;
  if(row.latest!==game.id){
    row.latest=game.id;
    row.analyzed++;
    row.samples.push({time:Date.parse(game.date),sum:0,count:0,good:0});
  }
  const sample=row.samples.at(-1);
  sample.sum+=q.accuracy;
  sample.count++;
  row.sum+=q.accuracy;
  row.moves++;
  if(q.loss<5){row.good++;sample.good++;}
  if(!row.example||q.loss>row.example.loss) row.example={game,i,loss:q.loss};
}
function finish(row){
  row.accuracy=row.moves?row.sum/row.moves:null;
  row.rate=row.moves?100*row.good/row.moves:null;
  row.enough=row.analyzed>=3&&row.moves>=15;
  row.status=!row.moves?'À analyser':!row.enough?'Peu de recul':
    row.rate>=85&&row.accuracy>=85?'Solide':row.rate<70||row.accuracy<75?'À travailler':'À consolider';
  row.samples.sort((a,b)=>a.time-b.time);
  const mid=Math.floor(row.samples.length/2);
  if(mid>=3){
    const average=samples=>{
      const n=samples.reduce((n,x)=>n+x.count,0);
      return n>=15? samples.reduce((n,x)=>n+x.sum,0)/n:null;
    };
    const before=average(row.samples.slice(0,mid)),after=average(row.samples.slice(-mid));
    if(before!==null&&after!==null) row.trend={before,after,delta:Math.round((after-before)*10)/10,mid};
  }
  return row;
}
export function lineScores(review,n){
  if(!review?.line||review.scores?.length!==n+1||!review.scores.every(s=>Number.isFinite(s?.cp))) return;
  const line=review.line.split(' ');
  return line.length===n?line:undefined;
}
export function analyzePawns(games,reviews={},exact=false){
  const rows=new Map(),memo=new Map();
  let skipped=0;
  for(const game of games){
    let keys;
    try{ keys=trace(game); }catch{ skipped++;continue; }
    if(!keys.length){skipped++;continue;}
    const review=reviews[game.id],line=lineScores(review,keys.length-1);
    const visits=new Map();
    let total=0;
    for(let i=game.side==='white'?0:1;i<keys.length-1;i+=2){
      const key=keys[i];
      if(!memo.has(key)) memo.set(key,classify(key));
      const f=memo.get(key),id=game.side+'/'+f.id;
      if(!rows.has(id)) rows.set(id,{...group(f,game.side),variants:new Map()});
      const row=rows.get(id);
      const q=line?quality(review.scores[i],review.scores[i+1],line[i]):null;
      append(row,game,i,q);
      const middle=phase(i)===1;
      if(middle){total++;visit(visits,row,i);}
      if(exact){
        if(!row.variants.has(key)) row.variants.set(key,{...group(f,game.side),key});
        const variant=row.variants.get(key);
        append(variant,game,i,q);
        if(middle) visit(visits,variant,i);
      }
    }
    recordResults(game,visits,total);
  }
  for(const row of rows.values()){
    finish(row);
    for(const variant of row.variants.values()) finish(variant);
  }
  return {rows,skipped};
}

// Un échange immédiat peut produire plusieurs signatures en un seul coup.
// On commente le résultat de la séquence, jamais la position fugitive entre deux prises.
export function structureChanges(history,side){
  const {chapters,map}=history;
  const changes=[];
  let previous=chapters[0];
  for(let n=1;n<chapters.length;n++){
    const current=chapters[n],end=chapters[n+1]?.at??map.length;
    if(end-current.at<2) continue;
    const from=previous.family,to=current.family;
    const first=chapters[map[previous.at].index+1].at;
    previous=current;
    if(from===to) continue;
    const before=map[first-1].key,after=map[current.at].key;
    const was=features(before),now=features(after);
    const facts=[];
    const opened=[...files].filter(f=>before.includes(f)&&!after.includes(f));
    for(const f of opened){
      const last=splitKey(before).flat().filter(s=>s[0]===f);
      if(last.length===1) facts.push('Le dernier pion de la colonne '+f+' était en '+last[0]+'. La colonne s’ouvre pour les tours.');
      else facts.push('Les pions en '+last.join(' et ')+' ont libéré la colonne '+f+'.');
    }
    for(const [j,camp] of ['blanc','noir'].entries()){
      for(const [kind,name] of [['passed','passé'],['alone','isolé']]){
        const square=now[j][kind].find(s=>!file(was[j][kind],s[0]));
        if(square) facts.push('Le pion '+camp+' en '+square+' est désormais '+name+'.');
      }
    }
    changes.push({first,at:current.at,from:from.name,to:to.name,
      idea:facts.length?facts.slice(0,2).join(' '):to.idea,plan:to[side]});
  }
  return changes;
}
