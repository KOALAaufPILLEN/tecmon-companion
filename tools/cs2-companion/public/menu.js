/* Sechs Bereiche (MENU_AREAS). Bestehende Karten verschieben, nie kopieren: IDs, Eingaben und Listener bleiben erhalten. */
window.TecMonCockpit=function(document){
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  /* MENU_AREAS: sechs feste Bereiche in fester Reihenfolge, gleich im Schnellmenü (BuildQuick in TecMon.cs), im
     Linksklick-Fenster (klein/groß) und auf der Companion-Seite im Browser. Dritter Wert true = nur in „Erweitert“,
     steht dann immer am Ende des Bereichs. Kartennamen sind feste Namen, der Zustand steht rechts im Kopf.
     Vierter Wert 'auch' = zweiter Zugang zu einer Karte, die woanders zu Hause ist (Nutzerwunsch 05.12.2026): die Karte
     wandert beim Aufklappen hierher und beim Aufklappen ihres Zuhauses zurück, wird also nie kopiert. */
  const groups=[
    ['start','Start',[['.connection-summary','Verbindung zur Webseite'],['.activity-summary','Aktueller Auftrag'],['[data-panel="updates"]','Updates & Werkzeuge']]],
    ['games','Spiele',[['#cs2-fadenkreuz','CS2-Fadenkreuz'],['#rundentipps','Rundentipps'],['#chat','Chat-Übersetzer'],['#chat-overlay-card','Chat-Overlay',false,'auch'],['#stats-backlog','Stats nach dem Spielen'],['#quiz','Quiz'],['#dota-tipps','Dota-2-Tipps'],['#wardogs','Scoreboard-Foto'],['#games','Spiel-Pakete'],['#cfgs','Fertige Configs',true]]],
    ['videos','Videos',[['#auto-highlights','Highlight-Video nach dem Match'],['#clips','Clip-Puffer'],['#videos','Letzte Videos'],['#skin-tausch','Skins & Agenten für Videos',true],['[data-panel="setup"]','Aufnahme-Setup',true],['[data-panel="jobs"]','Aufträge & Szenen',true],['[data-panel="demos"]','Demos herunterladen',true]]],
    ['overlays','Overlays',[['#fadenkreuz','Fadenkreuz'],['#chat-overlay-card','Chat-Overlay']]],
    ['tecmon','TecMon',[['#tecmon-gestalten','TecMon gestalten'],['#tecmon-sprechblase','Sprechblase & Größe'],['#chat-fenster','Chat-Fenster & Sprechblase'],['#tecmon','Level und Persönlichkeit'],['#spiele','Minispiele']]],
    ['settings','Einstellungen',[['#figur','Figur, Ansicht und Autostart']]]
  ];
  const gameNames={cs2:'Counter-Strike 2',dota2:'Dota 2',wardogs:'Wardogs',other:'Weitere Pakete'};
  const gameCards={'cs2-fadenkreuz':'cs2','rundentipps':'cs2','stats-backlog':'cs2',chat:'cs2','chat-overlay-card':'cs2',quiz:'cs2',cfgs:'cs2','dota-tipps':'dota2',wardogs:'wardogs'};
  /* Bereiche mit spielspezifischer Liste: Spiele (alle Karten je Spiel) und Overlays (erst „Für alle Spiele“, dann je Spiel). */
  const pickerPages={games:Object.keys(gameNames),overlays:['cs2','dota2','wardogs']};
  let current='start',game='cs2';
  /* Alte gespeicherte Seiten und Sprünge auf die neuen Bereiche abbilden. */
  const legacy={buddy:'tecmon',record:'videos',stats:'videos',overlay:'overlays',gallery:'videos',system:'start'};
  try{const saved=JSON.parse(localStorage.getItem('tecmon-cockpit')||'{}');const page=legacy[saved.page]||saved.page;if(groups.some(g=>g[0]===page))current=page;if(Object.hasOwn(gameNames,saved.game))game=saved.game;}catch{}
  const shell=make('div','','companion-cockpit'),nav=make('nav','','cockpit-nav'),content=make('div','','cockpit-content');nav.setAttribute('aria-label','Companion-Bereiche');shell.append(nav,content);
  document.querySelector('.minimal-hero').after(shell);
  const pages=new Map(),buttons=new Map(),states=[],homes=new Map();
  function save(){try{localStorage.setItem('tecmon-cockpit',JSON.stringify({page:current,game}));}catch{}}
  function syncDividers(){
    for(const page of content.querySelectorAll('[data-menu-page]')){
      const divider=page.querySelector(':scope>.cockpit-divider');if(!divider)continue;
      const visible=[...page.querySelectorAll(':scope>.cockpit-fold[data-expert]')].some(fold=>!fold.hidden&&[...fold.children].some(card=>card.tagName!=='SUMMARY'&&!card.hidden));
      if(divider.hidden===visible)divider.hidden=!visible;
    }
  }
  function filterGames(){
    for(const n of content.querySelectorAll('[data-menu-game]'))n.hidden=n.dataset.menuGame!==game;
    for(const row of document.querySelectorAll('#game-library [data-package]'))row.hidden=game==='other'?Object.hasOwn(gameCards,row.dataset.package)||['cs2','dota2','wardogs'].includes(row.dataset.package):row.dataset.package!==game;
    for(const b of content.querySelectorAll('[data-pick-game]'))b.setAttribute('aria-pressed',String(b.dataset.pickGame===game));
    for(const empty of content.querySelectorAll('[data-menu-empty]')){const page=empty.closest('[data-menu-page]');empty.hidden=[...page.querySelectorAll(':scope>.cockpit-fold[data-menu-game]')].some(f=>!f.hidden);empty.textContent=`Für ${gameNames[game]} gibt es noch keine eigenen Overlays. Die Overlays oben gelten für alle Spiele.`;}
    syncDividers();syncDoors();
  }
  function select(page){page=legacy[page]||page;if(!pages.has(page))return;current=page;for(const [key,node] of pages)node.hidden=key!==page;for(const [key,node] of buttons)node.setAttribute('aria-current',key===page?'page':'false');save();}
  /* Zweiter Zugang: Karte in den aufgeklappten Zugang holen, ohne IDs, Eingaben oder Listener anzufassen. */
  function moveCard(card,fold){if(!card||!fold||card.parentElement===fold)return;const from=card.parentElement;if(from&&from.matches('details'))from.open=false;fold.append(card);}
  const doors=[];
  /* Beide Zugänge folgen der Verfügbarkeit der Karte (etwa ohne CS2-Paket), egal wo die Karte gerade liegt. */
  function syncDoors(){for(const [card,fold] of doors){const off=card.hidden;if(fold.hasAttribute('data-unavailable')!==off)fold.toggleAttribute('data-unavailable',off);}}
  function reveal(node){
    for(const [card,home] of homes)if(card.contains(node))moveCard(card,home);
    const page=node.closest('[data-menu-page]');if(page)select(page.dataset.menuPage);
    const owned=node.closest('[data-menu-game]');if(owned){game=owned.dataset.menuGame;filterGames();save();}
    for(let d=node.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;
  }
  function gamePicker(key){
    const picker=make('div','','cockpit-game-picker');picker.setAttribute('role','group');picker.setAttribute('aria-label','Spiel wählen');
    for(const id of pickerPages[key]){const b=make('button',gameNames[id]);b.type='button';b.dataset.pickGame=id;b.addEventListener('click',()=>{game=id;filterGames();save();});picker.append(b);}
    return picker;
  }
  for(const [key,label,cards] of groups){
    const page=make('section','','cockpit-page');page.dataset.menuPage=key;page.id='companion-page-'+key;page.setAttribute('aria-labelledby',page.id+'-title');
    const title=make('h2',label);title.id=page.id+'-title';page.append(title);
    const button=make('button',label);button.type='button';button.setAttribute('aria-controls',page.id);button.addEventListener('click',()=>select(key));nav.append(button);buttons.set(key,button);pages.set(key,page);content.append(page);
    if(key==='games'){
      page.append(gamePicker(key));
    }
    if(key==='overlays')page.append(make('p','Für alle Spiele','cockpit-subhead'));
    let divider=null,picked=key==='games';
    for(const [selector,label,expert,also] of cards){
      const card=document.querySelector(selector);if(!card)continue;
      if(!picked&&pickerPages[key]&&gameCards[card.id]){picked=true;page.append(make('p','Je Spiel','cockpit-subhead'),gamePicker(key));}
      if(expert&&!divider){divider=make('p','Für Fortgeschrittene','cockpit-divider');divider.dataset.expert='';page.append(divider);}
      const wrapper=make('details','','card-fold cockpit-fold'),summary=make('summary'),name=make('span',label,'fold-name'),state=make('span','','fold-state');
      summary.append(name,state);wrapper.append(summary);wrapper.dataset.fold='card-'+(card.id||key+'-'+page.children.length);
      if(expert){wrapper.dataset.expert='';card.dataset.expert='';}
      if(gameCards[card.id])wrapper.dataset.menuGame=gameCards[card.id];
      if(card.matches('.tab-panel')){card.hidden=false;card.classList.add('cockpit-legacy-panel');}
      wrapper.addEventListener('toggle',()=>{if(wrapper.open)for(const sibling of page.querySelectorAll(':scope>.cockpit-fold'))if(sibling!==wrapper)sibling.open=false;});
      if(also){
        wrapper.dataset.fold='card-'+card.id+'-'+key;wrapper.dataset.also=card.id;page.append(wrapper);states.push([card,state]);doors.push([card,wrapper]);
        summary.addEventListener('click',()=>{if(!wrapper.open)moveCard(card,wrapper);});continue;
      }
      wrapper.append(card);page.append(wrapper);states.push([card,state]);homes.set(card,wrapper);if(groups.some(g=>g[2].some(c=>c[0]===selector&&c[3])))doors.push([card,wrapper]);
      summary.addEventListener('click',()=>{if(!wrapper.open)moveCard(card,wrapper);});
    }
    if(key==='overlays'){const empty=make('p','','cockpit-empty muted');empty.dataset.menuEmpty='';empty.setAttribute('aria-live','polite');page.append(empty);}
  }
  /* Zustand statt Titel: die erste Kartenüberschrift (von app.js laufend gesetzt) wird kurz rechts im Kopf gezeigt. */
  function shortState(text){
    const t=(text||'').trim();
    if(/(ist|sind) aus$|: aus$|^Noch nicht/.test(t))return 'aus';
    if(/(ist|sind) an$|: an$|^Eingeschaltet|läuft|^Live|liest mit|^Scoreboard-Foto an|^Chat-Übersetzer an/.test(t))return 'an';
    return /^Level \d|^Bereit|verbunden|^Verbindung|^Auftrag|^Download|^Aufnahme läuft|Update/i.test(t)&&t.length<=28?t:'';
  }
  function syncStates(){syncDividers();syncDoors();for(const [card,state] of states){const h=card.querySelector('h2');const v=shortState(h&&h.textContent);if(state.textContent===v)continue;state.textContent=v;state.dataset.on=String(v==='an');}}
  syncStates();
  try{new window.MutationObserver(syncStates).observe(content,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});}catch{}
  // Der alte Erweitert-Bereich ist in Start/Videos aufgegangen; alte Sprünge bleiben gültig.
  const advanced=document.getElementById('advanced-panel');if(advanced)advanced.hidden=true;
  const oldScroll=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(options){if(shell.contains(this))reveal(this);return oldScroll?.call(this,options);};
  const hash=()=>{let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}const node=document.getElementById(id);if(node)reveal(node);};
  window.addEventListener('hashchange',hash);
  window.companionMenu={filterGames,reveal,select,openAdvanced(name){const card=document.querySelector(`[data-panel="${['setup','jobs','demos','updates'].includes(name)?name:'updates'}"]`);if(card){card.hidden=false;reveal(card);card.scrollIntoView({behavior:'smooth'});}},status(state){const button=buttons.get('start');button.dataset.pending=String(!!state.bridge?.pending?.length);}};
  filterGames();select(current);hash();return window.companionMenu;
};
