// Les vues restent montées pour conserver les filtres, les analyses et la position de lecture.
const traitUI=(()=>{
  const $=s=>document.querySelector(s);
  const el=(parent,tag,text,cls='')=>{
    const child=document.createElement(tag);
    child.className=cls;
    child.textContent=text;
    parent.append(child);
    return child;
  };
  const views=[...document.querySelectorAll('[data-view]')];
  const positions=new Map();
  let active,back='accueil',fast=false,games=[],reviewed,open;
  const aliases={structures:'parties',statistiques:'parties',batch:'parties',training:'exercices',week:'exercices',repertoire:'ouvertures',trajectory:'bilan'};
  function route(){
    if($('#workspace').hidden) return;
    const target=location.hash.slice(1);
    const requested=aliases[target]||target;
    const next=views.some(v=>v.dataset.view===requested)?requested:'accueil';
    if(active && active!==next) {
      positions.set(active,scrollY);
      if(next==='reglages') back=active==='parties' && !$('#structures').hidden?'structures':active==='parties' && !$('#statistiques').hidden?'statistiques':active;
    }
    active=next;
    for(const view of views) view.hidden=view.dataset.view!==active;
    for(const a of document.querySelectorAll('#tabs a,#settingsLink')){
      if(a.hash==='#'+active) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    const stats=target==='statistiques',pawns=target==='structures';
    if(active==='parties'){
      $('#statistiques').hidden=!stats;
      $('#structures').hidden=!pawns;
      $('#gamesList').hidden=$('#count').hidden=stats||pawns;
      for(const a of document.querySelectorAll('.gamesSwitch a')){
        if(a.hash===(stats||pawns?'#'+target:'#parties')) a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      }
    }
    for(const a of document.querySelectorAll('#speeds a')) a.hash=stats||pawns?target:active;
    if(target==='batch') $('#analysisTools').open=true;
    const section=views.find(v=>!v.hidden);
    section.tabIndex=-1;
    section.focus({preventScroll:true});
    if(active==='parties' && target!=='batch') scrollTo(0,0);
    else if(Object.hasOwn(aliases,target)) {
      const block=target==='batch'?$('#analysisTools'):document.getElementById(target);
      if(block.hidden) scrollTo(0,0);
      else block.scrollIntoView({block:'start'});
    } else scrollTo(0,positions.get(active)||0);
  }
  window.addEventListener('hashchange',route);
  if('scrollRestoration' in history) history.scrollRestoration='manual';
  $('#returnView').onclick=()=>{location.hash=back;};
  for(const a of document.querySelectorAll('#tabs a,#homeLink')) a.onclick=e=>{
    if(a.hash==='#'+active && !['#statistiques','#structures'].includes(location.hash)){e.preventDefault();scrollTo(0,0);}
    else positions.delete(a.hash.slice(1));
  };
  for(const a of document.querySelectorAll('#speeds a')) a.onclick=e=>{
    if(a.hasAttribute('aria-current')) e.preventDefault();
    else if($('#batch').dataset.running && !confirm('Changer de cadence interrompra l’analyse. Les parties terminées sont conservées. Continuer ?')) e.preventDefault();
  };
  function showWorkspace(blitz) {
    if(!$('#workspace').hidden) return;
    fast=blitz;
    $('#installSlot').append($('#installBar'));
    $('#entry').hidden=true;
    $('#workspace').hidden=$('#tabs').hidden=$('#settingsLink').hidden=false;
    $('#initialStudy').hidden=fast||$('#speeds').hidden;
    $('#rapidDeck').hidden=!fast;
    route();
  }
  function focus(){
    const practice=$('#practice'),main=$('#primary'),ready=!$('#training').hidden && !practice.disabled;
    const due=parseInt($('#dueStats').textContent,10)||0;
    $('#focusLabel').textContent=fast?'Blitz':'Entraînement';
    main.hidden=false;
    main.disabled=false;
    if(!fast && $('#training').hidden && !$('#speeds').hidden && !$('#training').dataset.loaded) {
      $('#focusTitle').textContent='À toi de jouer';
      $('#focusInfo').textContent='Préparation de tes exercices…';
      main.textContent='Chargement…';
      main.disabled=true;
      return;
    }
    if(ready) {
      $('#focusTitle').textContent=due?due+' position'+(due>1?'s':'')+' à réviser':'À toi de jouer';
      $('#focusInfo').textContent=due?'Reprends tes exercices du jour.':'Une série à l’aveugle tirée de tes parties.';
      main.textContent=practice.textContent.replace('Commencer · ','Jouer · ');
      main.onclick=()=>practice.click();
    } else {
      $('#focusTitle').textContent=fast?'Tes blitz':$('#training').hidden?'À toi de jouer':'Révisions à jour';
      $('#focusInfo').textContent=fast?'Reviens sur les moments clés de tes parties.':$('#training').hidden?'Retrouve tes parties et tes exercices.':$('#dueStats').textContent.split(' · ').at(-1);
      main.textContent=games.length?'Dernière partie':'Mes parties';
      main.onclick=()=>games.length?open(games[0],main):location.hash='parties';
    }
  }
  function snapshot(){
    const data=games.filter(g=>g.rated!==false && Number.isFinite(g.own)).slice(0,20).reverse();
    const values=data.map(g=>g.own+(g.diff??0));
    const delta=values.at(-1)-data[0]?.own;
    $('#ratingLabel').textContent='Classement '+(fast?'blitz':'rapide');
    $('#homeRating').textContent=values.at(-1)??'—';
    $('#homeDelta').textContent=values.length?(delta>0?'+':'')+delta+' sur '+values.length+' partie'+(values.length===1?'':'s'):'';
    const min=Math.min(...values),max=Math.max(...values);
    const line=values.map((v,i)=>[i*300/Math.max(1,values.length-1),max===min?30:54-(v-min)*48/(max-min)]);
    $('#mini').style.visibility=line.length>1?'visible':'hidden';
    $('#mini polyline').setAttribute('points',line.join(' '));
    $('#mini path').setAttribute('d',line.length?'M0 60 L'+line.join(' ')+' L300 60Z':'');
    const points=games.reduce((sum,g)=>sum+(g.result==='Victoire'?1:g.result==='Nulle'?0.5:0),0);
    $('#homeScore').textContent=games.length?games.length+(games.length>1?' parties':' partie')+'  ·  '+(points*100/games.length).toLocaleString('fr-FR',{maximumFractionDigits:1})+' % des points':'Aucune partie disponible';
  }
  function recent(){
    const list=$('#recentGames');
    list.replaceChildren();
    for(const g of games.slice(0,4)) {
      const button=el(list,'button','','recent');
      const side=el(button,'span',g.side==='white'?'♙':'♟︎','pawn');
      side.setAttribute('aria-label',g.side==='white'?'Blancs':'Noirs');
      const info=el(button,'span','');
      el(info,'b',g.opponent);
      el(info,'span',[(g.date||'').slice(5,10).split('-').reverse().join('/'),g.opening?.split(':')[0]].filter(Boolean).join(' · '));
      el(button,'span',g.result,'outcome '+(g.result==='Victoire'?'won':g.result==='Défaite'?'lost':'drawn'));
      el(button,'span','›','chevron');
      button.disabled=!g.pgn&&!g.moves?.length;
      button.onclick=()=>open(g,button);
    }
    if(!games.length) el(list,'a','Vérifier l’import des parties →','empty').href='#reglages';
  }
  function priorities(){
    const list=$('#tasks');
    list.replaceChildren();
    if(!$('#week').hidden) for(const [i,task] of [...document.querySelectorAll('#week .task')].entries()) {
      const button=el(list,'button','','shortcut');
      el(button,'span','0'+(i+1),'taskIndex');
      const info=el(button,'span','');
      el(info,'b',task.querySelector('h3').textContent);
      el(info,'span',task.querySelector('small').textContent.split('/').slice(1).join('/').trim());
      el(button,'span','›','chevron');
      button.onclick=()=>{
        location.hash='week';
        requestAnimationFrame(()=>{
          const card=document.querySelectorAll('#week .task')[i];
          card?.scrollIntoView({block:'center'});
          card?.querySelector('button,a')?.focus({preventScroll:true});
        });
      };
    }
    $('.priorities .tileHead a').hidden=!list.children.length;
    if(!list.children.length) {
      if(games.some(g=>g.moves?.length&&!reviewed.has(g.id))) el(list,'a','Préparer mes priorités avec Stockfish →','empty').href='#batch';
      else el(list,'a',games.length?'Retrouver mon bilan →':'Vérifier la synchronisation →','empty').href=games.length?'#bilan':'#reglages';
    }
  }
  function observe(selector,fn){
    const node=$(selector);
    new MutationObserver(fn).observe(node,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled','data-running','data-loaded']});
  }
  observe('#training',focus);
  observe('#week',priorities);
  observe('#tactics',()=>{$('#noTactics').hidden=!$('#tactics').hidden;});
  observe('#batch',()=>{
    coverage();
    $('#running').hidden=!$('#batch').dataset.running;
    $('#running').textContent='Stockfish · '+$('#batch span').textContent+' →';
  });
  const syncState=()=>{
    const problem=/impossible|incomplet|indisponible|interrompue|dépassé|HTTP|limite|en attente ·|hors connexion|illisible/i.test($('#feedback').textContent+' '+$('#sharedStatus').textContent+' '+$('#syncStatus').textContent);
    $('#settingsLink').classList.toggle('notice',problem);
    $('#settingsLink').setAttribute('aria-label',problem?'Réglages · Synchronisation à vérifier':'Réglages et synchronisation');
  };
  observe('#updates',syncState);
  observe('#syncStatus',syncState);
  $('#filtersButton').onclick=()=>{
    const box=$('#filters');
    box.hidden=!box.hidden;
    $('#filtersButton').setAttribute('aria-expanded',String(!box.hidden));
  };
  function coverage(){
    const n=games.filter(g=>g.moves?.length&&!reviewed.has(g.id)).length;
    $('#batchCount').textContent=n?n+' à analyser':games.length?'À jour':'';
    $('#analysisTools').hidden=!n && !$('#batch').dataset.running;
    const link=$('#noTactics a');
    link.href=n?'#batch':'#parties';
    link.textContent=n?'Analyser les parties':'Voir mes parties';
  }
  return {
    showWorkspace,coverage,
    render(rows,ids,review) {
      games=rows;reviewed=ids;open=review;
      $('#noReport').hidden=$('#noOpenings').hidden=!!rows.length;
      $('#noTactics').hidden=!$('#tactics').hidden;
      focus();snapshot();recent();priorities();coverage();
    }
  };
})();
