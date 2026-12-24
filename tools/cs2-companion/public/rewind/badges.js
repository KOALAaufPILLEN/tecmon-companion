// profile-badges-v1. Only local artwork and labels, never text or URLs from jobs.
// The order sets the priority for the three available positions.
const badges = {
  banned: ["BANNED", "#ff5468", "M8.3 3h7.4L21 8.3v7.4L15.7 21H8.3L3 15.7V8.3ZM7 7l10 10"],
  admin: ["ADMIN", "#f5cb5c", "M4 17h16M5 17 3.5 8l5 4L12 5l3.5 7 5-4L19 17"],
  staff: ["STAFF", "#c27bff", "M12 3 4.5 6v5.5c0 4.4 3.1 7.7 7.5 9.5 4.4-1.8 7.5-5.1 7.5-9.5V6ZM12 8.5l2 3-2 3-2-3Z"],
  verified: ["VERIFIED", "#6fe3a6", "M12 2.5 21.5 12 12 21.5 2.5 12ZM8.2 12.2l2.6 2.6 5-5.4"],
  alpha: ["ALPHA", "#ff5fd9", "M17.5 7c-.8 4.6-2.2 10-6.2 10C8.4 17 7 14.6 7 12s1.4-5 4.3-5c4 0 5.4 5.4 6.7 10"],
  beta: ["BETA", "#8f9bff", "M8 21V7.5C8 5 9.6 3.5 11.8 3.5S15.5 5 15.5 7s-1.5 3.3-3.6 3.5c2.6.2 4.6 1.8 4.6 4.3 0 2.6-2 4.2-4.5 4.2-1.6 0-3-.6-4-1.7"],
  ace: ["ACE", "#ffd066", "M12 2 15 8.3 22 9.3 17 14.2 18.2 21 12 17.8 5.8 21 7 14.2 2 9.3 9 8.3Z"],
  clutch: ["CLUTCH", "#73edd8", "M5 3h14v6l-7 6-7-6ZM9 12l-3 9 6-3 6 3-3-9M9 8l2 2 4-4"],
  quad: ["QUAD KILL", "#ffad73", "M12 2 22 12 12 22 2 12ZM13 7 9 13h7m-2-3v6"],
  knife: ["BLADE", "#c797ff", "M3 19 9 13m-2-3 7 7M10 12 20 2q2 8-7 13M3 19l2 2 6-6"],
  noscope: ["NO SCOPE", "#8ed8ff", "M3 3l18 18M12 2v5m0 10v5M2 12h5m10 0h5M9 4a8 8 0 0 1 11 11M15 20A8 8 0 0 1 4 9"],
  blind: ["BLINDED", "#ffd480", "M2 12Q12 -2 22 12 12 26 2 12ZM4 21 20 3M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0"],
  deadeye: ["DEADEYE", "#fc91cd", "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 2v5m0 10v5M2 12h5m10 0h5M11 12h2"],
  wallbang: ["WALLBANG", "#b6a3ff", "M3 3h7v5M3 21h7v-5M4 12h17m-5-5 5 5-5 5M3 3v5m0 8v5"],
  entry: ["ENTRY", "#ffa978", "M3 5l7 7-7 7m9-14 7 7-7 7M21 3v18"],
  survivor: ["LOW HP", "#ff91a2", "M2 12h5l3-7 4 14 3-7h5M5 4h2m10 16h2"],
  trade: ["TRADE", "#88d8ff", "M3 8h17l-5-5m6 13H4l5 5"],
  triple: ["TRIPLE KILL", "#eab5ff", "M3 10l9-7 9 7M3 15l9-7 9 7M3 20l9-7 9 7"],
};
export const profileBadgeIds = Object.freeze(Object.keys(badges));
export function visibleBadges(ids) {
  return profileBadgeIds.filter((id) => ids?.includes(id)).slice(0, 3);
}

// Restricted FFmpeg fallback without a browser canvas.
export function badgeText(ids) {
  return visibleBadges(ids).map((id) => badges[id][0]).join("   /   ");
}

/** Shared 24-unit TecMon profile glyphs, laid out after the player name has been measured. */
export function paintBadges(c, ids, x, y, width) {
  const row = visibleBadges(ids);
  if (!row.length) return;
  c.save();
  c.translate(x, y);
  c.font = "22px TM";
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.letterSpacing = "0.7px";
  c.lineWidth = 2;
  c.lineJoin = "round";
  c.lineCap = "round";
  const sizes = row.map((id) => Math.ceil(c.measureText(badges[id][0]).width) + 52);
  const span = sizes.reduce((n, w) => n + w, 0) + 7 * (row.length - 1);
  c.scale(Math.min(1, width / span), 1);
  c.translate(-span / 2, 0);
  for (const [i, id] of row.entries()) {
    const [label, ink, glyph] = badges[id];
    const w = sizes[i];
    const tile = new Path2D("M7 -15H" + w + "l-6 30H0Z");
    const fill = c.createLinearGradient(0, 0, w, 0);
    fill.addColorStop(0, ink + "48");
    fill.addColorStop(1, ink + "09");
    c.fillStyle = fill;
    c.fill(tile);
    c.strokeStyle = ink + "bf";
    c.lineWidth = 1.4;
    c.stroke(tile);
    c.save();
    c.translate(10, -12);
    c.strokeStyle = ink;
    c.lineWidth = 2.3;
    c.stroke(new Path2D(glyph));
    c.restore();
    c.fillStyle = ink;
    c.fillText(label, 39, 1);
    c.translate(w + 7, 0);
  }
  c.restore();
}
