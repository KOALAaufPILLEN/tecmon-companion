// Esc closes only our own native popup, never sends a key to a game.
document.addEventListener("keydown",e=>{if(e.key==="Escape")window.chrome?.webview?.postMessage("menu-close");});
if(new URLSearchParams(location.search).get('desktop')==='1'){
  document.body.classList.add('desktop-panel');
}
const token = document.querySelector('meta[name="tecmon-token"]').content;
const $ = id => document.getElementById(id);
const drafts = new Map();
let signature = '';
let bridgeSignature = '';
let downloadSignature = '';
let restarting = false;
/* Versteckt (Linksklick-Fenster zu, Browser-Tab im Hintergrund): keine regelmäßigen Abfragen (Optimierung 15.12.2026,
   PC-Messung: verstecktes Menü hielt rund 38 % eines Kerns). Wird es wieder sichtbar, läuft jede Abfrage einmal sofort.
   Die Figur meldet Zeigen/Verstecken über window.tecmonPanelVisible, der Browser über visibilitychange. */
let panelHidden=false;const pollers=new Set();
const asleep=()=>panelHidden||document.hidden;
function poll(fn,ms){pollers.add(fn);return setInterval(()=>{if(!asleep()&&!restarting)fn();},ms);}
function wakeUp(){if(!asleep()&&!restarting)for(const fn of pollers)fn();}
document.addEventListener('visibilitychange',wakeUp);
window.tecmonPanelVisible=visible=>{const was=asleep();panelHidden=!visible;if(was)wakeUp();};
let latestState;
function advanced(show) {
  if(show&&window.companionMenu){window.companionMenu.openAdvanced('updates');return;}
  $('advanced-panel').hidden=!show;
  $('advanced-toggle').setAttribute('aria-expanded',String(show));
  $('advanced-toggle').textContent=show?'Erweitert schließen':'Erweitert';
}
function tab(name) {
  for(const button of document.querySelectorAll('.tab')) button.setAttribute('aria-selected',String(button.dataset.tab===name));
  for(const panel of document.querySelectorAll('.tab-panel')) panel.hidden=panel.dataset.panel!==name;
}
for(const button of document.querySelectorAll('.tab')) button.addEventListener('click',()=>tab(button.dataset.tab));
function showAdvanced(name){if(window.companionMenu){window.companionMenu.openAdvanced(name);return;}advanced(true);tab(name);$('advanced-panel').scrollIntoView({behavior:'smooth'});}
$('advanced-toggle').addEventListener('click',()=>advanced($('advanced-panel').hidden));
function overview(state) {
  const devices=state.bridge?.devices || [];
  const pending=state.bridge?.pending || [];
  $('connection-heading').textContent=pending.length?'Verbindung bestätigen':devices.length?'Browser-Verbindung eingerichtet':'Noch nicht verbunden';
  $('connection-note').textContent=pending.length?'Vergleiche den Code auf der Webseite und bestätige die Anfrage hier.':devices.length?'Download und Aufnahme startest du auf der Webseite. Du kannst dieses Fenster minimieren; der Companion muss weiterlaufen.':'Öffne TecMon und wähle „Companion verbinden“. Bestätige den angezeigten Code einmal hier.';
  document.querySelector('.connection-summary').classList.toggle('is-connected',devices.length>0);
  if($('capture-hidden')&&!$('capture-hidden').disabled)$('capture-hidden').checked=state.hiddenCapture===true;
  const jobs=state.jobs || [];
  const downloads=state.downloads || [];
  const running=jobs.find(j=>['preparing','downloading','analyzing','recording','branding'].includes(j.status));
  const loading=downloads.find(d=>['queued','downloading'].includes(d.status));
  const latest=jobs.at(-1);
  const lastDownload=downloads.at(-1);
  $('activity-progress').hidden=!state.active;
  $('activity-count').textContent=`${jobs.filter(j=>j.status==='done' && j.files.length).length} Videos · ${downloads.filter(d=>d.status==='done').length} Demos`;
  $('activity-heading').textContent=state.active?(statuses[running?.status] || (loading?'DEMO WIRD GELADEN':'Auftrag läuft …')):latest?.status==='error'||lastDownload?.status==='error'?'Auftrag fehlgeschlagen':latest?.status==='done'?'Auftrag fertig':latest?.status==='ready'?'Manueller Auftrag importiert':'Bereit für den nächsten Auftrag';
  $('activity-note').textContent=state.active?(running?.job.title || 'Der Companion arbeitet lokal. Den Fortschritt siehst du auch auf der Webseite.'):latest?.status==='error'||lastDownload?.status==='error'?'Die Details findest du unter „Erweitert“ im Aufnahme- oder Download-Protokoll.':latest?.status==='done'?'Das Ergebnis steht bereit. Auf der Webseite gestartete Videos werden dort automatisch übernommen; lokale Aufträge findest du unter „Erweitert“.':latest?.status==='ready'?'Öffne „Erweitert“, um die Originaldemo zu wählen und den importierten Auftrag zu starten.':'Aufnahme-Tools starten erst bei Bedarf. Wähle deine Highlights auf TecMon.';
  if(state.updates?.appBusy){$('activity-heading').textContent='COMPANION-UPDATE';$('activity-note').textContent=state.updates.progress?.message||'Update wird vorbereitet …';}
}
async function api(url, body) {
  const response = await fetch(url, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-tecmon-token': token, ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  // Neuer Sitzungsschlüssel nach Neustart des Dienstes (z. B. Update): Seite einmal neu laden.
  if (response.status === 401) { let last = 0; try { last = Number(sessionStorage.getItem('tecmon-reload') || 0); sessionStorage.setItem('tecmon-reload', String(Date.now())); } catch {} if (Date.now() - last > 30000) { location.reload(); return new Promise(() => {}); } }
  const result = await response.json(); if (!response.ok) throw new Error(result.error); return result;
}
function notice(error) { $('notice').textContent = error.message || String(error); }
function el(tag, text, className) { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; }
// Chattexte, Spielernamen und übersetzte Antworten nie durch die Oberflächen-Übersetzung schicken.
function raw(node) { node.setAttribute('translate', 'no'); return node; }
const statuses = { preparing:'VISUALS WERDEN GEPRÜFT', branding:'VIDEO-BRANDING LÄUFT', ready: 'BEREIT', analyzing: 'DEMO WIRD GEPRÜFT', recording: 'AUFNAHME LÄUFT', done: 'FERTIG', error: 'FEHLER', downloading:'DEMO WIRD GELADEN' };
const tipLabels={economy:'Wirtschaft',buy:'Kauf-Check',death:'Nach dem Tod',habit:'Gewohnheit',mindset:'Kopf',summary:'Zusammenfassung',weapon:'Waffe',map:'Map',warmup:'Aufwärmen',praise:'Stark',history:'Deine Matches',team:'Team',farm:'Farm',buyback:'Buyback',actives:'Items',gold:'Gold'};
let tipsSignature='';let featuresSignature='';
function gameTips(gsi){
  if(!gsi)return;
  $('tips-heading').textContent=!gsi.enabled?'Rundentipps sind aus':gsi.connected?`Live: ${gsi.map||'Hauptmenü'}${gsi.side?` · ${gsi.side}`:''}`:'Eingeschaltet · wartet auf CS2';
  const toggle=$('tips-toggle');toggle.textContent=gsi.enabled?'Ausschalten':'Einschalten';toggle.className=gsi.enabled?'subtle':'';toggle.disabled=!gsi.enabled&&!gsi.available;
  /* Fehler bleiben auch in der Ansicht „Einfach“ sichtbar (sonst ist die lange Erklärung dort ausgeblendet). */
  const problem=gsi.error?`Konfiguration konnte nicht geschrieben werden: ${gsi.error}`:!gsi.available&&!gsi.enabled?'CS2 wurde auf diesem PC nicht gefunden.':'';
  if(problem){$('tips-note').textContent=problem;$('tips-note').removeAttribute('data-expert');}
  const featureNext=JSON.stringify(gsi.features||[]);
  if(featureNext!==featuresSignature){
    featuresSignature=featureNext;
    const boxes=(gsi.features||[]).map(f=>{const label=el('label');const box=document.createElement('input');box.type='checkbox';box.checked=f.enabled;box.addEventListener('change',async()=>{if(box.checked&&f.notice&&!confirm(`${f.label}\n\n${f.notice}\n\nTrotzdem einschalten?`)){box.checked=false;return;}box.disabled=true;try{await api('/api/gsi/features',{features:{[f.id]:box.checked}});await refresh();}catch(error){notice(error);box.checked=!box.checked;}finally{box.disabled=false;}});label.append(box,document.createTextNode(f.label));if(f.notice)label.append(el('small',f.notice));return label;});
    $('tips-features').replaceChildren(...boxes);
  }
  const account=(gsi.insights||[])[0];
  $('tips-insights').textContent=account?`Match-Auswertung von TecMon: ${account.matches} Matches auf ${account.maps} Maps, übertragen am ${new Date(account.updatedAt).toLocaleString('de-DE')}. Öffne „Meine Stats“ auf TecMon, um sie zu aktualisieren.`:'Noch keine Match-Auswertung von TecMon. Öffne bei verbundenem Companion „Meine Stats“ auf TecMon, dann kommen Tipps aus deinen bisherigen Matches dazu.';
  $('tips-insights-clear').hidden=!account;
  const next=JSON.stringify((gsi.history||[]).map(t=>t.id));
  if(next===tipsSignature)return;tipsSignature=next;
  const items=(gsi.history||[]).slice(0,5).map(t=>{const li=el('li','','tip-item');li.append(el('small',tipLabels[t.category]||'Tipp'),document.createTextNode(t.text));return li;});
  $('tips-list').replaceChildren(...items);
}
$('tips-insights-clear').addEventListener('click',async()=>{const button=$('tips-insights-clear');button.disabled=true;try{await api('/api/gsi/insights/clear',{});await refresh();}catch(error){notice(error);}finally{button.disabled=false;}});
$('tips-toggle').addEventListener('click',async()=>{const button=$('tips-toggle');button.disabled=true;try{const on=latestState?.gsi?.enabled;const result=await api(on?'/api/gsi/disable':'/api/gsi/enable',on?{}:{confirm:true});notice({message:result.message});await refresh();}catch(error){notice(error);}finally{button.disabled=false;}});
/* Desktop-Figur: Darstellung und Schalter, gespeichert im Companion (desktop.json). */
let figureState,savedLanguage;
function showFigure(desktop){
  figureState=desktop;
  if(!favoriteSaves&&Array.isArray(desktop.favorites))window.companionMenu?.setFavorites(desktop.favorites);
  // Beim ersten Stand zeigt die Auswahl die gespeicherte Sprache, auch wenn ihr Katalog fehlte und die Seite deutsch blieb.
  // Ändert eine andere offene Seite die Sprache, nie selbst neu laden (ungespeicherte Entwürfe gingen verloren): nur
  // einmal Bescheid geben; die Auswahl bleibt auf der Sprache dieser Seite, die neue Wahl lädt dann neu.
  if(desktop.language){
    const pick=$('ui-language');
    if(savedLanguage===undefined){if(pick&&!pick.disabled){pick.value=desktop.language;pick.dataset.shown=pick.value;}}
    else if(desktop.language!==savedLanguage&&!pick?.disabled)notice({message:'Die Sprache wurde in einem anderen Fenster geändert. Wähle sie hier erneut, um diese Seite neu zu laden.'});
    savedLanguage=desktop.language;
  }
  for(const control of document.querySelectorAll('[data-appearance]')){
    if(control.disabled||document.activeElement===control)continue;
    const value=desktop[control.dataset.appearance];
    if(control.type==='checkbox')control.checked=value!==false;
    else control.value=control.type==='color'?'#'+value:value;
  }
  updateAppearancePreview();
  for(const [id,key,fallback] of [['figure-menu-key','menuKey','none'],['figure-menu-modifier','menuModifier','none'],['figure-bubble-placement','bubblePlacement','both']])if($(id)&&!$(id).disabled)$(id).value=desktop[key]??fallback;
  if($('figure-motion'))$('figure-motion').value=desktop.motion||(desktop.wander===false?'still':'chill');
  for(const b of document.querySelectorAll('#figure-quality [data-quality]'))b.setAttribute('aria-checked',String(b.dataset.quality===desktop.quality));
  for(const box of document.querySelectorAll('.figure-flags [data-flag]'))if(!box.disabled)box.checked=!!desktop[box.dataset.flag];
  applyUi(desktop.ui);
  const hint=document.querySelector('[data-fold="cat-figur"] .cat-hint');
  if(hint)hint.textContent=`Ansicht ${desktop.ui==='simple'?'Einfach':'Erweitert'} · Figur ${desktop.quality==='low'?'Bilder':'3D'}${desktop.autostart?' · Autostart':''}`;
  if(Number.isInteger(desktop.tutorial)&&desktop.tutorial<TOUR_VERSION&&!tourOffered){tourOffered=true;startTutorial();}
}
async function figureSettings(change,control){
  if(control)control.disabled=true;
  try{const r=await api('/api/desktop/settings',change);if(control)control.disabled=false;showFigure(r.desktop);}
  catch(error){notice(error);if(control)control.disabled=false;if(figureState)showFigure(figureState);}
}
$('figure-motion')?.addEventListener('change',e=>figureSettings({motion:e.target.value},e.target));
/* Spiele erkennen (Nutzerwunsch 17.12.2026): Regeln je Programmname in desktop.json (gameRules), „Kein Spiel“ für Werkzeuge. */
const GAME_WHY={list:'bekanntes Spiel',store:'Spieleordner',fullscreen:'Vollbild',marked:'von dir markiert',rule:'deine Regel'};
let gameRulesKey='';
function showGameRules(state){
  const list=$('game-rules-list'),last=$('game-rules-last');if(!list||!last||!state.desktop)return;
  const rules=state.desktop.gameRules||{},game=state.desktopRuntime?.game||'',why=state.desktopRuntime?.gameWhy||'';
  const key=JSON.stringify([rules,game,why]);if(key===gameRulesKey)return;gameRulesKey=key;
  last.replaceChildren();
  if(game){const name=el('b',game);name.setAttribute('translate','no');last.append(el('span','Zuletzt als Spiel erkannt:'),name,el('span',GAME_WHY[why]||'Spiel'));
    if(rules[game]!=='exclude'){const b=el('button','Kein Spiel');b.type='button';b.className='subtle';b.addEventListener('click',()=>saveGameRule(game,'exclude',b));last.append(' ',b);}}
  else last.append(el('span','Seit dem Start noch kein Spiel erkannt.'));
  list.replaceChildren();
  for(const [name,mode] of Object.entries(rules).sort((a,b)=>a[0].localeCompare(b[0]))){
    const row=el('li'),label=el('b',name);label.setAttribute('translate','no');
    const remove=el('button','Entfernen');remove.type='button';remove.className='subtle';remove.addEventListener('click',()=>saveGameRule(name,'',remove));
    row.append(label,el('span',mode==='exclude'?'Kein Spiel':'Immer ein Spiel'),remove);list.append(row);
  }
}
async function saveGameRule(name,mode,control){
  const rules={...(figureState?.gameRules||{})};const app=String(name||'').trim().toLowerCase().replace(/\.exe$/,'');
  if(!app){notice({message:'Bitte den Programmnamen eintragen, zum Beispiel crosshairx.'});return;}
  if(mode)rules[app]=mode;else delete rules[app];
  await figureSettings({gameRules:rules},control);gameRulesKey='';
}
$('game-rules-add')?.addEventListener('click',e=>saveGameRule($('game-rules-app').value,$('game-rules-mode').value,e.currentTarget).then(()=>{$('game-rules-app').value='';}));
if($('figure-menu-key'))for(const key of [...Array.from({length:12},(_,i)=>`F${i+1}`),...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','Home','End','Insert','PageUp','PageDown','Pause']){const option=el('option',key);option.value=key;$('figure-menu-key').append(option);}
for(const [id,key] of [['figure-menu-key','menuKey'],['figure-menu-modifier','menuModifier'],['figure-bubble-placement','bubblePlacement']])$(id)?.addEventListener('change',e=>figureSettings({[key]:e.target.value},e.target));
for(const b of document.querySelectorAll('#figure-quality [data-quality]'))b.addEventListener('click',()=>figureSettings({quality:b.dataset.quality}));
for(const box of document.querySelectorAll('.figure-flags [data-flag]'))box.addEventListener('change',()=>figureSettings({[box.dataset.flag]:box.checked},box));
/* Leistung und Stream (Nutzerwunsch 17.12.2026): Presets, Leistungstest und „Im Stream unsichtbar“. Der Test misst nur und
   schlägt vor; umgestellt wird erst mit „Empfehlung übernehmen“ oder einem Klick auf ein Preset. */
const PERF_NAMES={eco:'Sparsam',balanced:'Ausgewogen',gaming:'Gaming',highend:'Highend',custom:'Eigene Einstellung'};
const PERF_STEPS={hardware:'Hardware wird gelesen …',figure:'Figur wird gemessen …',ocr:'Texterkennung wird gemessen …',fast:'Übersetzer „Schnell“ wird gemessen …',balanced:'Übersetzer „Ausgewogen“ wird gemessen …',exact:'Übersetzer „Genau“ wird gemessen …'};
const PERF_NOTES={'weak-pc':'Wenige Prozessorkerne oder wenig Arbeitsspeicher: TecMon sollte beim Spielen möglichst wenig rechnen.','slow-figure':'Die 3D-Figur braucht auf diesem PC viel Zeit je Bild. Sparsam zeichnet sie einfacher.','no-gpu':'Keine eigene Grafikkarte gefunden: Ausgewogen und Genau laufen dann auf dem Prozessor und sind langsam.','weak-cpu':'Höchstens 8 Prozessor-Threads: In grafisch aufwendigen Spielen kann jede Zusatzaufgabe Bilder kosten. Im Zweifel Sparsam wählen.','slow-hymt3':'„Ausgewogen“ braucht hier über 1,5 s je Zeile.','slow-gemma':'„Genau“ braucht hier über 1,5 s je Zeile, darum nicht Highend.'};
const PERF_MISSING={balanced:'Hy-MT3 ist nicht geladen; bis dahin übersetzt „Schnell“. Laden unter Übersetzer › Lokale Übersetzer.',exact:'Gemma ist nicht geladen; bis dahin nimmt das Preset den besten geladenen Übersetzer. Laden unter Übersetzer › Lokale Übersetzer.'};
let perfKey='';
const perfMs=v=>Number.isFinite(v)?(v>=1000?`${(v/1000).toLocaleString('de-DE',{maximumFractionDigits:1})} s`:`${Math.round(v)} ms`):'–';
function perfTranslatorText(r){
  if(!r)return '–';if(r.skipped==='missing')return 'nicht geladen';if(r.skipped==='same')return 'nicht nötig (Sprache Englisch)';if(r.skipped)return 'übersprungen';if(r.error)return r.error;
  return `${perfMs(r.ms)} je Zeile`+(Number.isFinite(r.loadMs)&&r.loadMs>50?` · Start ${perfMs(r.loadMs)}`:'')+(r.cpu?' · auf dem Prozessor':r.integrated?' · eingebaute Grafik':'');
}
function showPerformance(state){
  const p=state.performance;if(!p||!$('perf-presets'))return;
  const d=state.desktop||{},cpu=state.desktopRuntime?.cpu;
  const key=JSON.stringify([p,d.streamSafe,state.desktopRuntime?.captureFailed,cpu]);if(key===perfKey)return;perfKey=key;
  const rec=p.result?.recommendation?.preset||'';
  for(const b of document.querySelectorAll('#perf-presets [data-preset]')){b.setAttribute('aria-pressed',String(b.dataset.preset===p.preset));b.dataset.recommended=String(b.dataset.preset===rec);b.disabled=!!p.running;}
  $('perf-badge').textContent=PERF_NAMES[p.preset]||PERF_NAMES.custom;
  const active=(p.presets||[]).find(x=>x.id===p.preset);
  $('perf-current').textContent=(p.preset==='custom'?'Du hast einzelne Werte selbst eingestellt. Ein Klick auf ein Preset stellt alles darauf um.':`Aktiv: ${PERF_NAMES[p.preset]}.`)+(active?.missing?' '+PERF_MISSING[active.missing]:'')+(Number.isFinite(cpu)?` Die Figur braucht gerade ${cpu.toLocaleString('de-DE')} % eines Prozessorkerns.`:'');
  $('perf-run').disabled=!!p.running;$('perf-run').textContent=p.running?'Test läuft …':p.result?'Erneut testen':'Leistungstest starten';
  $('perf-undo').hidden=!p.canUndo||!!p.running;
  $('perf-status').textContent=p.running?(PERF_STEPS[p.running.step]||'Test läuft …')+' Bitte kurz warten, das dauert bis zu einer Minute.':p.error?`Test nicht möglich: ${p.error}`:p.result?`Zuletzt getestet: ${new Date(p.result.at).toLocaleString('de-DE')}`:'Noch nicht getestet. Am besten ohne laufendes Spiel testen.';
  const r=p.result;$('perf-result').hidden=!r;
  if(r){
    const rows=$('perf-rows');rows.replaceChildren();
    const row=(name,text)=>{const li=el('li');li.append(el('b',name),el('span',text));rows.append(li);};
    const hw=r.hardware||{};const gpu=(hw.gpus||[]).filter(g=>!g.integrated).sort((a,b)=>b.mib-a.mib)[0];
    const hwText=el('span',`${hw.cpu||'Prozessor'} · ${hw.threads||'?'} Threads · ${hw.ramGb||'?'} GB`+(gpu?` · ${gpu.name} (${Math.round(gpu.mib/1024)} GB)`:' · keine eigene Grafikkarte'));raw(hwText);
    const hwRow=el('li');hwRow.append(el('b','PC'),hwText);rows.append(hwRow);
    row('Figur',r.figure?.poseMs!=null?`${perfMs(r.figure.poseMs)} je neuer Haltung (Mausblick bis 15 je Sekunde)`:r.figure?.skipped==='low'?'einfache Darstellung, kaum Last':'nicht gemessen (Figur nicht verbunden)');
    row('Chat lesen',r.ocr?.ms!=null?`${perfMs(r.ocr.ms)} je Foto des Chatbereichs`:r.ocr?.error||'nicht gemessen');
    row('Übersetzer Schnell',perfTranslatorText(r.translators?.fast));
    row('Übersetzer Ausgewogen',perfTranslatorText(r.translators?.balanced));
    row('Übersetzer Genau',perfTranslatorText(r.translators?.exact));
    const notes=(r.recommendation?.notes||[]).map(n=>PERF_NOTES[n]).filter(Boolean);
    $('perf-advice').textContent=rec?`Empfehlung: ${PERF_NAMES[rec]}.`+(notes.length?' '+notes.join(' '):''):'';
    $('perf-apply').hidden=!rec||rec===p.preset||!!p.running;$('perf-apply').dataset.preset=rec;$('perf-apply').textContent=`Empfehlung übernehmen: ${PERF_NAMES[rec]||''}`;
  }
  $('stream-safe').checked=d.streamSafe===true;
  $('stream-safe-warn').hidden=!(d.streamSafe&&state.desktopRuntime?.captureFailed);
}
async function perfAction(url,body,control){
  if(control)control.disabled=true;
  try{const r=await api(url,body);perfKey='';if(r.gemma&&typeof renderGemma==='function')renderGemma(r.gemma);if(r.desktop)showFigure(r.desktop);if(r.message)$('perf-status').textContent=r.message;loadScreenChat().catch(()=>{});await refresh();}
  catch(error){notice(error);}finally{if(control)control.disabled=false;}
}
for(const b of document.querySelectorAll('#perf-presets [data-preset]'))b.addEventListener('click',()=>perfAction('/api/performance/apply',{preset:b.dataset.preset},b));
$('perf-apply')?.addEventListener('click',e=>perfAction('/api/performance/apply',{preset:e.currentTarget.dataset.preset},e.currentTarget));
$('perf-undo')?.addEventListener('click',e=>perfAction('/api/performance/undo',{},e.currentTarget));
$('perf-run')?.addEventListener('click',e=>perfAction('/api/performance/run',{},e.currentTarget));
$('stream-safe')?.addEventListener('change',e=>figureSettings({streamSafe:e.target.checked},e.target));
// Sprache der Oberfläche (Nutzerwunsch 13.12.2026): gespeichert in desktop.json, danach lädt die Seite neu.
// Sprachnamen stehen immer in ihrer eigenen Sprache (translate="no"), damit man zurückfindet.
if($('ui-language')){
  const pick=$('ui-language');pick.setAttribute('translate','no');
  for(const [id,name] of (window.TecMonI18n?.languages||[['de','Deutsch']])){const option=el('option',name);option.value=id;option.lang=id;pick.append(option);}
  pick.value=document.documentElement.lang||'de';pick.dataset.shown=pick.value;
  pick.addEventListener('change',async()=>{pick.disabled=true;try{await api('/api/desktop/settings',{language:pick.value});location.reload();}catch(error){notice(error);pick.disabled=false;pick.value=pick.dataset.shown;}});
}

// Zurücksetzen betrifft nur Größen und Aussehen; Position, freie Blase und Overlay-Feld bleiben.
const appearanceDefaults={figureSize:100,bubbleSize:100,chatSize:100,bubbleStyle:'classic',bubbleBackground:'1B1626',bubbleAccent:'E8C573',bubbleText:'F3F1F7',bubbleGlow:true,bubbleOpacity:100};
const appearanceBlock=document.createElement('div');appearanceBlock.className='setting-block';appearanceBlock.id='appearance-settings';
appearanceBlock.innerHTML=`<h3>Größe &amp; Sprechblasen-Design</h3><p>Figur, Sprechblase und Chat lassen sich unabhängig vergrößern. Die Figurgröße gilt für 3D und die sparsame Darstellung.</p><div class="clip-settings">
<label>TecMon-Größe <output id="figure-size-value">100 %</output><input type="range" data-appearance="figureSize" min="50" max="200" step="5" value="100"></label>
<label>Sprechblasen-Größe <output id="bubble-size-value">100 %</output><input type="range" data-appearance="bubbleSize" min="75" max="175" step="5" value="100"></label>
<label>Chat-Größe <output id="chat-size-value">100 %</output><input type="range" data-appearance="chatSize" min="75" max="175" step="5" value="100"></label></div>
<div class="actions" id="bubble-presets"><button type="button" class="subtle" data-bubble-preset="classic">TecMon</button><button type="button" class="subtle" data-bubble-preset="neon">Neon</button><button type="button" class="subtle" data-bubble-preset="paper">Papier</button><button type="button" class="subtle" data-bubble-preset="minimal">Minimal</button><button type="button" class="subtle" data-bubble-preset="terminal">Terminal</button><button type="button" class="subtle" data-bubble-preset="comic">Comic</button><button type="button" class="subtle" data-bubble-preset="glass">Glas</button><button type="button" class="subtle" data-bubble-preset="retro">Retro-Pixel</button><button type="button" class="subtle" data-bubble-preset="sunset">Sonnenuntergang</button></div>
<div class="clip-settings"><label>Form<select data-appearance="bubbleStyle"><option value="classic">Abgeschrägt</option><option value="round">Rund</option><option value="flat">Eckig &amp; schlicht</option><option value="hud">HUD-Visier</option><option value="comic">Comic</option><option value="pixel">Pixel</option></select></label>
<label>Deckkraft <output id="bubble-opacity-value">100 %</output><input type="range" data-appearance="bubbleOpacity" min="40" max="100" step="5" value="100"></label>
<label>Hintergrund<input type="color" data-appearance="bubbleBackground" value="#1b1626"></label><label>Rahmen &amp; Akzent<input type="color" data-appearance="bubbleAccent" value="#e8c573"></label><label>Text<input type="color" data-appearance="bubbleText" value="#f3f1f7"></label><label><input type="checkbox" data-appearance="bubbleGlow" checked> Leuchten &amp; Lauflicht</label></div>
<div class="bubble-appearance-preview" id="bubble-appearance-preview"><b>TecMon</b><p>Deine Sprechblase, deine Farben.</p><small>Beispielansicht</small></div>
<h3>Sprechblase &amp; Overlay-Feld</h3><div class="clip-settings"><label>Sprechblase<select data-appearance="bubbleAnchor"><option value="figure">hängt an TecMon</option><option value="free">eigene Position (frei verschiebbar)</option></select></label>
<label><input type="checkbox" data-appearance="infoPanel"> Overlay-Feld mit Infos anzeigen</label><label>Einträge im Overlay-Feld<select data-appearance="infoPanelLines"><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="6">6</option><option value="8">8</option></select></label></div>
<div class="actions"><button type="button" class="subtle" id="bubble-place-reset">Positionen zurücksetzen</button></div>
<small>Ziehst du die Sprechblase mit der Maus, löst sie sich von TecMon und bleibt an dieser Stelle; ein einfacher Klick blendet sie aus. Das Overlay-Feld zeigt die letzten Meldungen, Live-Werte und laufende Auswertungen dauerhaft an einer eigenen Stelle; du verschiebst es ebenfalls mit der Maus. Es nimmt nie den Fokus und blendet sich während einer laufenden Runde aus, solange du lebst.</small><div class="actions"><button type="button" class="subtle" id="appearance-reset">Größen und Farben zurücksetzen</button></div><small>Änderungen werden sofort gespeichert. Große Sprechblasen passen sich an den verfügbaren Bildschirmplatz an. Schrift, Breite und Hintergrund des übersetzten Chats stellst du zusätzlich unter Chat ein.</small>`;
// Nutzerwunsch 05.12.2026: Sprechblasen-Gestaltung steht bei TecMon, nicht mehr in den Einstellungen.
($('tecmon-sprechblase')||$('figur'))?.append(appearanceBlock);
function updateAppearancePreview(){
  if(!$('bubble-appearance-preview'))return;
  const field=key=>appearanceBlock.querySelector(`[data-appearance="${key}"]`);
  for(const [key,id] of [['figureSize','figure-size-value'],['bubbleSize','bubble-size-value'],['chatSize','chat-size-value'],['bubbleOpacity','bubble-opacity-value']])$(id).textContent=field(key).value+' %';
  const demo=$('bubble-appearance-preview'),accent=field('bubbleAccent').value,shape=field('bubbleStyle').value;
  // Vorschau wie der native Renderer: Form per data-shape (abgeschrägt = clip-path), Deckkraft als Alpha des Hintergrunds.
  const alpha=Math.round(Number(field('bubbleOpacity').value)*2.55).toString(16).padStart(2,'0');
  demo.dataset.shape=shape;demo.style.background=field('bubbleBackground').value+alpha;demo.style.color=field('bubbleText').value;demo.style.borderColor=shape==='comic'?'#141018':accent;demo.style.setProperty('--bubble-accent',accent);demo.querySelector('b').style.color=accent;
  demo.querySelector('b').textContent=shape==='hud'||shape==='pixel'?'TECMON':'TecMon';
  const glows=field('bubbleGlow').checked&&['classic','round','hud'].includes(shape);
  demo.style.boxShadow=shape==='comic'||shape==='pixel'?'5px 5px 0 #000c':glows?`0 0 18px ${accent}55`:'none';
}
for(const control of appearanceBlock.querySelectorAll('[data-appearance]')){
  if(control.type==='range')control.setAttribute('aria-label',({figureSize:'TecMon-Größe',bubbleSize:'Sprechblasen-Größe',chatSize:'Chat-Größe'})[control.dataset.appearance]);
  control.addEventListener('input',updateAppearancePreview);
  control.addEventListener('change',()=>figureSettings({[control.dataset.appearance]:control.type==='checkbox'?control.checked:control.type==='range'||control.dataset.appearance==='infoPanelLines'?Number(control.value):control.type==='color'?control.value.slice(1).toUpperCase():control.value},control));
}
$('appearance-reset').addEventListener('click',()=>figureSettings(appearanceDefaults));
$('bubble-place-reset').addEventListener('click',()=>figureSettings({bubbleAnchor:'figure',bubblePos:null,infoPanelPos:null}));
for(const button of appearanceBlock.querySelectorAll('[data-bubble-preset]'))button.addEventListener('click',()=>{
  const presets={classic:{bubbleStyle:'classic',bubbleBackground:'1B1626',bubbleAccent:'E8C573',bubbleText:'F3F1F7',bubbleGlow:true},neon:{bubbleStyle:'round',bubbleBackground:'091D28',bubbleAccent:'52E5FF',bubbleText:'E7FCFF',bubbleGlow:true},paper:{bubbleStyle:'round',bubbleBackground:'FFF5DE',bubbleAccent:'9B542E',bubbleText:'241B16',bubbleGlow:false},minimal:{bubbleStyle:'flat',bubbleBackground:'16181E',bubbleAccent:'9CA6B7',bubbleText:'F3F5F7',bubbleGlow:false},
    terminal:{bubbleStyle:'hud',bubbleBackground:'06140C',bubbleAccent:'4ADE80',bubbleText:'D9FBE5',bubbleGlow:true,bubbleOpacity:90},comic:{bubbleStyle:'comic',bubbleBackground:'FFFFFF',bubbleAccent:'E11D48',bubbleText:'111111',bubbleGlow:false},
    glass:{bubbleStyle:'round',bubbleBackground:'1B1626',bubbleAccent:'C4B5FD',bubbleText:'FFFFFF',bubbleGlow:true,bubbleOpacity:65},retro:{bubbleStyle:'pixel',bubbleBackground:'1E1B4B',bubbleAccent:'FACC15',bubbleText:'FEF9C3',bubbleGlow:false},
    sunset:{bubbleStyle:'classic',bubbleBackground:'2A1022',bubbleAccent:'FB923C',bubbleText:'FFE4E6',bubbleGlow:true,bubbleOpacity:95}};
  // Vorlagen ohne eigene Deckkraft setzen sie auf voll, damit kein Rest einer Glas-Vorlage bleibt.
  for(const preset of Object.values(presets))preset.bubbleOpacity??=100;
  figureSettings(presets[button.dataset.bubblePreset],button);
});
async function refresh() {
  if(restarting)return;
  const state = await api('/api/state');
  latestState=state;
  overview(state);
  renderBaseModels(state);
  showUpdateProgress(state.updates);
  renderWorkFooter(state);
  $("figure-follow-mouse").checked=!!state.desktop?.followMouse;
  $("figure-paint-open").disabled=!state.desktopRuntime?.connected;
  $("figure-paint-note").textContent=state.desktopRuntime?.connected?(state.figurePaint?.active?"Dein Look ist gespeichert: Bemalung, Augen und 3D-Striche bleiben an der Figur.":"Öffnet das Malstudio der Desktop-Figur."):"Zum Bemalen muss die Windows-Figur laufen.";
  const bridgeNext=JSON.stringify(state.bridge);
  if(bridgeSignature !== bridgeNext) {
    bridgeSignature=bridgeNext;
    const container=$('bridge-connections');container.replaceChildren();
    for(const item of state.bridge?.pending || []) {
      const card=el('article','','job');card.append(el('b',item.origin),el('h3',`Verbindungscode: ${item.code}`));
      const approve=el('button','Diese Webseite verbinden');
      approve.addEventListener('click',async()=>{approve.disabled=true;try{await api('/api/bridge/approve',{id:item.id});await refresh();}catch(error){notice(error);approve.disabled=false;}});
      card.append(approve);container.append(card);
    }
    const connections=el('details','','bridge-devices');connections.append(el('summary',`Verbindungen verwalten (${state.bridge?.devices?.length || 0})`));
    for(const item of state.bridge?.devices || []) {
      const card=el('article','','job');card.append(el('b',item.origin));const revoke=el('button','Verbindung widerrufen');revoke.className='subtle';
      revoke.addEventListener('click',async()=>{try{await api('/api/bridge/revoke',{id:item.id});await refresh();}catch(error){notice(error);}});card.append(revoke);connections.append(card);
    }
    if(state.bridge?.devices?.length) container.append(connections);
  }
  /* Paket-Sichtbarkeit (cs2-only usw.) vor showFigure(): sonst wählt ein automatisch startender Rundgang Karten fehlender Pakete aus. */
  if(state.games)showGames(state.games);
  if(state.desktop)showFigure(state.desktop);
  if(state.desktop){const on=state.desktop.gameEconomy!==false;if(on!==gameEconomyOn){gameEconomyOn=on;if(lastGemma)renderGemma(lastGemma);}}
  showGameRules(state);
  showPerformance(state);
  if($('figure-menu-key-status')){const r=state.desktopRuntime,d=state.desktop;$('figure-menu-key-status').textContent=d?.menuKey==='none'?'Keine Menütaste eingerichtet. Maus und Tray funktionieren weiterhin.':!r?.connected||r.key!==d?.menuKey||r.modifier!==d?.menuModifier?'Warte auf Rückmeldung der Desktop-Figur …':r.registered?'Menütaste ist aktiv. Erneut drücken schließt das Popup.':'Diese Taste ist belegt oder von Windows reserviert. Bitte eine andere wählen.';}
  showVideoTools(state.videoTools);
  panelHints(state);
  if(crosshairInfo&&state.overlay)showOverlay({...crosshairInfo.overlay,...state.overlay});
  if(crosshairInfo?.motion&&'motionAutoSpray' in state&&(crosshairInfo.motion.autoSpray?.weapon||'')!==(state.motionAutoSpray?.weapon||'')){const m=crosshairInfo.motion;crosshairInfo.motion={...m,autoSpray:state.motionAutoSpray,...(m.pattern==='auto'?{spray:state.motionAutoSpray}:{})};showMotion(crosshairInfo.motion);}
  gameTips(state.gsi);
  if(state.auto)showAuto(state.auto);
  showBacklog(state.backlog);
  if(state.skins)showSkins(state.skins,!!state.managed);
  dotaTips(state.dota);
  renderExternalUpdates(state.updates?.external);
  $('auto-update-row').hidden=!state.updates?.available; $('auto-update').checked=!!state.updates?.auto; $('auto-update-note').textContent=state.updates?.auto?'Neue Versionen werden nach der Prüfung von Größe und Prüfsumme selbst installiert, nie während eines Downloads oder einer Aufnahme. Danach startet der Companion neu.':'Aus: Neue Versionen erscheinen als Hinweis und werden erst nach deinem Klick installiert.';
  $('cs2-status').textContent = state.detected.cs2 ? 'CS2 erkannt' : state.cs2Check && !state.cs2Check.ok ? `CS2 abgelehnt: ${state.cs2Check.reason}` : 'CS2 nicht gefunden';
  $('engine-status').textContent = state.managed ? 'TecMon-Engine bereit' : 'Nur im installierten Windows-Companion';
  const completed = (state.downloads || []).filter(d => d.status === 'done');
  $('download-start').disabled = state.active;
  const downloadNext = JSON.stringify(state.downloads || []);
  if(downloadSignature !== downloadNext) {
    downloadSignature = downloadNext;
    const container = $('downloads'); container.replaceChildren();
    for(const item of state.downloads || []) {
      const card = el('article', '', 'job');
      const labels = {queued:'WARTET',downloading:'LÄDT HERUNTER',done:'DEMO BEREIT',error:'FEHLER'};
      card.append(el('b', item.code), el('p', labels[item.status]));
      if(item.demo) { const location = el('input'); location.value=item.demo; location.readOnly=true; location.setAttribute('aria-label','Heruntergeladene Demo'); card.append(location); }
      if(item.log) { const details=el('details'); details.append(el('summary','Download-Protokoll'),el('pre',item.log)); card.append(details); }
      container.append(card);
    }
  }
  const next = JSON.stringify([state.active,state.jobs.map(j => [j.id, j.status, j.log, j.files]),completed.map(d=>[d.id,d.demo])]);
  if (signature === next) return; signature = next; loadVideos().catch(()=>{});
  if (!state.jobs.length) return;
  const container = $('jobs'); container.replaceChildren();
  for (const job of state.jobs) {
    const card = el('article', '', 'job'); const head = el('div', '', 'jobhead');
    head.append(el('h3', job.job.title), el('span', statuses[job.status], 'badge')); card.append(head);
    if(job.job.branding?.enabled) card.append(el('p','TecMon-Branding aktiv · geprüfte Visuals · lokale Verarbeitung'));
    card.append(el('p', `${job.job.map} · ${job.job.sequences.length} Szenen · ${Math.round(job.job.sequences.reduce((n,s) => n+s.endTick-s.startTick,0)/job.job.tickRate)} Sekunden`));
    card.append(el('div', [...new Set(job.job.sequences.map(s => s.playerName))].join(' / '), 'sequence'));
    if (job.status === 'ready') {
      const draft = drafts.get(job.id) || { demo: '', confirm: false }; drafts.set(job.id, draft);
      const matching = completed.find(d=>d.code === job.job.shareCode);
      if(!draft.demo && matching) draft.demo=matching.demo;
      const label = el('label', 'Originaldemo · vollständiger Dateipfad (.dem)');
      const input = el('input'); input.placeholder = 'C:\\…\\match.dem'; input.value = draft.demo; input.spellcheck = false; input.addEventListener('input', () => { draft.demo = input.value; }); label.append(input); card.append(label);
      const browse = el('button', 'Demo wählen …'); browse.className='subtle'; browse.addEventListener('click', async () => { try { const selected=await api('/api/pick',{kind:'demo'}); if(selected.path) { draft.demo=selected.path; input.value=selected.path; } } catch(error) { notice(error); } }); card.append(browse);
      if(job.job.shareCode) {
        const load=el('button','Sharecode für Demo-Download übernehmen'); load.className='subtle';
        load.addEventListener('click',()=>{ $('share-codes').value=job.job.shareCode; showAdvanced('demos'); $('notice').textContent='Sharecode übernommen. Steam anmelden, CS2 schließen und den lokalen Download unten bestätigen.'; }); card.append(load);
      }
      if(completed.length) {
        const selection=el('select'); selection.setAttribute('aria-label','Heruntergeladene Demo für diesen Auftrag wählen');
        const empty=el('option','Heruntergeladene Demo auswählen …'); empty.value=''; selection.append(empty);
        for(const demo of completed) { const option=el('option',demo.code); option.value=demo.id; selection.append(option); }
        selection.addEventListener('change',()=>{const demo=completed.find(d=>d.id===selection.value);if(demo){draft.demo=demo.demo;input.value=demo.demo;}}); card.append(selection);
      }
      const confirmLabel = el('label', '', 'confirm'); const confirm = el('input'); confirm.type = 'checkbox'; confirm.checked = draft.confirm; confirm.addEventListener('change', () => { draft.confirm = confirm.checked; });
      confirmLabel.append(confirm, el('span', 'Die Demo gehört zu diesen Szenen. CS2 ist geschlossen. HLAE ist für Demos eingerichtet, ein separater Config-Ordner ist gesetzt. Aufnahme jetzt starten.')); card.append(confirmLabel);
      const start = el('button', '● Lokal in CS2 aufnehmen'); start.disabled = state.active;
      start.addEventListener('click', async () => {
        start.disabled = true;
        try { await api('/api/start', { id: job.id, demo: draft.demo.trim().replace(/^"|"$/g, ''), confirm: draft.confirm, quality: $('quality').value }); $('notice').textContent = ''; await refresh(); } catch (err) { notice(err); start.disabled = false; }
      }); card.append(start);
    }
    if (job.status === 'done') {
      const actions = el('div', '', 'actions');
      job.files.forEach((file, i) => {
        const download = el('button', `↓ MP4 speichern${job.files.length > 1 ? ` ${i+1}` : ''}`);
        download.addEventListener('click', async () => {
          download.disabled = true;
          try {
            const response = await fetch(`/api/video?job=${job.id}&file=${i}`, { headers: { 'x-tecmon-token': token } });
            if (!response.ok) throw new Error('Video konnte nicht geladen werden.');
            const blob = await response.blob(); const url = URL.createObjectURL(blob); const a = el('a'); a.href = url; a.download = `tecmon-${job.id.slice(0,8)}-${i+1}.mp4`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
          } catch (err) { notice(err); } finally { download.disabled = false; }
        }); actions.append(download);
      }); card.append(actions, el('p', 'MP4 im TecMon-Replay unter „In CS2 aufnehmen“ auswählen. Dort kannst du sie mit Spielername und Steam-Link auf YouTube veröffentlichen.'));
    }
    if (job.log) { const details = el('details'); details.append(el('summary', 'Aufnahme-Protokoll'), el('pre', job.log)); card.append(details); }
    container.append(card);
  }
}
$('import').addEventListener('change', async event => {
  try { const file = event.target.files[0]; if (!file) return; if (file.size > 65536) throw new Error('Auftrag zu groß.'); const value=JSON.parse(await file.text());
    if(value.format==='tecmon-match-download') { showAdvanced('demos'); if(value.version!==1 || !Array.isArray(value.shareCodes) || !value.shareCodes.length || value.shareCodes.length>10 || value.shareCodes.some(c=>typeof c!=='string')) throw new Error('Ungültige Match-Datei.'); $('share-codes').value=value.shareCodes.join('\n'); $('notice').textContent='Sharecodes übernommen. Bitte lokalen Download bestätigen.'; }
    else { await api('/api/import',value); $('notice').textContent=''; }
    await refresh(); } catch (err) { notice(err); } finally { event.target.value = ''; }
});
$('download-start').addEventListener('click',async()=>{
  try { await api('/api/demos/download',{format:'tecmon-match-download',version:1,shareCodes:$('share-codes').value.trim().split(/\s+/),confirm:$('download-confirm').checked}); $('notice').textContent='Demo-Download läuft direkt auf deinem PC.'; await refresh(); }
  catch(error){notice(error);}
});
function askShutdown(show){$('shutdown').hidden=show;$('shutdown-confirm').hidden=!show;}
/* Esc schließt offene Rückfragen und aufgeklappte Optionen. */
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('shutdown-confirm').hidden){askShutdown(false);return;}const open=document.querySelector('details[open]');if(open)open.open=false;});
$('shutdown').addEventListener('click',()=>askShutdown(true));
$('shutdown-no').addEventListener('click',()=>askShutdown(false));
$('shutdown-yes').addEventListener('click', async () => { askShutdown(false); try { await api('/api/shutdown', {}); clearInterval(timer); $('notice').textContent = 'Companion beendet. Du kannst dieses Fenster schließen.'; } catch (err) { notice(err); } });
$('auto-update').addEventListener('change',async()=>{const box=$('auto-update');box.disabled=true;try{await api('/api/update/auto',{auto:box.checked});await refresh();}catch(error){notice(error);box.checked=!box.checked;}finally{box.disabled=false;}});
let latestUpdate=null;
function showUpdateProgress(updates) {
  if(updates?.progress?.message) $('update-status').textContent=updates.progress.message;
  if(updates?.appBusy) {
    $('update-banner').hidden=false;
    $('update-banner-title').textContent=updates.progress?.message||'Update wird vorbereitet …';
  } else if(latestUpdate && updates?.progress?.message) {
    $('update-banner-title').textContent=updates.progress.message;
  }
}
function updateOffer(result){
  latestUpdate=result.available?result:null;
  $('update-banner').hidden=!latestUpdate;
  if(latestUpdate){$('update-banner-title').textContent=`Update ${result.latest} verfügbar`;$('update-check').textContent=`Update ${result.latest} installieren`;}
  else $('update-check').textContent='Auf Updates prüfen';
  $('update-status').textContent=latestUpdate?`Version ${result.latest} ist verfügbar. Die Installation ersetzt nur Companion-Dateien und startet den Companion neu.`:`Du hast die aktuelle Version${result.latest?` (${result.latest})`:''}.`;
}
async function checkUpdate(silent){
  try{updateOffer(await api('/api/update/check',{}));if(!silent&&!latestUpdate)$('notice').textContent='Companion ist aktuell.';}
  catch(error){if(!silent)notice(error);}
}
async function installUpdate(){
  if(!latestUpdate)return;
  for(const button of [$('update-check'),$('update-banner-install')])button.disabled=true;
  $('update-status').textContent='Update: Laufende Programme und Paket prüfen …';
  try {
    const result=await api('/api/update/install',{confirm:true});restarting=true;clearInterval(timer);$('notice').textContent=result.message+' Verbindung wird nach dem Neustart wiederhergestellt …';
    $('update-banner-title').textContent=`Update ${result.latest} wird installiert …`;
    for(let attempt=0;attempt<90;attempt++) {
      await new Promise(resolve=>setTimeout(resolve,1000));
      try {const response=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(2000)});const health=await response.json();if(health.version===result.latest){window.location.reload();return;}} catch { /* Expected while the local service restarts. */ }
    }
    throw new Error('Neustart noch nicht abgeschlossen. Companion erneut öffnen oder die Update-EXE aus GitHub Releases verwenden. Ein Update-Ergebnis steht im Programmordner unter update-result.json.');
  } catch(error){notice(error);restarting=false;clearInterval(timer);timer=poll(tickState,2000);}
  finally{for(const button of [$('update-check'),$('update-banner-install')])button.disabled=false;}
}
$('update-check').addEventListener('click',async()=>{const button=$('update-check');button.disabled=true;try{if(latestUpdate)await installUpdate();else await checkUpdate(false);}finally{button.disabled=false;}});
$('update-banner-install').addEventListener('click',installUpdate);

