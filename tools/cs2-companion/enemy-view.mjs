/**
 * Gegner-Sicht (Nutzerwunsch 29.12.2026: „die gegner view kurz zeigen … gerade beim double kill“): Zu ausgewählten Kills
 * nimmt der Companion denselben Moment noch einmal aus der Sicht des Getöteten auf und blendet ihn neben dem Spieler ein.
 *
 * Aus dem Auftrag kommen nur Tick, SteamID, Name und Slot. Aufnahme und Schnitt leiten daraus dieselbe Liste ab
 * (`enemyTakes()`); fehlt eine dieser Aufnahmen, entsteht das Video ohne sie.
 */
export const ENEMY_VIEW_CAPABILITY = "enemy-view-v1";
/** Je Szene und je Auftrag; jede Gegner-Sicht kostet einen eigenen Demo-Sprung mit Vorlauf. */
export const MAX_ENEMIES = 5;
export const MAX_ENEMY_TAKES = 24;
/** Sekunden der Aufnahme vor und nach dem Kill. */
const BEFORE = 2;
const AFTER = 0.6;
const LEAST = 0.5;

/** Getötete Gegner einer Szene: nur Zahlen, SteamID als Text und ein bereinigter Name. */
export function cleanEnemies(value, scene, fail) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ENEMIES) fail();
  const seen = new Set();
  const list = value.map((e) => {
    if (!e || typeof e !== "object" || Array.isArray(e)) fail();
    if (typeof e.steamId !== "string" || !/^\d{17}$/.test(e.steamId) || e.steamId === scene.steamId) fail();
    const account = BigInt(e.steamId) - 76561197960265728n;
    if (account < 1n || account > 4294967295n) fail();
    if (!Number.isSafeInteger(e.slot) || e.slot < 1 || e.slot > 64 || e.slot === scene.slot) fail();
    // Nur zu einem Kill dieser Szene; so bleibt die Sicht an den gezeigten Moment gebunden.
    if (!scene.kills.some(([tick]) => tick === e.tick) || seen.has(e.steamId)) fail();
    seen.add(e.steamId);
    const name = typeof e.playerName === "string" ? e.playerName.replace(/[\x00-\x1f<>";\\]/g, "").slice(0, 64) : "";
    return { tick: e.tick, steamId: e.steamId, playerName: name || "Player", slot: e.slot };
  });
  return list.sort((a, b) => a.tick - b.tick);
}

/** Zusätzliche Aufnahmen des Auftrags; ihre Nummern folgen auf die der Szenen, die sich dadurch nicht verschieben. */
export function enemyTakes(job) {
  const takes = [];
  job.sequences.forEach((s, scene) => {
    for (const e of s.enemies || []) {
      const startTick = Math.max(s.startTick, Math.round(e.tick - BEFORE * job.tickRate));
      const endTick = Math.min(s.endTick, Math.round(e.tick + AFTER * job.tickRate));
      if (endTick - startTick < LEAST * job.tickRate) continue;
      takes.push({ ...e, scene, number: job.sequences.length + takes.length + 1, startTick, endTick });
    }
  });
  return takes;
}

/** Stelle der Aufnahme im fertigen Teil, in Sekunden; `null`, wenn der Durchgang sie nicht zeigt. */
export function placeIn(segments, fps, x, pass) {
  let y = 0;
  for (const s of segments) {
    if (s.take === pass && !s.back && x >= s.from - 1e-6 && x < s.to) return (y + (Math.max(0, x - s.from) / (s.to - s.from)) * s.frames) / fps;
    y += s.frames;
  }
  return null;
}

/** So lange vor dem Kill ist die Sicht im Video zu sehen, und so lange danach mindestens und höchstens. */
const LEAD = 0.9;
const TAIL = [0.55, 1.8];

/**
 * Zeitfenster in Videozeit: Gruppen `{ from, to, shows: [{ enemy, from, hit }] }`. Sichten, die sich überschneiden (Double
 * Kill), stehen gemeinsam im Bild. Läuft ein Kill mehrmals (Rückspulen, Stakkato), ist auch die Sicht wieder dabei.
 */
export function enemyWindows({ enemies, segments, fps, slows = [] }) {
  const duration = segments.reduce((sum, s) => sum + s.frames, 0) / fps;
  const passes = [...new Set(segments.map((s) => s.take))];
  const shows = enemies.flatMap((e, enemy) => passes.flatMap((pass) => {
    const hit = placeIn(segments, fps, e.t, pass);
    if (hit === null) return [];
    const after = placeIn(segments, fps, e.t + 0.45, pass) ?? hit + 0.9;
    const slow = slows.find((s) => hit >= s.t - 1e-6 && hit < s.t + s.duration);
    // Mit der Außenkamera endet auch die Gegner-Sicht, sonst stünde der Spieler neben einem Standbild.
    const leave = (e.view === undefined ? null : placeIn(segments, fps, e.view, pass)) ?? Infinity;
    const end = Math.min(Math.max(hit + 0.35, leave), Math.max(hit + TAIL[0], after, slow ? slow.t + slow.duration : 0));
    return [{ enemy, hit, from: Math.max(0, hit - LEAD), to: Math.min(duration, hit + TAIL[1], end) }];
  })).sort((a, b) => a.hit - b.hit || a.enemy - b.enemy);
  const groups = [];
  for (const { enemy, hit, from, to } of shows) {
    const open = groups.at(-1);
    if (open && from <= open.to + 0.2) {
      open.to = Math.max(open.to, to);
      // Dieselbe Sicht kurz hintereinander noch einmal (Stakkato) bleibt einfach stehen.
      if (!open.shows.some((s) => s.enemy === enemy)) open.shows.push({ enemy, from, hit });
    } else groups.push({ from, to, shows: [{ enemy, from, hit }] });
  }
  return groups;
}

const n = (value) => Number(value.toFixed(5)).toString();
const even = (value) => 2 * Math.round(value / 2);
const GOLD = "0xefc96d";

/** Bildfelder einer Gruppe: im Splitscreen Spieler und Gegner nebeneinander, sonst kleine Fenster am Rand. */
function layout({ count, split, side, width, height }) {
  const wide = width > height;
  const px = (value) => Math.max(1, Math.round((value * (wide ? height : width)) / 1080));
  if (split) {
    const views = Math.min(count, 2);
    if (!wide) {
      // Hochformat: oben der Spieler, unten der Gegner (Nutzerentscheid 30.12.2026); zwei Gegner teilen sich die untere Hälfte.
      const h = even(height / 2), w = even(width / views);
      return [{ x: 0, y: 0, w: width, h }, ...Array.from({ length: views }, (_, k) => ({ x: k * w, y: h, w: k === views - 1 ? width - k * w : w, h: height - h }))];
    }
    const fields = views + 1;
    const w = even(width / fields);
    return Array.from({ length: fields }, (_, k) => ({ x: k * w, y: 0, w: k === fields - 1 ? width - k * w : w, h: height }));
  }
  const slots = Math.min(count, side === "left" ? 1 : 2);
  const line = 2 * px(2);
  const w = even(width * (wide ? 0.28 : 0.46)) , h = even((w * 9) / 16);
  const gap = px(14);
  if (!wide) {
    // Unter dem Fadenkreuz und über der Lebensanzeige; neben der Lupe (`left`) rechts, sonst links beginnend.
    const full = w + 2 * line, edge = Math.round((width - 2 * full - gap) / 2);
    const y = Math.round(height * 0.9) - h - 2 * line;
    return Array.from({ length: slots }, (_, k) => ({ x: edge + (side === "left" ? 1 : k) * (full + gap), y, w, h, line, from: "bottom" }));
  }
  const all = slots * (h + 2 * line) + (slots - 1) * gap;
  // Zwei Fenster enden über dem Eingabe-Panel; darüber bleibt der Killfeed frei.
  const y = Math.round(slots > 1 ? height * 0.745 - all : (height - all) / 2);
  const x = side === "left" ? px(60) : width - px(60) - w - 2 * line;
  return Array.from({ length: slots }, (_, k) => ({ x, y: y + k * (h + 2 * line + gap), w, h, line, from: side }));
}

/**
 * Filterketten von `[from]` nach `[to]`. `retime` bringt die Gegner-Aufnahme auf denselben Zeitplan wie die Szene, damit
 * Zeitlupe, Vorspulen und Standbild in beiden Bildern gleichzeitig laufen.
 */
export function enemyChains({ enemies, groups, segments, frames, fps, width, height, split = false, side = "right", from, to, id, retime, tint = "" }) {
  if (!groups.length) return [];
  const chains = [];
  const uses = enemies.map(() => 0);
  groups.forEach((g) => g.shows.forEach((s) => uses[s.enemy]++));
  const total = Math.ceil(Math.max(...segments.map((s) => s.to)) * fps) + 2;
  const feeds = enemies.map((e, k) => {
    if (!uses[k]) return [];
    const labels = Array.from({ length: uses[k] }, (_, i) => `[${id}e${k}_${i}]`);
    const lead = Math.max(0, Math.round(e.from * fps));
    // Vor und nach der Aufnahme steht ihr erstes bzw. letztes Bild; gezeigt wird fast nur der bewegte Teil.
    // Im Hochformat nur die Bildmitte: Der Moment bleibt am Handy erkennbar, und die kleine Anzeige des Gegners fällt weg.
    const ready = `setpts=PTS-STARTPTS,fps=${fps},${width > height ? "" : "crop=iw*0.64:ih*0.64,"}scale=${width > height ? width : even(Math.max(width, ((height / 2) * 16) / 9))}:-2:flags=bicubic,setsar=1,format=yuv420p,` +
      `tpad=start=${lead}:start_mode=clone:stop=${total}:stop_mode=clone,trim=end_frame=${total},settb=1/15360`;
    chains.push(`${e.input}${ready}[${id}r${k}]`);
    chains.push(...retime(segments, frames, { fps, input: `[${id}r${k}]`, to: `${id}t${k}`, id: `${id}t${k}`, format: "format=yuv420p" }));
    chains.push(`[${id}t${k}]${labels.length > 1 ? `split=${labels.length}` : "null"}${labels.join("")}`);
    return labels;
  });
  let base = from;
  let step = 0;
  const put = (label, field, a, b, slide) => {
    const next = `${id}b${step++}`;
    const away = `(max(0,1-(t-${n(a)})/0.14)+max(0,1-(${n(b)}-t)/0.12))`;
    const X = slide === "right" ? `${field.x}+(W-${field.x})*${away}` : slide === "left" ? `${field.x}-(w+${field.x})*${away}` : String(field.x);
    const Y = slide === "top" ? `${field.y}-(h+${field.y})*${away}` : slide === "bottom" ? `${field.y}+(H-${field.y})*${away}` : String(field.y);
    chains.push(`[${base}][${label}]overlay=x='${X}':y='${Y}':eval=frame:enable='between(t,${n(a)},${n(b)})',format=yuv420p[${next}]`);
    base = next;
  };
  const wide = width > height;
  const edge = (line) => (wide ? `drawbox=x=0:y=0:w=${line}:h=ih:c=${GOLD}:t=fill` : `drawbox=x=0:y=0:w=iw:h=${line}:c=${GOLD}:t=fill`);
  groups.forEach((g, i) => {
    const fields = layout({ count: g.shows.length, split, side, width, height });
    if (split) {
      const { w, h } = fields[0];
      const own = `${id}p${i}`;
      chains.push(`[${base}]split[${own}a][${own}b]`, `[${own}b]crop=${w}:${h},setsar=1,format=yuv420p[${own}c]`);
      base = `${own}a`;
      put(`${own}c`, fields[0], g.from, g.to, wide ? "top" : "left");
    }
    g.shows.forEach((show, k) => {
      const field = split ? fields[1 + (k % (fields.length - 1))] : fields[k % fields.length];
      const feed = feeds[show.enemy].shift();
      const label = `${id}f${i}_${k}`;
      const first = k < fields.length - (split ? 1 : 0);
      const start = first ? g.from + (split ? 0.08 * (k + 1) : 0.08 * k) : show.from;
      // Nach dem Tod verliert die Sicht ihre Farbe; so ist auf einen Blick klar, wer gefallen ist.
      const dead = `enable='gte(t,${n(show.hit + 0.08)})'`;
      // Nur das gezeigte Stück rechnen, der Rest der Szene braucht die Sicht nicht.
      const look = `trim=start=${n(Math.max(0, start - 0.1))}:end=${n(g.to + 0.1)},scale=${field.w}:${field.h}:force_original_aspect_ratio=increase:flags=bicubic,crop=${field.w}:${field.h},setsar=1,${tint ? tint + "," : ""}hue=s=0.12:${dead},eq=brightness=-0.09:contrast=1.08:${dead}`;
      if (split) {
        const line = 2 * Math.max(1, Math.round((3 * (wide ? height : width)) / 1080));
        // Zwei Gegner nebeneinander brauchen auch dazwischen eine Kante.
        const between = !wide && field.x > 0 ? `,drawbox=x=0:y=0:w=${line}:h=ih:c=${GOLD}:t=fill` : "";
        chains.push(`${feed}${look},${edge(line)}${between},format=yuv420p[${label}]`);
        put(label, field, start, g.to, wide ? (k % 2 ? "top" : "bottom") : field.x > 0 || fields.length < 3 ? "right" : "left");
        return;
      }
      const { line } = field;
      const W = field.w + 2 * line, H = field.h + 2 * line;
      const cut = Math.round(field.h * 0.09);
      // Abgeschnittene Ecken wie im TecMon-Stil: oben links und unten rechts.
      chains.push(
        `${feed}${look},pad=${W}:${H}:${line}:${line}:color=${GOLD},format=yuv420p[${label}a]`,
        `color=c=black:s=${W}x${H}:r=${fps}:d=1,trim=end_frame=1,format=gray,geq=lum='255*gte(X+Y,${cut})*gte(W-1-X+H-1-Y,${cut})'[${label}m]`,
        `[${label}a][${label}m]alphamerge[${label}]`,
      );
      put(label, field, start, g.to, field.from);
    });
  });
  chains.push(`[${base}]null[${to}]`);
  return chains;
}
