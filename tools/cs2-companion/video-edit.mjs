/**
 * Edit-Stil für Highlight-Videos: Zeitlupe und Bildeffekte auf den Treffern, im harten Stil dazu knappere Szenen.
 *
 * Der Plan rechnet nur mit Zahlen (Dauer, Kill-Zeiten) und baut daraus feste FFmpeg-Filter. Kills werden nie
 * weggeschnitten; gekürzt wird nur Vor- und Nachlauf. Musik gehört nicht dazu (Nutzerentscheid 27.12.2026).
 */
export const EDIT_CAPABILITY = "video-edit-v1";
/** Weitere Stile (Nutzerwunsch 29.12.2026: „ein wenig mehr Auswahl“); ältere Companions kennen nur die ersten drei. */
export const EDIT_V2_CAPABILITY = "video-edit-v2";

/**
 * Stile und Zeitlupen-Stufen; nur anhängen, die Webseite kennt dieselben Kennungen.
 * `looks` färbt nur die Zeitlupe, `grade` die ganze Szene. `colour`: Farbe nur nach Treffern. `split`: Farbversatz auf
 * Treffern. `tunnel`: dunkler Rand um die Bildmitte nach Treffern.
 */
export const EDIT_STYLES = Object.freeze({
  clean: { punch: 0.035, flash: 0.1, shake: 0, bars: false, push: 0, looks: [], vignette: false, blur: false, tight: false },
  cinema: { punch: 0.05, flash: 0.22, shake: 0, bars: true, push: 0.07, looks: ["teal"], vignette: true, blur: false, tight: false },
  hard: { punch: 0.12, flash: 0.42, shake: 7, bars: true, push: 0.1, looks: ["mono", "red", "teal", "violet"], vignette: true, blur: true, tight: true },
  // Ab hier video-edit-v2.
  quick: { punch: 0.05, flash: 0.12, shake: 0, bars: false, push: 0, looks: [], vignette: false, blur: true, tight: true },
  neon: { punch: 0.07, flash: 0.2, shake: 3, bars: false, push: 0.07, looks: ["pink", "cyan"], vignette: true, blur: false, tight: false, grade: "neon", split: 7 },
  mono: { punch: 0.05, flash: 0.2, shake: 0, bars: true, push: 0.07, looks: [], vignette: true, blur: false, tight: false, grade: "mono", colour: true },
  retro: { punch: 0.03, flash: 0, shake: 2, bars: false, push: 0.05, looks: [], vignette: true, blur: false, tight: false, grade: "retro", split: 5 },
  gold: { punch: 0.045, flash: 0.16, shake: 0, bars: true, push: 0.07, looks: ["amber"], vignette: true, blur: false, tight: false, grade: "gold" },
  focus: { punch: 0.09, flash: 0.08, shake: 0, bars: false, push: 0.2, looks: [], vignette: false, blur: false, tight: false, grade: "crisp", tunnel: true },
});
export const SLOW_LEVELS = Object.freeze(["off", "few", "some", "all"]);

/** Aus dem Auftrag nur bekannte Kennungen; alles andere heißt „ohne Edit-Stil“. */
export function cleanEdit(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.hasOwn(EDIT_STYLES, value.style)) return null;
  return { style: value.style, slow: SLOW_LEVELS.includes(value.slow) ? value.slow : "off" };
}

/** Folgen Kills eines Spielers so dicht (Sekunden) aufeinander, sind sie eine Serie. */
const SERIES = 5;
/** So weit können zwei Kills derselben Runde höchstens auseinanderliegen (Rundenzeit plus Bombe). */
const ROUND = 160;

/**
 * Wo Zeitlupe hingehört (Nutzerwunsch 29.12.2026: „nur am Ende der Szene … oder wenn mehrere Kills nacheinander kommen“).
 * Der Demo-Manager legt für fast jeden Kill eine eigene Szene an, deshalb zählt der ganze Spielzug: `finale` ist der letzte
 * von mehreren Kills einer Runde und der letzte Kill im Video, `series` der letzte Kill einer schnellen Serie.
 */
