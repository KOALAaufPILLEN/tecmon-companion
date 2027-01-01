/* Gleiche Kartenpunkte wie im Web. Nur „Üben“ und „Liste übernehmen“ ändern die gespeicherte Übung. */
globalThis.tecmonAtlas = function ({ el, api, visible, maps, kinds, saved, counts, selectMap }) {
  const panel = el("div", "", "tm-atlas");
  const menu = el("div", "", "tm-route-menu");
  const title = el("strong");
  const box = el("div", "", "atlas-box");
  const nav = el("div", "", "atlas-tools");
  const filters = el("details");
  const filterTitle = el("summary", "Filter & Suche");
  const back = button("← Map wechseln", () => change(""));
  nav.append(back, title);
  panel.append(menu, box);
  box.hidden = true;
  const tabs = el("div", "", "atlas-tools"), tools = el("div", "", "atlas-tools");
  const status = el("p", "", "muted"), warning = el("p", "", "atlas-status");
  warning.setAttribute("role", "status");
  const columns = el("div", "", "atlas-columns"), left = el("div"), right = el("div");
  const radar = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  radar.classList.add("atlas-radar");
  radar.setAttribute("role", "group");
  const list = el("div", "", "atlas-list"), basket = el("div", "", "atlas-basket");
  const supported = new Set(Object.keys(counts));
  const mapName = id => id === "de_dust2" ? "Dust II" : maps[id];
  const radarPath = id => "/lineup-maps/" + id + ".webp";
  let map = "", rows = [], area = null, narrowed = null, side = "to", selected = null, zoom = 1;
  let picIndex = 0, image = "", epoch = 0, previewId = 0, loading = false, applying = false;
  const drafts = new Map();
  function button(label, fn, active, disabled = false) {
    const b = el("button", label, "subtle");
    b.type = "button";
    if (active !== undefined) b.setAttribute("aria-pressed", String(active));
    b.disabled = disabled;
    b.addEventListener("click", fn);
    return b;
  }
  function select(label, options) {
    const s = el("select");
    s.setAttribute("aria-label", label);
    s.append(new Option(label, ""), ...Object.entries(options).map(([v,k]) => new Option(k,v)));
    s.onchange = reset;
    tabs.append(s);
    return s;
  }
  const grenade = row => row.kind === "molotov" && row.side === "ct" ? "Brandgranate" : kinds[row.kind];
  const kind = select("Alle Granaten",{...kinds,molotov:"Molotov / Brand"});
  const team = select("Beide Seiten",{t:"T",ct:"CT"});
  const style = select("Alle Wurfarten",{still:"Aus dem Stand",run:"Laufen",walk:"Gehen mit Shift",jump:"Sprungwurf",duck:"Geduckt"});
  const query = el("input");
  query.type = "search"; query.placeholder = "Ort, Nummer oder Taste"; query.setAttribute("aria-label", query.placeholder);
  query.oninput = reset;
  tabs.append(query, button("Zurücksetzen", () => {
    kind.value = team.value = style.value = query.value = "";
    reset();
  }));
  left.append(tools,radar,status,list);
  columns.append(left,right);
  filters.append(filterTitle,tabs);
  box.append(nav,filters,columns,basket);
  panel.append(warning);
  globalThis.tecmonMapMenu(menu, Object.entries(counts).map(([key,count]) =>
    ({ key, count, name: mapName(key), radar: radarPath(key) })
  ), key => {
    change(key);
    selectMap(key);
  });
  const draft = () => drafts.get(map) || [];
  const isOpen = () => !!map && visible();
  const preview = (n,view) => api("/api/lineups/atlas/preview",{map,n,view});
  function reset() { area = narrowed = selected = null; zoom = 1; picIndex = 0; draw(); }
  function choose(id) { selected = id; picIndex = 0; draw(); }
  function selectPoints(ids) {
    if (area) narrowed = ids;
    else area = ids;
    zoom = 1;
    choose(ids[0]);
  }
  async function apply(ids) {
    if (applying || !ids.length) return;
    applying = true;
    const target = map;
    warning.textContent = "Übung wird vorbereitet …";
    try {
      const result = await api("/api/lineups/atlas/apply", {map:target,ids});
      saved(result);
      const keys = result.lineups.keys;
      warning.textContent = maps[target] + " · " + result.count + (result.written
        ? " bereit · " + keys.jump + " zum Abwurf · " + keys.next + " nächster Wurf · " + keys.rethrow + " erneut werfen"
        : " gemerkt. Die Übungsdateien werden erstellt, sobald der CS2-Ordner verfügbar ist.");
    } catch (e) { warning.textContent = e.message; }
    finally { applying = false; }
  }
  function toggle(n) {
    const ids = draft();
    if (ids.includes(n)) drafts.set(map,ids.filter(id => id !== n));
    else if (ids.length < 10) drafts.set(map,[...ids,n]);
    warning.textContent = "";
    draw();
  }
  function drawBasket() {
    const ids = draft();
    basket.replaceChildren(el("strong","Übungsliste · " + (maps[map] || "") + " · " + ids.length + " / 10"));
    const selectedList = el("div","","atlas-tools");
    for (const [i,n] of ids.entries()) {
      const row = rows.find(v=>v.point.id===n);
      const show = button((i+1) + ". " + grenade(row) + " #" + n, () => {
        kind.value = team.value = style.value = query.value = ""; area = narrowed = null; zoom = 1; choose(n);
      });
      show.title = row.point.name;
      const remove = button("×",()=>toggle(n));
      remove.setAttribute("aria-label","Wurf " + n + " aus der Liste entfernen");
      const item = el("span"); item.append(show,remove); selectedList.append(item);
    }
    selectedList.append(button("Liste übernehmen",()=>apply(ids),undefined,!ids.length));
    basket.append(selectedList,el("small", "Nur auf dem eigenen Übungsserver mit sv_cheats 1. Beim Übernehmen ersetzt die Auswahl die aktive Übung. Der Entwurf bleibt pro Karte bis zum Schließen der Oberfläche erhalten."));
  }
  function showPhoto(row) {
    const id = ++previewId, n = row.point.id, views = el("div","","atlas-tools");
    const picture = el("div","","atlas-photo");
    right.replaceChildren(el("small",maps[map] + " · " + row.side.toUpperCase() + " · " + grenade(row) + " #" + n),el("h3",row.point.name));
    for (const [index,view] of row.views.entries()) views.append(button(view,()=>{ picIndex=index; showPhoto(row); },index===picIndex));
    picture.textContent = "Bild wird geladen …";
    const keys = el("div","","atlas-keys"), steps = el("ol");
    for (const k of row.keys) keys.append(el("kbd",({space:"Leertaste",ctrl:"Strg",shift:"Shift",m1:"Linksklick",m2:"Rechtsklick"})[k]||k.toUpperCase()));
    for (const step of row.steps) steps.append(el("li",step));
    right.append(views,picture,el("strong",row.labels.join(" · ")),keys,steps);
    right.append(el("small","Standardbelegung. Zeiten beziehen sich auf das Loslassen der Maustaste. Die Demo kann kurze Eingaben zwischen Ticks auslassen."));
    if (row.review) right.append(el("small","Die Sicht kann bei diesem Wurf eingeschränkt sein."));
    if (row.last) right.append(el("small","Letzte gemessene Position. Kein Brandbeginn bestätigt."));
    const actions = el("div","","atlas-tools");
    const added = draft().includes(n);
    if (row.practice) actions.append(button("Einzeln üben",()=>apply([n])),
      button(added ? "Aus Liste entfernen" : "Zur Übungsliste",()=>toggle(n),added,!added&&draft().length>=10));
    else actions.append(el("small","Nur ansehen. Der Standpunkt liegt im Kistenstapel."));
    right.append(actions);
    if (!isOpen()) return;
    const fail = () => {
      if (id !== previewId) return;
      picture.replaceChildren(el("small","Bild gerade nicht verfügbar. Die Anleitung bleibt nutzbar. Bitte nach zehn Minuten erneut versuchen."),button("Bild erneut laden",()=>showPhoto(row)));
    };
    preview(n,picIndex).then(({url})=>{
      if (id !== previewId) return;
      const img = el("img");
      img.alt = row.views[picIndex] + " · " + row.point.name;
      img.onerror = fail; img.src = url;
      const zoom = button("",()=>{ if (picture.requestFullscreen) picture.requestFullscreen().catch(()=>{}); });
      zoom.setAttribute("aria-label","Bild vergrößern"); zoom.append(img);
      picture.replaceChildren(zoom);
    }).catch(fail);
  }
  function draw() {
    if (!isOpen() || !rows.length) return;
    const text = query.value.trim().toLowerCase();
    const available = rows.filter(v=>(!area||area.includes(v.point.id))&&(!kind.value||v.kind===kind.value)&&(!team.value||v.side===team.value)&&
      (!style.value || v.styles.includes(style.value)) &&
      (/^#?\d+$/.test(text)?v.point.id===Number(text.replace("#","")):[v.point.name,grenade(v),...v.labels,...v.keys].join(" ").toLowerCase().includes(text)));
    const shown = available.filter(v=>!narrowed||narrowed.includes(v.point.id));
    const active = shown.find(v=>v.point.id===selected) || (area || shown.length===1 ? shown[0] : null);
    filterTitle.textContent = "Filter & Suche" + (text || team.value || kind.value || style.value ? " · aktiv" : "");
    const showing = area ? (side==="to"?"from":"to") : side;
    const mode = next => { side=next; reset(); };
    tools.replaceChildren(button("Ziele",()=>mode("to"),side==="to"), button("Abwürfe",()=>mode("from"),side==="from"),
      button("Alle Punkte",reset,undefined,!area),button("−",()=>{zoom--;draw();},undefined,zoom===1),button("+",()=>{zoom++;draw();},undefined,zoom===3||!active));
    const count = shown.length === 1 ? "1 Wurf" : shown.length + " Würfe";
    status.textContent = count + " · Gold = Abwurf · Lila = Ziel. " + (showing==="to"?"Wähle ein Ziel.":"Wähle einen Abwurf.");
    radar.setAttribute("aria-label",maps[map]+" · "+(showing==="to"?"Ziele":"Abwürfe"));
    globalThis.tecmonThrowMap(radar,{ image, points:available.map(v=>v.point), active:active?.point, side:showing,zoom,center:active?.point[showing],
      select: selectPoints });
    list.replaceChildren(...(active ? shown : []).map(row=>button("#"+row.point.id+" · "+row.side.toUpperCase()+" · "+grenade(row)+" · "+row.point.name,()=>choose(row.point.id),row===active)));
    const on = list.querySelector('[aria-pressed="true"]');
    if(on) {
      const a=on.getBoundingClientRect(), l=list.getBoundingClientRect();
      if(a.top<l.top||a.bottom>l.bottom)list.scrollTop+=a.top-l.top;
    }
    drawBasket();
    basket.hidden = !draft().length;
    if (active) showPhoto(active);
    else if (available.length) {
      previewId++;
      const places = el("div", "", "tm-route-points");
      globalThis.tecmonPlaceMenu(places, available.map(v => v.point), showing, selectPoints);
      right.replaceChildren(places);
    }
    else { previewId++; right.replaceChildren(el("p","Keine passenden Würfe. Ändere einen Filter.")); }
  }
  async function load() {
    if (!isOpen() || !supported.has(map) || loading) return;
    const id = ++epoch;
    loading = true;
    warning.textContent = "Karte wird geladen …";
    try {
      const data = await api("/api/lineups/atlas?map="+encodeURIComponent(map));
      if(id!==epoch)return;
      if (!isOpen()) { warning.textContent = ""; return; }
      rows = data.rows;
      warning.textContent = "";
      draw();
    } catch {
      if (id===epoch) warning.replaceChildren(el("span","Würfe konnten nicht geladen werden. "),button("Erneut versuchen",load));
    } finally { if(id===epoch)loading=false; }
  }
  function change(next) {
    const previous = map;
    epoch++;previewId++;loading=false;map=next;rows=[];area=narrowed=selected=null;picIndex=0;zoom=1;side="to";
    menu.hidden = !!map;
    box.hidden = !map;
    basket.hidden = true;
    filters.open = false;
    query.value=team.value=kind.value=style.value="";
    for(const node of [left.querySelector(".atlas-tools"),radar,list,right,status,basket,warning])node.replaceChildren();
    if (!map) {
      menu.querySelector('[data-map="'+previous+'"]')?.focus({preventScroll:true});
      return;
    }
    image = radarPath(map);
    title.replaceChildren(mapName(map) + " · ", el("span", counts[map] + " Würfe"));
    back.focus({preventScroll:true});
    load();
  }
  return {panel,sync(next){
    if (!map) return;
    if (next!==map) change(supported.has(next) ? next : "");
    else if (isOpen() && !loading && !rows.length && !warning.textContent) load();
  }};
};
