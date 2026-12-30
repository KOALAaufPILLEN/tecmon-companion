import { SHORT_FRAME, shortStage } from "./public/rewind/short-layout.js";

export { SHORT_FRAME, SHORT_HEADER, SHORT_KEYS, SHORT_SAFE_BOTTOM, shortStage } from "./public/rewind/short-layout.js";

/** Aufnahme mittig auf das Spielfenster bringen; bei Full HD mit Tasten sind das die Originalpixel ohne Vergrößerung. */
export const stageFit = ({ w, h }) => `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`;

/**
 * Setzt das fertige Spielfenster `[from]` in die Short-Fläche `[to]`. Dahinter liegt dasselbe Bild klein gerechnet, weich und
 * dunkel, damit Kopf und Fuß zur Szene passen, ohne vom Spiel abzulenken. Effekte sind vorher fertig und bleiben im Fenster.
 */
export function placeOnStage(from, to, { x, y, w, h } = shortStage(true), id = "stage") {
  const { width, height } = SHORT_FRAME;
  return [
    `[${from}]split[${id}a][${id}b]`,
    `[${id}a]scale=${w / 20}:${2 * Math.round(h / 40)}:flags=area,scale=54:96:force_original_aspect_ratio=increase,crop=54:96,gblur=sigma=3,` +
      `scale=${width}:${height}:flags=bicubic,setsar=1,lutyuv=y='16+(val-16)*0.34',format=yuv420p[${id}c]`,
    `[${id}c][${id}b]overlay=${x}:${y}:eof_action=repeat,format=yuv420p[${to}]`,
  ];
}