/* Letzte Videos */
let videoSignature='';
const sizeLabel=bytes=>bytes>=1e9?`${(bytes/1e9).toFixed(1)} GB`:`${Math.max(1,Math.round(bytes/1e6))} MB`;
const timeLabel=ms=>new Date(ms).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
async function loadVideos(){
  const {videos}=await api('/api/videos');
  const next=JSON.stringify(videos);if(next===videoSignature)return;videoSignature=next;
  const list=$('recent-list');list.replaceChildren();
  if(!videos.length){list.append(el('li','Noch keine Videos. Fertige Aufnahmen erscheinen hier.','recent-empty'));return;}
  for(const video of videos){
    const item=el('li','','recent-item');const text=el('div');text.append(el('b',video.name),el('small',`${timeLabel(video.time)} · ${sizeLabel(video.size)}`));
    const play=el('button','▶ Abspielen');play.type='button';play.addEventListener('click',()=>api('/api/videos/open',{key:video.key}).catch(notice));
    const show=el('button','Im Ordner zeigen','subtle');show.type='button';show.addEventListener('click',()=>api('/api/videos/folder',{key:video.key}).catch(notice));
    const actions=el('div','','actions');actions.append(play,show);item.append(text,actions);list.append(item);
  }
}
/* Einzelszenen und Reste abgebrochener Aufnahmen (scene-cleanup.mjs): Löschfrist sichtbar, das Highlight bleibt immer. */
let sceneSignature='';
function sceneJobs(data,force){
  const next=JSON.stringify([data.jobs,data.auto,data.remember,data.demos]);if(!force&&next===sceneSignature)return;sceneSignature=next;
  const box=$('scene-jobs');if(!box)return;box.replaceChildren();
  if(document.activeElement!==$('scene-remember'))$('scene-remember').value=data.remember||'';
  if($('scene-auto'))$('scene-auto').checked=data.auto===true;
  if($('scene-demos')&&data.demos)$('scene-demos').textContent=!data.demos.count?'Keine geladenen Demos auf dem PC.':`Geladene Demos: ${data.demos.count} · ${sizeLabel(data.demos.size)}${data.demos.deleteAt?` · die nächste wird am ${timeLabel(data.demos.deleteAt)} gelöscht`:''}`;
  for(const job of data.jobs){
    const card=el('div','','scene-job');const mb=n=>(n/1e6).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})+' MB';
    if(job.state==='aborted'){
      card.append(el('b',`Abgebrochene Aufnahme vom ${timeLabel(job.time)}`),el('small',`${mb(job.size)} · wird am ${timeLabel(job.deleteAt)} gelöscht`));
      const send=keep=>api('/api/scenes/leftover',{job:job.job,keep}).then(r=>{$('scene-status').textContent=r.message;sceneJobs(r,true);}).catch(notice);
      const drop=el('button','Jetzt löschen','danger');drop.type='button';let sure=false;
      drop.addEventListener('click',()=>{if(!sure){sure=true;drop.textContent='Wirklich löschen?';return;}send(false);});
      const stay=el('button','Behalten','subtle');stay.type='button';stay.addEventListener('click',()=>send(true));
      const row=el('div','','actions');row.append(drop,stay);card.append(row);box.append(card);continue;
    }
    const total=job.scenes.reduce((n,s)=>n+s.size,0);
    card.append(el('b',`Highlight vom ${timeLabel(job.final.time)}`),el('small',job.state==='temp'?`${job.scenes.length} Szenen (${mb(total)}) · werden ${timeLabel(job.deleteAt)} gelöscht`:`${job.scenes.length} Einzelszenen · ${mb(total)} · Highlight ${mb(job.final.size)} bleibt${job.deleteAt?` · ohne Antwort werden die Szenen am ${timeLabel(job.deleteAt)} gelöscht`:''}`));
    const list=el('ul','','scene-list');const boxes=[];
    const pick=el('button','','danger');pick.type='button';
    // Bestätigung gilt nur für genau die Auswahl beim ersten Klick; jede Änderung der Haken setzt sie zurück (PC-Test 13.12.2026).
    let asked='';
    const chosen=()=>boxes.filter(b=>b.checked).map(b=>b.value);
    const reset=()=>{asked='';const keep=chosen();pick.textContent=keep.length?'Ausgewählte behalten, Rest löschen':'Alle Szenen löschen';};
    for(const scene of job.scenes){const li=el('li');const label=el('label','','confirm');const box=el('input');box.type='checkbox';box.value=scene.name;box.addEventListener('change',reset);boxes.push(box);label.append(box,el('span',`Szene ${scene.number} · ${mb(scene.size)}`));
      const view=el('button','▶ Ansehen','subtle');view.type='button';view.addEventListener('click',()=>api('/api/videos/open',{key:`${job.job}/${scene.name}`}).catch(notice));
      li.append(label,view);list.append(li);}
    reset();
    const decide=(mode,keep)=>api('/api/scenes/decide',{job:job.job,mode,keep}).then(r=>{$('scene-status').textContent=r.message;sceneJobs(r,true);loadVideos().catch(()=>{});}).catch(notice);
    pick.addEventListener('click',()=>{const keep=chosen();const gone=job.scenes.length-keep.length;const key=JSON.stringify(keep);
      if(!gone){$('scene-status').textContent='Alle Szenen sind ausgewählt; es wird nichts gelöscht.';return decide('all');}
      if(asked!==key){asked=key;pick.textContent=keep.length?`Wirklich ${gone} Szene(n) löschen?`:`Wirklich alle ${gone} Szenen löschen?`;return;}
      decide('pick',keep);});
    const temp=el('button','Nur 24 Stunden behalten','subtle');temp.type='button';temp.addEventListener('click',()=>decide('temp'));
    const all=el('button','Alle behalten','subtle');all.type='button';all.addEventListener('click',()=>decide('all'));
    const actions=el('div','','actions');actions.append(pick);if(job.state!=='temp')actions.append(temp);actions.append(all);
    card.append(list,actions);box.append(card);
  }
  if(!data.jobs.length)box.append(el('small','Keine offenen Aufnahmen.'));
}
async function loadScenes(){if(!$('scene-jobs'))return;sceneJobs(await api('/api/scenes'));}
$('scene-remember')?.addEventListener('change',e=>api('/api/scenes/remember',{remember:e.target.value}).then(()=>{$('scene-status').textContent=e.target.value?'Gemerkt. Gilt für die nächsten Highlights.':'TecMon fragt nach jedem Highlight.';}).catch(notice));
$('capture-hidden')?.addEventListener('change',e=>{const box=e.target;box.disabled=true;api('/api/capture/hidden',{enabled:box.checked}).then(r=>{box.checked=r.hiddenCapture;$('capture-hidden-status').textContent=r.hiddenCapture?'Ab der nächsten Aufnahme läuft CS2 versteckt.':'CS2 ist beim Aufnehmen wieder zu sehen.';}).catch(e2=>{box.checked=!box.checked;notice(e2);}).finally(()=>{box.disabled=false;});});
$('scene-auto')?.addEventListener('change',e=>api('/api/scenes/auto',{auto:e.target.checked}).then(r=>{$('scene-status').textContent=r.auto?'TecMon räumt alte Aufnahmen und Demos selbst auf. Alle Fristen beginnen jetzt neu.':'TecMon löscht nichts mehr von selbst.';sceneJobs(r,true);}).catch(e2=>{e.target.checked=!e.target.checked;notice(e2);}));
$('scene-review')?.addEventListener('click',()=>api('/api/scenes/review',{}).then(r=>{$('scene-status').textContent=r.message;loadScenes().catch(()=>{});}).catch(notice));
const openFolder=event=>{event?.preventDefault();api('/api/videos/folder',{}).catch(notice);};
$('folder-open').addEventListener('click',openFolder);$('folder-open-side').addEventListener('click',openFolder);
fetch('/api/health',{cache:'no-store'}).then(r=>r.json()).then(h=>{$('version-label').textContent=h.version;}).catch(()=>{});