function highlights(job) {
  const all = job.sequences.flatMap((s, scene) => (s.kills || []).map(([tick, count], i) => ({ steamId: s.steamId, tick, count, key: `${scene}:${i}` })));
  const finale = new Set(all.length ? [all.at(-1).key] : []);
  const series = new Set();
  for (const steamId of new Set(all.map((k) => k.steamId))) {
    const own = all.filter((k) => k.steamId === steamId).sort((a, b) => a.tick - b.tick);
    const gap = (a, b) => (b.tick - a.tick) / job.tickRate;
    const sameRound = (a, b) => Boolean(a && b) && b.count > a.count && gap(a, b) <= ROUND;
    const quick = (a, b) => sameRound(a, b) && gap(a, b) <= SERIES;
    own.forEach((k, i) => {
      if (sameRound(own[i - 1], k) && !sameRound(k, own[i + 1])) finale.add(k.key);
      if (quick(own[i - 1], k) && !quick(k, own[i + 1])) series.add(k.key);
    });
  }
  return { finale, series };
}

/**
 * Kills je Szene in Sekunden ab Szenenbeginn. Der Vorlauf bleibt ganz, wenn vor dem ersten Kill eine eigene Kamera
 * läuft (Spieler-Intro, Kamerafahrt) oder die Szene eine Deathcam ist.
 */
export function editScenes(job) {
  const { finale, series } = highlights(job);
  return job.sequences.map((s, scene) => ({
    kills: (s.kills || []).map(([tick, count], i) => ({
      t: (tick - s.startTick) / job.tickRate, count, series: series.has(`${scene}:${i}`), finale: finale.has(`${scene}:${i}`),
    })),
    keepHead: Boolean(s.deathcam) || (s.cuts || []).some((c) => c.kind !== "player" && c.tick < (s.kills?.[0]?.[0] ?? Infinity)),
  }));
}

/** Zeitlupe direkt ab dem Treffer: [Sekunden der Aufnahme, Tempo]. */
const SLOW = [[0.3, 0.34], [0.14, 0.55], [0.14, 0.8]];
const SLOW_FINAL = [[0.42, 0.32], [0.16, 0.5], [0.16, 0.8]];
const length = (steps) => steps.reduce((sum, [seconds]) => sum + seconds, 0);

/** Welche Kills Zeitlupe bekommen: `few` nur das Ende eines Spielzugs, `some` dazu schnelle Kill-Serien, `all` jeder mit genug Platz. */
function slowKills(kills, duration, level) {
  if (level === "off") return new Map();
  const picked = new Map();
  kills.forEach(({ t, series, finale }, i) => {
    const peak = finale || (series && level !== "few");
    if (!peak && level !== "all") return;
    const steps = peak ? SLOW_FINAL : SLOW;
    // Bis zum nächsten Kill bleibt Luft, damit dieser wieder in normalem Tempo fällt.
    const room = (i === kills.length - 1 ? duration - 0.05 : kills[i + 1].t - 0.18) - t;
    if (room < 0.35) return;
    const scale = Math.min(1, room / length(steps));
    picked.set(i, steps.map(([seconds, speed]) => [seconds * scale, speed]));
  });
  return picked;
}

/** Abschnitte `[von, bis, Tempo]` zwischen zwei Stellen der Aufnahme. */
function natural(from, to, kills, slow) {
  const out = [];
  let x = from;
  const push = (end, speed) => {
    const stop = Math.min(end, to);
    if (stop > x + 1e-9) out.push([x, stop, speed]);
    x = Math.max(x, stop);
  };
  for (const [i, steps] of slow) {
    const start = kills[i].t;
    if (start + length(steps) <= from || start >= to) continue;
    push(start, 1);
    let t = start;
    for (const [seconds, speed] of steps) push((t += seconds), speed);
  }
  push(to, 1);
  return out;
}

