/**
 * Edit-Stil für Highlight-Videos: Szenen so zuschneiden und im Tempo führen, dass Schnitte und Kills auf den Schlägen
 * eines Songs liegen, dazu Zeitlupe und Bildeffekte auf den Treffern.
 *
 * Der Plan rechnet nur mit Zahlen (Dauer, Kill-Zeiten, Schläge) und baut daraus feste FFmpeg-Filter. Kills werden nie
 * weggeschnitten; gekürzt wird nur Vor- und Nachlauf. Passt ein Kill auf keinen Schlag, läuft er einfach mit.
 */
export const EDIT_CAPABILITY = "video-edit-v1";

/** Stile und Zeitlupen-Stufen; nur anhängen, die Webseite kennt dieselben Kennungen. */
export const EDIT_STYLES = Object.freeze({
  clean: { punch: 0.035, flash: 0.1, shake: 0, bars: false, push: 0, looks: [], vignette: false, blur: false },
  cinema: { punch: 0.05, flash: 0.22, shake: 0, bars: true, push: 0.07, looks: ["teal"], vignette: true, blur: false },
  hard: { punch: 0.12, flash: 0.42, shake: 7, bars: true, push: 0.1, looks: ["mono", "red", "teal", "violet"], vignette: true, blur: true },
});
export const SLOW_LEVELS = Object.freeze(["off", "few", "some", "all"]);

/** Aus dem Auftrag nur bekannte Kennungen; alles andere heißt „ohne Edit-Stil“. */
export function cleanEdit(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.hasOwn(EDIT_STYLES, value.style)) return null;
  return { style: value.style, slow: SLOW_LEVELS.includes(value.slow) ? value.slow : "off" };
}

/**
 * Kills je Szene in Sekunden ab Szenenbeginn. Der Vorlauf bleibt ganz, wenn vor dem ersten Kill eine eigene Kamera
 * läuft (Spieler-Intro, Kamerafahrt) oder die Szene eine Deathcam ist.
 */
export const editScenes = (job) =>
  job.sequences.map((s) => ({
    kills: (s.kills || []).map(([tick, count, hs]) => ({ t: (tick - s.startTick) / job.tickRate, count, headshot: hs === 1 })),
    keepHead: Boolean(s.deathcam) || (s.cuts || []).some((c) => c.kind !== "player" && c.tick < (s.kills?.[0]?.[0] ?? Infinity)),
  }));

/** Zeitlupe direkt ab dem Treffer: [Sekunden der Aufnahme, Tempo]. */
const SLOW = [[0.3, 0.34], [0.14, 0.55], [0.14, 0.8]];
const SLOW_FINAL = [[0.42, 0.32], [0.16, 0.5], [0.16, 0.8]];
const length = (steps) => steps.reduce((sum, [seconds]) => sum + seconds, 0);

/** Welche Kills Zeitlupe bekommen: `few` nur der letzte je Szene, `some` dazu Kopfschüsse, `all` jeder mit genug Platz. */
function slowKills(kills, duration, level) {
  if (level === "off") return new Map();
  const picked = new Map();
  kills.forEach(({ t, headshot }, i) => {
    const last = i === kills.length - 1;
    if (!last && !(level === "all" || (level === "some" && headshot))) return;
    const steps = last ? SLOW_FINAL : SLOW;
    // Bis zum nächsten Kill bleibt Luft, damit dieser wieder in normalem Tempo fällt.
    const room = (last ? duration - 0.05 : kills[i + 1].t - 0.18) - t;
    if (room < 0.35) return;
    const scale = Math.min(1, room / length(steps));
    picked.set(i, steps.map(([seconds, speed]) => [seconds * scale, speed]));
  });
  return picked;
}

/** Abschnitte zwischen zwei Stellen der Aufnahme mit ihrem Tempo ohne Anpassung an den Song. */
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
const lasting = (pieces) => pieces.reduce((sum, [a, b, speed]) => sum + (b - a) / speed, 0);

/** So weit darf das Tempo einer Strecke abweichen, damit sie auf einen Schlag passt. */
const FASTEST = 1.28;
const SLOWEST = 0.82;
const bend = (m) => 9 * Math.log(m) ** 2;

/**
 * Eine Szene ab Videosekunde `start`. `grid(q)` liefert die Zeit des halben Schlags q (0, 1, 2 …), `first` den ersten
 * halben Schlag nach dem Start. Ergebnis: Abschnitte `[von, bis, Tempo]` und die Kills auf einem Schlag.
 */
