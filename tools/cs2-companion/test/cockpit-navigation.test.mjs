import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';

function setup(hash=''){
  const {window,document}=parseHTML(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'));
  const originals=[...document.querySelectorAll('button,input,select,textarea')];
  let changes=0;document.getElementById('share-codes').addEventListener('input',()=>changes++);
  const storage=new Map();
  const context=vm.createContext({window,document,Element:window.Element,location:{hash},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  vm.runInContext(readFileSync(new URL('../public/menu.js',import.meta.url),'utf8'),context);
  const menu=window.TecMonCockpit(document);
  return {window,document,menu,originals,changes:()=>changes};
}
test('Cockpit erhält jedes bestehende Eingabefeld und dessen Listener genau einmal',()=>{
  const {window,document,originals,changes}=setup();
  for(const node of originals){assert.ok(document.contains(node),node.id||node.textContent);if(node.id)assert.equal(document.querySelectorAll('[id="'+node.id+'"]').length,1,node.id);}
  assert.deepEqual([...document.querySelectorAll('.cockpit-area-btn')].map(b=>b.textContent),['Start','Spiele','Übersetzer','Anpassen','TecMon','Einstellungen']);
  assert.ok(document.querySelector('#external-updates').closest('[data-menu-page="settings"]'));
  assert.ok(document.querySelector('#import').closest('[data-menu-page="games"]'));
  assert.ok(document.querySelector('#share-codes').closest('[data-menu-page="games"]'));
  document.getElementById('share-codes').dispatchEvent(new window.Event('input'));
  assert.equal(changes(),1,'Vor dem Umbau gebundener Listener geht verloren');
});
test('Spielauswahl trennt Optionen; Spiel-Pakete stehen einmal für alle Spiele (Menüprüfung 13.12.2026)',()=>{
  const {window,document,menu}=setup();menu.select('games');
  for(const id of ['cs2','dota2','deadlock']){const row=document.createElement('li');row.dataset.package=id;document.getElementById('game-library').append(row);}
  document.querySelector('[data-pick-game="dota2"]').dispatchEvent(new window.Event('click'));
  assert.equal(document.querySelector('.cockpit-content [data-menu-game="cs2"]').hidden,true);
  assert.equal(document.querySelector('.cockpit-content [data-menu-game="dota2"]').hidden,false);
  for(const id of ['cs2','dota2','deadlock'])assert.equal(document.querySelector('[data-package="'+id+'"]').hidden,false,id);
  assert.equal(document.getElementById('games').closest('[data-menu-game]'),null,'Pakete hängen an keinem Spiel');
  assert.equal(document.querySelector('[data-pick-game="other"]'),null);
  assert.equal(document.getElementById('chat').closest('[data-menu-game]').dataset.menuGame,'cs2','CS2-Chat steht unter CS2');
});
test('Schnellzugriff öffnet die Originalkarte und das Logo kehrt ohne Neuladen zurück',()=>{
  const {window,document}=setup();
  const card=document.getElementById('share-codes');
  card.value='Entwurf';
  const brand=document.querySelector('.cockpit-rail .brand');
  assert.equal(brand.querySelector('.tm-name').getAttribute('src'),'/wordmark.svg');
  const quick=document.querySelector('#companion-page-start .cockpit-quick');
  assert.deepEqual([...quick.children].map(b=>b.dataset.jump),['clips','videos','fadenkreuz']);
  for(const [id,area] of [['clips','games'],['videos','games'],['fadenkreuz','customize']]){
    const target=document.getElementById(id);
    quick.querySelector('[data-jump="'+id+'"]').click();
    assert.equal(target.closest('[data-menu-page]').dataset.menuPage,area);
    assert.equal(target.closest('[data-menu-page]').hidden,false);
    assert.equal(target.closest('.cockpit-fold').open,true);
    if(id==='videos')assert.equal(document.querySelector('[data-pick-game="cs2"]').getAttribute('aria-pressed'),'true');
    const click=new window.Event('click',{cancelable:true});
    brand.dispatchEvent(click);
    assert.ok(click.defaultPrevented);
    assert.equal(quick.closest('[data-menu-page]').hidden,false);
    assert.equal(document.getElementById('share-codes').value,'Entwurf');
  }
});

test('Direkte Menüsprünge öffnen Zielseite und Spiel ohne vorhandene Eingaben zu verlieren',()=>{
  const {document,menu}=setup('#fadenkreuz');
  assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
  const input=document.getElementById('share-codes');input.value='unfertiger Entwurf';
  menu.openAdvanced('demos');
  assert.equal(document.querySelector('[data-menu-page="games"]').hidden,false);
  assert.equal(input.value,'unfertiger Entwurf');
  menu.reveal(document.getElementById('dota-tipps'));
  assert.equal(document.querySelector('[data-menu-page="games"]').hidden,false);
  assert.equal(document.querySelector('.cockpit-content [data-menu-game="dota2"]').hidden,false);
  assert.equal(document.querySelector('[data-pick-game="dota2"]').getAttribute('aria-pressed'),'true');
});

test('Erweitert-Karten stehen immer am Ende ihres Bereichs, Titel sind feste Namen mit Zustand rechts',()=>{
  const {document}=setup();
  for(const page of document.querySelectorAll('[data-menu-page]')){
    const folds=[...page.querySelectorAll(':scope>.cockpit-fold')];const first=folds.findIndex(f=>f.hasAttribute('data-expert'));
    if(first<0)continue;
    assert.ok(folds.slice(first).every(f=>f.hasAttribute('data-expert')),page.dataset.menuPage+': Erweitert mitten im Bereich');
    assert.ok(page.querySelector(':scope>.cockpit-divider[data-expert]'),page.dataset.menuPage+': Trenner fehlt');
  }
  const clips=document.getElementById('clips').closest('.cockpit-fold');
  assert.equal(clips.querySelector('.fold-name').textContent,'Clip-Puffer');
  assert.equal(clips.querySelector('.fold-state').textContent,'aus');
  assert.equal(clips.hasAttribute('data-expert'),false,'Clip-Puffer gehört in Einfach');
});
test('Alte gespeicherte Bereiche landen auf den neuen sechs Bereichen',()=>{
  const {window,document}=parseHTML(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'));
  const storage=new Map([['tecmon-cockpit',JSON.stringify({page:'system',game:'dota2'})]]);
  const context=vm.createContext({window,document,Element:window.Element,location:{hash:''},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  vm.runInContext(readFileSync(new URL('../public/menu.js',import.meta.url),'utf8'),context);
  const menu=window.TecMonCockpit(document);
  assert.equal(document.querySelector('[data-menu-page="start"]').hidden,false);
  menu.select('gallery');
  assert.equal(document.querySelector('[data-menu-page="games"]').hidden,false);
  menu.select('videos');
  assert.equal(document.querySelector('[data-menu-page="games"]').hidden,false,'alter Bereich Videos führt zu Spiele');
});

test('CS2 native crosshair belongs to Games/CS2 with values before imports; overlay stays under Anpassen',()=>{
 const {window,document}=setup('#cs2-fadenkreuz');
 const card=document.getElementById('cs2-fadenkreuz');
 assert.equal(card.closest('[data-menu-page]').dataset.menuPage,'games');
 assert.equal(card.closest('[data-menu-game]').dataset.menuGame,'cs2');
 assert.equal(card.closest('details').open,true);
 assert.equal(document.getElementById('fadenkreuz').closest('[data-menu-page]').dataset.menuPage,'customize');
 const controls=[...card.querySelectorAll('input,select,textarea')].map(n=>n.id);
 assert.ok(controls.indexOf('cs2-crosshair-size')<controls.indexOf('crosshair-cfg-text'));
 document.querySelector('[data-pick-game="dota2"]').dispatchEvent(new window.Event('click'));
 assert.equal(card.closest('[data-menu-game]').hidden,true);
});

test('Fortgeschrittene divider disappears for games without visible advanced cards',()=>{
 const {window,document,menu}=setup();menu.select('games');
 const page=document.querySelector('[data-menu-page="games"]'),divider=page.querySelector('.cockpit-divider');
 assert.equal(divider.hidden,true,'ohne gewähltes Spiel keine Fortgeschrittenen-Karten');
 document.querySelector('[data-pick-game="cs2"]').dispatchEvent(new window.Event('click'));
 assert.equal(divider.hidden,false,'CS2 has an available Configs card');
 for(const game of ['dota2']){
   document.querySelector('[data-pick-game="'+game+'"]').dispatchEvent(new window.Event('click'));
   assert.equal(divider.hidden,true,game+' has no advanced card');
 }
 document.querySelector('[data-pick-game="cs2"]').dispatchEvent(new window.Event('click'));
 assert.equal(divider.hidden,false);
 const experts=['#cfgs','#skin-tausch','[data-panel="setup"]','[data-panel="jobs"]','[data-panel="demos"]'].map(s=>document.querySelector(s));
 for(const n of experts)n.hidden=true;menu.filterGames();
 assert.equal(divider.hidden,true,'hidden package-specific card must not leave an orphan heading');
 document.getElementById('cfgs').hidden=false;menu.filterGames();assert.equal(divider.hidden,false);
});

test('Übersetzer: direkt im Spiel, lokale Übersetzer, Anzeige; CS2-Chat unter Spiele › CS2 (Nutzerwunsch 13.12.2026)',()=>{
 const {window,document,menu}=setup();
 const page=document.querySelector('[data-menu-page="translator"]');
 assert.deepEqual([...page.querySelectorAll(':scope>.cockpit-subhead')].map(h=>h.textContent),['Direkt im Spiel übersetzen','Lokale Übersetzer','Anzeige']);
 assert.deepEqual([...page.querySelectorAll(':scope>.cockpit-fold .fold-name')].map(n=>n.textContent),['Chat aller Spiele','CS2-Chat-Übersetzer','Bergamot und Gemma','Chat-Overlay','Chat-Fenster & Sprechblase']);
 assert.equal(page.querySelector('.cockpit-game-picker'),null);
 assert.ok(document.getElementById('screen-chat-quality').closest('#local-translators'),'Bergamot/Gemma-Wahl im eigenen Punkt');
 assert.equal(document.getElementById('chat').closest('[data-menu-page]').dataset.menuPage,'games');
 assert.equal(document.querySelectorAll('[data-also="chat"]').length,1,'CS2-Chat zusätzlich unter Direkt im Spiel, dieselbe Karte');
 for(const id of ['screen-chat','local-translators','chat-overlay-card','chat-fenster']){
   assert.equal(document.getElementById(id).closest('[data-menu-page]').dataset.menuPage,'translator',id);
   assert.equal(document.querySelectorAll('[data-also="'+id+'"]').length,0,id+' ohne zweiten Zugang');
 }
 menu.reveal(document.getElementById('chat-overlay-move'));
 assert.equal(page.hidden,false,'Sprung auf das Overlay führt zum Übersetzer');
 const fly=document.getElementById('cockpit-flyout-translator');
 assert.deepEqual([...fly.querySelectorAll('.cockpit-set>h3')].map(h=>h.textContent),['Direkt im Spiel übersetzen','Lokale Übersetzer','Anzeige']);
});

test('Spiele: erst „Für alle Spiele“, dann Spielauswahl, dann Im Spiel / Nach dem Spiel',()=>{
 const {window,document,menu}=setup();
 const page=document.querySelector('[data-menu-page="games"]');
 const order=[...page.children].map(n=>n.classList.contains('cockpit-subhead')?'#'+n.textContent:n.classList.contains('cockpit-game-picker')?'picker':'').filter(Boolean);
 assert.deepEqual(order,['#Für alle Spiele','picker','#Im Spiel','#Nach dem Spiel','#Videos','#Extras']);
 const heads=()=>[...page.querySelectorAll(':scope>.cockpit-subhead')].filter(h=>!h.hidden).map(h=>h.textContent);
 document.getElementById('stats-backlog').hidden=false;
 document.querySelector('[data-pick-game="cs2"]').dispatchEvent(new window.Event('click'));
 assert.ok(heads().includes('Nach dem Spiel'));
 document.querySelector('[data-pick-game="dota2"]').dispatchEvent(new window.Event('click'));
 assert.ok(!heads().includes('Nach dem Spiel'),'leere Überschrift verschwindet');
 assert.ok(heads().includes('Für alle Spiele'),'Spiel-Pakete bleiben erreichbar');
 assert.equal(document.getElementById('games').closest('details').hidden,false);
});

test('Anpassen bündelt alle Gestaltungsoptionen ohne Spielauswahl (Nutzerwunsch 08.12.2026)',()=>{
 const {document,menu}=setup();menu.select('customize');
 const page=document.querySelector('[data-menu-page="customize"]');
 const names=[...page.querySelectorAll(':scope>.cockpit-fold .fold-name')].map(n=>n.textContent);
 assert.deepEqual(names,['TecMon gestalten','Sprechblase & Größe','Fadenkreuz-Overlay','CS2-Fadenkreuz']);
 assert.equal(page.querySelector('.cockpit-game-picker'),null,'keine Spielauswahl unter Anpassen');
 assert.equal(page.querySelector('[data-menu-game]'),null,'nichts wird nach Spiel versteckt');
 assert.ok(page.querySelector('[data-also="cs2-fadenkreuz"]'),'CS2-Fadenkreuz als zweiter Zugang');
 assert.equal(menu.select('overlays'),undefined);assert.equal(page.hidden,false,'alte Sprünge auf Overlays landen in Anpassen');
});
test('Alter Sprung auf die Overlays-Seite landet in Anpassen',()=>{
 const {document}=setup('#companion-page-overlays');
 assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
});
test('Hover öffnet das Untermenü mit Gruppen, ein Eintrag öffnet genau diese Karte (Nutzerwunsch 08.12.2026)',()=>{
 const {window,document}=setup();window.matchMedia=()=>({matches:true});
 const box=[...document.querySelectorAll('.cockpit-area')].find(b=>b.textContent.startsWith('Anpassen'));
 const fly=box.querySelector('.cockpit-flyout');assert.equal(fly.hidden,true);
 box.dispatchEvent(new window.Event('mouseenter'));
 assert.equal(fly.hidden,false);assert.equal(box.querySelector('.cockpit-area-btn').getAttribute('aria-expanded'),'true');
 assert.deepEqual([...fly.querySelectorAll('.cockpit-set>h3')].map(h=>h.textContent),['TecMon','Fadenkreuz']);
 assert.equal(document.querySelector('[data-menu-page="start"]').hidden,false,'Hover allein wechselt die Seite nicht');
 fly.querySelector('[data-entry="fadenkreuz@customize"]').dispatchEvent(new window.Event('click'));
 assert.equal(fly.hidden,true);
 assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
 assert.equal(document.getElementById('fadenkreuz').closest('details').open,true);
});
test('Untermenü Spiele wählt mit dem Eintrag das Spiel und holt zweite Zugänge',()=>{
 const {window,document,menu}=setup();
 document.getElementById('dota-tipps').hidden=false;menu.filterGames();
 const fly=document.getElementById('cockpit-flyout-games');
 assert.deepEqual([...fly.querySelectorAll('.cockpit-set>h3')].map(h=>h.textContent),['Für alle Spiele','Dota 2 · ALPHA','Deadlock · ALPHA','Fortnite · ALPHA','Counter-Strike 2']);
 fly.querySelector('[data-entry="dota-tipps@games:dota2"]').dispatchEvent(new window.Event('click'));
 assert.equal(document.querySelector('[data-pick-game="dota2"]').getAttribute('aria-pressed'),'true');
 assert.equal(document.getElementById('dota-tipps').closest('details').open,true);
 assert.equal(menu.open('cs2-fadenkreuz@customize'),true);
 const card=document.getElementById('cs2-fadenkreuz');
 assert.equal(card.parentElement.dataset.also,'cs2-fadenkreuz');assert.equal(document.querySelectorAll('#cs2-fadenkreuz').length,1);
});
test('Esc schließt ein offenes Untermenü, ohne das Fenster zu schließen',()=>{
 const {window,document}=setup();
 let closed=0;document.addEventListener('keydown',e=>{if(e.key==='Escape')closed++;});
 const button=document.querySelector('.cockpit-area-btn');
 /* Leiste links (13.12.2026): Pfeil rechts öffnet das Untermenü, hoch/runter wechselt den Bereich. */
 button.dispatchEvent(Object.assign(new window.Event('keydown'),{key:'ArrowRight'}));
 assert.equal(document.getElementById('cockpit-flyout-start').hidden,false);
 document.body.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'Escape'}));
 assert.equal(document.getElementById('cockpit-flyout-start').hidden,true);assert.equal(closed,0);
 document.body.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'Escape'}));
 assert.equal(closed,1);
});
test('Untermenü: Einträge folgen der Verfügbarkeit, Trenner nur mit sichtbarer Expertenkarte',()=>{
 const {document,menu}=setup();
 const fly=document.getElementById('cockpit-flyout-games'),set=fly.querySelector('[data-menu-game="cs2"]'),label=set.querySelector('.cockpit-set-expert');
 const entry=id=>fly.querySelector(`[data-entry="${id}"]`);
 assert.equal(label.hidden,false);
 for(const s of ['#cfgs','#skin-tausch','[data-panel="setup"]','[data-panel="jobs"]','[data-panel="demos"]'])document.querySelector(s).hidden=true;menu.filterGames();
 assert.equal(entry('cfgs@games:cs2').hidden,true);assert.equal(label.hidden,true);assert.equal(set.hidden,false);
 document.getElementById('cfgs').hidden=false;menu.filterGames();assert.equal(label.hidden,false);
 document.getElementById('cs2-fadenkreuz').hidden=true;menu.filterGames();
 assert.equal(entry('cs2-fadenkreuz@games:cs2').hidden,true,'ohne CS2-Paket kein CS2-Fadenkreuz-Eintrag');
});
test('Pfeiltasten im Untermenü überspringen in „Einfach“ ausgeblendete Expertenzeilen',()=>{
 const {window,document}=setup();
 const fly=document.getElementById('cockpit-flyout-games');fly.hidden=false;
 let current=null;Object.defineProperty(document,'activeElement',{configurable:true,get:()=>current});
 const entries=[...fly.querySelectorAll('[data-menu-game="cs2"] .cockpit-entry')].filter(n=>!n.hidden);
 for(const n of fly.querySelectorAll('.cockpit-entry'))n.focus=()=>{current=n;};
 const last=entries.filter(n=>!n.hasAttribute('data-expert')).pop(),expert=entries.find(n=>n.hasAttribute('data-expert'));
 assert.ok(last&&expert,'CS2 hat eine Expertenzeile');
 const press=()=>fly.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'ArrowDown'}));
 document.body.classList.add('ui-simple');current=last;press();
 assert.ok(current&&current!==expert&&current!==last,'Einfach: unsichtbare Expertenzeile wird übersprungen');
 document.body.classList.remove('ui-simple');current=last;press();
 assert.ok(current===expert,'Erweitert: Expertenzeile bleibt erreichbar');
});
test('Recoil nachzeichnen ist entfernt: Karte versteckt, kein Menüeintrag (Nutzerwunsch 14.12.2026)',()=>{
 const {document}=setup();
 const card=document.getElementById('cs2-recoil');
 assert.equal(card.hidden,true);assert.ok(!card.classList.contains('cs2-only'),'CS2-Paket blendet sie nicht wieder ein');
 assert.equal(document.querySelector('[data-entry^="cs2-recoil@"]'),null,'kein Eintrag im Untermenü');
 const link=document.getElementById('motion-recoil-link');assert.equal(link.hidden,true);assert.ok(!link.classList.contains('cs2-only'));
 assert.ok(card.contains(document.getElementById('motion-pattern')));
 assert.ok(!document.getElementById('motion-box').contains(document.getElementById('motion-pattern')));
 const reset=document.getElementById('motion-pattern-reset');
 assert.ok(document.getElementById('motion-box').contains(reset)&&!reset.classList.contains('cs2-only'),'Zurücksetzen ohne CS2-Paket möglich');
});