/** Knappe Stile („Hart“, „Schnell“): höchstens so viele Sekunden der Aufnahme vor dem ersten und nach dem letzten Kill. */
const HEAD = 2.6;
const TAIL = 2.4;

/**
 * Kompletter Plan. `parts` sind die fertigen Videoteile (`kind`, `duration`, `scene`), `scenes` liefert je Szene Kills in
 * Sekunden ab Szenenbeginn. Ergebnis je Teil: Abschnitte auf dem Bildraster und Treffer.
 */
export function planEdit({ parts, scenes, fps, edit }) {
  const frame = (t) => Math.round(t * fps);
  const result = [];
  let at = 0;
  for (const part of parts) {
    const start = at / fps;
    let pieces = [[0, part.duration, 1]];
    let kills = [];
    let slow = new Map();
    if (part.scene !== undefined) {
      const scene = scenes[part.scene];
      kills = scene.kills.filter(({ t }) => t >= 0 && t < part.duration);
      slow = slowKills(kills, part.duration, edit.slow);
      const tight = EDIT_STYLES[edit.style].tight && kills.length > 0;
      const from = tight && !scene.keepHead ? Math.max(0, kills[0].t - HEAD) : 0;
      const to = tight ? Math.min(part.duration, kills.at(-1).t + TAIL) : part.duration;
      pieces = natural(from, to, kills, slow);
    }
    // Auf das Bildraster runden; Fehler dürfen sich nicht aufsummieren.
    let t = start;
    let last = at;
    const segments = [];
    for (const [from, to, speed] of pieces) {
      t += (to - from) / speed;
      const end = Math.max(last, frame(t));
      if (end === last) {
        if (segments.length) segments.at(-1).to = to;
        continue;
      }
      segments.push({ from: segments.length && segments.at(-1).to < from ? segments.at(-1).to : from, to, frames: end - last });
      last = end;
    }
    const place = (x) => {
      let y = 0;
      for (const s of segments) {
        if (x < s.to || s === segments.at(-1)) return (y + Math.max(0, Math.min(1, (x - s.from) / (s.to - s.from))) * s.frames) / fps;
        y += s.frames;
      }
      return 0;
    };
    result.push({
      segments,
      duration: (last - at) / fps,
      frames: last - at,
      // Treffer in Sekunden ab Beginn dieses Teils im fertigen Video.
      hits: kills.map((k, i) => ({
        t: place(k.t),
        count: k.count,
        slow: slow.has(i) ? place(k.t + length(slow.get(i))) - place(k.t) : 0,
      })),
    });
    at = last;
  }
  return { parts: result, fps, duration: at / fps };
}

const n = (value) => Number(value.toFixed(5)).toString();

/** Zeitstempel eines Teils: stückweise gerade Kennlinie von Aufnahme- zu Videozeit. */
function clock(segments, fps) {
  const base = segments[0].from;
  let out = 0;
  let expression = "";
  let close = "";
  segments.forEach((s, i) => {
    const slope = s.frames / fps / (s.to - s.from);
    const line = `${n(out / fps)}+(T-${n(s.from - base)})*${n(slope)}`;
    if (i === segments.length - 1) expression += line;
    else (expression += `if(lt(T,${n(s.to - base)}),${line},`), (close += ")");
    out += s.frames;
  });
  return `(${expression}${close})/TB`;
}

