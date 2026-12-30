// Fixed zones of a Short (1080 x 1920). Browser canvas, FFmpeg graph and tests share these numbers.
// Header on top, the game in its own window, the keys in their own band, nothing at the very bottom:
// YouTube puts the title, the channel and its buttons there.
export const SHORT_FRAME = Object.freeze({ width: 1080, height: 1920 });
export const SHORT_HEADER = 324;
/** Free of any information: YouTube covers this strip. */
export const SHORT_SAFE_BOTTOM = 280;
const KEYS_TOP = 1404;
const GAME_END = 1628;

/** Band of the key display. It stays left, the YouTube buttons sit on the right. */
export const SHORT_KEYS = Object.freeze({ x: 48, y: KEYS_TOP + 13, width: 836 });

/**
 * Game window of a scene. With keys it is exactly the middle 1080 pixels of a Full HD recording, one to one, so the
 * round score and the health bar of CS2 stay complete. Without keys it takes over their band.
 */
export function shortStage(withKeys) {
  return { x: 0, y: SHORT_HEADER, w: SHORT_FRAME.width, h: (withKeys ? KEYS_TOP : GAME_END) - SHORT_HEADER };
}
