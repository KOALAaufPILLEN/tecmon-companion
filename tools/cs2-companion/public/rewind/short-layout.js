// Fixed zones of a Short (1080 x 1920). Browser canvas, FFmpeg graph and tests share these numbers.
// Top to bottom: header, the player's own view with the radar in its corner, and a second view that runs down to the edge.
// The second view is the enemy's view for the whole scene, or a close-up of the crosshair without one.
// The key display has no area of its own: only outlines in the middle, across the border of both views.
export const SHORT_FRAME = Object.freeze({ width: 1080, height: 1920 });
export const SHORT_HEADER = 324;
/** YouTube puts title, channel and buttons over this strip: picture only, never text or keys. */
export const SHORT_SAFE_BOTTOM = 280;

const box = (x, y, w, h) => Object.freeze({ x, y, w, h });
/** Key display of a Short, left to right: keyboard, mouse, aim trail. `keys` uses the ids of KEYS, `gun` is the weapon slot. */
export const SHORT_KEYS = Object.freeze({
  w: 760,
  h: 206,
  keys: Object.freeze({
    tab: box(0, 0, 94, 62),
    w: box(123, 0, 66, 62),
    e: box(197, 0, 66, 62),
    r: box(271, 0, 66, 62),
    shift: box(0, 72, 98, 62),
    a: box(106, 72, 66, 62),
    s: box(180, 72, 66, 62),
    d: box(254, 72, 66, 62),
    f: box(328, 72, 66, 62),
    ctrl: box(0, 144, 104, 62),
    space: box(118, 144, 276, 62),
  }),
  gun: box(350, 6, 40, 50),
  mouse: box(426, 0, 130, 206),
  m1: box(426, 0, 65, 90),
  m2: box(491, 0, 65, 90),
  wheel: box(480, 24, 22, 48),
  pad: box(588, 0, 172, 172),
  label: box(588, 180, 172, 22),
});

/**
 * `game`: own view. Without the key display it shows the full height of the recording, so the round score and the health bar
 * of CS2 stay complete in their usual place.
 * `radar`: the CS2 radar, next to the round score where players know it from the game; the portrait crop would cut it off.
 * `view`: second view. `zoom` is relative to a 1080 line recording, `aim` the height of the crosshair inside the zone,
 * well above the strip that YouTube covers.
 * `keys`: top left corner of the key display, centred on the border of both views.
 * `hud`: health, armour and ammunition of CS2 move up by the height of the display and stay readable above it.
 */
const zones = (end, view) => {
  const width = SHORT_FRAME.width;
  const plain = {
    game: box(0, SHORT_HEADER, width, end - SHORT_HEADER),
    radar: Object.freeze({ x: 10, y: SHORT_HEADER + 10, size: 224 }),
    view: Object.freeze({ x: 0, y: end, w: width, h: SHORT_FRAME.height - end, ...view }),
    keys: null,
    hud: null,
  };
  const keys = Object.freeze({ x: (width - SHORT_KEYS.w) / 2, y: end - SHORT_KEYS.h / 2 + 1 });
  return Object.freeze({
    plain: Object.freeze(plain),
    keys: Object.freeze({ ...plain, keys, hud: box((width - 660) / 2, keys.y - 82, 660, 72) }),
  });
};

/** Own view on top, the enemy below: both need room, so the halves are almost equal. The own view stays the larger one. */
const ENEMY = zones(1160, { zoom: 1.8, aim: 330 });
/** Without a single enemy view in the video the second view is only a close-up and may be smaller. */
const ALONE = zones(1230, { zoom: 1.8, aim: 230 });

/** The areas are the same for the whole video; `withKeys` only says whether this scene shows the key display. */
export const shortZones = (withEnemy = false, withKeys = false) => (withEnemy ? ENEMY : ALONE)[withKeys ? "keys" : "plain"];