test('Zweiter Zugang: vorheriger Aufklapper schließt, nur einer offen, beide folgen der Verfügbarkeit',()=>{
 const {window,document}=setup();
 const card=document.getElementById('cs2-fadenkreuz'),home=card.closest('.cockpit-fold');
 const door=document.querySelector('[data-also="cs2-fadenkreuz"]');
 home.open=true;door.querySelector('summary').dispatchEvent(new window.Event('click'));
 assert.equal(home.open,false,'Zuhause bleibt nicht leer offen');assert.equal(card.parentElement,door);
 const chat=document.getElementById('fadenkreuz').closest('.cockpit-fold');chat.open=true;
 door.open=true;door.dispatchEvent(new window.Event('toggle'));
 assert.equal(chat.open,false,'immer nur eine Karte offen');
 card.hidden=true;window.companionMenu.filterGames();
 assert.equal(home.hasAttribute('data-unavailable'),true);assert.equal(door.hasAttribute('data-unavailable'),true);
 card.hidden=false;window.companionMenu.filterGames();
 assert.equal(home.hasAttribute('data-unavailable'),false);assert.equal(door.hasAttribute('data-unavailable'),false);
});

test('Favoriten: Stern markiert Karten, der Stern oben zeigt nur sie, Karten werden verschoben und nie kopiert',()=>{
  const {window,document,menu}=setup();
  const saved=[];menu.onFavorites=list=>saved.push(list);
  assert.equal(document.querySelector('[data-menu-page="favorites"] .cockpit-fav-empty').hidden,false,'leerer Zustand mit Hinweis');
  // Nutzerwunsch 13.12.2026: nur ein Stern in der Kopfzeile, direkt links neben „an“/„aus“, kein Textknopf darunter.
  const fold=document.querySelector('#fadenkreuz').closest('.cockpit-fold');
  const star=fold.querySelector(':scope>summary>.cockpit-star');
  assert.ok(star&&star.nextElementSibling.classList.contains('fold-state'),'Stern steht vor dem Zustand');
  assert.equal(star.textContent,'☆');assert.equal(document.querySelectorAll('.cockpit-fav-bar').length,0);
  assert.equal(star.getAttribute('aria-pressed'),'false');
  const wasOpen=fold.open;star.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true}));
  assert.equal(fold.open,wasOpen,'Stern klappt die Karte nicht auf oder zu');assert.equal(star.textContent,'★');
  for(const b of document.querySelectorAll('.cockpit-star'))assert.doesNotMatch(b.getAttribute('aria-label'),/: $/,'Stern ohne Namen');
  assert.equal(JSON.stringify(saved.at(-1)),'["fadenkreuz"]');
  assert.equal(star.getAttribute('aria-pressed'),'true');
  // Zweiter Zugang (CS2-Fadenkreuz steht unter Spiele und Anpassen): Favorit je Karte, nicht je Zugang.
  const cs2=[...document.querySelectorAll('.cockpit-star[data-card="cs2-fadenkreuz"]')];
  assert.ok(cs2.length>=2);cs2[0].dispatchEvent(new window.Event('click'));
  assert.ok(cs2.every(b=>b.getAttribute('aria-pressed')==='true'));
  menu.toggleFavorites();
  const page=document.querySelector('[data-menu-page="favorites"]');
  assert.equal(page.hidden,false);assert.equal(document.querySelector('[data-menu-page="start"]').hidden,true);
  // Nach Bereich gruppiert (Reihenfolge der Bereichsleiste: Spiele vor Anpassen), mit Gruppenkopf und Hinweis.
  const all=[...page.querySelectorAll(':scope>.cockpit-fold')];
  assert.equal(all.map(f=>f.querySelector('.fold-name').firstChild.textContent).join('|'),'CS2-Fadenkreuz|Fadenkreuz-Overlay');
  assert.equal([...page.querySelectorAll(':scope>.cockpit-fav-group')].map(h=>h.textContent).join('|'),'Spiele|Anpassen');
  assert.ok(all[1].querySelector('.fold-hint').textContent.length>0);
  const folds=[all[1],all[0]];
  folds[0].querySelector('summary').dispatchEvent(new window.Event('click'));
  assert.equal(document.getElementById('fadenkreuz').closest('.cockpit-fold'),folds[0]);
  assert.equal(document.querySelectorAll('[id="fadenkreuz"]').length,1);
  // Sprung an die Karte: zurück ins Zuhause unter Anpassen.
  menu.reveal(document.getElementById('fadenkreuz'));
  assert.equal(document.getElementById('fadenkreuz').closest('[data-menu-page]').dataset.menuPage,'customize');
  menu.toggleFavorites();menu.toggleFavorites();
  // Abwählen in der Favoritenansicht holt die Karte heim und entfernt den Eintrag.
  folds[0].querySelector('summary').dispatchEvent(new window.Event('click'));
  folds[0].querySelector('.cockpit-star').dispatchEvent(new window.Event('click'));
  assert.equal(menu.favorites().join(),'cs2-fadenkreuz');
  assert.equal(document.getElementById('fadenkreuz').closest('[data-menu-page]').dataset.menuPage,'customize');
  // Liste aus dem Dienst: unbekannte Kennungen fallen weg.
  menu.setFavorites(['screen-chat','gibt-es-nicht']);
  assert.equal(menu.favorites().join(),'screen-chat');
  assert.equal(document.querySelectorAll('[data-menu-page="favorites"]>.cockpit-fold').length,1);
});