const LOOKS = {
  teal: "colorbalance=rs=-0.14:gs=0.03:bs=0.14:rh=0.1:bh=-0.08",
  red: "colorbalance=rs=0.2:gs=-0.06:bs=-0.06:rm=0.14:gm=-0.05:bm=-0.05",
  violet: "colorbalance=rs=0.08:gs=-0.1:bs=0.2:rm=0.06:gm=-0.06:bm=0.1",
  mono: "hue=s=0.12",
  pink: "colorbalance=rs=0.05:gs=-0.02:bs=0.04:rm=0.12:gm=-0.06:bm=0.06",
  cyan: "colorbalance=rs=-0.06:gs=0.03:bs=0.05:rm=-0.14:gm=0.08:bm=0.1",
  amber: "colorbalance=rs=0.07:bs=-0.04:rm=0.1:bm=-0.1",
};
/** Farben der ganzen Szene; `px` rechnet Pixelwerte aus 1080 Zeilen auf die Bildhöhe um. */
const GRADES = {
  neon: () => "colorbalance=rs=0.02:gs=-0.03:bs=0.08:rm=0.02:gm=-0.1:bm=0.2:rh=-0.03:gh=-0.04:bh=0.12,eq=saturation=1.3:contrast=1.08",
  mono: () => "eq=contrast=1.14:gamma=0.97",
  retro: (px) =>
    `curves=r='0/0.07 0.5/0.54 1/0.97':g='0/0.05 0.5/0.5 1/0.92':b='0/0.09 0.5/0.46 1/0.82',eq=saturation=0.85:gamma=1.12:contrast=1.05,` +
    `chromashift=cbh=${px(3)}:crh=${-px(3)},drawgrid=w=0:h=${px(6)}:t=${px(2)}:c=black@0.1,noise=alls=9:allf=t`,
  gold: () => "colorbalance=rs=0.05:bs=-0.04:rm=0.08:gm=0.01:bm=-0.09:rh=0.05:gh=0.02:bh=-0.08,eq=saturation=1.08:contrast=1.04",
  crisp: () => "unsharp=5:5:0.5:5:5:0,eq=contrast=1.05",
};
/** Höchstens drei Blitze je Sekunde (Schutz bei Lichtempfindlichkeit). */
const FLASH_GAP = 0.36;