const tickState=()=>refresh().catch(notice);
let timer = poll(tickState, 2000);
refresh().then(()=>{if(latestState?.managed)checkUpdate(true);}).catch(notice);
loadVideos().catch(()=>{});loadScenes().catch(()=>{});poll(()=>{loadVideos().catch(()=>{});loadScenes().catch(()=>{});},10000);
/* Allgemeiner Fadenkreuz-Editor mit optionalem CS2-cfg-Export; statische Vorschau. */
let crosshair=null,crosshairInfo=null,overlayDraft=null;
let artStudio=null,cs2Draft=null;
const studioModes=['games','classic','custom'];
function showGameCrosshairs(){
  const select=$('crosshair-game'),list=$('crosshair-game-presets');if(!select||!list)return;
  const game=(crosshairInfo.gamePresets||[]).find(g=>g.id===select.value);
  $('crosshair-game-note').textContent=game?.note||'';if($('crosshair-cs2-open'))$('crosshair-cs2-open').hidden=game?.id!=='cs2';
  list.replaceChildren(...(game?.presets||[]).map(p=>{
    const key=game.id+':'+p.id,b=el('button','', 'game-crosshair-choice');b.type='button';b.setAttribute('aria-pressed',String(overlayDraft.gamePreset===key));
    const canvas=el('canvas');canvas.width=96;canvas.height=96;canvas.setAttribute('aria-hidden','true');
    const g=canvas.getContext('2d');g.translate(48,48);globalThis.TecMonArt?.draw(g,p.artwork,72);
    b.append(canvas,el('span',p.label));b.addEventListener('click',()=>{
      overlayDraft.artwork={...p.artwork};overlayDraft.shape='image';overlayDraft.imageSize=p.imageSize;overlayDraft.rotation=0;overlayDraft.gamePreset=key;
      artStudio?.load(overlayDraft.artwork);crosshairDirty(true);showCrosshair();showOverlayEditor();showGameCrosshairs();
      $('crosshair-game-status').textContent=game.label+' · '+p.label+' gewählt. Zum Übernehmen Einstellungen speichern.';
    });return b;
  }));
}
function loadGameCrosshairs(){
  const select=$('crosshair-game');if(!select)return;
  select.replaceChildren(...(crosshairInfo.gamePresets||[]).map(g=>{const option=el('option',g.label);option.value=g.id;return option;}));
  select.value=(overlayDraft.gamePreset||'cs2:').split(':')[0];showGameCrosshairs();
}
$('crosshair-game')?.addEventListener('change',()=>{showGameCrosshairs();$('crosshair-game-status').textContent='Spiel gewählt. Eine Vorlage anklicken, um sie zu übernehmen.';});
const overlayNumeric=['radius','dotSize','scale','rotation','monitor','offsetX','offsetY','imageSize'];
let studioTab='games';
function studioMode(mode){
  studioTab=mode;
  for(const key of studioModes){const active=key===mode;$('crosshair-tab-'+key)?.setAttribute('aria-selected',String(active));if($('crosshair-panel-'+key))$('crosshair-panel-'+key).hidden=!active;}
}
function crosshairControls(){
  if(!crosshair||!overlayDraft)return;
  /* Unter „Selbst anpassen“ bleiben die Regler bedienbar, auch wenn gerade eine Vorlage oder ein eigenes Design aktiv ist:
     erst eine Änderung dort wechselt auf das gezeichnete Kreuz (leaveImage()). */
  const circle=overlayDraft.shape==='circle',image=overlayDraft.shape==='image'&&studioTab!=='classic';
  const note=$('crosshair-classic-note');if(note)note.hidden=!(overlayDraft.shape==='image'&&studioTab==='classic');
  $('overlay-shape').value=image?'image':circle?'circle':crosshair.tStyle?'t':'cross';
  for(const key of ['size','gap'])$('crosshair-'+key).disabled=circle||image;
  for(const key of ['thickness','color','outline','dot','tStyle'])$('crosshair-'+key).disabled=image;
  if($('overlay-imageSize'))$('overlay-imageSize').disabled=!image;

  $('overlay-radius').disabled=!circle;
  $('overlay-dotSize').disabled=image||!crosshair.dot;
  $('crosshair-outlineThickness').disabled=image||!crosshair.outline;
}
/* Eine Änderung unter „Selbst anpassen“ ersetzt eine aktive Vorlage oder ein eigenes Design durch das Kreuz. */
function leaveImage(){if(overlayDraft?.shape!=='image')return;overlayDraft.gamePreset='';chooseCrosshairShape(crosshair?.tStyle?'t':'cross');crosshairDirty(true);showGameCrosshairs();}
function chooseCrosshairShape(shape){
  overlayDraft.shape=['circle','image'].includes(shape)?shape:'cross';crosshair.tStyle=shape==='t';
  if(shape!=='circle'&&crosshair.size===0)crosshair.size=3;
}
function showOverlayEditor(){if(!overlayDraft)return;$('overlay-autoSniper').checked=overlayDraft.autoSniper===true;for(const key of [...overlayNumeric,'shape','target','app','hotkey','hotkeyModifier']){const input=$('overlay-'+key);input.value=overlayDraft[key];if(input.nextElementSibling?.tagName==='OUTPUT')input.nextElementSibling.textContent=overlayDraft[key];}$('overlay-monitor').disabled=overlayDraft.target!=='monitor';crosshairControls();drawCrosshair();}
const crossKeys=['size','gap','thickness','outlineThickness','alpha'];
const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
function crossCommands(c){const b=v=>v?1:0;return [`cl_crosshairstyle ${c.style}`,`cl_crosshairsize ${c.size}`,`cl_crosshairgap ${c.gap}`,`cl_crosshairthickness ${c.thickness}`,`cl_crosshair_drawoutline ${b(c.outline)}`,`cl_crosshair_outlinethickness ${c.outlineThickness}`,'cl_crosshaircolor 5',`cl_crosshaircolor_r ${c.color[0]}`,`cl_crosshaircolor_g ${c.color[1]}`,`cl_crosshaircolor_b ${c.color[2]}`,`cl_crosshairusealpha ${b(c.alpha<255)}`,`cl_crosshairalpha ${c.alpha}`,`cl_crosshairdot ${b(c.dot)}`,`cl_crosshair_t ${b(c.tStyle)}`,'cl_crosshairgap_useweaponvalue 0',...(typeof c.recoil==='boolean'?[`cl_crosshair_recoil ${b(c.recoil)}`]:[])];}
function drawCrosshair(canvas=$('crosshair-preview'),c=crosshair,o2=overlayDraft||{}){
  if(!canvas||!c)return;const g=canvas.getContext('2d'),w=canvas.width,s=Math.min(2*(o2.scale||1),(w-16)/(2*((o2.shape==='circle'?(o2.radius||8):Math.round(c.size*2)+Math.max(0,Math.round(c.gap+4)))+Math.max(3,(o2.dotSize||2),c.thickness*2)+c.outlineThickness)));
  const sky=g.createLinearGradient(0,0,0,w);sky.addColorStop(0,'#c9b48a');sky.addColorStop(.55,'#9c8763');sky.addColorStop(.56,'#6d5b44');sky.addColorStop(1,'#4b3e2f');g.fillStyle=sky;g.fillRect(0,0,w,w);
  if(o2.shape==='image'){
    const size=Math.min((o2.imageSize||32)*(o2.scale||1)*2,(w-20)/Math.SQRT2);
    g.save();g.translate(w/2,w/2);g.rotate((o2.rotation||0)*Math.PI/180);g.globalAlpha=c.alpha/255;
    globalThis.TecMonArt?.draw(g,o2.artwork,size);g.restore();return;
  }
  g.save();g.translate(w/2,w/2);paintCrosshair(g,c,o2,s,0);g.restore();
}
/* Zeichnet die Form um den Ursprung, mit denselben Maßen wie der native Renderer (CrosshairOverlay.Draw):
   s = Pixel je 1080p-Einheit, spread = zusätzliche Aufweitung in Einheiten (Testfläche des bewegten Fadenkreuzes). */
