/**
 * Zweite Hälfte des Effekt-Modus (`video-edit-v4`, Nutzerwunsch 01.01.2027: „die Effekte einzeln sollten deutlich mehr sein“):
 * Stimmung in der Luft, Übergänge, Tiefe, geteilte Bilder und Bilder für den entscheidenden Kill. Jede Ebene rechnet nur mit
 * Zahlen aus dem Plan und festen Filtern, ohne Bilddateien. Es gelten dieselben Grenzen wie in `video-edit.mjs`: Auf dem
 * Schuss liegt nichts (`quiet()`, `calm()`), helle Akzente gibt es nur am Szenenschnitt, und das TecMon-Overlay liegt darüber.
 */
import { toneChain, toneColours } from "./video-tones.mjs";
import { soundLayers } from "./video-sounds.mjs";

const n = (value) => Number(value.toFixed(5)).toString();
const even = (value) => 2 * Math.round(value / 2);

/** So lange vor und nach jedem Schuss ist das Bild frei (Sekunden im Video). */
const BEFORE = 0.3;
const AFTER = 0.25;
export { BEFORE as SHOT_BEFORE, AFTER as SHOT_AFTER };
/** So lange vor und nach einem Schuss liegt kein Effekt im Bild: Ein Kill bekommt mehr Platz als ein Schuss ohne Folge. */
export const KILL_FREE = Object.freeze([0.2, 0.22]);
export const FIRE_FREE = Object.freeze([0.06, 0.12]);
/** Länge der Übergänge am Anfang und am Ende einer Szene. */
const OPEN = 0.38;
const CLOSE = 0.25;

/** Pseudozufall je Kachel, in jedem Lauf gleich. */
const hash = (a, b, seed) => `mod(abs(sin((${a})*12.9898+(${b})*78.233+${seed})*43758.5453),1)`;
/** Ein einzelnes graues Bild als Maske; der folgende Filter wiederholt es. Nur so bleibt `geq` bezahlbar. */
const plate = (w, h, fps, expr) => `color=c=black:s=${w}x${h}:r=${fps}:d=1,trim=end_frame=1,format=gray,geq=lum='${expr}'`;
/** Maske als laufendes Bild, damit sie sich bewegen oder ausblenden kann. */
const still = (ctx) => `loop=loop=-1:size=1,setpts=N/${ctx.fps}/TB,trim=duration=${n(ctx.duration + 0.5)}`;
const inside = (windows) => windows.map(({ t, end }) => `between(t,${n(t)},${n(end)})`).join("+") || "0";
/** 1 rund um jeden Schuss, sonst 0. Damit gehen Teilchen, Licht und Linien aus dem Weg. */
const quiet = (ctx) =>
  `min(1,${ctx.hits.map((h) => `if(between(t,${n(h.t - BEFORE - 0.15)},${n(h.t + AFTER + 0.3)}),min(1,min((t-${n(h.t - BEFORE - 0.15)})/0.15,(${n(h.t + AFTER + 0.3)}-t)/0.3)),0)`).join("+") || "0"})`;
/** Zeitfenster nach den Treffern: die Zeitlupen, sonst 0,9 Sekunden; immer erst, wenn der Schuss vorbei ist und vor dem nächsten. */
function calm(ctx, { after = AFTER, tail = 0.3, least = 0.35 } = {}) {
  const spans = ctx.slows.length ? ctx.slows.map((s) => ({ t: s.t, end: s.t + s.duration })) : ctx.hits.map((h) => ({ t: h.t, end: h.t + 0.9 }));
  const out = [];
  for (const span of spans) {
    const shots = ctx.hits.filter((h) => h.t >= span.t - 0.2 && h.t < span.end);
    const from = Math.max(span.t, ...shots.map((h) => h.t)) + after;
    const next = ctx.hits.find((h) => h.t >= span.end)?.t ?? Infinity;
    const end = Math.min(Math.max(span.end + tail, from + 0.6), next - BEFORE, ctx.duration - 0.02);
    if (end - from >= least) out.push({ t: from, end });
  }
  return out;
}
/** Der wichtigste Treffer der Szene: das Ende eines Spielzugs, sonst der letzte; aus der Demo ein deutlich besonderer Kill. */
export const peak = (ctx) => {
  const usual = ctx.hits.findLast((h) => h.slow) ?? ctx.hits.at(-1) ?? null;
  const best = ctx.hits.reduce((a, h) => ((h.score ?? 0) >= (a?.score ?? 0) ? h : a), usual);
  return (best?.score ?? 0) >= (usual?.score ?? 0) + 2 ? best : usual;
};
/** Ab wann die Anspannung läuft: aus der Demo, seit der Spieler allein ist, sonst `before` Sekunden vor dem Treffer. */
const since = (ctx, top, before) => (ctx.alone && top.t - ctx.alone.t >= 0.8 ? ctx.alone.t : Math.max(0, top.t - before));
/** Lebenspunkte aus der Demo als Anteil; ohne Angabe ganz gesund. */
const life = (ctx, t) => (ctx.hp?.findLast((mark) => mark.t <= t)?.value ?? 100) / 100;
/** Richtung, in die die Maus zum Gegner gezogen hat: 1 rechts, -1 links; ohne Angabe wie gewohnt. */
const way = (hit, usual = 1) => (Math.abs(hit?.turn ?? 0) >= 8 ? Math.sign(hit.turn) : usual);
/** Weg des Gegners im Bild vor diesem Treffer als Ausdruck für `x` oder `y` (Anteil der Bildhöhe ab der Mitte). */
function follow(points, axis) {
  const at = (p) => n(p[axis]);
  return points.slice(1).reduceRight((rest, p, i) => `if(lt(t,${n(p.t)}),${at(points[i])}+(${at(p)}-(${at(points[i])}))*(t-${n(points[i].t)})/${n(Math.max(0.001, p.t - points[i].t))},${rest})`, at(points.at(-1)));
}
/** Deckkraft einer laufenden Maske: `less` (0 bis 1) nimmt sie zurück. */
const dim = (less) => `eq=brightness='-min(1,max(0,${less}))':eval=frame`;
/** Farbe über dem Bild, so stark wie die Maske. */
const cover = (ctx, from, to, id, mask, colour, enable = "") => [
  `${mask},format=gray[${id}m]`,
  `color=c=${colour}:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}c]`,
  `[${id}c][${id}m]alphamerge[${id}l]`,
  `[${from}][${id}l]overlay=0:0${enable ? `:enable='${enable}'` : ""},format=yuv420p[${to}]`,
];
/** Mehrere Ketten hintereinander. */
const chain = (steps) => (from, to, id) => steps.flatMap((step, k) => step(k ? `${id}s${k}` : from, k === steps.length - 1 ? to : `${id}s${k + 1}`, `${id}p${k}`));

/** Punkte in zufälligen Kacheln, nahtlos zum Durchlaufen. `size` ist der Radius als Anteil der Kachel, `soft` der weiche Rand. */
function specks(ctx, { cell, share, size, soft, seed, low = 0.35, streak = [1, 1] }) {
  const c = Math.max(6, even((cell * ctx.height) / 1080));
  const w = even(Math.max(c, Math.ceil(ctx.width / c) * c)), h = even(Math.max(c, Math.ceil(ctx.height / c) * c));
  const r = `(${n(c * size[0])}+${n(c * (size[1] - size[0]))}*${hash("ld(0)", "ld(1)", seed + 3)})`;
  const middle = (axis, k) => `(${n(c)}*(ld(${axis})+0.35+0.3*${hash("ld(0)", "ld(1)", seed + k)}))`;
  const far = `hypot((X-${middle(0, 1)})*${n(streak[0])},(Y-${middle(1, 2)})*${n(streak[1])})`;
  return `${plate(w, h, ctx.fps, `0*st(0,floor(X/${c}))+0*st(1,floor(Y/${c}))+255*lt(${hash("ld(0)", "ld(1)", seed)},${n(share)})*(${n(low)}+${n(1 - low)}*${hash("ld(0)", "ld(1)", seed + 4)})*clip((${r}-${far})/(${r}*${n(soft)}+1),0,1)`)}`;
}
/** Eigener Filmlook unter einem Effekt, solange keine Farbe gewählt ist. */
const look = (ctx, name) => (from, to, id) => [`[${from}]${ctx.toned ? "null" : toneChain(name, id, ctx)}[${to}]`];
/** Schwebende Teilchen: je Tiefe ein Muster mit eigenem Tempo; rund um jeden Schuss sind sie weg. */
const drift = (layers, { only = null, base = "", rim = 0 } = {}) => (ctx) => {
  const less = only ? `1-(${only(ctx)})*(1-${quiet(ctx)})` : quiet(ctx);
  if (only && only(ctx) === "0") return null;
  return {
    graph: chain([...(base && !ctx.toned ? [look(ctx, base)] : []), ...layers.map(({ colour, move: [x, y], level = 1, ...spec }) => (from, to, id) => {
      const moving = `${specks(ctx, spec)},${still(ctx)},scroll=h=${n(x / ctx.fps)}:v=${n(y / ctx.fps)},crop=${ctx.width}:${ctx.height}:0:0${level < 1 ? `,lutyuv=y=val*${level}` : ""}`;
      if (!rim) return cover(ctx, from, to, id, `${moving},${dim(less)}`, colour);
      // `rim`: nur zum Bildrand hin, die Mitte bleibt frei.
      return [`${moving}[${id}q]`, `${plate(ctx.width, ctx.height, ctx.fps, `255*clip((hypot((X-W/2)/W,(Y-H/2)/H)-${n(rim)})/0.3,0,1)`)},${still(ctx)}[${id}e]`, ...cover(ctx, from, to, id, `[${id}q][${id}e]blend=all_mode=multiply,${dim(less)}`, colour)];
    })]),
  };
};
/** Weiches Rauschen ohne Bilddatei: wenige Zufallspunkte groß gerechnet, dazu eine feinere Lage. */
const clouds = (ctx, id, to, seed, [a, b] = [9, 31], mix = 0.3) => {
  const size = (k) => `${even(Math.max(4, k * (ctx.width / ctx.height)))}x${even(k)}`;
  const grain = (k, s) => `color=c=black:s=${size(k)}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gray,geq=lum='255*${hash("X", "Y", s)}',scale=${ctx.width}:${ctx.height}:flags=bicubic`;
  return [`${grain(a, seed)}[${id}u]`, `${grain(b, seed + 9)}[${id}v]`, `[${id}v][${id}u]blend=all_mode=normal:all_opacity=${n(mix)}[${to}]`];
};

/** Eine Maske, die zum Gegner wandert, solange die Demo ihn im Bild zeigt, und mit dem Schuss zur Mitte zurückkommt. */
function toward(ctx) {
  const { width: w, height: h } = ctx;
  const paths = ctx.hits.filter((hit) => hit.aim?.length > 1).map((hit) => ({ points: hit.aim, start: hit.aim[0].t - 0.35, end: hit.t }));
  const shift = (axis) => paths.map(({ points, start, end }) => `if(between(t,${n(start)},${n(end)}),${ease(`min(1,(t-${n(start)})/0.35)`)}*min(1,(${n(end)}-t)/0.12)*if(lt(t,${n(points[0].t)}),${n(points[0][axis])},${follow(points, axis)}),0)`).join("+");
  const pad = paths.length ? 0.45 : 0, bw = even(w + 2 * pad * h), bh = even(h + 2 * pad * h);
  const moved = paths.length ? `,crop=${w}:${h}:x='${n((bw - w) / 2)}-${h}*min(${pad},max(-${pad},${shift("x")}))':y='${n((bh - h) / 2)}-${h}*min(${pad},max(-${pad},${shift("y")}))':exact=1` : "";
  return { bw, bh, moved };
}
/** Gilt bis ein Stück vor dem Drop, dem ersten Kill des Videos: Dann ist das Bild wieder frei. */
function build(ctx) {
  const end = ctx.rhythm?.lead && ctx.hits.length ? ctx.hits[0].t - 0.03 : 0;
  return end > 0.8 ? { end, open: end - 0.2 } : null;
}
/** Zeitraster der Musik ab dem Drop; `least` ist der kleinste Abstand in Sekunden. */
function grid(ctx, least) {
  if (!ctx.rhythm) return [];
  const { beat, zero, accents, lead } = ctx.rhythm;
  const per = Math.max(1, Math.ceil(least / beat - 0.02)), step = beat * per, out = [];
  for (let k = lead ? 0 : Math.ceil(-zero / step); zero + k * step < ctx.duration; k++) {
    const t = zero + k * step;
    out.push({ t, end: Math.min(t + step, ctx.duration + 1), one: (k * per) % 4 === 0, accent: accents.some((a) => a > t - 0.06 && a < t + step - 0.06) });
  }
  return out;
}

/** Zeitraum der Übergänge. Liegt ein Schuss dicht am Schnitt, wird der Übergang kürzer oder entfällt. */
function edges(ctx) {
  const open = Math.min(OPEN, (ctx.hits[0]?.t ?? Infinity) - BEFORE, ctx.duration / 3);
  const close = Math.min(CLOSE, ctx.duration - (ctx.hits.at(-1)?.t ?? -Infinity) - 0.5, ctx.duration / 3);
  return { open: open < 0.12 ? 0 : open, close: close < 0.1 ? 0 : close, end: ctx.duration };
}
/** 0 = zu, 1 = offen: am Szenenanfang auf, am Ende wieder zu. */
function gate(ctx, { stretch = 1 } = {}) {
  const { open, close, end } = edges(ctx);
  const o = open * stretch;
  const ease = (u) => `(1-pow(max(0,1-${u}),1.7))`;
  const a = o ? `if(lt(t,${n(o)}),${ease(`t/${n(o)}`)},` : "(", b = close ? `if(gt(t,${n(end - close)}),max(0,1-${ease(`(t-${n(end - close)})/${n(close)}`)}),1)` : "1";
  return { at: `${a}${b})`, on: [o && `lt(t,${n(o)})`, close && `gt(t,${n(end - close)})`].filter(Boolean).join("+"), open: o, close, end };
}
/**
 * Übergang aus einem Verlaufsbild: Die Helligkeit sagt, in welcher Reihenfolge das Bild frei wird (dunkel zuerst).
 * Es wird nur die Schwelle verschoben, das Verlaufsbild selbst bleibt ein einzelnes Bild.
 */
