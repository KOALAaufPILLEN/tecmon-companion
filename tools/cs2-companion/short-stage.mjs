import { SHORT_FRAME, SHORT_HEADER, shortZones } from "./public/rewind/short-layout.js";

export { SHORT_FRAME, SHORT_HEADER, SHORT_KEYS, SHORT_SAFE_BOTTOM, shortZones } from "./public/rewind/short-layout.js";

const n = (value) => Number(value.toFixed(6)).toString();
/** Radar von CS2 oben links in der Aufnahme, als Anteil der Bildhöhe: Rand und Kantenlänge. */
const RADAR = { edge: 3 / 1080, size: 290 / 1080 };
const DARK = "0x120b24";
const cropOf = ({ x, y, w, h }) => `crop=${w}:${h}:${x}:${y}`;
const { width: W, height: H } = SHORT_FRAME;

/**
 * Setzt aus einer Aufnahme `[from]` alle Ansichten des Shorts zusammen: eigene Sicht, Nahaufnahme und Radar. Alles liegt auf
 * einer Fläche und läuft deshalb durch denselben Schnitt, Zeitlupe und Tempo eingeschlossen. Das Radar parkt bis
 * `composeShort()` oben im Bereich der Kopfzeile, damit Effekte auf dem Spiel es nicht mitbewegen.
 * `look(from, to, w, h)` liefert den Filter der Szene, je Ansicht einmal.
 */
export function shortViews(from, to, zones = shortZones(true), { id = "views", look } = {}) {
  const { game, radar, view } = zones;
  const share = (value) => `ih*${n(value / view.zoom / 1080)}`;
  const views = [
    // Eigene Sicht in voller Höhe der Aufnahme; links und rechts fällt nur der Rand weg.
    [`scale=${game.w}:${game.h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${game.w}:${game.h}`, game],
    [`crop=w='${share(view.w)}':h='${share(view.h)}':x='(iw-ow)/2':y='ih/2-${share(view.aim)}',scale=${view.w}:${view.h}:flags=lanczos,unsharp=5:5:0.4:5:5:0`, view],
  ];
  return [
    `[${from}]split=3[${id}s0][${id}s1][${id}s2]`,
    ...views.flatMap(([fit, { w, h }], k) => {
      const ready = `[${id}s${k}]${fit},setsar=1,format=yuv420p`;
      return look ? [`${ready}[${id}p${k}]`, look(`${id}p${k}`, `${id}v${k}`, w, h)] : [`${ready}[${id}v${k}]`];
    }),
    `[${id}s2]crop=w='ih*${n(RADAR.size)}':h='ih*${n(RADAR.size)}':x='ih*${n(RADAR.edge)}':y='ih*${n(RADAR.edge)}',scale=${radar.size}:${radar.size}:flags=lanczos,setsar=1,format=yuv420p[${id}r]`,
    `[${id}v0]format=yuv420p,pad=${W}:${H}:${game.x}:${game.y}:color=${DARK}[${id}a]`,
    `[${id}a][${id}v1]overlay=${view.x}:${view.y}:eof_action=repeat[${id}b]`,
    `[${id}b][${id}r]overlay=0:0:eof_action=repeat,format=yuv420p[${to}]`,
  ];
}

/**
 * Fertige Fläche: Radar an seinen Platz, Bereich der Kopfzeile frei. `game` und `view` bearbeiten die beiden Ansichten
 * (`(from, to) => Ketten`), etwa mit den Effekten eines Videostils; sie bleiben dabei jeweils in ihrem Fenster.
 */
export function composeShort(from, to, zones = shortZones(true), { id = "short", game, view } = {}) {
  const { radar } = zones;
  const edits = [["game", game], ["view", view]].filter(([, edit]) => edit);
  const chains = [
    `[${from}]split=${2 + edits.length}[${id}a][${id}r0]${edits.map(([name]) => `[${id}${name}0]`).join("")}`,
    `[${id}r0]crop=${radar.size}:${radar.size}:0:0[${id}r]`,
    `[${id}a]drawbox=x=0:y=0:w=${W}:h=${SHORT_HEADER}:c=${DARK}:t=fill[${id}b0]`,
  ];
  edits.forEach(([name, edit], k) => {
    const zone = zones[name];
    chains.push(`[${id}${name}0]${cropOf(zone)}[${id}${name}1]`, ...edit(`${id}${name}1`, `${id}${name}2`));
    chains.push(`[${id}b${k}][${id}${name}2]overlay=${zone.x}:${zone.y}:eof_action=repeat[${id}b${k + 1}]`);
  });
  chains.push(`[${id}b${edits.length}][${id}r]overlay=${radar.x}:${radar.y}:eof_action=repeat,format=yuv420p[${to}]`);
  return chains;
}