/* Wie C# Math.Round im nativen Overlay: ,5 zur geraden Zahl (JS rundet ,5 immer auf; Lücke -3,5/-1,5/0,5 … wich ab). */
function rnd(x){const f=Math.floor(x),d=x-f;return d>.5?f+1:d<.5?f:(f%2===0?f:f+1);}
function paintCrosshair(g,c,o2,s,spread){
  const t=Math.max(1,rnd(Math.max(1,rnd(Math.max(.5,c.thickness)*2))*s)),len=rnd(rnd(c.size*2)*s),gap=rnd((Math.max(0,rnd(c.gap+4))+(spread||0))*s),half=Math.ceil(t/2),o=c.outline&&c.outlineThickness>0?Math.max(1,rnd(c.outlineThickness*s/2)):0;
  /* Mitte wie im nativen Overlay: ungerade Striche liegen auf dem Pixel links oberhalb der Mittelkante (wie in CS2),
     die Arme rücken mit (odd), der Punkt bekommt dieselbe Parität. */
  const circle=o2.shape==='circle',rects=[];let dot=c.dot?Math.max(1,rnd((o2.dotSize||2)*s)):0;const odd=circle?0:len>0?t%2:dot%2;if(dot&&dot%2!==odd)dot++;
  if(!circle&&len>0){rects.push([gap-odd,-half,len,t],[-gap-len,-half,len,t],[-half,gap-odd,t,len]);if(!c.tStyle)rects.push([-half,-gap-len,t,len]);}
  if(dot){rects.push([-Math.ceil(dot/2),-Math.ceil(dot/2),dot,dot]);}
  g.translate(-odd/2,-odd/2);g.rotate((o2.rotation||0)*Math.PI/180);g.translate(odd/2,odd/2);g.globalAlpha=(c.alpha??255)/255;
  if(o2.shape==='circle'){const radius=((o2.radius||8)+(spread||0))*s;g.beginPath();g.arc(0,0,radius,0,2*Math.PI);if(o){g.strokeStyle='#000';g.lineWidth=t+2*o;g.stroke();}g.strokeStyle=hex(c.color);g.lineWidth=t;g.stroke();}
  if(o){g.fillStyle='#000';for(const r of rects)g.fillRect(r[0]-o,r[1]-o,r[2]+2*o,r[3]+2*o);}
  g.fillStyle=hex(c.color);for(const r of rects)g.fillRect(...r);g.globalAlpha=1;
}
function showCrosshair(){
  if(!crosshair)return;if(overlayDraft?.shape==='circle')crosshair.tStyle=false;const c=crosshair;
  for(const k of crossKeys){const input=$('crosshair-'+k);input.value=c[k];input.nextElementSibling.textContent=c[k];}
  $('crosshair-style').value=c.style;$('crosshair-color').value=hex(c.color);for(const k of ['outline','dot','tStyle'])$('crosshair-'+k).checked=c[k];
  crosshairControls();drawCrosshair();
}
async function loadCrosshair(){
  if(!$('crosshair-preview'))return;
  try{crosshairInfo=await api('/api/crosshair');crosshair=crosshairInfo.crosshair;cs2Draft=structuredClone(crosshairInfo.cs2Crosshair||crosshair);showCs2Crosshair();$('crosshair-exec').textContent=crosshairInfo.exec;
    $('cs2-crosshair-style').replaceChildren(...crosshairInfo.styles.map(s=>{const o=el('option',s.label);o.value=s.id;return o;}));
    $('crosshair-presets').replaceChildren(...crosshairInfo.presets.map(p=>{const b=el('button',p.label,'subtle');b.type='button';b.addEventListener('click',()=>{crosshairDirty(true);crosshair={...p.crosshair,color:[...p.crosshair.color]};if(overlayDraft){overlayDraft.shape='cross';overlayDraft.gamePreset='';showGameCrosshairs();}showCrosshair();showOverlayEditor();});return b;}));
    overlayDraft={...crosshairInfo.overlay};
    if(globalThis.TecMonArt&&$('art-canvas')){
      artStudio=globalThis.TecMonArt.create({onChange:artwork=>{crosshairDirty(true);overlayDraft.artwork=artwork;overlayDraft.shape='image';overlayDraft.gamePreset='';showGameCrosshairs();if($('crosshair-game-status'))$('crosshair-game-status').textContent='Eigenes Design geändert. Zum Übernehmen Einstellungen speichern.';showCrosshair();showOverlayEditor();}});
      artStudio.load(overlayDraft.artwork);
    }
    loadGameCrosshairs();studioMode('games');showCs2Crosshair();showCrosshair();showOverlayEditor();showOverlay(crosshairInfo.overlay);showMotion(crosshairInfo.motion,true);}catch(error){notice(error);}
}
for(const mode of studioModes)$('crosshair-tab-'+mode)?.addEventListener('click',()=>{
  /* Reines Umschalten der Reiter ändert den Entwurf nicht (Nutzermeldung 14.12.2026: die Vorschau zeigte danach ein
     anderes Fadenkreuz als gewählt). Erst eine Änderung im Reiter übernimmt dessen Form. */
  studioMode(mode);if(!overlayDraft)return;
  showCrosshair();showOverlayEditor();
});
for(const mode of studioModes)$('crosshair-tab-'+mode)?.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?studioModes[0]:e.key==='End'?studioModes.at(-1):studioModes[(studioModes.indexOf(mode)+(e.key==='ArrowRight'?1:studioModes.length-1))%studioModes.length];$('crosshair-tab-'+next).click();$('crosshair-tab-'+next).focus();});
for(const k of crossKeys)$('crosshair-'+k)?.addEventListener('input',e=>{if(k!=='alpha')leaveImage();crosshair[k]=Number(e.target.value);showCrosshair();});
for(const k of ['outline','dot','tStyle'])$('crosshair-'+k)?.addEventListener('change',e=>{leaveImage();crosshair[k]=e.target.checked;if(k==='tStyle'&&e.target.checked&&overlayDraft)chooseCrosshairShape('t');showCrosshair();});
$('crosshair-style')?.addEventListener('change',e=>{crosshair.style=Number(e.target.value);showCrosshair();});
$('crosshair-color')?.addEventListener('input',e=>{leaveImage();const v=e.target.value;crosshair.color=[1,3,5].map(i=>parseInt(v.slice(i,i+2),16));showCrosshair();});
$('crosshair-import')?.addEventListener('click',async()=>{try{const result=await api('/api/crosshair/decode',{code:$('crosshair-code').value});cs2Draft=result.crosshair;showCs2Crosshair();$('crosshair-cfg-status').textContent='Code in den CS2-Entwurf übernommen. Noch nicht gespeichert.';}catch(error){notice(error);}});
$('crosshair-copy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(crossCommands(cs2Draft).join('; '));$('crosshair-cfg-status').textContent='CS2-Befehle kopiert. In der CS2-Konsole einfügen.';}catch(error){notice(error);}});
$('crosshair-save')?.addEventListener('click',async()=>{const button=$('crosshair-save');button.disabled=true;try{const rev=crosshairRev;const result=await api('/api/crosshair/profile',{crosshair,overlay:overlayDraft});crosshair=result.crosshair;overlayDraft={...result.overlay};artStudio?.saved();if(rev===crosshairRev)crosshairDirty(false);if($('crosshair-game-status'))$('crosshair-game-status').textContent='Gespeichert. Die Spielauswahl filtert nur die Vorlagen; dein Fadenkreuz bleibt erhalten.';showCrosshair();showOverlayEditor();showOverlay(result.overlay);notice({message:result.message});}catch(error){notice(error);}finally{button.disabled=false;}});
for(const key of [...Array.from({length:12},(_,i)=>`F${i+1}`),...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789','Home','End','Insert','PageUp','PageDown','Pause']){if(![...($('overlay-hotkey')?.options||[])].some(o=>o.value===key)){const option=el('option',key);option.value=key;$('overlay-hotkey')?.append(option);}}
$('overlay-autoSniper')?.addEventListener('change',e=>{if(overlayDraft)overlayDraft.autoSniper=e.target.checked;});
/* Änderungen im Editor gelten erst nach dem Speichern; der Hinweis steht direkt neben dem Knopf. */
for(const type of ['input','change'])$('fadenkreuz')?.addEventListener(type,e=>{const t=e.target;if(!t||t.closest?.('#overlay-consent,.crosshair-savebar')||t.id==='overlay-accept')return;if(t.closest?.('#cs2-fadenkreuz,#motion-box')||t.id==='crosshair-game')return;crosshairDirty(true);});
loadCrosshair();
/* Fadenkreuz-Overlay: erst nach gelesenem und bestätigtem Hinweis. */
/* Zeigt die echte Tastenkombination (Standard Strg+Alt+F9), damit niemand F9 allein drückt. */
function overlayShortcut(o){if(!o||!o.hotkey||o.hotkey==='none')return '';const mod={Control:'Strg+',Alt:'Alt+',Shift:'Umschalt+',Win:'Windows+',ControlAlt:'Strg+Alt+',none:''}[o.hotkeyModifier||'ControlAlt']??'';return mod+o.hotkey;}
/* Zähler je ungespeicherter Änderung: ein laufendes Speichern löscht den Hinweis nur, wenn danach nichts mehr geändert wurde. */
let crosshairRev=0;
function crosshairDirty(on){if(on)crosshairRev++;const hint=$('crosshair-dirty');if(hint)hint.textContent=on?'Nicht gespeicherte Änderungen. Erst „Fadenkreuz speichern“ übernimmt sie ins Overlay.':'';$('crosshair-save')?.classList.toggle('is-dirty',!!on);}
function showOverlay(o){
  if(!o||!$('overlay-toggle'))return;crosshairInfo.overlay=o;
  const status=$('overlay-status');const keys=overlayShortcut(o);status.textContent=!o.enabled?'Aus':o.runtime?.paused?`An · ausgeblendet (wieder zeigen: ${keys})`:'An';
  $('overlay-runtime').textContent=o.enabled&&!o.runtime?.connected?'Warte auf die native Windows-Figur. Im Browser allein erscheint kein Bildschirm-Overlay.':o.enabled&&o.hotkey!=='none'&&o.runtime?.hotkey===false?'Tastenkombination nicht verfügbar. Andere Taste wählen und speichern.':o.enabled?o.autoSniper?'Sniper-Automatik aktiv. Wartet auf deine aktive Scout, AWP oder Autosniper in CS2. Die Taste kann die Anzeige pausieren.':(keys?`Overlay aktiv. ${keys} blendet es vorübergehend aus und wieder ein.`:'Overlay aktiv. Keine Taste zum Ausblenden gewählt.'):'';status.classList.toggle('on',o.enabled);
  $('overlay-notice').replaceChildren(...o.notice.map(t=>el('li',t)));
  $('overlay-toggle').textContent=o.enabled?'Overlay ausschalten':o.accepted?'Overlay einschalten':'Overlay einschalten …';
  if(o.enabled||o.accepted)$('overlay-consent').hidden=true;
  if(crosshairInfo.motion)showRecoil(crosshairInfo.motion);
}
$('overlay-toggle')?.addEventListener('click',async()=>{
  const o=crosshairInfo&&crosshairInfo.overlay;if(!o)return;const button=$('overlay-toggle');
  if(!o.enabled&&!o.accepted){
    const box=$('overlay-consent');
    if(box.hidden){box.hidden=false;button.textContent='Zustimmen und einschalten';$('overlay-accept').focus();return;}
    if(!$('overlay-accept').checked){notice({message:'Bitte erst den Hinweis bestätigen.'});$('overlay-accept').focus();return;}
  }
  button.disabled=true;
  try{if(!o.enabled){const rev=crosshairRev;await api('/api/crosshair/profile',{crosshair,overlay:overlayDraft});if(rev===crosshairRev)crosshairDirty(false);}const result=await api('/api/crosshair/overlay',{enabled:!o.enabled,accept:o.noticeVersion});showOverlay(result.overlay);showMotion(result.motion);notice({message:result.message});}catch(error){notice(error);}finally{button.disabled=false;}
});
/* Bewegtes Fadenkreuz (Experiment): nur nach eigenem Hinweis. Die Testfläche rechnet mit derselben Formel wie die Figur. */
const motionNumeric=['sway','drag','mouse','walk','sprint','crouch','ads','recoil','recover','bloom','smooth','rpm'];
let motionDraft=null;
/* Waffenwahl der CS2-Karte bleibt getrennt, bis „Einschalten“/„Speichern“ der Karte sie speichert. */
let recoilPick=null;
function showMotion(m,reload){
  if(!m||!$('motion-toggle'))return;crosshairInfo.motion=m;
  if(reload||!motionDraft){recoilPick=null;motionDraft={};for(const k of [...motionNumeric,'sens','dpi','hideOnAds','exact','stretch','app','pattern'])motionDraft[k]=m[k];}
  const pick=$('motion-pattern');if(pick&&Array.isArray(m.sprays)&&pick.options.length<3)for(const w of m.sprays)pick.append(new Option(w.label+' · '+w.rpm+' Schuss/min',w.id));
  if(pick)pick.value=motionDraft.pattern??'auto';
  for(const k of motionNumeric){const input=$('motion-'+k);input.value=motionDraft[k];input.nextElementSibling.textContent=motionDraft[k];}
  $('motion-hideOnAds').checked=motionDraft.hideOnAds!==false;$('motion-app').value=motionDraft.app||'';
  const overlayOn=!!crosshairInfo.overlay?.enabled;
  $('motion-status').textContent=m.enabled?(overlayOn?'An':'An · Overlay aus'):'Aus';$('motion-status').classList.toggle('on',m.enabled&&overlayOn);
  $('motion-runtime').textContent=m.recoilPaused&&/^cs2/i.test(String(m.app||'').trim())?'„Recoil nachzeichnen“ ist entfernt. In CS2 bewegt sich das Fadenkreuz nicht mehr; trage eine andere App ein.':m.enabled&&!overlayOn?'Schalte oben das Fadenkreuz-Overlay ein, sonst bewegt sich nichts.':m.enabled?`Aktiv, sobald ${m.app||'die App'} vorn liegt. Nur Schätzung, kein Spielzugriff.`+(m.spray?` Spraymuster jetzt: ${m.spray.label}.`:m.pattern==='auto'?' Spraymuster: noch keine Waffe aus CS2 gemeldet, bis dahin allgemeiner Rückstoß.':''):'';
  $('motion-notice').replaceChildren(...m.notice.map(t=>el('li',t)));
  $('motion-toggle').textContent=m.enabled?'Bewegung ausschalten':m.accepted?'Bewegung einschalten':'Bewegung einschalten …';
  if(m.enabled||m.accepted)$('motion-consent').hidden=true;
  showRecoil(m);
}
/* Recoil nachzeichnen (Nutzerwunsch 08.12.2026): eigene CS2-Karte statt Auswahlliste im allgemeinen Experiment.
   Waffen als Kacheln mit gezeichnetem Muster; die Wahl bleibt motionDraft.pattern, gespeichert über denselben Weg. */
function recoilChoice(m){const id=recoilPick??motionDraft?.pattern??'auto',list=m?.sprays||[];if(id==='auto')return {id,label:'Automatisch',spray:m?.autoSpray||null};if(id==='')return {id,label:'Allgemein',spray:null};const w=list.find(x=>x.id===id);return {id,label:w?w.label:id,spray:w||null};}
function drawRecoil(canvas,points,opts={}){
  const g=canvas.getContext&&canvas.getContext('2d');if(!g)return;const w=canvas.width,h=canvas.height,pad=opts.pad??14;
  g.clearRect(0,0,w,h);if(!opts.mini){const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#211a2e');bg.addColorStop(1,'#0c0a12');g.fillStyle=bg;g.fillRect(0,0,w,h);g.strokeStyle='rgba(167,139,250,.14)';g.lineWidth=1;for(let y=pad;y<h;y+=24){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke();}
  if(!points||!points.length){g.fillStyle='rgba(232,230,240,.55)';g.font=(opts.mini?'10':'13')+'px Segoe UI, sans-serif';g.textAlign='center';g.fillText(opts.mini?'≈':(opts.empty||'Allgemeine Schätzung'),w/2,h/2);return;}
  const maxX=Math.max(1,...points.map(p=>Math.abs(p[0]))),top=Math.min(...points.map(p=>p[1])),bottom=Math.max(...points.map(p=>p[1]));
  const k=Math.min((w-pad*2)/(maxX*2),(h-pad*2)/Math.max(1,bottom-top));
  const at=p=>[w/2+p[0]*k,h-pad+(p[1]-bottom)*k];
  g.strokeStyle='rgba(167,139,250,.45)';g.lineWidth=opts.mini?1:1.5;g.beginPath();points.forEach((p,i)=>{const [x,y]=at(p);i?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();
  const n=opts.upto??points.length;
  points.forEach((p,i)=>{if(i>=n)return;const [x,y]=at(p),t=points.length>1?i/(points.length-1):0;g.fillStyle=`rgb(${Math.round(167+(232-167)*t)},${Math.round(139+(197-139)*t)},${Math.round(250+(115-250)*t)})`;const r=opts.mini?1.6:(i===n-1&&opts.upto?5:3.2);g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fill();
    if(!opts.mini&&!opts.upto&&(i===0||(i+1)%10===0)){g.fillStyle='rgba(243,241,247,.75)';g.font='10px Segoe UI, sans-serif';g.textAlign='left';g.fillText(String(i+1),x+6,y+3);}});
}
let recoilTimer=0,recoilAnim='';
/* Ein gespeichertes Muster lässt sich im allgemeinen Experiment auf „Allgemein“ zurücksetzen, ohne die App zu ändern:
   ohne CS2-Paket immer, mit Paket wenn die Bewegung für eine andere App eingestellt ist. */
function showPatternReset(m){const reset=$('motion-pattern-reset'),card=$('cs2-recoil');if(reset&&m)reset.hidden=String(motionDraft?.pattern??m.pattern??'')===''||(!!card&&!card.hidden&&/^cs2/i.test(String(motionDraft?.app??m.app??'')));}
/* CS2-Werte (Nutzerwunsch 09.12.2026): Sensitivity × 100 und DPI als ganze Zahlen; Mausweg aus dem Muster in cm. */
function showRecoilValues(choice){
  if(!motionDraft)return;const sens=$('recoil-sens'),dpi=$('recoil-dpi');
  if(sens&&document.activeElement!==sens)sens.value=((motionDraft.sens??100)/100).toFixed(2);
  if(dpi&&document.activeElement!==dpi)dpi.value=motionDraft.dpi??800;
  const exact=$('recoil-exact'),stretch=$('recoil-stretch');if(exact)exact.checked=!!motionDraft.exact;if(stretch)stretch.checked=!!motionDraft.stretch;
  const out=$('recoil-travel');if(!out)return;const M=globalThis.TecMonMotion,s=(motionDraft.sens??100)/100,d=motionDraft.dpi??800;
  const edpi='eDPI '+Math.round(s*d).toLocaleString('de-DE');
  const pts=choice?.spray?.points;
  if(!M||!pts?.length){out.textContent=edpi+'. Wähle eine Waffe, dann steht hier, wie weit du die Maus fürs ganze Magazin ziehen musst.';return;}
  const down=Math.max(0,...pts.map(p=>-p[1]))/M.UNITS_PER_DEGREE,xs=pts.map(p=>p[0]),side=(Math.max(...xs)-Math.min(...xs))/M.UNITS_PER_DEGREE;
  const cm=(v,axis)=>M.mouseCm(v,motionDraft.sens,motionDraft.dpi,axis).toLocaleString('de-DE',{maximumFractionDigits:1});
  out.textContent=`${edpi}. Ganzes ${choice.spray.label}-Magazin: etwa ${cm(down,motionDraft.pitch)} cm nach unten ziehen und seitlich ${cm(side,motionDraft.yaw)} cm hin und her (Schätzung aus dem Muster).`;
}
function showRecoil(m){
  showPatternReset(m);
  const box=$('recoil-weapons'),canvas=$('recoil-preview');if(!box||!canvas||!m)return;
  const choice=recoilChoice(m),list=m.sprays||[];
  if(box.childElementCount!==list.length+2){
    box.replaceChildren();
    for(const w of [{id:'auto',label:'Automatisch',hint:'Waffe aus CS2'},{id:'',label:'Allgemein',hint:'geschätzt'},...list.map(x=>({id:x.id,label:x.label,hint:x.rpm+'/min',points:x.points}))]){
      const b=el('button','','recoil-weapon');b.type='button';b.dataset.pattern=w.id;const mini=document.createElement('canvas');mini.width=44;mini.height=56;mini.setAttribute('aria-hidden','true');
      const text=el('span','','recoil-weapon-text');text.append(el('strong',w.label),el('small',w.hint));b.append(mini,text);
      if(w.points)drawRecoil(mini,w.points,{mini:true,pad:4});else{const g=mini.getContext&&mini.getContext('2d');if(g){g.fillStyle=w.id==='auto'?'#e8c573':'#a78bfa';g.font='bold 18px Segoe UI, sans-serif';g.textAlign='center';g.fillText(w.id==='auto'?'A':'≈',22,34);}}
      b.addEventListener('click',()=>{if(!motionDraft)return;recoilPick=w.id;showRecoil(crosshairInfo.motion);});
      box.append(b);
    }
  }
  for(const b of box.children)b.setAttribute('aria-pressed',String(b.dataset.pattern===choice.id));
  /* Auch bei direktem Sprung auf #cs2-recoil: einmal still aus CS2 lesen, solange noch 1,00 eingetragen ist. */
  if(!recoilSensTried&&(motionDraft?.sens??100)===100&&canvas.offsetParent)readCs2Sens(true);
  showRecoilValues(choice);
  const pick=$('motion-pattern');if(pick&&pick.value!==choice.id)pick.value=choice.id;
  const points=choice.spray?.points||null,overlayOn=!!crosshairInfo.overlay?.enabled,cs2App=/^cs2/i.test(String(m.app||'')),overlayApp=String(crosshairInfo.overlay?.app||'').trim(),overlayCs2=!overlayApp||!!crosshairInfo.overlay?.autoSniper||/^cs2(\.exe)?$/i.test(overlayApp);
  $('recoil-caption').textContent=choice.id==='auto'?(choice.spray?'Automatisch · gerade '+choice.spray.label:'Automatisch · noch keine Waffe gemeldet'):choice.spray?choice.spray.label+' · '+choice.spray.rpm+' Schuss/min':'Allgemein · ohne festes Muster';
  const on=m.enabled&&overlayOn&&cs2App&&overlayCs2;$('recoil-status').textContent=on?'An':'Aus';$('recoil-status').classList.toggle('on',on);
  const setup=$('recoil-setup');if(setup)setup.textContent=on?'Speichern':'Einschalten';
  $('recoil-runtime').textContent=!m.enabled?'Noch aus. „Einschalten“ stellt alles für CS2 ein und übernimmt Sensitivity und Mauswerte aus deinem CS2.':!overlayOn?'Das Experiment ist an, aber das Fadenkreuz-Overlay ist aus.':!cs2App?`Das bewegte Fadenkreuz ist gerade für „${m.app||'keine App'}“ eingestellt, nicht für CS2.`:!overlayCs2?`Das Fadenkreuz-Overlay zeigt sich nur bei „${overlayApp}“. Unter Anpassen › Fadenkreuz das App-Feld leeren oder „cs2“ eintragen.`:'Bereit: in CS2 Linksklick halten. Nur eine Schätzung zum Üben.';
  /* Abfragen alle 2 s aktualisieren nur den Status; die Vorschau startet nur bei anderem Muster neu. */
  const anim=choice.id+'|'+(choice.spray?.weapon||choice.spray?.id||'')+'|'+(choice.spray?.rpm||0)+'|'+(points?points.length:0);
  const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(!still&&anim===recoilAnim&&recoilTimer&&canvas.isConnected)return;
  recoilAnim=anim;clearTimeout(recoilTimer);recoilTimer=0;
  if(!points||still||!canvas.isConnected){drawRecoil(canvas,points,{empty:choice.id==='auto'?'Automatisch: Waffe aus CS2':undefined});return;}
  const rpm=choice.spray?.rpm||600;let i=0;
  const step=()=>{if(!canvas.isConnected||canvas.closest('[hidden]')){recoilTimer=0;drawRecoil(canvas,points);return;}i=i>=points.length+8?1:i+1;drawRecoil(canvas,points,{upto:Math.min(i,points.length)});recoilTimer=setTimeout(step,i>points.length?140:60000/rpm);};
  step();
}
$('recoil-setup')?.addEventListener('click',async()=>{if(!motionDraft)return;const button=$('recoil-setup');button.disabled=true;const motion={...motionDraft,pattern:recoilPick??motionDraft.pattern,app:'cs2',exact:true};
  try{
    /* Ein einziger Auftrag: Werte speichern; ob schon zugestimmt wurde, entscheidet der Dienst nach seinem aktuellen
       Stand (enableIfAccepted), nicht ein veralteter Tab. Ohne Zustimmung nur speichern und zum Hinweis springen. */
    const result=await api('/api/crosshair/motion',{motion,enableIfAccepted:true,readCs2:true});
    /* Das Fadenkreuz-Overlay ist ein allgemeines Werkzeug (auch außerhalb von CS2): nie stillschweigend mit einschalten. */
    const o=result.overlay||crosshairInfo?.overlay;let message=result.message;
    showMotion(result.motion,true);
    if(!result.motion.enabled){$('recoil-motion')?.click();message='Gespeichert. Bitte unter „Overlay und Bewegung“ den Hinweis lesen und das Experiment einschalten.';}
    else if(!o?.enabled)message='Gespeichert und Experiment an. Schalte unter Anpassen › Fadenkreuz-Overlay noch das Overlay ein (App-Feld „cs2“ zeigt es nur in CS2).';
    notice({message});
  }catch(error){notice(error);}finally{button.disabled=false;}});
$('recoil-sens')?.addEventListener('change',e=>{if(!motionDraft)return;recoilSensEdits++;const v=Number(String(e.target.value).replace(',','.'));if(Number.isFinite(v)&&v>0)motionDraft.sens=Math.round(Math.min(20,Math.max(0.01,v))*100);showRecoil(crosshairInfo.motion);});
/* Sensitivity aus CS2s eigener Einstellungsdatei (Nutzerentscheid 09.12.2026): der Dienst liest nur den Wert
   „sensitivity“; er landet im Entwurf und wird erst mit „Einschalten“/„Speichern“ der Karte gespeichert. Beim ersten Öffnen der Karte
   einmal still versuchen, solange noch der Standard 1,00 eingetragen ist. */
let recoilSensTried=false,recoilSensEdits=0;
async function readCs2Sens(quiet){
  if(!motionDraft)return;recoilSensTried=true;const button=$('recoil-sens-read');if(button)button.disabled=true;
  /* Antwort nur übernehmen, wenn derselbe Entwurf noch gilt und niemand die Sensitivity inzwischen selbst geändert hat. */
  const draft=motionDraft,edits=recoilSensEdits;
  try{const result=await api('/api/crosshair/cs2-sens',{});const fresh=motionDraft===draft&&recoilSensEdits===edits;
    if(result.sens&&fresh){motionDraft.sens=result.sens;if(result.yaw)motionDraft.yaw=result.yaw;if(result.pitch)motionDraft.pitch=result.pitch;showRecoil(crosshairInfo.motion);}
    if(fresh&&(!quiet||result.sens))notice({message:result.message});}
  catch(error){if(!quiet)notice(error);}finally{if(button)button.disabled=false;}
}
$('recoil-sens-read')?.addEventListener('click',()=>readCs2Sens(false));
$('recoil-dpi')?.addEventListener('change',e=>{if(!motionDraft)return;const v=Number(e.target.value);if(Number.isFinite(v)&&v>0)motionDraft.dpi=Math.round(Math.min(32000,Math.max(100,v)));showRecoil(crosshairInfo.motion);});
$('recoil-exact')?.addEventListener('change',e=>{if(motionDraft)motionDraft.exact=e.target.checked;});
$('recoil-stretch')?.addEventListener('change',e=>{if(motionDraft)motionDraft.stretch=e.target.checked;});
$('motion-pattern-general')?.addEventListener('click',()=>{if(!motionDraft)return;recoilPick=null;motionDraft.pattern='';const pick=$('motion-pattern');if(pick)pick.value='';showRecoil(crosshairInfo.motion);notice({message:'Allgemeine Schätzung gewählt. Mit „Bewegung speichern“ übernehmen.'});});
$('recoil-motion')?.addEventListener('click',()=>{const box=$('motion-box');if(box){box.open=true;box.scrollIntoView({behavior:'smooth'});}
  /* Hinweis gleich aufklappen, damit nur noch Haken und ein Klick fehlen. */
  const m=crosshairInfo?.motion,consent=$('motion-consent');if(m&&!m.enabled&&!m.accepted&&consent){consent.hidden=false;$('motion-toggle').textContent='Zustimmen und einschalten';$('motion-accept')?.focus({preventScroll:true});}});
document.addEventListener('toggle',e=>{if(e.target instanceof HTMLDetailsElement&&e.target.open&&e.target.querySelector(':scope>#cs2-recoil')&&crosshairInfo?.motion){showRecoil(crosshairInfo.motion);if(!recoilSensTried&&(motionDraft?.sens??100)===100)readCs2Sens(true);}},true);
for(const k of motionNumeric)$('motion-'+k)?.addEventListener('input',e=>{if(!motionDraft)return;motionDraft[k]=Number(e.target.value);e.target.nextElementSibling.textContent=e.target.value;});
$('motion-hideOnAds')?.addEventListener('change',e=>{if(motionDraft)motionDraft.hideOnAds=e.target.checked;});
$('motion-app')?.addEventListener('input',e=>{if(!motionDraft)return;motionDraft.app=e.target.value;showPatternReset(crosshairInfo?.motion);});
$('motion-pattern')?.addEventListener('change',e=>{if(!motionDraft)return;recoilPick=e.target.value;showRecoil(crosshairInfo.motion);});
$('motion-save')?.addEventListener('click',async()=>{const button=$('motion-save');button.disabled=true;try{const result=await api('/api/crosshair/motion',{motion:motionDraft});showMotion(result.motion,true);notice({message:result.message});}catch(error){notice(error);}finally{button.disabled=false;}});
$('motion-toggle')?.addEventListener('click',async()=>{
  const m=crosshairInfo&&crosshairInfo.motion;if(!m)return;const button=$('motion-toggle');
  if(!m.enabled&&!m.accepted){
    const box=$('motion-consent');
    if(box.hidden){box.hidden=false;button.textContent='Zustimmen und einschalten';$('motion-accept').focus();return;}
    if(!$('motion-accept').checked){notice({message:'Bitte erst den Hinweis bestätigen.'});$('motion-accept').focus();return;}
  }
  button.disabled=true;
  try{const result=await api('/api/crosshair/motion',m.enabled?{enabled:false}:{motion:motionDraft,enabled:true,accept:m.noticeVersion});showMotion(result.motion,true);notice({message:result.message});}catch(error){notice(error);}finally{button.disabled=false;}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('motion-consent')&&!$('motion-consent').hidden&&!(crosshairInfo&&crosshairInfo.motion?.accepted)){$('motion-consent').hidden=true;$('motion-accept').checked=false;showMotion(crosshairInfo.motion);}});
(()=>{
  const canvas=$('motion-preview');if(!canvas||!globalThis.TecMonMotion)return;
  const M=globalThis.TecMonMotion,keys=new Set();let state=M.create(),dx=0,dy=0,buttons=0,frame=0,last=0,active=false;
  const codes={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ShiftLeft:'shift',ShiftRight:'shift',ControlLeft:'crouch',ControlRight:'crouch',KeyC:'crouch'};
  function paint(out){
    const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,c=crosshair||{color:[167,139,250],size:3,gap:-1,thickness:1};
    const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#2a2338');sky.addColorStop(.6,'#151020');sky.addColorStop(1,'#0b0a11');g.fillStyle=sky;g.fillRect(0,0,w,h);
    g.strokeStyle='rgba(167,139,250,.25)';g.lineWidth=1;g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
    if(!out||out.hidden){g.fillStyle='rgba(232,230,240,.6)';g.font='12px Segoe UI, sans-serif';g.textAlign='center';g.fillText(out?.hidden?'Zielen: Overlay ausgeblendet':'Hineinklicken zum Testen',w/2,h-12);if(out?.hidden)return;}
    /* Gleiche Form wie Live-Vorschau und Overlay (Umriss, Punktgröße, Deckkraft, Drehung, Skalierung), in Originalgröße
       (1080p). Früher zeichnete die Testfläche eine vereinfachte Form ohne Umriss und mit festem Punkt (Nutzermeldung 14.12.2026). */
    const x=Math.round(w/2+(out?out.x:0)),y=Math.round(h/2+(out?out.y:0)),sp=out?Math.round(out.spread):0,o2=overlayDraft||{},s=Math.max(.5,Math.min(4,o2.scale||1));
    g.save();g.translate(x,y);
    if(o2.shape==='image'&&o2.artwork&&globalThis.TecMonArt){g.rotate((o2.rotation||0)*Math.PI/180);g.globalAlpha=(c.alpha??255)/255;globalThis.TecMonArt.draw(g,o2.artwork,Math.min(160,(o2.imageSize||32)*s));}
    else paintCrosshair(g,{outlineThickness:1,alpha:255,...c},o2,s,sp);
    g.restore();
  }
  function tick(now){
    if(!active){frame=0;return;}
    const dt=last?(now-last)/1000:0;last=now;
    const input={dx,dy,fire:(buttons&1)===1,ads:(buttons&2)===2};for(const k of keys)input[k]=true;dx=dy=0;
    paint(view(M.step(state,input,dt,{...(motionDraft||M.DEFAULTS),spray:previewSpray()})));frame=requestAnimationFrame(tick);
  }
  /* Vorschau: feste Waffe oder bei „Automatisch“ die gerade in CS2 gemeldete Waffe, sonst AK-47 als Beispiel. */
  function previewSpray(){const m=crosshairInfo&&crosshairInfo.motion,list=m&&m.sprays||[],id=motionDraft?.pattern??'auto';if(id==='')return null;return id==='auto'?(m&&m.autoSpray)||list[0]||null:list.find(w=>w.id===id)||null;}
  /* Die Testfläche ist kleiner als der Bildschirm: Spraymuster passend verkleinern. */
  function view(out){if(!out||!previewSpray())return out;const k=(canvas.height/2-12)/M.SPRAY_LIMIT;return {...out,x:out.x*k,y:out.y*k};}
  function start(){if(active)return;active=true;last=0;state=M.create();frame=requestAnimationFrame(tick);}
  function stop(){active=false;keys.clear();buttons=0;if(frame)cancelAnimationFrame(frame);frame=0;paint(null);}
  canvas.addEventListener('focus',start);canvas.addEventListener('blur',stop);
  canvas.addEventListener('keydown',e=>{if(e.key==='Escape'){canvas.blur();return;}const k=codes[e.code];if(k){keys.add(k);e.preventDefault();}});
  canvas.addEventListener('keyup',e=>{const k=codes[e.code];if(k){keys.delete(k);e.preventDefault();}});
  canvas.addEventListener('mousemove',e=>{if(active){dx+=e.movementX||0;dy+=e.movementY||0;}});
  canvas.addEventListener('mousedown',e=>{canvas.focus();buttons=e.buttons;e.preventDefault();});
  canvas.addEventListener('mouseup',e=>{buttons=e.buttons;});
  canvas.addEventListener('mouseleave',()=>{buttons=0;});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  paint(null);
})();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('overlay-consent')&&!$('overlay-consent').hidden&&!(crosshairInfo&&crosshairInfo.overlay.accepted)){$('overlay-consent').hidden=true;$('overlay-accept').checked=false;showOverlay(crosshairInfo.overlay);}});

for(const key of [...overlayNumeric,'shape','target','app','hotkey','hotkeyModifier'])$('overlay-'+key)?.addEventListener('input',e=>{if(!overlayDraft)return;if(overlayNumeric.includes(key)&&e.target.value==='')return;if(key==='shape'){chooseCrosshairShape(e.target.value);showCrosshair();}else{if(key==='dotSize')leaveImage();overlayDraft[key]=overlayNumeric.includes(key)?Number(e.target.value):e.target.value;}if(e.target.nextElementSibling?.tagName==='OUTPUT')e.target.nextElementSibling.textContent=e.target.value;$('overlay-monitor').disabled=overlayDraft.target!=='monitor';drawCrosshair();});
$('crosshair-reset')?.addEventListener('click',()=>{crosshair={...crosshairInfo.presets[0].crosshair,color:[...crosshairInfo.presets[0].crosshair.color]};overlayDraft={...crosshairInfo.overlayDefaults};artStudio?.load(null);crosshairDirty(true);loadGameCrosshairs();studioMode('games');showCs2Crosshair();showCrosshair();showOverlayEditor();notice({message:'Standard geladen. Zum Übernehmen speichern.'});});
function showCs2Crosshair(){
  if(!cs2Draft)return;
  for(const k of ['size','gap','thickness','alpha','outlineThickness']){const n=$('cs2-crosshair-'+k);if(n){n.value=cs2Draft[k];n.nextElementSibling.textContent=cs2Draft[k];}}
  for(const k of ['dot','tStyle','outline','recoil'])if($('cs2-crosshair-'+k))$('cs2-crosshair-'+k).checked=!!cs2Draft[k];
  // Ohne bewusste Wahl bleibt cl_crosshair_recoil unverändert: halb gesetzt zeigen, nicht als „aus“.
  if($('cs2-crosshair-recoil')){const r=$('cs2-crosshair-recoil');r.indeterminate=typeof cs2Draft.recoil!=='boolean';r.title=r.indeterminate?'Unverändert: TecMon schreibt cl_crosshair_recoil erst, wenn du es an- oder ausschaltest.':'';}
  if($('cs2-crosshair-color'))$('cs2-crosshair-color').value=hex(cs2Draft.color);
  if($('cs2-crosshair-style'))$('cs2-crosshair-style').value=cs2Draft.style;
  $('crosshair-commands').textContent=crossCommands(cs2Draft).join('\n');
  drawCrosshair($('cs2-crosshair-preview'),cs2Draft,{shape:'cross',scale:1,rotation:0,dotSize:2});
}
for(const k of ['size','gap','thickness','alpha','outlineThickness','style','color','dot','tStyle','outline','recoil'])$('cs2-crosshair-'+k)?.addEventListener('input',e=>{
  if(!cs2Draft)return;
  cs2Draft[k]=k==='color'?[1,3,5].map(i=>parseInt(e.target.value.slice(i,i+2),16)):['dot','tStyle','outline','recoil'].includes(k)?e.target.checked:Number(e.target.value);
  showCs2Crosshair();$('crosshair-cfg-status').textContent='CS2-Entwurf geändert. Noch nicht gespeichert.';
});
$('crosshair-cs2-open')?.addEventListener('click',()=>{location.hash='cs2-fadenkreuz';$('cs2-fadenkreuz').scrollIntoView({block:'start',behavior:'smooth'});});
$('crosshair-cfg-save')?.addEventListener('click',async()=>{try{const result=await api('/api/crosshair/cs2-save',{crosshair:cs2Draft});cs2Draft=result.cs2Crosshair;showCs2Crosshair();$('crosshair-cfg-status').textContent=result.message;notice(result);}catch(error){notice(error);}});
async function importCrosshairCfg(){
  try{const result=await api('/api/crosshair/import-cfg',{text:$('crosshair-cfg-text').value,crosshair:cs2Draft});
    cs2Draft=result.crosshair;showCs2Crosshair();
    $('crosshair-cfg-status').textContent=result.imported+' Fadenkreuzwerte übernommen · '+result.ignored+' andere Befehle ignoriert.'+(result.unsupported.length?' Nicht unterstützte Fadenkreuzbefehle: '+result.unsupported.join(', ')+'.':'')+(result.rounded?.length?' Auf Editor-Schrittweite gerundet: '+result.rounded.join(', ')+'.':'')+' Noch nicht gespeichert. CFG herunterladen oder bewusst in CS2 speichern.';
  }catch(error){$('crosshair-cfg-status').textContent=error.message;notice(error);}
}
$('crosshair-cfg-import')?.addEventListener('click',importCrosshairCfg);
$('crosshair-cfg-file')?.addEventListener('change',async e=>{try{const file=e.target.files?.[0];if(!file)return;if(file.size>65536)throw Error('CFG bitte höchstens 64 KB groß wählen.');$('crosshair-cfg-text').value=await file.text();await importCrosshairCfg();}catch(error){$('crosshair-cfg-status').textContent=error.message;notice(error);}finally{e.target.value='';}});
$('crosshair-cfg-download')?.addEventListener('click',async()=>{try{const result=await api('/api/crosshair/export-cfg',{crosshair:cs2Draft});const url=URL.createObjectURL(new Blob([result.text],{type:'text/plain;charset=utf-8'}));const a=el('a');a.href=url;a.download='tecmon_crosshair.cfg';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);$('crosshair-cfg-status').textContent='CFG-Download gestartet. In den CS2-cfg-Ordner legen und mit exec tecmon_crosshair laden.';}catch(error){notice(error);}});

/* CFG-Sammlung: feste Einträge vom Companion, Tasten nur aus der Liste. */
const cfgOpen=new Set(['pro']);
function showCfgs(info){
  const list=$('cfg-list');if(!list||!info)return;
  list.replaceChildren(...info.groups.map(g=>{
    const items=info.items.filter(i=>i.group===g.id);if(!items.length)return el('div','');
    const box=document.createElement('details');box.className='cfg-group';box.open=cfgOpen.has(g.id);
    const active=items.filter(i=>i.installed).length;const head=document.createElement('summary');head.append(el('span',g.label));if(active)head.append(el('span',active+' aktiv','cfg-count'));box.append(head);
    box.addEventListener('toggle',()=>{if(box.open)cfgOpen.add(g.id);else cfgOpen.delete(g.id);});
    for(const item of [...items].sort((a,b)=>a.label.localeCompare(b.label,'de'))){
      const card=el('div','','cfg-item'+(item.installed?' on':''));
      const row=el('div','','cfg-row');row.append(el('strong',item.label));
      let select=null;
      if(item.bind){select=document.createElement('select');select.setAttribute('aria-label','Taste für '+item.label);select.replaceChildren(...info.keys.map(k=>{const o=el('option',k.toUpperCase());o.value=k;return o;}));select.value=item.key||item.defaultKey;row.append(select);}
      const install=el('button',item.installed?'Neu speichern':'In CS2 speichern');install.type='button';
      install.addEventListener('click',async()=>{install.disabled=true;try{const r=await api('/api/cfgs/install',{id:item.id,key:select?select.value:''});showCfgs(r);notice({message:r.message});}catch(error){notice(error);}finally{install.disabled=false;}});
      row.append(install);
      if(item.installed){const remove=el('button','Entfernen','subtle');remove.type='button';remove.addEventListener('click',async()=>{remove.disabled=true;try{const r=await api('/api/cfgs/remove',{id:item.id});showCfgs(r);notice({message:r.message});}catch(error){notice(error);}finally{remove.disabled=false;}});row.append(remove);}
      card.append(row,el('p',item.description));
      if(item.source)card.append(el('small','Quelle: '+item.source+'. Profis ändern ihre Einstellungen öfter.'));
      const exec=el('p','');exec.append('Laden in CS2: ',el('code',item.exec));card.append(exec);
      const details=document.createElement('details');details.append(el('summary','Befehle ansehen'),el('pre',item.commands.join('\n')));card.append(details);
      box.append(card);
    }
    return box;
  }));
}
async function loadCfgs(){if(!$('cfg-list'))return;try{showCfgs(await api('/api/cfgs'));}catch(error){notice(error);}}
loadCfgs();
/* TecMon: Werte, Persönlichkeit, Interaktionen und Mini-Spiele. Alles lokal; die Figur zeigt die Antworten. */
let pet=null;
function showPet(state){
  if(!state||!$('pet-heading'))return;pet=state;
  $('pet-heading').textContent=`Level ${state.level}`;const mode=state.modes.find(m=>m.id===state.mode);$('pet-mode-badge').textContent=mode?mode.label:state.mode;
  $('pet-xp').max=state.next;$('pet-xp').value=state.xp;$('pet-xp-text').textContent=`${state.xp}/${state.next}`;
  for(const k of ['mood','energy','friendship']){$('pet-'+k).value=state[k];$(`pet-${k}-text`).textContent=state[k];}
  if(state.event)$('pet-says').textContent=`„${state.event.text}“`;
  else if(!$('pet-says').textContent)$('pet-says').textContent='Klick auf einen Knopf, dann antwortet TecMon hier und in seiner Sprechblase.';
  /* Kurzer Hinweis, warum TecMon gerade nicht mitmacht (schläft oder müde); sonst ausgeblendet. */
  const hint=$('pet-hint');if(hint){const text=state.asleep?'TecMon schläft und lädt Energie auf. Anstupsen oder ein Snack weckt ihn.':state.energy<10?'TecMon ist zu müde für Tricks. Ein Snack oder etwas Schlaf hilft.':'';hint.textContent=text;hint.hidden=!text;}
  $('pet-sleep').textContent=state.asleep?'Aufwecken':'Schlafen';$('pet-sleep').dataset.pet=state.asleep?'wake':'sleep';
  const modes=$('pet-modes');if(modes.childElementCount!==state.modes.length)modes.replaceChildren(...state.modes.map(m=>{const b=el('button',m.label);b.type='button';b.dataset.mode=m.id;b.setAttribute('role','radio');b.addEventListener('click',()=>{if(m.id==='huan'&&pet&&pet.mode!=='huan'&&!confirm('HUAN-Modus (ab 18) einschalten?\n\nTecMon wird derb: Flüche und harter Trashtalk über dein Aim, deine Waffenwahl, dein Quiz-Wissen und deine Spielweise. Keine Beleidigungen von Menschen.'))return;petCall('/api/pet/mode',{mode:m.id});});return b;}));
  for(const b of modes.children){const on=b.dataset.mode===state.mode;b.className=on?'':'subtle';b.setAttribute('aria-checked',on);}
  const c=state.counts||{},games=['reaction','rps','quiz','guess','memory','price','aim'].reduce((n,g)=>n+(c['game_'+g]||0),0);
  $('pet-counts').textContent=`Angestupst ${c.poke||0}× · Witze ${c.joke||0}× · Komplimente ${c.compliment||0}× · Tricks ${c.trick||0}× · Snacks ${c.feed||0}× · Minispiele ${games}×`;
  const best=state.best||{};$('game-best').textContent=[best.reaction?`Bester Reaktionstest: ${best.reaction} ms`:'',c.win_rps?`Schere-Stein-Papier gewonnen: ${c.win_rps}×`:'',c.win_quiz?`Quiz richtig: ${c.win_quiz}×`:'',best.aim?`Ziele: ${(best.aim/1000).toFixed(2)} s`:'',best.memory?`Muster: ${best.memory}`:'',best.guess?`Zahl geraten in ${best.guess} Versuchen`:'',c.win_price?`Preise richtig: ${c.win_price}×`:''].filter(Boolean).join(' · ');
}
/* Dota 2: eigener Schalter, eigenes Token, gleiche Regeln (nur eigene Werte, nur in Pausen). */
let dotaTipsSignature='';let dotaFeaturesSignature='';
function dotaTips(dota){
  if(!dota)return;
  $('dota-tips-heading').textContent=!dota.enabled?'Dota-2-Tipps sind aus':dota.connected?(dota.quiet?'Live: Dota 2 · ich bin still':'Live: Dota 2'):'Eingeschaltet · wartet auf Dota 2';
  const toggle=$('dota-toggle');toggle.textContent=dota.enabled?'Ausschalten':'Einschalten';toggle.className=dota.enabled?'subtle':'';toggle.disabled=!dota.enabled&&!dota.available;
  if(dota.error)$('dota-note').textContent=`Konfiguration konnte nicht geschrieben werden: ${dota.error}`;
  else if(!dota.available&&!dota.enabled)$('dota-note').textContent='Dota 2 wurde auf diesem PC nicht gefunden.';
  const featureNext=JSON.stringify(dota.features||[]);
  if(featureNext!==dotaFeaturesSignature){
    dotaFeaturesSignature=featureNext;
    $('dota-features').replaceChildren(...(dota.features||[]).map(f=>{const label=el('label');const box=document.createElement('input');box.type='checkbox';box.checked=f.enabled;box.addEventListener('change',async()=>{box.disabled=true;try{await api('/api/dota2/features',{features:{[f.id]:box.checked}});await refresh();}catch(error){notice(error);box.checked=!box.checked;}finally{box.disabled=false;}});label.append(box,document.createTextNode(f.label));return label;}));
  }
  const next=JSON.stringify((dota.history||[]).map(t=>t.id));
  if(next===dotaTipsSignature)return;dotaTipsSignature=next;
  $('dota-list').replaceChildren(...(dota.history||[]).slice(0,5).map(t=>{const li=el('li','','tip-item');li.append(el('small',tipLabels[t.category]||'Tipp'),document.createTextNode(t.text));return li;}));
}
$('dota-toggle').addEventListener('click',async()=>{const button=$('dota-toggle');button.disabled=true;try{const on=latestState?.dota?.enabled;const result=await api(on?'/api/dota2/disable':'/api/dota2/enable',on?{}:{confirm:true});notice({message:result.message});await refresh();}catch(error){notice(error);}finally{button.disabled=false;}});
async function petCall(url,body){try{const result=await api(url,body);showPet(result.pet);return result.pet;}catch(error){notice(error);}}
document.querySelectorAll('[data-pet]').forEach(b=>b.addEventListener('click',()=>petCall('/api/pet/interact',{action:b.dataset.pet})));
async function loadPet(){try{const state=await api('/api/state');showPet(state.pet);if(state.games)showGames(state.games);}catch(error){}}
/* Fortnite-Paket: Liste der eigenen Replays (nur Zeit und Größe, keine Pfade). Ausgewertet wird auf tecmon.online. */
let fortniteLoaded=false;
async function loadFortniteReplays(){
  fortniteLoaded=true;const status=$('fortnite-status'),list=$('fortnite-list');if(!status||!list)return;
  try{
    const info=await api('/api/fortnite/replays');
    if(!info.folder){status.textContent='Den Replay-Ordner von Fortnite gibt es nur unter Windows.';list.replaceChildren();return;}
    status.textContent=info.replays.length?`${info.replays.length} Replays gefunden. Die Webseite kann sie über die Verbindung abrufen.`:'Noch keine Replays gefunden. In Fortnite unter Einstellungen › Spiel „Replays aufzeichnen“ einschalten.';
    list.replaceChildren(...info.replays.slice(0,8).map(r=>el('li',`${new Date(r.time).toLocaleString()} · ${(r.size/1048576).toFixed(1)} MB`)));
  }catch(error){status.textContent=error.message||String(error);}
}
$('fortnite-refresh')?.addEventListener('click',()=>loadFortniteReplays());
/* Spiel-Pakete: installieren oder entfernen; geplante Spiele nur als Hinweis. */
let gamesSignature='';
function showGames(list){
  const cs2=list.find(g=>g.id==='cs2');document.querySelectorAll('.cs2-only').forEach(n=>{n.hidden=!(cs2&&cs2.installed);});
  const dota=list.find(g=>g.id==='dota2');document.querySelectorAll('.dota2-only').forEach(n=>{n.hidden=!(dota&&dota.installed);});
  const fortnite=list.find(g=>g.id==='fortnite');document.querySelectorAll('.fortnite-only').forEach(n=>{n.hidden=!(fortnite&&fortnite.installed);});if(fortnite?.installed&&!fortniteLoaded)loadFortniteReplays();
  if(crosshairInfo?.motion)showPatternReset(crosshairInfo.motion);
  const signature=JSON.stringify(list.map(g=>[g.id,g.installed,g.status,g.partial,g.busy,g.available]));if(signature===gamesSignature)return;gamesSignature=signature;
  /* Gruppen wie „Valve“ (CS2, Dota 2, Deadlock und das Werkzeug-Paket „Highlights & Clips“), in Reihenfolge des Katalogs. */
  const groups=[...new Set(list.map(g=>g.group||'Weitere Spiele'))];
  $('game-library').replaceChildren(...groups.flatMap(name=>[Object.assign(el('li',name,'game-group-head'),{role:'presentation'}),...list.filter(g=>(g.group||'Weitere Spiele')===name).map(g=>{
    const row=el('li','','game-row'+(g.installed?' installed':''));row.dataset.package=g.id;const info=el('div','');info.append(el('b',g.label));if(g.stage==='alpha')info.querySelector('b').append(el('span','ALPHA','cockpit-alpha'));
    const note=g.status==='planned'?(g.web?`Geplant · Schon jetzt: ${g.web}`:'Geplant'):g.kind==='tools'&&g.available===false?'Nur im installierten Windows-Companion':g.busy?'Wird installiert …':g.partial?`Installiert, für CS2-Highlights fehlt noch HLAE · ${g.features.join(', ')}`:g.installed?`Installiert · ${g.features.join(', ')}`:`Nicht installiert · ${g.features.join(', ')}`;info.append(el('small',note));
    const button=el('button','');button.type='button';
    if(g.kind==='tools'&&(g.busy||g.available===false||g.partial)){button.textContent=g.busy?'Wird installiert …':g.partial?'⬇ HLAE ergänzen':'Nicht verfügbar';button.disabled=!g.partial;if(g.partial)button.addEventListener('click',async()=>{try{const r=await api('/api/games/install',{id:g.id});notice(r.message);showGames(r.games);}catch(error){notice(error);}});}
    else if(g.status==='planned'){button.textContent='Herunterladen';button.disabled=true;button.className='subtle';button.title='Kommt in einem späteren Update.';}
    else if(g.installed){button.textContent='Entfernen';button.className='subtle';button.addEventListener('click',async()=>{
      const i18n=window.TecMonI18n,tools=g.kind==='tools',list=i18n&&i18n.lang!=='de'?g.data.map(d=>i18n.t(d)).join('; '):g.data.join('; ');
      const question=i18n&&i18n.lang!=='de'?(tools?i18n.format('{0} entfernen? Gelöscht werden: {1}. Clip-Puffer und Highlight-Videos gehen danach nicht mehr, bis du das Paket wieder installierst.',g.label,list)+(g.keeps?` ${i18n.t(g.keeps)}`:''):i18n.format('{0} entfernen? Gelöscht werden: {1}. Tipps für dieses Spiel werden ausgeschaltet. Du kannst das Paket jederzeit wieder installieren.',g.label,list)):(tools?`${g.label} entfernen?\n\nGelöscht werden: ${list}.\nClip-Puffer und Highlight-Videos gehen danach nicht mehr, bis du das Paket wieder installierst. ${g.keeps||''}`:`${g.label} entfernen?\n\nGelöscht werden: ${list}.\nTipps für dieses Spiel werden ausgeschaltet. Du kannst das Paket jederzeit wieder installieren.`);
      if(!confirm(question))return;
      try{const r=await api('/api/games/remove',{id:g.id,confirm:true});notice(r.message);showGames(r.games);}catch(error){notice(error);}});}
    else{button.textContent='⬇ Installieren';button.addEventListener('click',async()=>{try{const r=await api('/api/games/install',{id:g.id});notice(r.message);showGames(r.games);}catch(error){notice(error);}});}
    row.append(info,button);return row;})]));
  window.companionMenu?.filterGames();
}
let gameArea=$('game-area');const area=()=>gameArea;
/* Laufende Minispiele aufräumen (Timer, Animationen), bevor ein anderes Spiel startet. Sonst liefen alte Timer
   weiter und schrieben in ein schon ersetztes Feld. */
let gameStop=()=>{},gameRound=0;
function gameRun(stop){gameStop();gameRound++;gameStop=stop||(()=>{});}
/* Tastatur, Sprachsteuerung und Hilfsmittel lösen nur „click“ aus (detail 0); Maus und Touch zählen schon beim
   Drücken (pointerdown) und werden hier übersprungen. Gehaltene Enter-/Leertaste löst keine weiteren Klicks aus. */
function keyClick(button,run){
  button.addEventListener('keydown',e=>{if(e.repeat&&(e.key===' '||e.key==='Enter'))e.preventDefault();});
  button.addEventListener('click',e=>{if(e.detail===0)run(e);});
}
function gameDone(game,win,score){return petCall('/api/pet/game',{game,win,score});}
/* „Nochmal“ und Antworten gelten nur, solange ihre Runde (gameRound beim Spielstart) das Spielfeld besitzt; sonst
   ersetzten sie ein anderes laufendes Spiel. */
function againButton(text,run,round){const b=el('button',text,'subtle');b.type='button';b.addEventListener('click',()=>{if(round!==gameRound){b.disabled=true;return;}run();});return b;}
/* Quiz und Preisfrage: TecMons Spruch direkt unter dem Ergebnis zeigen. */
function petReply(result,game,ok){gameDone(game,ok,ok?1:0).then(p=>{if(p&&p.event&&p.event.text&&result.isConnected)result.append(el('small',`TecMon: „${p.event.text}“`,'pet-reply'));});}
/* Reaktionstest: warten, bis das Feld lila wird, dann so schnell wie möglich drücken. Zählt beim Drücken
   (pointerdown), nicht erst beim Loslassen. Zu früh oder fertig: der nächste Druck startet eine neue Runde
   (früher stand „Nochmal?“ da, ein Klick tat aber nichts). */
function reactionGame(){
  const box=el('button','Warte auf Lila …','reaction-box');box.type='button';let ready=0,timer=0,over=false;
  timer=setTimeout(()=>{ready=performance.now();box.classList.add('go');box.textContent='JETZT!';},1200+Math.random()*2500);
  let stopped=false;gameRun(()=>{stopped=true;clearTimeout(timer);box.disabled=true;});
  const hit=e=>{if(stopped||(e&&e.button>0))return;e?.preventDefault();if(over){reactionGame();return;}over=true;clearTimeout(timer);
    if(!ready){box.textContent='Zu früh! Klick für eine neue Runde.';box.classList.add('fail');gameDone('reaction',false,0);return;}
    const ms=Math.round(performance.now()-ready);box.textContent=`${ms} ms · Klick für eine neue Runde`;gameDone('reaction',ms<300,ms);};
  box.addEventListener('pointerdown',hit);keyClick(box,hit);
  area().replaceChildren(box,el('p','Drück, sobald das Feld lila wird. Unter 300 ms gilt als Sieg.'));box.focus({preventScroll:true});
}
/* Schere, Stein, Papier gegen TecMon. */
function rpsGame(){
  gameRun();const round=gameRound;
  const names=['Schere','Stein','Papier'],icons=['✌','✊','✋'];const result=el('p','Was nimmst du?');let wins=0,losses=0;
  const buttons=names.map((n,i)=>{const b=el('button',`${icons[i]} ${n}`);b.type='button';b.addEventListener('click',()=>{if(round!==gameRound){for(const x of row.children)x.disabled=true;return;}const bot=Math.floor(Math.random()*3),diff=(i-bot+3)%3;
    if(diff===1)wins++;else if(diff===2)losses++;
    /* Einzelne Textstücke, damit die Sprachauswahl jedes für sich übersetzt. */
    result.replaceChildren(`TecMon nimmt ${icons[bot]} ${names[bot]}.`,' ',diff===0?'Unentschieden.':diff===1?'Du gewinnst!':'TecMon gewinnt.',' ',`Stand ${wins}:${losses}`);if(diff!==0)gameDone('rps',diff===1,0);});return b;});
  const row=el('div','','pet-buttons');row.append(...buttons);area().replaceChildren(row,result);
}
/* Callout-Quiz: auf welcher Map liegt der Ort? */
async function quizGame(){
  let alive=true;gameRun(()=>{alive=false;});const round=gameRound;
  try{const q=await api('/api/pet/quiz');if(!alive)return;const result=el('p','');const row=el('div','','pet-buttons');
    row.append(...q.options.map((o,i)=>{const b=el('button',o);b.type='button';b.addEventListener('click',()=>{if(round!==gameRound){for(const x of row.children)x.disabled=true;return;}for(const x of row.children)x.disabled=true;const ok=i===q.answer;b.className=ok?'':'subtle';result.textContent=ok?'Richtig!':`Falsch, richtig ist ${q.options[q.answer]}.`;petReply(result,'quiz',ok);result.append(' ',againButton('Nächste Frage',quizGame,round));});return b;}));
    area().replaceChildren(el('p',q.question,'quiz-question'),row,result);}catch(error){if(alive){notice(error);area().replaceChildren(el('p','Die Frage konnte nicht geladen werden.'),againButton('Nochmal versuchen',quizGame,round));}}
}
/* Waffenpreis-Quiz: was kostet die Waffe in CS2? */
const PRICES=[['AK-47',2700],['M4A4',3100],['M4A1-S',2900],['AWP',4750],['Desert Eagle',700],['Galil AR',1800],['FAMAS',2050],['MP9',1250],['MAC-10',1050],['SSG 08',1700],['P250',300],['Five-SeveN',500],['Tec-9',500],['UMP-45',1200],['AUG',3300],['SG 553',3000],['Zeus x27',200],['Kevlar + Helm',1000]];
function priceGame(){
  gameRun();const round=gameRound;
  const [name,price]=PRICES[Math.floor(Math.random()*PRICES.length)];const set=new Set([price]);
  while(set.size<4)set.add(PRICES[Math.floor(Math.random()*PRICES.length)][1]);
  const options=[...set].sort(()=>Math.random()-.5);const result=el('p','');const row=el('div','','pet-buttons');
  row.append(...options.map(o=>{const b=el('button',`$${o}`);b.type='button';b.addEventListener('click',()=>{for(const x of row.children)x.disabled=true;if(round!==gameRound)return;const ok=o===price;b.className=ok?'':'subtle';result.textContent=ok?'Richtig!':`Falsch, ${name} kostet $${price}.`;petReply(result,'price',ok);result.append(' ',againButton('Nächste Waffe',priceGame,round));});return b;}));
  area().replaceChildren(el('p',`Was kostet ${name}?`,'quiz-question'),row,result);
}
/* Ziele treffen: 10 Ziele so schnell wie möglich treffen. Treffer zählen beim Drücken (pointerdown): Beim Klicken
   wanderte das Ziel früher durch das allgemeine Knopf-Nachgeben (scale) zur Seite, das Loslassen traf daneben und
   der Klick zählte nicht (Nutzermeldung 14.12.2026). Klicks daneben zählen als Fehlschuss und kosten 0,5 s. */
function aimGame(){
  gameRun(()=>{done=true;target.disabled=true;});
  const field=el('div','','aim-field');const info=el('p','Triff das erste Ziel, dann läuft die Zeit.');let hits=0,misses=0,start=0,done=false;const round=gameRound;
  const target=el('button','','aim-target');target.type='button';target.setAttribute('aria-label','Ziel');
  const move=()=>{target.style.left=`${6+Math.random()*84}%`;target.style.top=`${10+Math.random()*76}%`;};
  const show=()=>{info.textContent=`${hits}/10 Treffer`+(misses?` · ${misses} daneben`:'');};
  const hit=()=>{if(done)return;if(!start)start=performance.now();hits++;
    if(hits>=10){done=true;const ms=Math.round(performance.now()-start+misses*500),acc=Math.round(100*hits/(hits+misses));target.hidden=true;
      info.textContent=`10 Ziele in ${(ms/1000).toFixed(2)} s`+(misses?` (mit ${misses} × 0,5 s für Fehlschüsse)`:'')+` · Treffsicherheit ${acc} %.`;
      gameDone('aim',ms<6000,ms);info.append(' ',againButton('Nochmal',aimGame,round));return;}
    show();move();};
  target.addEventListener('pointerdown',e=>{if(e.button>0)return;e.preventDefault();e.stopPropagation();hit();});
  keyClick(target,()=>hit());
  field.addEventListener('pointerdown',e=>{if(done||!start||e.target!==field||e.button>0)return;misses++;show();});
  move();field.append(target);area().replaceChildren(field,info);
}
/* Muster merken: TecMon zeigt eine Folge, du klickst sie nach. */
function memoryGame(){
  let alive=true;gameRun(()=>{alive=false;});const owner=gameRound;
  const colors=['violet','gold','cyan','pink'],names={violet:'Lila',gold:'Gold',cyan:'Türkis',pink:'Pink'},pads=colors.map(c=>{const b=el('button','',`memory-pad ${c}`);b.type='button';b.setAttribute('aria-label',names[c]);return b;});
  const grid=el('div','','memory-grid');grid.append(...pads);const info=el('p','Schau gut hin …');let seq=[],pos=0,busy=true;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const flash=async(i)=>{pads[i].classList.add('lit');await wait(420);pads[i].classList.toggle('lit',false);await wait(180);};
  const round=async()=>{busy=true;seq.push(Math.floor(Math.random()*4));pos=0;info.textContent=`Runde ${seq.length}: schau gut hin …`;await wait(500);for(const i of seq){if(!alive)return;await flash(i);}if(!alive)return;busy=false;info.textContent='Jetzt du!';};
  pads.forEach((b,i)=>b.addEventListener('click',()=>{if(busy||!alive)return;flash(i);
    if(i!==seq[pos]){busy=true;const score=seq.length-1;info.textContent=`Daneben! Du hast ${score} geschafft.`;gameDone('memory',score>=5,score);info.append(' ',againButton('Nochmal',memoryGame,owner));return;}
    if(++pos===seq.length){busy=true;setTimeout(()=>{if(alive)round();},600);}}));
  area().replaceChildren(grid,info);round();
}
/* Zahl raten: TecMon denkt sich eine Zahl von 1 bis 100. */
function guessGame(){
  gameRun();const round=gameRound;
  const secret=1+Math.floor(Math.random()*100);let tries=0,low=1,high=100;const input=el('input');input.type='number';input.min='1';input.max='100';input.placeholder='1–100';input.className='guess-input';
  const go=el('button','Raten');go.type='button';const info=el('p','Ich denke an eine Zahl von 1 bis 100.');const row=el('div','','pet-buttons');row.append(input,go);
  const guess=()=>{if(round!==gameRound){go.disabled=input.disabled=true;return;}const n=Number(input.value);if(!Number.isInteger(n)||n<1||n>100){info.textContent='Bitte eine Zahl von 1 bis 100.';return;}tries++;
    if(n===secret){info.textContent=`Richtig, ${secret}! ${tries} Versuche.`;go.disabled=input.disabled=true;gameDone('guess',tries<=7,tries);info.append(' ',againButton('Nochmal',guessGame,round));return;}
    if(n<secret)low=Math.max(low,n+1);else high=Math.min(high,n-1);
    info.textContent=`${n} ist zu ${n<secret?'klein':'groß'}. Versuch ${tries} · Sie liegt zwischen ${low} und ${high}.`;input.select();};
  go.addEventListener('click',guess);input.addEventListener('keydown',e=>{if(e.key==='Enter')guess();});area().replaceChildren(row,info);input.focus();
}
document.querySelectorAll('[data-game]').forEach(b=>b.addEventListener('click',()=>{
  gameArea=b.closest('.card').querySelector('.game-area');
  for(const x of b.closest('.game-pick').children)x.setAttribute('aria-pressed',String(x===b));
  ({reaction:reactionGame,rps:rpsGame,quiz:quizGame,price:priceGame,aim:aimGame,memory:memoryGame,guess:guessGame})[b.dataset.game]();}));
loadPet();poll(loadPet,5000);
if(['#spiele','#tecmon','#games','#clips','#quiz','#rundentipps','#chat','#chat-overlay-card','#chat-fenster','#fadenkreuz','#videos'].includes(location.hash))setTimeout(()=>document.querySelector(location.hash)?.scrollIntoView({behavior:'smooth'}),300);

/* Clip-Puffer: Einstellungen, Liste, Branding. Hochladen zu YouTube läuft auf der Webseite. */
const CLIP_GAMES=[['cs2','CS2'],['valorant','Valorant'],['dota2','Dota 2'],['deadlock','Deadlock'],['wardogs','Wardogs'],['lol','League of Legends'],['other','Anderes Spiel']];
let clipBuffer=null,clipSignature='';
function clipStatus(clip){return clip.status==='branding'?'Branding läuft …':clip.status==='error'?`Fehler: ${clip.error||'Branding fehlgeschlagen'}`:clip.branded?'Mit TecMon-Branding fertig · auf TecMon hochladen':'Rohclip';}
function showClipBuffer(buffer){
  clipBuffer=buffer;const on=buffer.recording;
  $('clips-heading').textContent=on?`Clip-Puffer läuft · letzte ${buffer.seconds} s`:buffer.enabled?'Clip-Puffer startet …':'Clip-Puffer ist aus';
  $('clips-toggle').textContent=buffer.enabled?'Ausschalten':'Einschalten';$('clips-toggle').disabled=!buffer.available;
  $('clips-save').disabled=!on;
  if(!buffer.available)$('clips-note').textContent='Der Clip-Puffer braucht den installierten Windows-Companion mit FFmpeg.';
  else if(buffer.error)$('clips-note').textContent=buffer.error;
  for(const key of ['seconds','fps','height'])if(document.activeElement!==$(`clips-${key}`))$(`clips-${key}`).value=String(buffer[key]);
  const audio=$('clips-audio');if(buffer.audioDevice&&![...audio.options].some(o=>o.value===buffer.audioDevice))audio.append(new Option(buffer.audioDevice,buffer.audioDevice));audio.value=buffer.audioDevice||'';
}
async function loadClips(){
  const {clips,buffer}=await api('/api/clips');showClipBuffer(buffer);
  const next=JSON.stringify(clips);if(next===clipSignature)return;clipSignature=next;
  const list=$('clips-list');list.replaceChildren();
  if(!clips.length){list.append(el('li','Noch keine Clips.','recent-empty'));return;}
  for(const clip of clips.slice(0,20)){
    const item=el('li','','recent-item');const text=el('div');text.append(el('b',clip.title||clip.id),el('small',`${timeLabel(clip.time)} · ${sizeLabel(clip.size)} · ${clipStatus(clip)}`));
    const actions=el('div','','actions');
    const play=el('button','▶ Abspielen');play.type='button';play.addEventListener('click',()=>api('/api/clips/open',{id:clip.id,branded:clip.branded}).catch(notice));
    const game=document.createElement('select');game.setAttribute('aria-label','Spiel');for(const [id,label] of CLIP_GAMES)game.append(new Option(label,id));game.value=clip.game||'other';
    const title=document.createElement('input');title.maxLength=80;title.placeholder='Titel, z. B. 1v3 Clutch';title.value=clip.title||'';title.setAttribute('aria-label','Titel');
    const brand=el('button',clip.branded?'Neu branden':'Branding erstellen','subtle');brand.type='button';brand.disabled=clip.status==='branding';
    brand.addEventListener('click',()=>api('/api/clips/brand',{id:clip.id,game:game.value,title:title.value}).then(()=>{clipSignature='';loadClips();}).catch(notice));
    const remove=el('button','Löschen','subtle');remove.type='button';remove.addEventListener('click',()=>{if(confirm('Clip und seine TecMon-Fassung löschen?'))api('/api/clips/remove',{id:clip.id}).then(()=>{clipSignature='';loadClips();}).catch(notice);});
    actions.append(play,game,title,brand,remove);item.append(text,actions);list.append(item);
  }
}
const clipSettings=body=>api('/api/clips/settings',body).then(r=>{showClipBuffer(r.buffer);if(r.message)$('notice').textContent=r.message;}).catch(notice);
$('clips-toggle').addEventListener('click',()=>clipSettings({enabled:!clipBuffer?.enabled}));
for(const key of ['seconds','fps','height'])$(`clips-${key}`).addEventListener('change',e=>clipSettings({[key]:Number(e.target.value)}));
$('clips-audio').addEventListener('change',e=>clipSettings({audioDevice:e.target.value}));
$('clips-devices').addEventListener('click',()=>api('/api/clips/devices').then(({devices})=>{const audio=$('clips-audio'),current=audio.value;audio.replaceChildren(new Option('ohne Ton',''));for(const d of devices)audio.append(new Option(d,d));audio.value=current;if(!devices.length)$('notice').textContent='Keine Tonquelle gefunden. In Windows „Stereomix“ aktivieren.';}).catch(notice));
$('clips-save').addEventListener('click',()=>api('/api/clips/save',{}).then(r=>{$('notice').textContent=r.message;clipSignature='';loadClips();}).catch(notice));
$('clips-folder').addEventListener('click',()=>api('/api/clips/folder',{}).catch(notice));
loadClips().catch(()=>{});poll(()=>loadClips().catch(()=>{}),4000);

/* Highlight-Video nach dem Match (seit 0.48.5 standardmäßig an). */
let autoState=null;
const AUTO_STATUS={waiting:'Wartet, bis CS2 geschlossen ist. Danach lädt TecMon die Demo.',downloading:'Lade die Demo deines letzten Matches …',ready:'Demo bereit. Die TecMon-Seite erstellt das Video.',done:'Aufnahme gestartet. Fortschritt auf der TecMon-Seite.'};
let backlogState=null;
/* „Stats hochladen?“ beim Schließen von CS2 (recent-matches-v1); nur mit installiertem Companion. */
function showBacklog(backlog){
  backlogState=backlog||null;
  $('stats-backlog').hidden=!backlog;
  if(!backlog)return;
  $('backlog-heading').textContent=backlog.ask?'Stats nach dem Schließen von CS2: an':'Stats nach dem Schließen von CS2: aus';
  $('backlog-toggle').textContent=backlog.ask?'Ausschalten':'Einschalten';
  $('backlog-auto').checked=backlog.autoOpen!==false;$('backlog-auto').disabled=!backlog.ask;
  const when=backlog.checkedAt?` Zuletzt bei Steam nachgesehen: ${new Date(backlog.checkedAt).toLocaleString('de-DE')}.`:'';
  $('backlog-open').hidden=!backlog.open||Boolean(backlog.offer);$('backlog-open').textContent=`Jetzt auswerten (${Math.min(backlog.open,10)})`;
  $('backlog-status').textContent=backlog.offer?'Antworte auf die Frage der Figur.':`${backlog.open?`${backlog.open} Match${backlog.open===1?'':'es'} noch nicht ausgewertet.`:'Keine offenen Matches bekannt.'}${when}${backlog.error?` ${backlog.error}`:''}`;
}
function showAuto(auto){
  autoState=auto;
  $('auto-heading').textContent=auto.enabled?'Highlight-Video nach dem Match ist an':'Highlight-Video nach dem Match ist aus';
  $('auto-toggle').textContent=auto.enabled?'Ausschalten':'Einschalten';
  const run=auto.run;
  $('auto-status').textContent=auto.offer?`Match auf ${auto.offer.map} vorbei: Antworte auf die Frage der Figur.`:run?(run.status==='error'?run.error:AUTO_STATUS[run.status]||''):'';
  $('auto-check').textContent=auto.enabled?autoCheck(auto):'';
}
/* Zeigt, ob CS2 überhaupt Daten schickt und was der Companion erkannt hat. */
function autoCheck(auto){
  if(auto.gsiAgo==null)return 'Noch keine Daten von CS2 empfangen. CS2 nach dem Einschalten einmal neu starten.';
  const ago=auto.gsiAgo<90?`vor ${auto.gsiAgo} s`:`vor ${Math.round(auto.gsiAgo/60)} min`;
  const s=auto.seen;let what='';
  if(s&&s.phase==='menu')what='Hauptmenü';
  else if(s)what=`${s.map||'Map'} · ${s.mode||'Modus unbekannt'} · ${s.phase||'?'}${s.demo?'':' (für diesen Modus gibt es keine Demo, daher keine Frage)'}`;
  const match=auto.match?` Erkanntes Match: ${auto.match.map}, ${auto.match.finished?'fertig gespielt':'läuft noch'}.`:'';
  return `Letzte Daten von CS2 ${ago}: ${what}.${match}`;
}
$('backlog-open').addEventListener('click',()=>api('/api/backlog/open',{}).then(r=>{showBacklog(r.backlog);if(r.message)$('notice').textContent=r.message;}).catch(notice));
$('backlog-auto').addEventListener('change',e=>api('/api/backlog/settings',{autoOpen:e.target.checked}).then(r=>{showBacklog(r.backlog);if(r.message)$('notice').textContent=r.message;}).catch(notice));
$('backlog-toggle').addEventListener('click',()=>api('/api/backlog/settings',{ask:!backlogState?.ask}).then(r=>{showBacklog(r.backlog);if(r.message)$('notice').textContent=r.message;}).catch(notice));
$('auto-toggle').addEventListener('click',()=>api('/api/auto/settings',{enabled:!autoState?.enabled}).then(r=>{showAuto(r.auto);if(r.message)$('notice').textContent=r.message;}).catch(notice));
/*
 * Fenster der Figur (Linksklick): statt einer langen Liste Bereiche mit Reitern.
 * Sprünge aus dem Figurmenü (scrollIntoView auf eine Karte) öffnen den passenden Reiter.
 */
let skinState=null;
function showSkins(skins,managed){
  skinState=skins;
  $('skin-tausch').hidden=!managed;
  $('skins-heading').textContent=skins.enabled?'Skin-Tausch für Videos ist an':'Skin-Tausch für Videos ist aus';
  $('skins-toggle').textContent=skins.enabled?'Ausschalten':(skins.needsNotice?'Einschalten …':'Einschalten');
  $('skins-notice').textContent=skins.notice||'';
  $('skins-status').textContent=skins.enabled?'Aktiv. Skins, Messer und Handschuhe wählst du auf tecmon.online im Demo-Manager.':'';
}
$('skins-toggle').addEventListener('click',async()=>{
  const button=$('skins-toggle');const on=!skinState?.enabled;
  if(on&&skinState?.needsNotice&&$('skins-consent').hidden){$('skins-consent').hidden=false;return;}
  if(on&&skinState?.needsNotice&&!$('skins-accept').checked){notice({message:'Bitte zuerst den Hinweis bestätigen.'});return;}
  button.disabled=true;
  try{const r=await api('/api/skins/settings',{enabled:on,accept:on?skinState?.noticeVersion:undefined});$('skins-consent').hidden=true;showSkins(r.skins,true);if(r.message)$('notice').textContent=r.message;}
  catch(error){notice(error);}finally{button.disabled=false;}
});
/* Linksklick-Fenster und Companion-Seite im Browser: dieselben sechs Bereiche, Karten bleiben mit ihren Listenern erhalten. */
function panelHints(state){window.companionMenu?.status(state);}
var favoriteSaves=0;
(function desktopSections(){
  const menu=window.TecMonCockpit(document);
  // Favoriten im Dienst merken, damit Linksklick-Fenster und Browser dieselbe Liste haben.
  menu.onFavorites=list=>{favoriteSaves++;api('/api/desktop/settings',{favorites:list}).then(r=>{favoriteSaves--;if(!favoriteSaves)showFigure(r.desktop);}).catch(error=>{favoriteSaves--;notice(error);});};
})();

document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('skins-consent').hidden){$('skins-consent').hidden=true;$('skins-accept').checked=false;}});
/* Ansicht „Einfach“/„Erweitert“ (Nutzerwunsch 25.11.2026, desktop.json `ui`). „Einfach“ zeigt nur das Nötigste mit
   kurzen Erklärungen; alles mit data-expert erscheint erst in „Erweitert“. Neue Karten für Fortgeschrittene hier eintragen. */
