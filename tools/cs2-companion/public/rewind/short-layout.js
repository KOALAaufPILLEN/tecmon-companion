// Fixed zones of a Short (1080 x 1920). Browser canvas, FFmpeg graph and tests share these numbers.
// Top to bottom: header, the player's own view with the radar in its corner, and a second view that runs down to the edge.
// The second view is the enemy's view for the whole scene, or a close-up of the crosshair without one.
// The key display has no area of its own: only outlines over the own view, so it never costs picture.
export const SHORT_FRAME = Object.freeze({ width: 1080, height: 1920 });
export const SHORT_HEADER = 324;
/** YouTube puts title, channel and buttons over this strip: picture only, never text or keys. */
export const SHORT_SAFE_BOTTOM = 280;

/**
 * `game`: own view, always the full height of the recording, so the round score and the health bar of CS2 stay complete.
 * `radar`: the CS2 radar, next to the round score where players know it from the game; the portrait crop would cut it off.
 * `keys`: top left corner of the key display. It stands in the left column of the own view, under the radar, clear of the
 * crosshair, the weapon, the line with armour and health (`lift`) and the buttons of YouTube on the right.
 * `view`: second view. `zoom` is relative to a 1080 line recording, `aim` the height of the crosshair inside the zone,
 * well above the strip that YouTube covers.
 */
const zones = (end, view, lift) => {
  const width = SHORT_FRAME.width;
  return Object.freeze({
    game: Object.freeze({ x: 0, y: SHORT_HEADER, w: width, h: end - SHORT_HEADER }),
    radar: Object.freeze({ x: 10, y: SHORT_HEADER + 10, size: 224 }),
    keys: Object.freeze({ x: 24, y: end - lift - SHORT_KEYS.h }),
    view: Object.freeze({ x: 0, y: end, w: width, h: SHORT_FRAME.height - end, ...view }),
  });
};

const box = (x, y, w, h) => Object.freeze({ x, y, w, h });
/** Key display of a Short: mouse with buttons, aim trail beside it, keyboard below. `keys` uses the ids of KEYS. */
export const SHORT_KEYS = Object.freeze({
  w: 264,
  h: 396,
  m1: box(0, 0, 52, 58),
  m2: box(64, 0, 52, 58),
  wheel: box(54, 9, 8, 40),
  body: box(0, 66, 116, 64),
  pad: box(128, 0, 136, 130),
  keys: Object.freeze({
    tab: box(0, 144, 60, 60),
    w: box(68, 144, 60, 60),
    e: box(136, 144, 60, 60),
    r: box(204, 144, 60, 60),
    a: box(0, 212, 60, 60),
    s: box(68, 212, 60, 60),
    d: box(136, 212, 60, 60),
    f: box(204, 212, 60, 60),
    shift: box(0, 280, 128, 60),
    ctrl: box(136, 280, 128, 60),
    space: box(0, 348, 264, 48),
  }),
});
/** Without key data only the trail is shown, at the lower edge of the display. */
export const shortPad = (withKeys) => (withKeys ? SHORT_KEYS.pad : box(0, SHORT_KEYS.h - SHORT_KEYS.pad.h, SHORT_KEYS.pad.w, SHORT_KEYS.pad.h));

/** Own view on top, the enemy below: both need room, so the halves are almost equal. The own view stays the larger one. */
const ENEMY = zones(1160, { zoom: 1.8, aim: 330 }, 68);
/** Without a single enemy view in the video the second view is only a close-up and may be smaller. */
const ALONE = zones(1300, { zoom: 1.8, aim: 190 }, 80);

export const shortZones = (withEnemy = false) => (withEnemy ? ENEMY : ALONE);
