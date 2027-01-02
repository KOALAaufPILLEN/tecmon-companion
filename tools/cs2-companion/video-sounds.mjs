/**
 * Soundeffekte für Fragmovies (`video-edit-v6`, Nutzerwunsch 01.01.2027: „ein richtig geiles musikkalisches Fragmovie … mit krassen
 * sfx sachen“). Alles entsteht beim Rechnen in FFmpeg aus Sinus und Rauschen: keine Tondateien, keine fremden Aufnahmen, also auch
 * keine Rechte Dritter. Der Schuss bleibt der lauteste Ton: Wuchtige Effekte setzen erst kurz danach ein, Anläufe hören kurz davor auf.
 */
/**
 * Letzte Stufe vor dem Komprimieren: begrenzt auf −1,9 dB, auch zwischen zwei Abtastwerten (darum vierfach abgetastet). Der Abstand
 * ist für AAC, das beim Komprimieren meist unter 1, selten bis 1,5 dB darüber hinausschießt. Ziel sind höchstens −1 dBTP. Leisere Stellen bleiben unverändert.
 */
export const CEILING = "aresample=192000,alimiter=limit=0.8:level=false:attack=3:release=60:latency=1,aresample=48000";
const n = (value) => Number(value.toFixed(5)).toString();
/** So lange vor einem Schuss ist jeder Anlauf still, und so lange danach erst beginnt die Wucht. */
const GAP = 0.09, AFTER = 0.035;
const TWO_PI = "2*PI";

/** Ein Klang aus einer Formel, mit Bearbeitung danach. */
const tone = (length, expr, after = "") => (id, to) => [`aevalsrc='${expr}':s=48000:d=${n(length)}${after ? `,${after}` : ""},aformat=channel_layouts=stereo[${to}]`];
/** Rauschen in drei Lagen, die nacheinander aufgehen: So klingt es, als würde etwas vorbeiziehen oder anwachsen. */
const wind = (length, curves, seed, after = "", pitch = 1) => (id, to) => [
  `anoisesrc=d=${n(length)}:c=pink:r=48000:a=0.9:seed=${seed},asplit=3[${id}l][${id}m][${id}h]`,
  ...[["l", 420, 1.1], ["m", 1500, 1], ["h", 4800, 0.8]].map(([k, f, w], i) => `[${id}${k}]bandpass=f=${n(f * pitch)}:width_type=o:w=${w},asetnsamples=n=256,volume='${curves[i]}':eval=frame[${id}${k}2]`),
  `[${id}l2][${id}m2][${id}h2]amix=inputs=3:normalize=0${after ? `,${after}` : ""},aformat=channel_layouts=stereo[${to}]`,
];