function planScene({ duration, kills, slow, start, grid, keepHead, maxHead }) {
  if (!grid) return { pieces: natural(0, duration, kills, slow), onBeat: [] };
  const time = grid.time;
  const cost = (q) => (q % 2 ? 0.8 : (q / 2 - grid.downbeat) % 4 === 0 ? 0 : 0.18);
  const from = grid.after(start);
  const states = kills.map(() => new Map());
  const put = (map, q, value) => {
    const old = map.get(q);
    if (!old || value.cost < old.cost) map.set(q, value);
  };
  /** Halbe Schläge, die von `t` aus mit erlaubtem Tempo erreichbar sind. */
  const reach = (t, seconds) => {
    const list = [];
    for (let q = Math.max(from, grid.after(t + seconds / FASTEST)); time(q) <= t + seconds / SLOWEST + 1e-6; q++) list.push(q);
    return list;
  };
  kills.forEach((kill, j) => {
    // Vorlauf bis zum ersten Kill auf einem Schlag: lieber kürzen als das Tempo ändern.
    const before = natural(0, kill.t, kills, slow);
    if (j === 0) {
      const most = Math.min(kill.t, keepHead ? kill.t : maxHead);
      for (let q = from; time(q) - start <= kill.t / SLOWEST + 1e-6; q++) {
        const want = time(q) - start;
        if (want < Math.min(0.45, kill.t)) continue;
        const cut = Math.min(kill.t, want);
        const m = cut / want;
        const lost = kill.t - cut;
        const long = Math.max(0, cut - most);
        put(states[0], q, {
          cost: cost(q) + bend(m) + (keepHead ? 1.5 : 0.12) * lost + 1.2 * long + Math.max(0, Math.min(1.5, kill.t) - cut) * 2.5,
          pieces: natural(kill.t - cut, kill.t, kills, slow).map(([a, b]) => [a, b, m]),
          onBeat: [0],
        });
      }
    } else {
      const seconds = lasting(before);
      for (const q of reach(start, seconds)) {
        const m = seconds / (time(q) - start);
        put(states[j], q, { cost: cost(q) + bend(m) + 1.1 * j, pieces: before.map(([a, b, s]) => [a, b, s * m]), onBeat: [j] });
      }
    }
    for (let i = 0; i < j; i++) {
      const between = natural(kills[i].t, kill.t, kills, slow);
      const seconds = lasting(between);
      for (const [p, state] of states[i])
        for (const q of reach(time(p), seconds)) {
          if (q <= p) continue;
          const m = seconds / (time(q) - time(p));
          put(states[j], q, {
            cost: state.cost + cost(q) + bend(m) + 1.1 * (j - i - 1),
            pieces: [...state.pieces, ...between.map(([a, b, s]) => [a, b, s * m])],
            onBeat: [...state.onBeat, j],
          });
        }
    }
  });

  let best = null;
  const finish = (state, t, x, minimum) => {
    const rest = natural(x, duration, kills, slow);
    const seconds = lasting(rest);
    for (let q = grid.after(t); time(q) - t <= seconds / SLOWEST + 1e-6; q++) {
      if (q % 2) continue;
      const want = time(q) - t;
      const m = Math.min(1, seconds / want);
      // Nachlauf in Originaltempo kürzen, bis die Szene genau auf dem Schlag endet.
      const pieces = [];
      let left = want;
      for (const [a, b, s] of rest) {
        const span = Math.min(b - a, left * s * m);
        if (span > 1e-6) pieces.push([a, a + span, s * m]);
        left -= span / (s * m);
        if (left <= 1e-6) break;
      }
      const beat = q / 2 - grid.downbeat;
      const total =
        state.cost + bend(m) + (beat % 4 === 0 ? 0 : beat % 2 === 0 ? 0.12 : 0.45) +
        0.12 * Math.max(0, seconds - want) + 3 * Math.max(0, Math.min(minimum, seconds) - want);
      if (!best || total < best.cost) best = { cost: total, pieces: [...state.pieces, ...pieces], onBeat: state.onBeat };
    }
  };
  const last = kills.length - 1;
  if (last < 0) finish({ cost: 0, pieces: [], onBeat: [] }, start, 0, 2);
  // Auch wenn die letzten Kills zu dicht für eigene Schläge liegen, bleiben sie vollständig im Bild.
  for (let i = last; i >= 0; i--)
    for (const [q, state] of states[i]) {
      const tail = lasting(natural(kills[i].t, kills[last].t, kills, slow));
      const after = slow.has(last) ? 1.6 : 1.1;
      finish({ ...state, cost: state.cost + 1.1 * (last - i) }, time(q), kills[i].t, tail + after);
    }
  return best || { pieces: natural(0, duration, kills, slow), onBeat: [] };
}

