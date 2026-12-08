/* Sechs Bereiche als Leiste oben, je Bereich ein Hover-Untermenü, die gewählte Option erscheint in der Mitte
   (Nutzerwunsch 08.12.2026, angelehnt an die Spieleauswahl und die Ausklappmenüs der Webseite).
   Bestehende Karten verschieben, nie kopieren: IDs, Eingaben und Listener bleiben erhalten. */
window.TecMonCockpit=function(document){
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  /* MENU_AREAS: sechs feste Bereiche in fester Reihenfolge, gleich im Schnellmenü (BuildQuick in TecMon.cs), im
     Linksklick-Fenster (klein/groß) und auf der Companion-Seite im Browser. Jeder Bereich hat Gruppen (sets); eine
     Gruppe mit `game` gehört zu einem Spiel. Einträge: [Selektor, fester Name, kurzer Hinweis, Flags].
     Flags: expert = nur in „Erweitert“, steht immer am Ende seiner Gruppe unter „Für Fortgeschrittene“;
     also = zweiter Zugang zu einer Karte, die woanders zu Hause ist (die Karte wandert beim Öffnen hierher und beim
     Öffnen ihres Zuhauses oder bei einem Sprung zurück, wird also nie kopiert); pack = Paketverwaltung des Spiels.
     „Anpassen“ bündelt alles, was das Aussehen bestimmt: TecMon, Sprechblase, Fadenkreuze, Chat-Anzeigen und
     Skins in Videos. Funktionen (an/aus, Tipps, Aufnahme) bleiben bei ihrem Bereich. */
  const areas=[
    {key:'start',label:'Start',hint:'Was TecMon gerade macht und ob alles verbunden ist.',sets:[
      {title:'Status',items:[['.connection-summary','Verbindung zur Webseite','Webseite, Browser und Geräte'],['.activity-summary','Aktueller Auftrag','Download, Aufnahme und Auswertung'],['[data-panel="updates"]','Updates & Werkzeuge','Companion, HLAE und FFmpeg']]}]},
    {key:'games',label:'Spiele',hint:'Tipps und Werkzeuge, nach Spiel sortiert.',sets:[
      {title:'Counter-Strike 2',game:'cs2',items:[['#rundentipps','Rundentipps','Kaufzeit, Bombe und Live-Werte'],['#cs2-recoil','Recoil nachzeichnen','Spraymuster der Waffe üben'],['#cs2-fadenkreuz','CS2-Fadenkreuz','Fadenkreuz im Spiel per cfg'],['#chat','Chat-Übersetzer','Chat lokal übersetzen'],['#chat-overlay-card','Chat-Overlay','Übersetzung über dem CS2-Chat',{also:true}],['#stats-backlog','Stats nach dem Spielen','„Stats hochladen?“ nach CS2'],['#quiz','Quiz','Wie gut kennst du CS2?'],['#games','Paket verwalten','CS2 hinzufügen oder entfernen',{pack:true}],['#cfgs','Fertige Configs','Pro- und Übungs-cfgs',{expert:true}]]},
      {title:'Dota 2',game:'dota2',items:[['#dota-tipps','Dota-2-Tipps','Tipps in Pausen und nach dem Tod'],['#games','Paket verwalten','Dota 2 hinzufügen oder entfernen',{pack:true}]]},
      {title:'Wardogs',game:'wardogs',items:[['#wardogs','Scoreboard-Foto','Strg+Alt+S liest deine Zeile'],['#games','Paket verwalten','Wardogs hinzufügen oder entfernen',{pack:true}]]},
      {title:'Weitere Spiele',game:'other',items:[['#games','Spiel-Pakete','Weitere Spiele hinzufügen',{pack:true}]]}]},
    {key:'videos',label:'Videos',hint:'Highlights nach dem Match und Clips per Taste.',sets:[
      {title:'Videos',items:[['#auto-highlights','Highlight-Video nach dem Match','Fragt nach dem Match nach einem Video'],['#clips','Clip-Puffer','Strg+Alt+T speichert die letzten Sekunden'],['#videos','Letzte Videos','Deine fertigen Videos'],['#skin-tausch','Skins & Agenten für Videos','Nur in deinen Videos',{expert:true}],['[data-panel="setup"]','Aufnahme-Setup','Ordner und Werkzeuge',{expert:true}],['[data-panel="jobs"]','Aufträge & Szenen','Aufträge der Webseite',{expert:true}],['[data-panel="demos"]','Demos herunterladen','Sharecodes zu Demos',{expert:true}]]}]},
    {key:'customize',label:'Anpassen',hint:'Alles, was du an TecMon und den Overlays gestalten kannst.',sets:[
      {title:'TecMon',items:[['#tecmon-gestalten','TecMon gestalten','Skins, Augen und Malstudio'],['#tecmon-sprechblase','Sprechblase & Größe','Form, Farben und Overlay-Feld']]},
      {title:'Fadenkreuz',items:[['#fadenkreuz','Fadenkreuz-Overlay','Für alle Spiele, auch bewegt'],['#cs2-fadenkreuz','CS2-Fadenkreuz','Im Spiel per cfg',{also:true}]]},
      {title:'Chat',items:[['#chat-overlay-card','Chat-Overlay','Über dem CS2-Chat'],['#chat-fenster','Chat-Fenster & Sprechblase','Frei verschiebbar']]},
      {title:'Videos',items:[['#skin-tausch','Skins & Agenten für Videos','Nur in deinen Videos',{also:true,expert:true}]]}]},
    {key:'tecmon',label:'TecMon',hint:'Dein Begleiter: Level, Persönlichkeit und Minispiele.',sets:[
      {title:'Begleiter',items:[['#tecmon','Level und Persönlichkeit','Werte, Ton und Ruhe'],['#spiele','Minispiele','Kurze Runde mit TecMon'],['#tecmon-gestalten','TecMon gestalten','Skins, Augen und Malstudio',{also:true}]]}]},
    {key:'settings',label:'Einstellungen',hint:'Figur, Ansicht, Autostart und Updates.',sets:[
      {title:'Allgemein',items:[['#figur','Figur, Ansicht und Autostart','Bewegung, Qualität und Start'],['[data-panel="updates"]','Updates & Werkzeuge','Companion, HLAE und FFmpeg',{also:true}]]}]}
  ];
  const gameNames={cs2:'Counter-Strike 2',dota2:'Dota 2',wardogs:'Wardogs',other:'Weitere Spiele'};
  const knownGames=['cs2','dota2','wardogs'];
  /* Alte gespeicherte Seiten und Sprünge auf die neuen Bereiche abbilden. */
  const legacy={buddy:'tecmon',record:'videos',stats:'videos',overlay:'customize',overlays:'customize',gallery:'videos',system:'start'};
  let current='start',game='cs2',savedItem='',pending=null;
  try{const saved=JSON.parse(localStorage.getItem('tecmon-cockpit')||'{}');const page=legacy[saved.page]||saved.page;if(areas.some(a=>a.key===page))current=page;if(Object.hasOwn(gameNames,saved.game))game=saved.game;if(typeof saved.item==='string')savedItem=saved.item;}catch{}
  const shell=make('div','','companion-cockpit'),nav=make('nav','','cockpit-nav'),content=make('div','','cockpit-content');nav.setAttribute('aria-label','Companion-Bereiche');shell.append(nav,content);
  document.querySelector('.minimal-hero').after(shell);
  const pages=new Map(),buttons=new Map(),flyouts=new Map(),heads=new Map(),states=[],entries=[],homes=new Map(),wrappers=new Map(),doors=[],chosen=new Map();
  const canHover=()=>{try{return window.matchMedia('(hover: hover) and (pointer: fine)').matches;}catch{return false;}};
  function save(){try{const entry=chosen.get(current)||(pending&&pending.key===current?pending:null);localStorage.setItem('tecmon-cockpit',JSON.stringify({page:current,game,item:entry?entry.id:''}));}catch{}}
  /* Zweiter Zugang: Karte in den geöffneten Zugang holen, ohne IDs, Eingaben oder Listener anzufassen. */
  function moveCard(card,fold){if(!card||!fold||card.parentElement===fold)return;const from=card.parentElement;if(from&&from.matches('details'))from.open=false;fold.append(card);}
  const visible=entry=>!entry.card.hidden;

  /* Ein Eintrag als Knopf: Raute (gold = an), fester Name, kurzer Hinweis, Zustand rechts. */
  function entryButton(entry,cls){
    const b=make('button','','cockpit-entry '+cls),text=make('span','','cockpit-entry-text');b.type='button';b.dataset.entry=entry.id;
    text.append(make('strong',entry.label),make('small',entry.hint));b.append(make('i','','cockpit-entry-mark'),text,make('span','','cockpit-entry-state'));
    if(entry.expert)b.dataset.expert='';b.addEventListener('click',()=>open(entry));entry.nodes.push(b);return b;
  }
  function setBox(set,cls){const box=make('section','','cockpit-set '+cls);box.setAttribute('aria-label',set.title);box.append(make('h3',set.title));if(set.game)box.dataset.menuGame=set.game;return box;}

  for(const area of areas){
    const page=make('section','','cockpit-page');page.dataset.menuPage=area.key;page.dataset.view='overview';page.id='companion-page-'+area.key;page.setAttribute('aria-labelledby',page.id+'-title');page.hidden=true;
    const head=make('header','','cockpit-stage-head'),top=make('div','','cockpit-stage-top'),crumb=make('span','','cockpit-crumb'),back=make('button','‹ Übersicht','subtle cockpit-back');
    const title=make('h2',area.label),state=make('span','','cockpit-stage-state'),hint=make('p',area.hint,'cockpit-stage-hint'),rail=make('div','','cockpit-rail'),grid=make('div','','cockpit-overview');
    title.id=page.id+'-title';back.type='button';back.addEventListener('click',()=>overview(area.key));rail.setAttribute('role','toolbar');rail.setAttribute('aria-label','Optionen in dieser Gruppe');
    const titleRow=make('div','','cockpit-stage-title');titleRow.append(title,state);top.append(crumb,back);head.append(top,titleRow,hint);page.append(head,rail,grid);
    heads.set(area.key,{crumb,back,title,state,hint,rail,grid});
    const box=make('div','','cockpit-area'),button=make('button',area.label,'cockpit-area-btn'),fly=make('div','','cockpit-flyout'),flyHead=make('div','','cockpit-flyout-head'),flyGrid=make('div','','cockpit-flyout-grid'),all=make('button','Übersicht ›','subtle cockpit-flyout-all');
    button.type='button';button.setAttribute('aria-controls',page.id);button.setAttribute('aria-haspopup','true');button.setAttribute('aria-expanded','false');
    fly.id='cockpit-flyout-'+area.key;fly.hidden=true;all.type='button';all.addEventListener('click',()=>overview(area.key));
    flyHead.append(make('span',area.hint),all);fly.append(flyHead,flyGrid);box.append(button,fly);nav.append(box);
    pages.set(area.key,page);buttons.set(area.key,button);flyouts.set(area.key,{box,button,fly});content.append(page);
    button.addEventListener('click',()=>{overview(area.key);closeFlyouts();});
    button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();openFlyout(area.key);focusEntry(fly,0);}});
    let timer=0;
    box.addEventListener('mouseenter',()=>{if(!canHover())return;window.clearTimeout(timer);openFlyout(area.key);});
    box.addEventListener('mouseleave',()=>{if(!canHover())return;window.clearTimeout(timer);timer=window.setTimeout(()=>closeFlyout(area.key),280);});
    fly.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeFlyout(area.key);button.focus();return;}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const list=[...fly.querySelectorAll('.cockpit-entry')].filter(n=>!n.hidden&&n.offsetParent!==null);const at=list.indexOf(document.activeElement);const next=list[(at+(e.key==='ArrowDown'?1:-1)+list.length)%list.length];if(next)next.focus();}
    });
    for(const set of area.sets){
      const col=setBox(set,'is-fly'),tile=setBox(set,'is-tile');let count=0;
      for(const [selector,label,hint,flags={}] of set.items){
        const card=document.querySelector(selector);if(!card)continue;
        let wrapper=wrappers.get(card);const own=wrapper&&wrapper.dataset.homePage===area.key&&!flags.also;
        if(!own){
          wrapper=make('details','','card-fold cockpit-fold');const summary=make('summary'),name=make('span',label,'fold-name'),stateNode=make('span','','fold-state');summary.append(name,stateNode);wrapper.append(summary);
          if(flags.also){wrapper.dataset.also=card.id;wrapper.dataset.fold='card-'+card.id+'-'+area.key;doors.push([card,wrapper]);}
          else{wrapper.dataset.fold='card-'+(card.id||area.key+'-'+page.children.length);wrapper.dataset.homePage=area.key;wrapper.append(card);wrappers.set(card,wrapper);}
          if(flags.expert){wrapper.dataset.expert='';if(!flags.also)card.dataset.expert='';}
          if(set.game&&set.game!=='other'&&!flags.pack)wrapper.dataset.menuGame=set.game;
          if(card.matches('.tab-panel')){card.hidden=false;card.classList.add('cockpit-legacy-panel');}
          wrapper.addEventListener('toggle',()=>{if(wrapper.open)for(const sibling of page.querySelectorAll(':scope>.cockpit-fold'))if(sibling!==wrapper)sibling.open=false;});
          summary.addEventListener('click',()=>{if(!wrapper.open)moveCard(card,wrapper);});
          page.append(wrapper);states.push([card,stateNode]);
        }
        const entry={id:(card.id||selector.replace(/[^a-z]/g,''))+'@'+area.key+(set.game?':'+set.game:''),key:area.key,area,set,page,card,wrapper,label,hint:hint||'',game:set.game||'',expert:!!flags.expert,also:!!flags.also,nodes:[],rail:null};
        if(!flags.also&&!own)homes.set(card,entry);
        if(entry.expert){for(const holder of [col,tile])if(!holder.querySelector('.cockpit-set-expert')){const label=make('p','Für Fortgeschrittene','cockpit-set-expert');label.dataset.expert='';holder.append(label);}}
        col.append(entryButton(entry,'is-fly'));tile.append(entryButton(entry,'is-tile'));entries.push(entry);count++;
      }
      if(count){flyGrid.append(col);grid.append(tile);}
    }
    flyGrid.dataset.columns=String(flyGrid.children.length);
  }
  for(const [card] of doors){const home=wrappers.get(card);if(home&&!doors.some(d=>d[1]===home))doors.push([card,home]);}

  function focusEntry(fly,index){(window.requestAnimationFrame||(f=>f()))(()=>{const list=[...fly.querySelectorAll('.cockpit-entry')].filter(n=>!n.hidden);if(list[index])list[index].focus();});}
  function openFlyout(key){for(const [k,f] of flyouts){const on=k===key;if(f.fly.hidden===on){f.fly.hidden=!on;f.button.setAttribute('aria-expanded',String(on));f.box.classList.toggle('is-open',on);}}}
  function closeFlyout(key){const f=flyouts.get(key);if(f&&!f.fly.hidden){f.fly.hidden=true;f.button.setAttribute('aria-expanded','false');f.box.classList.remove('is-open');}}
  function closeFlyouts(){for(const key of flyouts.keys())closeFlyout(key);}
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;for(const [key,f] of flyouts)if(!f.fly.hidden){e.preventDefault();e.stopImmediatePropagation();const inside=f.fly.contains(document.activeElement);closeFlyout(key);if(inside)f.button.focus();return;}},true);
  document.addEventListener('mousedown',e=>{if(!(e.target instanceof Element)||!nav.contains(e.target))closeFlyouts();});

  /* Bühne in der Mitte: Übersicht als Kacheln oder genau eine Option mit Kopf und Leiste der Nachbar-Optionen. */
  function paint(key){
    const page=pages.get(key),h=heads.get(key),area=areas.find(a=>a.key===key),entry=chosen.get(key);
    h.rail.replaceChildren();for(const e of entries)if(e.key===key)e.rail=null;
    if(!entry){page.dataset.view='overview';h.crumb.textContent='Bereich';h.title.textContent=area.label;h.hint.textContent=area.hint;h.back.hidden=true;h.state.textContent='';h.state.dataset.on='false';h.rail.hidden=true;return;}
    page.dataset.view='item';h.back.hidden=false;h.rail.hidden=false;
    h.crumb.textContent=area.label+' › '+entry.set.title;h.title.textContent=entry.label;h.hint.textContent=entry.hint;
    for(const e of entries){
      if(e.page!==page||e.set!==entry.set)continue;
      const b=make('button',e.label,'cockpit-rail-tab');b.type='button';b.dataset.entry=e.id;b.setAttribute('aria-pressed',String(e===entry));b.hidden=!visible(e);if(e.expert)b.dataset.expert='';
      b.addEventListener('click',()=>{const keep=document.activeElement===b;open(e);if(keep&&e.rail)e.rail.focus();});h.rail.append(b);e.rail=b;
    }
    syncStates();
  }
  function open(entry){
    pending=null;closeFlyouts();select(entry.key);
    if(entry.game&&entry.game!==game)game=entry.game;
    moveCard(entry.card,entry.wrapper);
    for(const fold of entry.page.querySelectorAll(':scope>.cockpit-fold')){const on=fold===entry.wrapper;fold.toggleAttribute('data-active',on);if(!on)fold.open=false;}
    entry.wrapper.open=true;chosen.set(entry.key,entry);filterGames();paint(entry.key);save();
  }
  function overview(key){
    key=legacy[key]||key;if(!pages.has(key))return;pending=null;select(key);chosen.delete(key);
    for(const fold of pages.get(key).querySelectorAll(':scope>.cockpit-fold')){fold.removeAttribute('data-active');fold.open=false;}
    paint(key);save();
  }
  function select(page){page=legacy[page]||page;if(!pages.has(page))return;current=page;for(const [key,node] of pages)node.hidden=key!==page;for(const [key,node] of buttons)node.setAttribute('aria-current',key===page?'page':'false');save();}
  /* Spielwahl: Paketverwaltung zeigt nur das gewählte Spiel, „Weitere Spiele“ alle übrigen Pakete. */
  function filterGames(){
    for(const row of document.querySelectorAll('#game-library [data-package]'))row.hidden=game==='other'?knownGames.includes(row.dataset.package):row.dataset.package!==game;
    for(const set of document.querySelectorAll('.cockpit-set[data-menu-game]'))set.toggleAttribute('data-current',set.dataset.menuGame===game);
    syncStates();
  }
  /* Ein Sprung auf eine Karte oder etwas darin öffnet sie an ihrem Zuhause; auf einen Bereich zeigt dessen Übersicht. */
  function reveal(node){
    if(!node)return;
    if(node.matches&&node.matches('[data-menu-page]')){overview(node.dataset.menuPage);return;}
    for(const [card,home] of homes){
      if(!card.contains(node))continue;
      const target=home.card.id==='games'?entries.find(e=>e.card===card&&e.key===home.key&&e.game===game)||home:home;
      open(target);
      for(let d=node.closest('details');d&&d!==target.wrapper;d=d.parentElement?.closest('details'))d.open=true;
      return;
    }
    const page=node.closest&&node.closest('[data-menu-page]');if(page)select(page.dataset.menuPage);
  }
  /* Zustand statt Titel: die erste Kartenüberschrift (von app.js laufend gesetzt) wird kurz rechts gezeigt. */
  function shortState(text){
    const t=(text||'').trim();
    if(/(ist|sind) aus$|: aus$|^Noch nicht/.test(t))return 'aus';
    if(/(ist|sind) an$|: an$|^Eingeschaltet|läuft|^Live|liest mit|^Scoreboard-Foto an|^Chat-Übersetzer an/.test(t))return 'an';
    return /^Level \d|^Bereit|verbunden|^Verbindung|^Auftrag|^Download|^Aufnahme läuft|Update/i.test(t)&&t.length<=28?t:'';
  }
  const setText=(node,v)=>{if(node.textContent!==v)node.textContent=v;const on=String(v==='an');if(node.dataset.on!==on)node.dataset.on=on;};
  const setHidden=(node,v)=>{if(node&&node.hidden!==v)node.hidden=v;};
  function syncStates(){
    for(const [card,state] of states){const h=card.querySelector('h2');setText(state,shortState(h&&h.textContent));}
    for(const [card,fold] of doors){const off=card.hidden;if(fold.hasAttribute('data-unavailable')!==off)fold.toggleAttribute('data-unavailable',off);}
    for(const entry of entries){
      const h=entry.card.querySelector('h2'),v=shortState(h&&h.textContent);
      for(const node of entry.nodes){setHidden(node,!visible(entry));setText(node.querySelector('.cockpit-entry-state'),v);node.dataset.on=String(v==='an');}
      setHidden(entry.rail,!visible(entry));
    }
    for(const label of shell.querySelectorAll('.cockpit-set-expert'))setHidden(label,![...label.parentElement.querySelectorAll('.cockpit-entry[data-expert]')].some(n=>!n.hidden));
    for(const set of content.querySelectorAll('.cockpit-set'))setHidden(set,![...set.querySelectorAll('.cockpit-entry')].some(n=>!n.hidden));
    for(const set of nav.querySelectorAll('.cockpit-set'))setHidden(set,![...set.querySelectorAll('.cockpit-entry')].some(n=>!n.hidden));
    for(const [key,entry] of chosen){
      const h=heads.get(key);
      if(!visible(entry)){chosen.delete(key);entry.wrapper.removeAttribute('data-active');entry.wrapper.open=false;paint(key);continue;}
      const t=entry.card.querySelector('h2');setText(h.state,shortState(t&&t.textContent));
    }
    if(pending&&visible(pending)&&current===pending.key&&!chosen.has(pending.key)){const entry=pending;pending=null;open(entry);}
  }
  try{new window.MutationObserver(syncStates).observe(content,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});}catch{}
  // Der alte Erweitert-Bereich ist in Start/Videos aufgegangen; alte Sprünge bleiben gültig.
  const advanced=document.getElementById('advanced-panel');if(advanced)advanced.hidden=true;
  const oldScroll=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(options){if(shell.contains(this))reveal(this);return oldScroll?.call(this,options);};
  const hash=()=>{let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}let node=id?document.getElementById(id):null;const old=!node&&/^companion-page-(\w+)$/.exec(id||'');if(old&&legacy[old[1]])node=document.getElementById('companion-page-'+legacy[old[1]]);if(node)reveal(node);};
  window.addEventListener('hashchange',hash);
  window.companionMenu={filterGames,reveal,select,overview,
    open(id){const entry=entries.find(e=>e.id===id);if(entry)open(entry);return !!entry;},
    entries:()=>entries.map(e=>({id:e.id,area:e.key,set:e.set.title,label:e.label,game:e.game,expert:e.expert,also:e.also})),
    openAdvanced(name){const card=document.querySelector(`[data-panel="${['setup','jobs','demos','updates'].includes(name)?name:'updates'}"]`);if(card){card.hidden=false;reveal(card);card.scrollIntoView({behavior:'smooth'});}},
    status(state){const button=buttons.get('start');button.dataset.pending=String(!!state.bridge?.pending?.length);}};
  select(current);filterGames();
  /* Spiel-Karten (Dota 2, Wardogs) sind bis zur Paketantwort versteckt: gemerkte Option dann nachholen. */
  const restore=entries.find(e=>e.id===savedItem&&e.key===current);if(restore&&visible(restore))open(restore);else{overview(current);if(restore){pending=restore;save();}}
  hash();return window.companionMenu;
};