/** Tiefer Einschlag: Bass, der nach unten fällt, mit dumpfem Anschlag und kurzem Raum. Die Obertöne halten ihn auch am Handy hörbar. */
const boom = (size) => tone(1.5, `0.8*tanh(2.4*sin(${TWO_PI}*(36*t+3.4*(1-exp(-20*t))))*exp(-${n(4.4 - 1.5 * size)}*t))*min(1,t/0.004)+0.5*(random(0)-0.5)*exp(-34*t)`, "lowpass=f=1700,aecho=0.9:0.8:43|89|151:0.3|0.22|0.15");
/** Bläserartiger Schlag wie im Kinotrailer: viele Obertöne, die oberen verklingen zuerst. */
const horn = tone(2.3, `0.62*tanh(1.5*(${Array.from({ length: 11 }, (_, k) => k + 1).map((k) => `(sin(${TWO_PI}*${n(k * 49)}*t)+sin(${TWO_PI}*${n(k * 49.37)}*t+${k}))/${n(k * 1.35)}*exp(-${n(0.5 + 0.34 * k)}*t)*(1-exp(-${n(60 / k + 8)}*t))`).join("+")}))*min(1,(2.3-t)/0.7)`, "lowpass=f=3400,aecho=0.9:0.8:67|139|223:0.28|0.2|0.13");
/** Fallender Bass: von hörbar tief bis in den Keller. Die Obertöne fallen mit, sonst bliebe er an Handy-Lautsprechern (ab etwa 200 Hz) stumm. */
const fall = tone(1.7, `st(0,${TWO_PI}*(29*t+46*(1-exp(-1.7*t))))*0+min(1,t/0.05)*pow(max(0,1-t/1.7),1.1)*(0.85*tanh(1.9*sin(ld(0)))+0.3*sin(3*ld(0))+0.24*sin(5*ld(0)+1)+0.16*sin(7*ld(0)+2)+0.08*sin(9*ld(0)))`, "lowpass=f=2200");
/** Anlauf: Rauschen und ein Ton steigen bis zum Abriss. */
const climb = (length) => (id, to) => [
  ...wind(length, [`0.7*pow(t/${n(length)},1.3)*(1-0.6*t/${n(length)})`, `0.9*pow(t/${n(length)},2)`, `1.5*pow(t/${n(length)},3.2)`], 7)(`${id}n`, `${id}a`),
  `aevalsrc='0.2*pow(t/${n(length)},2)*(sin(${TWO_PI}*(170*t+${n(430 / length)}*t*t))+0.6*sin(${TWO_PI}*(171.5*t+${n(434 / length)}*t*t)))*(0.72+0.28*sin(${TWO_PI}*(4*t+${n(5.5 / length)}*t*t)))':s=48000:d=${n(length)},aformat=channel_layouts=stereo[${id}b]`,
  `[${id}a][${id}b]amix=inputs=2:normalize=0,afade=t=out:st=${n(length - 0.03)}:d=0.03[${to}]`,
];
/**
 * Vorbeizug in 0,75 Sekunden, am lautesten nach 0,38 Sekunden, in drei Fassungen: mittel, tief und breit, hell und knapp. Immer derselbe
 * Luftzug klingt nach dem dritten Schnitt wie aus der Dose.
 */
const passes = [
  wind(0.75, ["1.1*exp(-pow((t-0.27)/0.13,2))", "1.3*exp(-pow((t-0.37)/0.12,2))", "1.1*exp(-pow((t-0.45)/0.11,2))"], 23, "apulsator=hz=0.9:amount=0.55"),
  wind(0.75, ["1.5*exp(-pow((t-0.33)/0.17,2))", "1.4*exp(-pow((t-0.38)/0.15,2))", "0.9*exp(-pow((t-0.4)/0.12,2))"], 131, "apulsator=hz=0.7:amount=0.6:offset_l=0.5:offset_r=0", 0.68),
  wind(0.75, ["0.8*exp(-pow((t-0.42)/0.1,2))", "1.3*exp(-pow((t-0.39)/0.09,2))", "1.2*exp(-pow((t-0.34)/0.12,2))"], 307, "apulsator=hz=1.3:amount=0.5", 1.35),
];
/** Sog: ein rückwärts laufendes Becken, das genau am Ende abreißt. */
const suck = wind(0.95, ["0.5*pow(t/0.95,3)", "1.1*pow(t/0.95,4)", "1.9*pow(t/0.95,4.5)"], 41, "afade=t=out:st=0.93:d=0.02");
/** Uhrwerk: trockener, kurzer Schlag aus Metall und Holz. */
const click = (high) => tone(0.12, `0.55*(sin(${TWO_PI}*${high ? 2700 : 1900}*t)*exp(-120*t)+0.8*sin(${TWO_PI}*${high ? 980 : 720}*t)*exp(-70*t)+0.5*(random(0)-0.5)*exp(-260*t))`);