test('Leerer Spiel-Reiter zeigt den Weg zu den Spiel-Paketen',()=>{
  const {document,menu}=setup();
  const note=document.querySelector('[data-menu-page="games"] .cockpit-game-empty');
  assert.ok(note,'Hinweis vorhanden');
  document.getElementById('dota-tipps').hidden=true;
  document.querySelector('[data-pick-game="dota2"]').click();
  assert.equal(note.hidden,false,'ohne Dota-Paket sichtbar');
  document.getElementById('dota-tipps').hidden=false;menu.filterGames();
  assert.equal(note.hidden,true,'mit Paket ausgeblendet');
  note.querySelector('button').click();
  assert.ok(document.getElementById('games').closest('details').open,'Spiel-Pakete geöffnet');
});

test('Video-Werkzeuge bleiben ohne CS2-Paket erreichbar',()=>{
  const {document}=setup();
  const tools=document.getElementById('video-tools');
  assert.equal(tools.closest('.cs2-only'),null,'nicht in einer CS2-Karte');
  assert.ok(tools.closest('#clips'),'in der Karte Clip-Puffer');
});

test('Alles zu CS2 ist unter Spiele › CS2 zu Hause, alte Orte bleiben als zweiter Zugang (Nutzerwunsch 13.12.2026)',()=>{
 const {document}=setup();
 const games=document.querySelector('[data-menu-page="games"]');
 for(const id of ['rundentipps','chat','cs2-fadenkreuz','stats-backlog','auto-highlights','quiz','skin-tausch','cfgs']){
  const card=document.getElementById(id);
  assert.ok(card.closest('[data-menu-page="games"]'),id+' steht unter Spiele');
  assert.equal(card.closest('details').dataset.menuGame,'cs2',id+' gehört zu CS2');
 }
 for(const [id,page] of [['quiz','tecmon']])
  assert.ok(document.querySelector('[data-menu-page="'+page+'"] [data-also="'+id+'"]'),id+' bleibt unter '+page+' erreichbar');
 assert.ok(games);
});