/** Bildeffekte eines Szenenteils in Videozeit; nur feste Filter und Zahlen aus dem Plan. */
export function editEffects({ part, style: name, fps, width, height, index }) {
  const style = EDIT_STYLES[name];
  // Jeder Szenenbeginn ist ein harter Schnitt und bekommt denselben kurzen Akzent wie ein Treffer.
  const cuts = [0];
  const pulse = (t, amount, speed) => `if(gte(t,${n(t)}),${n(amount)}*exp(${n(-speed)}*(t-${n(t)})),0)`;
  const sum = (list) => (list.length ? list.join("+") : "0");
  const zoom = [
    ...cuts.map((t) => pulse(t, style.punch * 1.6, 9)),
    ...part.hits.map((h) => pulse(h.t, style.punch * (h.count >= 3 ? 1.3 : 1), 7)),
    ...(style.push
      ? part.hits.filter((h) => h.slow).map((h) => `if(between(t,${n(h.t)},${n(h.t + h.slow)}),${n(style.push)}*(t-${n(h.t)})/${n(h.slow)},0)`)
      : []),
  ];
  let lastFlash = -1;
  const flashes = [...cuts.map((t) => [t, 0.8]), ...part.hits.map((h) => [h.t, h.count >= 3 ? 1.15 : 1])]
    .sort((a, b) => a[0] - b[0])
    .filter(([t]) => (lastFlash < 0 || t - lastFlash >= FLASH_GAP ? ((lastFlash = t), true) : false))
    .map(([t, power]) => pulse(t, style.flash * power, 14));
  const filters = [];
  // `perspective` rechnet mit Bruchteilen von Pixeln, darum ruckelt die langsame Fahrt nicht.
  if (zoom.length) {
    const frames = (text) => text.replaceAll("(t-", `(on/${fps}-`).replaceAll("gte(t,", `gte(on/${fps},`).replaceAll("between(t,", `between(on/${fps},`);
    const z = frames(sum(zoom));
    const jolt = style.shake
      ? frames(sum(part.hits.map((h) => pulse(h.t, (style.shake * height) / 1080, 11))))
      : "0";
    // z ist der Anteil, der links und rechts zusammen wegfällt; das Wackeln bleibt innerhalb dieses Rands.
    const mx = `(W*(${z})/2)`;
    const my = `(H*(${z})/2)`;
    const sx = style.shake ? `+(${jolt})*sin(on*2.4)*0.8` : "";
    const sy = style.shake ? `+(${jolt})*cos(on*3.1)*0.8` : "";
    filters.push(
      `perspective=x0='${mx}${sx}':y0='${my}${sy}':x1='W-${mx}${sx}':y1='${my}${sy}':x2='${mx}${sx}':y2='H-${my}${sy}':` +
        `x3='W-${mx}${sx}':y3='H-${my}${sy}':interpolation=linear:sense=source:eval=frame`,
    );
  }
  const slow = part.hits.filter((h) => h.slow);
  slow.forEach((h, i) => {
    if (!style.looks.length) return;
    filters.push(`${LOOKS[style.looks[(index + i) % style.looks.length]]}:enable='between(t,${n(h.t)},${n(h.t + h.slow)})'`);
  });
  if (style.grade) filters.push(GRADES[style.grade]((value) => Math.max(1, Math.round((value * height) / 1080))));
  // Farbe kommt mit dem Treffer zurück, bleibt in der Zeitlupe und verblasst danach.
  if (style.colour) {
    const back = part.hits.map((h) => `if(gte(t,${n(h.t)}),exp(-2*max(0,t-${n(h.t + Math.max(h.slow, 0.5))})),0)`);
    filters.push(`hue=s='min(1,${sum(back)})'`);
  }
  if (style.split) {
    const shift = Math.max(1, Math.round((style.split * height) / 1080));
    part.hits.forEach((h) => filters.push(`chromashift=cbh=${shift}:crh=${-shift}:enable='between(t,${n(h.t)},${n(h.t + 0.16)})'`));
  }
  // Kurzer Wischer am harten Schnitt. `tmix` ginge auch, verschluckt aber die ersten Bilder.
  if (style.blur) filters.push("gblur=sigma=16:sigmaV=1:enable='lt(t,0.05)'", "gblur=sigma=6:sigmaV=0.6:enable='between(t,0.05,0.1)'");
  if (flashes.length) filters.push(`eq=brightness='min(0.6,${sum(flashes)})':eval=frame`);
  if (style.vignette) filters.push("vignette=angle=PI/6");
  if (style.tunnel && part.hits.length) {
    const dark = part.hits.map((h) => `if(gte(t,${n(h.t)}),min(1,(t-${n(h.t)})/0.12)*exp(-3*max(0,t-${n(h.t + Math.max(h.slow, 0.35))})),0)`);
    filters.push(`vignette=angle='PI/12+PI/5.5*min(1,${sum(dark)})':eval=frame`);
  }
  if (style.bars && slow.length && width > height) {
    // Kinobalken fahren zur Zeitlupe ein und danach wieder heraus.
    const bar = 2 * Math.round((height * 0.105) / 2);
    const open = slow
      .map((h) => `if(between(t,${n(h.t - 0.12)},${n(h.t + h.slow + 0.25)}),min(1,min((t-${n(h.t - 0.12)})/0.18,(${n(h.t + h.slow + 0.25)}-t)/0.25)),0)`)
      .join("+");
    return { filters: filters.join(","), bars: { height: bar, open: `min(1,${open})` } };
  }
  return { filters: filters.join(","), bars: null };
}

/** Ton eines Abschnitts: Zeitlupe klingt hörbar tiefer, der Übergang zurück behält die Tonhöhe. */
function sound(speed) {
  if (Math.abs(speed - 1) < 0.004) return "";
  if (speed >= 0.75) return `,atempo=${n(speed)}`;
  return `,asetrate=${Math.round(48000 * speed)},aresample=48000`;
}