const EXPERT_ONLY=['#advanced-toggle','#advanced-panel','#skin-tausch','#cfgs','#tips-options','#dota-tipps .tips-options','#auto-note','#tips-note','#chat>p:first-of-type','.bridge-devices'];
const SIMPLE_HINTS=[
  ['.activity-summary','Hier siehst du, was TecMon gerade macht, zum Beispiel eine Demo laden oder ein Video aufnehmen.'],
  ['#auto-highlights','Nach deinem Match fragt TecMon, ob ein Video mit deinen besten Szenen entstehen soll. Du klickst nur „Ja“.'],
  ['#stats-backlog','Wenn du CS2 schließt, fragt TecMon, ob deine neuen Matches auf TecMon.online ausgewertet werden sollen.'],
  ['#rundentipps','In der Kaufzeit gibt dir TecMon kurze Tipps, zum Beispiel was du dir leisten kannst. TecMon liest nur deine eigenen Werte aus der offiziellen CS2-Schnittstelle (VAC-sicher).'],
  ['#chat','Übersetzt den Chat im Spiel in deine Sprache. Läuft offline auf deinem PC. Einmal einrichten: Anleitung unten aufklappen.'],
  ['#dota-tipps','Kurze Tipps in Pausen und nach deinem Tod in Dota 2.'],
  ['#videos','Hier landen deine fertigen Videos.'],
];
function markExpert(){
  for(const selector of EXPERT_ONLY)for(const node of document.querySelectorAll(selector)){node.dataset.expert='';if(node.matches('.card'))node.closest('.card-fold')?.setAttribute('data-expert','');}
  /* Kategorien im Fenster, in denen nur Karten für Fortgeschrittene stecken, verschwinden in „Einfach“ ganz. */
  for(const cat of document.querySelectorAll('.panel-cat')){
    const cards=[...cat.querySelectorAll(':scope>.card,:scope>.card-fold>.card')];
    if(cards.length&&cards.every(card=>card.hasAttribute('data-expert')))cat.dataset.expert='';
  }
  for(const [selector,text] of SIMPLE_HINTS){
    const card=document.querySelector(selector);if(!card||card.querySelector(':scope>.explain'))continue;
    const hint=el('p',text,'explain simple-only');
    const head=card.querySelector(':scope>.section-head')||card.querySelector(':scope>div:not(.status-orb)>h2')?.parentElement?.querySelector('h2');
    if(head)head.after(hint);else card.prepend(hint);
  }
}
markExpert();
function applyUi(mode){
  const simple=mode==='simple';
  document.body.classList.toggle('ui-simple',simple);
  for(const b of document.querySelectorAll('#ui-mode [data-ui]'))b.setAttribute('aria-checked',String(b.dataset.ui===(simple?'simple':'advanced')));
  if(simple&&!$('advanced-panel').hidden)advanced(false);
  try{localStorage.setItem('tecmon-ui',simple?'simple':'advanced');}catch{}
}
try{if(localStorage.getItem('tecmon-ui')==='simple')applyUi('simple');}catch{}
for(const b of document.querySelectorAll('#ui-mode [data-ui]'))b.addEventListener('click',()=>{applyUi(b.dataset.ui);figureSettings({ui:b.dataset.ui});});

/* Video-Aufnahme nachinstallieren (Setup „Nur Stats und Tipps“). */
function showVideoTools(tools){
  const box=$('video-tools');
  if(!tools){box.hidden=true;return;}
  const missing=!tools.installed?.hlae||!tools.installed?.ffmpeg;
  box.hidden=!missing&&!tools.busy&&!tools.message;
  $('video-tools-install').hidden=!missing;$('video-tools-install').disabled=!!tools.busy;
  $('video-tools-install').textContent=tools.busy?'Wird installiert …':tools.error?'Erneut versuchen':'Video-Aufnahme nachinstallieren';
  $('video-tools-note').textContent=missing?'Für Highlight-Videos braucht TecMon zwei kostenlose Programme (HLAE und FFmpeg). Sie kommen direkt vom Hersteller und werden vor dem Start geprüft. Stats, Tipps und Chat-Übersetzer gehen auch ohne.':'HLAE und FFmpeg sind installiert. TecMon kann Highlight-Videos aufnehmen.';
  $('video-tools-status').textContent=tools.error?`Hat nicht geklappt: ${tools.error}`:tools.message||'';
}
$('video-tools-install').addEventListener('click',async()=>{$('video-tools-install').disabled=true;try{await api('/api/video-tools/install',{});await refresh();}catch(error){notice(error);$('video-tools-install').disabled=false;}});