const mask = (ctx, draw, hard) => (shift, id, to) => [
  ...draw(id, `${id}g`),
  `[${id}g]lut=c0='24+val*0.8',${still(ctx)},eq=brightness='min(1,max(-1,0.5-1.12*(${gate(ctx).at})+0.06-${n(shift)}))':eval=frame,lut=c0='clip((val-126)*${hard},0,255)',format=gray[${to}]`,
];
const sheet = (ctx, colour) => `color=c=${colour}:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}`;
/** `rims`: Ränder vor der Fläche als `[Vorsprung, Farbe]`, der äußerste zuerst. */
const wipe = (ctx, draw, colour, { hard = 10, rims = [] } = {}) => {
  const { on } = gate(ctx);
  if (!on) return null;
  const far = Math.max(0, ...rims.map(([ahead]) => ahead));
  return { graph: chain([...rims, [0, colour]].map(([ahead, paint]) => (from, to, id) => [
    ...mask(ctx, draw, hard)(far - ahead, id, `${id}m`),
    `${sheet(ctx, paint)}[${id}c]`, `[${id}c][${id}m]alphamerge[${id}l]`, `[${from}][${id}l]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
  ])) };
};
const single = (ctx, expr) => (id, to) => [`${plate(ctx.width, ctx.height, ctx.fps, expr)}[${to}]`];
/** Stufen eines Filters, der keine Zeit kennt: `[von, bis, Wert]`. */
const stairs = (ctx, values, filter, { stretch = 1 } = {}) => {
  const { open, close, end } = gate(ctx, { stretch });
  const out = [];
  const step = (a, b, value) => out.push(`${filter(value)}:enable='gte(t,${n(a)})*lt(t,${n(b)})'`);
  if (open) values.forEach((v, k) => step((open * k) / values.length, (open * (k + 1)) / values.length, v));
  if (close) [...values].reverse().forEach((v, k) => step(end - close + (close * k) / values.length, k === values.length - 1 ? end + 1 : end - close + (close * (k + 1)) / values.length, v));
  return out;
};
/** Zwei Fassungen desselben Bilds: Die zweite liegt nur in den Fenstern und weich darüber. */
const twin = (ctx, windows, change, { rise = 0.18, fall = 0.25 } = {}) => (from, to, id) => {
  const fades = windows.map(({ t, end }) =>
    `fade=t=in:st=${n(t)}:d=${n(rise)}:alpha=1:enable='between(t,${n(t - 0.1)},${n(end - fall)})',fade=t=out:st=${n(end - fall)}:d=${n(fall)}:alpha=1:enable='between(t,${n(end - fall)},${n(end + 0.1)})'`).join(",");
  const body = change(`${id}b`, `${id}n`, `${id}t`);
  return [`[${from}]split[${id}a][${id}b]`, ...body, `[${id}n]format=yuva420p,${fades}[${id}f]`, `[${id}a][${id}f]overlay=0:0:enable='${inside(windows)}',format=yuv420p[${to}]`];
};

/** Bleistiftlinien: Helligkeit geteilt durch ihre Umgebung. Flächen werden weiß, nur Kanten bleiben dunkel. Halbe Größe reicht. */
const strokes = (ctx, from, to, id, size = 9) => [
  `[${from}]scale=${even(ctx.width / 2)}:${even(ctx.height / 2)}:flags=bilinear,format=gray,split[${id}k][${id}u]`,
  `[${id}u]gblur=sigma=${n(Math.max(1, ctx.px(size) / 2))}[${id}w]`, `[${id}k][${id}w]blend=all_mode=divide[${to}]`,
];
/** Graues Bild einfärben: Anteile für Rot, Grün und Blau. */
const paintIn = ([r, g, b]) => `format=gbrp,colorchannelmixer=rr=${r}:gg=${g}:bb=${b}`;
/** Ausgefranstes Rauschen aus vier Lagen, von großen Flecken bis zu feinen Fasern. */
const ragged = (ctx, id, to, seed) => {
  const grain = (k, s, out) => `color=c=black:s=${even(Math.max(4, k * (ctx.width / ctx.height)))}x${even(k)}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gray,geq=lum='255*${hash("X", "Y", s)}',scale=${ctx.width}:${ctx.height}:flags=bicubic[${id}${out}]`;
  return [grain(5, seed, "a"), grain(14, seed + 5, "b"), grain(40, seed + 9, "c"), grain(120, seed + 13, "d"),
    `[${id}b][${id}a]blend=all_mode=normal:all_opacity=0.36[${id}e]`, `[${id}c][${id}e]blend=all_mode=normal:all_opacity=0.2[${id}f]`, `[${id}d][${id}f]blend=all_mode=normal:all_opacity=0.1[${to}]`];
};
/** Helligkeit mit einem einzelnen Bild malnehmen: weicher Rand, Zeilen, Schatten. */
const shade = (ctx, from, to, id, expr) => [`${plate(ctx.width, ctx.height, ctx.fps, expr)},format=yuv420p[${id}h]`, `[${from}][${id}h]blend=c0_mode=multiply:c1_mode=normal:c2_mode=normal[${to}]`];
/** 0 bis 1 in jedem Fenster: weich hinein, halten, weich hinaus. */
const ease = (u) => `(${u})*(${u})*(3-2*(${u}))`;
const swellIn = (windows, rise, fall) => windows.map(({ t, end }) => `if(between(t,${n(t)},${n(end)}),${ease(`min(1,min((t-${n(t)})/${n(rise)},(${n(end)}-t)/${n(fall)}))`)},0)`).join("+") || "0";
/** Ein Filmlook aus `video-tones.mjs`; wirkt auch in der unteren Ansicht eines Shorts. */
const tone = (name) => ({ both: true, steady: true, draw: (ctx) => ({ graph: (from, to, id) => [`[${from}]${toneChain(name, id, ctx)}[${to}]`] }) });
/** Unterlage eines Effekts mit eigenem Bild. Ist schon eine Farbe gewählt, bleibt es bei dieser. */
const under = (ctx, name, id) => (ctx.toned ? "null" : toneColours(name, id));
/**
 * Schläge vor dem entscheidenden Kill: immer dichter, und der letzte vor dem Schuss fällt aus. Andere Schüsse bleiben frei. Ist
 * der Spieler allein, schlägt das Herz ab diesem Moment; mit wenig Leben schlägt es schneller.
 */
function pulse(ctx) {
  const top = peak(ctx);
  if (!top || top.t < 1.2) return [];
  const other = ctx.hits.filter((h) => h !== top), beats = [], from = since(ctx, top, 4.2);
  for (let t = top.t - 0.72, gap = 0.5; t > Math.max(0.15, from) && beats.length < 16; gap = Math.min(0.95, gap + 0.07)) {
    beats.unshift(t);
    t -= gap * (0.7 + 0.3 * life(ctx, t));
  }
  return beats.filter((t) => !other.some((h) => t > h.t - 0.7 && t < h.t + 0.4));
}

/**
 * Zielerfassung auf dem Gegner: Vier schmale Ecken ziehen sich um ihn zusammen und wandern mit ihm durchs Bild. Sie sind weg,
 * bevor der Schuss fällt. Nur wo die Demo sagt, dass er zu sehen ist.
 */
function lockOn(ctx) {
  const { width: w, height: h } = ctx;
  return ctx.hits.flatMap(({ t: hit, aim }) => {
    const end = hit - 0.12;
    if (!aim || aim.length < 2 || end - aim[0].t < 0.25) return [];
    const start = aim[0].t, size = even(Math.min(0.42, Math.max(0.07, aim.at(-1).size * 1.15)) * h), box = even(size * 1.9);
    const arm = n(size * 0.2), thick = Math.max(1.5, size * 0.016);
    // Vier Größen nacheinander, damit je Stufe nur ein Bild entsteht: Der Rahmen schnappt zu und bleibt dann am Gegner.
    const frame = (half) => `255*clip(${n(thick)}-abs(max(abs(X-W/2),abs(Y-H/2))-${n(half)})+0.5,0,1)*gt(min(abs(X-W/2),abs(Y-H/2)),${n(half)}-${arm})`;
    const steps = [[0.92, 0, 0.07], [0.74, 0.07, 0.14], [0.6, 0.14, 0.21], [0.5, 0.21, end - start]];
    const at = (axis) => `${axis === "x" ? w : h}/2+${h}*(${follow(aim, axis)})-${box / 2}`;
    return [(from, to, id) => steps.flatMap(([half, a, b], k) => [
      `${plate(box, box, ctx.fps, frame(size * half))},${still(ctx)}${k === 3 ? `,fade=t=out:st=${n(end - 0.1)}:d=0.1` : ""}[${id}m${k}]`, `color=c=0xffe6b0:s=${box}x${box}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}c${k}]`,
      `[${id}c${k}][${id}m${k}]alphamerge[${id}l${k}]`,
      `[${k ? `${id}o${k - 1}` : from}][${id}l${k}]overlay=x='${at("x")}':y='${at("y")}':eval=frame:enable='gte(t,${n(start + a)})*lt(t,${n(start + b)})'${k === 3 ? ",format=yuv420p" : ""}[${k === 3 ? to : `${id}o${k}`}]`,
    ])];
  });
}

/**
 * Ebenen in der Reihenfolge, in der sie aufeinander liegen. `both`: wirkt im Short auch in der unteren Ansicht. `steady`: läuft ohne
 * Unterbrechung durch und hält den Schuss selbst frei (Farbe, Licht, Rand); alles andere verschwindet rund um jeden Schuss. Ergebnis von
 * `draw`: `filters` (einfache Kette), `zoom`/`x`/`y` (Anteile für die gemeinsame Kamerafahrt), `graph` (Ketten von `from` nach `to`).
 */
// v5. Drei Gruppen, nur eine schwere Ebene je Gruppe. Die zweite Sicht
// bleibt synchron. Zeitbilder lesen ausschließlich bereits gezeigte Frames.
/** So lange steht ein Zeitbild nach dem Kill (Sekunden). */
const AFTERIMAGE = 1.15;
function filmLayer(build, { after = false, seam = 0 } = {}) {
  return { both: true, draw(ctx) {
    const { fps, duration } = ctx;
    const blocks = ctx.protectedFrames ?? ctx.hits.map(({ t }) => [(t - BEFORE) * fps, (t + AFTER) * fps]);
    let cursor = 0;
    const windows = [];
    // Zeitbilder sind das Nachbild eines Kills und danach wieder weg. Als Dauerzustand machen sie das Bild nur milchig.
    if (after) {
      for (const { t } of ctx.hits) {
        const own = blocks.find(([a, b]) => t * fps >= a && t * fps <= b);
        let from = own ? own[1] / fps : t + AFTER;
        const next = blocks.find(([a]) => a / fps > from);
        let end = Math.min(duration, from + AFTERIMAGE, next ? next[0] / fps : duration);
        // `seam`: Solange noch Bilder der alten Kamera im Nachbild liegen, würde es beim Wechsel der Ansicht bunt aufblitzen.
        const view = seam ? ctx.hits.find((h) => h.view !== undefined && h.view + seam > from && h.view < end)?.view : undefined;
        if (view !== undefined) { if (view - from > 0.35) end = view; else from = view + seam; }
        if (end - from > 0.3 && from >= (windows.at(-1)?.end ?? 0)) windows.push({ t: from, end });
      }
      if (!windows.length) return null;
      return { graph: twin(ctx, windows, (from, to, id) => build(ctx, from, to, id), { rise: 0.1, fall: 0.3 }) };
    }
    for (const [a, b] of [...blocks, [duration * fps, duration * fps]]) {
      const end = a / fps;
      if (end - cursor > 0.4) {
        // Keine endlose Verfremdung in langen Runden. Vor der Aktion Anlauf,
        // nach der Aktion nur einen kurzen Ausklang zeigen.
        if (end - cursor > 4 && blocks.length) {
          if (cursor > 0) windows.push({ t: cursor, end: cursor + 1.65 });
          if (a < duration * fps) windows.push({ t: end - 1.65, end });
        } else windows.push({ t: cursor, end: Math.min(end, cursor + 3.8) });
      }
      cursor = Math.max(cursor, b / fps);
    }
    if (!windows.length) return null;
    return { graph: twin(ctx, windows, (from, to, id) => build(ctx, from, to, id), { rise: 0.14, fall: 0.19 }) };
  } };
}

const pass = (filters, when) => filmLayer((ctx, a, b) => [`[${a}]${filters(ctx)},format=yuv420p[${b}]`], when);
const KILL = { after: true };
const delay = (ctx, ms) => `tpad=start_mode=clone:start=${Math.max(1, Math.round(ctx.fps * ms / 1000))},trim=duration=${n(ctx.duration)}`;
const grow = ({ width: w, height: h }, z) =>
  `crop=${even(w / z)}:${even(h / z)},scale=${w}:${h}:flags=bicubic,setsar=1`;

/** Prozedurale Maske im normierten Bildraum, unabhängig vom Format.
 * Unbewegliche Masken einmal berechnen. Keine Dateien oder fremden Filter. */
function field(ctx, expr, out, sharp = false) {
  const h = sharp ? 270 : 108, w = even(h * ctx.width / ctx.height);
  const formula = `clip(${expr},0,255)`;
  const live = /\bT\b/.test(expr);
  // Identische Werte in allen drei Ebenen verhindern Farbsäume.
  const source = `nullsrc=s=${w}x${h}:r=${ctx.fps}:d=${n(live ? ctx.duration : 1)},format=yuv444p`;
  return `${source}${live ? "" : ",trim=end_frame=1"},geq=lum='${formula}':cb='${formula}':cr='${formula}',scale=${ctx.width}:${ctx.height}:flags=bicubic${live ? "" : "," + still(ctx)}[${out}]`;
}
/** Dunkles, warmes Trägermaterial für Filmstreifen: ein Negativ der dunklen Räume wäre sonst grellweiß und zöge den Blick vom Spiel weg. */
const FILM_BASE = "lutyuv=y='16+(val-16)*0.3':u=120:v=136";
const glass = (x, y) => filmLayer((ctx, a, b, id) => {
  const map = (expr, axis) => field(ctx, `128+${n(Math.min(1.7, ctx.height / 680))}*(${expr})`, id + axis);
  return [map(x, "x"), map(y, "y"), `[${a}]format=yuv444p[${id}v]`,
    `[${id}v][${id}x][${id}y]displace=edge=mirror,format=yuv420p[${b}]`];
});
const masked = (expr, effect, sharp = false, when) => filmLayer((ctx, a, b, id) => [
  `[${a}]format=yuv444p,split[${id}a][${id}b]`,
  `[${id}b]${effect(ctx)},format=yuv444p[${id}c]`,
  field(ctx, expr, id + "m", sharp),
  `[${id}a][${id}c][${id}m]maskedmerge=planes=15,format=yuv420p[${b}]`,
], when);
const previous = (ms, blend, fx = () => "null") => filmLayer((ctx, a, b, id) => [
  `[${a}]split[${id}a][${id}b]`,
  `[${id}b]${delay(ctx, ms)},${fx(ctx)},format=yuv420p[${id}c]`,
  `[${id}a][${id}c]blend=${blend}:shortest=1,format=yuv420p[${b}]`,
], KILL);

// Nasse Frontlinse. Die Brechung richtet sich auf das lokale Tropfenzentrum.
const dropAxis = (axis) => {
  const dx = "mod(X+14*sin(floor(Y/38)),43)-21.5", dy = "mod(Y,38)-19";
  return `-2.4*(${axis === "x" ? dx : dy})*clip(1-(pow(${dx},2)+pow(${dy},2))/152,0,1)`;
};
const corner = "clip((abs(X/W-0.5)+abs(Y/H-0.5)-0.53)*4,0,1)";
const frosted = `${corner}*(80+170*pow(abs(sin(0.33*X+sin(Y/4))+cos(Y/6+sin(X/3)))/2,3)+75*sin(T*2-X/W*4))`;

/** Zeitstreifen mit echten Phasen der Quelle, keine interpolierten Gegner. */
const strips = (fold) => filmLayer((ctx, a, b, id) => {
  const count = fold ? 6 : 8;
  const w = 2 * Math.floor(ctx.width / (count * 2));
  const slices = Array.from({ length: count }, (_, k) => k);
  return [
    `[${a}]split=${count}${slices.map((k) => `[${id}s${k}]`).join("")}`,
    ...slices.map((k) => {
      const width = k + 1 === count ? ctx.width - w * k : w;
      const wait = fold ? (k % 2 ? 280 : 0) : k * 65;
      const flip = fold && k % 2 ? ",hflip,eq=brightness=-0.08" : "";
      return `[${id}s${k}]crop=${width}:ih:${w * k}:0${wait ? "," + delay(ctx, wait) : ""}${flip}[${id}p${k}]`;
    }),
    `${slices.map((k) => `[${id}p${k}]`).join("")}hstack=inputs=${count}:shortest=1,format=yuv420p[${b}]`,
  ];
}, KILL);

const opticalLayers = {
  /** Farbgeister (wieder da mit v7): Nach dem Kill trennen sich die Farben in der Zeit, jede Bewegung zieht rote, grüne und blaue Schatten. */
  ghost: filmLayer((ctx, a, b, id) => [
    `[${a}]format=gbrp,split=3[${id}a][${id}b][${id}c]`, `[${id}b]${delay(ctx, 90)}[${id}d]`, `[${id}c]${delay(ctx, 180)}[${id}e]`,
    `[${id}a][${id}d]blend=all_mode=normal:c0_opacity=1:c1_opacity=0:c2_opacity=1:shortest=1[${id}f]`, `[${id}f][${id}e]blend=all_mode=normal:c0_opacity=1:c1_opacity=1:c2_opacity=0:shortest=1,format=yuv420p[${b}]`,
  ], { after: true, seam: 0.2 }),
  diopter: masked("255*exp(-75*pow(X/W+0.38*Y/H-0.42,2))", ({ px }) => `gblur=sigma=${px(26)}`),
  miniature: masked("255*clip((abs(Y/H-0.49)-0.11)*4.7,0,1)", ({ px }) => `gblur=sigma=${px(19)},eq=saturation=1.22`),
  reedglass: glass("52*(mod(X,13)/13-0.5)", "3*sin(6.283*X/13)"),
  undertow: glass("18*pow(Y/H,2)*sin(0.42*Y+5*T+1.6*cos(0.12*X))", "8*pow(Y/H,3)*sin(0.26*X-3*T)"),
  puddle: filmLayer(({ height, px }, a, b, id) => {
    const h = even(height * 0.31);
    return [`[${a}]split[${id}a][${id}b]`,
      `[${id}b]crop=iw:${h}:0:${height - 2 * h},vflip,gblur=sigma=${px(9)}:sigmaV=1.1,eq=brightness=-0.12:saturation=0.45[${id}p]`,
      `[${id}a][${id}p]overlay=0:H-h,format=yuv420p[${b}]`];
  }),
  origami: glass("85*max(0,1.1-X/W-Y/H)-42*max(0,X/W+Y/H-1.42)", "38*abs(X/W+Y/H-1)-32*abs(X/W-Y/H)"),
  porthole: glass("130*(X/W-0.5)*exp(-125*pow(hypot(X/W-0.5,Y/H-0.5)-0.41,2))",
    "130*(Y/H-0.5)*exp(-125*pow(hypot(X/W-0.5,Y/H-0.5)-0.41,2))"),
  contact: filmLayer(({ height }, a, b, id) => {
    const band = even(height * 0.18);
    return [`[${a}]split=3[${id}a][${id}b][${id}c]`,
      `[${id}a]crop=iw:${band}:0:(ih-oh)/2,negate,hue=s=0,${FILM_BASE},scroll=horizontal=0.004[${id}p]`,
      `[${id}b]crop=iw:${height - band * 2}:0:${band}[${id}m]`,
      `[${id}c]crop=iw:${band}:0:(ih-oh)/2,negate,hue=s=0,${FILM_BASE},scroll=horizontal=-0.004[${id}q]`,
      `[${id}p][${id}m][${id}q]vstack=inputs=3,format=yuv420p[${b}]`];
  }),
  anvil: pass(() => "perspective=x0='0.19*W':x1='0.81*W':y0='0.04*H':y1='0.04*H':sense=source:interpolation=cubic"),
  raindrop: glass(dropAxis("x"), dropAxis("y")),
  chronicle: strips(false),
  tide: masked("255*clip((0.5-Y/H+0.22*sin(2.4*T))*12,0,1)", (ctx) => delay(ctx, 420), false, KILL),
  // In RGB, damit die Spuren ihre Farbe behalten; nur in der Helligkeit bleiben graue Schatten stehen.
  traces: pass(({ fps }) => `format=gbrp,lagfun=decay=${n(Math.pow(0.03, 1 / fps))}`, KILL),
  shadows: previous(330, "c0_mode=darken:c0_opacity=0.88:c1_mode=normal:c2_mode=normal", (ctx) => `${grow(ctx, 1.16)},hue=s=0.12`),
  rings: masked("255*lt(mod(hypot(X-W/2,Y-H/2),23),10)",
    (ctx) => `${delay(ctx, 420)},${grow(ctx, 1.52)},eq=contrast=1.14`, false, KILL),
  // Der Unterschied zum letzten Moment kommt auf das Bild, statt es durch ein graues Relief zu ersetzen.
  imprint: previous(95, "c0_expr='clip(A+1.25*(A-B),16,235)':c1_mode=normal:c2_mode=normal"),
  crescent: masked("255*lt(hypot(X/W-0.52,Y/H-0.48),0.45)*gt(hypot(X/W-0.33,Y/H-0.42),0.38)",
    (ctx) => `${delay(ctx, 510)},${grow(ctx, 1.48)},hue=s=0.1`, false, KILL),
  accordion: strips(true),
  timedial: masked("255*lt(mod(atan2(Y/H-0.5,X/W-0.5)-T*2.7+31.416,6.283),1.9)",
    (ctx) => `${delay(ctx, 300)},hue=s=0,eq=brightness=-0.13`, false, KILL),
  exposure: filmLayer((ctx, a, b, id) => [
    `[${a}]split=3[${id}a][${id}b][${id}c]`,
    `[${id}b]${delay(ctx, 165)},${grow(ctx, 1.23)}[${id}p]`,
    `[${id}c]${delay(ctx, 350)},${grow(ctx, 1.55)}[${id}q]`,
    `[${id}a][${id}p][${id}q]mix=inputs=3:weights='0.58 0.25 0.17',format=yuv420p[${b}]`,
  ], KILL),
};

// Textur auf einer kleinen Arbeitsfläche. Keine Bilddateien und keine
// Partikelquelle an der Waffe, an der Zielposition oder am Treffer.
const etch = (expr, chroma = 0.4) => pass(({ width, height }) => {
  const h = Math.min(540, height), w = even(h * width / height);
  return `scale=${w}:${h},format=yuv420p,geq=lum='${expr}':cb='cb(X,Y)':cr='cr(X,Y)',hue=s=${chroma},scale=${width}:${height}:flags=bicubic,setsar=1`;
});
const dust = (scale, speed, shift) => {
  const u = `(X+${shift}+3*sin(0.7*T+floor(Y/43)))`, v = `(Y+T*${speed})`;
  const seed = hash(`floor(${u}/${scale})`, `floor(${v}/${scale})`, shift);
  return `max(0,1-hypot(mod(${u},${scale})-${scale}*(0.25+0.5*${seed}),mod(${v},${scale})-0.45*${scale})/(${scale}*0.21))`;
};
const materialLayers = {
  /** Ölgemälde (wieder da mit v7): Aus dem Bild werden breite Pinselstriche mit klaren Kanten. Halbe Größe reicht, das spart viel Zeit. */
  paint: pass((ctx) => `scale=${even(ctx.width / 2)}:${even(ctx.height / 2)}:flags=area,median=radius=${Math.max(2, ctx.px(5))}:percentile=0.55,median=radius=${Math.max(1, ctx.px(2))},unsharp=5:5:1.5:5:5:0.4,eq=saturation=1.2:contrast=1.06,scale=${ctx.width}:${ctx.height}:flags=bicubic,setsar=1`),
  /** Rasterdruck (wieder da mit v7): Druckpunkte auf warmem Papier, wie ein altes Magazinfoto. */
  print: filmLayer((ctx, a, b, id) => { const p = Math.max(4, ctx.px(13)); return [
    `[${a}]hue=s=0.5,eq=contrast=1.12:brightness=0.05:gamma=1.55,format=yuv420p[${id}a]`,
    `${plate(ctx.width, ctx.height, ctx.fps, `128+62*(cos((X+Y)*${n((Math.PI * 1.414) / p)})+cos((X-Y)*${n((Math.PI * 1.414) / p)}))`)},${still(ctx)},format=yuv420p[${id}m]`,
    `[${id}a][${id}m]blend=c0_mode=linearlight:c0_opacity=0.85:c1_mode=normal:c1_opacity=1:c2_mode=normal:c2_opacity=1:shortest=1,curves=r='0/0.1 1/0.98':g='0/0.08 1/0.94':b='0/0.14 1/0.82',format=yuv420p[${b}]`,
  ]; }),
  press: etch("32+182*gt(lum(X,Y),128+60*cos(X*0.7)+60*cos(Y*0.7))", 0.58),
  inlay: pass(({ width, height }) => {
    const h = 180, w = even(width * h / height);
    const x = "10*floor((X+5*mod(floor(Y/9),2))/10)+5-5*mod(floor(Y/9),2)";
    const sample = (plane) => `${plane}(clip(${x},0,W-1),clip(9*floor(Y/9)+4,0,H-1))`;
    return `scale=${w}:${h}:flags=area,format=yuv444p,geq=lum='${sample("lum")}+10*sgn(X-(${x}))':cb='${sample("cb")}':cr='${sample("cr")}',scale=${width}:${height}:flags=neighbor,setsar=1`;
  }),
  strata: pass(() => "lutyuv=y='if(lt(mod(val,26),3),42,val)':u='(val-128)*0.45+128':v='(val-128)*0.45+128'"),
  fibre: etch("clip(1.2*lum(X,Y)+29-55*lt(lum(X,Y),140)*lt(mod(X+Y,7),2)-48*lt(lum(X,Y),95)*lt(mod(X-Y+W,7),2),18,228)", 0.18),
  clay: etch("clip(156+2.6*(lum(X,Y)-lum(max(X-2,0),max(Y-2,0))),22,228)", 0.08),
  stencil: pass(() => "lutyuv=y='if(lt(val,70),24,if(lt(val,149),117,220))',hue=s=0.45"),
  motes: masked(`(179*${dust(39, 9, 19)}+125*${dust(24, 16, 5)})*(0.64+${corner})`,
    ({ px }) => `gblur=sigma=${px(26)},eq=brightness=0.34:saturation=0.54`),
  confetti: masked(`190*gt(abs(X/W-0.5),0.28)*lt(abs(mod(Y+T*28+9*sin(0.2*X+0.9*floor(Y/21)+T),31)-15),2)*lt(abs(mod(X+4*cos(Y/25+T*2),28)-13),4+3*sin(5*T+Y+0.33*X))`,
    () => "lutyuv=y=26:u=130:v=128"),
  frost: masked(frosted, ({ px }) => `gblur=sigma=${px(12)},eq=brightness=0.27:saturation=0.12`),
  linen: etch("clip(lum(X,Y)+21*cos(1.57*X)*sin(1.57*Y)+12*cos(3.14*Y)+6*sin(0.026*X+T),16,235)", 0.74),
};

export const LAYERS = {
  // Farbe: Filmlooks und Lichtkegel ---------------------------------------------------------------------------------------
  blockbuster: tone("blockbuster"), midnight: tone("midnight"), noir: tone("noir"), steel: tone("steel"), cyber: tone("cyber"),
  dusk: tone("dusk"), celluloid: tone("celluloid"), bleach: tone("bleach"), cctv: tone("cctv"), twotone: tone("twotone"), fever: tone("fever"), vivid: tone("vivid"),
  /**
   * Clublicht: In den Schatten wechselt die Farbe alle paar Schläge weich zwischen Rubin und Violett, nie rund um einen Schuss.
   * Helle Flächen, Himmel und Figuren behalten ihre eigene Farbe, sonst wirkt eine helle Karte vergilbt.
   */
  club: { both: true, steady: true, draw: (ctx) => {
    const turns = grid(ctx, 1.9).filter(({ t }) => t > 0 && !ctx.hits.some((h) => t > h.t - 0.6 && t < h.t + 0.3)), tints = [46, 0];
    const hue = turns.map(({ t }, k) => `if(gte(t,${n(t)}),${tints[k % 2] - (k ? tints[(k + 1) % 2] : 0)}*min(1,(t-${n(t)})/0.3),0)`).join("+");
    const tone = (id) => toneChain("club", id, ctx);
    if (!hue) return { graph: (from, to, id) => [`[${from}]${tone(id)}[${to}]`] };
    const small = `${even(ctx.width / 4)}:${even(ctx.height / 4)}`;
    return { graph: (from, to, id) => [
      `[${from}]${tone(id)},split=3[${id}x][${id}y][${id}z]`, `[${id}y]lutyuv=u=142:v=146,hue=h='${hue}'[${id}h]`,
      `[${id}z]scale=${small}:flags=bilinear,format=gray,gblur=sigma=${n(Math.max(1, ctx.px(5)))},lut=c0='clip((112-val)*3,0,190)',scale=${ctx.width}:${ctx.height}:flags=bilinear[${id}m]`,
      `[${id}h][${id}m]alphamerge[${id}l]`, `[${id}x][${id}l]overlay=0:0,format=yuv420p[${to}]`,
    ] };
  } },
  /** Lichtkegel: Nur um das Fadenkreuz ist Licht. Vor dem entscheidenden Kill wird der Kegel enger, danach geht das Licht wieder auf. */
  spot: { both: true, steady: true, draw: (ctx) => {
    // Die Nahaufnahme im Short hat keinen Kegel, aber dasselbe Licht wie das Bild darüber.
    if (ctx.close) return { graph: (from, to, id) => [`[${from}]${toneChain("stage", id, ctx)}[${to}]`] };
    const top = peak(ctx), { width: w, height: h } = ctx;
    const a = top ? since(ctx, top, 2.2) : 0, b = Math.max(a + 0.3, (top?.t ?? 0) - 0.35), c = (top?.t ?? 0) + 0.3;
    const radius = top && top.t > 0.9 ? `if(lt(t,${n(c)}),0.44-0.16*${ease(`min(1,max(0,(t-${n(a)})/${n(b - a)}))`)},0.28+0.5*(1-exp(-1.3*(t-${n(c)}))))` : "0.4";
    // Steht der Gegner schon im Bild, wandert das Licht zu ihm und kommt mit dem Schuss zur Mitte zurück.
    const { bw, bh, moved } = toward(ctx);
    return { graph: (from, to, id) => [
      `[${from}]${toneChain("stage", id, ctx)},split[${id}x][${id}y]`, `[${id}y]lutyuv=y='16+(val-16)*0.36':u='130+(val-128)*0.4':v='127+(val-128)*0.4'[${id}z]`,
      `${plate(bw, bh, ctx.fps, `255*clip(hypot((X-W/2)/${h}*0.86,(Y-H/2)/${h})/1.2,0,1)`)},${still(ctx)}${moved},eq=brightness='-(${radius})/1.2':eval=frame,lut=c0='clip(val*3.4,0,255)'[${id}m]`,
      `[${id}z][${id}m]alphamerge[${id}l]`, `[${id}x][${id}l]overlay=0:0,format=yuv420p[${to}]`,
    ] };
  } },

  /** Zwei Welten (wieder da mit v7): links kaltes, rechts warmes Licht. Nach dem entscheidenden Kill zieht das warme über das ganze Bild. */
  worlds: { both: true, steady: true, draw: (ctx) => {
    const top = peak(ctx), from0 = (top?.t ?? 0) + 0.3;
    const win = top ? `if(gte(t,${n(from0)}),1-exp(-3.2*(t-${n(from0)})),0)` : "0", side = `(0.5-0.68*${win})`;
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}a]colorbalance=rs=0.05:bs=-0.07:rm=0.09:bm=-0.1:rh=0.03,eq=saturation=1.14:contrast=1.07[${id}w]`,
      `[${id}b]hue=s=0.34,colorbalance=rs=-0.05:bs=0.07:rm=-0.05:bm=0.06,eq=contrast=1.14:brightness=-0.035[${id}k]`,
      `${plate(ctx.width * 2, ctx.height, ctx.fps, `255*clip((${ctx.width}+(H/2-Y)*0.18-X)/${n(Math.max(2, ctx.px(26)))}+0.5,0,1)`)},${still(ctx)},crop=${ctx.width}:${ctx.height}:x='${ctx.width}*(1-${side})':y=0[${id}m]`,
      `[${id}k][${id}m]alphamerge[${id}l]`, `[${id}w][${id}l]overlay=0:0,format=yuv420p[${to}]`,
    ] };
  } },
  /** Auftauen (wieder da mit v7): Das Bild ist kalt und blass, nach jedem Kill kommt für einen Moment warmes Leben hinein. */
  thaw: { both: true, steady: true, draw: (ctx) => {
    const warm = `min(1,${ctx.hits.map((h) => `if(gte(t,${n(h.t + 0.26)}),min(1,(t-${n(h.t + 0.26)})/0.5)*exp(-0.9*max(0,t-${n(h.t + Math.max(h.slow, 1))})),0)`).join("+") || "0"})`;
    return { filters: [`eq=gamma_r='0.87+0.22*${warm}':gamma_g='0.97+0.04*${warm}':gamma_b='1.17-0.28*${warm}':saturation='0.5+0.62*${warm}':contrast=1.1:eval=frame`] };
  } },

  // Tempo -----------------------------------------------------------------------------------------------------------------
  /** Vorgriff: Der Blick auf den entscheidenden Moment ist blass und eng, damit man ihn als Vorschau versteht. */
  tease: { both: true, steady: true, draw: (ctx) => {
    if (!ctx.teases.length) return null;
    const on = ctx.teases.map(({ t, duration }) => `gte(t,${n(t)})*lt(t,${n(t + duration)})`).join("+");
    return { filters: [`hue=s=0.15:enable='${on}'`, `eq=contrast=1.25:enable='${on}'`, `vignette=angle=PI/3.4:enable='${on}'`], zoom: ctx.teases.map(({ t, duration }) => `if(lt(t,${n(t + duration)}),0.1+0.12*(t-${n(t)}),0)`) };
  } },
  /** Einzelbilder: In der Zeitlupe springt das Bild wie in einem Trickfilm. */
  steps: { draw: (ctx) => {
    const late = calm(ctx);
    return late.length ? { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]fps=7:round=up,eq=contrast=1.06[${id}s]`, `[${id}a][${id}s]overlay=0:0:enable='${inside(late)}',format=yuv420p[${to}]`,
    ] } : null;
  } },

  // Kamera und Tiefe ------------------------------------------------------------------------------------------------------
  /** Seitfahrt: Das Bild gleitet in der Zeitlupe langsam zur Seite, je Szene in die andere Richtung. */
  slide: { both: true, draw: (ctx) => {
    const late = calm(ctx, { after: 0.02, tail: 0.5 });
    return late.length ? { zoom: late.map(({ t, end }) => `if(between(t,${n(t)},${n(end)}),0.2*min(1,min((t-${n(t)})/0.35,(${n(end)}-t)/0.35)),0)`),
      x: late.map(({ t, end }, k) => `if(between(t,${n(t)},${n(end)}),${way(ctx.hits.findLast((h) => h.t <= t + 0.01), (ctx.index + k) % 2 ? -1 : 1) < 0 ? "-" : ""}0.095*min(1,min((t-${n(t)})/0.35,(${n(end)}-t)/0.35))*(2*(t-${n(t)})/${n(end - t)}-1),0)`) } : null;
  } },
  /** Enge, dann Weite: Das Bild zieht sich vor dem Schuss zusammen und öffnet sich danach langsam. */
  breathe: { both: true, draw: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 0.9) return null;
    const a = Math.max(0, top.t - 1.6);
    return { zoom: [`if(gte(t,${n(a)})*lt(t,${n(top.t - 0.05)}),0.3*(t-${n(a)})/${n(top.t - 0.05 - a)}*(t-${n(a)})/${n(top.t - 0.05 - a)},0)`, `if(gte(t,${n(top.t - 0.05)}),0.3*exp(-2.2*max(0,(t-${n(top.t + 0.15)}))),0)`] };
  } },
  /** Wölbung: Nach dem Schuss wölbt sich die Bildmitte nach vorn wie in einer Helmkamera und flacht wieder ab. */
  fisheye: { draw: (ctx) => {
    const late = calm(ctx, { after: 0.16, tail: 0.5, least: 0.5 });
    if (!late.length) return null;
    const levels = [0.07, 0.16, 0.27, 0.37, 0.44].map((k) => {
      // So weit muss das Bild herangeholt werden, damit am Rand nichts fehlt.
      let lo = 0.5, hi = 1;
      for (let i = 0; i < 30; i++) { const c = (lo + hi) / 2; if (c * (1 + k * c * c + 0.4 * k * c ** 4) < 1) lo = c; else hi = c; }
      return { k, zoom: 1.004 / lo };
    });
    const spans = late.flatMap(({ t, end }) => levels.flatMap(({ k, zoom }, i) => {
      const a = t + i * 0.04, b = i === levels.length - 1 ? end - 0.2 : a + 0.04, c = end - 0.2 + (levels.length - 2 - i) * 0.05;
      return [{ k, zoom, a, b }, ...(i < levels.length - 1 ? [{ k, zoom, a: c, b: c + 0.05 }] : [])];
    }));
    const on = ({ a, b }) => `gte(t,${n(a)})*lt(t,${n(b)})`;
    const zoom = `(1+${spans.map((s) => `${n(s.zoom - 1)}*${on(s)}`).join("+")})`;
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}b]${levels.map(({ k }) => `lenscorrection=k1=${n(k)}:k2=${n(k * 0.4)}:i=bilinear:enable='${spans.filter((s) => s.k === k).map(on).join("+")}'`).join(",")},scale=w='2*ceil(${ctx.width}*${zoom}/2)':h='2*ceil(${ctx.height}*${zoom}/2)':eval=frame:flags=bilinear[${id}c]`,
      `[${id}a][${id}c]overlay=x='(W-w)/2':y='(H-h)/2':eval=frame:enable='${inside(late)}',format=yuv420p[${to}]`,
    ] };
  } },
  /** Prisma: Am Rand bricht sich das Bild wie durch ein geschliffenes Glas vor der Linse, die Mitte bleibt klar. */
  prism: { draw: (ctx) => {
    const late = calm(ctx);
    const { width: w, height: h } = ctx;
    const ring = (from, to, id, zoom, turn, mix) => [
      `[${from}]scale=${even(w * zoom)}:${even(h * zoom)}:flags=bilinear,crop=${w}:${h}:(iw-ow)/2+${turn * ctx.px(26)}:(ih-oh)/2,chromashift=cbh=${turn * ctx.px(12)}:crh=${-turn * ctx.px(12)},eq=saturation=1.35[${id}v]`,
      `${plate(w, h, ctx.fps, `${mix}*clip((hypot((X-W/2)/W,(Y-H/2)/H)-0.17)/0.2,0,1)*clip(0.5${turn > 0 ? "+" : "-"}(X-W/2)/W*1.6,0,1)`)}[${id}w]`, `[${id}v][${id}w]alphamerge[${to}]`,
    ];
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split=3[${id}a][${id}b][${id}c]`, ...ring(`${id}b`, `${id}d`, `${id}e`, 1.13, 1, 165), ...ring(`${id}c`, `${id}f`, `${id}g`, 1.13, -1, 165),
      `[${id}a][${id}d]overlay=0:0[${id}x]`, `[${id}x][${id}f]overlay=0:0[${to}]`,
    ]) } : null;
  } },

  // Oberfläche ------------------------------------------------------------------------------------------------------------
  /** Skizzenbuch: Außen ist die Szene mit Bleistift auf Papier gezeichnet, um das Fadenkreuz bleibt sie echt. Jeder Kill malt sie ganz aus. */
  pencil: { steady: true, draw: (ctx) => {
    const wide = ctx.hits.map((h) => `if(gte(t,${n(h.t)}),${ease(`min(1,(t-${n(h.t)})/0.3)`)}*(1-${ease(`min(1,max(0,(t-${n(h.t + Math.max(h.slow, 0.5) + 0.1)})/0.5))`)}),0)`).join("+") || "0";
    return { graph: (from, to, id) => [
      `[${from}]split=3[${id}a][${id}b][${id}c]`, ...strokes(ctx, `${id}b`, `${id}p`, `${id}q`, 12),
      // Schattierung: dunkle Flächen behalten etwas Grafit.
      `[${id}c]scale=${even(ctx.width / 2)}:${even(ctx.height / 2)}:flags=bilinear,format=gray,lut=c0='clip(118+val*0.95,0,255)'[${id}s]`,
      `[${id}p]lut=c0='clip((val-150)*2.35,0,255)'[${id}r]`, `[${id}r][${id}s]blend=all_mode=multiply,scale=${ctx.width}:${ctx.height}:flags=bicubic,noise=c0s=7,format=gbrp,curves=r='0/0.15 1/0.965':g='0/0.14 1/0.94':b='0/0.17 1/0.88',format=yuv420p[${id}t]`,
      ...ragged(ctx, `${id}n`, `${id}o`, 211), `${plate(ctx.width, ctx.height, ctx.fps, "255*clip(hypot((X-W/2)/H*0.78,(Y-H/2)/H)/1.3,0,1)")}[${id}e]`,
      `[${id}o][${id}e]blend=all_mode=normal:all_opacity=0.16,${still(ctx)},eq=brightness='-0.3-0.75*min(1,${wide})':eval=frame,lut=c0='clip(val*9,0,255)'[${id}m]`,
      `[${id}t][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0,format=yuv420p[${to}]`,
    ] };
  } },
  /** Neonkanten: In der Zeitlupe leuchten nur die Umrisse, links violett und rechts türkis, der Rest sinkt ins Dunkle. */
  neonline: { draw: (ctx) => {
    const late = calm(ctx);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}a]eq=brightness=-0.14:contrast=0.9:saturation=0.5,format=gbrp[${id}c]`,
      ...strokes(ctx, `${id}b`, `${id}d`, `${id}e`, 7), `[${id}d]lut=c0='clip((244-val)*3.4,0,255)',split[${id}f][${id}g]`, `[${id}g]gblur=sigma=${ctx.px(9)},lut=c0='clip(val*2.2,0,255)'[${id}h]`,
      `[${id}f][${id}h]blend=all_mode=screen,scale=${ctx.width}:${ctx.height}:flags=bicubic,format=gbrp[${id}i]`,
      `color=c=black:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gbrp,geq=r='225+30*clip(X/W*1.6-0.3,0,1)':g='95+105*clip(X/W*1.6-0.3,0,1)':b='255-200*clip(X/W*1.6-0.3,0,1)'[${id}k]`,
      `[${id}i][${id}k]blend=all_mode=multiply[${id}j]`, `[${id}c][${id}j]blend=all_mode=screen,format=yuv420p[${to}]`,
    ]) } : null;
  } },
  /** Zielerfassung: Eine Lichtlinie fährt nach dem Schuss durchs Bild, dahinter steht die Szene als leuchtender Bauplan. Vor dem nächsten Schuss fährt sie zurück. */
  scan: { draw: (ctx) => {
    const late = calm(ctx, { tail: 0.9, least: 0.9 }), locks = lockOn(ctx);
    if (!late.length) return locks.length ? { graph: chain(locks) } : null;
    const { width: w, height: h } = ctx, strip = even(ctx.px(90));
    const edge = `(${late.map(({ t, end }) => `if(between(t,${n(t)},${n(end)}),${ease(`min(1,min((t-${n(t)})/0.42,(${n(end)}-t)/0.36))`)},0)`).join("+")})`;
    return { graph: chain([...locks, (from, to, id) => [
      `[${from}]split=3[${id}a][${id}b][${id}c]`, ...strokes(ctx, `${id}b`, `${id}d`, `${id}e`, 7),
      `[${id}d]lut=c0='clip((240-val)*2.6,0,255)',split[${id}f][${id}g]`, `[${id}g]gblur=sigma=${ctx.px(7)}[${id}h]`,
      `[${id}f][${id}h]blend=all_mode=screen,scale=${w}:${h}:flags=bicubic,${paintIn([1, 0.82, 0.46])}[${id}i]`,
      `[${id}c]format=gray,format=gbrp,curves=r='0/0.035 1/0.4':g='0/0.03 1/0.35':b='0/0.04 1/0.32',drawgrid=w=${ctx.px(60)}:h=${ctx.px(60)}:t=1:c=0xffd68a@0.08,format=gbrp[${id}j]`, `[${id}j][${id}i]blend=all_mode=screen,format=yuv420p[${id}k]`,
      `${plate(w, h, ctx.fps, "255*(1-Y/H)")},${still(ctx)},eq=brightness='${edge}-1':eval=frame,lut=c0='clip(val*40,0,255)'[${id}m]`,
      `[${id}k][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0:enable='${inside(late)}'[${id}o]`,
      `${plate(w, strip, ctx.fps, `255*min(1,exp(-pow((Y-H/2)/${n(ctx.px(2.2))},2))+0.5*exp(-pow((Y-H/2)/(H*0.17),2)))`)}[${id}q]`, `color=c=0xffe6b0:s=${w}x${strip}:r=${ctx.fps}:d=1,trim=end_frame=1[${id}r]`, `[${id}r][${id}q]alphamerge[${id}s]`,
      `[${id}o][${id}s]overlay=x=0:y='${h}*${edge}-h/2':eval=frame:enable='gt(${edge},0.002)*lt(${edge},0.998)',format=yuv420p[${to}]`,
    ]]) };
  } },

  // Geteilte Bilder -------------------------------------------------------------------------------------------------------
  /** Spiegelsaal: Die Bildmitte steht in drei Spiegeln nebeneinander, die Kanten gehen nahtlos ineinander über. Die Kamera fährt langsam heran. */
  mirror: { draw: (ctx) => {
    const late = calm(ctx), { width: w, height: h } = ctx, part = even(w / 3);
    return late.length ? {
      zoom: late.map(({ t, end }) => `if(between(t,${n(t)},${n(end)}),0.14*(t-${n(t)})/${n(end - t)},0)`),
      graph: twin(ctx, late, (from, to, id) => [
        `[${from}]crop=${part}:${h}:${even(w / 3)}:0,split=3[${id}a][${id}b][${id}c]`, `[${id}b]hflip[${id}d]`, `[${id}c]hflip[${id}e]`, `[${id}d][${id}a][${id}e]hstack=inputs=3,scale=${w}:${h},setsar=1,format=yuv420p[${id}f]`,
        ...shade(ctx, `${id}f`, to, `${id}g`, "0*st(0,abs(X/W-0.5))+255*(1-0.3*exp(-pow((ld(0)-1/6)/0.007,2)))*(1-0.5*clip((ld(0)-1/6)*3,0,1))"),
      ], { rise: 0.05, fall: 0.05 }),
    } : null;
  } },
  /** Kontrollraum: Das Bild fährt zurück und wird zum mittleren Monitor einer ganzen Wand, auf der andere Ausschnitte derselben Szene laufen. */
  wall: { draw: (ctx) => {
    const late = calm(ctx, { tail: 0.7, least: 0.8 });
    if (!late.length) return null;
    const { width: w, height: h, px } = ctx, gap = 2 * px(8), tw = even(w * 0.5), th = even(h * 0.5), mw = tw - gap, mh = th - gap;
    const p = `(${swellIn(late, 0.42, 0.34)})`, on = inside(late), line = Math.max(3, px(4));
    // Andere Kameras: [Breite des Ausschnitts, links, oben] als Anteile.
    const feeds = [[0.42, 0.29, 0.3, 4], [0.6, 0, 0.16, 9], [0.6, 0.4, 0.2, 14], [1, 0, 0, 7]];
    const grid = [1, 0, 2, 3, null, 0, 2, 3, 1];
    const uses = feeds.map((_, k) => grid.flatMap((g, i) => (g === k ? [i] : [])));
    return { graph: (from, to, id) => [
      `[${from}]split=3[${id}o][${id}a][${id}b]`, `[${id}b]scale=${even(w * 0.75)}:${even(h * 0.75)}:flags=fast_bilinear,split=${feeds.length}${feeds.map((_, k) => `[${id}i${k}]`).join("")}`,
      ...feeds.map(([size, x, y, late], k) => `[${id}i${k}]tpad=start=${late}:start_mode=clone,crop=iw*${size}:ih*${size}:iw*${x}:ih*${y},scale=${mw}:${mh}:flags=bilinear,setsar=1,pad=${tw}:${th}:${gap / 2}:${gap / 2}:color=0x020305${uses[k].length > 1 ? `,split=${uses[k].length}` : ""}${uses[k].map((i) => `[${id}c${i}]`).join("")}`),
      `color=c=0x020305:s=${tw}x${th}:r=${ctx.fps}:d=${n(ctx.duration + 1)},format=yuv420p[${id}c4]`,
      ...[0, 1, 2].map((r) => `${[0, 1, 2].map((c) => `[${id}c${r * 3 + c}]`).join("")}hstack=inputs=3[${id}r${r}]`), `[${id}r0][${id}r1][${id}r2]vstack=inputs=3,crop=${w}:${h},${under(ctx, "cctv", `${id}t`)},drawgrid=w=0:h=${line}:t=1:c=black@0.3[${id}w]`,
      ...shade(ctx, `${id}w`, `${id}v`, `${id}s`, "255*(1-0.5*clip(hypot((X-W/2)/W,(Y-H/2)/H)/0.72,0,1))"),
      `[${id}a]scale=w='2*round(${w}*(1-${n(1 - mw / w)}*${p})/2)':h='2*round(${h}*(1-${n(1 - mh / h)}*${p})/2)':eval=frame:flags=bilinear[${id}m]`,
      `[${id}v][${id}m]overlay=x='(W-w)/2':y='(H-h)/2':eval=frame:shortest=1[${id}f]`, `[${id}o][${id}f]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
    ] };
  } },
  /** Zeitscheiben: Nach dem Schuss schießen fünf Bildstreifen abwechselnd nach oben und unten auseinander und rasten wieder ein. */
  slices: { draw: (ctx) => {
    // Nur nach dem wichtigsten Kill und erst, wenn der Gegner gefallen ist.
    const top = peak(ctx), late = calm(ctx, { after: 0.65, tail: 0.5 }).filter(({ t }) => top && t > top.t).slice(0, 1), count = 5, { width: w, height: h } = ctx;
    const at = (k) => even((w * k) / count);
    const kick = (k) => late.map(({ t }) => `if(gte(t,${n(t + k * 0.025)})*lt(t,${n(t + 1.1)}),((t-${n(t + k * 0.025)})/0.07)*exp(1-(t-${n(t + k * 0.025)})/0.07),0)`).join("+");
    const on = late.map(({ t }) => `between(t,${n(t)},${n(t + 1)})`).join("+");
    return late.length ? { graph: (from, to, id) => [
      `[${from}]split=4[${id}a][${id}b][${id}c][${id}d]`, `[${id}b]vflip[${id}e]`, `[${id}d]vflip[${id}f]`, `[${id}e][${id}c][${id}f]vstack=inputs=3,split=${count}${Array.from({ length: count }, (_, k) => `[${id}i${k}]`).join("")}`,
      ...Array.from({ length: count }, (_, k) => `[${id}i${k}]crop=${at(k + 1) - at(k)}:${h}:${at(k)}:'${h}${k % 2 ? "+" : "-"}${n(h * (0.2 - 0.02 * Math.abs(k - 2)))}*min(1,${kick(k)})'[${id}o${k}]`),
      `${Array.from({ length: count }, (_, k) => `[${id}o${k}]`).join("")}hstack=inputs=${count}[${id}g]`, `[${id}a][${id}g]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
    ] } : null;
  } },
  /** Bild im Bild (wieder da mit v7): In der Zeitlupe steht die Szene in sich selbst, jede innere Fassung ist etwas später dran. */
  echo: { both: true, draw: (ctx) => {
    const late = calm(ctx), line = Math.max(2, ctx.px(5)), scales = [0.76, 0.56, 0.4];
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split=4[${id}o][${id}i0][${id}i1][${id}i2]`, `[${id}o]eq=brightness=-0.16:saturation=0.7:enable='${inside(late)}'[${id}s0]`,
      ...scales.flatMap((s, k) => [
        `[${id}i${k}]tpad=start=${Math.round(ctx.fps * 0.07 * (k + 1))}:start_mode=clone,scale=${even(ctx.width * s)}:${even(ctx.height * s)}:flags=bilinear,setsar=1,drawbox=x=0:y=0:w=iw:h=ih:t=${line}:c=0x08060c[${id}o${k}]`,
        `[${id}s${k}][${id}o${k}]overlay=(W-w)/2:(H-h)/2:shortest=1[${k === 2 ? to : `${id}s${k + 1}`}]`,
      ]),
    ], { rise: 0.12, fall: 0.15 }) } : null;
  } },
  /** Schwebende Leinwand (wieder da mit v7): In der Zeitlupe löst sich das Bild, schwebt schräg im Raum und dreht sich langsam vorbei. */
  panel: { both: true, draw: (ctx) => {
    const late = calm(ctx, { tail: 0.7 });
    if (!late.length) return null;
    const { width: w, height: h } = ctx, edge = 4, iw = even(w * 0.82), ih = even(h * 0.82);
    const turn = `(0.12*(${late.map(({ t, end }) => `if(between(on/${ctx.fps},${n(t)},${n(end)}),1-2*(on/${ctx.fps}-${n(t)})/${n(end - t)},0)`).join("+")}))`;
    const l = `max(0,${turn})`, r = `max(0,-${turn})`;
    return { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}a]gblur=sigma=${ctx.px(34)}:enable='${inside(late)}',eq=brightness=-0.24:saturation=0.6[${id}c]`,
      `[${id}b]scale=${iw}:${ih}:flags=bilinear,setsar=1,format=yuva420p,pad=${iw + 2 * edge}:${ih + 2 * edge}:${edge}:${edge}:color=black@0,` +
        `perspective=x0='W*${l}*0.35':y0='H*${l}':x1='W-W*${r}*0.35':y1='H*${r}':x2='W*${l}*0.35':y2='H-H*${l}':x3='W-W*${r}*0.35':y3='H-H*${r}':sense=destination:eval=frame,split[${id}d][${id}e]`,
      // Weicher Schatten unter der Leinwand, damit sie wirklich schwebt.
      `[${id}e]lutyuv=y=16:u=128:v=128:a=val*0.75,scale=${even(w / 4)}:${even(h / 4)}:flags=bilinear,gblur=sigma=${n(Math.max(1, ctx.px(26) / 4))}:planes=8,scale=${iw + 2 * edge}:${ih + 2 * edge}:flags=bilinear[${id}f]`,
      `[${id}c][${id}f]overlay=(W-w)/2+${ctx.px(16)}:(H-h)/2+${ctx.px(26)}[${id}g]`, `[${id}g][${id}d]overlay=(W-w)/2:(H-h)/2[${to}]`,
    ], { rise: 0.14, fall: 0.18 }) };
  } },
  /** Erinnerungsfoto: Das Standbild nach dem Kill liegt als Abzug schief auf der unscharfen Szene. */
  photo: { draw: (ctx) => {
    if (!ctx.holds.length) return null;
    const on = ctx.holds.map(({ t, duration }) => `gte(t,${n(t)})*lt(t,${n(t + duration)})`).join("+");
    const iw = even(ctx.width * 0.66), ih = even(ctx.height * 0.66), line = ctx.px(22);
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}a]gblur=sigma=${ctx.px(24)}:enable='${on}',eq=brightness=-0.16:saturation=0.6:enable='${on}'[${id}c]`,
      `[${id}b]crop=iw*0.84:ih*0.84,scale=${iw}:${ih},setsar=1,eq=contrast=1.08:saturation=0.9:gamma_r=1.05:gamma_b=0.94,pad=${iw + 2 * line}:${ih + line * 4}:${line}:${line}:color=0xf4efe4,format=yuva420p,rotate=a=-0.055:ow='rotw(0.055)':oh='roth(0.055)':c=none[${id}d]`,
      `[${id}c][${id}d]overlay=(W-w)/2:(H-h)/2:enable='${on}',format=yuv420p[${to}]`,
    ] };
  } },

  // Stimmung in der Luft --------------------------------------------------------------------------------------------------
  /** Glut: Funken steigen auf, nah und unscharf, weit und klein. Der Raum wird aschgrau, nur die Glut bleibt warm. */
  embers: { both: true, draw: drift([
    { cell: 96, share: 0.6, size: [0.035, 0.075], soft: 0.6, seed: 31, colour: "0xffb04a", move: [0.03, -0.2], streak: [1.5, 0.6] },
    { cell: 210, share: 0.7, size: [0.03, 0.06], soft: 0.5, seed: 47, colour: "0xff7a1f", move: [-0.05, -0.36], streak: [1.7, 0.5] },
    { cell: 380, share: 0.5, size: [0.06, 0.11], soft: 1, seed: 91, colour: "0xff6a1a", level: 0.7, move: [0.07, -0.55] },
  ], { base: "ash" }) },
  /** Schnee: Flocken in drei Tiefen, die nahen groß und unscharf. Das Licht wird kalt. */
  snow: { both: true, draw: drift([
    { cell: 64, share: 0.5, size: [0.05, 0.1], soft: 0.8, seed: 53, colour: "white", level: 0.75, move: [0.02, 0.1] },
    { cell: 150, share: 0.5, size: [0.05, 0.1], soft: 0.9, seed: 61, colour: "white", level: 0.9, move: [-0.05, 0.24] },
    { cell: 400, share: 0.5, size: [0.07, 0.13], soft: 1, seed: 97, colour: "0xeef4ff", level: 0.5, move: [-0.12, 0.5] },
  ], { base: "frost" }) },
  /** Regennacht: Feine Fäden fallen schräg, der Raum schimmert petrolblau wie nasser Asphalt. */
  rain: { both: true, draw: drift([
    { cell: 120, share: 0.75, size: [0.3, 0.46], soft: 0.9, seed: 71, low: 0.25, colour: "0xb9cdff", level: 0.7, move: [-0.12, 2.3], streak: [24, 1] },
    { cell: 250, share: 0.75, size: [0.32, 0.5], soft: 0.9, seed: 83, low: 0.3, colour: "0xdfe8ff", level: 0.85, move: [-0.2, 3.6], streak: [36, 1] },
  ], { base: "wet" }) },
  /** Nebel: Dunst zieht flach über den Boden, das Bild wird silbern wie ein alter Schwarzweißfilm. */
  haze: { both: true, draw: (ctx) => ({ graph: chain([look(ctx, "silver"), (from, to, id) => [
    ...clouds(ctx, `${id}k`, `${id}n`, 131, [4, 9], 0.3),
    // Mit seinem Spiegelbild daneben läuft der Dunst ohne Naht durch.
    `[${id}n]gblur=sigma=${ctx.px(24)},lut=c0='clip((val-70)*1.25,0,150)',split[${id}o][${id}p]`, `[${id}p]hflip[${id}q]`,
    `[${id}o][${id}q]hstack,${still(ctx)},scroll=h=${n(0.025 / ctx.fps)},crop=iw/2:ih:0:0[${id}w]`,
    `${plate(ctx.width, ctx.height, ctx.fps, "235*clip((Y/H-0.36)/0.5,0,1)")},${still(ctx)}[${id}v]`,
    `[${id}w][${id}v]blend=all_mode=multiply,${dim(quiet(ctx))},format=gray[${id}m]`,
    `color=c=0xbcc2c8:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}c]`, `[${id}c][${id}m]alphamerge[${id}l]`, `[${from}][${id}l]overlay=0:0,format=yuv420p[${to}]`,
  ]]) }) },
  /** Lichtleck: Warmes Licht wandert vom Rand ins Bild, wie auf altem Film. */
  leak: { both: true, draw: (ctx) => ({ graph: chain([look(ctx, "ember"), (from, to, id) => [
    `color=c=black:s=${even(ctx.width / 4) * 2}x${even(ctx.height / 4)}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gbrp,geq=` +
      ["r", "g", "b"].map((c, k) => `${c}='${[255, 128, 46][k]}*exp(-pow((X/W-0.13)/0.08,2)-pow((Y/H-0.3)/0.5,2))+${[235, 40, 62][k]}*exp(-pow((X/W-0.62)/0.07,2)-pow((Y/H-0.85)/0.55,2))'`).join(":") + `,${still(ctx)},scroll=h=${n(0.13 / ctx.fps)},crop=iw/2:ih:0:0,eq=brightness='-0.9*${quiet(ctx)}':saturation='1-${quiet(ctx)}':eval=frame,scale=${ctx.width}:${ctx.height},format=gbrp[${id}l]`,
    `[${from}]format=gbrp[${id}a]`, `[${id}a][${id}l]blend=all_mode=screen:all_opacity=0.72:shortest=1,format=yuv420p[${to}]`,
  ]]) }) },
  /** Sonnenstrahlen: Schräge Lichtbahnen fallen von oben durch die Szene. */
  rays: { both: true, draw: (ctx) => ({ graph: chain([look(ctx, "sun"), (from, to, id) => cover(ctx, from, to, id,
    `${plate(even(ctx.width / 2), even(ctx.height / 2), ctx.fps, "0*st(0,atan2(X+W*0.15,Y+H*0.5))+150*clip(0.5+0.34*sin(ld(0)*23)+0.3*sin(ld(0)*41+1)+0.2*sin(ld(0)*67+2),0,1)*clip(1.15-hypot(X/W,Y/H)*0.85,0,1)")},scale=${ctx.width}:${ctx.height},${still(ctx)},${dim(`max(0.16+0.16*sin(t*0.8),${quiet(ctx)})`)}`, "0xffe3ad")]) }) },

  // Der entscheidende Kill ------------------------------------------------------------------------------------------------
  /** Stille vor dem Schuss: Der Ton wird dumpf und leise, der Schuss selbst kommt in voller Stärke. */
  silence: { draw: () => null, audio: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 1) return null;
    const other = ctx.hits.filter((h) => h.t < top.t - 0.01).at(-1);
    const b = top.t - 0.17, a = Math.max(0, top.t - 1.9, (other?.t ?? -9) + 0.45);
    if (b - a < 0.4) return null;
    const on = `if(between(t,${n(a)},${n(b)}),min(1,min((t-${n(a)})/0.25,(${n(b)}-t)/0.03)),0)`;
    return (from, to, id) => [`[${from}]asetnsamples=240,asplit[${id}a][${id}b]`, `[${id}a]volume='1-${on}':eval=frame[${id}c]`, `[${id}b]lowpass=f=320:p=2,lowpass=f=320:p=2,volume='0.7*${on}':eval=frame[${id}d]`, `[${id}c][${id}d]amix=inputs=2:duration=first:normalize=0[${to}]`];
  } },
  /** Herzschlag: Vor dem letzten Kill pumpt das Bild im Doppelschlag, der Rand wird mit jedem Schlag dunkler. Kurz vor dem Schuss setzt das Herz aus. */
  heart: { steady: true, both: true, draw: (ctx) => {
    const beats = pulse(ctx);
    if (!beats.length) return null;
    const top = peak(ctx), a = beats[0] - 0.4, b = top.t - 0.3;
    // Mit wenig Leben wird das Bild blass; die Farbe kommt nach dem Kill zurück.
    const weak = ctx.hp?.filter((mark) => mark.t < top.t) ?? [], drop = (value) => n(0.75 * Math.max(0, 1 - value / 60));
    const pale = weak.some((mark) => mark.value < 60) ? weak.reduceRight((rest, mark, i) => `if(lt(t,${n(weak[i + 1]?.t ?? top.t)}),${i ? drop(weak[i - 1].value) : 0}+(${drop(mark.value)}-${i ? drop(weak[i - 1].value) : 0})*min(1,max(0,(t-${n(mark.t)})/0.25)),${rest})`, `${drop(weak.at(-1).value)}*exp(-2*(t-${n(top.t)}))`) : null;
    const bump = (t, v) => `if(gte(t,${n(t)})*lt(t,${n(t + 0.6)}),${n(v)}*min(1,(t-${n(t)})/0.045)*exp(-10*max(0,(t-${n(t + 0.045)}))),0)`;
    const beat = beats.flatMap((t) => [bump(t, 1), bump(t + 0.17, 0.6)]).join("+");
    const close = `if(lt(t,${n(top.t + 0.2)}),${ease(`min(1,max(0,(t-${n(a)})/${n(b - a)}))`)},exp(-2.4*(t-${n(top.t + 0.2)})))`;
    return { ...(pale ? { filters: [`hue=s='1-${pale}'`] } : {}), zoom: beats.flatMap((t) => [bump(t, 0.065), bump(t + 0.17, 0.04)]),
      graph: (from, to, id) => cover(ctx, from, to, id, `${plate(ctx.width, ctx.height, ctx.fps, "255*clip((hypot((X-W/2)/W,(Y-H/2)/H)-0.16)/0.44,0,1)")},${still(ctx)},${dim(`1-min(1,0.8*(${close})+0.55*min(1,${beat}))`)},lut=c0='clip(val*1.25,0,250)'`, "0x0c0104", `gte(t,${n(Math.max(0, a))})`) };
  }, audio: (ctx) => {
    const beats = pulse(ctx);
    if (!beats.length) return null;
    // Zwei dumpfe Schläge, im Rechner erzeugt: tiefer Ton, der schnell fällt und verklingt.
    const thump = (t, v) => `${n(v)}*gte(t,${n(t)})*lt(t,${n(t + 0.4)})*sin(2*PI*(46*(t-${n(t)})+1.5*(1-exp(-22*(t-${n(t)})))))*exp(-13*(t-${n(t)}))*min(1,(t-${n(t)})/0.004)`;
    const all = beats.flatMap((t, k) => { const v = 0.55 + (0.35 * (k + 1)) / beats.length; return [thump(t, v), thump(t + 0.17, v * 0.7)]; }).join("+");
    return (from, to, id) => [`aevalsrc='${all}':s=48000:d=${n(Math.min(ctx.duration, beats.at(-1) + 0.8))},aformat=channel_layouts=stereo[${id}a]`, `[${from}][${id}a]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=false[${to}]`];
  } },
  /** Engpass: Vor dem letzten Kill wird es von beiden Seiten dunkel, nur ein Lichtspalt in der Mitte bleibt. Danach reißt das Bild wieder auf. */
  narrow: { steady: true, draw: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 1) return null;
    const a = since(ctx, top, 2.1), b = top.t - 0.35, c = top.t + 0.25;
    const open = `if(lt(t,${n(c)}),1.02-0.56*${ease(`min(1,max(0,(t-${n(a)})/${n(b - a)}))`)},0.46+0.56*${ease(`min(1,(t-${n(c)})/0.7)`)})`;
    return { graph: (from, to, id) => cover(ctx, from, to, id, `${plate(ctx.width, ctx.height, ctx.fps, "255*abs(2*X/W-1)")},${still(ctx)},eq=brightness='-min(1,${open})':eval=frame,lut=c0='clip(val*3.1,0,226)'`, "0x04040a", `between(t,${n(a)},${n(c + 0.75)})`) };
  } },
  /** Nachhall: Der letzte Schuss klingt wie in einer großen Halle aus. */
  hall: { draw: () => null, audio: (ctx) => {
    const top = peak(ctx);
    if (!top || ctx.duration - top.t < 0.8) return null;
    const a = Math.max(0, top.t - 0.14), wait = 0.16;
    return (from, to, id) => [`[${from}]asplit[${id}a][${id}b]`,
      `[${id}b]atrim=start=${n(a)}:end=${n(a + 0.34)},asetpts=PTS-STARTPTS,afade=t=out:st=0.2:d=0.14,apad=pad_dur=2.6,aecho=0.8:0.9:61|113|181|257|347|449|563:0.8|0.72|0.64|0.56|0.5|0.44|0.38,aecho=0.8:0.9:310|590|890|1230|1610:0.7|0.55|0.42|0.3|0.2,highpass=f=120,lowpass=f=3000,volume=0.7,afade=t=out:st=0.8:d=2.1,adelay=${Math.round((a + wait) * 48000)}S:all=1[${id}c]`,
      `[${id}a][${id}c]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=false[${to}]`];
  } },
  /** Tintenrand: Dunkle Tinte steht am Bildrand, kriecht vor dem entscheidenden Kill herein und zieht sich danach zurück. */
  inkrim: { steady: true, draw: (ctx) => {
    const top = peak(ctx), a = Math.max(0, (top?.t ?? 0) - 2), b = (top?.t ?? 0) - 0.3, c = (top?.t ?? 0) + 0.25;
    const open = top && top.t > 0.9 ? `(0.56+0.012*sin(t*1.7)-0.15*if(lt(t,${n(c)}),${ease(`min(1,max(0,(t-${n(a)})/${n(b - a)}))`)},exp(-2.2*(t-${n(c)}))))` : "(0.56+0.012*sin(t*1.7))";
    return { graph: (from, to, id) => [
      ...ragged(ctx, `${id}n`, `${id}o`, 233), `${plate(ctx.width, ctx.height, ctx.fps, "255*clip(hypot((X-W/2)/W,(Y-H/2)/H*0.92)/0.9,0,1)")}[${id}e]`,
      `[${id}o][${id}e]blend=all_mode=normal:all_opacity=0.3,${still(ctx)},eq=brightness='-${open}':eval=frame,lut=c0='clip(val*11,0,246)'[${id}m]`,
      `color=c=0x07060a:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}c]`, `[${id}c][${id}m]alphamerge[${id}l]`, `[${from}][${id}l]overlay=0:0,format=yuv420p[${to}]`,
    ] };
  } },

  // Bildschirm ------------------------------------------------------------------------------------------------------------
  /** Kamerasucher (wieder da mit v7): Ecken, feine Drittellinien und ein roter Aufnahmepunkt, als liefe eine Kamera mit. */
  finder: { draw: (ctx) => {
    const { width: w, height: h, px } = ctx, t = Math.max(2, px(3)), l = px(70), x0 = Math.round(w * 0.2), x1 = Math.round(w * 0.8), y0 = Math.round(h * 0.17), y1 = Math.round(h * 0.8);
    const box = (x, y, a, b, c, on = "") => `drawbox=x=${x}:y=${y}:w=${a}:h=${b}:c=${c}:t=fill${on ? `:enable='${on}'` : ""}`;
    return { filters: [
      ...[[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].flatMap(([x, y, a, b]) => [box(a > 0 ? x : x - l, b > 0 ? y : y - t, l, t, "white@0.85"), box(a > 0 ? x : x - t, b > 0 ? y : y - l, t, l, "white@0.85")]),
      ...[1, 2].flatMap((k) => [box(Math.round(x0 + ((x1 - x0) * k) / 3), y0, Math.max(1, px(1)), y1 - y0, "white@0.22"), box(x0, Math.round(y0 + ((y1 - y0) * k) / 3), x1 - x0, Math.max(1, px(1)), "white@0.22")]),
      box(x0 + px(24), y0 + px(24), px(20), px(20), "0xe3122c", "lt(mod(t,1),0.55)"),
    ] };
  } },
  /** Röhrenbild: Die ganze Szene läuft auf einem alten Fernseher, mit gewölbtem Glas, runden Ecken, Zeilen und auslaufenden Farben. */
  crt: { both: true, steady: true, draw: (ctx) => {
    const p = Math.max(2, ctx.px(4)), { width: w, height: h } = ctx;
    return { graph: (from, to, id) => [
      `[${from}]${ctx.toned ? "" : `${toneChain("tube", `${id}q`, ctx)},`}lenscorrection=k1=0.1:k2=0.04:i=bilinear,crop=${even(w / 1.1)}:${even(h / 1.1)},scale=${w}:${h},setsar=1,chromashift=cbh=${ctx.px(4)}:crh=${-ctx.px(3)},gblur=sigma=${ctx.px(7)}:sigmaV=0.4:planes=6,eq=contrast=1.05:brightness=0.035:saturation=1.1[${id}a]`,
      // Ein heller Streifen wandert langsam nach unten, wie beim Abfilmen eines Bildschirms.
      `${plate(w, h, ctx.fps, "26*exp(-pow((Y/H-0.5)/0.1,2))")},${still(ctx)},scroll=v=${n(0.32 / ctx.fps)},format=yuv420p[${id}b]`, `[${id}a][${id}b]blend=c0_mode=addition:c1_mode=normal:c2_mode=normal:shortest=1[${id}c]`,
      ...shade(ctx, `${id}c`, to, `${id}d`, `0*st(0,abs(2*X/W-1))+0*st(1,abs(2*Y/H-1))+255*(1-0.2*lt(mod(Y,${p}),${n(p / 2)}))*(1-0.3*pow(hypot(ld(0),ld(1))/1.42,2))*clip((1.0-pow(ld(0),14)-pow(ld(1),14)*0.97)/0.12,0,1)`),
    ] };
  } },

  // Übergänge -------------------------------------------------------------------------------------------------------------
  /** Irisblende: Ein weicher Lichtkreis geht um das Fadenkreuz auf, wie am Anfang alter Filme, und zieht dabei leicht heran. */
  iris: { both: true, draw: (ctx) => { const out = wipe(ctx, single(ctx, "255*clip(hypot((X-W/2)/H,(Y-H/2)/H)/hypot(W/H/2,0.5),0,1)"), "black", { hard: 6 }); return out && { ...out, zoom: gate(ctx).open ? ["0.16*exp(-9*t)"] : [] }; } },
  /** Aus dem Schatten: Zuerst glimmen nur die hellsten Stellen, dann wächst die Szene aus dem Schwarz. Am Ende versinkt sie so wieder. */
  shade: { both: true, draw: (ctx) => { const { on } = gate(ctx, { stretch: 1 }); return on ? { graph: (from, to, id) => [
    `[${from}]split[${id}a][${id}b]`,
    ...mask(ctx, (i, o) => [`[${id}b]scale=${even(ctx.width / 4)}:${even(ctx.height / 4)}:flags=bilinear,format=gray,gblur=sigma=${n(Math.max(1, ctx.px(3)))},negate[${o}]`], 3)(0, `${id}y`, `${id}w`).map((part) => part.replace(`${still(ctx)},`, "")),
    `[${id}w]scale=${ctx.width}:${ctx.height}:flags=bilinear[${id}m]`, `${sheet(ctx, "black")}[${id}c]`, `[${id}c][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
  ] } : null; } },
  /** Röhre: Das Bild geht wie ein alter Fernseher aus einer hellen Linie auf und fällt am Ende zusammen. */
  tube: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*pow(abs(Y/H-0.5)*2,0.6)"), "black", { hard: 30, rims: [[0.05, "0x8fa8ff@0.5"], [0.022, "0xf2f0ff"]] }) },
  /** Tinte: Dunkle Tinte läuft vom Rand her auseinander und gibt das Bild frei. */
  ink: { both: true, draw: (ctx) => wipe(ctx, (id, to) => [...ragged(ctx, `${id}k`, `${id}z`, 151), `${plate(ctx.width, ctx.height, ctx.fps, "255*clip(hypot((X-W/2)/W,(Y-H/2)/H)*1.45,0,1)")}[${id}q]`, `[${id}z][${id}q]blend=all_mode=normal:all_opacity=0.55,lut=c0='clip((val-50)*1.5,0,255)'[${to}]`], "0x07060a", { hard: 14 }) },
  /** Filmbrand: Ein glühender Rand frisst sich durchs Bild: erst Ruß, dann Glut, dann eine helle Kante. */
  burn: { both: true, draw: (ctx) => wipe(ctx, (id, to) => [...clouds(ctx, `${id}k`, `${id}z`, 167, [4, 11], 0.24), `${plate(ctx.width, ctx.height, ctx.fps, "255*clip(hypot((X-W*0.34)/W,(Y-H*0.62)/H)*1.15,0,1)")}[${id}q]`, `[${id}z][${id}q]blend=all_mode=normal:all_opacity=0.3[${to}]`], "0x050201",
    { hard: 9, rims: [[0.16, "0x3a0f02@0.55"], [0.11, "0x9c2c05@0.9"], [0.07, "0xf2640e"], [0.035, "0xffd489"]] }) },
  /** Bildaufbau: Die Szene baut sich aus groben Blöcken auf, die nacheinander scharf werden, wie ein Signal, das gerade steht. */
  tiles: { both: true, draw: (ctx) => { const { on } = gate(ctx), c = even(ctx.height / 12), rows = Math.ceil(ctx.height / c), cols = Math.ceil(ctx.width / c);
    const order = single(ctx, `255*(0.8*${hash(`floor(X/${c})`, `floor(Y/${c})`, 179)}+0.2*floor(Y/${c})/${rows})`);
    return on ? { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]scale=${cols}:${rows}:flags=area,eq=contrast=1.15:saturation=0.6,scale=${cols * c}:${rows * c}:flags=neighbor,crop=${ctx.width}:${ctx.height}:0:0,format=yuv420p[${id}p]`,
      ...mask(ctx, order, 30)(0, `${id}s`, `${id}m`), `[${id}p][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0:enable='${on}'[${id}o]`,
      ...mask(ctx, order, 30)(0.34, `${id}t`, `${id}n`), `${sheet(ctx, "0x05070a")}[${id}c]`, `[${id}c][${id}n]alphamerge[${id}k]`, `[${id}o][${id}k]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
    ] } : null; } },
  /** Bildlauf: Das Bild rollt wie bei einem springenden Projektor durch und fängt sich. */
  slip: { both: true, draw: (ctx) => { const { open, close, end, on } = gate(ctx, { stretch: 1.15 });
    if (!on) return null;
    const gap = even(ctx.height / 14), run = ctx.height + gap;
    const roll = [open && `if(lt(t,${n(open)}),2*pow(1-t/${n(open)},2.6),0)`, close && `if(gt(t,${n(end - close)}),2*pow((t-${n(end - close)})/${n(close)},2.6),0)`].filter(Boolean).join("+");
    const soft = stairs(ctx, [30, 20, 11, 5], (v) => `gblur=sigma=0.1:sigmaV=${ctx.px(v)}`, { stretch: 0.8 }).join(",");
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]${soft},pad=iw:ih+${gap}:0:0:0x060403,split[${id}c][${id}d]`, `[${id}c][${id}d]vstack,crop=${ctx.width}:${ctx.height}:0:'mod(${run}*(${roll}),${run})'[${id}e]`,
      `[${id}a][${id}e]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
    ] }; } },
  /** Zeichnung: Die Szene beginnt als Bleistiftskizze auf Papier und wird Wirklichkeit. */
  sketch: { both: true, draw: (ctx) => {
    const { open } = gate(ctx, { stretch: 2.1 });
    const o = Math.min(open, (ctx.hits[0]?.t ?? Infinity) - BEFORE);
    return o > 0.2 ? { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]trim=duration=${n(o + 0.1)}[${id}c]`, ...strokes(ctx, `${id}c`, `${id}d`, `${id}e`, 12),
      `[${id}d]lut=c0='clip((val-150)*2.35,0,255)',scale=${ctx.width}:${ctx.height}:flags=bicubic,noise=c0s=7,format=gbrp,curves=r='0/0.15 1/0.965':g='0/0.14 1/0.94':b='0/0.17 1/0.88',format=yuva420p,fade=t=out:st=${n(o * 0.5)}:d=${n(o * 0.48)}:alpha=1[${id}l]`,
      `[${id}a][${id}l]overlay=0:0:eof_action=pass:enable='lt(t,${n(o)})',format=yuv420p[${to}]`,
    ] } : null;
  } },
  /** Schärfe ziehen: Die Szene beginnt verschwommen und wird scharf, am Ende verschwimmt sie wieder. */
  focuspull: { both: true, draw: (ctx) => ({ filters: stairs(ctx, [46, 34, 24, 15, 8, 3], (v) => `gblur=sigma=${ctx.px(v)}`, { stretch: 1.35 }) }) },
  /** Durchflug: Die Kamera fliegt in die Szene hinein und am Ende weiter in die nächste. */
  through: { both: true, draw: (ctx) => {
    const { open, close, end } = gate(ctx);
    return { zoom: [open && "0.72*exp(-11*t)", close && `0.72*exp(-15*max(0,${n(end)}-t))`].filter(Boolean), filters: stairs(ctx, [26, 14, 6], (v) => `gblur=sigma=${ctx.px(v)}`, { stretch: 0.55 }) };
  } },
  /** Drehschnitt: Die Szene dreht sich mit Schwung herein und am Ende weiter hinaus. Der Rand wird mit dem gespiegelten Bild gefüllt. */
  spin: { both: true, draw: (ctx) => {
    const { open, close, end, on } = gate(ctx, { stretch: 1.1 });
    if (!on) return null;
    const w = even(ctx.width / 2), h = even(ctx.height / 2);
    const turn = [open && `${n(1.25 * way(ctx.hits[0]))}*exp(-${n(4.6 / open)}*t)`, close && `${n(-1.25 * way(ctx.hits.at(-1)))}*exp(-${n(4.6 / close)}*max(0,${n(end)}-t))`].filter(Boolean).join("+").replace("+-", "-");
    const soft = stairs(ctx, [11, 7, 4, 2], (v) => `gblur=sigma=${ctx.px(v)}`, { stretch: 0.9 }).join(",");
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]scale=${w}:${h}:flags=bilinear,split=3[${id}c][${id}d][${id}e]`, `[${id}c]hflip[${id}f]`, `[${id}e]hflip[${id}g]`,
      `[${id}f][${id}d][${id}g]hstack=inputs=3,crop=${w * 2}:${h},split=3[${id}h][${id}i][${id}j]`, `[${id}h]vflip[${id}k]`, `[${id}j]vflip[${id}l]`,
      `[${id}k][${id}i][${id}l]vstack=inputs=3,rotate=a='${turn}':ow=${w}:oh=${h}:enable='1',scale=${ctx.width}:${ctx.height}:flags=bilinear,setsar=1,${soft}[${id}m]`, `[${id}a][${id}m]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
    ] };
  } },
  /** Bildstörung: Streifen verrutschen und die Farben trennen sich für einen Augenblick. */
  glitch: { both: true, draw: (ctx) => {
    const { open, close, end, on } = gate(ctx, { stretch: 0.8 });
    if (!on) return null;
    const bars = [[0.06, 0.1, 0.09], [0.24, 0.05, -0.16], [0.38, 0.14, 0.06], [0.58, 0.04, 0.2], [0.68, 0.11, -0.08], [0.87, 0.07, 0.13]];
    const live = (k) => [open && `lt(t,${n(open)})*lt(mod(t*5+${n(k * 0.37)},1),0.62)`, close && `gt(t,${n(end - close)})*lt(mod(t*5+${n(k * 0.37)},1),0.62)`].filter(Boolean).join("+");
    return { graph: (from, to, id) => [
      `[${from}]chromashift=cbh=${ctx.px(26)}:crh=${-ctx.px(26)}:enable='${on}',split=${bars.length + 1}[${id}s0]${bars.map((_, k) => `[${id}i${k}]`).join("")}`,
      ...bars.flatMap(([y, h, x], k) => [`[${id}i${k}]crop=${ctx.width}:${even(ctx.height * h)}:0:${even(ctx.height * y)},eq=saturation=1.1:contrast=1.15[${id}o${k}]`, `[${id}s${k}][${id}o${k}]overlay=x=${Math.round(ctx.width * x)}:y=${even(ctx.height * (y + (k % 2 ? 0.015 : -0.01)))}:enable='${live(k)}'[${k === bars.length - 1 ? `${id}z` : `${id}s${k + 1}`}]`]),
      `[${id}z]format=yuv420p[${to}]`,
    ] };
  } },
  /** Schwarzblende: ruhig auf und am Ende wieder zu. */
  dip: { both: true, draw: (ctx) => { const { open, close, end } = gate(ctx, { stretch: 1.3 }); return { filters: [open && `fade=t=in:st=0:d=${n(open)}:enable='lt(t,${n(open + 0.05)})'`, close && `fade=t=out:st=${n(end - close)}:d=${n(close)}:enable='gt(t,${n(end - close)})'`].filter(Boolean) }; } },

  /** Jalousie (wieder da mit v7): Schräge Lamellen klappen nacheinander auf und am Ende wieder zu. */
  blinds: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*(0.62*mod((X+Y*0.35)/(W/9),1)+0.38*clip((X+Y*0.35)/(W+H*0.35),0,1))"), "0x08060c", { hard: 30, rims: [[0.05, "0x2a2233@0.7"]] }) },
  /** Uhrzeiger (wieder da mit v7): Ein schmaler goldener Zeiger läuft einmal herum und gibt das Bild frei. */
  clock: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*mod((atan2(X-W/2,H/2-Y)+2*PI)/(2*PI),1)"), "0x0a070f", { hard: 60, rims: [[0.008, "0xf0c04a"]] }) },
  /** Pixelaufbau (wieder da mit v7): Die Szene beginnt in riesigen Pixeln und wird Stufe für Stufe fein. */
  blocks: { both: true, draw: (ctx) => ({ filters: stairs(ctx, [120, 80, 48, 28, 14], (v) => `pixelize=w=${Math.max(2, ctx.px(v))}:h=${Math.max(2, ctx.px(v))}`, { stretch: 1.3 }) }) },

  // Tiefe und Musik ---------------------------------------------------------------------------------------------------------
  /** Schärfe auf den Gegner: Vor dem Schuss liegt nur er im scharfen Bereich, in der Zeitlupe danach nur die Bildmitte. */
  rack: { draw: (ctx) => {
    const before = ctx.hits.map((hit, i) => ({ t: Math.max((hit.aim?.[0]?.t ?? hit.t - 1.15) - 0.15, (ctx.hits[i - 1]?.t ?? -0.3) + 0.45, 0.1), end: hit.t - 0.12 })).filter(({ t, end }) => end - t >= 0.5);
    const windows = [...before, ...calm(ctx, { after: 0.3, least: 0.5 })].sort((a, b) => a.t - b.t);
    if (!windows.length) return null;
    const { bw, bh, moved } = toward(ctx), h = ctx.height;
    return { graph: twin(ctx, windows, (from, to, id) => [
      `[${from}]gblur=sigma=${ctx.px(13)}:enable='${inside(windows)}',format=yuva420p[${id}g]`,
      `${plate(bw, bh, ctx.fps, `255*clip((hypot((X-W/2)/${h}*0.72,(Y-H/2)/${h})-0.19)/0.3,0,1)`)},${still(ctx)}${moved}[${id}m]`, `[${id}g][${id}m]alphamerge[${to}]`,
    ], { rise: 0.3, fall: 0.22 }) };
  } },
  /** Bis zum Drop: Vor dem ersten Kill wird das Bild blass und der Ausschnitt langsam enger. Kurz vor dem Schuss geht alles auf. */
  drop: { both: true, steady: true, draw: (ctx) => {
    const span = build(ctx);
    if (!span) return null;
    const { end, open } = span, pale = `hue=s='if(lt(t,${n(open)}),0.22,min(1,0.22+0.78*(t-${n(open)})/0.2))':enable='lt(t,${n(end)})'`;
    const zoom = [`if(lt(t,${n(open)}),0.1*(t-0)/${n(open)},0.1*max(0,1-(t-${n(open)})/0.2))`];
    if (ctx.close) return { filters: [pale], zoom };
    const { width: w, height: h } = ctx, side = n(Math.min(w, h) * 0.17);
    const at = `(${side}*(if(lt(t,${n(open)}),0.45+0.55*t/${n(open)},max(0,1-(t-${n(open)})/0.2))))`;
    const sides = [`x='-w+${at}':y=0`, `x='W-${at}':y=0`, `x=0:y='-h+${at}*0.72'`, `x=0:y='H-${at}*0.72'`];
    return { filters: [pale], zoom, graph: (from, to, id) => [
      `color=c=0x060408:s=${w}x${h}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)},split=4${sides.map((_, k) => `[${id}c${k}]`).join("")}`,
      ...sides.map((place, k) => `[${k ? `${id}o${k - 1}` : from}][${id}c${k}]overlay=${place}:eval=frame:enable='lt(t,${n(end)})'${k === 3 ? ",format=yuv420p" : ""}[${k === 3 ? to : `${id}o${k}`}]`),
    ] };
  } },
  /** Taktschnitt: Ab dem Drop wechselt der Bildausschnitt hart auf dem Schlag, auf Akzenten am engsten. Um jeden Schuss ist er weit. */
  beatcut: { both: true, draw: (ctx) => {
    const cuts = grid(ctx, 0.5), half = 0.5 / ctx.fps, cycle = [[0.18, 0.06], [0.3, 0], [0.18, -0.06], [0, 0]];
    let k = 0;
    const steps = cuts.flatMap(({ t, end, accent }) => {
      if (ctx.hits.some((h) => t < h.t + 0.3 && end > h.t - 0.3)) return [];
      const [zoom, x] = accent ? [0.34, 0] : cycle[k++ % cycle.length];
      return [{ on: `gte(t,${n(t - half)})*lt(t,${n(end - half)})`, zoom, x: ctx.close ? 0 : x, t, length: end - t }];
    });
    if (!steps.length) return null;
    return { zoom: steps.map(({ on, zoom, t, length }) => `if(${on},${n(zoom)}+0.025*(t-${n(t - half)})/${n(length)},0)`), x: steps.filter((s) => s.x).map(({ on, x }) => `if(${on},${n(x)},0)`) };
  } },
  /** Taktpuls: Auf jedem Schlag atmet das Bild kurz auf und der dunkle Rand öffnet sich. Rund um jeden Schuss ruht beides. */
  onbeat: { both: true, steady: true, draw: (ctx) => {
    const beats = grid(ctx, 0.37).filter(({ t }) => t >= 0 && !ctx.hits.some((h) => t > h.t - 0.45 && t < h.t + 0.3));
    if (!beats.length) return null;
    const wave = (size) => beats.map((b) => `if(gte(t,${n(b.t)})*lt(t,${n(b.end)}),${n(size(b))}*exp(-7*(t-${n(b.t)})),0)`);
    return {
      zoom: wave((b) => (b.accent ? 0.06 : b.one ? 0.042 : 0.026)),
      ...(ctx.close ? {} : { filters: [`vignette=angle='0.2+(1-${quiet(ctx)})*(0.36-(${wave((b) => (b.accent ? 0.34 : b.one ? 0.28 : 0.18)).join("+")}))':eval=frame`] }),
    };
  } },
  // Fragmovie im Takt (v6) ----------------------------------------------------------------------------------------------------
  /** Farbschlag: Auf jedem Schlag zieht die Farbe kurz an und fällt zurück. Die Helligkeit bleibt gleich, es blitzt nichts. */
  pump: { both: true, draw: (ctx) => {
    const beats = grid(ctx, 0.37).filter(({ t }) => t >= 0);
    if (!beats.length) return null;
    const wave = beats.map((b) => `if(gte(t,${n(b.t)})*lt(t,${n(b.end)}),${b.accent ? 1 : b.one ? 0.8 : 0.5}*exp(-5*(t-${n(b.t)})),0)`).join("+");
    return { filters: [`eq=saturation='0.72+0.85*(${wave})':contrast='1+0.16*(${wave})':eval=frame`] };
  } },
  /** Nachschlag: Nach jedem Kill schlägt der Bildausschnitt auf den nächsten Schlägen der Musik noch dreimal nach, jedes Mal kleiner. */
  rebound: { both: true, steady: true, draw: (ctx) => {
    const beat = ctx.rhythm?.beat ?? 0.48, step = beat < 0.34 ? beat * 2 : beat, out = [];
    ctx.hits.forEach((h, i) => { for (const [k, size] of [[1, 0.13], [2, 0.085], [3, 0.05]]) {
      const t = h.t + k * step, end = Math.min(t + step, ctx.duration + 1);
      if (t < h.t + AFTER || t > ctx.duration - 0.2 || (ctx.hits[i + 1] && end > ctx.hits[i + 1].t - 0.25)) break;
      out.push(`if(gte(t,${n(t)})*lt(t,${n(end)}),${size}*min(1,(t-${n(t)})/0.03)*exp(-6*(t-${n(t)})),0)`);
    } });
    return out.length ? { zoom: out } : null;
  } },
  /** Balken im Takt: Bis zum entscheidenden Kill rücken die schwarzen Balken mit jedem Schlag enger zusammen, kurz vorher springen sie auf. */
  barbeat: { both: true, steady: true, draw: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 0.9) return null;
    const open = top.t - 0.24, { beat = 0.48, zero = top.t } = ctx.rhythm ?? {}, last = ctx.hits.findLast((h) => h.t < top.t)?.t ?? -1;
    const beats = [];
    for (let k = -8; k <= 0; k++) { const t = top.t + ((zero - top.t) % beat) + k * beat; if (t > Math.max(0.05, last + 0.35) && t < open - 0.12) beats.push(t); }
    if (beats.length < 2) return null;
    const h = ctx.height, most = 0.17, size = (i) => n(most * ((i + 1) / beats.length));
    const at = `(${h}*(if(lt(t,${n(open)}),${beats.map((t, i) => `if(gte(t,${n(t)}),(${n(most / beats.length)})*(1-exp(-24*(t-${n(t)}))),0)`).join("+")},${size(beats.length - 1)}*max(0,1-(t-${n(open)})/0.13))))`;
    const on = `between(t,${n(beats[0])},${n(open + 0.14)})`;
    return { graph: (from, to, id) => [
      `color=c=0x040406:s=${ctx.width}x${even(h * 0.2)}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)},split[${id}a][${id}b]`,
      `[${from}][${id}a]overlay=x=0:y='-h+${at}':eval=frame:shortest=1:enable='${on}'[${id}c]`, `[${id}c][${id}b]overlay=x=0:y='H-${at}':eval=frame:shortest=1:enable='${on}',format=yuv420p[${to}]`,
    ] };
  } },
  /** Vervielfachung: In den letzten Schlägen vor dem Kill teilt sich das Bild in vier und in neun Bilder, dann ist es wieder groß. */
  multiply: { draw: (ctx) => {
    const beat = Math.max(0.28, Math.min(0.62, ctx.rhythm?.beat ?? 0.46)), out = [];
    ctx.hits.forEach((h, i) => {
      const end = h.t - 0.3, start = end - beat * 2, before = i ? ctx.hits[i - 1].t + 0.5 : 0.35;
      if (start >= before) out.push({ t: start, mid: start + beat, end });
    });
    // Höchstens zweimal je Szene, sonst nutzt es sich ab; der wichtigste Treffer ist immer dabei.
    const top = peak(ctx), wanted = out.filter((o) => Math.abs(o.end + 0.3 - (top?.t ?? -9)) < 0.01).concat(out.filter((o) => Math.abs(o.end + 0.3 - (top?.t ?? -9)) >= 0.01)).slice(0, 2);
    if (!wanted.length) return null;
    const w = ctx.width, h = ctx.height, on = (a, b) => wanted.map((o) => `gte(t,${n(o[a])})*lt(t,${n(o[b])})`).join("+");
    const tile = (k) => `scale=${Math.ceil(w / k / 2) * 2}:${Math.ceil(h / k / 2) * 2}:flags=bilinear,drawbox=0:0:iw:ih:color=black:t=${ctx.px(3)}`;
    const sheetOf = (src, out2, k, id) => [
      `[${src}]${tile(k)},split=${k}${Array.from({ length: k }, (_, i) => `[${id}r${i}]`).join("")}`,
      `${Array.from({ length: k }, (_, i) => `[${id}r${i}]`).join("")}hstack=inputs=${k},split=${k}${Array.from({ length: k }, (_, i) => `[${id}s${i}]`).join("")}`,
      `${Array.from({ length: k }, (_, i) => `[${id}s${i}]`).join("")}vstack=inputs=${k},crop=${w}:${h}:0:0,setsar=1[${out2}]`,
    ];
    return { graph: (from, to, id) => [
      `[${from}]split=3[${id}a][${id}b][${id}c]`, ...sheetOf(`${id}b`, `${id}d`, 2, `${id}p`), ...sheetOf(`${id}c`, `${id}e`, 3, `${id}q`),
      `[${id}a][${id}d]overlay=0:0:enable='${on("t", "mid")}'[${id}f]`, `[${id}f][${id}e]overlay=0:0:enable='${on("mid", "end")}',format=yuv420p[${to}]`,
    ] };
  } },
  /**
   * Rahmenwechsel: Zwischen den Kills springt das Bildformat im Takt: breit, schräg gestellt und kleiner, schmal. Zum Schuss ist das
   * Bild wieder groß. Jeder Rahmen treibt danach ein kleines Stück weiter, damit er nicht steht.
   */
  reframe: { both: true, draw: (ctx) => {
    const { width: w, height: h } = ctx;
    const steps = [];
    for (const b of grid(ctx, 0.62)) {
      // Vor einem Schuss endet der Rahmen rechtzeitig, danach beginnt er erst wieder, wenn der Kill vorbei ist.
      const t = Math.max(b.t, 0.02, ...ctx.hits.filter((x) => x.t <= b.t + 0.3).map((x) => x.t + 0.55));
      const end = Math.min(b.end, ctx.duration + 1, ...ctx.hits.filter((x) => x.t > t).map((x) => x.t - 0.3));
      if (end - t >= 0.3) steps.push({ t, end });
    }
    if (!steps.length) return null;
    const kind = (k) => steps.filter((_, i) => (i + ctx.index) % 4 === k), zoom = steps.map(({ t, end }) => `if(gte(t,${n(t)})*lt(t,${n(end)}),0.07*exp(-9*(t-${n(t)})),0)`);
    const wide = kind(0), tall = kind(2), leaning = [...kind(1).map((s) => ({ ...s, way: 1 })), ...kind(3).map((s) => ({ ...s, way: -1 }))];
    const top = even(h * 0.13), side = even(w * 0.15), size = 0.86, iw = even(w * size), ih = even(h * size);
    const bars = [wide.length && [0, top], tall.length && [side, 0]].filter(Boolean).flatMap(([x, y]) => {
      const on = `enable='${inside(x ? tall : wide)}'`;
      return x ? [`drawbox=x=0:y=0:w=${x}:h=ih:c=black:t=fill:${on}`, `drawbox=x=iw-${x}:y=0:w=${x}:h=ih:c=black:t=fill:${on}`] : [`drawbox=x=0:y=0:w=iw:h=${y}:c=black:t=fill:${on}`, `drawbox=x=0:y=ih-${y}:w=iw:h=${y}:c=black:t=fill:${on}`];
    }).join(",") || "null";
    if (!leaning.length) return { zoom, graph: (from, to) => [`[${from}]${bars},format=yuv420p[${to}]`] };
    // Die Schräge ist im hohen Bild kleiner, sonst stößt die Ecke an den Rand.
    const most = Math.min(0.05, (0.055 * h) / w), turn = leaning.map(({ t, end, way: s }) => `if(gte(t,${n(t)})*lt(t,${n(end)}),${n(s * most)}*(0.55+0.45*min(1,(t-${n(t)})/0.7)),0)`).join("+");
    return { zoom, graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]scale=${iw}:${ih}:flags=bilinear,setsar=1,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black,rotate=a='${turn}':ow=${w}:oh=${h}:c=black[${id}c]`,
      `[${id}a]${bars}[${id}d]`, `[${id}d][${id}c]overlay=0:0:enable='${inside(leaning)}',format=yuv420p[${to}]`,
    ] };
  } },
  /** Zoomstoß: Auf dem nächsten Schlag nach jedem Kill schießt das Bild von der Mitte nach außen und wird sofort wieder scharf. */
  burst: { both: true, draw: (ctx) => {
    const { width: w, height: h } = ctx, beat = ctx.rhythm?.beat ?? 0.48, step = beat < 0.34 ? beat * 2 : beat, length = 0.3, out = [];
    ctx.hits.forEach((hit, i) => { for (const k of [1, 2]) {
      const t = hit.t + Math.max(k * step, AFTER + 0.06 + (k - 1) * step);
      if (t + length < ctx.duration && (!ctx.hits[i + 1] || t + length < ctx.hits[i + 1].t - 0.25)) out.push({ t, end: t + length });
    } });
    if (!out.length) return null;
    const sw = even(w / 2), sh = even(h / 2), sizes = [1, 1.07, 1.14, 1.21, 1.28, 1.35], aim = n(ctx.close || 0.5);
    const grow2 = (z) => `scale=${even(sw * z)}:${even(sh * z)}:flags=bilinear,crop=${sw}:${sh}:(iw-ow)/2:(ih-oh)*${aim},setsar=1`;
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]scale=${sw}:${sh}:flags=bilinear,split=${sizes.length}${sizes.map((_, k) => `[${id}s${k}]`).join("")}`,
      ...sizes.map((z, k) => `[${id}s${k}]${k ? grow2(z) : "setsar=1"}[${id}g${k}]`),
      `${sizes.map((_, k) => `[${id}g${k}]`).join("")}mix=inputs=${sizes.length},scale=${w}:${h}:flags=bilinear,setsar=1,format=yuva420p,` +
        out.map(({ t, end }) => `fade=t=in:st=${n(t)}:d=0.03:alpha=1:enable='between(t,${n(t - 0.1)},${n(t + 0.06)})',fade=t=out:st=${n(t + 0.06)}:d=${n(length - 0.06)}:alpha=1:enable='between(t,${n(t + 0.06)},${n(end + 0.1)})'`).join(",") + `[${id}f]`,
      `[${id}a][${id}f]overlay=0:0:enable='${inside(out)}',format=yuv420p[${to}]`,
    ] };
  } },
  ...opticalLayers, ...materialLayers, ...soundLayers,
};
/** Ebenen mit eigenem Ton (die Musik läuft unverändert weiter). */
export const SOUND_LAYERS = Object.freeze(Object.keys(LAYERS).filter((id) => LAYERS[id].audio));
