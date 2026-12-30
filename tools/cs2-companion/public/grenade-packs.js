/* Granaten-Pakete (Nutzerwunsch 29.12.2026): je Karte die Standard-Smokes mit Bild laden, ansehen, üben. Geladen wird nur
   per Knopf. Namen und Anleitungen der Smokes sind deutsche Inhalte (translate="no"), die Bedienung ist übersetzt. */
globalThis.tecmonGrenades = function ({ $, el, api, notice, open }) {
  const names = { de_dust2:'Dust II', de_mirage:'Mirage', de_inferno:'Inferno', de_nuke:'Nuke', de_ancient:'Ancient', de_anubis:'Anubis', de_cache:'Cache', de_overpass:'Overpass', de_vertigo:'Vertigo', de_train:'Train', cs_office:'Office' };
  const size = bytes => (bytes / 1e6).toLocaleString('de-DE', { minimumFractionDigits:1, maximumFractionDigits:1 }) + ' MB';
  const german = node => { node.lang = 'de'; node.setAttribute('translate', 'no'); return node; };
  let map = '', side = 't', key = '', view = '', state = null;
  function button(label, fn, className = 'subtle') { const b = el('button', label, className); b.type = 'button'; b.addEventListener('click', fn); return b; }
  async function send(action, body, node) {
    if (node) node.disabled = true;
    try { const r = await api('/api/grenades/' + action, body); if (r.message) $('notice').textContent = r.message; if (r.grenades) show({ ...state, grenades:r.grenades }); }
    catch (error) { notice(error); } finally { if (node) node.disabled = false; }
  }
  /* Ansehen und Üben erst, wenn nichts mehr lädt; nach einem Abbruch gibt es, was schon vollständig ist. */
  const usable = m => m.installed && !m.loading;
  function tile(m) {
    const box = el('li', '', 'pack-tile' + (m.open ? '' : ' is-ready'));
    box.append(german(el('b', names[m.map] || m.map)));
    const count = m.grenades.t.length + m.grenades.ct.length;
    if (m.loading) {
      const bar = el('progress'); bar.max = m.loading.total; bar.value = m.loading.done; bar.setAttribute('aria-label', 'Paket wird geladen');
      box.append(el('small', `Lädt … ${m.loading.done} von ${m.loading.total} Bildern`), bar);
    } else box.append(el('small', !m.open ? `${count} Smokes · geladen` : `${count} Smokes · ${size(m.openBytes)}`));
    if (m.error) { const e = el('small', m.error, 'pack-error'); e.setAttribute('role', 'alert'); box.append(e); }
    const row = el('div', '', 'actions');
    if (m.open && !m.loading) {
      const load = button(m.installed ? 'Rest laden' : 'Paket laden', e => { map = m.map; send('install', { map:m.map }, e.currentTarget); }, '');
      load.disabled = !!state.grenades.busy;
      row.append(load);
    }
    if (usable(m)) {
      const look = button('Ansehen', () => { map = map === m.map ? '' : m.map; draw(); if (map) $('grenades-view').scrollIntoView({ block:'start' }); });
      look.setAttribute('aria-pressed', String(map === m.map));
      row.append(look, button('Löschen', e => send('remove', { map:m.map }, e.currentTarget)));
    } else if (m.loading) row.append(button('Abbrechen', e => send('remove', { map:m.map }, e.currentTarget)));
    box.append(row);
    return box;
  }
  function photo(name, alt) { const img = el('img'); img.src = '/grenade-packs/' + name; img.alt = alt; img.loading = 'lazy'; img.decoding = 'async'; return img; }
  function smoke(m, g) {
    const li = el('li', '', 'smoke-card');
    const pictures = el('div', '', 'smoke-photos'), aim = el('figure'), target = el('figure');
    aim.append(photo(g.images.aim, 'Dorthin zielst du'), el('figcaption', 'Dorthin zielen'));
    target.append(photo(g.images.target, 'So liegt die Smoke'), el('figcaption', 'So liegt die Smoke'));
    pictures.append(aim, target);
    const text = german(el('div'));
    text.append(el('b', g.title));
    for (const [label, value] of [['Stehen', g.stand], ['Zielen', g.aim], ['Wurf', g.technique]]) { const p = el('p'); p.append(el('span', label + ': '), document.createTextNode(value)); text.append(p); }
    li.append(pictures, text, button('In CS2 üben', e => send('practice', { map:m.map, side, n:g.n }, e.currentTarget)));
    return li;
  }
  function gallery(m) {
    const box = $('grenades-view');
    const next = m && usable(m) ? m.map + side + m.open : '';
    if (next === view) return;
    view = next;
    box.hidden = !next;
    if (!next) return box.replaceChildren();
    const head = el('div', '', 'smoke-head'), pick = el('div', '', 'smoke-sides');
    pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Seite');
    for (const s of ['t', 'ct']) { const b = button(s.toUpperCase(), () => { side = s; draw(); box.querySelector(`[data-side="${s}"]`)?.focus(); }); b.dataset.side = s; b.setAttribute('aria-pressed', String(s === side)); pick.append(b); }
    head.append(german(el('h3', names[m.map] || m.map)), pick, button('Alle dieser Seite üben', e => send('practice', { map:m.map, side }, e.currentTarget)));
    const list = el('ol', '', 'smoke-list');
    list.append(...m.grenades[side].filter(g => g.images).map(g => smoke(m, g)));
    box.replaceChildren(head, list);
  }
  function draw() {
    const s = state.grenades, now = JSON.stringify([s, map]);
    if (now !== key) {
      key = now;
      const focus = document.activeElement?.closest?.('#grenades-packs') ? [...$('grenades-packs').querySelectorAll('button')].indexOf(document.activeElement) : -1;
      $('grenades-packs').replaceChildren(...s.maps.map(tile));
      if (focus >= 0) $('grenades-packs').querySelectorAll('button')[focus]?.focus();
    }
    gallery(s.maps.find(m => m.map === map));
  }
  /* Dauer nach Rundenstart: feste Werte vom Dienst; während der Auswahl nicht überschreiben. */
  const hold = $('grenades-hold');
  hold.addEventListener('change', async () => {
    try { const r = await api('/api/grenades/hold', { seconds:Number(hold.value) }); state.hold = r.hold; $('notice').textContent = r.message; }
    catch (error) { notice(error); }
    hold.value = String(state.hold);
  });
  function duration() {
    if (hold.options.length !== state.holds.length) hold.replaceChildren(...state.holds.map(s => { const o = el('option', s ? `${s} Sekunden` : 'Gar nicht'); o.value = s; return o; }));
    if (document.activeElement !== hold) hold.value = String(state.hold);
  }
  function show(next) {
    state = next;
    duration();
    const s = state.grenades, ready = s.maps.filter(m => !m.open).length;
    $('grenades-status').textContent = !state.tips ? 'Rundentipps sind aus. Schalte sie ein, damit die Smokes in der Kaufzeit erscheinen.'
      : !state.feature ? '„Standard-Smokes in der Kaufzeit“ ist unter Rundentipps ausgeschaltet.'
      : ready ? `${ready} von ${s.maps.length} Paketen geladen` : 'Noch kein Paket geladen.';
    $('grenades-missing').textContent = s.missing.map(m => names[m] || m).join(', ');
    draw();
  }
  return async function load() { if (open()) show(await api('/api/grenades')); };
};
