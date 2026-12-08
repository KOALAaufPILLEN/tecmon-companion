import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';

function setup(hash='',saved){
  const {window,document}=parseHTML(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'));
  const originals=[...document.querySelectorAll('button,input,select,textarea')];
  let changes=0;document.getElementById('share-codes').addEventListener('input',()=>changes++);
  const storage=new Map(saved?[['tecmon-cockpit',JSON.stringify(saved)]]:[]);
  const context=vm.createContext({window,document,Element:window.Element,location:{hash},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  vm.runInContext(readFileSync(new URL('../public/menu.js',import.meta.url),'utf8'),context);
  const menu=window.TecMonCockpit(document);
  return {window,document,menu,originals,changes:()=>changes,stored:()=>JSON.parse(storage.get('tecmon-cockpit')||'{}')};
}
const click=(window,node)=>node.dispatchEvent(new window.Event('click'));
const entry=(document,id)=>document.querySelector(`.cockpit-overview [data-entry="${id}"]`);
test('Cockpit erhält jedes bestehende Eingabefeld und dessen Listener genau einmal',()=>{
  const {window,document,originals,changes}=setup();
  for(const node of originals){assert.ok(document.contains(node),node.id||node.textContent);if(node.id)assert.equal(document.querySelectorAll('[id="'+node.id+'"]').length,1,node.id);}
  assert.deepEqual([...document.querySelectorAll('.cockpit-area-btn')].map(b=>b.textContent),['Start','Spiele','Videos','Anpassen','TecMon','Einstellungen']);
  assert.ok(document.querySelector('#external-updates').closest('[data-menu-page="start"]'));
  assert.ok(document.querySelector('#import').closest('[data-menu-page="videos"]'));
  assert.ok(document.querySelector('#share-codes').closest('[data-menu-page="videos"]'));
  document.getElementById('share-codes').dispatchEvent(new window.Event('input'));
  assert.equal(changes(),1,'Vor dem Umbau gebundener Listener geht verloren');
});
test('Jeder Bereich hat ein Hover-Untermenü und eine Übersicht mit denselben Einträgen (Nutzerwunsch 08.12.2026)',()=>{
  const {document}=setup();
  for(const box of document.querySelectorAll('.cockpit-area')){
    const button=box.querySelector('.cockpit-area-btn'),fly=box.querySelector('.cockpit-flyout');
    assert.equal(button.getAttribute('aria-haspopup'),'true');assert.equal(fly.hidden,true,'Untermenü startet zu');
    const page=document.getElementById(button.getAttribute('aria-controls'));
    const ids=n=>[...n.querySelectorAll('.cockpit-entry')].map(e=>e.dataset.entry);
    assert.ok(ids(fly).length>0,button.textContent);assert.deepEqual(ids(fly),ids(page.querySelector('.cockpit-overview')));
  }
});
test('Hover öffnet das Untermenü, Esc schließt es, ein Eintrag zeigt genau diese Option in der Mitte',()=>{
  const {window,document}=setup();
  window.matchMedia=()=>({matches:true});
  const box=[...document.querySelectorAll('.cockpit-area')].find(b=>b.textContent.startsWith('Anpassen')),fly=box.querySelector('.cockpit-flyout');
  box.dispatchEvent(new window.Event('mouseenter'));assert.equal(fly.hidden,false);
  assert.equal(box.querySelector('.cockpit-area-btn').getAttribute('aria-expanded'),'true');
  const esc=new window.Event('keydown',{bubbles:true});esc.key='Escape';let leaked=false;document.addEventListener('keydown',()=>{leaked=true;});
  fly.dispatchEvent(esc);assert.equal(fly.hidden,true);assert.equal(leaked,false,'Esc schließt nur das Untermenü, nicht das Fenster');
  box.dispatchEvent(new window.Event('mouseenter'));
  click(window,fly.querySelector('[data-entry="fadenkreuz@customize"]'));
  assert.equal(fly.hidden,true);
  const page=document.querySelector('[data-menu-page="customize"]');
  assert.equal(page.hidden,false);assert.equal(page.dataset.view,'item');
  const card=document.getElementById('fadenkreuz'),fold=card.closest('.cockpit-fold');
  assert.equal(fold.open,true);assert.ok(fold.hasAttribute('data-active'));
  assert.equal([...page.querySelectorAll(':scope>.cockpit-fold[data-active]')].length,1,'nur eine Option in der Mitte');
  assert.equal(page.querySelector('.cockpit-stage-title h2').textContent,'Fadenkreuz-Overlay');
  assert.match(page.querySelector('.cockpit-crumb').textContent,/Anpassen › Fadenkreuz/);
  assert.deepEqual([...page.querySelectorAll('.cockpit-rail-tab')].map(b=>b.textContent),['Fadenkreuz-Overlay','CS2-Fadenkreuz']);
  click(window,page.querySelector('.cockpit-back'));assert.equal(page.dataset.view,'overview');assert.equal(fold.open,false);
});
test('„Anpassen“ bündelt alle Gestaltungsoptionen, Funktionen bleiben bei ihrem Bereich',()=>{
  const {window}=setup();
  const list=window.companionMenu.entries(),at=area=>list.filter(e=>e.area===area).map(e=>e.label);
  assert.deepEqual(JSON.parse(JSON.stringify(at('customize'))),['TecMon gestalten','Sprechblase & Größe','Fadenkreuz-Overlay','CS2-Fadenkreuz','Chat-Overlay','Chat-Fenster & Sprechblase','Skins & Agenten für Videos']);
  for(const id of ['tecmon-gestalten','tecmon-sprechblase','fadenkreuz','chat-overlay-card','chat-fenster'])
    assert.equal(window.document.getElementById(id).closest('[data-menu-page]').dataset.menuPage,'customize',id);
  assert.equal(window.document.getElementById('cs2-fadenkreuz').closest('[data-menu-page]').dataset.menuPage,'games');
  assert.equal(window.document.getElementById('rundentipps').closest('[data-menu-page]').dataset.menuPage,'games');
});
test('Spielauswahl trennt Optionen und Paketverwaltung, einschließlich weiterer Pakete',()=>{
  const {window,document,menu}=setup();
  for(const id of ['cs2','dota2','wardogs','deadlock']){const row=document.createElement('li');row.dataset.package=id;document.getElementById('game-library').append(row);}
  click(window,entry(document,'games@games:dota2'));
  assert.equal(document.getElementById('games').closest('.cockpit-fold').hasAttribute('data-active'),true);
  assert.equal(document.querySelector('[data-package="cs2"]').hidden,true);
  assert.equal(document.querySelector('[data-package="dota2"]').hidden,false);
  assert.ok(document.querySelector('.cockpit-overview [data-menu-game="dota2"]').hasAttribute('data-current'));
  menu.open('games@games:other');
  assert.equal(document.querySelector('[data-package="deadlock"]').hidden,false);
  assert.equal(document.querySelector('[data-package="dota2"]').hidden,true);
  document.getElementById('dota-tipps').hidden=false;menu.open('dota-tipps@games:dota2');
  const page=document.querySelector('[data-menu-page="games"]');
  assert.deepEqual([...page.querySelectorAll('.cockpit-rail-tab')].map(b=>b.textContent),['Dota-2-Tipps','Paket verwalten']);
});
test('Direkte Menüsprünge öffnen Zielseite und Spiel ohne vorhandene Eingaben zu verlieren',()=>{
  const {document,menu}=setup('#fadenkreuz');
  assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
  assert.equal(document.getElementById('fadenkreuz').closest('details').open,true);
  const input=document.getElementById('share-codes');input.value='unfertiger Entwurf';
  menu.openAdvanced('demos');
  assert.equal(document.querySelector('[data-menu-page="videos"]').hidden,false);
  assert.equal(input.value,'unfertiger Entwurf');
  document.getElementById('dota-tipps').hidden=false;menu.reveal(document.getElementById('dota-tipps'));
  assert.equal(document.querySelector('[data-menu-page="games"]').hidden,false);
  assert.ok(document.getElementById('dota-tipps').closest('.cockpit-fold').hasAttribute('data-active'));
  menu.reveal(document.getElementById('companion-page-tecmon'));
  assert.equal(document.querySelector('[data-menu-page="tecmon"]').dataset.view,'overview');
});
test('Alte Sprünge auf „Overlays“ landen bei „Anpassen“',()=>{
  const {document}=setup('#companion-page-overlays');
  assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
});
test('Erweitert-Einträge stehen immer am Ende ihrer Gruppe, Titel sind feste Namen mit Zustand rechts',()=>{
  const {document}=setup();
  for(const set of document.querySelectorAll('.cockpit-set')){
    const kids=[...set.children].filter(n=>n.matches('.cockpit-entry'));const first=kids.findIndex(n=>n.hasAttribute('data-expert'));
    if(first<0)continue;
    assert.ok(kids.slice(first).every(n=>n.hasAttribute('data-expert')),set.getAttribute('aria-label')+': Erweitert mitten in der Gruppe');
    assert.ok(set.querySelector('.cockpit-set-expert[data-expert]'),'Trenner fehlt');
  }
  const clips=document.getElementById('clips').closest('.cockpit-fold');
  assert.equal(clips.querySelector('.fold-name').textContent,'Clip-Puffer');
  assert.equal(clips.querySelector('.fold-state').textContent,'aus');
  assert.equal(entry(document,'clips@videos').querySelector('.cockpit-entry-state').textContent,'aus');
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
  assert.equal(document.querySelector('[data-menu-page="videos"]').hidden,false);
  menu.select('overlays');
  assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
  menu.open('clips@videos');assert.equal(JSON.parse(storage.get('tecmon-cockpit')).item,'clips@videos','gewählte Option bleibt gemerkt');
});
test('CS2 native crosshair belongs to Games/CS2 with values before imports; second access under Anpassen',()=>{
 const {window,document}=setup('#cs2-fadenkreuz');
 const card=document.getElementById('cs2-fadenkreuz');
 assert.equal(card.closest('[data-menu-page]').dataset.menuPage,'games');
 assert.equal(card.closest('[data-menu-game]').dataset.menuGame,'cs2');
 assert.equal(card.closest('details').open,true);
 const controls=[...card.querySelectorAll('input,select,textarea')].map(n=>n.id);
 assert.ok(controls.indexOf('cs2-crosshair-size')<controls.indexOf('crosshair-cfg-text'));
 window.companionMenu.open('cs2-fadenkreuz@customize');
 assert.equal(card.closest('[data-menu-page]').dataset.menuPage,'customize');assert.equal(document.querySelectorAll('#cs2-fadenkreuz').length,1);
});
test('Recoil nachzeichnen ist eine eigene CS2-Option und fehlt im allgemeinen Experiment (Nutzerwunsch 08.12.2026)',()=>{
 const {window,document}=setup();
 const card=document.getElementById('cs2-recoil');
 assert.ok(card.classList.contains('cs2-only'),'nur mit CS2-Paket');
 assert.equal(card.closest('[data-menu-page]').dataset.menuPage,'games');assert.equal(card.closest('[data-menu-game]').dataset.menuGame,'cs2');
 assert.ok(card.contains(document.getElementById('motion-pattern')),'Waffenwahl liegt bei CS2');
 assert.ok(!document.getElementById('motion-box').contains(document.getElementById('motion-pattern')));
 assert.ok(document.getElementById('motion-recoil-link').classList.contains('cs2-only'));
 card.hidden=true;window.companionMenu.filterGames();
 assert.equal(entry(document,'cs2-recoil@games:cs2').hidden,true,'ohne CS2 kein Eintrag');
});
test('Fortgeschrittene-Trenner verschwinden mit ihren Einträgen',()=>{
 const {window,document}=setup();
 const set=document.querySelector('.cockpit-overview [data-menu-game="cs2"]');
 assert.ok(set.querySelector('.cockpit-set-expert'));
 document.getElementById('cfgs').hidden=true;window.companionMenu.filterGames();
 assert.equal(entry(document,'cfgs@games:cs2').hidden,true);
 assert.equal(set.hidden,false,'andere CS2-Einträge bleiben');
 assert.equal(set.querySelector('.cockpit-set-expert').hidden,true,'Trenner ohne sichtbare Expertenkarte');
 document.getElementById('cfgs').hidden=false;window.companionMenu.filterGames();assert.equal(entry(document,'cfgs@games:cs2').hidden,false);
 assert.equal(set.querySelector('.cockpit-set-expert').hidden,false);
});
test('Esc schließt ein offenes Untermenü auch ohne Fokus darin und erreicht dann nicht das Fenster',()=>{
 const {window,document}=setup();
 let closed=0;document.addEventListener('keydown',e=>{if(e.key==='Escape')closed++;});
 const box=document.querySelector('.cockpit-area');const fly=box.querySelector('.cockpit-flyout');
 window.matchMedia=()=>({matches:true});box.dispatchEvent(new window.Event('mouseenter'));
 if(fly.hidden){box.querySelector('.cockpit-area-btn').dispatchEvent(Object.assign(new window.Event('keydown'),{key:'ArrowDown'}));}
 assert.equal(fly.hidden,false);
 document.body.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'Escape'}));
 assert.equal(fly.hidden,true);assert.equal(closed,0,'Esc schließt nur das Untermenü');
 document.body.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true}),{key:'Escape'}));
 assert.equal(closed,1,'ohne offenes Untermenü schließt Esc wie bisher');
});
test('Bereichssprung zeigt die Übersicht statt der zuletzt gewählten Option',()=>{
 const {document,menu}=setup();
 menu.open('clips@videos');menu.select('start');menu.overview('videos');
 const page=document.querySelector('[data-menu-page="videos"]');
 assert.equal(page.hidden,false);assert.equal(page.dataset.view,'overview');
});
test('Gemerkte Spiel-Option wartet auf die Paketantwort',()=>{
 const {window,document,stored}=setup('',{page:'games',game:'dota2',item:'dota-tipps@games:dota2'});
 const card=document.getElementById('dota-tipps');assert.equal(card.hidden,true,'Dota-Karte startet versteckt');
 const page=document.querySelector('[data-menu-page="games"]');
 assert.equal(page.dataset.view,'overview');
 assert.equal(stored().item,'dota-tipps@games:dota2','Auswahl bleibt gemerkt');
 card.hidden=false;window.companionMenu.filterGames();
 assert.equal(page.dataset.view,'item');assert.equal(page.querySelector('[data-active]').contains(card),true);
});
test('Ohne CS2-Paket lässt sich ein gespeichertes Spraymuster im Experiment zurücksetzen',()=>{
 const {document}=setup();
 const reset=document.getElementById('motion-pattern-reset');
 assert.ok(reset&&!reset.classList.contains('cs2-only'),'Zurücksetzen hängt nicht am CS2-Paket');
 assert.ok(document.getElementById('motion-box').contains(reset));
 assert.ok(document.getElementById('motion-pattern-general'));
});
test('Chat-Overlay hat einen zweiten Zugang unter Spiele → CS2 und wird nie kopiert (Nutzerwunsch 05.12.2026)',()=>{
 const {window,document,menu}=setup();
 const card=document.getElementById('chat-overlay-card'),home=card.closest('.cockpit-fold');
 assert.equal(home.closest('[data-menu-page]').dataset.menuPage,'customize');
 const door=document.querySelector('[data-menu-page="games"] [data-also="chat-overlay-card"]');
 assert.ok(door,'Zugang unter Spiele fehlt');assert.equal(door.dataset.menuGame,'cs2');
 assert.equal(door.querySelector('.fold-name').textContent,'Chat-Overlay');
 const slider=document.getElementById('chat-look-width');let changes=0;slider.addEventListener('change',()=>changes++);
 menu.open('chat-overlay-card@games:cs2');
 assert.equal(card.parentElement,door);assert.equal(document.querySelectorAll('#chat-overlay-card').length,1);
 slider.dispatchEvent(new window.Event('change'));assert.equal(changes,1);
 menu.open('chat-overlay-card@customize');
 assert.equal(card.parentElement,home);
 menu.open('chat-overlay-card@games:cs2');
 menu.reveal(document.getElementById('chat-overlay-move'));
 assert.equal(card.parentElement,home,'Sprung auf das Overlay führt zu Anpassen');
 assert.equal(document.querySelector('[data-menu-page="customize"]').hidden,false);
});
test('Zweiter Zugang folgt der Verfügbarkeit der Karte',()=>{
 const {window,document}=setup();
 const card=document.getElementById('chat-overlay-card'),home=card.closest('.cockpit-fold');
 const door=document.querySelector('[data-also="chat-overlay-card"]');
 card.hidden=true;window.companionMenu.filterGames();
 assert.equal(home.hasAttribute('data-unavailable'),true);assert.equal(door.hasAttribute('data-unavailable'),true);
 card.hidden=false;window.companionMenu.filterGames();
 assert.equal(home.hasAttribute('data-unavailable'),false);assert.equal(door.hasAttribute('data-unavailable'),false);
});