/** Zeitpunkte der Schläge im Video, wenn der Song an `offset` beginnt und an einer Eins zurückspringt. */
export function songGrid(song, offset, seconds) {
  const { beats, downbeat, end } = song;
  const loopFrom = [...song.drops].filter((d) => d + 16 <= end).sort((a, b) => a - b)[0] ?? downbeat;
  const pieces = [];
  const times = [];
  let at = Math.max(0, -offset);
  let from = Math.max(0, offset);
  let index = beats.findIndex((b) => b >= from - 1e-6);
  if (index < 0) index = 0;
  // `shift` hält die Zählung im Takt: Eins ist jeder Schlag, dessen Nummer minus `down` durch vier teilbar ist.
  const down = (((downbeat - index) % 4) + 4) % 4;
  while (at < seconds + 4) {
    const stop = end > index ? end : beats.length - 1;
    for (let i = index; i < stop; i++) times.push(at + beats[i] - from);
    pieces.push({ at, from, to: beats[stop] });
    at += beats[stop] - from;
    from = beats[loopFrom];
    index = loopFrom;
    if (!(beats[end] > from + 1)) break;
  }
  const time = (q) => {
    const i = Math.floor(q / 2);
    if (i + 1 < times.length) return q % 2 ? (times[i] + times[i + 1]) / 2 : times[i];
    const step = times.at(-1) - times.at(-2);
    return times.at(-1) + (q / 2 - times.length + 1) * step;
  };
  const after = (t) => {
    let low = 0;
    let high = Math.max(4, times.length * 2);
    while (time(high) <= t) high *= 2;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (time(middle) > t + 0.02) high = middle;
      else low = middle + 1;
    }
    return low;
  };
  return { time, after, downbeat: down, pieces, times };
}

/** Song so legen, dass ein Drop auf den ersten Kill (oder die erste Szene) fällt. */
function songOffset(song, moment, seconds) {
  const beat = 60 / song.bpm;
  const usable = song.drops.filter((d) => song.beats[d] >= moment);
  // Bei langen Videos lieber einen frühen Drop, damit der Song selten zurückspringen muss.
  const enough = usable.find((d) => song.beats[song.end] - song.beats[d] >= Math.min(seconds, 60));
  const pick = enough ?? usable[0] ?? [...song.drops].sort((a, b) => b - a)[0];
  if (pick !== undefined) return song.beats[pick] - moment;
  // Kein klarer Drop: eine Eins nach dem Vorspiel nehmen.
  let i = song.downbeat;
  while (i + 4 < song.end && song.beats[i] < Math.max(moment, 16 * beat)) i += 4;
  return song.beats[i] - moment;
}

/**
 * Kompletter Plan. `parts` sind die fertigen Videoteile (`kind`, `duration`, `scene`), `scenes` liefert je Szene Kills in
 * Sekunden ab Szenenbeginn. Ergebnis je Teil: Abschnitte auf dem Bildraster, dazu Song-Lage und Treffer.
 */