/** Klänge an ihre Zeiten setzen und zum Spielton mischen. `events`: `{ t, level, make, key }`, gleiche `key` entstehen nur einmal. */
const score = (events) => (from, to, id) => {
  const groups = new Map();
  for (const e of events) groups.set(e.key, [...(groups.get(e.key) ?? []), e]);
  const taps = [], chains = [];
  [...groups.values()].forEach((list, g) => {
    chains.push(...list[0].make(`${id}k${g}`, `${id}g${g}`), `[${id}g${g}]asplit=${list.length}${list.map((_, k) => `[${id}g${g}_${k}]`).join("")}`);
    list.forEach((e, k) => {
      chains.push(`[${id}g${g}_${k}]volume=${n(e.level)},adelay=${Math.max(0, Math.round(e.t * 48000))}S:all=1[${id}e${g}_${k}]`);
      taps.push(`[${id}e${g}_${k}]`);
    });
  });
  return [...chains, `[${from}]${taps.join("")}amix=inputs=${taps.length + 1}:duration=first:normalize=0[${to}]`];
};
const sound = (events) => (ctx) => { const list = events(ctx).filter((e) => e.t > -0.01 && e.t < ctx.duration - 0.1); return list.length ? score(list) : null; };

/** Der wichtigste Treffer der Szene, wie bei den Bildern. */
const best = (ctx) => ctx.peak ?? ctx.hits.at(-1) ?? null;
/** Ab hier ist vor diesem Treffer Platz für einen Anlauf: Der vorige Treffer ist vorbei. */
const free = (ctx, hit) => Math.max(0, (ctx.hits.findLast((h) => h.t < hit.t)?.t ?? -0.5) + 0.5);

