import { enemyTurns } from "./enemy-view.mjs";
import { filterGraph } from "./video-filters.mjs";
import { SHORT_FRAME, SHORT_HEADER, shortZones } from "./public/rewind/short-layout.js";

export { SHORT_FRAME, SHORT_HEADER, SHORT_KEYS, SHORT_SAFE_BOTTOM, shortZones } from "./public/rewind/short-layout.js";

const n = (value) => Number(value.toFixed(6)).toString();
/** Radar von CS2 oben links in der Aufnahme, als Anteil der Bildhöhe: Rand und Kantenlänge. */
const RADAR = { edge: 3 / 1080, size: 290 / 1080 };
/**
 * Leiste mit Schild, Leben und Munition unten in der Mitte (800 × 88 Pixel einer 1080er-Aufnahme). Unter der Tastenanzeige wäre
 * sie nicht lesbar, deshalb endet die eigene Sicht dort knapp darüber und die Leiste steht über den Tasten.
 */
const HUD = { w: 800 / 1080, h: 88 / 1080, bottom: 10 / 1080 };
const HUD_CUT = 980 / 1080;
/** Parkplatz der Leiste auf der Fläche, neben dem Radar. */
const HUD_PARK = 240;
const DARK = "0x120b24";
const cropOf = ({ x, y, w, h }) => `crop=${w}:${h}:${x}:${y}`;
const { width: W, height: H } = SHORT_FRAME;

/**
 * Setzt aus einer Aufnahme `[from]` alle Ansichten des Shorts zusammen: eigene Sicht, Nahaufnahme und Radar. Alles liegt auf
 * einer Fläche und läuft deshalb durch denselben Schnitt, Zeitlupe und Tempo eingeschlossen. Das Radar parkt bis
 * `composeShort()` oben im Bereich der Kopfzeile, damit Effekte auf dem Spiel es nicht mitbewegen.
 * `look(from, to, w, h)` liefert den Filter der Szene, je Ansicht einmal.
 */
export function shortViews(from, to, zones = shortZones(), { id = "views", look } = {}) {
  const { game, radar, view, hud } = zones;
  const share = (value) => `ih*${n(value / view.zoom / 1080)}`;
  const views = [
    // Eigene Sicht in voller Höhe der Aufnahme; links und rechts fällt nur der Rand weg.
    [`${hud ? `crop=iw:'2*floor(ih*${n(HUD_CUT / 2)})':0:0,` : ""}scale=${game.w}:${game.h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${game.w}:${game.h}`, game],
    [`crop=w='${share(view.w)}':h='${share(view.h)}':x='(iw-ow)/2':y='ih/2-${share(view.aim)}',scale=${view.w}:${view.h}:flags=lanczos,unsharp=5:5:0.4:5:5:0`, view],
  ];
  return [
    `[${from}]split=${hud ? 4 : 3}[${id}s0][${id}s1][${id}s2]${hud ? `[${id}s3]` : ""}`,
    ...views.flatMap(([fit, { w, h }], k) => {
      const ready = `[${id}s${k}]${fit},setsar=1,format=yuv420p`;
      return look ? [`${ready}[${id}p${k}]`, look(`${id}p${k}`, `${id}v${k}`, w, h)] : [`${ready}[${id}v${k}]`];
    }),
    `[${id}s2]crop=w='ih*${n(RADAR.size)}':h='ih*${n(RADAR.size)}':x='ih*${n(RADAR.edge)}':y='ih*${n(RADAR.edge)}',scale=${radar.size}:${radar.size}:flags=lanczos,setsar=1,format=yuv420p[${id}r]`,
    `[${id}v0]format=yuv420p,pad=${W}:${H}:${game.x}:${game.y}:color=${DARK}[${id}a]`,
    `[${id}a][${id}v1]overlay=${view.x}:${view.y}:eof_action=repeat[${id}b]`,
    ...(hud ? [
      `[${id}s3]crop=w='ih*${n(HUD.w)}':h='ih*${n(HUD.h)}':x='(iw-ow)/2':y='ih-oh-ih*${n(HUD.bottom)}',scale=${hud.w}:${hud.h}:flags=lanczos,setsar=1,format=yuv420p[${id}h]`,
      `[${id}b][${id}r]overlay=0:0:eof_action=repeat[${id}c]`,
      `[${id}c][${id}h]overlay=${HUD_PARK}:0:eof_action=repeat,format=yuv420p[${to}]`,
    ] : [`[${id}b][${id}r]overlay=0:0:eof_action=repeat,format=yuv420p[${to}]`]),
  ];
}

/**
 * Fertige Fläche: Radar an seinen Platz, Bereich der Kopfzeile frei. `game` und `view` bearbeiten die beiden Ansichten
 * (`(from, to) => Ketten`), etwa mit den Effekten eines Videostils; sie bleiben dabei jeweils in ihrem Fenster.
 */
