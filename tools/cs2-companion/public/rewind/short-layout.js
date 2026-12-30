// Fixed zones of a Short (1080 x 1920). Browser canvas, FFmpeg graph and tests share these numbers.
// Top to bottom: header, the player's own view with the radar in its corner, the keys (if shown) and a second view that
// runs down to the edge. The second view is a close-up of the crosshair, or the enemy's view around a kill.
export const SHORT_FRAME = Object.freeze({ width: 1080, height: 1920 });
export const SHORT_HEADER = 324;
/** YouTube puts title, channel and buttons over this strip: picture only, never text or keys. */
export const SHORT_SAFE_BOTTOM = 280;

/** Key display between both views, centred so that the YouTube buttons on the right stay clear of it. */
export const SHORT_KEYS = Object.freeze({ x: 150, y: 1187, width: 800 });

/**
 * `game`: own view, always the full height of the recording, so the round score and the health bar of CS2 stay complete.
 * `radar`: the CS2 radar, moved next to the round score; without this a portrait crop would lose it.
 * `view`: second view. `zoom` is relative to a 1080 line recording, `aim` the height of the crosshair inside the zone,
 * well above the strip that YouTube covers.
 */
const zones = (end, view, radar) => {
  const width = SHORT_FRAME.width;
  return Object.freeze({
    game: Object.freeze({ x: 0, y: SHORT_HEADER, w: width, h: end - SHORT_HEADER }),
    radar: Object.freeze({ x: width - radar - 10, y: SHORT_HEADER + 10, size: radar }),
    view: Object.freeze({ x: 0, w: width, h: SHORT_FRAME.height - view.y, ...view }),
  });
};
const WITH_KEYS = zones(1180, { y: 1404, zoom: 2, aim: 140 }, 260);
const WITHOUT_KEYS = zones(1300, { y: 1300, zoom: 1.8, aim: 190 }, 224);

export const shortZones = (withKeys) => (withKeys ? WITH_KEYS : WITHOUT_KEYS);