test('Videos stehen je Spiel unter Spiele, Dota 2 und Deadlock tragen ALPHA (Nutzerwunsch 13.12.2026)',()=>{
 const {window,document,menu}=setup();
 assert.equal(document.querySelector('[data-menu-page="videos"]'),null,'kein eigener Bereich Videos');
 for(const id of ['videos','panel-setup','panel-jobs','panel-demos']){
  const card=id.startsWith('panel-')?document.querySelector('[data-panel="'+id.slice(6)+'"]'):document.getElementById(id);
  assert.equal(card.closest('details').dataset.menuGame,'cs2',id+' gehört zu CS2');
 }
 assert.equal(document.getElementById('clips').closest('[data-menu-page]').dataset.menuPage,'games');
 assert.equal(document.getElementById('clips').closest('[data-menu-game]'),null,'Clip-Puffer gilt für alle Spiele');
 assert.equal(document.getElementById('dota-videos').closest('details').dataset.menuGame,'dota2');
 assert.equal(document.getElementById('deadlock-videos').closest('details').dataset.menuGame,'deadlock');
 for(const id of ['dota2','deadlock','fortnite'])assert.ok(document.querySelector('[data-pick-game="'+id+'"] .cockpit-alpha'),id+' ALPHA');
 assert.equal(document.querySelector('[data-pick-game="cs2"] .cockpit-alpha'),null);
 menu.select('games');document.querySelector('[data-pick-game="deadlock"]').dispatchEvent(new window.Event('click'));
 assert.equal(document.getElementById('deadlock-videos').closest('details').hidden,false,'Deadlock zeigt Videos ohne Paket');
});