export function composeShort(from, to, zones = shortZones(), { id = "short", game, view } = {}) {
  const { radar, hud } = zones;
  const edits = [["game", game], ["view", view]].filter(([, edit]) => edit);
  const chains = [
    `[${from}]split=${2 + edits.length + (hud ? 1 : 0)}[${id}a][${id}r0]${hud ? `[${id}h0]` : ""}${edits.map(([name]) => `[${id}${name}0]`).join("")}`,
    `[${id}r0]crop=${radar.size}:${radar.size}:0:0[${id}r]`,
    `[${id}a]drawbox=x=0:y=0:w=${W}:h=${SHORT_HEADER}:c=${DARK}:t=fill[${id}b0]`,
  ];
  edits.forEach(([name, edit], k) => {
    const zone = zones[name];
    chains.push(`[${id}${name}0]${cropOf(zone)}[${id}${name}1]`, ...edit(`${id}${name}1`, `${id}${name}2`));
    chains.push(`[${id}b${k}][${id}${name}2]overlay=${zone.x}:${zone.y}:eof_action=repeat[${id}b${k + 1}]`);
  });
  const placed = hud ? `[${id}p]` : `,format=yuv420p[${to}]`;
  chains.push(`[${id}b${edits.length}][${id}r]overlay=${radar.x}:${radar.y}:eof_action=repeat${placed}`);
  if (hud) {
    // Weiche Ränder: Die Leiste geht ohne Kasten in das Spiel über.
    chains.push(
      `[${id}h0]crop=${hud.w}:${hud.h}:${HUD_PARK}:0,format=yuva420p,` +
        `geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*min(1,min(X,W-1-X)/50)*min(1,min(Y,H-1-Y)/10)'[${id}h]`,
      `[${id}p][${id}h]overlay=${hud.x}:${hud.y}:eof_action=repeat,format=yuv420p[${to}]`,
    );
  }
  return chains;
}

/**
 * Höhe, auf die eine Gegner-Aufnahme skaliert wird: gerade so groß, dass Radar, Punktetafel, Lebens- und Waffenanzeige des
 * Gegners (weiter als 345 Pixel über und 440 unter der Bildmitte einer 1080er-Aufnahme) aus dem Ausschnitt fallen.
 */
const enemyHeight = ({ h, aim }) => 2 * Math.ceil(540 * Math.max(aim / 345, (h - aim) / 440));

/** Wann und wo die vorhandenen Gegner-Sichten im unteren Platz stehen, in Sekunden und Pixeln der Szene. */
export function enemyFields(enemies, { view }) {
  const turns = enemyTurns(enemies.map((e) => e.t));
  const fields = enemies.map((e, k) => {
    const { from, field, fields } = turns[k], w = view.w / fields;
    // Fehlt die Sicht davor, beginnt diese hier trotzdem erst mit ihrer Aufnahme; bis dahin steht die Nahaufnahme.
    return { from: Math.max(from, e.from), hit: e.t, x: view.x + field * w, y: view.y, w, h: view.h };
  });
  // Jede Sicht bleibt stehen, bis die nächste denselben Platz übernimmt; so entsteht beim Wechsel keine Lücke.
  return fields.map((f, k) => ({ ...f, to: Math.min(Infinity, ...fields.slice(k + 1).filter((o) => o.x < f.x + f.w && f.x < o.x + o.w).map((o) => o.from)) }));
}

/**
 * Setzt die Gegner-Sichten auf die Fläche von `shortViews()`, über die Nahaufnahme. Das geschieht vor Schnitt und Zeitlupe:
 * So laufen beide Bilder in jedem Videostil genau gleich, und die Effekte der zweiten Ansicht gelten auch für den Gegner.
 */
export function shortEnemies(from, to, zones, enemies, { fps, id = "foe" }) {
  const chains = [], height = enemyHeight(zones.view);
  let base = from;
  enemyFields(enemies, zones).forEach(({ from: a, hit, x, y, w, h }, k) => {
    const e = enemies[k], shown = `${id}s${k}`, next = k === enemies.length - 1 ? to : `${id}b${k}`;
    // Nach dem Tod verliert die Sicht ihre Farbe; ihr letztes Bild bleibt stehen, bis der nächste Gegner kommt.
    const dead = `enable='gte(t,${n(hit + 0.08)})'`;
    chains.push(
      `${e.input}setpts=PTS-STARTPTS+${n(e.from)}/TB,fps=${fps},scale=-2:${height}:flags=lanczos,` +
        `crop=${w}:${h}:(iw-ow)/2:${height / 2 - zones.view.aim},setsar=1,format=yuv420p[${id}c${k}]`,
      filterGraph(e.filter, `${id}c${k}`, `${id}l${k}`, w, h),
      `[${id}l${k}]hue=s=0.12:${dead},eq=brightness=-0.09:contrast=1.08:${dead}` +
        `${x > zones.view.x ? ",drawbox=x=0:y=0:w=4:h=ih:c=0xefc96d:t=fill" : ""},format=yuv420p[${shown}]`,
      `[${base}][${shown}]overlay=${x}:${y}:eof_action=repeat:enable='gte(t,${n(a)})',format=yuv420p[${next}]`,
    );
    base = next;
  });
  return chains;
}
