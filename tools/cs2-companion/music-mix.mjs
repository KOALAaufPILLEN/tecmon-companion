/**
 * Berechnete Musik (`video-music.mjs`) unter das fertige Video legen: Zeiten der Szenen und Kills im Endschnitt und
 * der FFmpeg-Teil, der Spielton und Musik mischt. Feste Filter, keine Werte aus Texten des Auftrags.
 */
import { MUSIC_RATE, musicWav, planMusic } from "./video-music.mjs";

export const MUSIC_CAPABILITY = "video-music-v1";

/** Lautstärke der Musik unter dem Spielton. */
const GAIN = { low: 0.28, normal: 0.5, high: 0.8 };

/** Szenen mit Kills in Sekunden des fertigen Videos; Intro, Spielerwechsel und Outro zählen nicht. */
export function musicScenes(parts, starts, job) {
  return parts.flatMap((part, i) => {
    if (part.scene === undefined) return [];
    const sequence = job.sequences[part.scene];
    const start = starts[i];
    return [{
      start,
      end: start + part.duration,
      kills: (sequence.kills || [])
        .map(([tick, count]) => [start + (tick - sequence.startTick) / job.tickRate, count])
        .filter(([t]) => t <= start + part.duration),
    }];
  });
}

/** Dieselben Angaben aus einem Schnittplan (`planEdit`), dessen Szenen gekürzt oder verlangsamt sind. */
export function editedScenes(plan, parts) {
  return plan.parts.flatMap(({ start, duration, hits }, i) =>
    parts[i].scene === undefined
      ? []
      : [{ start, end: start + duration, kills: hits.map(({ t, count }) => [start + t, count]) }],
  );
}

/** WAV ab Videosekunde 0, passend zu genau diesem Schnitt. */
export async function renderVideoMusic(music, scenes) {
  const wav = await musicWav(planMusic({ track: music.track, seed: music.seed, scenes }), { rate: MUSIC_RATE });
  return Buffer.from(wav.buffer, wav.byteOffset, wav.byteLength);
}

/**
 * Hängt die Musik (Eingang `input`) an einen Graphen mit Ausgang [a]; Ergebnis ist [mix]. Schüsse und Explosionen
 * drücken die Musik kurz weg, damit der Spielton vorn bleibt. Der Limiter verhindert Übersteuern.
 */
export function mixMusic(graph, input, level) {
  return (
    graph.replace(/;$/, "") +
    ";[a]asplit=2[game][key]" +
    `;[${input}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${GAIN[level] ?? GAIN.normal},apad[music]` +
    ";[music][key]sidechaincompress=threshold=0.08:ratio=3:attack=6:release=220[bed]" +
    ";[game][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=disabled[mix]"
  );
}
