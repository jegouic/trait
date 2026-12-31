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
  const pages=[...document.querySelectorAll('[data-page]')];
  const reports=[...document.querySelectorAll('[data-report]')];
  const aliases=new Map(Object.entries({
    bilan:'statistiques',trajectory:'progression',coach:'progression',monthly:'objectifs',
    repertoire:'ouvertures',training:'exercices',tactics:'motifs',batch:'parties'
  }));
  const positions=new Map();
  let active,current,back='accueil',fast=false,games=[],reviewed,open;
  function route(){
    if($('#workspace').hidden) return;
    const target=location.hash.slice(1);
    const report=reports.find(r=>r.dataset.report===target);
    const requested=report?'statistiques':aliases.get(target)||target;
    const sub=pages.find(v=>v.dataset.page===requested);
    const view=sub?.closest('[data-view]')||views.find(v=>v.dataset.view===requested)||views[0];
    const page=sub?.dataset.page||view.dataset.view;
    const next=report?target:target==='batch'?'batch':page;
    if(next==='parties'&&active==='statistiques') positions.delete('parties');
    if(current==='stats-ouvertures'&&next==='statistiques'&&$('#statReset').hidden===false){
      positions.delete('statistiques');
    }
    if(current && current!==next){
      positions.set(current,scrollY);
      if(next==='reglages') back=current;
    }
    active=view.dataset.view;
    current=next;
    const heading=view.querySelector('h1');
    const section=document.querySelector('.subnav a[href="#'+page+'"]');
    document.title=[section?.textContent,active==='accueil'?'Accueil':heading?.firstChild?.textContent.trim(),'Trait'].filter(Boolean).join(' · ');
    for(const node of views) node.hidden=node!==view;
    for(const node of pages) node.hidden=node!==sub;
    for(const node of reports) node.hidden=node!==report;
    $('#statDetail').hidden=!report;
    $('.statLayout').hidden=!!report;
    for(const a of document.querySelectorAll('#tabs a,#settingsLink,.subnav a')){
      const selected=a.closest('.subnav')?page:active;
      if(a.hash==='#'+selected) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    if(report){
      $('#detailTitle').textContent=$('.statLinks a[href="#'+target+'"] span').textContent;
    }
    for(const a of document.querySelectorAll('#speeds a')) a.hash=current;
    view.tabIndex=-1;
    view.focus({preventScroll:true});
    if(current==='batch'){
      $('#analysisTools').open=true;
      $('#analysisTools').scrollIntoView();
    }else scrollTo(0,positions.get(current)||0);
  }
  const topButton=$('#toTop');
  window.addEventListener('scroll',()=>{
    topButton.hidden=scrollY<innerHeight || $('#workspace').hidden;
  },{passive:true});
  topButton.onclick=()=>{
    scrollTo(0,0);
    views.find(v=>!v.hidden)?.focus({preventScroll:true});
  };
  window.addEventListener('hashchange',route);
  if('scrollRestoration' in history) history.scrollRestoration='manual';
  $('#returnView').onclick=()=>{location.hash=back;};
  for(const a of document.querySelectorAll('#tabs a,#homeLink,.subnav a,.statLinks a,.related,.snapshot')) a.onclick=e=>{
    if(a.hash==='#'+current && a.hash===location.hash){e.preventDefault();scrollTo(0,0);}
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
    $('#waitDeck').hidden=fast||!$('#training').hidden||$('#speeds').hidden;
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
      $('#focusInfo').textContent=due?'Reprends tes exercices du jour.':'Trouve le meilleur coup dans tes propres parties.';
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
    if(games.length) {
      const strip=el($('#homeScore'),'span','','resultStrip');
      for(const [result,cls] of [['Victoire','won'],['Nulle','drawn'],['Défaite','lost']]){
        const n=games.filter(g=>g.result===result).length;
        el(strip,'span',n+' '+result.toLowerCase()+(n>1?'s':''),cls);
      }
    }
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
    $('#emptyWeek').hidden=!$('#week').hidden;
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
    for(const id of ['feedback','sharedStatus','syncStatus']){
      const node=$('#'+id);
      node.classList.toggle('attention',/impossible|incomplet|indisponible|interrompue|dépassé|HTTP|limite|en attente ·|hors connexion|illisible/i.test(node.textContent));
    }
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
    $('#analysisTools').hidden=$('#batch').hidden;
    if(current==='batch'&&!$('#batch').hidden) $('#analysisTools').open=true;
    const link=$('#noTactics a');
    link.href=n?'#batch':'#parties';
    link.textContent=n?'Analyser les parties':'Voir mes parties';
  }
  return {
    showWorkspace,coverage,
    get active(){return active;},
    render(rows,ids,review) {
      games=rows;reviewed=ids;open=review;
      $('#noReport').hidden=$('#noOpenings').hidden=!!rows.length;
      $('#noTactics').hidden=!$('#tactics').hidden;
      focus();snapshot();recent();priorities();coverage();
    }
  };
})();
