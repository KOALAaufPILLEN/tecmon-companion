/* Sechs Bereiche (MENU_AREAS, „Übersetzer“ seit 13.12.2026, „Videos“ seit 13.12.2026 je Spiel unter Spiele). Bestehende Karten verschieben, nie kopieren: IDs, Eingaben und Listener bleiben erhalten. */
window.TecMonCockpit=function(document){
  /* Sprachauswahl: Zustände aus dem deutschen Quelltext lesen, auch wenn die Seite übersetzt ist (public/i18n.js). */
  const src=n=>!n?'':window.TecMonI18n?window.TecMonI18n.text(n):n.textContent;
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  /* Symbole der Leiste links: eigene einfache Linien (currentColor), keine fremden Icons oder Bilddateien. */
  const ICONS={start:'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',games:'M6 8h12a4 4 0 014 4v2a3 3 0 01-5.2 2L15 14H9l-1.8 2A3 3 0 012 14v-2a4 4 0 014-4zM8 10v4M6 12h4M16 11h.01M18 13h.01',
    translator:'M3 5h10M8 3v2M5 5c1 4 4 7 7 8M11 5c-1 4-4 7-7 8M13 21l4-10 4 10M14.5 18h5',customize:'M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3',
    tecmon:'M12 2l8 5v10l-8 5-8-5V7l8-5zM8.5 11h.01M15.5 11h.01M9 15h6',settings:'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
    favorites:'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3z',search:'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5'};
  const railIcon=name=>{const ns='http://www.w3.org/2000/svg';try{const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','cockpit-rail-icon');path.setAttribute('d',ICONS[name]||ICONS.tecmon);svg.append(path);return svg;}catch{return make('span','','cockpit-rail-icon');}};
  Object.assign(ICONS,{
    clips:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 9l5 3-5 3z',
    videos:'M3 9h18v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 9 2 5l18-3 1 4zM7 4l3 4m3-5 3 4',
    fadenkreuz:'M12 2v6m0 8v6M2 12h6m8 0h6M12 4a8 8 0 1 0 .01 0M12 12h.01',
    enter:'M5 12h14m-5-5 5 5-5 5',
    folder:'M2 6a2 2 0 0 1 2-2h6l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM3 11h18'
  });
  /* MENU_AREAS: sechs feste Bereiche in fester Reihenfolge, gleich im Schnellmenü (BuildQuick in TecMon.cs), im
     Linksklick-Fenster und auf der Companion-Seite im Browser. Dritter Wert true = nur in „Erweitert“,
     steht dann immer am Ende des Bereichs. Kartennamen sind feste Namen, der Zustand steht rechts im Kopf.
     Vierter Wert 'auch' = zweiter Zugang zu einer Karte, die woanders zu Hause ist (Nutzerwunsch 05.12.2026): die Karte
     wandert beim Aufklappen hierher und beim Aufklappen ihres Zuhauses zurück, wird also nie kopiert.
     „Anpassen“ (Nutzerwunsch 08.12.2026, ersetzt „Overlays“) bündelt alles, was das Aussehen bestimmt. */
  const groups=[
    ['start','Start',[['.connection-summary','Verbindung zur Webseite'],['.activity-summary','Aktueller Auftrag']]],
    ['games','Spiele',[['#clips','Clip-Puffer'],['#games','Spiel-Pakete'],['#rundentipps','Rundentipps'],['#cs2-grenades','Granaten-Pakete'],['#cs2-lineups','Lineups üben'],['#chat','CS2-Chat-Übersetzer'],['#cs2-fadenkreuz','CS2-Fadenkreuz'],['#dota-tipps','Dota-2-Tipps'],['#stats-backlog','Stats nach dem Spielen'],['#auto-highlights','Highlight-Video nach dem Match'],['#videos','Letzte Videos'],['#dota-videos','Clips und Replays'],['#deadlock-videos','Clips und Replays'],['#fortnite-replays','Fortnite-Replays'],['#quiz','CS2-Quiz'],['#skin-tausch','Skins & Agenten für Videos',true],['[data-panel="setup"]','Aufnahme-Setup',true],['[data-panel="jobs"]','Aufträge & Szenen',true],['[data-panel="demos"]','Demos herunterladen',true],['#cfgs','Fertige Configs',true]]],
    ['translator','Übersetzer',[['#screen-chat','Chat aller Spiele'],['#chat','CS2-Chat-Übersetzer',false,'auch'],['#local-translators','Bergamot und Gemma'],['#chat-overlay-card','Chat-Overlay'],['#chat-fenster','Chat-Fenster & Sprechblase']]],
    ['customize','Anpassen',[['#tecmon-gestalten','TecMon gestalten'],['#tecmon-sprechblase','Sprechblase & Größe'],['#fadenkreuz','Fadenkreuz-Overlay'],['#cs2-fadenkreuz','CS2-Fadenkreuz',false,'auch']]],
    ['tecmon','TecMon',[['#tecmon','Level und Persönlichkeit'],['#spiele','Minispiele'],['#quiz','CS2-Quiz',false,'auch']]],
    ['settings','Einstellungen',[['#leistung','Leistung und Stream'],['#figur','Figur, Ansicht und Autostart'],['[data-panel="updates"]','Updates & Werkzeuge']]]
  ];
  /* Hover-Untermenü (Nutzerwunsch 08.12.2026, wie die Spieleauswahl der Webseite): je Bereich Gruppen mit Einträgen.
     Ein Eintrag öffnet genau diese Karte im Bereich; bei Spiele wählt er zugleich das Spiel. Kurzer Hinweis je Eintrag. */
  const hints={'.connection-summary':'Webseite und Browser-Add-on','.activity-summary':'Was gerade läuft','[data-panel="updates"]':'Companion, HLAE und FFmpeg',
    '#rundentipps':'Tipps in der Kaufzeit','#cs2-grenades':'Standard-Smokes mit Bild','#cs2-lineups':'Pro-Granaten im Übungsserver','#cs2-recoil':'Spraymuster zum Üben','#cs2-fadenkreuz':'Fadenkreuz im Spiel','#chat':'Liest die CS2-Konsole mit','#local-translators':'Schnell, Ausgewogen oder Genau','#screen-chat':'Chatbereich markieren und übersetzen','#chat-overlay-card':'Übersetzung über dem Chat',
    '#stats-backlog':'Offene Matches auswerten','#dota-videos':'Clips mit Dota-2-Branding','#deadlock-videos':'Clips mit Deadlock-Branding','#fortnite-replays':'Replays für die Auswertung','#quiz':'CS2-Wissen testen','#dota-tipps':'Tipps in Pausen','#games':'Installieren und entfernen','#cfgs':'Configs der Profis',
    '#auto-highlights':'Nach jedem Match fragen','#clips':'Letzte Sekunden sichern','#videos':'Fertige Videos','#skin-tausch':'Skins im Video tauschen','[data-panel="setup"]':'Qualität und verstecktes CS2','[data-panel="jobs"]':'Aufträge der Webseite','[data-panel="demos"]':'Demos von Valve',
    '#tecmon-gestalten':'Farben, Skins und Augen','#tecmon-sprechblase':'Form, Farbe und Größe','#fadenkreuz':'Eigenes Fadenkreuz für alle Spiele','#chat-fenster':'Verschiebbares Chat-Fenster',
    '#tecmon':'Level, Werte und Ton','#spiele':'Kleine Spiele mit TecMon','#figur':'Bewegung, Ansicht, Autostart','#leistung':'Presets, Leistungstest, Stream-sicher'};
  const sets={
    start:[['Überblick',['.connection-summary','.activity-summary']]],
    games:[['Für alle Spiele',['#clips','#games']],['Dota 2 · ALPHA',['#dota-tipps','#dota-videos'],'dota2'],['Deadlock · ALPHA',['#deadlock-videos'],'deadlock'],['Fortnite · ALPHA',['#fortnite-replays'],'fortnite'],['Counter-Strike 2',['#rundentipps','#cs2-grenades','#cs2-lineups','#chat','#cs2-fadenkreuz','#stats-backlog','#auto-highlights','#videos','#quiz','#skin-tausch','[data-panel="setup"]','[data-panel="jobs"]','[data-panel="demos"]','#cfgs'],'cs2']],
    translator:[['Direkt im Spiel übersetzen',['#screen-chat','#chat']],['Lokale Übersetzer',['#local-translators']],['Anzeige',['#chat-overlay-card','#chat-fenster']]],
    customize:[['TecMon',['#tecmon-gestalten','#tecmon-sprechblase']],['Fadenkreuz',['#fadenkreuz','#cs2-fadenkreuz']]],
    tecmon:[['Begleiter',['#tecmon','#spiele','#quiz']]],
    settings:[['Programm',['#leistung','#figur','[data-panel="updates"]']]]
  };
  const gameNames={cs2:'Counter-Strike 2',dota2:'Dota 2',deadlock:'Deadlock',fortnite:'Fortnite'};
  /* ALPHA (Nutzerwunsch 13.12.2026): Spiele mit wenig Companion-Funktionen tragen das Schild am Spielnamen. */
  const alphaGames=new Set(['dota2','deadlock','fortnite']),noPackage=new Set(['deadlock']);
  const gameCards={'cs2-recoil':'cs2','cs2-grenades':'cs2','cs2-lineups':'cs2','cs2-fadenkreuz':'cs2','rundentipps':'cs2','stats-backlog':'cs2',chat:'cs2',cfgs:'cs2','auto-highlights':'cs2',quiz:'cs2','skin-tausch':'cs2',videos:'cs2','panel-setup':'cs2','panel-jobs':'cs2','panel-demos':'cs2','dota-tipps':'dota2','dota-videos':'dota2','deadlock-videos':'deadlock','fortnite-replays':'fortnite',wardogs:'wardogs'};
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
  /* Eine Leiste für Browser und Desktopfenster. Logo, Suche (Strg+K), die sechs Bereiche
     und unten die zusätzlichen Aktionen. Untermenüs öffnen rechts daneben. */
  const rail=make('div','','cockpit-rail'),railFoot=make('div','','cockpit-rail-foot');
  const searchButton=make('button','','cockpit-search-btn');searchButton.type='button';searchButton.title='Option suchen (Strg+K)';searchButton.setAttribute('aria-label','Option suchen (Strg+K)');
  searchButton.append(railIcon('search'),make('span','Suchen','cockpit-rail-label'));searchButton.addEventListener('click',()=>openSearch());
  rail.append(searchButton,nav,railFoot);const actions=document.querySelector('main>header .header-actions');if(actions)railFoot.append(actions);
  document.body.append(rail);document.body.classList.add('has-rail');
  // Das Markenfeld und die beiden vorhandenen Links teilen die Navigation.
  // Beim Zurückkehren zum Start bleiben offene Formulare und Eingaben erhalten.
  const brand=document.querySelector('aside .brand');
  if(brand){
    rail.prepend(brand);
    brand.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();closeFlyouts();select('start');window.scrollTo?.(0,0);
    });
  }
  const folder=document.getElementById('folder-open-side');
  if(folder){folder.prepend(railIcon('folder'));railFoot.append(folder);}
  const site=document.querySelector('aside a[href^="https"]');
  if(site)railFoot.append(site);
  const local=document.querySelector('aside .local');
  if(local)railFoot.append(local);
  const keycap=make('kbd');
  keycap.setAttribute('aria-hidden','true');
  keycap.append(make('span','Strg'),' K');
  searchButton.setAttribute('aria-keyshortcuts','Control+k');
  searchButton.append(keycap);
  const main=document.querySelector('main');
  const placeRail=()=>{if(!main||!main.getBoundingClientRect)return;const r=main.getBoundingClientRect();const left=Math.max(0,Math.round(r.left))+'px',top=Math.max(0,Math.round(r.top))+'px';if(rail.style.left!==left)rail.style.left=left;if(rail.style.top!==top)rail.style.top=top;const edge=Math.round(rail.getBoundingClientRect?rail.getBoundingClientRect().right:0)+'px';if(document.documentElement.style.getPropertyValue('--rail-right')!==edge)document.documentElement.style.setProperty('--rail-right',edge);};
  placeRail();window.addEventListener('resize',placeRail);window.addEventListener('scroll',placeRail,{passive:true});
  document.documentElement.style.setProperty('--topbar-h','0px');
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
  /* Info ⓘ neben dem Stern (Nutzerwunsch 13.12.2026, „damit der Companion nicht so überladen ist“): Karten mit langer
     Erklärung zeigen sie nur noch beim Zeigen auf ⓘ (Hover, Fokus oder Tippen). Kurze Erklärungen, Statuszeilen und Karten
     ohne Erklärung bekommen kein ⓘ. Die Erklärung bleibt das vorhandene Element der Karte (nie kopiert, Text kann sich
     ändern); sie ist nur ausgeblendet, solange ihr Text der ursprüngliche ist, damit Fehlermeldungen darin sichtbar bleiben. */
  const infoIntro={'#clips':'#clips-note','#games':':scope>p','#rundentipps':'#tips-note','#chat':':scope>p','#cs2-recoil':'all::scope>p, #motion-pattern-note',
    '#cs2-fadenkreuz':':scope>p','#dota-tipps':'#dota-note','#stats-backlog':':scope>p','#auto-highlights':'#auto-note','#dota-videos':':scope>p',
    '#deadlock-videos':':scope>p','#skin-tausch':':scope>p','#cfgs':':scope>p','#cs2-grenades':':scope>p:not([class])','#cs2-lineups':':scope>p:not([id])','#screen-chat':':scope>p','#local-translators':':scope>p',
    '#chat-overlay-card':'.overlay-box>p.crosshair-note','#chat-fenster':'all:.overlay-box>p.crosshair-note','[data-panel="demos"]':'#demo-download>p','#tecmon-gestalten':':scope>p','#fadenkreuz':'all::scope>p.crosshair-note','#leistung':':scope>p'};
  // Erster Satz „was macht das?“, wo die Kartenerklärung nur die Datenquelle beschreibt.
  const infoLead={'#rundentipps':'In der Kaufzeit gibt dir TecMon kurze Tipps, zum Beispiel was du dir leisten kannst.',
    '#dota-tipps':'TecMon gibt dir kurze Tipps in Dota 2: vor dem Horn, in Pausen, nach deinem Tod und am Matchende.'};
  const intros=new Map();// Karte -> Erklärungen („all:“ = mehrere Absätze, z. B. je Anzeigeart)
  for(const [sel,spec] of Object.entries(infoIntro)){
    const card=document.querySelector(sel);let list=[];
    try{list=!card?[]:spec.startsWith('all:')?[...card.querySelectorAll(spec.slice(4))]:[card.querySelector(spec)].filter(Boolean);}catch{list=[];}
    list=list.filter(intro=>!intro.hasAttribute('aria-live')&&intro.textContent.trim());
    if(!list.length)continue;
    intros.set(card,{list,lead:infoLead[sel]||''});
    for(const intro of list){
      const original=intro.textContent;
      const sync=()=>{const moved=intro.textContent===original;intro.classList.toggle('cockpit-intro-info',moved);};
      sync();try{new MutationObserver(sync).observe(intro,{childList:true,characterData:true,subtree:true});}catch{}
    }
  }
  const infoPop=make('div','','cockpit-info-pop');infoPop.id='cockpit-info-pop';infoPop.setAttribute('role','tooltip');infoPop.hidden=true;document.body.append(infoPop);
  let infoFor=null,infoHide=0;
  function showInfo(btn){
    const info=intros.get(btn._card);if(!info)return;window.clearTimeout(infoHide);infoFor=btn;
    const parts=[];// In „Einfach“ steht der Einstiegssatz schon als Hinweis in der Karte
    if(info.lead&&!(document.body.classList.contains('ui-simple')&&btn._card.querySelector(':scope>.explain')))parts.push(make('p',info.lead));
    for(const intro of info.list){const p=document.createElement('p');p.append(...[...intro.childNodes].map(n=>n.cloneNode(true)));parts.push(p);}
    infoPop.replaceChildren(...parts);infoPop.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
    infoPop.hidden=false;btn.setAttribute('aria-expanded','true');
    const r=btn.getBoundingClientRect(),w=Math.min(420,window.innerWidth-16);infoPop.style.width=w+'px';
    const left=Math.max(8,Math.min(r.right-w,window.innerWidth-w-8));infoPop.style.left=left+'px';
    const h=infoPop.offsetHeight,below=r.bottom+6;infoPop.scrollTop=0;infoPop.tabIndex=infoPop.scrollHeight>infoPop.clientHeight+1?0:-1;infoPop.style.top=Math.max(8,Math.min(below+h>window.innerHeight-8&&r.top-h-6>8?r.top-h-6:below,window.innerHeight-h-8))+'px';
  }
  function hideInfo(now){window.clearTimeout(infoHide);const go=()=>{infoPop.hidden=true;if(infoFor)infoFor.setAttribute('aria-expanded','false');infoFor=null;};if(now)go();else infoHide=window.setTimeout(go,120);}
  infoPop.addEventListener('mouseenter',()=>window.clearTimeout(infoHide));
  // Langer Text auf kleinen Bildschirmen: Tab vom i springt ins Feld (dann mit Pfeiltasten scrollbar), Tab im Feld
  // führt zurück zum i und schließt es; Fokus im Feld hält es offen.
  infoPop.addEventListener('focusin',()=>window.clearTimeout(infoHide));
  infoPop.addEventListener('focusout',e=>{if(e.relatedTarget!==infoFor)hideInfo();});
  infoPop.addEventListener('keydown',e=>{if(e.key!=='Tab'||!infoFor)return;e.preventDefault();const b=infoFor;hideInfo(true);b._mouse=true;b.focus();});infoPop.addEventListener('mouseleave',()=>hideInfo());
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!infoPop.hidden){e.preventDefault();e.stopImmediatePropagation();const b=infoPop.contains(document.activeElement)?infoFor:null;hideInfo(true);if(b){b._mouse=true;b.focus();}}},true);// Fokus bleibt, wo er war; kein erneutes focus(), das sonst wieder öffnete
  // Beim Scrollen mitwandern statt schließen (ein Sprung-Scroll lief sonst direkt nach dem Öffnen und schloss das Feld).
  document.addEventListener('scroll',e=>{if(infoPop.hidden||!infoFor||e.target===infoPop)return;const r=infoFor.getBoundingClientRect();if(r.bottom<0||r.top>window.innerHeight||!r.width)hideInfo(true);else showInfo(infoFor);},true);
  function infoButton(card){
    if(!intros.has(card))return make('span','','cockpit-info-gap');
    const b=make('button','i','cockpit-info');b.type='button';b._card=card;b.setAttribute('aria-describedby',infoPop.id);b.setAttribute('aria-expanded','false');
    const name=known.get(cardKey(card))?.label||card.querySelector('h2,h3')?.textContent?.trim()||'Option';b.setAttribute('aria-label','Info: '+name);b.title='';
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(infoFor===b&&!infoPop.hidden&&!canHover())hideInfo(true);else showInfo(b);});// mit Maus zeigt schon Hover, Klick schließt nicht
    b.addEventListener('mouseenter',()=>{if(canHover())showInfo(b);});b.addEventListener('mouseleave',()=>{if(canHover())hideInfo();});
    // Fokus per Maus öffnet nicht, sonst schlösse der folgende Klick das Feld gleich wieder.
    b.addEventListener('mousedown',()=>{b._mouse=true;});b.addEventListener('focus',()=>{if(!b._mouse)showInfo(b);b._mouse=false;});b.addEventListener('blur',e=>{if(e.relatedTarget!==infoPop)hideInfo();});
    b.addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.shiftKey&&infoFor===b&&!infoPop.hidden&&infoPop.tabIndex===0){e.preventDefault();window.clearTimeout(infoHide);infoPop.focus();}});
    return b;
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
    const box=make('div','','cockpit-area'),button=make('button','','cockpit-area-btn');button.append(railIcon(key),make('span',label,'cockpit-rail-label'));button.title=label;button.setAttribute('aria-label',label);button.type='button';button.setAttribute('aria-controls',page.id);button.addEventListener('click',()=>{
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
      summary.append(name,infoButton(card),favStar(card),state);wrapper.append(summary);wrapper.dataset.fold='card-'+(card.id||key+'-'+page.children.length);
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
      summary.append(name,infoButton(card),favStar(card),state);wrapper.append(summary);wrapper.dataset.fold='fav-'+k;wrapper.dataset.also=card.id||k;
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
  const favButton=make('button','','cockpit-fav-btn');favButton.append(railIcon('favorites'),make('span','Favoriten','cockpit-rail-label'));favButton.title='Favoriten';favButton.type='button';favButton.setAttribute('aria-controls',favPage.id);favButton.addEventListener('click',toggleFavorites);railFoot.prepend(favButton);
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
        const entry={id:(info.card.id||selector.replace(/[^a-z]/g,''))+'@'+key+(setGame?':'+setGame:''),hint:hints[selector]||'',key,game:setGame||'',card:info.card,fold:info.fold,label:info.label,set:title,expert:info.expert,node:b,state};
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
      /* Leiste links: Pfeil hoch/runter wechselt zwischen den Bereichen, Pfeil rechts öffnet das Untermenü. */
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){const list=[...buttons.values()];const at=list.indexOf(button);const next=list[(at+(e.key==='ArrowDown'?1:-1)+list.length)%list.length];if(next){e.preventDefault();next.focus();}return;}
      if(e.key==='ArrowRight'){e.preventDefault();openFlyout(key);(window.requestAnimationFrame||(f=>f()))(()=>{const first=[...fly.querySelectorAll('.cockpit-entry')].find(shownEntry);if(first)first.focus();});}});
    fly.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'){e.preventDefault();closeFlyout(key);button.focus();return;}
      if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();
      const list=[...fly.querySelectorAll('.cockpit-entry')].filter(shownEntry);const at=list.indexOf(document.activeElement);
      const next=list[(at+(e.key==='ArrowDown'?1:-1)+list.length)%list.length];if(next)next.focus();
    });
  }
  // Dieselben Ziele wie im Untermenü, ohne zweite Formulare oder eigene Umschalter.
  const quick=make('div','','cockpit-quick'),home=pages.get('start');
  const quickTitle=make('h3','Schnellzugriff','home-section');
  const overview=make('h3','Überblick','home-section');
  const shortcuts=[];
  for(const key of ['clips','videos','fadenkreuz']){
    const entry=entries.find(item=>item.card.id===key);
    if(!entry)continue;
    const link=make('button','','cockpit-jump');
    link.type='button';link.dataset.jump=key;link.setAttribute('aria-controls',key);
    const caption=make('span','','jump-title');
    caption.append(make('strong',entry.label),make('small',entry.hint));
    link.append(railIcon(key),caption,railIcon('enter'));
    link.addEventListener('click',()=>openEntry(entry));
    shortcuts.push({link,entry});quick.append(link);
  }
  home.querySelector('h2').after(quickTitle,quick,overview);
  /* In „Einfach“ blendet CSS Expertenzeilen ohne hidden aus; die Pfeiltasten dürfen sie nicht ansteuern. */
  function shownEntry(n){return !n.hidden&&!n.closest('[hidden]')&&!(n.hasAttribute('data-expert')&&document.body.classList.contains('ui-simple'));}
  function openFlyout(key){for(const [k,f] of flyouts){const on=k===key;if(f.fly.hidden===on){f.fly.hidden=!on;f.button.setAttribute('aria-expanded',String(on));f.box.classList.toggle('is-open',on);}}const f=flyouts.get(key);if(f)fitFlyout(f);}
  /* Untermenü rechts neben der Leiste (13.12.2026): auf Höhe seines Bereichs, nach oben geschoben, wenn es unten nicht
     passt, nie hinter #work-footer oder unter den Fensterrand; reicht die Höhe nicht, scrollt die Liste darin. */
  function fitFlyout(f){
    const grid=f.fly.querySelector('.cockpit-flyout-grid');if(!grid||!f.fly.getBoundingClientRect)return;
    grid.style.maxHeight='';
    const footer=document.getElementById('work-footer');const fr=footer&&!footer.hidden&&footer.getBoundingClientRect?footer.getBoundingClientRect():null;
    const bottom=Math.min(window.innerHeight||0,fr&&fr.height>0?fr.top:Infinity)-8;
    const r=rail.getBoundingClientRect(),b=f.button.getBoundingClientRect(),width=document.documentElement.clientWidth||window.innerWidth||0;
    f.fly.style.left=Math.round(r.right+6)+'px';f.fly.style.width=Math.max(220,Math.min(600,width-r.right-14))+'px';
    const h=f.fly.getBoundingClientRect().height;let top=Math.round(b.top);if(top+h>bottom)top=Math.max(8,Math.round(bottom-h));
    f.fly.style.top=top+'px';const room=bottom-top;if(room>=80)grid.style.maxHeight=room+'px';
  }
  const refit=()=>{for(const f of flyouts.values())if(!f.fly.hidden)fitFlyout(f);};
  window.addEventListener('resize',refit);window.addEventListener('scroll',e=>{if(e.target instanceof Element&&e.target.closest('.cockpit-flyout'))return;refit();},{passive:true,capture:true});
  function closeFlyout(key){const f=flyouts.get(key);if(f&&!f.fly.hidden){f.fly.hidden=true;f.button.setAttribute('aria-expanded','false');f.box.classList.remove('is-open');}}
  /* Ein verzögertes Öffnen gilt nur, solange niemand das Menü schließt (Esc, Klick daneben). */
  function closeFlyouts(){window.clearTimeout(pendingOpen);for(const key of flyouts.keys())closeFlyout(key);}
  /* Esc schließt zuerst nur ein offenes Untermenü, egal wo der Fokus liegt; sonst schließt Esc wie bisher das Fenster. */
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;window.clearTimeout(pendingOpen);for(const [key,f] of flyouts)if(!f.fly.hidden){e.preventDefault();e.stopImmediatePropagation();const inside=f.fly.contains(document.activeElement);closeFlyout(key);if(inside)f.button.focus();return;}},true);
  document.addEventListener('mousedown',e=>{if(!(e.target instanceof Element)||!rail.contains(e.target))closeFlyouts();});
  /* Suche (Nutzerentscheid 13.12.2026, Strg+K oder Lupe oben in der Leiste): Option tippen, Enter öffnet genau diese
     Karte wie ein Klick im Untermenü. Sucht in Name, Hinweis, Gruppe und Bereich, danach im Text der Karte. Nur lesen,
     nichts schalten. Dunkles, durchsichtiges Overlay wie bei allen Popups; Esc schließt nur die Suche. */
  const fold=t=>(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss');
  const areaLabel=key=>(groups.find(g=>g[0]===key)||[])[1]||'';
  let search=null;
  function searchIndex(){
    const seen=new Set(),list=[];
    for(const e of entries){
      /* Eine Karte nur einmal, auch wenn sie einen zweiten Zugang hat: der erste Eintrag (ihr Zuhause) gewinnt. */
      const k=e.card;if(seen.has(k))continue;seen.add(k);
      const path=areaLabel(e.key)+(e.set&&e.set!==areaLabel(e.key)?' › '+e.set:'');
      /* Übersetzte Oberfläche: in der gewählten Sprache und auf Deutsch suchen. */
      const tr=x=>window.TecMonI18n?window.TecMonI18n.t(x):x;
      list.push({e,label:e.label,path,head:fold(tr(e.label)+' '+e.label),meta:fold(tr(areaLabel(e.key))+' '+tr(e.set||'')+' '+tr(e.hint)+' '+path+' '+e.hint),body:null});
    }
    return list;
  }
  function runSearch(){
    const q=fold(search.input.value).trim(),words=q.split(/\s+/).filter(Boolean);
    const scored=[];
    for(const item of search.index){
      if(item.e.node.hidden||(item.e.expert&&document.body.classList.contains('ui-simple')))continue;
      if(!words.length){scored.push([0,item]);continue;}
      let score=0,ok=true;
      for(const w of words){
        if(item.head.startsWith(w))score+=6;else if(item.head.includes(w))score+=4;else if(item.meta.includes(w))score+=2;
        else{if(item.body===null)item.body=fold(item.e.card.textContent).slice(0,6000);if(item.body.includes(w))score+=1;else{ok=false;break;}}
      }
      if(ok)scored.push([score,item]);
    }
    scored.sort((a,b)=>b[0]-a[0]);search.hits=scored.slice(0,12).map(x=>x[1]);search.at=0;
    search.list.replaceChildren();
    if(!search.hits.length){search.list.append(make('li','Nichts gefunden. Anderes Wort probieren, etwa „Fadenkreuz“ oder „Chat“.','cockpit-search-empty'));return;}
    search.hits.forEach((item,i)=>{
      const li=make('li'),b=make('button','','cockpit-search-hit');b.type='button';b.id='cockpit-search-hit-'+i;b.setAttribute('role','option');
      b.append(make('strong',item.label),make('small',item.path));const st=cardState(item.e.card);if(st)b.append(make('span',st,'cockpit-search-state'));
      b.addEventListener('mousemove',()=>markHit(i));b.addEventListener('click',()=>pickHit(i));li.append(b);search.list.append(li);
    });markHit(0);
  }
  function markHit(i){if(!search||!search.hits.length)return;search.at=(i+search.hits.length)%search.hits.length;
    search.list.querySelectorAll('.cockpit-search-hit').forEach((b,j)=>{const on=j===search.at;b.setAttribute('aria-selected',String(on));if(on&&b.scrollIntoView&&oldScroll)oldScroll.call(b,{block:'nearest'});});
    search.input.setAttribute('aria-activedescendant','cockpit-search-hit-'+search.at);}
  function pickHit(i){const item=search&&search.hits[i];if(!item)return;closeSearch(false);openEntry(item.e);}
  function closeSearch(focusBack=true){if(!search||search.box.hidden)return;search.box.hidden=true;if(focusBack)searchButton.focus();}
  function openSearch(){
    closeFlyouts();
    if(!search){
      const box=make('div','','cockpit-search');box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Option suchen');
      const panel=make('div','','cockpit-search-panel'),input=make('input'),list=make('ul','','cockpit-search-list'),hint=make('p','↑/↓ wählen · Enter öffnen · Esc schließen','cockpit-search-hint');
      input.type='search';input.placeholder='Option suchen, etwa Fadenkreuz, Chat, Update …';input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','Option suchen');input.setAttribute('role','combobox');input.setAttribute('aria-controls','cockpit-search-list');list.id='cockpit-search-list';list.setAttribute('role','listbox');
      panel.append(input,list,hint);box.append(panel);document.body.append(box);
      box.addEventListener('mousedown',e=>{if(e.target===box)closeSearch();});
      input.addEventListener('input',runSearch);
      input.addEventListener('keydown',e=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();markHit(search.at+(e.key==='ArrowDown'?1:-1));}
        else if(e.key==='Enter'){e.preventDefault();pickHit(search.at);}
        else if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeSearch();}
      });
      search={box,input,list,hits:[],at:0,index:searchIndex()};
    }
    search.box.hidden=false;search.input.value='';runSearch();search.input.focus();
  }
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&(e.key==='k'||e.key==='K')){e.preventDefault();if(search&&!search.box.hidden)closeSearch();else openSearch();return;}
    if(e.key==='Escape'&&search&&!search.box.hidden){e.preventDefault();e.stopImmediatePropagation();closeSearch();}
  },true);
  /* Zustand statt Titel: die erste Kartenüberschrift (von app.js laufend gesetzt) wird kurz rechts im Kopf gezeigt. */
  function shortState(text){
    const t=(text||'').trim();
    if(/(ist|sind) aus$|: aus$|^Noch nicht/.test(t))return 'aus';
    if(/(ist|sind) an$|: an$|^Eingeschaltet|läuft|^Live|liest mit|^Scoreboard-Foto an|^Chat-Übersetzer an/.test(t))return 'an';
    return /^Level \d|^Bereit|verbunden|^Verbindung|^Auftrag|^Download|^Aufnahme läuft|Update/i.test(t)&&t.length<=28?t:'';
  }
  const setText=(node,v)=>{if(src(node)!==v)node.textContent=v;const on=String(v==='an');if(node.dataset.on!==on)node.dataset.on=on;};
  const setHidden=(node,v)=>{if(node.hidden!==v)node.hidden=v;};
  /* Karten mit festem Titel (Fadenkreuz-Overlay, Chat-Overlay, Recoil) zeigen ihren Zustand in .overlay-status. */
  function cardState(card){
    const h=card.querySelector('h2'),v=shortState(h&&src(h));if(v)return v;
    const s=card.querySelector('.overlay-status'),t=(s&&src(s)||'').trim();
    return /^an\b/i.test(t)?'an':/^aus\b/i.test(t)?'aus':'';
  }
  function syncEntries(){
    for(const {link,entry} of shortcuts)setHidden(link,entry.card.hidden);
    setHidden(quickTitle,shortcuts.every(({link})=>link.hidden));
    setHidden(quick,quickTitle.hidden);
    for(const entry of entries){
      setText(entry.state,cardState(entry.card));
      entry.node.dataset.on=entry.state.dataset.on;const off=entry.card.hidden&&entry.card.id!=='games';setHidden(entry.node,off);if(entry.row)setHidden(entry.row,off);
    }
    for(const label of nav.querySelectorAll('.cockpit-set-expert'))setHidden(label,![...label.parentElement.querySelectorAll('.cockpit-entry[data-expert]')].some(n=>!n.hidden));
    for(const set of nav.querySelectorAll('.cockpit-set'))setHidden(set,![...set.querySelectorAll('.cockpit-entry')].some(n=>!n.hidden));
  }
  function syncStates(){syncDividers();syncDoors();for(const [card,state] of states){const v=cardState(card);if(src(state)===v)continue;state.textContent=v;state.dataset.on=String(v==='an');}syncEntries();}
  syncStates();
  try{new window.MutationObserver(syncStates).observe(content,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});}catch{}
  // Der alte Erweitert-Bereich ist in Start/Videos aufgegangen; alte Sprünge bleiben gültig.
  const advanced=document.getElementById('advanced-panel');if(advanced)advanced.hidden=true;
  const oldScroll=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(options){if(shell.contains(this))reveal(this);return oldScroll?.call(this,options);};
  const hash=()=>{let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}if(id==='cs2-recoil')id='fadenkreuz';/* Recoil nachzeichnen entfernt (14.12.2026): alte Links zum Fadenkreuz-Overlay */let node=id?document.getElementById(id):null;const old=!node&&/^companion-page-(\w+)$/.exec(id||'');if(old&&legacy[old[1]])node=document.getElementById('companion-page-'+legacy[old[1]]);if(node)reveal(node);if(node&&old&&old[1]==='videos'){game='cs2';filterGames();save();}};/* Alte Videos-Sprünge zeigen die Videos bei CS2 */
  window.addEventListener('hashchange',hash);
  window.companionMenu={filterGames,reveal,select,toggleFavorites,openSearch,
    favorites:()=>favorites.slice(),
    setFavorites(list){if(!Array.isArray(list))return;const next=list.filter((k,i)=>typeof k==='string'&&known.has(k)&&list.indexOf(k)===i);if(next.join()===favorites.join())return;favorites=next;try{localStorage.setItem('tecmon-favorites',JSON.stringify(favorites));}catch{}renderFavorites();},
    open(id){const entry=entries.find(e=>e.id===id);if(entry)openEntry(entry);return !!entry;},
    entries:()=>entries.map(e=>({id:e.id,area:e.key,set:e.set,label:e.label,game:e.game,expert:e.expert})),
    openAdvanced(name){const card=document.querySelector(`[data-panel="${['setup','jobs','demos','updates'].includes(name)?name:'updates'}"]`);if(card){card.hidden=false;reveal(card);card.scrollIntoView({behavior:'smooth'});}},status(state){const button=buttons.get('start');button.dataset.pending=String(!!state.bridge?.pending?.length);}};
  renderFavorites();filterGames();select(current);hash();return window.companionMenu;
};