test('Spiele zeigen erst nur Kacheln mit Icon und Name; Klick zeigt die Optionen (Nutzerwunsch 13.12.2026)',()=>{
 const {window,document,menu}=setup();menu.select('games');
 const page=document.querySelector('[data-menu-page="games"]');
 const tiles=[...page.querySelectorAll('.cockpit-game-tile')];
 assert.deepEqual(tiles.map(t=>t.dataset.pickGame),['cs2','dota2','deadlock','fortnite']);
 for(const t of tiles){assert.equal(t.querySelector('img').getAttribute('src'),'/game-icons/'+t.dataset.pickGame+'.svg');assert.ok(t.querySelector('.cockpit-game-name').textContent);}
 const gameFolds=()=>[...page.querySelectorAll(':scope>.cockpit-fold[data-menu-game]')].filter(f=>!f.hidden);
 assert.equal(gameFolds().length,0,'ohne Klick keine Spieloptionen');
 assert.equal(page.querySelector('.cockpit-game-hint').hidden,false);
 assert.equal(page.querySelector('.cockpit-game-empty').hidden,true,'kein Paket-Hinweis ohne gewähltes Spiel');
 assert.equal(document.getElementById('clips').closest('details').hidden,false,'Für alle Spiele bleibt sichtbar');
 tiles[0].dispatchEvent(new window.Event('click'));
 assert.ok(gameFolds().length>0);assert.ok(gameFolds().every(f=>f.dataset.menuGame==='cs2'));
 assert.equal(page.querySelector('.cockpit-game-hint').hidden,true);
 tiles[0].dispatchEvent(new window.Event('click'));
 assert.equal(gameFolds().length,0,'zweiter Klick klappt wieder zu');
});
test('Alter Sprung auf die Videos-Seite öffnet Spiele › CS2 mit den Aufnahme-Karten',()=>{
 const {document}=setup('#companion-page-videos');
 assert.equal(document.querySelector('[data-menu-page="games"]').hidden,false);
 assert.equal(document.querySelector('[data-panel="jobs"]').closest('details').hidden,false,'Aufträge sichtbar');
});

