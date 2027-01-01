/**
 * Was die Demo über den Moment verrät (`demo-moments-v1`, Nutzerwunsch 01.01.2027: „schau bitte was du aus der demo rauslesen
 * kannst oder machen kannst für die videos“). Die Webseite liest es aus und schickt je Szene nur Zahlen: seit wann der Spieler
 * allein ist, seine Lebenspunkte, Art, Entfernung und Drehung je Kill und wo der Gegner im Bild steht. Die Effekte richten sich
 * danach; fehlt etwas, laufen sie wie ohne diese Angaben. Gezeigt wird nie eine Zahl, und auf dem Schuss liegt weiterhin nichts.
 */
export const MOMENTS_CAPABILITY = "demo-moments-v1";

/** Bits je Kill; nur anhängen, gleich mit `lib/demoMoments.ts` der Webseite. Der Wert sagt, wie besonders ein Kill damit ist. */
export const KILL_KINDS = { noscope: [1, 3], smoke: [2, 2], wall: [4, 3], blind: [8, 3], air: [16, 2] };
const ALL_KINDS = Object.values(KILL_KINDS).reduce((sum, [bit]) => sum | bit, 0);
export const MAX_HP_MARKS = 24, MAX_AIM_POINTS = 24, MAX_AIM_TRACKS = 10;

const whole = (v, low, high) => Number.isSafeInteger(v) && v >= low && v <= high;

/** Nur ganze Zahlen in festen Grenzen, aufsteigend und innerhalb der Szene; alles andere lehnt den Auftrag ab. */
export function cleanMoments(value, { startTick, endTick, kills }, fail) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) fail();
  const shots = new Set(kills.map(([tick]) => tick));
  const rows = (list, max, test) => {
    if (list === undefined) return [];
    if (!Array.isArray(list) || list.length > max) fail();
    list.forEach((row, i) => {
      if (!Array.isArray(row) || !test(row) || (i && row[0] <= list[i - 1][0])) fail();
    });
    return list;
  };
  const inScene = (tick) => whole(tick, startTick, endTick);
  const out = {};
  if (value.alone !== undefined) {
    if (!Array.isArray(value.alone) || value.alone.length !== 2 || !whole(value.alone[0], 0, endTick) || !whole(value.alone[1], 1, 5)) fail();
    out.alone = [...value.alone];
  }
  const hp = rows(value.hp, MAX_HP_MARKS, (row) => row.length === 2 && inScene(row[0]) && whole(row[1], 1, 100));
  if (hp.length) out.hp = hp.map((row) => [...row]);
  const marks = rows(value.kills, kills.length, ([tick, kind, metres, turn, ms, ...more]) =>
    !more.length && shots.has(tick) && whole(kind, 0, ALL_KINDS) && whole(metres, 0, 250) && whole(turn, -180, 180) && whole(ms, 0, 600));
  if (marks.length) out.kills = marks.map((row) => [...row]);
  const aim = rows(value.aim, MAX_AIM_TRACKS, ([tick, ...points]) => {
    if (!shots.has(tick) || points.length < 2 || points.length > MAX_AIM_POINTS) return false;
    return points.every((p, i) => Array.isArray(p) && p.length === 4 && inScene(p[0]) && p[0] <= tick && (!i || p[0] > points[i - 1][0]) &&
      whole(p[1], -1000, 1000) && whole(p[2], -600, 600) && whole(p[3], 5, 2000));
  });
  if (aim.length) out.aim = aim.map(([tick, ...points]) => [tick, ...points.map((p) => [...p])]);
  return Object.keys(out).length ? out : undefined;
}

/** Wie besonders ein Kill ist; nur Messwerte aus der Demo. */
function score([tick, count, head], [, kind = 0, metres = 0, turn = 0] = [], { alone, hp } = {}) {
  const life = hp?.findLast(([at]) => at <= tick)?.[1] ?? 100;
  return Object.values(KILL_KINDS).reduce((sum, [bit, worth]) => sum + (kind & bit ? worth : 0), 0) +
    (head ? 1 : 0) + (metres >= 45 ? 2 : metres >= 28 ? 1 : 0) + (Math.abs(turn) >= 55 ? 2 : 0) + (count >= 3 ? 1 : 0) + (alone && tick >= alone[0] ? 2 : 0) + (life <= 20 ? 2 : 0);
}

/**
 * Momente je Szene in Sekunden ab Szenenbeginn: `kills[i]` ergänzt die Angaben des i-ten Kills, `best` ist der besonderste Kill
 * des ganzen Videos. Ohne Angaben bleibt alles leer und der Schnitt wie bisher.
 */
export function sceneMoments(job) {
  const known = job.sequences.some((s) => s.moments?.kills);
  const scores = job.sequences.map((s) => (s.kills ?? []).map((k) => score(k, s.moments?.kills?.find(([tick]) => tick === k[0]), s.moments)));
  const top = Math.max(0, ...scores.flat());
  // Bei gleichem Wert zählt der spätere Kill, er steht näher am Ende des Videos.
  const best = known && top >= 3 ? scores.map((list, scene) => [scene, list.lastIndexOf(top)]).findLast(([, i]) => i >= 0) : null;
  return job.sequences.map((s, scene) => {
    const at = (tick) => (tick - s.startTick) / job.tickRate;
    const m = s.moments ?? {};
    return {
      kills: (s.kills ?? []).map(([tick], i) => {
        const mark = m.kills?.find((row) => row[0] === tick);
        const track = m.aim?.find((row) => row[0] === tick);
        return {
          ...(known ? { score: scores[scene][i], weight: best?.[0] === scene && best[1] === i ? 1.3 : scores[scene][i] >= 3 ? 1.05 : 0.85 } : {}),
          ...(mark && mark[3] ? { turn: mark[3], flick: mark[4] / 1000 } : {}),
          ...(track ? { aim: track.slice(1).map(([t, x, y, size]) => ({ t: at(t), x: x / 1000, y: y / 1000, size: size / 1000 })) } : {}),
        };
      }),
      ...(m.alone ? { alone: { t: Math.max(0, at(m.alone[0])), foes: m.alone[1] } } : {}),
      ...(m.hp ? { hp: m.hp.map(([tick, value]) => ({ t: at(tick), value })) } : {}),
    };
  });
}