export function planEdit({ parts, scenes, fps, edit = null, song = null }) {
  const level = edit?.slow ?? "off";
  const frame = (t) => Math.round(t * fps);
  const lead = parts.findIndex((p) => p.scene !== undefined);
  const before = parts.slice(0, Math.max(0, lead)).reduce((sum, p) => sum + frame(p.duration) / fps, 0);
  const raw = parts.reduce((sum, p) => sum + p.duration, 0);
  const maxHead = edit?.style === "hard" ? 2.6 : 4.5;
  let offset = 0;
  let grid = null;
  if (song) {
    const beat = 60 / song.bpm;
    const scene = scenes[parts[lead]?.scene];
    const first = scene?.kills[0]?.t ?? 0;
    // Ganze Schläge Vorlauf, dann sitzt schon der Beginn der ersten Szene im Takt.
    const head = scene?.keepHead ? first : Math.min(first, maxHead);
    const count = Math.floor(head / beat + 0.02);
    offset = songOffset(song, before + (count >= 1 ? count * beat : head), raw);
    grid = songGrid(song, offset, raw * 2.5);
  }
  const result = [];
  let at = 0;
  for (const part of parts) {
    const start = at / fps;
    let pieces;
    let kills = [];
    let onBeat = [];
    let slow = new Map();
    if (part.scene !== undefined) {
      const scene = scenes[part.scene];
      kills = scene.kills.filter(({ t }) => t >= 0 && t < part.duration);
      slow = slowKills(kills, part.duration, level);
      ({ pieces, onBeat } = planScene({ duration: part.duration, kills, slow, start, grid, keepHead: scene.keepHead, maxHead }));
    } else {
      let speed = 1;
      // Spielerwechsel leicht strecken oder raffen, damit die nächste Szene auf einem Schlag beginnt.
      if (grid && part.kind.startsWith("switch")) {
        const options = [];
        for (let q = grid.after(start + part.duration / 1.35); grid.time(q) - start <= part.duration / 0.7; q++)
          if (q % 2 === 0) options.push(part.duration / (grid.time(q) - start));
        speed = options.sort((a, b) => Math.abs(Math.log(a)) - Math.abs(Math.log(b)))[0] ?? 1;
      }
      pieces = [[0, part.duration, speed]];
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
      start,
      duration: (last - at) / fps,
      frames: last - at,
      // Treffer in Sekunden ab Beginn dieses Teils im fertigen Video.
      hits: kills.map((k, i) => ({
        t: place(k.t),
        count: k.count,
        onBeat: onBeat.includes(i),
        slow: slow.has(i) ? place(k.t + length(slow.get(i))) - place(k.t) : 0,
      })),
    });
    at = last;
  }
  return { parts: result, fps, duration: at / fps, starts: result.map((p) => p.start), offset, grid };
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
  // Kurzer Wischer am harten Schnitt. `tmix` ginge auch, verschluckt aber die ersten Bilder und damit den Takt.
  if (style.blur) filters.push("gblur=sigma=16:sigmaV=1:enable='lt(t,0.05)'", "gblur=sigma=6:sigmaV=0.6:enable='between(t,0.05,0.1)'");
  if (flashes.length) filters.push(`eq=brightness='min(0.6,${sum(flashes)})':eval=frame`);
  if (style.vignette) filters.push("vignette=angle=PI/6");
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

/** Ton eines Abschnitts: kleine Tempowechsel ohne andere Tonhöhe, Zeitlupe hörbar tiefer. */
function sound(speed) {
  if (Math.abs(speed - 1) < 0.004) return "";
  if (speed >= 0.75) return `,atempo=${n(speed)}`;
  return `,asetrate=${Math.round(48000 * speed)},aresample=48000`;
}

/** Fertiger Graph aus dem Plan: [v] und [a], gleiche Form wie `rewindCuts()`. */
export function editGraph(plan, parts, { edit = null, width, height }) {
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
      edit && parts[i].scene !== undefined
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
    starts: plan.starts,
  };
}

const SONG_GAIN = { low: [1, 0.4], normal: [0.85, 0.75], high: [0.6, 1.1] };

/** Song (Eingang `input`) unter den Ton legen: springt auf einer Eins zurück, blendet ein und am Videoende aus. */
export function mixSong(graph, input, song, plan, level) {
  const [game, music] = SONG_GAIN[level] ?? SONG_GAIN.normal;
  const gain = music * Math.min(4, Math.max(0.25, 0.2 / song.level));
  const pieces = plan.grid.pieces.filter((p) => p.at < plan.duration);
  const names = pieces.map((_, i) => `[m${i}]`).join("");
  const cut = pieces
    .map((p, i) => {
      const size = p.to - p.from;
      // Der erste Teil darf später beginnen, wenn der Drop im Song früher kommt als der erste Kill im Video.
      const wait = i === 0 && p.at > 0 ? `,adelay=${Math.round(p.at * 1000)}:all=1` : "";
      const join = i ? "afade=t=in:d=0.006," : "";
      return `[m${i}]atrim=start=${n(p.from)}:end=${n(p.to)},asetpts=PTS-STARTPTS,${join}afade=t=out:st=${n(size - 0.006)}:d=0.006${wait}[p${i}]`;
    })
    .join(";");
  const out = Math.max(0, plan.duration - 3);
  return (
    graph +
    `;[${input}:a]aresample=48000,aformat=channel_layouts=stereo,asplit=${pieces.length}${names};${cut};` +
    `${pieces.map((_, i) => `[p${i}]`).join("")}concat=n=${pieces.length}:v=0:a=1,volume=${n(gain)},` +
    `afade=t=in:st=${n(pieces[0].at)}:d=1.8,afade=t=out:st=${n(out)}:d=3,apad[music]` +
    `;[a]volume=${game},asplit=2[game][key]` +
    ";[music][key]sidechaincompress=threshold=0.16:ratio=2:attack=8:release=160[bed]" +
    ";[game][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=disabled[mix]"
  );
}