/* Rundgang für Einsteiger: beim ersten Start nach dem Setup (desktop.json `tutorial` < TOUR_VERSION), sonst über
   „Rundgang starten“ in den Einstellungen oder das Figurmenü (#tutorial). Zeigt nur, ändert nichts. */
const TOUR_VERSION=2; // muss zu TUTORIAL_VERSION in desktop-settings.mjs passen
let tourOffered=false,tour=null;
const TOUR=[
  {title:'Hi, ich bin TecMon!',text:'Ich zeige dir in einer Minute, wo du was findest. Du kannst jederzeit beenden und den Rundgang später unter „Einstellungen“ wieder starten.'},
  {title:'Ich wohne auf deinem Desktop',text:'Die kleine Figur am Bildschirmrand bin ich. Klick mich an, dann geht dieses Fenster auf oder zu.',mouse:true},
  {sel:'.cockpit-rail',title:'Alles in sechs Bereichen',text:'Links stehen Start, Spiele, Übersetzer, Anpassen, TecMon und Einstellungen. Zeig mit der Maus auf einen Bereich, dann siehst du seine Optionen. Die Lupe (Strg+K) findet jede Einstellung.'},
  {sel:'.connection-summary',title:'Mit TecMon.online verbinden',text:'Auf tecmon.online einmal „Companion verbinden“ klicken und den Code hier bestätigen. Danach startest du Downloads und Videos bequem auf der Webseite.'},
  {sel:'.activity-summary',title:'Was gerade passiert',text:'Hier siehst du, ob TecMon gerade eine Demo lädt oder ein Video aufnimmt.'},
  {sel:'#auto-highlights',title:'Highlights nach dem Match',text:'Nach jedem Match fragt TecMon, ob ein Video mit deinen besten Szenen entstehen soll. Ein Klick auf „Ja“ reicht.'},
  {sel:'#rundentipps',title:'Tipps in der Kaufzeit',text:'Kurze Tipps, während du einkaufst. TecMon liest nur deine eigenen Werte aus der offiziellen CS2-Schnittstelle, VAC-sicher.'},
  {sel:'#screen-chat',title:'Chat-Übersetzer',text:'Übersetzt den Chat deiner Spiele in deine Sprache, offline auf deinem PC. Hier markierst du einmal den Chatbereich eines Spiels. Für CS2 gibt es zusätzlich unter Spiele › CS2 den Chat-Übersetzer, der die Konsole mitliest.'},
  {sel:'#videos',title:'Deine Videos',text:'Fertige Videos findest du hier. „Ordner öffnen“ zeigt sie auf deinem PC.'},
  {sel:'#tecmon-gestalten',title:'Dein TecMon',text:'Unter Anpassen gestaltest du mich: Farben im Malstudio, eigene LED-Augen, Sprechblase und Größe.'},
  {sel:'#figur',title:'Einstellungen',text:'Hier wählst du „Einfach“ oder „Erweitert“. In „Erweitert“ stellst du jede Option einzeln ein. Den Rundgang startest du hier jederzeit neu.'},
  {title:'Fertig!',text:'Öffne jetzt TecMon.online, wähle dein Match und deine Szenen. Den Rest erledige ich auf diesem PC.',finish:true},
];
/* Nur verfügbare Karten zählen (etwa ohne CS2-Paket ausgeblendet). Dass die Karte in einem anderen Bereich, einer
   zugeklappten Gruppe oder unter einem noch nicht gewählten Spiel liegt, zählt nicht: show() holt sie per
   scrollIntoView nach vorn (menu.js reveal()). Früher fielen so 5 von 10 Schritten still weg (Prüfung 15.12.2026). */
function tourVisible(step){
  if(!step.sel)return true;
  const target=document.querySelector(step.sel);
  if(!target)return false;
  const card=target.closest('.card')||target;
  if(card.hidden||target.hidden)return false;
  if(document.body.classList.contains('ui-simple')&&target.closest('[data-expert]'))return false;
  return true;
}
function startTutorial(){
  if(tour)return;
  const steps=TOUR.filter(tourVisible);
  const root=el('div','','tour');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','tour-title');
  const hole=el('div','','tour-hole');const card=el('div','','tour-card');
  const avatar=el('img');avatar.src='/desktop-avatar.png';avatar.alt='';avatar.width=56;avatar.height=56;
  const body=el('div','','tour-body');const count=el('span','','eyebrow gold');const title=el('h2');title.id='tour-title';const text=el('p');
  const mouse=el('div','','tour-mouse');mouse.append(el('span','Linksklick: Fenster auf und zu'),el('span','Rechtsklick: Schnellmenü mit den wichtigsten Schaltern'));
  const actions=el('div','','tour-actions');const skip=el('button','Beenden','subtle');const back=el('button','Zurück','subtle');const next=el('button','Weiter');
  for(const b of [skip,back,next])b.type='button';
  actions.append(skip,back,next);body.append(count,title,text,mouse,actions);card.append(avatar,body);root.append(hole,card);document.body.append(root);
  let index=0;const before=document.activeElement;
  const place=()=>{
    const step=steps[index],target=step.sel&&document.querySelector(step.sel);
    hole.hidden=!target;root.classList.toggle('tour-center',!target);
    const vw=innerWidth,vh=innerHeight;card.style.top=card.style.left='';
    if(!target){card.style.left=`${Math.max(12,(vw-card.offsetWidth)/2)}px`;card.style.top=`${Math.max(12,(vh-card.offsetHeight)/2)}px`;return;}
    /* Im Menü liegt die Karte in einer Klappkarte: deren Kopfzeile mit dem Namen gehört zum Rahmen dazu. */
    const fold=target.parentElement&&target.parentElement.closest('.cockpit-fold');
    const r=(fold&&fold.contains(target)?fold:target).getBoundingClientRect(),pad=6;
    const top=Math.max(4,r.top-pad),bottom=Math.min(vh-4,r.bottom+pad);
    Object.assign(hole.style,{left:`${Math.max(4,r.left-pad)}px`,top:`${top}px`,width:`${Math.min(vw-8,r.width+2*pad)}px`,height:`${Math.max(24,bottom-top)}px`});
    const h=card.offsetHeight,w=card.offsetWidth;
    /* Hohe, schmale Ziele (Leiste links): Karte daneben statt darüber. */
    if(vh-bottom<h+16&&top<h+16&&vw-r.right>=w+24){card.style.top=`${Math.max(12,Math.min(vh-h-12,r.top+r.height/2-h/2))}px`;card.style.left=`${r.right+pad+12}px`;return;}
    const y=vh-bottom>=h+16?bottom+10:top>=h+16?top-h-10:vh-h-12;
    card.style.top=`${Math.max(12,y)}px`;card.style.left=`${Math.min(Math.max(12,r.left),Math.max(12,vw-w-12))}px`;
  };
  const show=()=>{
    const step=steps[index];
    count.textContent=`RUNDGANG · ${index+1}/${steps.length}`;title.textContent=step.title;text.textContent=step.text;
    mouse.hidden=!step.mouse;back.hidden=index===0;skip.hidden=!!step.finish;
    next.textContent=step.finish?(document.body.classList.contains('desktop-panel')?'Los geht’s':'TecMon.online öffnen'):index===0?'Rundgang starten':'Weiter';
    const target=step.sel&&document.querySelector(step.sel);
    /* scrollIntoView klappt im Fenster die passende Kategorie auf (siehe desktopSections). */
    if(target)target.scrollIntoView({block:'center'});
    requestAnimationFrame(()=>requestAnimationFrame(place));next.focus({preventScroll:true});
  };
  const close=()=>{
    if(!tour)return;removeEventListener('resize',place);document.removeEventListener('keydown',keys,true);root.remove();tour=null;
    if(latestState?.desktop?.tutorial!==TOUR_VERSION)figureSettings({tutorial:TOUR_VERSION});
    if(before&&before.focus)before.focus({preventScroll:true});
  };
  const keys=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
    else if(e.key==='ArrowRight'&&index<steps.length-1){index++;show();}
    else if(e.key==='ArrowLeft'&&index>0){index--;show();}
    else if(e.key==='Tab'){const list=[...actions.querySelectorAll('button:not([hidden])')];const at=list.indexOf(document.activeElement);e.preventDefault();list[(at+(e.shiftKey?-1:1)+list.length)%list.length].focus();}
  };
  next.addEventListener('click',()=>{if(steps[index].finish){if(!document.body.classList.contains('desktop-panel'))window.open('https://tecmon.online/games/cs2/replay','_blank','noreferrer');close();return;}index++;show();});
  back.addEventListener('click',()=>{if(index>0){index--;show();}});
  skip.addEventListener('click',close);
  addEventListener('resize',place);document.addEventListener('keydown',keys,true);
  tour={close};show();
}
window.startTutorial=startTutorial;
$('tutorial-start').addEventListener('click',startTutorial);
if(location.hash==='#tutorial'){tourOffered=true;setTimeout(startTutorial,300);}

/* CS2-Chat-Übersetzer (chat-translate.mjs): liest console.log, übersetzt lokal, Antwort per eigener cfg und Zwischenablage. */
let chatState=null,chatSignature='',chatOptions='';
const CHAT_STATUS={off:'',missing:'Wartet auf CS2: console.log fehlt. -condebug gehört in Steam unter Eigenschaften → Startoptionen, nicht in die CS2-Konsole.',stale:'console.log ist älter als 10 Minuten. Läuft CS2 mit -condebug?',active:'Liest mit.','no-cs2':'CS2 wurde auf diesem PC nicht gefunden.'};
const CHAT_ENGINE={download:' · Modell wird geladen …',loading:' · Übersetzung startet …',error:' · Übersetzung fehlgeschlagen'};
function chatLabel(m){return m.channel==='team'?'[TEAM]':m.channel==='spec'?'[ZUSCHAUER]':'[ALLE]';}
function fillSelect(select,entries,value){if(!select)return;select.replaceChildren(...entries.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));select.value=value;}
async function loadChat(){
  const card=$('chat');if(!card||card.hidden)return;
  const {chat,messages}=await api('/api/chat');chatState=chat;
  $('chat-heading').textContent=chat.enabled?(chat.condebug==='active'?'Chat-Übersetzer liest mit':'Chat-Übersetzer an · wartet auf CS2'):'Chat-Übersetzer ist aus';
  const toggle=$('chat-toggle');toggle.textContent=chat.enabled?'Ausschalten':'Einschalten';toggle.className=chat.enabled?'subtle':'';toggle.disabled=!chat.enabled&&!chat.available;
  $('chat-status').textContent=(CHAT_STATUS[chat.condebug]||'')+(chat.enabled?(CHAT_ENGINE[chat.engine]||''):'')+(chat.engineError?` (${chat.engineError})`:'');
  if(chat.condebug==='missing')$('chat-setup').open=true;
  $('chat-setup-exec').textContent=chat.setupExec;
  const options=JSON.stringify([chat.languages,chat.language,chat.keys]);
  if(options!==chatOptions&&!['chat-language','chat-key-all','chat-key-team','chat-reply-to'].includes(document.activeElement?.id)){
    chatOptions=options;const langs=Object.entries(chat.languages).sort((a,b)=>a[1].localeCompare(b[1],'de'));const keys=['F5','F6','F7','F8','F9','F10','F11'].map(k=>[k,k]);
    fillSelect($('chat-language'),langs,chat.language);fillSelect($('chat-key-all'),keys,chat.keys.all);fillSelect($('chat-key-team'),keys,chat.keys.team);
    const to=$('chat-reply-to').value||'auto';fillSelect($('chat-reply-to'),[['auto','Sprache der letzten Nachricht'],...langs],to);
  }
  $('chat-english').checked=chat.assumeEnglish;if($('chat-bubble'))$('chat-bubble').checked=Boolean(chat.bubble);
  if(document.activeElement!==$('chat-launch-options'))$('chat-launch-options').value=chat.launchOptions||'';
  const autoOption=$('chat-reply-to').querySelector('option[value="auto"]');if(autoOption)autoOption.textContent=`Sprache der letzten Nachricht (${chat.languages[chat.replyLanguage]||chat.replyLanguage})`;
  $('chat-overlay-status').textContent=chat.overlay?'An':'Aus';$('chat-overlay-status').classList.toggle('on',chat.overlay);
  $('chat-notice').replaceChildren(...chat.notice.map(t=>el('li',t)));
  $('chat-overlay-toggle').textContent=chat.overlay?'Overlay ausschalten':chat.accepted?'Overlay einschalten':'Overlay einschalten …';
  if($('chat-look')){$('chat-look').hidden=chatLookTarget!=='screen'&&!(chat.enabled&&(chat.overlay||(chatLookTarget==='windowLook'&&chat.accepted)));if(chatLookTarget!=='screen')renderChatLook(chat);}
  /* Chat-Fenster seit 17.12.2026 auch ohne eingeschaltetes Overlay, nur mit einmal bestätigtem Hinweis (cs2ChatShown im Dienst). */
  if($('chat-window-wrap')){$('chat-window-wrap').hidden=!(chat.enabled&&chat.accepted);$('chat-window').checked=Boolean(chat.window);}
  if($('chat-window-need'))$('chat-window-need').hidden=Boolean(chat.enabled&&chat.accepted);
  $('chat-overlay-move').hidden=!(chat.enabled&&chat.overlay);$('chat-overlay-reset').hidden=!(chat.enabled&&chat.overlay);
  const hint=!chat.enabled||(!chat.overlay&&chat.window)?'':!chat.overlay?'Das Overlay ist aus: Übersetzungen erscheinen dann nur hier in der Liste. Schalte es ein, um sie im Spiel über dem Chat zu sehen.':chat.windowMode==='fullscreen'?'CS2 läuft im echten Vollbild: dort kann kein Fenster darüber liegen. Stelle in CS2 unter Video den Anzeigemodus auf „Vollbild-Fenstermodus“.':chat.windowMode==='windowed'?'CS2 läuft im Fenster: das Overlay erscheint nur im Vollbild-Fenstermodus.':'';
  $('chat-overlay-hint').textContent=hint;$('chat-overlay-hint').hidden=!hint;
  const next=JSON.stringify(messages.map(m=>[m.id,m.status]));if(next===chatSignature)return;chatSignature=next;
  const list=$('chat-list');list.replaceChildren();
  if(!messages.length){list.append(el('li',chat.enabled?'Noch keine Chatnachrichten.':'Einschalten, dann erscheinen hier die Chats aus CS2.','recent-empty'));return;}
  for(const m of messages){
    const row=el('li','',m.channel==='team'?'chat-team':'');
    row.append(el('b',`${chatLabel(m)} `));
    row.append(raw(el('b',`${m.name}${m.dead?' ✝':''}${m.lang?` (${m.lang.toUpperCase()})`:''}: `,m.team==='ct'?'chat-ct':m.team==='t'?'chat-t':'')));
    const main=m.status==='done'?m.translated:m.text;row.append(raw(el('span',main)));
    if(m.status==='done')row.append(raw(el('small',`Original: ${m.text}`)));
    else if(m.status==='pending')row.append(el('small','wird übersetzt …'));
    else if(m.status==='unsupported')row.append(el('small','Diese Sprache kann TecMon noch nicht übersetzen.'));
    else if(m.status==='error')row.append(el('small',m.error||'Übersetzung fehlgeschlagen.'));
    list.append(row);
  }
}
const chatSettings=body=>api('/api/chat/settings',body).then(r=>{if(r.message)$('notice').textContent=r.message;chatOptions='';chatSignature='';return loadChat();}).catch(notice);
$('chat-toggle')?.addEventListener('click',()=>{const on=!chatState?.enabled;chatSettings({enabled:on}).then(()=>{if(on&&chatState&&!chatState.overlay&&!chatState.accepted)$('chat-consent').hidden=false;});});
$('chat-language')?.addEventListener('change',e=>chatSettings({language:e.target.value}));
$('chat-key-all')?.addEventListener('change',e=>chatSettings({keys:{all:e.target.value,team:$('chat-key-team').value}}));
$('chat-key-team')?.addEventListener('change',e=>chatSettings({keys:{all:$('chat-key-all').value,team:e.target.value}}));
$('chat-english')?.addEventListener('change',e=>chatSettings({assumeEnglish:e.target.checked}));
$('chat-bubble')?.addEventListener('change',e=>chatSettings({bubble:e.target.checked}));
$('screen-chat-bubble')?.addEventListener('change',e=>screenSettings({bubble:e.target.checked}));
$('screen-chat-cover')?.addEventListener('change',e=>screenSettings({cover:e.target.checked}).then(()=>{if(e.target.checked&&$('screen-chat-window')?.checked)$('notice').textContent='Liegt ein markiertes Spiel vorn, hat das Verdecken Vorrang: Die Übersetzung steht dann über dessen Chat. Sonst erscheint wieder dein Chat-Fenster.';else if(e.target.checked)$('notice').textContent='Liegt ein markiertes Spiel vorn, legt TecMon die Übersetzung über dessen Chat, nur so hoch wie die Zeilen, die gerade da sind. Deckkraft daneben, Anzeigedauer und Zeilen unter „Aussehen“. Auf Aufnahmen und Clips bleibt der Originalchat sichtbar.';}));
$('screen-chat-cover-opacity')?.addEventListener('change',e=>screenSettings({coverOpacity:Number(e.target.value)}));
$('screen-chat-game-colors')?.addEventListener('change',e=>screenSettings({gameColors:e.target.checked}).catch(notice));
$('screen-chat-window')?.addEventListener('change',e=>screenSettings({window:e.target.checked}).then(()=>{if(e.target.checked)$('notice').textContent='Das Chat-Fenster erscheint, sobald ein markiertes Spiel läuft. Mit der Maus auf einen anderen Bildschirm ziehen, die Stelle bleibt gespeichert.';}));
$('chat-window')?.addEventListener('change',e=>chatSettings({window:e.target.checked}));
/* Overlay und Chat-Fenster getrennt gestalten (Nutzerwunsch 04.12.2026): die Regler bearbeiten die gewählte Gestaltung. */
const chatLookDefault={width:30,lines:6,font:15,color:'weiss',background:30,seconds:30,text:'',fill:'0F0C16',accent:'A78BFA',name:'E8C573',shape:'cut',frame:true,shadow:true,texture:'none',face:''};
const chatLookPresets={standard:{...chatLookDefault},klar:{shape:'plain',background:0,frame:false,shadow:true,text:'FFFFFF',name:'E8C573'},gold:{shape:'cut',background:45,fill:'1B1626',accent:'E8C573',name:'FFFFFF',text:'F7E7B4',frame:true,shadow:true},neon:{shape:'round',background:40,fill:'091D28',accent:'52E5FF',name:'F472B6',text:'E7FCFF',frame:true,shadow:true},terminal:{shape:'hud',background:65,fill:'06140C',accent:'4ADE80',name:'FACC15',text:'D9FBE5',frame:true,shadow:false},kontrast:{shape:'plain',background:85,fill:'000000',accent:'FFFFFF',name:'FFD60A',text:'FFFFFF',frame:true,shadow:false},retro:{shape:'pixel',background:70,fill:'1E1B4B',accent:'FACC15',name:'F472B6',text:'FEF9C3',frame:true,shadow:false},carbon:{shape:'cut',background:70,fill:'111114',accent:'A78BFA',name:'E8C573',text:'F3F1F7',frame:true,shadow:true,texture:'carbon'},sterne:{shape:'cut',background:60,fill:'0B0716',accent:'8B5CF6',name:'E8C573',text:'F3F1F7',frame:true,shadow:true,texture:'stars'},scan:{shape:'hud',background:55,fill:'06140C',accent:'4ADE80',name:'FACC15',text:'D9FBE5',frame:true,shadow:false,texture:'scan',face:'Consolas'},glow:{shape:'round',background:55,fill:'1B1033',accent:'C084FC',name:'FDE68A',text:'FFFFFF',frame:true,shadow:true,texture:'glow'},raster:{shape:'plain',background:50,fill:'0A1220',accent:'38BDF8',name:'F472B6',text:'E0F2FE',frame:true,shadow:true,texture:'grid'}};
const chatTextureNames={none:'Nur Farbe',carbon:'Carbon',grid:'Raster',scan:'Scanlines',dots:'Punkte',stars:'Sternenhimmel',glow:'Verlauf'};
let chatLookTarget='look';
const chatLookColors={weiss:'F3F1F7',gold:'E8C573',lila:'C4B5FD',gruen:'86EFAC',cyan:'67E8F9',rot:'FCA5A5'};
let screenChatLook=null;
function currentChatLook(chat=chatState){const target=chatLookTarget||(chat?.window?'windowLook':'look');if(target==='screen')return {target,look:{...chatLookDefault,...(screenChatLook?.look||{})}};return {target,look:{...chatLookDefault,...(chat?.[target]||chat?.look||{})}};}
function renderChatLook(chat){
  const {target,look}=currentChatLook(chat);
  for(const b of document.querySelectorAll('[data-chat-look]'))b.setAttribute('aria-pressed',String(b.dataset.chatLook===target));
  const active=chat.window?'windowLook':'look';
  $('chat-look-note').textContent=target==='screen'?'Gestaltung des Chat-Overlays über dem Spiel. Sie gilt für alle Spiele und für das CS2-Overlay.':target==='look'?`Gestaltung des Overlays${active==='look'?' (gerade aktiv)':' (gerade ist das Chat-Fenster aktiv)'}. Das Chat-Fenster gestaltest du unter Übersetzer → Chat-Fenster & Sprechblase.`:`Gestaltung des Chat-Fensters${active==='windowLook'?' (gerade aktiv)':''}. Das Overlay gestaltest du unter Übersetzer → Chat-Overlay.`;
  const sel=$('chat-look-color');const names={weiss:'Weiß',gold:'Gold',lila:'Lila',gruen:'Grün',cyan:'Cyan',rot:'Rot'};
  if(!sel.options.length){const o=document.createElement('option');o.value='';o.textContent='Eigene Farbe';sel.append(o);for(const key of Object.keys(chat.colors||names)){const x=document.createElement('option');x.value=key;x.textContent=names[key]||key;sel.append(x);}}
  const idle=e=>document.activeElement!==e;
  for(const key of ['width','lines','font','background','seconds']){const e=$('chat-look-'+key);if(e&&idle(e))e.value=look[key];}
  if(idle(sel))sel.value=look.text?'':look.color;
  const text=look.text||(chat.colors||chatLookColors)[look.color]||'F3F1F7';
  for(const [key,value] of [['text',text],['name',look.name],['accent',look.accent],['fill',look.fill]]){const e=$('chat-look-'+key);if(e&&idle(e))e.value='#'+String(value).toLowerCase();}
  if(idle($('chat-look-shape')))$('chat-look-shape').value=look.shape;
  $('chat-look-frame').checked=look.frame!==false;$('chat-look-shadow').checked=look.shadow!==false;
  const tex=$('chat-look-texture');if(tex){const list=chat.textures||Object.keys(chatTextureNames);if(tex.options.length!==list.length)tex.replaceChildren(...list.map(k=>{const o=document.createElement('option');o.value=k;o.textContent=chatTextureNames[k]||k;return o;}));if(idle(tex))tex.value=look.texture||'none';}
  const face=$('chat-look-face');if(face){const fonts=chat.fonts||[];const sig=fonts.join('|');if(face.dataset.sig!==sig||!face.options.length){face.dataset.sig=sig;const std=document.createElement('option');std.value='';std.textContent='Standard (Segoe UI)';face.replaceChildren(std,...fonts.map(f=>{const o=document.createElement('option');o.value=f;o.textContent=f;return o;}));}
    if(look.face&&![...face.options].some(o=>o.value===look.face)){const o=document.createElement('option');o.value=look.face;o.textContent=look.face+' (nicht gefunden)';face.append(o);}if(idle(face))face.value=look.face||'';}
  paintChatLook(look,text);
}
function paintChatLook(look,text){
  const p=$('chat-look-preview');if(!p)return;const hex=v=>'#'+v;
  p.dataset.shape=look.shape;p.classList.toggle('no-frame',look.frame===false);p.classList.toggle('no-shadow',look.shadow===false);
  p.style.setProperty('--chat-text',hex(text));p.style.setProperty('--chat-name',hex(look.name));p.style.setProperty('--chat-accent',hex(look.accent));
  const n=parseInt(look.fill,16);p.style.setProperty('--chat-fill',`rgba(${n>>16&255},${n>>8&255},${n&255},${Math.min(235,look.background*2.35)/255})`);
  p.style.setProperty('--chat-font',`${look.font}px`);
  p.dataset.texture=look.texture||'none';p.style.setProperty('--chat-face',look.face?`"${look.face.replace(/["\\]/g,'')}", "Segoe UI", sans-serif`:'');
}
const chatLookSave=patch=>{const {target}=currentChatLook();if(target==='screen')return screenSettings({look:patch});return chatSettings({[target]:patch});};
/* Nutzerwunsch 04.12.2026: Overlay unter „Overlays“, Chat-Fenster unter „TecMon“. Eine Gestaltung (dieselben Regler und
   Listener) wandert in die gerade geöffnete Karte und bearbeitet dort deren eigene Werte. */
function placeChatLook(target){
  const look=$('chat-look'),slot=target==='windowLook'?$('chat-look-window-slot'):target==='screen'?$('screen-chat-look-slot'):$('chat-overlay-move')?.parentElement;
  if(!look||!slot)return;if(target==='screen'){if(look.parentElement!==slot)slot.append(look);look.hidden=false;chatLookTarget=target;if(screenChatLook)renderChatLook(screenChatLook);return;}if(target==='windowLook'){if(look.parentElement!==slot)slot.append(look);}else if(look.previousElementSibling!==slot)slot.after(look);
  chatLookTarget=target;if(chatState)renderChatLook(chatState);
  else $('chat-look-note').textContent=target==='look'?'Gestaltung des Overlays. Das Chat-Fenster gestaltest du unter Übersetzer → Chat-Fenster & Sprechblase.':'Gestaltung des Chat-Fensters. Das Overlay gestaltest du unter Übersetzer → Chat-Overlay.';
}
document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.open||d.closest('[data-menu-page]')?.hidden)return;if(d.querySelector(':scope>#chat-fenster'))placeChatLook('windowLook');else if(d.querySelector(':scope>#chat-overlay-card'))placeChatLook('look');else if(d.querySelector(':scope>#screen-chat'))placeChatLook('screen');},true);
/* Seitenwechsel öffnet keine Karte neu (kein toggle): die Gestaltung folgt der offenen Chat-Karte der sichtbaren Seite. */
function followChatLook(){for(const card of ['chat-fenster','chat-overlay-card','screen-chat']){const fold=$(card)?.closest('details');const page=fold?.closest('[data-menu-page]');if(fold?.open&&!page?.hidden){placeChatLook(card==='chat-fenster'?'windowLook':card==='screen-chat'?'screen':'look');return;}}}
document.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('.cockpit-nav'))setTimeout(followChatLook,0);});
window.addEventListener('hashchange',()=>{if(location.hash==='#chat-fenster')placeChatLook('windowLook');else if(location.hash==='#chat-overlay-card')placeChatLook('look');else if(location.hash==='#screen-chat')placeChatLook('screen');else setTimeout(followChatLook,0);});
for(const key of ['width','lines','font','background','seconds'])$('chat-look-'+key)?.addEventListener('change',e=>chatLookSave({[key]:Number(e.target.value)}));
$('chat-look-color')?.addEventListener('change',e=>{if(e.target.value)chatLookSave({color:e.target.value,text:''});});
for(const key of ['text','name','accent','fill'])$('chat-look-'+key)?.addEventListener('change',e=>chatLookSave({[key]:e.target.value.slice(1).toUpperCase()}));
$('chat-look-shape')?.addEventListener('change',e=>chatLookSave({shape:e.target.value}));
$('chat-look-texture')?.addEventListener('change',e=>chatLookSave({texture:e.target.value}));
$('chat-look-face')?.addEventListener('change',e=>chatLookSave({face:e.target.value}));
for(const key of ['frame','shadow'])$('chat-look-'+key)?.addEventListener('change',e=>chatLookSave({[key]:e.target.checked}));
$('chat-look-preset')?.addEventListener('change',e=>{const preset=chatLookPresets[e.target.value];e.target.value='';if(preset)chatLookSave({...preset});});
$('chat-look-reset')?.addEventListener('click',()=>chatLookSave({...chatLookDefault}));
$('chat-launch-save')?.addEventListener('click',()=>chatSettings({launchOptions:$('chat-launch-options').value}));
$('chat-launch')?.addEventListener('click',()=>api('/api/chat/settings',{launchOptions:$('chat-launch-options').value}).then(()=>api('/api/chat/launch',{})).then(r=>{$('notice').textContent=r.message;}).catch(notice));
$('chat-copy-option')?.addEventListener('click',()=>navigator.clipboard.writeText(chatState?.launchOptions||'+cl_input_enable_raw_keyboard true -condebug').then(()=>{$('notice').textContent='Startoptionen kopiert. In Steam: Rechtsklick auf CS2 → Eigenschaften → Startoptionen einfügen (nicht in die CS2-Konsole).';}).catch(notice));
$('chat-overlay-toggle')?.addEventListener('click',async()=>{
  if(!chatState)return;const button=$('chat-overlay-toggle');
  if(!chatState.overlay&&!chatState.accepted){
    const box=$('chat-consent');
    if(box.hidden){box.hidden=false;button.textContent='Zustimmen und einschalten';$('chat-accept').focus();return;}
    if(!$('chat-accept').checked){notice({message:'Bitte erst den Hinweis bestätigen.'});$('chat-accept').focus();return;}
  }
  button.disabled=true;
  try{await chatSettings({overlay:!chatState.overlay,accept:chatState.noticeVersion});$('chat-consent').hidden=true;}finally{button.disabled=false;}
});
$('chat-overlay-move')?.addEventListener('click',()=>api('/api/chat/overlay-move',{}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
$('chat-overlay-reset')?.addEventListener('click',()=>{const win=Boolean(chatState?.window);api('/api/desktop/settings',win?{chatWindowPos:null}:{chatPos:null}).then(()=>{$('notice').textContent=win?'Chat-Fenster steht wieder ganz unten mittig.':'Chat-Overlay steht wieder ganz unten mittig.';}).catch(notice);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('chat-consent')&&!$('chat-consent').hidden){$('chat-consent').hidden=true;$('chat-accept').checked=false;loadChat().catch(()=>{});}});
$('chat-reply')?.addEventListener('submit',async e=>{
  e.preventDefault();const button=$('chat-reply-send');button.disabled=true;const out=$('chat-reply-out');
  try{
    const r=await api('/api/chat/reply',{text:$('chat-reply-text').value,to:$('chat-reply-to').value||'auto',team:$('chat-reply-team').checked});
    out.hidden=false;out.textContent=r.reply.text;
    let copied=false;try{await navigator.clipboard.writeText(r.reply.text);copied=true;}catch{}
    $('notice').textContent=r.reply.written?`Bereit: in CS2 ${r.reply.key} drücken${copied?' oder mit Strg+V in den Chat einfügen':''}.`:copied?'Übersetzt und in die Zwischenablage kopiert.':'Übersetzt.';
  }catch(error){notice(error);}finally{button.disabled=false;}
});
$('chat-reply-text')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('chat-reply').requestSubmit();}});
poll(()=>loadChat().catch(()=>{}),1500);setTimeout(()=>loadChat().catch(()=>{}),900);