test('Symbolleiste links: Suche (Strg+K) findet Optionen, Enter öffnet die Karte, Esc schließt nur die Suche',()=>{
 const {window,document}=setup();
 assert.ok(document.querySelector('.cockpit-rail .cockpit-nav'),'Bereiche stehen in der Leiste links');
 assert.ok(document.querySelector('.cockpit-rail .cockpit-search-btn'));
 assert.equal(document.querySelector('.cockpit-topbar'),null,'keine Leiste oben mehr');
 let closed=0;document.addEventListener('keydown',e=>{if(e.key==='Escape')closed++;});
 document.body.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'k',ctrlKey:true}));
 const box=document.querySelector('.cockpit-search'),input=box.querySelector('input');
 assert.equal(box.hidden,false);
 input.value='fadenkreuz';input.dispatchEvent(new window.Event('input'));
 const hits=[...box.querySelectorAll('.cockpit-search-hit strong')].map(n=>n.textContent);
 assert.ok(hits.length>0,'Treffer für Fadenkreuz');
 assert.equal(new Set(hits).size,hits.length,'jede Karte nur einmal, auch mit zweitem Zugang');
 input.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'Escape'}));
 assert.equal(box.hidden,true);assert.equal(closed,0,'Esc schließt nur die Suche, nicht das Fenster');
 document.body.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'k',ctrlKey:true}));
 input.value='fadenkreuz-overlay';input.dispatchEvent(new window.Event('input'));
 input.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'Enter'}));
 assert.equal(box.hidden,true);
 assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false,'Enter öffnet den Bereich der Karte');
 assert.equal(document.getElementById('fadenkreuz').closest('details').open,true);
});
