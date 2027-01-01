/**
 * Zweite Hälfte des Effekt-Modus (`video-edit-v4`, Nutzerwunsch 01.01.2027: „die Effekte einzeln sollten deutlich mehr sein“):
 * Stimmung in der Luft, Übergänge, Tiefe, geteilte Bilder und Bilder für den entscheidenden Kill. Jede Ebene rechnet nur mit
 * Zahlen aus dem Plan und festen Filtern, ohne Bilddateien. Es gelten dieselben Grenzen wie in `video-edit.mjs`: Auf dem
 * Schuss liegt nichts (`quiet()`, `calm()`), helle Akzente gibt es nur am Szenenschnitt, und das TecMon-Overlay liegt darüber.
 */
const n = (value) => Number(value.toFixed(5)).toString();
const even = (value) => 2 * Math.round(value / 2);
const GOLD = "0xefc96d";

/** So lange vor und nach jedem Schuss ist das Bild frei (Sekunden im Video). */
const BEFORE = 0.3;
const AFTER = 0.25;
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
/** Der wichtigste Treffer der Szene: das Ende eines Spielzugs, sonst der letzte. */
const peak = (ctx) => ctx.hits.findLast((h) => h.slow) ?? ctx.hits.at(-1) ?? null;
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
/** Schwebende Teilchen: je Tiefe ein Muster mit eigenem Tempo; rund um jeden Schuss sind sie weg. */
const drift = (layers, { only = null, grade = "", rim = 0 } = {}) => (ctx) => {
  const less = only ? `1-(${only(ctx)})*(1-${quiet(ctx)})` : quiet(ctx);
  if (only && only(ctx) === "0") return null;
  return {
    filters: grade ? [grade] : [],
    graph: chain(layers.map(({ colour, move: [x, y], level = 1, ...spec }) => (from, to, id) => {
      const moving = `${specks(ctx, spec)},${still(ctx)},scroll=h=${n(x / ctx.fps)}:v=${n(y / ctx.fps)},crop=${ctx.width}:${ctx.height}:0:0${level < 1 ? `,lutyuv=y=val*${level}` : ""}`;
      if (!rim) return cover(ctx, from, to, id, `${moving},${dim(less)}`, colour);
      // `rim`: nur zum Bildrand hin, die Mitte bleibt frei.
      return [`${moving}[${id}q]`, `${plate(ctx.width, ctx.height, ctx.fps, `255*clip((hypot((X-W/2)/W,(Y-H/2)/H)-${n(rim)})/0.3,0,1)`)},${still(ctx)}[${id}e]`, ...cover(ctx, from, to, id, `[${id}q][${id}e]blend=all_mode=multiply,${dim(less)}`, colour)];
    })),
  };
};
/** Weiches Rauschen ohne Bilddatei: wenige Zufallspunkte groß gerechnet, dazu eine feinere Lage. */
const clouds = (ctx, id, to, seed, [a, b] = [9, 31], mix = 0.3) => {
  const size = (k) => `${even(Math.max(4, k * (ctx.width / ctx.height)))}x${even(k)}`;
  const grain = (k, s) => `color=c=black:s=${size(k)}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gray,geq=lum='255*${hash("X", "Y", s)}',scale=${ctx.width}:${ctx.height}:flags=bicubic`;
  return [`${grain(a, seed)}[${id}u]`, `${grain(b, seed + 9)}[${id}v]`, `[${id}v][${id}u]blend=all_mode=normal:all_opacity=${n(mix)}[${to}]`];
};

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
const wipe = (ctx, mask, colour, { hard = 10, width = 0.03, line = null } = {}) => {
  const { at, on } = gate(ctx);
  if (!on) return null;
  const step = (shift, paint) => (from, to, id) => [
    ...mask(id, `${id}g`),
    `[${id}g]lutyuv=y='24+val*0.8',${still(ctx)},eq=brightness='min(1,max(-1,0.5-1.12*(${at})+0.06-${n(shift)}))':eval=frame,lutyuv=y='clip((val-126)*${hard},0,255)',format=gray[${id}m]`,
    `color=c=${paint}:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}c]`,
    `[${id}c][${id}m]alphamerge[${id}l]`,
    `[${from}][${id}l]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
  ];
  return { graph: chain([...(line ? [step(0, line)] : []), step(line ? width : 0, colour)]) };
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
/** Umrisse in halber Größe; gerechnet wird nur, solange man sie sieht. */
const lines = (ctx, windows) => `scale=${even(ctx.width / 2)}:${even(ctx.height / 2)},format=gray,gblur=sigma=${n(Math.max(0.8, ctx.px(2) / 2))}:enable='${inside(windows)}',edgedetect=low=0.05:high=0.12:mode=wires:enable='${inside(windows)}'`;
/** Zwei Fassungen desselben Bilds: Die zweite liegt nur in den Fenstern und weich darüber. */
const twin = (ctx, windows, change, { rise = 0.18, fall = 0.25 } = {}) => (from, to, id) => {
  const fades = windows.map(({ t, end }) =>
    `fade=t=in:st=${n(t)}:d=${n(rise)}:alpha=1:enable='between(t,${n(t - 0.1)},${n(end - fall)})',fade=t=out:st=${n(end - fall)}:d=${n(fall)}:alpha=1:enable='between(t,${n(end - fall)},${n(end + 0.1)})'`).join(",");
  const body = change(`${id}b`, `${id}n`, `${id}t`);
  return [`[${from}]split[${id}a][${id}b]`, ...body, `[${id}n]format=yuva420p,${fades}[${id}f]`, `[${id}a][${id}f]overlay=0:0:enable='${inside(windows)}',format=yuv420p[${to}]`];
};

/**
 * Ebenen in der Reihenfolge, in der sie aufeinander liegen. `both`: wirkt im Short auch in der unteren Ansicht. Ergebnis von
 * `draw`: `filters` (einfache Kette), `zoom`/`x`/`y` (Anteile für die gemeinsame Kamerafahrt), `graph` (Ketten von `from` nach `to`).
 */
export const LAYERS = {
  // Farbe mit Ort oder Zeit ------------------------------------------------------------------------------------------------
  /** Zwei Farben: Schatten in TecMon-Lila, Lichter in Gold, dazwischen nichts anderes. */
  twotone: { both: true, draw: () => ({ graph: (from, to, id) => [
    `[${from}]format=gbrp,split[${id}a][${id}b]`,
    `[${id}b]hue=s=0,format=gbrp,curves=r='0/0.07 0.35/0.42 0.7/0.93 1/1':g='0/0.01 0.35/0.14 0.7/0.62 1/0.95':b='0/0.19 0.35/0.56 0.7/0.36 1/0.72'[${id}c]`,
    `[${id}a][${id}c]blend=all_mode=normal:all_opacity=0.14,format=yuv420p[${to}]`,
  ] }) },
  /** Abendrot: oben tiefes Violett, am Horizont Orange, unten dunkel. */
  dusk: { both: true, draw: (ctx) => ({ graph: (from, to, id) => [
    `color=c=black:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gbrp,geq=r='if(lt(Y/H,0.5),70+360*Y/H,250-330*(Y/H-0.5))':g='if(lt(Y/H,0.5),30+230*Y/H,145-190*(Y/H-0.5))':b='if(lt(Y/H,0.5),190-230*Y/H,75+30*(Y/H-0.5))'[${id}g]`,
    `[${from}]format=gbrp[${id}a]`,
    `[${id}a][${id}g]blend=all_mode=overlay:all_opacity=0.62,format=yuv420p[${to}]`,
  ] }) },
  /** Zwei Welten: links kalt und grau, rechts warm. Mit dem letzten Kill gewinnt die warme Seite. */
  worlds: { draw: (ctx) => {
    const top = peak(ctx);
    const win = top ? `if(gte(t,${n(top.t + 0.2)}),1-exp(-3*(t-${n(top.t + 0.2)})),0)` : "0";
    const side = `(0.5+0.05*sin(t*0.9))*(1-${win})-0.12*${win}`;
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}a]colorbalance=rm=0.07:bm=-0.08:rh=0.03,eq=saturation=1.08[${id}w]`,
      `[${id}b]hue=s=0.12,colorbalance=rs=-0.08:bs=0.14:rm=-0.08:bm=0.14,eq=contrast=1.12:brightness=-0.04[${id}k]`,
      `${plate(ctx.width * 2, ctx.height, ctx.fps, `255*clip((${ctx.width}+(H/2-Y)*0.18-X)/3+0.5,0,1)`)},${still(ctx)},crop=${ctx.width}:${ctx.height}:x='${ctx.width}*(1-(${side}))':y=0[${id}m]`,
      `[${id}k][${id}m]alphamerge[${id}l]`, `[${id}w][${id}l]overlay=0:0,format=yuv420p[${to}]`,
    ] };
  } },
  /** Farbinsel: Nur um das Fadenkreuz herum bleibt Farbe, der Rest ist grau. */
  spot: { draw: (ctx) => ({ graph: (from, to, id) => [
    `[${from}]split[${id}a][${id}b]`, `[${id}b]hue=s=0,eq=brightness=-0.07:contrast=1.1[${id}g]`,
    `${plate(ctx.width, ctx.height, ctx.fps, "255*clip((hypot((X-W/2)/H,(Y-H/2)/H)-0.2)/0.16,0,1)")}[${id}m]`,
    `[${id}g][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0,format=yuv420p[${to}]`,
  ] }) },

  // Tempo --------------------------------------------------------------------------------------------------------------------
  /** Vorgriff: Der Blick auf den entscheidenden Moment ist blass und eng, damit man ihn als Vorschau versteht. */
  tease: { both: true, draw: (ctx) => {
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

  // Kamera und Tiefe ---------------------------------------------------------------------------------------------------------
  /** Seitfahrt: Das Bild gleitet in der Zeitlupe langsam zur Seite, je Szene in die andere Richtung. */
  slide: { both: true, draw: (ctx) => {
    const late = calm(ctx, { after: 0.02, tail: 0.5 });
    return late.length ? { zoom: late.map(({ t, end }) => `if(between(t,${n(t)},${n(end)}),0.2*min(1,min((t-${n(t)})/0.35,(${n(end)}-t)/0.35)),0)`),
      x: late.map(({ t, end }, k) => `if(between(t,${n(t)},${n(end)}),${(ctx.index + k) % 2 ? "-" : ""}0.095*min(1,min((t-${n(t)})/0.35,(${n(end)}-t)/0.35))*(2*(t-${n(t)})/${n(end - t)}-1),0)`) } : null;
  } },
  /** Enge, dann Weite: Das Bild zieht sich vor dem Schuss zusammen und öffnet sich danach langsam. */
  breathe: { both: true, draw: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 0.9) return null;
    const a = Math.max(0, top.t - 1.6);
    return { zoom: [`if(gte(t,${n(a)})*lt(t,${n(top.t - 0.05)}),0.3*(t-${n(a)})/${n(top.t - 0.05 - a)}*(t-${n(a)})/${n(top.t - 0.05 - a)},0)`, `if(gte(t,${n(top.t - 0.05)}),0.3*exp(-2.2*max(0,(t-${n(top.t + 0.15)}))),0)`] };
  } },
  /** Wölbung: Nach dem Schuss wölbt sich die Bildmitte wie in einer Helmkamera nach vorn. */
  fisheye: { draw: (ctx) => {
    const late = calm(ctx, { after: 0.2, tail: 0.4, least: 0.5 });
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]lenscorrection=k1=0.42:k2=0.16:i=bilinear:enable='${inside(late)}',crop=${even(ctx.width / 1.56)}:${even(ctx.height / 1.56)},scale=${ctx.width}:${ctx.height},setsar=1[${to}]`,
    ], { rise: 0.14, fall: 0.2 }) } : null;
  } },
  /** Miniatur: Oben und unten wird es unscharf und bunter, die Szene wirkt wie ein Modell. */
  mini: { draw: (ctx) => {
    const late = calm(ctx);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]eq=saturation=1.14:contrast=1.05,split[${id}a][${id}b]`, `[${id}b]gblur=sigma=${ctx.px(17)}:enable='${inside(late)}'[${id}c]`,
      `${plate(ctx.width, ctx.height, ctx.fps, "255*clip((abs(Y/H-0.52)-0.13)/0.14,0,1)")}[${id}m]`, `[${id}c][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0[${to}]`,
    ]) } : null;
  } },
  /** Prisma: Links und rechts bricht sich das Bild wie durch ein Glas vor der Linse. */
  prism: { draw: (ctx) => {
    const late = calm(ctx);
    const w = even(ctx.width * 0.34);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split=3[${id}a][${id}b][${id}c]`,
      `${plate(w, ctx.height, ctx.fps, `215*clip((W*(0.82-0.3*Y/H)-X)/(W*0.1),0,1)`)},split[${id}m][${id}o]`,
      `[${id}b]crop=${w}:${ctx.height}:${even(ctx.width * 0.33)}:0,chromashift=cbh=${ctx.px(20)}:crh=${-ctx.px(20)},eq=brightness=0.05[${id}d]`, `[${id}d][${id}m]alphamerge[${id}l]`,
      `[${id}c]crop=${w}:${ctx.height}:${even(ctx.width * 0.33)}:0,hflip,chromashift=cbh=${-ctx.px(20)}:crh=${ctx.px(20)},eq=brightness=0.05[${id}e]`, `[${id}o]hflip,vflip[${id}q]`, `[${id}e][${id}q]alphamerge[${id}r]`,
      `[${id}a][${id}l]overlay=0:0[${id}x]`, `[${id}x][${id}r]overlay=W-w:0[${to}]`,
    ]) } : null;
  } },
  /** Farbspur: Rot, Grün und Blau kommen aus drei Augenblicken. Was steht, bleibt normal; was sich bewegt, zieht Farben nach. */
  ghost: { draw: (ctx) => {
    const late = calm(ctx, { after: 0.85, tail: 0.5 });
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]format=gbrp,split=3[${id}a][${id}b][${id}c]`,
      `[${id}b]tpad=start=8:start_mode=clone[${id}d]`, `[${id}c]tpad=start=16:start_mode=clone[${id}e]`,
      `[${id}a][${id}d]blend=all_mode=normal:c0_opacity=1:c1_opacity=0:c2_opacity=1:shortest=1[${id}f]`, `[${id}f][${id}e]blend=all_mode=normal:c0_opacity=1:c1_opacity=1:c2_opacity=0:shortest=1,format=yuv420p[${to}]`,
    ]) } : null;
  } },
  /** Lichtstreifen: Helle Stellen ziehen wie bei einer Kinolinse lange blaue Streifen. Rund um den Schuss sind sie aus. */
  flare: { draw: (ctx) => ({ graph: (from, to, id) => [
    `[${from}]split[${id}a][${id}b]`,
    `[${id}b]scale=iw/2:ih/2,lutyuv=y='clip((val-158)*4,0,255)':u=128:v=128,gblur=sigma=${ctx.px(85)}:sigmaV=${n(Math.max(0.6, ctx.px(2) / 2))},lutyuv=y='clip(val*5,0,255)',scale=${ctx.width}:${ctx.height},${dim(quiet(ctx))},format=gbrp,colorchannelmixer=rr=0.25:gg=0.55:bb=1[${id}c]`,
    `[${id}a]format=gbrp[${id}d]`, `[${id}d][${id}c]blend=all_mode=screen:all_opacity=0.75,format=yuv420p[${to}]`,
  ] }) },

  // Oberfläche ---------------------------------------------------------------------------------------------------------------
  /** Ölbild: Die Zeitlupe wird zum gemalten Bild mit breiten Farbflecken. */
  paint: { draw: (ctx) => {
    const late = calm(ctx);
    const on = inside(late);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [`[${from}]median=radius=${ctx.px(13)}:percentile=0.6:enable='${on}',median=radius=${ctx.px(6)}:enable='${on}',unsharp=9:9:1.6:9:9:0.8:enable='${on}',eq=saturation=1.14:contrast=1.05:enable='${on}'[${to}]`]) } : null;
  } },
  /** Zeitungsdruck: Das Bild zerfällt in Druckpunkte auf hellem Papier. */
  print: { draw: (ctx) => {
    const late = calm(ctx), p = Math.max(4, ctx.px(13));
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]hue=s=0.35,eq=contrast=1.25:brightness=0.06,format=yuv420p[${id}a]`,
      `${plate(ctx.width, ctx.height, ctx.fps, `128+62*(cos((X+Y)*${n((Math.PI * 1.414) / p)})+cos((X-Y)*${n((Math.PI * 1.414) / p)}))`)},format=yuv420p[${id}m]`,
      `[${id}a][${id}m]blend=c0_mode=linearlight:c0_opacity=0.9:c1_mode=normal:c1_opacity=1:c2_mode=normal:c2_opacity=1,curves=r='0/0.1 1/0.98':g='0/0.08 1/0.94':b='0/0.14 1/0.82',format=yuv420p[${to}]`,
    ]) } : null;
  } },
  /** Neonkanten: Nur die Umrisse leuchten, der Rest sinkt ins Dunkle. */
  neonline: { draw: (ctx) => {
    const late = calm(ctx);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}a]eq=brightness=-0.22:saturation=0.5,colorbalance=rm=0.08:bm=0.22,format=gbrp[${id}c]`,
      `[${id}b]${lines(ctx, late)},split[${id}d][${id}e]`, `[${id}e]gblur=sigma=${ctx.px(4)}:enable='${inside(late)}',lutyuv=y='clip(val*2.2,0,255)'[${id}f]`,
      `[${id}d][${id}f]blend=all_mode=screen,scale=${ctx.width}:${ctx.height},format=gbrp,colorchannelmixer=rr=0.95:gg=0.45:bb=1[${id}g]`, `[${id}c][${id}g]blend=all_mode=screen,format=yuv420p[${to}]`,
    ]) } : null;
  } },
  /** Abtaster: Eine goldene Linie fährt nach dem Schuss durchs Bild, dahinter steht kurz die Umrisszeichnung. */
  scan: { draw: (ctx) => {
    const late = calm(ctx, { tail: 0.8, least: 0.7 });
    if (!late.length) return null;
    const band = 0.34, H = ctx.height;
    const go = late.map(({ t, end }) => `if(between(t,${n(t)},${n(end)}),(t-${n(t)})/${n(end - t)},0)`).join("+");
    // Unterkante des Bands, läuft von oben bis unter das Bild hinaus.
    const edge = `${H}*${n(1 + band)}*(${go})`;
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}b]split[${id}x][${id}y]`, `[${id}x]${lines(ctx, late)},scale=${ctx.width}:${ctx.height},format=gbrp,colorchannelmixer=rr=0.95:gg=0.8:bb=0.45[${id}q]`,
      `[${id}y]hue=s=0,eq=brightness=-0.2:contrast=0.8,format=gbrp,colorchannelmixer=rr=0.62:gg=0.42:bb=1.05[${id}v]`, `[${id}v][${id}q]blend=all_mode=screen,format=yuv420p[${id}e]`,
      `${plate(ctx.width, H * 3, ctx.fps, `255*between(Y,${H * 2 - Math.round(band * H)},${H * 2})*clip((Y-${H * 2 - Math.round(band * H)})/${n(band * H * 0.5)},0,1)`)},${still(ctx)},crop=${ctx.width}:${H}:x=0:y='max(0,${H * 2}-(${edge}))'[${id}m]`,
      `[${id}e][${id}m]alphamerge[${id}l]`, `[${id}a][${id}l]overlay=0:0:enable='${inside(late)}'[${id}o]`,
      `color=c=${GOLD}:s=${ctx.width}x${2 * ctx.px(2)}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}g]`, `[${id}o][${id}g]overlay=x=0:y='${edge}':eval=frame:enable='${inside(late)}',format=yuv420p[${to}]`,
    ] };
  } },

  // Geteilte Bilder ------------------------------------------------------------------------------------------------------------
  /** Spiegelbild: Die Bildmitte klappt zur Seite auf, alles steht sich selbst gegenüber. */
  mirror: { draw: (ctx) => {
    const late = calm(ctx);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [`[${from}]crop=${even(ctx.width / 2)}:${ctx.height}:${even(ctx.width * 0.22)}:0,split[${id}a][${id}b]`, `[${id}b]hflip[${id}c]`, `[${id}a][${id}c]hstack,scale=${ctx.width}:${ctx.height},setsar=1[${to}]`], { rise: 0.1, fall: 0.12 }) } : null;
  } },
  /** Monitorwand: Zwölf Bildschirme zeigen die Szene, jeder zweite näher und in Violett. */
  wall: { draw: (ctx) => {
    const late = calm(ctx), w = ctx.width / 4, h = ctx.height / 3, line = 2 * ctx.px(5);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}b]tpad=start=7:start_mode=clone,crop=${even(ctx.width / 1.7)}:${even(ctx.height / 1.7)},scale=${ctx.width}:${ctx.height},setsar=1,colorbalance=rm=0.14:gm=-0.12:bm=0.26[${id}c]`,
      `${plate(ctx.width, ctx.height, ctx.fps, `255*mod(floor(X/${n(w)})+floor(Y/${n(h)}),2)`)}[${id}m]`, `[${id}c][${id}m]alphamerge[${id}l]`,
      `[${id}a][${id}l]overlay=0:0:shortest=1,drawgrid=x=${-line / 2}:y=${-line / 2}:w=${n(w)}:h=${n(h)}:t=${line}:c=black[${to}]`,
    ], { rise: 0.08, fall: 0.1 }) } : null;
  } },
  /** Zeitscheiben: Acht Streifen zeigen die Szene, jeder ein wenig später als der vorige. */
  slices: { draw: (ctx) => {
    const late = calm(ctx, { tail: 0.6 }), count = 8;
    const at = (k) => even((ctx.width * k) / count);
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split=${count}${Array.from({ length: count }, (_, k) => `[${id}i${k}]`).join("")}`,
      ...Array.from({ length: count }, (_, k) => `[${id}i${k}]${k ? `tpad=start=${k * 4}:start_mode=clone,` : ""}crop=${at(k + 1) - at(k)}:${ctx.height}:${at(k)}:0${k ? `,drawbox=x=0:y=0:w=${ctx.px(3)}:h=ih:c=black@0.55:t=fill` : ""}[${id}o${k}]`),
      `${Array.from({ length: count }, (_, k) => `[${id}o${k}]`).join("")}hstack=inputs=${count}:shortest=1[${to}]`,
    ], { rise: 0.1, fall: 0.2 }) } : null;
  } },
  /** Bild im Bild im Bild: Die Szene wiederholt sich nach innen, jedes Mal kleiner. */
  echo: { draw: (ctx) => {
    const late = calm(ctx), line = ctx.px(4);
    const scales = [0.74, 0.54, 0.385];
    return late.length ? { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split=4[${id}s0][${id}i0][${id}i1][${id}i2]`,
      ...scales.flatMap((s, k) => [`[${id}i${k}]${`tpad=start=${(k + 1) * 4}:start_mode=clone,`}scale=${even(ctx.width * s)}:${even(ctx.height * s)},setsar=1,drawbox=x=0:y=0:w=iw:h=ih:t=${line}:c=${k % 2 ? "0x8b5cf6" : GOLD}[${id}o${k}]`,
        `[${id}s${k}][${id}o${k}]overlay=(W-w)/2:(H-h)/2:shortest=1[${k === 2 ? to : `${id}s${k + 1}`}]`]),
    ], { rise: 0.12, fall: 0.15 }) } : null;
  } },
  /** Schwebendes Bild: Die Szene löst sich als Tafel vom Hintergrund und dreht sich leicht im Raum. */
  panel: { draw: (ctx) => {
    const late = calm(ctx, { tail: 0.7 });
    if (!late.length) return null;
    const { width: w, height: h } = ctx, line = ctx.px(5), edge = 4;
    const iw = even(w * 0.8), ih = even(h * 0.8);
    const turn = `(0.11*(${late.map(({ t, end }) => `if(between(on/${ctx.fps},${n(t)},${n(end)}),1-2*(on/${ctx.fps}-${n(t)})/${n(end - t)},0)`).join("+")}))`;
    const l = `max(0,${turn})`, r = `max(0,-${turn})`;
    return { graph: twin(ctx, late, (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}a]gblur=sigma=${ctx.px(30)}:enable='${inside(late)}',eq=brightness=-0.2:saturation=0.7[${id}c]`,
      `[${id}b]scale=${iw}:${ih},setsar=1,drawbox=x=0:y=0:w=iw:h=ih:t=${line}:c=${GOLD},format=yuva420p,pad=${iw + 2 * edge}:${ih + 2 * edge}:${edge}:${edge}:color=black@0,` +
        `perspective=x0='W*${l}*0.35':y0='H*${l}':x1='W-W*${r}*0.35':y1='H*${r}':x2='W*${l}*0.35':y2='H-H*${l}':x3='W-W*${r}*0.35':y3='H-H*${r}':sense=destination:eval=frame[${id}d]`,
      `[${id}c][${id}d]overlay=(W-w)/2:(H-h)/2[${to}]`,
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

  // Der entscheidende Kill -----------------------------------------------------------------------------------------------------
  /** Herzschlag: Vor dem letzten Kill pocht der Bildrand dunkelrot, immer schneller, und verstummt vor dem Schuss. */
  heart: { draw: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 1) return null;
    const beats = [];
    for (let t = top.t - 0.55, gap = 0.5; t > Math.max(0.05, top.t - 4) && beats.length < 7; t -= gap, gap += 0.06) beats.push(t);
    const other = ctx.hits.filter((h) => h !== top);
    const clear = beats.filter((t) => !other.some((h) => t > h.t - 0.55 && t < h.t + 0.3));
    if (!clear.length) return null;
    const at = clear.flatMap((t) => [[t, 1], [t + 0.17, 0.6]]).map(([t, v]) => `if(gte(t,${n(t)}),${n(v)}*min(1,(t-${n(t)})/0.05)*exp(-9*max(0,t-${n(t + 0.05)})),0)`).join("+");
    const end = top.t - 0.12;
    return { graph: (from, to, id) => cover(ctx, from, to, id, `${plate(ctx.width, ctx.height, ctx.fps, "255*clip((hypot((X-W/2)/W,(Y-H/2)/H)-0.24)/0.36,0,1)")},${still(ctx)},${dim(`1-min(1,${at})`)}`, "0x6a000c", `between(t,${n(Math.max(0, clear.at(-1) - 0.05))},${n(end)})`) };
  } },
  /** Engpass: Vor dem letzten Kill schieben sich dunkle Wände herein, danach geben sie das Bild frei. */
  narrow: { draw: (ctx) => {
    const top = peak(ctx);
    if (!top || top.t < 1) return null;
    const a = Math.max(0, top.t - 2), b = top.t - 0.35, c = top.t + 0.3, w = even(ctx.width * 0.17);
    const open = `if(lt(t,${n(b)}),max(0,(t-${n(a)})/${n(b - a)})*max(0,(t-${n(a)})/${n(b - a)}),if(lt(t,${n(c)}),1,exp(-5*(t-${n(c)}))))`;
    const wall = (flip) => `${plate(w, ctx.height, ctx.fps, "210+45*clip((W*0.75-X)/(W*0.75),0,1)")}${flip ? ",hflip" : ""}`;
    return { graph: (from, to, id) => [
      ...["l", "r"].flatMap((s) => [`${wall(s === "r")}[${id}${s}m]`, `color=c=0x0a0712:s=${w}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)},drawbox=x=${s === "l" ? w - ctx.px(4) : 0}:y=0:w=${ctx.px(4)}:h=ih:c=${GOLD}:t=fill[${id}${s}c]`, `[${id}${s}c][${id}${s}m]alphamerge[${id}${s}]`]),
      `[${from}][${id}l]overlay=x='-w+w*(${open})':y=0:eval=frame:enable='gte(t,${n(a)})'[${id}x]`, `[${id}x][${id}r]overlay=x='W-w*(${open})':y=0:eval=frame:enable='gte(t,${n(a)})',format=yuv420p[${to}]`,
    ] };
  } },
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
  /** Nachhall: Der letzte Schuss klingt wie in einer großen Halle aus. */
  hall: { draw: () => null, audio: (ctx) => {
    const top = peak(ctx);
    if (!top || ctx.duration - top.t < 0.8) return null;
    const a = Math.max(0, top.t - 0.14), wait = 0.16;
    return (from, to, id) => [`[${from}]asplit[${id}a][${id}b]`,
      `[${id}b]atrim=start=${n(a)}:end=${n(a + 0.34)},asetpts=PTS-STARTPTS,afade=t=out:st=0.2:d=0.14,apad=pad_dur=2.6,aecho=0.8:0.9:61|113|181|257|347|449|563:0.8|0.72|0.64|0.56|0.5|0.44|0.38,aecho=0.8:0.9:310|590|890|1230|1610:0.7|0.55|0.42|0.3|0.2,highpass=f=120,lowpass=f=3000,volume=0.7,afade=t=out:st=0.8:d=2.1,adelay=${Math.round((a + wait) * 48000)}S:all=1[${id}c]`,
      `[${id}a][${id}c]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=false[${to}]`];
  } },

  // Stimmung in der Luft ---------------------------------------------------------------------------------------------------------
  dust: { both: true, draw: drift([
    { cell: 84, share: 0.5, size: [0.045, 0.085], soft: 0.9, seed: 11, low: 0.45, colour: "0xffecc8", move: [0.012, -0.01] },
    { cell: 210, share: 0.5, size: [0.045, 0.085], soft: 1, seed: 23, low: 0.35, colour: "0xffe0a8", move: [-0.02, -0.022] },
  ]) },
  embers: { both: true, draw: drift([
    { cell: 120, share: 0.55, size: [0.04, 0.07], soft: 0.5, seed: 31, colour: "0xffc05a", move: [0.03, -0.22], streak: [1.5, 0.6] },
    { cell: 230, share: 0.6, size: [0.035, 0.065], soft: 0.6, seed: 47, colour: "0xff7d22", move: [-0.05, -0.38], streak: [1.6, 0.55] },
  ], { grade: "colorbalance=rs=0.08:bs=-0.05:rm=0.04:bm=-0.03,eq=contrast=1.06:brightness=-0.07:saturation=0.9" }) },
  snow: { both: true, draw: drift([
    { cell: 84, share: 0.55, size: [0.06, 0.12], soft: 0.7, seed: 53, colour: "white", move: [0.02, 0.12] },
    { cell: 190, share: 0.5, size: [0.06, 0.12], soft: 0.9, seed: 61, colour: "white", move: [-0.05, 0.27] },
  ], { grade: "colorbalance=rs=-0.06:bs=0.1:rm=-0.08:bm=0.12:rh=-0.02:bh=0.05,eq=saturation=0.6:brightness=0.02" }) },
  rain: { both: true, draw: drift([
    { cell: 130, share: 0.75, size: [0.3, 0.46], soft: 0.9, seed: 71, low: 0.3, colour: "0xc9d8ff", move: [-0.12, 2.3], streak: [20, 1] },
    { cell: 230, share: 0.7, size: [0.3, 0.48], soft: 0.9, seed: 83, low: 0.4, colour: "0xdfe8ff", move: [-0.2, 3.4], streak: [30, 1] },
  ], { grade: "colorbalance=rs=-0.08:bs=0.1:rm=-0.12:bm=0.15,eq=saturation=0.5:brightness=-0.05:contrast=1.02" }) },
  bokeh: { both: true, draw: drift([
    { cell: 210, share: 0.6, size: [0.14, 0.3], soft: 0.22, seed: 97, low: 0.15, colour: "0xf6d68a", level: 0.55, move: [0.014, -0.016] },
    { cell: 340, share: 0.6, size: [0.14, 0.3], soft: 0.2, seed: 103, low: 0.15, colour: "0xa98bff", level: 0.45, move: [-0.016, -0.011] },
  ], { rim: 0.16 }) },
  /** Goldregen nur nach dem letzten Kill. */
  goldrain: { both: true, draw: drift([
    { cell: 110, share: 0.6, size: [0.07, 0.13], soft: 0.25, seed: 113, colour: "0xf7d774", move: [0.02, 0.3], streak: [1, 1.9] },
    { cell: 210, share: 0.6, size: [0.06, 0.11], soft: 0.25, seed: 127, colour: "0xefc96d", move: [-0.03, 0.5], streak: [1.7, 1] },
  ], { only: (ctx) => { const top = peak(ctx); return top ? `if(gte(t,${n(top.t + 0.3)}),min(1,(t-${n(top.t + 0.3)})/0.3),0)` : "0"; } }) },
  /** Nebel: Dunst zieht flach über den Boden. */
  haze: { both: true, draw: (ctx) => ({ graph: (from, to, id) => [
    ...clouds(ctx, `${id}k`, `${id}n`, 131, [4, 9], 0.3),
    // Mit seinem Spiegelbild daneben läuft der Dunst ohne Naht durch.
    `[${id}n]lutyuv=y='clip((val-60)*1.25,0,255)',split[${id}o][${id}p]`, `[${id}p]hflip[${id}q]`,
    `[${id}o][${id}q]hstack,${still(ctx)},scroll=h=${n(0.025 / ctx.fps)},crop=iw/2:ih:0:0[${id}w]`,
    `${plate(ctx.width, ctx.height, ctx.fps, "200*clip((Y/H-0.3)/0.5,0,1)")},${still(ctx)}[${id}v]`,
    `[${id}w][${id}v]blend=all_mode=multiply,${dim(`0.75*(${quiet(ctx)})`)},format=gray[${id}m]`,
    `color=c=0xd6d0dc:s=${ctx.width}x${ctx.height}:r=${ctx.fps}:d=${n(ctx.duration + 0.5)}[${id}c]`, `[${id}c][${id}m]alphamerge[${id}l]`, `[${from}][${id}l]overlay=0:0,format=yuv420p[${to}]`,
  ] }) },
  /** Lichtleck: Warmes Licht wandert vom Rand ins Bild, wie auf altem Film. */
  leak: { both: true, draw: (ctx) => ({ graph: (from, to, id) => [
    `color=c=black:s=${even(ctx.width / 4) * 2}x${even(ctx.height / 4)}:r=${ctx.fps}:d=1,trim=end_frame=1,format=gbrp,geq=` +
      ["r", "g", "b"].map((c, k) => `${c}='${[255, 105, 60][k]}*exp(-pow((X/W-0.13)/0.1,2)-pow((Y/H-0.3)/0.5,2))+${[255, 60, 150][k]}*exp(-pow((X/W-0.62)/0.09,2)-pow((Y/H-0.85)/0.55,2))'`).join(":") + `,${still(ctx)},scroll=h=${n(0.13 / ctx.fps)},crop=iw/2:ih:0:0,eq=brightness='-0.9*${quiet(ctx)}':saturation='1-${quiet(ctx)}':eval=frame,scale=${ctx.width}:${ctx.height},format=gbrp[${id}l]`,
    `[${from}]format=gbrp[${id}a]`, `[${id}a][${id}l]blend=all_mode=screen:all_opacity=0.8:shortest=1,format=yuv420p[${to}]`,
  ] }) },
  /** Sonnenstrahlen: Schräge Lichtbahnen fallen von oben durch die Szene. */
  rays: { both: true, draw: (ctx) => ({ graph: (from, to, id) => cover(ctx, from, to, id,
    `${plate(even(ctx.width / 2), even(ctx.height / 2), ctx.fps, "0*st(0,atan2(X+W*0.15,Y+H*0.5))+150*clip(0.5+0.34*sin(ld(0)*23)+0.3*sin(ld(0)*41+1)+0.2*sin(ld(0)*67+2),0,1)*clip(1.15-hypot(X/W,Y/H)*0.85,0,1)")},scale=${ctx.width}:${ctx.height},${still(ctx)},${dim(`max(0.16+0.16*sin(t*0.8),${quiet(ctx)})`)}`, "0xffe3ad") }) },

  // Übergänge --------------------------------------------------------------------------------------------------------------------
  /** Irisblende: Das Bild öffnet sich als Kreis um das Fadenkreuz. */
  iris: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*clip(hypot((X-W/2)/H,(Y-H/2)/H)/hypot(W/H/2,0.5),0,1)"), "black", { hard: 40, line: GOLD, width: 0.018 }) },
  /** Jalousie: Schräge Lamellen klappen nacheinander auf. */
  blinds: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*(0.62*mod((X+Y*0.35)/(W/9),1)+0.38*clip((X+Y*0.35)/(W+H*0.35),0,1))"), "0x120b1f", { hard: 30 }) },
  /** Röhre: Das Bild geht wie ein alter Fernseher aus einer hellen Linie auf und fällt am Ende zusammen. */
  tube: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*pow(abs(Y/H-0.5)*2,0.6)"), "black", { hard: 30, line: "0xe8e2ff", width: 0.03 }) },
  /** Tinte: Dunkle Tinte läuft vom Rand her auseinander und gibt das Bild frei. */
  ink: { both: true, draw: (ctx) => wipe(ctx, (id, to) => clouds(ctx, `${id}k`, to, 151, [7, 26], 0.42), "0x0b0614", { hard: 12 }) },
  /** Filmbrand: Ein glühender Rand frisst sich durchs schwarze Bild. */
  burn: { both: true, draw: (ctx) => wipe(ctx, (id, to) => [...clouds(ctx, `${id}k`, `${id}z`, 167, [4, 15], 0.3), `${plate(ctx.width, ctx.height, ctx.fps, "255*clip(hypot((X-W*0.5)/W,(Y-H*0.5)/H)*1.35,0,1)")}[${id}q]`, `[${id}z][${id}q]blend=all_mode=normal:all_opacity=0.45[${to}]`], "0x0a0300", { hard: 11, line: "0xff6a10", width: 0.07 }) },
  /** Mosaik: Kacheln springen in zufälliger Reihenfolge auf. */
  tiles: { both: true, draw: (ctx) => { const c = n(ctx.height / 9); return wipe(ctx, single(ctx, `255*${hash(`floor(X/${c})`, `floor(Y/${c})`, 179)}`), "0x1a0f2e", { hard: 14, line: "0x8b5cf6", width: 0.07 }); } },
  /** Uhrzeiger: Ein Strahl läuft einmal im Kreis und deckt die Szene auf. */
  clock: { both: true, draw: (ctx) => wipe(ctx, single(ctx, "255*mod((atan2(X-W/2,H/2-Y)+2*PI)/(2*PI),1)"), "0x0d0817", { hard: 60, line: GOLD, width: 0.007 }) },
  /** Zeichnung: Die Szene beginnt als Bleistiftskizze und wird Wirklichkeit. */
  sketch: { both: true, draw: (ctx) => {
    const { open } = gate(ctx, { stretch: 1.9 });
    const o = Math.min(open, (ctx.hits[0]?.t ?? Infinity) - BEFORE);
    return o > 0.2 ? { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`,
      `[${id}b]trim=duration=${n(o + 0.1)},split[${id}c][${id}d]`, `[${id}c]format=gray,gblur=sigma=1.2,edgedetect=low=0.03:high=0.08:mode=wires,dilation,negate,format=yuv420p[${id}e]`, `[${id}d]hue=s=0,eq=brightness=0.3:contrast=0.55[${id}f]`,
      `[${id}f][${id}e]blend=c0_mode=multiply:c1_mode=normal:c2_mode=normal,curves=r='0/0.12 1/0.98':g='0/0.1 1/0.95':b='0/0.14 1/0.87',format=yuva420p,fade=t=out:st=${n(o * 0.45)}:d=${n(o * 0.5)}:alpha=1[${id}l]`,
      `[${id}a][${id}l]overlay=0:0:eof_action=pass:enable='lt(t,${n(o)})',format=yuv420p[${to}]`,
    ] } : null;
  } },
  /** Pixel: Das Bild setzt sich aus groben Klötzen zusammen und zerfällt am Ende. */
  blocks: { both: true, draw: (ctx) => ({ filters: stairs(ctx, [96, 60, 36, 20, 10], (v) => `pixelize=w=${Math.max(2, ctx.px(v))}:h=${Math.max(2, ctx.px(v))}`) }) },
  /** Schärfe ziehen: Die Szene beginnt verschwommen und wird scharf, am Ende verschwimmt sie wieder. */
  focuspull: { both: true, draw: (ctx) => ({ filters: stairs(ctx, [46, 34, 24, 15, 8, 3], (v) => `gblur=sigma=${ctx.px(v)}`, { stretch: 1.35 }) }) },
  /** Durchflug: Die Kamera fliegt in die Szene hinein und am Ende weiter in die nächste. */
  through: { both: true, draw: (ctx) => {
    const { open, close, end } = gate(ctx);
    return { zoom: [open && "0.72*exp(-11*t)", close && `0.72*exp(-15*max(0,${n(end)}-t))`].filter(Boolean), filters: stairs(ctx, [26, 14, 6], (v) => `gblur=sigma=${ctx.px(v)}`, { stretch: 0.55 }) };
  } },
  /** Drehschnitt: Die Szene dreht sich herein und am Ende weiter hinaus. */
  spin: { both: true, draw: (ctx) => {
    const { open, close, end, on } = gate(ctx);
    if (!on) return null;
    const turn = [open && `1.9*exp(-${n(5.2 / open)}*t)`, close && `-1.9*exp(-${n(5.2 / close)}*max(0,${n(end)}-t))`].filter(Boolean).join("+").replace("+-", "-");
    return { graph: (from, to, id) => [
      `[${from}]split[${id}a][${id}b]`, `[${id}a]gblur=sigma=${ctx.px(44)}:enable='${on}'[${id}c]`,
      `[${id}b]gblur=sigma=${ctx.px(8)}:enable='lt(t,${n(open / 3)})+gt(t,${n(end - close / 3)})',format=yuva420p,rotate=a='${turn}':ow=iw:oh=ih:c=none:enable='${on}'[${id}d]`, `[${id}c][${id}d]overlay=0:0:enable='${on}',format=yuv420p[${to}]`,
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

  // Ganz oben ----------------------------------------------------------------------------------------------------------------------
  /** Kamerasucher: dünne Ecken, Drittellinien und ein roter Punkt, ohne Schrift. */
  finder: { draw: (ctx) => {
    const { width: w, height: h, px } = ctx, t = px(3), l = px(70), x0 = Math.round(w * 0.2), x1 = Math.round(w * 0.8), y0 = Math.round(h * 0.17), y1 = Math.round(h * 0.8);
    const box = (x, y, a, b, c, on = "") => `drawbox=x=${x}:y=${y}:w=${a}:h=${b}:c=${c}:t=fill${on ? `:enable='${on}'` : ""}`;
    const free = `lt(${quiet(ctx)},0.5)`;
    return { filters: [
      ...[[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].flatMap(([x, y, a, b]) => [box(a > 0 ? x : x - l, b > 0 ? y : y - t, l, t, "white@0.85"), box(a > 0 ? x : x - t, b > 0 ? y : y - l, t, l, "white@0.85")]),
      ...[1, 2].flatMap((k) => [box(Math.round(x0 + ((x1 - x0) * k) / 3), y0, px(1), y1 - y0, "white@0.28", free), box(x0, Math.round(y0 + ((y1 - y0) * k) / 3), x1 - x0, px(1), "white@0.28", free)]),
      box(x0 + px(24), y0 + px(24), px(20), px(20), "0xe3122c", "lt(mod(t,1),0.55)"),
    ] };
  } },
};
/** Ebenen mit eigenem Ton (die Musik läuft unverändert weiter). */
export const SOUND_LAYERS = Object.freeze(Object.keys(LAYERS).filter((id) => LAYERS[id].audio));