/* Chat-Übersetzer für alle Spiele (screen-chat.mjs, Nutzerentscheid 12.12.2026): markierter Chatbereich, Windows-Texterkennung,
   lokale Übersetzung. Antworten nur über die Zwischenablage, TecMon drückt keine Tasten im Spiel. */
let screenState=null,screenSignature='',screenMessages='',screenOptions='';
/* Spieleliste als Menü (Nutzerwunsch 17.12.2026, „wird sonst zu lang, wenn man 40 Spiele durch hat“): ab zwei Spielen
   eine Auswahl, darunter nur die Zeile des gewählten Spiels; ab GAME_SEARCH_FROM Spielen zusätzlich ein Suchfeld. */
const GAME_SEARCH_FROM=8;let screenGamePick='',screenGameFilter='';
const SCREEN_ERRORS={'no-ocr':'Windows hat für diese Sprache keine Texterkennung. Unter Windows-Einstellungen → Zeit und Sprache → Sprache die passende Sprache mit „Optische Zeichenerkennung“ hinzufügen.',capture:'Der Chatbereich konnte nicht gelesen werden. Läuft das Spiel im echten Vollbild? Dann auf randloses Fenster umstellen.',worker:'Die Texterkennung startet gerade neu.'};
async function loadScreenChat(){
  const card=$('screen-chat');if(!card||card.hidden)return;
  const {screen,chat,gemma,messages}=await api('/api/screen-chat');screenState=screen;
  if(chat?.look){screenChatLook=chat;if(chatLookTarget==='screen'&&$('chat-look')?.parentElement===$('screen-chat-look-slot'))renderChatLook(chat);}
  if(gemma)renderGemma(gemma);
  const reading=screen.reading?screen.profiles.find(p=>p.app===screen.front):null;
  $('screen-chat-heading').textContent=!screen.enabled?'Chat-Übersetzer für alle Spiele ist aus':reading?`Liest den Chat von ${reading.label}`:screen.profiles.length?'Chat-Übersetzer an · wartet auf ein markiertes Spiel':'Chat-Übersetzer an · Chatbereich markieren';
  const toggle=$('screen-chat-toggle');toggle.textContent=screen.enabled?'Ausschalten':screen.accepted?'Einschalten':'Einschalten …';toggle.className=screen.enabled?'subtle':'';toggle.disabled=!screen.enabled&&!screen.available;
  $('screen-chat-notice').replaceChildren(...screen.notice.map(t=>el('li',t)));
  $('screen-chat-pick').disabled=!screen.enabled;
  if($('screen-chat-find'))$('screen-chat-find').disabled=!screen.enabled||Boolean(screen.finding);
  $('screen-chat-status').textContent=!screen.available?'Braucht den installierten Windows-Companion.':(SCREEN_ERRORS[screen.error]||'')+(screen.enabled?(CHAT_ENGINE[chat.engine]||''):'');
  if(document.activeElement!==$('screen-chat-interval'))$('screen-chat-interval').value=String(screen.interval);
  if($('screen-chat-bubble'))$('screen-chat-bubble').checked=Boolean(chat.bubble);
  if($('screen-chat-window'))$('screen-chat-window').checked=Boolean(screen.window);
  if($('screen-chat-game-colors'))$('screen-chat-game-colors').checked=screen.gameColors!==false;
  /* Das Overlay (ohne eigenes Fenster) lässt sich auch beim Chat aller Spiele verschieben (Nutzermeldung 13.12.2026). */
  for(const id of ['screen-chat-move','screen-chat-reset'])if($(id))$(id).hidden=!(screen.enabled&&!screen.window&&!screen.cover); // Verdecken legt das Overlay fest auf den markierten Bereich
  if($('screen-chat-cover'))$('screen-chat-cover').checked=Boolean(screen.cover);
  if($('screen-chat-cover-opacity')&&document.activeElement!==$('screen-chat-cover-opacity'))$('screen-chat-cover-opacity').value=String(Math.round((screen.coverOpacity||100)/10)*10);
  const langs=Object.entries(chat.languages).sort((a,b)=>a[1].localeCompare(b[1],'de'));
  const options=JSON.stringify([chat.language,Object.keys(chat.languages)]);
  if(options!==screenOptions&&!['screen-chat-language','screen-chat-reply-to'].includes(document.activeElement?.id)){
    screenOptions=options;fillSelect($('screen-chat-language'),langs,chat.language);
    const to=$('screen-chat-reply-to').value||'auto';fillSelect($('screen-chat-reply-to'),[['auto','Sprache der letzten Nachricht'],...langs],to);
  }
  const auto=$('screen-chat-reply-to').querySelector('option[value="auto"]');if(auto)auto.textContent=`Sprache der letzten Nachricht (${chat.languages[chat.replyLanguage]||chat.replyLanguage})`;
  const seen=$('screen-chat-seen');
  if(seen){const s=screen.seen;seen.hidden=!s;if(s){const p=screen.profiles.find(x=>x.app===s.app);$('screen-chat-seen-title').textContent=`Gerade erkannt bei ${p?.label||s.app}`;const pre=$('screen-chat-seen-text');if(s.lines.length)pre.replaceChildren(...s.lines.flatMap((l,i)=>{const span=el('span',l,'chat-seen-line');span.title='Klicken: unter Chatregeln testen';span.addEventListener('click',()=>screenRuleTest(l));return i?['\n',span]:[span];}));else pre.textContent='(kein Text im Bereich)';}}
  let names=null;try{names=new Intl.DisplayNames(['de'],{type:'language'});}catch{}
  const langName=l=>{try{return names?names.of(l):l;}catch{return l;}};
  // Spielzeilen nur neu bauen, wenn sich die Spiele ändern; neue Nachrichten dürfen ein offenes Namensfeld nicht ersetzen.
  const signature=JSON.stringify([screen.profiles,screen.ocrLangs]);
  if(signature!==screenSignature&&!$('screen-chat-profiles').contains(document.activeElement)){screenSignature=signature;
  const profiles=$('screen-chat-profiles');profiles.replaceChildren();
  if(!screen.profiles.length)profiles.append(el('li','Noch kein Spiel markiert.','recent-empty'));
  const all=[...screen.profiles].sort((a,b)=>String(a.label||a.app).localeCompare(String(b.label||b.app),'de')),menu=all.length>1;
  if(!all.some(p=>p.app===screenGamePick))screenGamePick=(all.find(p=>p.app===screen.seen?.app)||all[0])?.app||'';
  const pick=$('screen-chat-game-pick');
  if(pick){pick.hidden=!menu;const search=all.length>=GAME_SEARCH_FROM;$('screen-chat-game-search-row').hidden=!search;if(!search)screenGameFilter='';
    const q=screenGameFilter.trim().toLowerCase(),hits=all.filter(p=>!q||`${p.label} ${p.app}`.toLowerCase().includes(q));
    if(hits.length&&!hits.some(p=>p.app===screenGamePick))screenGamePick=hits[0].app;
    const shown=hits.some(p=>p.app===screenGamePick)?hits:[...hits,...all.filter(p=>p.app===screenGamePick)];
    fillSelect($('screen-chat-game'),shown.map(p=>[p.app,`${p.label||p.app} · ${p.on!==false?'an':'aus'}`]),screenGamePick);
    $('screen-chat-game-count').textContent=`${all.length} Spiele markiert, ${all.filter(p=>p.on!==false).length} an${q?` · ${hits.length} gefunden`:''}`;}
  for(const p of menu?all.filter(x=>x.app===screenGamePick):all){
    const row=el('li');
    const name=el('input');name.value=p.label;name.maxLength=48;name.title='Name des Spiels';name.setAttribute('aria-label',`Name für ${p.app}.exe`);
    name.addEventListener('change',()=>screenSettings({profile:{app:p.app,label:name.value}}));
    const on=el('input');on.type='checkbox';on.checked=p.on!==false;on.title='Chat dieses Spiels lesen';on.addEventListener('change',()=>screenSettings({profile:{app:p.app,on:on.checked}}));
    const onLabel=el('label');onLabel.className='chat-check';onLabel.append(on,' an');
    row.append(name,el('span',` ${p.app}.exe `,'muted'),onLabel);
    if(screen.ocrLangs.length){const select=el('select');select.title='Sprache der Texterkennung';fillSelect(select,[['','Alle Windows-Sprachen'],...screen.ocrLangs.map(l=>[l,langName(l)])],p.ocrLang||'');select.addEventListener('change',()=>screenSettings({profile:{app:p.app,ocrLang:select.value}}));row.append(' ',select);}
    const again=el('button','Neu markieren','subtle');again.type='button';again.title='In 5 Sekunden den Bereich für dieses Spiel neu aufziehen (alter Bereich wird angezeigt)';
    again.addEventListener('click',()=>api('/api/screen-chat/pick',{}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
    const remove=el('button','×','subtle');remove.type='button';remove.title='Bereich für dieses Spiel löschen';remove.setAttribute('aria-label',`Bereich für ${p.label} löschen`);
    remove.addEventListener('click',()=>api('/api/screen-chat/remove',{app:p.app}).then(()=>{screenSignature='';loadScreenChat();}).catch(notice));
    row.append(' ',again,' ',remove);profiles.append(row);
  }
  }
  const hint=$('screen-chat-ocr-hint');if(hint){hint.hidden=!screen.ocrLangs.length;hint.textContent=`Texterkennung installiert für: ${screen.ocrLangs.map(langName).join(', ')}. Für andere Schriften (etwa Russisch, Japanisch, Koreanisch, Chinesisch) die Sprache in Windows unter Einstellungen › Zeit und Sprache › Sprache und Region hinzufügen, dann hier beim Spiel auswählen.`;}
  renderScreenRules(screen);
  const said=JSON.stringify(messages.map(m=>[m.id,m.status]));if(said===screenMessages)return;screenMessages=said;
  const list=$('screen-chat-list');list.replaceChildren();
  if(!messages.length)list.append(el('li','Noch keine Chatnachrichten.','recent-empty'));
  for(const m of messages.slice(0,20)){
    const row=el('li');const who=raw(el('b',`${m.game?m.game+' · ':''}${m.tag?'['+m.tag+'] ':''}${m.name||'?'}: `));if(m.lineColor||m.ink)who.style.color=m.lineColor||m.ink;row.append(who);
    {const said=raw(el('span',m.status==='done'?m.translated:m.text));if(m.lineColor||m.textInk)said.style.color=m.lineColor||m.textInk;row.append(said);}
    if(m.status==='done')row.append(raw(el('small',` (${m.lang}: ${m.text})`,'muted')));
    else if(m.status==='pending')row.append(el('small',' · wird übersetzt …','muted'));
    else if(m.status==='unsupported')row.append(el('small',' · noch nicht übersetzbar','muted'));
    if(m.name){const hide=el('button','Ausblenden','subtle');hide.type='button';hide.title=`Nachrichten von ${m.name} in TecMon nicht mehr zeigen (alle Spiele)`;
      hide.addEventListener('click',()=>api('/api/screen-chat/settings',{block:m.sender||m.name}).then(()=>{$('notice').textContent=`${m.name} wird ausgeblendet. Freigeben unter Chatregeln › Moderation.`;moderationSignature='';screenMessages='';return loadScreenChat();}).catch(notice));
      row.append(' ',hide);}
    list.append(row);
  }
}
/* Moderation (Nutzerwunsch 13.12.2026): ausgeblendete Spieler und Ausdrücke, global oder je Spiel. Entwurf bis „Speichern“. */
const WORD_MODE_NAMES=[['keep','Nicht übersetzen'],['mask','Zensieren'],['hide','Nachricht ausblenden']];
let wordsDraft=null,moderationSignature='';
function renderModeration(screen,profile){
  const signature=JSON.stringify([rulesFor,screen.blocked,profile?.blocked,screen.words,profile?.words]);
  const box=$('screen-chat-blocked');if(!box||signature===moderationSignature)return;
  if(box.parentElement.parentElement.contains(document.activeElement)||$('screen-chat-words-list').contains(document.activeElement))return;
  moderationSignature=signature;
  box.value=(profile?profile.blocked||[]:screen.blocked||[]).join(', ');
  box.placeholder=profile?`zusätzlich nur in ${profile.label}`:'Name, Name';
  wordsDraft=structuredClone(profile?profile.words||[]:screen.words||[]);drawWords(screen);
}
function drawWords(screen){
  const list=$('screen-chat-words-list');list.replaceChildren();
  if(!wordsDraft.length)list.append(el('li','Noch keine Ausdrücke.','recent-empty'));
  wordsDraft.forEach((w,i)=>{
    const row=el('li');const text=document.createElement('input');text.maxLength=40;text.value=w.text;text.placeholder='Ausdruck';text.setAttribute('aria-label','Ausdruck');
    text.addEventListener('input',()=>{w.text=text.value;});
    const mode=document.createElement('select');mode.setAttribute('aria-label','Was passiert');fillSelect(mode,WORD_MODE_NAMES,w.mode);mode.addEventListener('change',()=>{w.mode=mode.value;});
    const remove=el('button','×','subtle');remove.type='button';remove.setAttribute('aria-label',`${w.text||'Ausdruck'} entfernen`);remove.addEventListener('click',()=>{wordsDraft.splice(i,1);drawWords(screen);});
    row.append(text,' ',mode,' ',remove);list.append(row);
  });
  $('screen-chat-words-add').disabled=wordsDraft.length>=(screen.limits?.expressions||100);
}
$('screen-chat-words-add')?.addEventListener('click',()=>{if(!wordsDraft)wordsDraft=[];wordsDraft.push({text:'',mode:'keep'});drawWords(screenState||{});const inputs=$('screen-chat-words-list').querySelectorAll('input');inputs[inputs.length-1]?.focus();});
$('screen-chat-words-save')?.addEventListener('click',()=>api('/api/screen-chat/settings',{words:(wordsDraft||[]).filter(w=>w.text.trim()),...(rulesFor?{app:rulesFor}:{})}).then(r=>{$('notice').textContent=r.message;moderationSignature='';return loadScreenChat();}).catch(notice));
$('screen-chat-blocked-save')?.addEventListener('click',()=>api('/api/screen-chat/settings',{blocked:$('screen-chat-blocked').value,...(rulesFor?{app:rulesFor}:{})}).then(r=>{$('notice').textContent=r.message;moderationSignature='';return loadScreenChat();}).catch(notice));
/* Chatregeln (Nutzerwunsch 13.12.2026): Kanäle je Spiel benennen und färben, eigener Name, Testfeld. Entwurf bis „Speichern“. */
const RULE_MODE_NAMES=[['show','Anzeigen'],['raw','Nicht übersetzen'],['hide','Ausblenden']];
let rulesFor='',rulesDraft=null,rulesSignature='',namesSignature='';
function screenRulesSource(screen){const p=screen.profiles.find(x=>x.app===rulesFor);return p?.rules||screen.rules;}
function renderScreenRules(screen){
  const box=$('screen-chat-rules');if(!box)return;
  const forSel=$('screen-chat-rules-for');
  if(rulesFor&&!screen.profiles.some(p=>p.app===rulesFor)){rulesFor='';rulesDraft=null;}
  const options=JSON.stringify(screen.profiles.map(p=>[p.app,p.label]));
  if(forSel.dataset.options!==options&&document.activeElement!==forSel){forSel.dataset.options=options;fillSelect(forSel,[['','Alle Spiele'],...screen.profiles.map(p=>[p.app,p.label])],rulesFor);}
  const profile=screen.profiles.find(p=>p.app===rulesFor);
  const own=Boolean(profile?.rules);
  $('screen-chat-rules-own').hidden=!profile||own;
  $('screen-chat-rules-reset').textContent=profile?(own?'Regeln für alle Spiele nehmen':'Standard wiederherstellen'):'Standard wiederherstellen';
  $('screen-chat-rules-reset').hidden=Boolean(profile&&!own);
  $('screen-chat-rules-note').textContent=!profile?`Gelten für jedes Spiel ohne eigene Regeln. Höchstens ${screen.limits.rules} Regeln.`:own?`${profile.label} hat eigene Regeln.`:`${profile.label} nutzt die Regeln für alle Spiele. Für eigene Regeln den Knopf drücken.`;
  const signature=JSON.stringify([rulesFor,screenRulesSource(screen)]);
  if(signature!==rulesSignature&&!$('screen-chat-rules-list').contains(document.activeElement)){rulesSignature=signature;rulesDraft=structuredClone(screenRulesSource(screen));drawRules(screen,profile&&!own);}
  const names=JSON.stringify([rulesFor,screen.names,profile?.names,screen.ownColor,screen.mentionColor,screen.mentionSound]);
  if(names!==namesSignature&&!$('screen-chat-names').parentElement.parentElement.contains(document.activeElement)){namesSignature=names;
    $('screen-chat-names').value=(profile?profile.names:screen.names).join(', ');
    $('screen-chat-names').placeholder=profile?`zusätzlich nur in ${profile.label}`:'Name, Zweitname';
    $('screen-chat-own-color').value=screen.ownColor;$('screen-chat-mention-color').value=screen.mentionColor;$('screen-chat-mention-sound').checked=screen.mentionSound;
    $('screen-chat-names-note').textContent=(profile?`Diese Namen gelten zusätzlich zu den Namen für alle Spiele (${screen.names.join(', ')||'keine'}). `:'')+'Mehrere Namen mit Komma. Deine eigenen Zeilen und Zeilen, in denen dein Name steht, bekommen ganz die gewählte Farbe. Namen unter 4 Zeichen zählen nur genau so geschrieben.';
  }
  renderModeration(screen,profile);
  // Ingame-Name vom Scoreboard als Vorschlag, nie still übernehmen.
  const board=($('game-scoreboard-name')?.value||'').trim(),suggest=$('screen-chat-names-suggest');
  const have=$('screen-chat-names').value.split(',').map(x=>x.trim().toLowerCase());
  suggest.hidden=!board||have.includes(board.toLowerCase());suggest.textContent=`„${board}“ vom Scoreboard dazu`;
}
function drawRules(screen,readonly){
  const list=$('screen-chat-rules-list');list.replaceChildren();
  if(!rulesDraft.length)list.append(el('li','Keine Regeln: TecMon zeigt nur Name und Text.','recent-empty'));
  rulesDraft.forEach((r,i)=>{
    const row=el('li');row.className='chat-rule';
    const on=el('input');on.type='checkbox';on.className='rule-on';on.checked=r.on!==false;on.title='Regel benutzen';on.setAttribute('aria-label','Regel benutzen');on.disabled=readonly;on.addEventListener('change',()=>{r.on=on.checked;});
    const label=el('input');label.className='rule-label';label.value=r.label;label.maxLength=16;label.placeholder='Name';label.title='So steht der Kanal vorn in der Übersetzung';label.disabled=readonly;label.addEventListener('input',()=>{r.label=label.value;});
    const words=el('input');words.className='rule-words';words.value=r.words.join(', ');words.maxLength=240;words.placeholder='Kennwörter, mit Komma';words.title=`Was im Spielchat steht, etwa „gruppe, party“ (höchstens ${screen.limits.words})`;words.disabled=readonly;words.addEventListener('input',()=>{r.words=words.value.split(',').map(x=>x.trim()).filter(Boolean);});
    const colorOn=el('input');colorOn.type='checkbox';colorOn.checked=Boolean(r.color);colorOn.title='Eigene Farbe';colorOn.disabled=readonly;
    const color=el('input');color.type='color';color.value=r.color||'#9b6dff';color.disabled=readonly||!r.color;color.title='Farbe für Kennung und Name';
    colorOn.addEventListener('change',()=>{color.disabled=!colorOn.checked;r.color=colorOn.checked?color.value:'';});color.addEventListener('input',()=>{r.color=color.value;});
    const colorLabel=el('label');colorLabel.className='chat-check rule-color';colorLabel.append(colorOn,' Farbe ',color);
    const mode=el('select');mode.className='rule-mode';fillSelect(mode,RULE_MODE_NAMES,r.mode||'show');mode.title='Anzeigen, Original ohne Übersetzung zeigen oder ganz ausblenden';mode.disabled=readonly;mode.addEventListener('change',()=>{r.mode=mode.value;});
    const remove=el('button','×','subtle rule-x');remove.type='button';remove.title='Regel löschen';remove.setAttribute('aria-label',`Regel ${r.label} löschen`);remove.disabled=readonly;remove.addEventListener('click',()=>{rulesDraft.splice(i,1);drawRules(screen,readonly);});
    row.append(on,label,words,remove,colorLabel,mode);list.append(row);
  });
  $('screen-chat-rules-add').disabled=readonly||rulesDraft.length>=screen.limits.rules;$('screen-chat-rules-save').disabled=readonly;
}
const saveRules=rules=>api('/api/screen-chat/settings',{rules,...(rulesFor?{app:rulesFor}:{})}).then(r=>{$('notice').textContent=r.message;rulesSignature='';screenSignature='';return loadScreenChat();}).catch(notice);
$('screen-chat-rules-for')?.addEventListener('change',e=>{rulesFor=e.target.value;rulesSignature='';namesSignature='';if(screenState)renderScreenRules(screenState);});
$('screen-chat-rules-add')?.addEventListener('click',()=>{if(!rulesDraft||!screenState)return;rulesDraft.push({id:'',label:'',words:[],color:'',mode:'show',on:true});drawRules(screenState,false);$('screen-chat-rules-list').lastChild?.querySelector('input:not([type])')?.focus();});
$('screen-chat-rules-save')?.addEventListener('click',()=>{if(!rulesDraft)return;const bad=rulesDraft.filter(r=>!r.label.trim()||!r.words.length);if(bad.length){$('notice').textContent='Jede Regel braucht einen Namen und mindestens ein Kennwort.';return;}saveRules(rulesDraft);});
$('screen-chat-rules-own')?.addEventListener('click',()=>{if(screenState)saveRules(structuredClone(screenState.rules));});
$('screen-chat-rules-reset')?.addEventListener('click',()=>saveRules(null));
$('screen-chat-names-save')?.addEventListener('click',()=>api('/api/screen-chat/settings',{names:$('screen-chat-names').value,...(rulesFor?{app:rulesFor}:{}),ownColor:$('screen-chat-own-color').value,mentionColor:$('screen-chat-mention-color').value,mentionSound:$('screen-chat-mention-sound').checked}).then(r=>{$('notice').textContent=r.message;namesSignature='';return loadScreenChat();}).catch(notice));
$('screen-chat-names-suggest')?.addEventListener('click',()=>{const n=($('game-scoreboard-name')?.value||'').trim();if(!n)return;const box=$('screen-chat-names');box.value=[box.value.trim(),n].filter(Boolean).join(', ');$('screen-chat-names-suggest').hidden=true;$('notice').textContent='Name eingetragen. Mit „Namen speichern“ übernehmen.';});
function screenRuleTest(line){const box=$('screen-chat-rules');if(box)box.open=true;$('screen-chat-test-line').value=line;runRuleTest();}
function runRuleTest(){
  const line=$('screen-chat-test-line').value.trim(),out=$('screen-chat-test-out');if(!line){out.hidden=true;return;}
  api('/api/screen-chat/test',{line,app:rulesFor}).then(r=>{
    out.hidden=false;out.replaceChildren();
    if(!r.parsed){out.textContent='Keine Chatzeile erkannt (nur Zeichen ohne Text).';return;}
    const p=r.parsed;
    out.append(el('span',`Kanal: ${r.rule?r.rule.label:'keiner'} · Name: ${p.name||'keiner'} · Text: ${p.text}`));
    if(r.blocked)out.append(el('span',' · Spieler ist ausgeblendet','muted'));
    else if(r.hidden)out.append(el('span',' · wird ausgeblendet','muted'));
    if(r.moderated&&!r.hidden){if(r.moderated.masked.length)out.append(el('span',` · zensiert: ${r.moderated.text}`,'muted'));if(r.moderated.raw)out.append(el('span',' · nur feste Ausdrücke, wird nicht übersetzt','muted'));else if(r.moderated.keep.length)out.append(el('span',` · bleibt im Original: ${r.moderated.keep.join(', ')}`,'muted'));}
    else if(r.rule?.mode==='raw')out.append(el('span',' · wird nicht übersetzt','muted'));
    if(r.mark)out.append(el('span',r.mark==='own'?' · deine eigene Zeile':' · erwähnt deinen Namen','muted'));
    // Keine Regel, aber eine Kennung vorn („[Clan]“, „Clan:“): direkt als Regel anlegen.
    const lead=!r.rule&&(line.replace(/^\s*[[(<{]?\s*\d{1,2}[:.]\d{2}\s*[\])>}]?\s*/,'').match(/^[[(<{]\s*([^\])>}:]{1,16}?)\s*[\])>}]|^([^:\s][^:]{0,15}?)\s*:\s*[^:]+:/u));
    const word=lead?(lead[1]||lead[2]).replace(/^\d{1,2}\s*[.:-]?\s*/,'').trim():'';
    if(word&&rulesDraft&&!$('screen-chat-rules-save').disabled&&rulesDraft.length<(screenState?.limits.rules||12)){
      const add=el('button',`„${word}“ als Regel anlegen`,'subtle');add.type='button';
      add.addEventListener('click',()=>{rulesDraft.push({id:'',label:word.slice(0,16),words:[word.toLowerCase()],color:'',mode:'show',on:true});drawRules(screenState,false);$('notice').textContent='Regel angelegt. Farbe wählen und „Regeln speichern“ drücken.';});
      out.append(' ',add);
    } else if(word&&$('screen-chat-rules-save').disabled)out.append(el('span',' · Für eine eigene Regel erst „Eigene Regeln für dieses Spiel“ drücken.','muted'));
  }).catch(notice);
}
$('screen-chat-test-run')?.addEventListener('click',runRuleTest);
$('screen-chat-game')?.addEventListener('change',e=>{screenGamePick=e.target.value;screenSignature='';loadScreenChat().catch(notice);});
$('screen-chat-game-search')?.addEventListener('input',e=>{screenGameFilter=e.target.value;screenSignature='';loadScreenChat().catch(notice);});
$('screen-chat-test-line')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runRuleTest();}});
let gemmaDevicesAsked=false,gemmaDeviceList='',lastGemma=null,gameEconomyOn=true;
/* Sparmodus für den Übersetzer (Nutzerwunsch 17.12.2026): Ist der Haken an und spart TecMon beim Spielen
   (desktop.gameEconomy), übersetzt beim Spielen immer „Schnell“. Dann Ausgewogen/Genau ausgrauen, den Grund
   zeigen und die Ausnahme direkt anbieten. Die gespeicherte Stufe bleibt unverändert. */
