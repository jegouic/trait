(() => {
  const bar=document.getElementById('installBar');
  const button=document.getElementById('installApp');
  const help=document.getElementById('installHelp');
  const status=document.getElementById('installState');
  const standalone=matchMedia('(display-mode: standalone)');
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  const android=/Android/.test(navigator.userAgent);
  let promptEvent, installed=false;

  function display() {
    bar.hidden=installed || standalone.matches || !!navigator.standalone;
  }
  function message(text) {
    help.textContent=text;
    help.hidden=!text;
    button.setAttribute('aria-expanded',String(!!text));
  }
  function instructions() {
    if(ios) return 'Ouvre cette page dans Safari. Touche Partager, puis Sur l’écran d’accueil et Ajouter.';
    if(android) return 'Ouvre cette page directement dans Chrome, hors navigation privée. Dans le menu ⋮, choisis Ajouter à l’écran d’accueil puis Installer. Si Trait est déjà installé, ouvre-le depuis tes applications.';
    return 'Dans Chrome ou Edge, utilise l’icône d’installation dans la barre d’adresse. Si elle est absente, vérifie que Trait n’est pas déjà installé et que tu utilises une fenêtre normale.';
  }

  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();
    promptEvent=event;
    if(!help.hidden) message('Installation disponible. Appuie à nouveau sur Installer Trait.');
    display();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true;
    promptEvent=null;
    display();
  });
  standalone.addEventListener?.('change',display);
  button.onclick=async()=>{
    if(!promptEvent) {
      message(help.hidden?instructions():'');
      return;
    }
    const event=promptEvent;
    promptEvent=null;
    message('');
    try {
      await event.prompt();
      const choice=await event.userChoice;
      if(choice.outcome==='accepted') message('Demande envoyée à ton navigateur.');
    } catch { message(instructions()); }
  };
  display();
  if(!('serviceWorker' in navigator)) {
    status.textContent='Mode hors ligne indisponible';
    return;
  }
  status.textContent='Préparation hors ligne…';
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(registration=>{
    const worker=registration.installing;
    worker?.addEventListener('statechange',()=>{
      if(worker.state==='redundant' && !registration.active) status.textContent='Hors ligne indisponible · Recharge avec Internet';
    });
    return navigator.serviceWorker.ready;
  }).then(()=>{
    status.textContent='Prêt hors connexion';
  }).catch(()=>{status.textContent='Mode hors ligne indisponible';});
})();
