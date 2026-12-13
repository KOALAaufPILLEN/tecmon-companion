/* Sechs Bereiche (MENU_AREAS, „Übersetzer“ seit 13.12.2026, „Videos“ seit 13.12.2026 je Spiel unter Spiele). Bestehende Karten verschieben, nie kopieren: IDs, Eingaben und Listener bleiben erhalten. */
window.TecMonCockpit=function(document){
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  /* MENU_AREAS: sechs feste Bereiche in fester Reihenfolge, gleich im Schnellmenü (BuildQuick in TecMon.cs), im
     Linksklick-Fenster und auf der Companion-Seite im Browser. Dritter Wert true = nur in „Erweitert“,
     steht dann immer am Ende des Bereichs. Kartennamen sind feste Namen, der Zustand steht rechts im Kopf.
     Vierter Wert 'auch' = zweiter Zugang zu einer Karte, die woanders zu Hause ist (Nutzerwunsch 05.12.2026): die Karte
     wandert beim Aufklappen hierher und beim Aufklappen ihres Zuhauses zurück, wird also nie kopiert.
     „Anpassen“ (Nutzerwunsch 08.12.2026, ersetzt „Overlays“) bündelt alles, was das Aussehen bestimmt. */
  const groups=[
    ['start','Start',[['.connection-summary','Verbindung zur Webseite'],['.activity-summary','Aktueller Auftrag']]],
    ['games','Spiele',[['#clips','Clip-Puffer'],['#games','Spiel-Pakete'],['#rundentipps','Rundentipps'],['#chat','CS2-Chat-Übersetzer'],['#cs2-recoil','Recoil nachzeichnen'],['#cs2-fadenkreuz','CS2-Fadenkreuz'],['#dota-tipps','Dota-2-Tipps'],['#stats-backlog','Stats nach dem Spielen'],['#auto-highlights','Highlight-Video nach dem Match'],['#videos','Letzte Videos'],['#dota-videos','Clips und Replays'],['#deadlock-videos','Clips und Replays'],['#quiz','CS2-Quiz'],['#skin-tausch','Skins & Agenten für Videos',true],['[data-panel="setup"]','Aufnahme-Setup',true],['[data-panel="jobs"]','Aufträge & Szenen',true],['[data-panel="demos"]','Demos herunterladen',true],['#cfgs','Fertige Configs',true]]],
    ['translator','Übersetzer',[['#screen-chat','Chat aller Spiele'],['#chat','CS2-Chat-Übersetzer',false,'auch'],['#local-translators','Bergamot und Gemma'],['#chat-overlay-card','Chat-Overlay'],['#chat-fenster','Chat-Fenster & Sprechblase']]],
    ['customize','Anpassen',[['#tecmon-gestalten','TecMon gestalten'],['#tecmon-sprechblase','Sprechblase & Größe'],['#fadenkreuz','Fadenkreuz-Overlay'],['#cs2-fadenkreuz','CS2-Fadenkreuz',false,'auch']]],
    ['tecmon','TecMon',[['#tecmon','Level und Persönlichkeit'],['#spiele','Minispiele'],['#quiz','CS2-Quiz',false,'auch']]],
    ['settings','Einstellungen',[['#figur','Figur, Ansicht und Autostart'],['[data-panel="updates"]','Updates & Werkzeuge']]]
  ];
  /* Hover-Untermenü (Nutzerwunsch 08.12.2026, wie die Spieleauswahl der Webseite): je Bereich Gruppen mit Einträgen.
     Ein Eintrag öffnet genau diese Karte im Bereich; bei Spiele wählt er zugleich das Spiel. Kurzer Hinweis je Eintrag. */
  const hints={'.connection-summary':'Webseite und Browser-Add-on','.activity-summary':'Was gerade läuft','[data-panel="updates"]':'Companion, HLAE und FFmpeg',
    '#rundentipps':'Tipps in der Kaufzeit','#cs2-recoil':'Spraymuster zum Üben','#cs2-fadenkreuz':'Fadenkreuz im Spiel','#chat':'Liest die CS2-Konsole mit','#local-translators':'Schnell (Bergamot) oder Genau (Gemma)','#screen-chat':'Chatbereich markieren und übersetzen','#chat-overlay-card':'Übersetzung über dem Chat',
    '#stats-backlog':'Offene Matches auswerten','#dota-videos':'Clips mit Dota-2-Branding','#deadlock-videos':'Clips mit Deadlock-Branding','#quiz':'CS2-Wissen testen','#dota-tipps':'Tipps in Pausen','#games':'Installieren und entfernen','#cfgs':'Configs der Profis',
    '#auto-highlights':'Nach jedem Match fragen','#clips':'Letzte Sekunden sichern','#videos':'Fertige Videos','#skin-tausch':'Skins im Video tauschen','[data-panel="setup"]':'Aufnahmequalität','[data-panel="jobs"]':'Aufträge der Webseite','[data-panel="demos"]':'Demos von Valve',
    '#tecmon-gestalten':'Farben, Skins und Augen','#tecmon-sprechblase':'Form, Farbe und Größe','#fadenkreuz':'Eigenes Fadenkreuz für alle Spiele','#chat-fenster':'Verschiebbares Chat-Fenster',
    '#tecmon':'Level, Werte und Ton','#spiele':'Kleine Spiele mit TecMon','#figur':'Bewegung, Ansicht, Autostart'};
  const sets={
    start:[['Überblick',['.connection-summary','.activity-summary']]],
    games:[['Für alle Spiele',['#clips','#games']],['Dota 2 · ALPHA',['#dota-tipps','#dota-videos'],'dota2'],['Deadlock · ALPHA',['#deadlock-videos'],'deadlock'],['Counter-Strike 2',['#rundentipps','#chat','#cs2-recoil','#cs2-fadenkreuz','#stats-backlog','#auto-highlights','#videos','#quiz','#skin-tausch','[data-panel="setup"]','[data-panel="jobs"]','[data-panel="demos"]','#cfgs'],'cs2']],
    translator:[['Direkt im Spiel übersetzen',['#screen-chat','#chat']],['Lokale Übersetzer',['#local-translators']],['Anzeige',['#chat-overlay-card','#chat-fenster']]],
    customize:[['TecMon',['#tecmon-gestalten','#tecmon-sprechblase']],['Fadenkreuz',['#fadenkreuz','#cs2-fadenkreuz']]],
    tecmon:[['Begleiter',['#tecmon','#spiele','#quiz']]],
    settings:[['Programm',['#figur','[data-panel="updates"]']]]
  };
  const gameNames={cs2:'Counter-Strike 2',dota2:'Dota 2',deadlock:'Deadlock'};
  /* ALPHA (Nutzerwunsch 13.12.2026): Spiele mit wenig Companion-Funktionen tragen das Schild am Spielnamen. */
  const alphaGames=new Set(['dota2','deadlock']),noPackage=new Set(['deadlock']);
  const gameCards={'cs2-recoil':'cs2','cs2-fadenkreuz':'cs2','rundentipps':'cs2','stats-backlog':'cs2',chat:'cs2',cfgs:'cs2','auto-highlights':'cs2',quiz:'cs2','skin-tausch':'cs2',videos:'cs2','panel-setup':'cs2','panel-jobs':'cs2','panel-demos':'cs2','dota-tipps':'dota2','dota-videos':'dota2','deadlock-videos':'deadlock',wardogs:'wardogs'};
  /* Zwischenüberschriften je Bereich (Nutzerentscheid 13.12.2026, nach PC-Test): Spiele erst „Für alle Spiele“, dann die
     Spielauswahl und je Spiel „Im Spiel“, „Nach dem Spiel“, „Einrichten“; Übersetzer „Einrichten“ und „Anzeige“.
     Eine Überschrift verschwindet, wenn darunter für das gewählte Spiel nichts sichtbar bleibt. */
  const heads={games:{'#clips':'Für alle Spiele','#rundentipps':'Im Spiel','#stats-backlog':'Nach dem Spiel','#auto-highlights':'Videos','#quiz':'Extras'},
    translator:{'#screen-chat':'Direkt im Spiel übersetzen','#local-translators':'Lokale Übersetzer','#chat-overlay-card':'Anzeige'}};
  /* Nur Spiele hat eine Spielauswahl; „Anpassen“ zeigt Gestaltung für alle Spiele, CS2-Eigenes folgt dem CS2-Paket. */
  const pickerPages={games:Object.keys(gameNames)};
  /* Spiele (Nutzerwunsch 13.12.2026): erst nur Kacheln mit Icon und Name, die Optionen eines Spiels erst nach Klick. */
  let current='start',game='';
  /* Alte gespeicherte Seiten und Sprünge auf die neuen Bereiche abbilden. */
  /* Seit 13.12.2026 kein eigener Bereich Videos mehr: Videos stehen je Spiel unter Spiele. */
  const legacy={buddy:'tecmon',record:'games',stats:'games',overlay:'customize',overlays:'customize',gallery:'games',videos:'games',system:'start'};
  try{const saved=JSON.parse(localStorage.getItem('tecmon-cockpit')||'{}');const page=legacy[saved.page]||saved.page;if(groups.some(g=>g[0]===page)||page==='favorites')current=page;}catch{}
  const shell=make('div','','companion-cockpit'),nav=make('nav','','cockpit-nav'),content=make('div','','cockpit-content');nav.setAttribute('aria-label','Companion-Bereiche');shell.append(content);
  document.querySelector('.minimal-hero').after(shell);
  /* Feste Leiste oben (Nutzerwunsch 13.12.2026, wie die Navigation einer Webseite): Logo links, die Bereiche daneben,
     rechts Erweitert. Bleibt beim Scrollen stehen (position: sticky), Untermenüs klappen nach unten auf. */
  const topbar=make('div','','cockpit-topbar'),brand=make('a','','cockpit-brand');brand.href='#';brand.setAttribute('aria-label','TecMon · zur Startseite des Menüs');
  const logo=make('img');logo.src='/logo.webp';logo.alt='';logo.width=30;logo.height=30;brand.append(logo,make('span','TecMon','cockpit-brand-name'));
  brand.addEventListener('click',e=>{e.preventDefault();select('start');closeFlyouts();});
  topbar.append(brand,nav);const actions=document.querySelector('main>header .header-actions');if(actions)topbar.append(actions);
  (document.querySelector('main')||shell.parentElement).prepend(topbar);
  // Höhe der Leiste als --topbar-h: Abstand für Sprungziele und stehende Vorschauen, auch wenn die Leiste umbricht.
  const topbarHeight=()=>document.documentElement.style.setProperty('--topbar-h',Math.ceil(topbar.getBoundingClientRect().height)+'px');
  topbarHeight();if(typeof ResizeObserver==='function')new ResizeObserver(topbarHeight).observe(topbar);else window.addEventListener('resize',topbarHeight);
  const pages=new Map(),buttons=new Map(),states=[],homes=new Map(),flyouts=new Map(),entries=[];let pendingOpen=0;
  const folds=new Map();// key + selector → Klappkarte in diesem Bereich
  const foldCards=new Map();// Klappzeile → ihre Karte, auch wenn die Karte gerade im anderen Zugang liegt
  /* Eine Klappzeile zählt als sichtbar, wenn sie selbst und ihre Karte sichtbar sind, egal wo die Karte gerade liegt
     (Menüprüfung 13.12.2026: nach dem Öffnen über die Favoriten verschwand sonst „Für alle Spiele“). */
  const foldShown=fold=>{const card=foldCards.get(fold);return !fold.hidden&&!fold.hasAttribute('data-unavailable')&&!!card&&!card.hidden;};
  function save(){try{localStorage.setItem('tecmon-cockpit',JSON.stringify({page:current,game}));}catch{}}
  function syncDividers(){
    for(const head of content.querySelectorAll('.cockpit-subhead')){
      let visible=false;
      for(let n=head.nextElementSibling;n&&!n.classList.contains('cockpit-subhead');n=n.nextElementSibling)
        if(n.classList.contains('cockpit-fold')&&foldShown(n)){visible=true;break;}
      if(head.hidden===visible)head.hidden=!visible;
    }
    for(const page of content.querySelectorAll('[data-menu-page]')){
      const divider=page.querySelector(':scope>.cockpit-divider');if(!divider)continue;
      const visible=[...page.querySelectorAll(':scope>.cockpit-fold[data-expert]')].some(foldShown);
      if(divider.hidden===visible)divider.hidden=!visible;
    }
    /* Leerer Spiel-Reiter (PC-Test 13.12.2026): ohne installiertes Paket statt leerer Seite ein Weg zu den Spiel-Paketen. */
    for(const note of content.querySelectorAll('.cockpit-game-empty')){
      const page=note.closest('[data-menu-page]');
      /* Nur Karten eines Spiel-Pakets zählen (Videos-Karten stehen auch ohne Paket); Deadlock hat noch kein Paket. */
      const visible=!game||noPackage.has(game)||(!!page&&[...page.querySelectorAll(':scope>.cockpit-fold[data-menu-game]')].some(f=>f.dataset.menuGame===game&&foldShown(f)&&/-only\b/.test(foldCards.get(f)?.className||'')));
      if(note.hidden===visible)continue;note.hidden=visible;
    }
  }
  function filterGames(){
    for(const n of content.querySelectorAll('[data-menu-game]'))n.hidden=n.dataset.menuGame!==game;
    for(const b of content.querySelectorAll('[data-pick-game]'))b.setAttribute('aria-pressed',String(b.dataset.pickGame===game));
    for(const n of content.querySelectorAll('.cockpit-game-hint'))n.hidden=!!game;
    for(const set of nav.querySelectorAll('.cockpit-set[data-menu-game]'))set.toggleAttribute('data-current',set.dataset.menuGame===game);
    syncDividers();syncDoors();syncEntries();
  }
  function select(page){page=legacy[page]||page;if(!pages.has(page))return;current=page;for(const [key,node] of pages)node.hidden=key!==page;for(const [key,node] of buttons)node.setAttribute('aria-current',key===page?'page':'false');if(typeof favButton!=='undefined')favButton.setAttribute('aria-pressed',String(page==='favorites'));save();}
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
    for(const id of pickerPages[key]){
      const b=make('button','','cockpit-game-tile'),icon=make('img');icon.src='/game-icons/'+id+'.svg';icon.alt='';icon.width=44;icon.height=44;
      b.append(icon,make('span',gameNames[id],'cockpit-game-name'));if(alphaGames.has(id))b.append(make('span','ALPHA','cockpit-alpha'));
      /* Klick zeigt die Optionen dieses Spiels, zweiter Klick klappt sie wieder zu. */
      b.type='button';b.dataset.pickGame=id;b.addEventListener('click',()=>{game=game===id?'':id;filterGames();save();});picker.append(b);
    }
    picker.append(make('p','Spiel anklicken, um seine Optionen zu sehen.','cockpit-game-hint muted'));
    return picker;
  }
  function gameEmpty(){
    const note=make('div','','cockpit-game-empty');note.hidden=true;
    const text=make('p','Für dieses Spiel ist noch kein Paket installiert. Installieren kannst du es unter „Für alle Spiele“ › Spiel-Pakete.');
    const go=make('button','Zu den Spiel-Paketen');go.type='button';go.addEventListener('click',()=>{const n=document.getElementById('games');if(n)reveal(n);});
    note.append(text,go);return note;
  }
  /* Favoriten (Nutzerwunsch 13.12.2026, ersetzt die schmale Ansicht): Karten mit dem Stern markieren, der Stern oben
     zeigt nur sie. Gemerkt je Karte (nicht je Zugang), Reihenfolge des Markierens. Gespeichert lokal: im Dienst
     (desktop.json, über app.js) und zusätzlich im Browser, damit Fenster und Browser dieselbe Liste haben. */
  const cardKey=card=>card.id||(card.dataset.panel?'panel-'+card.dataset.panel:'');
  const known=new Map();
  for(const [area,areaLabel,cards] of groups)for(const [selector,label,expert] of cards){const card=document.querySelector(selector);const k=card&&cardKey(card);if(k&&/^[a-z0-9-]{1,40}$/.test(k)&&!known.has(k))known.set(k,{card,label,expert:!!expert,area,areaLabel,hint:hints[selector]||''});}
  let favorites=[];
  try{favorites=JSON.parse(localStorage.getItem('tecmon-favorites')||'[]').filter(k=>known.has(k));}catch{favorites=[];}
  const isFav=card=>favorites.includes(cardKey(card));
  const favNodes=[];// [card, node, kind]
  function favStar(card){
    if(!known.has(cardKey(card)))return make('span','','cockpit-star-gap');// Karte ohne feste Kennung: kein toter Stern
    const b=make('button','','cockpit-star');b.type='button';b.dataset.card=cardKey(card);
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleFavorite(card);});favNodes.push([card,b,'star']);return b;
  }
  function syncStars(){
    for(const [card,node,kind] of favNodes){
      const on=isFav(card);
      if(kind==='mark'){if(node.hidden===on)node.hidden=!on;continue;}
      const label=on?'★':'☆';
      if(node.textContent!==label)node.textContent=label;
      node.setAttribute('aria-pressed',String(on));node.title=on?'Aus den Favoriten nehmen':'Zu den Favoriten';node.setAttribute('aria-label',(on?'Aus den Favoriten nehmen: ':'Zu den Favoriten: ')+(known.get(cardKey(card))?.label||card.closest('details')?.querySelector(':scope>summary')?.textContent?.replace(/[★☆]/g,'').trim()||card.querySelector('h2,h3')?.textContent?.trim()||'Option'));
    }
  }
  function toggleFavorite(card){
    const k=cardKey(card);if(!known.has(k))return;
    favorites=isFav(card)?favorites.filter(x=>x!==k):[...favorites,k];
    try{localStorage.setItem('tecmon-favorites',JSON.stringify(favorites));}catch{}
    try{window.companionMenu?.onFavorites?.(favorites.slice());}catch{}
    renderFavorites();
  }
  for(const [key,label,cards] of groups){
    const page=make('section','','cockpit-page');page.dataset.menuPage=key;page.id='companion-page-'+key;page.setAttribute('aria-labelledby',page.id+'-title');
    const title=make('h2',label);title.id=page.id+'-title';page.append(title);
    const box=make('div','','cockpit-area'),button=make('button',label,'cockpit-area-btn');button.type='button';button.setAttribute('aria-controls',page.id);button.addEventListener('click',()=>{
      /* Ohne Maus-Hover (Touch, schmales Fenster): erster Tipp öffnet den Bereich, zweiter Tipp sein Untermenü. */
      const f=flyouts.get(key);if(!canHover()&&current===key&&f){if(f.fly.hidden)openFlyout(key);else closeFlyout(key);return;}
      select(key);closeFlyouts();});
    box.append(button);nav.append(box);buttons.set(key,button);pages.set(key,page);content.append(page);
    const picker=pickerPages[key]?gamePicker(key):null,pageHeads=heads[key]||{};
    if(picker&&!pageHeads[cards[0][0]])page.append(picker,gameEmpty());
    let divider=null,headCount=0;
    for(const [selector,label,expert,also] of cards){
      const card=document.querySelector(selector);if(!card)continue;
      if(pageHeads[selector]){if(picker&&headCount===1)page.append(picker,gameEmpty());headCount++;page.append(make('p',pageHeads[selector],'cockpit-subhead'));}
      if(expert&&!divider){divider=make('p','Für Fortgeschrittene','cockpit-divider');divider.dataset.expert='';page.append(divider);}
      const wrapper=make('details','','card-fold cockpit-fold'),summary=make('summary'),name=make('span',label,'fold-name'),state=make('span','','fold-state');
      summary.append(name,favStar(card),state);wrapper.append(summary);wrapper.dataset.fold='card-'+(card.id||key+'-'+page.children.length);
      if(expert){wrapper.dataset.expert='';if(!also)card.dataset.expert='';}
      if(pickerPages[key]&&gameCards[cardKey(card)])wrapper.dataset.menuGame=gameCards[cardKey(card)];
      if(card.matches('.tab-panel')){card.hidden=false;card.classList.add('cockpit-legacy-panel');}
      wrapper.addEventListener('toggle',()=>{if(wrapper.open)for(const sibling of page.querySelectorAll(':scope>.cockpit-fold'))if(sibling!==wrapper)sibling.open=false;});
      folds.set(key+' '+selector,{card,fold:wrapper,label,expert:!!expert});foldCards.set(wrapper,card);
      if(also){
        wrapper.dataset.fold='card-'+card.id+'-'+key;wrapper.dataset.also=card.id;page.append(wrapper);states.push([card,state]);doors.push([card,wrapper]);
        summary.addEventListener('click',()=>{if(!wrapper.open)moveCard(card,wrapper);});continue;
      }
      wrapper.append(card);page.append(wrapper);states.push([card,state]);homes.set(card,wrapper);if(groups.some(g=>g[2].some(c=>c[0]===selector&&c[3])))doors.push([card,wrapper]);
      summary.addEventListener('click',()=>{if(!wrapper.open)moveCard(card,wrapper);});
    }
  }
  const favPage=make('section','','cockpit-page cockpit-favorites');favPage.dataset.menuPage='favorites';favPage.id='companion-page-favorites';favPage.setAttribute('aria-labelledby',favPage.id+'-title');
  const favTitle=make('h2','★ Favoriten');favTitle.id=favPage.id+'-title';
  const favEmpty=make('p','Noch keine Favoriten. Tippe auf den Stern ☆ neben „an“/„aus“ einer Option oder im Untermenü. Der Stern oben wechselt zurück zum ganzen Menü.','cockpit-fav-empty');
  const favLead=make('p','Deine markierten Optionen, nach Bereichen sortiert. Der Stern ☆/★ in jeder Zeile nimmt sie wieder heraus.','cockpit-fav-lead');
  favPage.append(favTitle,favLead,favEmpty);content.append(favPage);pages.set('favorites',favPage);
  let favFolds=[],favHeads=[];
  function renderFavorites(){
    for(const [card,fold,state] of favFolds){if(card.parentElement===fold)moveCard(card,homes.get(card));fold.remove();foldCards.delete(fold);const i=states.findIndex(s=>s[1]===state);if(i>=0)states.splice(i,1);const d=doors.findIndex(x=>x[1]===fold);if(d>=0)doors.splice(d,1);}
    favFolds=[];for(const h of favHeads)h.remove();favHeads=[];
    /* Nutzerwunsch 13.12.2026: Favoriten nach Bereich gruppiert (Reihenfolge wie die Bereichsleiste), mit kurzem Hinweis je Option. */
    const order=groups.map(g=>g[0]);
    const sorted=favorites.filter(k=>known.has(k)).sort((a,b)=>order.indexOf(known.get(a).area)-order.indexOf(known.get(b).area));
    let lastArea='';
    for(const k of sorted){
      const info=known.get(k);const card=info.card;
      if(info.area!==lastArea){lastArea=info.area;const h=make('p',info.areaLabel,'cockpit-fav-group');favPage.append(h);favHeads.push(h);}
      const wrapper=make('details','','card-fold cockpit-fold cockpit-fav-fold'),summary=make('summary'),state=make('span','','fold-state');
      const name=make('span','','fold-name');name.append(document.createTextNode(info.label));if(info.hint)name.append(make('small',info.hint,'fold-hint'));
      summary.append(name,favStar(card),state);wrapper.append(summary);wrapper.dataset.fold='fav-'+k;wrapper.dataset.also=card.id||k;
      if(info.expert)wrapper.dataset.expert='';
      wrapper.addEventListener('toggle',()=>{if(wrapper.open)for(const sibling of favPage.querySelectorAll(':scope>.cockpit-fold'))if(sibling!==wrapper)sibling.open=false;});
      summary.addEventListener('click',()=>{if(!wrapper.open)moveCard(card,wrapper);});
      favPage.append(wrapper);foldCards.set(wrapper,card);states.push([card,state]);doors.push([card,wrapper]);favFolds.push([card,wrapper,state]);
    }
    for(let i=favNodes.length-1;i>=0;i--)if(!favNodes[i][1].isConnected)favNodes.splice(i,1);
    favEmpty.hidden=favFolds.length>0;favLead.hidden=!favFolds.length;syncStars();syncDoors();
  }
  let beforeFavorites='start';
  function toggleFavorites(){if(current==='favorites')select(beforeFavorites);else{beforeFavorites=current;select('favorites');}closeFlyouts();}
  /* Nur im Browser: dort fehlt der Fensterkopf mit dem Stern; im Linksklick-Fenster blendet CSS diesen Knopf aus. */
  const favButton=make('button','★ Favoriten','cockpit-fav-btn');favButton.type='button';favButton.setAttribute('aria-controls',favPage.id);favButton.addEventListener('click',toggleFavorites);nav.prepend(favButton);
  /* Untermenüs: je Bereich ein Feld neben (breit) bzw. unter (schmal) der Bereichsleiste. Hover nur mit echter Maus,
     280 ms Schließverzögerung wie NavDropdown der Webseite; sonst Klick auf den Bereich oder Pfeil nach unten. */
  /* Schmal (≤ 680 px) liegt das Untermenü unter allen Bereichsknöpfen; Hover würde beim Hineinfahren den Bereich
     wechseln (Menüprüfung 13.12.2026). Dort nur per Tipp oder Pfeil nach unten. */
  const canHover=()=>{try{return window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 681px)').matches;}catch{return false;}};
  function openEntry(entry){
    closeFlyouts();select(entry.key);
    if(entry.game){game=entry.game;filterGames();save();}
    moveCard(entry.card,entry.fold);entry.fold.open=true;
    const summary=entry.fold.querySelector(':scope>summary');
    (window.requestAnimationFrame||(f=>f()))(()=>{try{oldScroll&&oldScroll.call(summary,{block:'start'})/* start: nie hinter der festen Fußleiste (PC-Test 13.12.2026) */;}catch{}summary.focus&&summary.focus({preventScroll:true});});
  }
  for(const [key,,] of groups){
    const box=buttons.get(key).parentElement,button=buttons.get(key),fly=make('div','','cockpit-flyout'),grid=make('div','','cockpit-flyout-grid');
    fly.id='cockpit-flyout-'+key;fly.hidden=true;button.setAttribute('aria-haspopup','true');button.setAttribute('aria-expanded','false');
    for(const [title,list,setGame] of sets[key]||[]){
      const col=make('div','','cockpit-set');if(setGame)col.dataset.menuGame=setGame;col.append(make('h3',title));let expertLabel=null,count=0;
      for(const selector of list){
        const info=folds.get(key+' '+selector);if(!info)continue;
        if(info.expert&&!expertLabel){expertLabel=make('p','Für Fortgeschrittene','cockpit-set-expert');expertLabel.dataset.expert='';col.append(expertLabel);}
        const b=make('button','','cockpit-entry'),text=make('span','','cockpit-entry-text'),state=make('span','','cockpit-entry-state');b.type='button';
        text.append(make('strong',info.label),make('small',hints[selector]||''));b.append(make('i','','cockpit-entry-mark'),text,state);
        const entry={id:(info.card.id||selector.replace(/[^a-z]/g,''))+'@'+key+(setGame?':'+setGame:''),key,game:setGame||'',card:info.card,fold:info.fold,label:info.label,set:title,expert:info.expert,node:b,state};
        b.dataset.entry=entry.id;if(info.expert)b.dataset.expert='';b.addEventListener('click',()=>openEntry(entry));
        const row=make('div','','cockpit-entry-row');if(info.expert)row.dataset.expert='';row.append(b,favStar(info.card));entry.row=row;col.append(row);entries.push(entry);count++;
      }
      if(count)grid.append(col);
    }
    fly.append(grid);box.append(fly);flyouts.set(key,{box,button,fly});
    let timer=0;
    /* Absicht prüfen (Menüprüfung 13.12.2026): erstes Öffnen sofort, Wechsel von einem offenen Untermenü erst nach 220 ms,
       damit ein kurzes Streifen auf dem Weg ins Untermenü nicht umspringt. Schließen weiter nach 280 ms. */
    box.addEventListener('mouseenter',()=>{if(!canHover())return;window.clearTimeout(timer);const other=[...flyouts].some(([k,f])=>k!==key&&!f.fly.hidden);window.clearTimeout(pendingOpen);if(other)pendingOpen=timer=window.setTimeout(()=>openFlyout(key),220);else openFlyout(key);});
    box.addEventListener('mouseleave',()=>{if(!canHover())return;window.clearTimeout(timer);timer=window.setTimeout(()=>closeFlyout(key),280);});
    button.addEventListener('keydown',e=>{
      /* Leiste oben: Pfeil links/rechts wechselt zwischen den Bereichen. */
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){const list=[...buttons.values()];const at=list.indexOf(button);const next=list[(at+(e.key==='ArrowRight'?1:-1)+list.length)%list.length];if(next){e.preventDefault();next.focus();}return;}
      if(e.key==='ArrowDown'){e.preventDefault();openFlyout(key);(window.requestAnimationFrame||(f=>f()))(()=>{const first=[...fly.querySelectorAll('.cockpit-entry')].find(shownEntry);if(first)first.focus();});}});
    fly.addEventListener('keydown',e=>{
      if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();
      const list=[...fly.querySelectorAll('.cockpit-entry')].filter(shownEntry);const at=list.indexOf(document.activeElement);
      const next=list[(at+(e.key==='ArrowDown'?1:-1)+list.length)%list.length];if(next)next.focus();
    });
  }
  /* In „Einfach“ blendet CSS Expertenzeilen ohne hidden aus; die Pfeiltasten dürfen sie nicht ansteuern. */
  function shownEntry(n){return !n.hidden&&!n.closest('[hidden]')&&!(n.hasAttribute('data-expert')&&document.body.classList.contains('ui-simple'));}
  function openFlyout(key){for(const [k,f] of flyouts){const on=k===key;if(f.fly.hidden===on){f.fly.hidden=!on;f.button.setAttribute('aria-expanded',String(on));f.box.classList.toggle('is-open',on);}}const f=flyouts.get(key);if(f)fitFlyout(f);}
  /* Untermenü nie hinter der Fußleiste oder unter dem Fensterrand (Menüprüfung 13.12.2026): breit nach oben
     schieben, soweit es passt, sonst die Liste darin scrollen lassen. */
  /* Untermenüs öffnen seit der Leiste oben nach unten (13.12.2026): nie nach oben schieben (würde die Leiste verdecken),
     nur die Höhe bis vor #work-footer begrenzen und am rechten Fensterrand nach links einrücken. */
  function fitFlyout(f){
    const grid=f.fly.querySelector('.cockpit-flyout-grid');if(!grid||!f.fly.getBoundingClientRect)return;
    f.fly.style.left='';grid.style.maxHeight='';
    const footer=document.getElementById('work-footer');const fr=footer&&!footer.hidden&&footer.getBoundingClientRect?footer.getBoundingClientRect():null;
    const bottom=Math.min(window.innerHeight||0,fr&&fr.height>0?fr.top:Infinity)-10;
    const box=f.fly.getBoundingClientRect(),width=document.documentElement.clientWidth||window.innerWidth||0;
    if(width>0&&box.right>width-10)f.fly.style.left=(Math.min(0,width-10-box.right)+(f.fly.offsetLeft||0))+'px';
    const room=bottom-box.top;if(room>=80)grid.style.maxHeight=room+'px';
  }
  const refit=()=>{for(const f of flyouts.values())if(!f.fly.hidden)fitFlyout(f);};
  window.addEventListener('resize',refit);window.addEventListener('scroll',e=>{if(e.target instanceof Element&&e.target.closest('.cockpit-flyout'))return;refit();},{passive:true,capture:true});
  function closeFlyout(key){const f=flyouts.get(key);if(f&&!f.fly.hidden){f.fly.hidden=true;f.button.setAttribute('aria-expanded','false');f.box.classList.remove('is-open');}}
  /* Ein verzögertes Öffnen gilt nur, solange niemand das Menü schließt (Esc, Klick daneben). */
  function closeFlyouts(){window.clearTimeout(pendingOpen);for(const key of flyouts.keys())closeFlyout(key);}
  /* Esc schließt zuerst nur ein offenes Untermenü, egal wo der Fokus liegt; sonst schließt Esc wie bisher das Fenster. */
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;window.clearTimeout(pendingOpen);for(const [key,f] of flyouts)if(!f.fly.hidden){e.preventDefault();e.stopImmediatePropagation();const inside=f.fly.contains(document.activeElement);closeFlyout(key);if(inside)f.button.focus();return;}},true);
  document.addEventListener('mousedown',e=>{if(!(e.target instanceof Element)||!nav.contains(e.target))closeFlyouts();});
  /* Zustand statt Titel: die erste Kartenüberschrift (von app.js laufend gesetzt) wird kurz rechts im Kopf gezeigt. */
  function shortState(text){
    const t=(text||'').trim();
    if(/(ist|sind) aus$|: aus$|^Noch nicht/.test(t))return 'aus';
    if(/(ist|sind) an$|: an$|^Eingeschaltet|läuft|^Live|liest mit|^Scoreboard-Foto an|^Chat-Übersetzer an/.test(t))return 'an';
    return /^Level \d|^Bereit|verbunden|^Verbindung|^Auftrag|^Download|^Aufnahme läuft|Update/i.test(t)&&t.length<=28?t:'';
  }
  const setText=(node,v)=>{if(node.textContent!==v)node.textContent=v;const on=String(v==='an');if(node.dataset.on!==on)node.dataset.on=on;};
  const setHidden=(node,v)=>{if(node.hidden!==v)node.hidden=v;};
  /* Karten mit festem Titel (Fadenkreuz-Overlay, Chat-Overlay, Recoil) zeigen ihren Zustand in .overlay-status. */
  function cardState(card){
    const h=card.querySelector('h2'),v=shortState(h&&h.textContent);if(v)return v;
    const s=card.querySelector('.overlay-status'),t=(s&&s.textContent||'').trim();
    return /^an\b/i.test(t)?'an':/^aus\b/i.test(t)?'aus':'';
  }
  function syncEntries(){
    for(const entry of entries){
      setText(entry.state,cardState(entry.card));
      entry.node.dataset.on=entry.state.dataset.on;const off=entry.card.hidden&&entry.card.id!=='games';setHidden(entry.node,off);if(entry.row)setHidden(entry.row,off);
    }
    for(const label of nav.querySelectorAll('.cockpit-set-expert'))setHidden(label,![...label.parentElement.querySelectorAll('.cockpit-entry[data-expert]')].some(n=>!n.hidden));
    for(const set of nav.querySelectorAll('.cockpit-set'))setHidden(set,![...set.querySelectorAll('.cockpit-entry')].some(n=>!n.hidden));
  }
  function syncStates(){syncDividers();syncDoors();for(const [card,state] of states){const v=cardState(card);if(state.textContent===v)continue;state.textContent=v;state.dataset.on=String(v==='an');}syncEntries();}
  syncStates();
  try{new window.MutationObserver(syncStates).observe(content,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});}catch{}
  // Der alte Erweitert-Bereich ist in Start/Videos aufgegangen; alte Sprünge bleiben gültig.
  const advanced=document.getElementById('advanced-panel');if(advanced)advanced.hidden=true;
  const oldScroll=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(options){if(shell.contains(this))reveal(this);return oldScroll?.call(this,options);};
  const hash=()=>{let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}let node=id?document.getElementById(id):null;const old=!node&&/^companion-page-(\w+)$/.exec(id||'');if(old&&legacy[old[1]])node=document.getElementById('companion-page-'+legacy[old[1]]);if(node)reveal(node);if(node&&old&&old[1]==='videos'){game='cs2';filterGames();save();}};/* Alte Videos-Sprünge zeigen die Videos bei CS2 */
  window.addEventListener('hashchange',hash);
  window.companionMenu={filterGames,reveal,select,toggleFavorites,
    favorites:()=>favorites.slice(),
    setFavorites(list){if(!Array.isArray(list))return;const next=list.filter((k,i)=>typeof k==='string'&&known.has(k)&&list.indexOf(k)===i);if(next.join()===favorites.join())return;favorites=next;try{localStorage.setItem('tecmon-favorites',JSON.stringify(favorites));}catch{}renderFavorites();},
    open(id){const entry=entries.find(e=>e.id===id);if(entry)openEntry(entry);return !!entry;},
    entries:()=>entries.map(e=>({id:e.id,area:e.key,set:e.set,label:e.label,game:e.game,expert:e.expert})),
    openAdvanced(name){const card=document.querySelector(`[data-panel="${['setup','jobs','demos','updates'].includes(name)?name:'updates'}"]`);if(card){card.hidden=false;reveal(card);card.scrollIntoView({behavior:'smooth'});}},status(state){const button=buttons.get('start');button.dataset.pending=String(!!state.bridge?.pending?.length);}};
  renderFavorites();filterGames();select(current);hash();return window.companionMenu;
};