const gemmaEcoLocked=g=>!!g?.economyFast&&gameEconomyOn&&(g.installed||!!g.balanced?.installed);
function renderGemma(g){
  const sel=$('screen-chat-quality');if(!sel)return;lastGemma=g;
  if(document.activeElement!==sel)sel.value=g.mode;
  const locked=gemmaEcoLocked(g),ecoTip='Beim Spielen übersetzt gerade „Schnell“, weil der Sparmodus für den Übersetzer an ist.';
  const exOpt=sel.querySelector('option[value="exact"]');exOpt.disabled=!g.installed||locked;exOpt.textContent=locked?'Genau (Gemma) · beim Spielen Schnell':'Genau (Gemma)';
  // Mittlere Stufe „Ausgewogen“ (Hy-MT3): wählbar, sobald geladen; sonst sichtbar mit Hinweis zum Laden.
  const hy=g.balanced,hyOpt=sel.querySelector('option[value="balanced"]');
  if(hyOpt){hyOpt.hidden=!hy;hyOpt.disabled=!hy?.installed||locked;hyOpt.textContent=!hy?.installed?'Ausgewogen (Hy-MT3) · erst laden':locked?'Ausgewogen (Hy-MT3) · beim Spielen Schnell':'Ausgewogen (Hy-MT3)';}
  const qLabel=$('screen-chat-quality-label');if(qLabel){qLabel.classList.toggle('eco-dim',locked);if(locked)qLabel.title=ecoTip;else qLabel.removeAttribute('title');}
  if($('screen-chat-eco-lock'))$('screen-chat-eco-lock').hidden=!locked;
  const mb=n=>`${Math.round(n/1048576).toLocaleString('de-DE')} MB`;
  const active=g.mode==='balanced'?!!hy?.installed:g.mode==='exact'&&g.installed;
  const ready=[g.installed?'Gemma bereit':'',hy?.installed?'Hy-MT3 bereit':''].filter(Boolean).join(' · ');
  $('screen-chat-gemma-state').textContent=!g.offered&&!hy?.offered?'Zusatzmodelle: noch nicht freigegeben':g.download?`lädt ${g.download.part==='model'?'Gemma':g.download.part==='balanced'?'Hy-MT3':'llama.cpp'} ${mb(g.download.bytes)} / ${mb(g.download.total)}`:active?(g.economyActive?'Sparmodus beim Spielen: Bergamot übersetzt':g.noDevice?'keine passende Grafikkarte, Bergamot übersetzt':g.running?`${g.engine} läuft${g.device?' auf '+g.device:''}`:`${g.engine} bereit`):g.pending?'Gemma wird gleich geladen':ready||'kein Zusatzmodell geladen';
  $('screen-chat-gemma-install').hidden=!g.offered||g.installed;$('screen-chat-gemma-install').disabled=!!g.download;
  $('screen-chat-hymt-install').hidden=!hy?.offered||hy.installed;$('screen-chat-hymt-install').disabled=!!g.download;
  $('screen-chat-hymt-remove').hidden=!hy?.installed||!!g.download;
  const anyModel=g.installed||!!hy?.installed;
  const eco=$('screen-chat-economy');if(eco){$('screen-chat-economy-row').hidden=!anyModel;if(document.activeElement!==eco)eco.checked=!!g.economyFast;}
  $('screen-chat-gemma-remove').hidden=!g.installed||!!g.download;$('screen-chat-gemma-cancel').hidden=!g.download;
  const row=$('screen-chat-gpu-row'),gpu=$('screen-chat-gpu');row.hidden=!anyModel;
  if(!anyModel)gemmaDevicesAsked=false; // nach Entfernen und erneutem Laden Karten wieder abfragen
  if(anyModel&&!g.devices&&!gemmaDevicesAsked){gemmaDevicesAsked=true;api('/api/gemma/devices').then(r=>renderGemma(r.gemma)).catch(()=>{});}
  // Prozessor steht immer zur Wahl, auch wenn nur die Grafikkarten-Liste aus dem Zustand kommt.
  const devs=anyModel?[...(g.devices||[]).filter(d=>!d.cpu),{id:'cpu',cpu:true}]:null; // auch ohne gefundene Grafikkarte
  const list=JSON.stringify([devs,g.chosenDevice]);
  if(devs&&list!==gemmaDeviceList&&document.activeElement!==gpu){gemmaDeviceList=list;
    gpu.replaceChildren(el('option','Automatisch (beste eigene Karte)'),...devs.map(d=>{const o=el('option',d.cpu?'Prozessor (CPU) · Grafikkarte bleibt frei, etwas langsamer':`${d.name} · ${(d.mib/1024).toFixed(1).replace('.',',')} GB${d.integrated?' · eingebaut, sehr langsam':''}`);o.value=d.id;return o;}));
    gpu.firstChild.value='';gpu.value=g.chosenDevice||'';}
  const note=$('screen-chat-gemma-note');note.dataset.base??=note.textContent;
  const slow=g.integrated;
  // Warnung als eigene Zeile über dem Hinweis (PC-Test 13.12.2026: im langen grauen Text übersehen).
  const warn=$('screen-chat-gemma-warn');warn.hidden=!slow;warn.textContent=slow?'⚠ Eingebaute Grafik ist für laufenden Chat zu langsam (gemessen etwa 13 s je Zeile). Zeilen, die länger warten, übersetzt Bergamot, sobald seine Sprachmodelle heruntergeladen sind. Besser eine eigene Grafikkarte oder den Prozessor wählen.':'';
  note.textContent=(g.error?`${g.engine||'Gemma'}: ${g.error} `:'')+(g.offered?'':'Genau (Gemma) gibt es nur im installierten Windows-Companion. ')+note.dataset.base;
}
$('screen-chat-quality')?.addEventListener('change',e=>api('/api/gemma/mode',{mode:e.target.value}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(err=>{notice(err);loadScreenChat().catch(()=>{});}));
$('screen-chat-eco-off')?.addEventListener('click',()=>api('/api/gemma/economy',{on:false}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-economy')?.addEventListener('change',e=>api('/api/gemma/economy',{on:e.target.checked}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-gemma-install')?.addEventListener('click',()=>api('/api/gemma/install',{}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-gpu')?.addEventListener('change',e=>api('/api/gemma/device',{device:e.target.value}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-gemma-cancel')?.addEventListener('click',()=>api('/api/gemma/cancel',{}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-gemma-remove')?.addEventListener('click',()=>api('/api/gemma/remove',{}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-hymt-install')?.addEventListener('click',()=>api('/api/gemma/install',{model:'balanced'}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
$('screen-chat-hymt-remove')?.addEventListener('click',()=>api('/api/gemma/remove',{model:'balanced'}).then(r=>{$('notice').textContent=r.message;renderGemma(r.gemma);}).catch(notice));
const screenSettings=body=>api('/api/screen-chat/settings',body).then(r=>{if(r.message)$('notice').textContent=r.message;screenSignature='';return loadScreenChat();}).catch(notice);
$('screen-chat-toggle')?.addEventListener('click',()=>{
  if(screenState?.enabled)return screenSettings({enabled:false});
  if(!screenState?.accepted&&!$('screen-chat-accept').checked){$('screen-chat-consent').hidden=false;$('notice').textContent='Bitte den Hinweis lesen und bestätigen.';return;}
  screenSettings({enabled:true,accept:screenState?.noticeVersion});
});
$('screen-chat-move')?.addEventListener('click',()=>api('/api/chat/overlay-move',{}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
$('screen-chat-reset')?.addEventListener('click',()=>api('/api/desktop/settings',{chatPos:null}).then(()=>{$('notice').textContent='Chat-Overlay steht wieder ganz unten mittig.';}).catch(notice));
$('screen-chat-pick')?.addEventListener('click',()=>api('/api/screen-chat/pick',{}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
/* Chat-Finder (Nutzerwunsch 18.12.2026): die Figur wartet 5 s, sucht dann den Chat im Spiel und zeigt den Rahmen zum Prüfen. */
$('screen-chat-find')?.addEventListener('click',()=>api('/api/screen-chat/pick',{find:true,cover:Boolean($('screen-chat-find-cover')?.checked)}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
$('screen-chat-language')?.addEventListener('change',e=>screenSettings({language:e.target.value}));
$('screen-chat-interval')?.addEventListener('change',e=>screenSettings({interval:Number(e.target.value)}));
$('screen-chat-reply')?.addEventListener('submit',async e=>{
  e.preventDefault();const button=$('screen-chat-reply-send');button.disabled=true;const out=$('screen-chat-reply-out');
  try{
    const r=await api('/api/screen-chat/reply',{text:$('screen-chat-reply-text').value,to:$('screen-chat-reply-to').value});
    let copied=false;try{await navigator.clipboard.writeText(r.reply.text);copied=true;}catch{}
    out.textContent=r.reply.text;out.hidden=false;$('notice').textContent=copied?'Kopiert: im Spielchat mit Strg+V einfügen.':'Übersetzt. Bitte den Text markieren und kopieren.';
  }catch(error){notice(error);}finally{button.disabled=false;}
});
poll(()=>loadScreenChat().catch(()=>{}),2500);setTimeout(()=>loadScreenChat().catch(()=>{}),900);

/* Scoreboard für alle Spiele (game-scoreboard.mjs): eigene Taste je Spiel, nur eigene Werte. */
let gameScoreState=null,gameScoreSignature='';
const VALUE_NAMES={kills:'Kills',deaths:'Tode',assists:'Assists',revives:'Wiederbelebungen',score:'Punkte',money:'Geld',cash:'Kontostand'};
const gameScoreValues=v=>Object.keys(VALUE_NAMES).filter(k=>v[k]!==undefined).map(k=>`${VALUE_NAMES[k]} ${v[k]}`).join(' · ');
async function loadGameScoreboard(){
  const card=$('game-scoreboard');if(!card||card.hidden)return;
  const {scoreboard:sb,snapshots}=await api('/api/game-scoreboard');gameScoreState=sb;
  $('game-scoreboard-heading').textContent=!sb.enabled?'Scoreboard für alle Spiele ist aus':sb.games.length?`Scoreboard an · ${sb.games.filter(g=>g.on).length} Spiel(e)`:'Scoreboard an · Spiel hinzufügen';
  const toggle=$('game-scoreboard-toggle');toggle.textContent=sb.enabled?'Ausschalten':sb.accepted?'Einschalten':'Einschalten …';toggle.className=sb.enabled?'subtle':'';toggle.disabled=!sb.enabled&&!sb.available;
  $('game-scoreboard-notice').textContent=sb.notice;
  $('game-scoreboard-pick').disabled=!sb.enabled;
  $('game-scoreboard-status').textContent=!sb.available?'Braucht den installierten Windows-Companion.':sb.busy?'Liest gerade ein Scoreboard …':sb.error?`Zuletzt: ${sb.error}`:'';
  if(document.activeElement!==$('game-scoreboard-name')&&!$('game-scoreboard-name').value)$('game-scoreboard-name').value=sb.playerName;
  if(document.activeElement!==$('game-scoreboard-hold'))$('game-scoreboard-hold').value=String(sb.hold);
  if(document.activeElement!==$('game-scoreboard-cooldown'))$('game-scoreboard-cooldown').value=String(sb.cooldown);
  const signature=JSON.stringify([sb.games,snapshots.map(s=>s.time)]);if(signature===gameScoreSignature)return;gameScoreSignature=signature;
  const games=$('game-scoreboard-games');games.replaceChildren();
  if(!sb.games.length)games.append(el('li','Noch kein Spiel eingetragen.','recent-empty'));
  for(const g of sb.games){
    const row=el('li');row.append(el('b',g.label),el('span',` · ${g.app}.exe `,'muted'));
    const key=el('select');key.title='Scoreboard-Taste';fillSelect(key,sb.keys.map(k=>[k.key,k.label]),g.key);
    const mode=el('select');mode.title='Wie öffnet das Spiel sein Scoreboard?';fillSelect(mode,[['hold','Halten'],['toggle','Umschalten']],g.mode);
    const on=el('input');on.type='checkbox';on.checked=g.on;on.title='Für dieses Spiel lesen';
    const save=patch=>api('/api/game-scoreboard/game',{app:g.app,...patch}).then(r=>{$('notice').textContent=r.message;gameScoreSignature='';loadGameScoreboard();}).catch(notice);
    key.addEventListener('change',()=>save({key:key.value}));mode.addEventListener('change',()=>save({mode:mode.value}));on.addEventListener('change',()=>save({on:on.checked}));
    const label=el('label');label.className='chat-check';label.append(on,' an');
    const remove=el('button','×','subtle');remove.type='button';remove.title='Spiel austragen';remove.setAttribute('aria-label',`${g.label} austragen`);
    remove.addEventListener('click',()=>api('/api/game-scoreboard/remove-game',{app:g.app}).then(()=>{gameScoreSignature='';loadGameScoreboard();}).catch(notice));
    row.append(key,' ',mode,' ',label,' ',remove);games.append(row);
  }
  const list=$('game-scoreboard-list');list.replaceChildren();
  if(!snapshots.length)list.append(el('li','Noch keine Werte.','recent-empty'));
  for(const s of snapshots.slice(0,30)){
    const row=el('li');row.append(el('b',`${s.label||s.game} · ${new Date(s.time).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})}: `),el('span',gameScoreValues(s.values||{})),el('small',' · per Texterkennung gelesen','muted'));
    const remove=el('button','×','subtle');remove.type='button';remove.title='Eintrag löschen';remove.setAttribute('aria-label','Eintrag löschen');
    remove.addEventListener('click',()=>api('/api/game-scoreboard/remove',{time:s.time}).then(()=>{gameScoreSignature='';loadGameScoreboard();}).catch(notice));
    row.append(' ',remove);list.append(row);
  }
}
const gameScoreSettings=body=>api('/api/game-scoreboard/settings',body).then(r=>{if(r.message)$('notice').textContent=r.message;gameScoreSignature='';return loadGameScoreboard();}).catch(notice);
$('game-scoreboard-toggle')?.addEventListener('click',()=>{
  if(gameScoreState?.enabled)return gameScoreSettings({enabled:false});
  if(!gameScoreState?.accepted&&!$('game-scoreboard-accept').checked){$('game-scoreboard-consent').hidden=false;$('notice').textContent='Bitte den Hinweis lesen und bestätigen.';return;}
  gameScoreSettings({enabled:true,accept:gameScoreState?.noticeVersion,playerName:$('game-scoreboard-name').value});
});
$('game-scoreboard-save')?.addEventListener('click',()=>gameScoreSettings({playerName:$('game-scoreboard-name').value}));
$('game-scoreboard-pick')?.addEventListener('click',()=>api('/api/game-scoreboard/pick',{}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
$('game-scoreboard-hold')?.addEventListener('change',e=>gameScoreSettings({hold:Number(e.target.value)}));
$('game-scoreboard-cooldown')?.addEventListener('change',e=>gameScoreSettings({cooldown:Number(e.target.value)}));
/* Ausgeklammert (GAME_SCOREBOARD_PAUSED): solange die Karte versteckt ist, nicht abfragen. */
const scoreboardLive=()=>!$('game-scoreboard')?.hidden;
poll(()=>{if(scoreboardLive())loadGameScoreboard().catch(()=>{});},4000);setTimeout(()=>{if(scoreboardLive())loadGameScoreboard().catch(()=>{});},1100);
/* Lineups üben (Nutzerentscheid 20.12.2026): Karte und Seite wählen, die häufigsten Pro-Lineups übernehmen und CS2 über
   Steam mit einem Übungsserver starten. Die Lineups kommen von tecmon.online; TecMon schreibt daraus nur eigene cfg-Dateien.
   Abgefragt wird nur, solange die Karte offen ist. */
const lineupMapNames={de_mirage:'Mirage',de_dust2:'Dust2',de_inferno:'Inferno',de_ancient:'Ancient',de_anubis:'Anubis',de_nuke:'Nuke',de_overpass:'Overpass',de_train:'Train',de_vertigo:'Vertigo',de_cache:'Cache',de_cbble:'Cobblestone'};
const lineupKinds={smoke:'Smoke',flash:'Flash',molotov:'Molotov',he:'HE-Granate'};
let lineupState=null,lineupMapTouched=false;
function lineupsOpen(){const card=$('cs2-lineups');if(!card||card.hidden||!card.isConnected)return false;const fold=card.closest('details');return (!fold||fold.open)&&!card.closest('[data-menu-page]')?.hidden;}
/* Granaten-Pakete (Nutzerwunsch 29.12.2026): Oberfläche in grenade-packs.js; abgefragt nur bei offener Karte. */
function grenadesOpen(){const card=$('cs2-grenades');if(!card||card.hidden||!card.isConnected)return false;const fold=card.closest('details');return (!fold||fold.open)&&!card.closest('[data-menu-page]')?.hidden;}
const loadGrenades=globalThis.tecmonGrenades?.({$,el,api,notice,open:grenadesOpen})||(async()=>{});
document.addEventListener('toggle',e=>{if(e.target instanceof HTMLDetailsElement&&e.target.open&&e.target.querySelector(':scope>#cs2-grenades'))loadGrenades().catch(()=>{});},true);
window.addEventListener('hashchange',()=>{if(location.hash==='#cs2-grenades')setTimeout(()=>loadGrenades().catch(()=>{}),0);});
poll(()=>loadGrenades().catch(()=>{}),1500);
function lineupKey(key,text){const li=el('li');li.append(el('kbd',key),document.createTextNode(' '),el('span',text));return li;}
const lineupView=new Map();let lineupListKey='';
let lineupAtlas;
function setupLineupAtlas(map) {
  if (!map || !globalThis.tecmonAtlas) return;
  if (!lineupAtlas) {
    const controls = map.closest('.clip-settings');
    const more = el('details', '', 'tips-options');
    more.append(el('summary', 'Pro-Lineups nach Seite'));
    controls.before(more);
    more.append(controls, $('lineups-refresh'), $('lineups-pro'));
    more.addEventListener('toggle', () => {
      $('lineups-launch').hidden = !more.open && !lineupMapTouched && !lineupState.map;
    });
    lineupAtlas = globalThis.tecmonAtlas({
      el, api, visible: lineupsOpen, kinds: lineupKinds, maps: lineupMapNames,
      counts: lineupState.atlasMaps,
      selectMap(id) {
        lineupMapTouched = true;
        map.value = id;
        more.open = false;
        renderLineups(lineupState);
      },
      saved(result) { lineupMapTouched = false; renderLineups(result.lineups); },
    });
    $('lineups-status').before(lineupAtlas.panel);
  }
  lineupAtlas.sync(map.value);
}
function renderLineups(s){
  if(!s)return;lineupState=s;
  const map=$('lineups-map');
  if(map.options.length!==s.maps.length)map.replaceChildren(...s.maps.map(m=>{const o=document.createElement('option');o.value=m;o.textContent=lineupMapNames[m]||m;return o;}));
  if(!lineupMapTouched&&s.map&&document.activeElement!==map)map.value=s.map;
  const counts=s.pro.maps[map.value]||{t:0,ct:0};
  setupLineupAtlas(map);
  $('lineups-launch').hidden = !lineupMapTouched && !s.map && !map.closest('details')?.open;
  for(const o of $('lineups-side').options)o.textContent=`${o.value.toUpperCase()} · ${counts[o.value]}`;
  const name=lineupMapNames[s.map]||s.map;
  $('lineups-status').textContent=s.cfgError||(!s.cfgReady?'CS2 wurde auf diesem PC nicht gefunden. Die Lineups bleiben gemerkt; die Übungs-Dateien schreibt TecMon, sobald CS2 da ist.':s.lineups.length?`${name} · ${s.lineups.length} Lineups bereit`:'Noch keine Lineups gewählt.');
  $('lineups-keys').replaceChildren(lineupKey(s.keys.jump,'zum aktuellen Lineup springen'),lineupKey(s.keys.next,'nächstes Lineup'),lineupKey(s.keys.rethrow,'letzte Granate nochmal werfen'));
  const list=$('lineups-list'),listKey=JSON.stringify([s.lineups,[...lineupView]]);
  if(listKey===lineupListKey)return renderLineupFoot(s);
  lineupListKey=listKey;
  if(!s.lineups.length)list.replaceChildren(el('li','Noch keine Lineups gewählt.','recent-empty'));
  else list.replaceChildren(...s.lineups.map((l,i)=>{
    const li=el('li','','recent-item'),text=el('div');
    const grenade=l.kind==='molotov'&&l.side==='ct'?'Brandgranate':lineupKinds[l.kind]||l.kind;
    const head=el('b',`${i+1}. ${grenade} · ${l.side.toUpperCase()}`);
    const how=el('small');for(const [n,part] of l.technique.split(', ').entries()){if(n)how.append(document.createTextNode(', '));how.append(el('span',part));}
    text.append(head,how);
    if(l.target||l.place){const where=el('small');if(l.target)where.append(el('span','Ziel'),document.createTextNode(': '),raw(el('span',l.target)));if(l.target&&l.place)where.append(document.createTextNode(' · '));if(l.place)where.append(el('span','Standort'),document.createTextNode(': '),raw(el('span',l.place)));text.append(where);}
    if(l.shot)text.append(lineupShot(l.shot));
    li.append(text);return li;
  }));
  renderLineupFoot(s);
}
/* Aufnahme im Übungsserver: Blick beim Abwurf (Ring = Zielpunkt) oder Flugbahn; Bilder lädt der Dienst bei offener Karte. */
function lineupShot(shot){
  const view=shot.views.includes(lineupView.get(shot.id))?lineupView.get(shot.id):'a',fig=el('figure','','lineup-shot');
  if(shot.views.length>1){const pick=el('div','','lineup-shot-views');pick.setAttribute('role','group');for(const v of shot.views){const b=el('button',v==='a'?'Blick beim Abwurf':'Flugbahn und Landestelle','secondary');b.type='button';b.setAttribute('aria-pressed',String(v===view));b.addEventListener('click',()=>{lineupView.set(shot.id,v);renderLineups(lineupState);});pick.append(b);}fig.append(pick);}
  if(shot.ready.includes(view)){const img=document.createElement('img');img.src=`/lineup-shots/${shot.id}-${view}.webp`;img.width=480;img.height=250;img.loading='lazy';img.decoding='async';img.alt=view==='a'?'Blick vom Abwurfpunkt, Zielpunkt in der Bildmitte':'Wurfvorschau von CS2 mit Flugbahn und Landestelle';fig.append(img);}
  else fig.append(el('p','Bild wird von tecmon.online geladen …','lineup-shot-wait'));
  const cap=el('figcaption');cap.append(el('span','Zielpunkt'),document.createTextNode(': '),el('span',shot.hint));
  if(shot.note)cap.append(document.createTextNode(' '),el('span',shot.note));
  fig.append(cap);return fig;
}
function renderLineupFoot(s){
  $('lineups-console').textContent=s.console||s.exec;
  const pro=s.pro;$('lineups-pro').textContent=pro.loading?'Pro-Lineups werden geladen …':pro.error?pro.error:pro.at?`Pro-Lineups von tecmon.online · Daten vom ${new Date(pro.updatedAt||pro.at).toLocaleDateString()}`:'Pro-Lineups noch nicht geladen.';
}
async function loadLineups(refresh){if(!lineupsOpen()&&!refresh)return;const r=await api(refresh?'/api/lineups?refresh=1':'/api/lineups');renderLineups(r.lineups);}
$('lineups-map')?.addEventListener('change',()=>{lineupMapTouched=true;renderLineups(lineupState);});
$('lineups-pick')?.addEventListener('click',async()=>{const b=$('lineups-pick');b.disabled=true;try{const r=await api('/api/lineups/pick',{map:$('lineups-map').value,side:$('lineups-side').value});renderLineups(r.lineups);$('notice').textContent=r.message;}catch(error){notice(error);}finally{b.disabled=false;}});
$('lineups-launch')?.addEventListener('click',()=>api('/api/lineups/launch',{map:$('lineups-map').value}).then(r=>{$('notice').textContent=r.message;}).catch(notice));
$('lineups-refresh')?.addEventListener('click',()=>api('/api/lineups/refresh',{}).then(r=>{renderLineups(r.lineups);$('notice').textContent=r.message;}).catch(notice));
$('lineups-clear')?.addEventListener('click',()=>api('/api/lineups/clear',{}).then(r=>{lineupMapTouched=false;renderLineups(r.lineups);$('notice').textContent=r.message;}).catch(notice));
$('lineups-copy')?.addEventListener('click',()=>navigator.clipboard.writeText($('lineups-console').textContent).then(()=>{$('notice').textContent='Konsolenbefehl kopiert. In CS2 die Konsole öffnen und einfügen.';}).catch(notice));
document.addEventListener('toggle',e=>{if(e.target instanceof HTMLDetailsElement&&e.target.open&&e.target.querySelector(':scope>#cs2-lineups'))loadLineups(true).catch(()=>{});},true);
window.addEventListener('hashchange',()=>{if(location.hash==='#cs2-lineups')setTimeout(()=>loadLineups(true).catch(()=>{}),0);});
poll(()=>loadLineups().catch(()=>{}),5000);
function renderExternalUpdates(state) {
  $('external-updates').hidden=!state;
  if(!state)return;
  $('external-auto').checked=state.auto;
  $('external-status').textContent=state.auto||state.running?state.message:'Automatische Hersteller-Updates sind ausgeschaltet. Manuelle Prüfung bleibt möglich.';
  $('external-check').disabled=state.running;
  $('external-checked').textContent=state.checkedAt?`Zuletzt geprüft: ${new Date(state.checkedAt).toLocaleString('de-DE')}`:'Noch kein vollständiger Prüflauf.';
  const labels={current:'Aktuell',updated:'Aktualisiert',pending:'Wartet',updating:'Wird aktualisiert',error:'Fehler – neuer Versuch folgt','not-installed':'Nicht installiert'};
  $('external-tools').replaceChildren(...state.tools.map(tool=>{const row=document.createElement('p');row.textContent=`${tool.label}: ${tool.installed||'nicht erkannt'}${tool.latest?` → ${tool.latest}`:''} · ${labels[tool.status]||tool.status}${tool.message?` · ${tool.message}`:''}`;return row;}));
  $('external-managed').replaceChildren(...state.managed.map(tool=>{const row=document.createElement('p');row.textContent=`${tool.label}: ${tool.channel}`;return row;}));
}
$('external-auto').addEventListener('change',async()=>{const box=$('external-auto');box.disabled=true;try{await api('/api/update/external/auto',{auto:box.checked});await refresh();}catch(error){notice(error);box.checked=!box.checked;}finally{box.disabled=false;}});
$('external-check').addEventListener('click',async()=>{try{await api('/api/update/external/check',{});await refresh();}catch(error){notice(error);}});

let footerSignature='';
function renderWorkFooter(state){
 const rows=window.TecMonActivity.activities(state),signature=JSON.stringify(rows);
 if(signature===footerSignature)return;footerSignature=signature;
 const container=$('work-footer-rows');container.replaceChildren();
 for(const row of rows){
   const article=el('div','','work-footer-row');article.dataset.error=String(!!row.error);
   const text=el('div');text.append(el('strong',row.title),el('span',row.text));article.append(text);
   if(!row.waiting&&row.kind!=='idle'){
     const progress=document.createElement('progress');progress.max=100;progress.setAttribute('aria-label',row.title+' · '+row.text);
     if(row.progress!==null)progress.value=row.progress;
     if(row.error)progress.hidden=true;article.append(progress);
   }
   if(row.action){const button=el('button',row.action==='stats'?'Stats öffnen':'Videos öffnen','subtle');button.type='button';button.addEventListener('click',()=>{if(row.action==='stats')api('/api/backlog/open',{}).catch(notice);else (()=>{const n=document.getElementById('videos');if(n)window.companionMenu?.reveal(n);})();});article.append(button);}
   container.append(article);
 }
 const announcement=rows.map(r=>r.title+': '+r.text).join(' · ');if((window.TecMonI18n?TecMonI18n.text($('work-footer-announcement')):$('work-footer-announcement').textContent)!==announcement)$('work-footer-announcement').textContent=announcement;
 document.body.classList.add('has-work-footer');
 const height=$('work-footer').getBoundingClientRect().height;document.documentElement.style.setProperty('--work-footer-height',height+'px');
}
$('figure-paint-open').addEventListener('click',()=>api('/api/figure-paint/open',{}).catch(notice));
$('figure-follow-mouse').addEventListener('change',e=>figureSettings({followMouse:e.target.checked},e.target));
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>document.documentElement.style.setProperty('--work-footer-height',$('work-footer').getBoundingClientRect().height+'px')).observe($('work-footer'));


let baseModelSignature='',baseModelBusy=false;
function renderBaseModels(state){
  const select=$('figure-base-model'), models=state.figureModel;
  if(!models?.items)return;
  const signature=JSON.stringify(models.items);
  if(signature!==baseModelSignature){
    const previous=select.value;select.replaceChildren();
    for(const item of models.items){const option=document.createElement('option');option.value=item.id;option.textContent=`${item.name} · ${item.installed?'lokal vorhanden':(item.size/1048576).toFixed(1)+' MB Download'}`;select.append(option);}
    select.value=models.items.some(x=>x.id===previous)?previous:models.id;baseModelSignature=signature;
  }
  const preview=$('figure-base-preview'), previewSource='/figure-models/'+encodeURIComponent(select.value)+'.png';
  if(preview.getAttribute('src')!==previewSource)preview.src=previewSource;
  $('figure-base-face').disabled=baseModelBusy||!models.items.find(item=>item.id===select.value)?.facePack;
  select.disabled=baseModelBusy||!!state.desktopRuntime?.studio;
  $('figure-base-select').disabled=baseModelBusy||!!state.desktopRuntime?.studio||(select.value===models.id&&models.installed&&(!$('figure-base-face').checked||state.figurePaint?.face||!models.items.find(item=>item.id===select.value)?.facePack));
  if(!baseModelBusy)$('figure-base-note').textContent=state.desktopRuntime?.studio?'Malstudio zuerst speichern und schließen, dann Basismodell wechseln.':`Aktiv: ${models.items.find(x=>x.id===models.id)?.name||models.id}. Jedes Modell behält seine eigene Bemalung. Alte UV-Skins gehören zu TecMon Original.`;
}
$('figure-base-face').addEventListener('change',()=>renderBaseModels(latestState));
$('figure-base-model').addEventListener('change',()=>renderBaseModels(latestState));
$('figure-base-select').addEventListener('click',async()=>{
  if(baseModelBusy)return;baseModelBusy=true;renderBaseModels(latestState);
  $('figure-base-note').textContent='Modell wird geprüft und bei Bedarf heruntergeladen …';
  try{await api('/api/figure-model/select',{id:$('figure-base-model').value,withFace:$('figure-base-face').checked&&!$('figure-base-face').disabled});await refresh();}
  catch(error){notice(error);}
  finally{baseModelBusy=false;renderBaseModels(latestState);}
});