/** Ebenen nur mit Ton. Jede nutzt Treffer, Zeitlupe und Takt des fertigen Schnitts. */
export const soundLayers = {
  /** Einschlag: Unter jeden Kill fällt ein tiefer Schlag, beim entscheidenden am schwersten. */
  impact: { loud: true, draw: () => null, audio: sound((ctx) => ctx.hits.map((h) => ({ t: h.t + AFTER, level: h === best(ctx) ? 0.85 : 0.55, key: h === best(ctx) ? "big" : "small", make: boom(h === best(ctx) ? 1 : 0) }))) },
  /** Kinoschlag: Der entscheidende Kill bekommt einen Bläserschlag wie im Trailer. */
  braam: { loud: true, draw: () => null, audio: sound((ctx) => (best(ctx) ? [{ t: best(ctx).t + AFTER, level: 0.95, key: "horn", make: horn }] : [])) },
  /** Anlauf: Vor dem entscheidenden Kill steigt ein Ton an und reißt direkt vor dem Schuss ab. Mit Musik endet er im Takt. */
  riser: { loud: true, draw: () => null, audio: sound((ctx) => {
    const hit = best(ctx);
    if (!hit) return [];
    const room = hit.t - GAP - free(ctx, hit), bar = (ctx.rhythm?.beat ?? 0.5) * 4, length = Math.min(room, Math.max(1.4, Math.min(2.6, bar)));
    return length >= 0.7 ? [{ t: hit.t - GAP - length, level: 2.3, key: "climb", make: climb(length) }] : [];
  }) },
  /** Bass-Drop: Mit dem Beginn der Zeitlupe fällt der Bass in den Keller. */
  subdrop: { loud: true, draw: () => null, audio: sound((ctx) => {
    const slow = ctx.slows.length ? ctx.slows.map(({ t }) => t) : best(ctx) ? [best(ctx).t] : [];
    return slow.map((t) => ({ t: t + 0.1, level: 0.5, key: "fall", make: fall }));
  }) },
  /** Sog: Vor jedem Kill zieht es den Ton kurz an, dann ist Stille, dann fällt der Schuss. */
  suction: { loud: true, draw: () => null, audio: sound((ctx) => ctx.hits.filter((h) => h.t - GAP - free(ctx, h) >= 0.35).map((h) => ({ t: h.t - GAP - 0.95, level: 2.4, key: "suck", make: suck })).map((e) => (e.t < 0 ? { ...e, t: 0, key: `suck${n(-e.t)}`, make: late(suck, -e.t) } : e))) },
  /** Luftzug: Jeder Szenenwechsel, jeder Blick nach vorn und jede Zeitlupe, die wieder anzieht, rauscht hörbar vorbei. */
  whoosh: { loud: true, draw: () => null, audio: sound((ctx) => {
    const clear = (t) => !ctx.hits.some((h) => t > h.t - 0.5 && t < h.t + 0.25);
    // Ein Schnitt besteht aus dem Ende der einen und dem Anfang der nächsten Szene: Beide Hälften sind derselbe Luftzug, der nächste Schnitt ein anderer.
    const here = ctx.index ?? 0;
    const out = [...(here ? [{ t: 0, kind: here, skip: 0.3, level: 2.5 }] : []), { t: ctx.duration - 0.46, at: 0.38, kind: here + 1 }, ...(ctx.teases ?? []).map(({ end, t }) => ({ t: (end ?? t) - 0.38, at: 0.38 })), ...ctx.slows.map(({ t, duration }) => ({ t: t + duration - 0.38, at: 0.38 }))];
    const kept = [];
    for (const e of out.sort((a, b) => a.t - b.t)) if (e.t >= 0 && clear(e.t + (e.at ?? 0)) && !(e.t - (kept.at(-1)?.t ?? -9) < 0.5)) kept.push(e);
    let inner = 0;
    return kept.map(({ t, level = 2.4, skip, kind = here + (inner++ % 2 ? 0 : 2) }) => {
      const k = kind % passes.length;
      return { t, level, key: `pass${k}${skip ? "in" : ""}`, make: skip ? late(passes[k], skip) : passes[k] };
    });
  }) },
  /** Uhrwerk: Vor dem entscheidenden Kill tickt es im Takt der Musik, zum Schluss doppelt so schnell. */
  clockwork: { loud: true, draw: () => null, audio: sound((ctx) => {
    const hit = best(ctx);
    if (!hit) return [];
    const { beat = 0.5, zero = hit.t } = ctx.rhythm ?? {}, from = Math.max(free(ctx, hit), hit.t - beat * 8, 0.05), to = hit.t - 0.2, out = [];
    const half = beat / 2;
    for (let k = Math.ceil((from - zero) / half); zero + k * half < to; k++) {
      const t = zero + k * half, left = hit.t - t;
      if (k % 2 && left > beat * 2.1) continue;
      out.push({ t, level: 0.75 + 0.8 * Math.max(0, 1 - left / (beat * 8)), key: k % 2 ? "tack" : "tick", make: click(!(k % 2)) });
    }
    return out.length >= 2 ? out : [];
  }) },
  /** Schuss-Echo im Takt: Der eigene Schuss wiederholt sich nach dem Kill leise auf den nächsten halben Schlägen und verschwindet. */
  retrigger: { loud: true, draw: () => null, audio: (ctx) => {
    const beat = ctx.rhythm?.beat ?? 0.48, step = beat / 2 < 0.2 ? beat : beat / 2, out = [];
    for (const h of ctx.hits) for (const [k, level] of [[1, 0.85], [2, 0.6], [3, 0.4], [4, 0.25]]) {
      const t = h.t + k * step;
      if (t > ctx.duration - 0.3 || ctx.hits.some((o) => o !== h && t > o.t - 0.45 && t < o.t + step * 4 && o.t > h.t)) break;
      out.push({ from: h.t, t, level, k });
    }
    if (!out.length) return null;
    return (from, to, id) => [
      `[${from}]asplit=${out.length + 1}[${id}a]${out.map((_, k) => `[${id}b${k}]`).join("")}`,
      ...out.map((e, k) => `[${id}b${k}]atrim=start=${n(Math.max(0, e.from - 0.01))}:end=${n(e.from + 0.24)},asetpts=PTS-STARTPTS,afade=t=out:st=0.06:d=0.18,highpass=f=${120 + e.k * 130},lowpass=f=${n(9000 / e.k)},volume=${e.level},adelay=${Math.round(Math.max(0, e.t - 0.01) * 48000)}S:all=1[${id}c${k}]`),
      `[${id}a]${out.map((_, k) => `[${id}c${k}]`).join("")}amix=inputs=${out.length + 1}:duration=first:normalize=0[${to}]`,
    ];
  } },
};
/** Derselbe Klang, aber erst ab `skip` Sekunden: für Anläufe, die vor dem Szenenbeginn anfangen würden. */
function late(make, skip) {
  return (id, to) => [...make(`${id}w`, `${id}v`), `[${id}v]atrim=start=${n(skip)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02[${to}]`];
}