/** Fertiger Graph aus dem Plan: [v] und [a], gleiche Form wie `rewindCuts()`. */
export function editGraph(plan, parts, { edit, width, height }) {
  const { fps } = plan;
  const chains = [];
  let inputs = "";
  let scene = 0;
  plan.parts.forEach((part, i) => {
    const { segments, frames } = part;
    const from = segments[0].from;
    const to = segments.at(-1).to;
    const untouched = segments.length === 1 && from === 0 && Math.abs((to * fps) / frames - 1) < 1e-3;
    const timed = untouched
      ? `trim=end_frame=${frames},setpts=PTS-STARTPTS`
      : `trim=start=${n(from)}:end=${n(to)},setpts=PTS-STARTPTS,setpts='${clock(segments, fps)}',fps=${fps}`;
    const steady = `tpad=stop_mode=clone:stop=${fps},trim=end_frame=${frames},setpts=PTS-STARTPTS,setsar=1`;
    const video = `[${i}:v:0]${timed},${steady},format=yuv420p`;
    const done = parts[i].overlay ? `g${i}` : `v${i}`;
    const effects =
      parts[i].scene !== undefined
        ? editEffects({ part, style: edit.style, fps, width, height, index: scene++ })
        : { filters: "", bars: null };
    const label = effects.bars ? `e${i}` : done;
    chains.push(`${video}${effects.filters ? "," + effects.filters : ""},format=yuv420p[${label}]`);
    if (effects.bars) {
      const { height: bar, open } = effects.bars;
      const strip = `color=c=black:s=${width}x${bar}:r=${fps}:d=${n(part.duration + 1)},format=yuv420p`;
      chains.push(`${strip}[t${i}]`, `${strip}[b${i}]`);
      chains.push(`[e${i}][t${i}]overlay=x=0:y='-h+h*(${open})':eval=frame:eof_action=pass[o${i}]`);
      chains.push(`[o${i}][b${i}]overlay=x=0:y='H-h*(${open})':eval=frame:eof_action=pass,format=yuv420p[${done}]`);
    }
    // Das TecMon-Overlay läuft im selben Tempo mit, liegt aber unverändert über Effekten und Kinobalken.
    if (parts[i].overlay) {
      chains.push(`[${i}:v:1]fps=${fps},${timed},${steady},scale=${width}:${height},format=yuva420p[h${i}]`);
      chains.push(`[g${i}][h${i}]overlay=0:0:eof_action=repeat,format=yuv420p[v${i}]`);
    }
    // Jeder Tonabschnitt bekommt genau die Länge seiner Bilder.
    const samples = (f) => Math.round((f * 48000) / fps);
    const source = `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,apad=pad_dur=2`;
    const cuts = segments.length > 1 ? segments.map((_, k) => `[s${i}_${k}]`).join("") : "";
    if (cuts) chains.push(`${source},asplit=${segments.length}${cuts}`);
    segments.forEach((s, k) => {
      const speed = (s.to - s.from) / (s.frames / fps);
      const size = samples(s.frames);
      const fade = segments.length > 1 ? `,afade=t=in:d=0.004,afade=t=out:st=${n(Math.max(0, size / 48000 - 0.004))}:d=0.004` : "";
      chains.push(
        `${cuts ? `[s${i}_${k}]` : source + ","}atrim=start=${n(s.from)}:end=${n(s.to + 0.05)},asetpts=PTS-STARTPTS${sound(speed)}` +
          `,apad=whole_len=${size},atrim=end_sample=${size},asetpts=N/SR/TB${fade}[a${i}_${k}]`,
      );
    });
    chains.push(
      segments.length > 1
        ? `${segments.map((_, k) => `[a${i}_${k}]`).join("")}concat=n=${segments.length}:v=0:a=1[a${i}]`
        : `[a${i}_0]anull[a${i}]`,
    );
    inputs += `[v${i}][a${i}]`;
  });
  return {
    graph: chains.join(";") + `;${inputs}concat=n=${plan.parts.length}:v=1:a=1[v][a]`,
    duration: plan.duration,
  };
}
