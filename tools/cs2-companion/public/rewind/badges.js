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

/** TecMon Admin is special: it gets its own gold tab above the name plate instead of a slot in the row. */
export const isAdmin = (ids) => visibleBadges(ids).includes("admin");
export const rowBadges = (ids) => visibleBadges(ids).filter((id) => id !== "admin");

// Restricted FFmpeg fallback without a browser canvas.
export function badgeText(ids) {
  return visibleBadges(ids).map((id) => badges[id][0]).join("   /   ");
}
/** Fallback text per time span: [seconds, text]. A badge is missing until its moment (`at`). */
export function badgeTexts(ids, at) {
  const shown = visibleBadges(ids);
  const steps = [...new Set([0, ...shown.map((id) => Math.max(0, at?.[id] ?? 0))])].sort((a, b) => a - b);
  return steps.map((t) => [t, badgeText(shown.filter((id) => (at?.[id] ?? 0) <= t))]).filter(([, text]) => text);
}

/** Fixed `enable` option for such a span; empty when the text stays for the whole scene. */
export const badgeSpan = (from, to) => from <= 0 && to === undefined ? ""
  : `:enable='${to === undefined ? `gte(t,${from.toFixed(7)})` : `gte(t,${from.toFixed(7)})*lt(t,${to.toFixed(7)})`}'`;

const ROLE = new Set(["banned", "admin", "staff", "verified", "alpha", "beta"]);
const STREAK = { triple: 3, quad: 4, ace: 5 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const back = (u) => { const s = 1.9; u -= 1; return 1 + u * u * ((s + 1) * u + s); };
const out3 = (u) => 1 - (1 - u) ** 3;

/**
 * When each badge arrives. `at` (badge-times-v1) maps a badge to the second it was earned in this scene: it stamps in there,
 * all others were earned earlier and simply join the row. Without `at` only streaks (3K/4K/ACE) wait for their kill.
 */
export function badgeTimes(ids, kills = [], at = null) {
  let early = 0;
  return rowBadges(ids).map((id) => {
    const need = STREAK[id];
    const hit = at ? at[id] : need && kills.find((k) => k[1] >= need)?.[0];
    return Number.isFinite(hit) ? { id, at: hit + 0.05, stamp: true } : { id, at: 0.62 + 0.16 * early++, stamp: false };
  });
}
/** How far the strip is open (0-1). With nothing earned yet it stays shut until just before the first badge. */
export function badgeOpen(ids, t, kills, at, still = false) {
  const row = badgeTimes(ids, kills, at);
  if (!row.length) return 0;
  const start = row.some((b) => !b.stamp) ? 0.32 : Math.max(0.32, Math.min(...row.map((b) => b.at)) - 0.3);
  return still ? Number(t >= start) : 1 - (1 - clamp((t - start) / 0.28)) ** 3;
}

/** Shared 24-unit TecMon glyphs, animated over scene time `t`. `reduced` shows each badge from its moment on without motion. */
export function paintBadges(c, ids, x, y, width, t, kills, reduced = false, earnedAt = null, anchor = 0.5) {
  const row = badgeTimes(ids, kills, earnedAt);
  if (!row.length) return;
  c.save();
  c.translate(x, y);
  c.font = "22px TM";
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.letterSpacing = "0.7px";
  c.lineJoin = "round";
  c.lineCap = "round";
  const sizes = row.map(({ id }) => Math.ceil(c.measureText(badges[id][0]).width) + 52);
  // A badge earned in this scene stays out of the row; just before its moment the others make room.
  const room = row.map((b) => (!b.stamp ? 1 : reduced ? Number(t >= b.at) : out3(clamp((t - b.at + 0.2) / 0.2))));
  const span = Math.max(1, sizes.reduce((n, w, i) => n + (w + 7) * room[i], -7));
  c.scale(Math.min(1, width / span), 1);
  c.translate(-span * anchor, 0);
  let left = 0;
  for (const [i, { id, at, stamp }] of row.entries()) {
    const [label, ink, glyph] = badges[id];
    const w = sizes[i];
    const age = reduced ? (t >= at ? 9 : -1) : t - at;
    if (age < 0 && stamp) {
      left += (w + 7) * room[i];
      continue;
    }
    if (age < 0) {
      // Dashed placeholder while the badges of earlier scenes drop in one by one.
      c.save();
      c.translate(left, 0);
      c.setLineDash([4, 5]);
      c.strokeStyle = "#ffffff26";
      c.lineWidth = 1.2;
      c.stroke(new Path2D("M7 -15H" + w + "l-6 30H0Z"));
      c.restore();
      left += w + 7;
      continue;
    }
    const pop = stamp ? 1 + 1.3 * (1 - out3(clamp(age / 0.26))) : 0.45 + 0.55 * back(clamp(age / 0.32));
    const alpha = clamp(age / (stamp ? 0.06 : 0.16));
    c.save();
    c.translate(left + w / 2, stamp ? 0 : -9 * (1 - out3(clamp(age / 0.3))));
    c.scale(pop, pop);
    c.translate(-w / 2, 0);
    c.globalAlpha = alpha;
    const tile = new Path2D("M7 -15H" + w + "l-6 30H0Z");
    // Roles are filled stronger; admin carries a travelling gold shimmer.
    const fill = c.createLinearGradient(0, 0, w, 0);
    if (id === "admin") {
      const p = (t * 0.35) % 1;
      fill.addColorStop(0, "#f5cb5c55");
      fill.addColorStop(clamp(p - 0.15), "#f5cb5c30");
      fill.addColorStop(p, "#fff3c288");
      fill.addColorStop(clamp(p + 0.15), "#f5cb5c30");
      fill.addColorStop(1, "#f5cb5c18");
    } else {
      fill.addColorStop(0, ink + (ROLE.has(id) ? "58" : "48"));
      fill.addColorStop(1, ink + "0c");
    }
    c.fillStyle = fill;
    c.fill(tile);
    c.strokeStyle = ink + "d0";
    c.lineWidth = 1.5;
    c.stroke(tile);
    // Sheen on arrival, then every 6 s, staggered per badge.
    const cycle = age < 1.2 ? age - 0.12 : ((age - 1.2 + i * 0.5) % 6) - 0.1;
    if (!reduced && cycle > 0 && cycle < 0.55) {
      const sx = -30 + (w + 60) * (cycle / 0.55);
      c.save();
      c.clip(tile);
      const g = c.createLinearGradient(sx - 22, 0, sx + 22, 0);
      g.addColorStop(0, "#ffffff00");
      g.addColorStop(0.5, "#ffffffb0");
      g.addColorStop(1, "#ffffff00");
      c.fillStyle = g;
      c.transform(1, 0, -0.35, 1, 0, 0);
      c.fillRect(sx - 22, -16, 44, 32);
      c.restore();
    }
    // Glyph glow; roles pulse gently.
    c.save();
    c.translate(10, -12);
    c.shadowColor = ink;
    c.shadowBlur = reduced ? 4 : (ROLE.has(id) ? 6 + 5 * (0.5 + 0.5 * Math.sin(t * 3.2 + i)) : 5);
    c.strokeStyle = ink;
    c.lineWidth = 2.3;
    c.stroke(new Path2D(glyph));
    c.restore();
    c.fillStyle = id === "admin" ? "#ffe9a6" : ink;
    c.shadowColor = "#000000aa";
    c.shadowBlur = 3;
    c.fillText(label, 39, 1);
    c.restore();
    // Ring and sparks on arrival, larger for streaks.
    if (!reduced && age < 0.5) {
      const u = age / 0.5;
      c.save();
      c.translate(left + w / 2, 0);
      c.globalAlpha = (1 - u) * (stamp ? 1 : 0.7);
      c.strokeStyle = ink;
      c.lineWidth = 2.4 * (1 - u) + 0.6;
      const s = 1 + u * (stamp ? 0.9 : 0.45);
      c.scale(s, s);
      c.translate(-w / 2, 0);
      c.stroke(tile);
      c.restore();
      c.save();
      c.translate(left + w / 2, 0);
      c.fillStyle = ink;
      c.globalAlpha = 1 - u;
      const n = stamp ? 10 : 6;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + i;
        const r = (w * 0.45 + 10) * out3(u) * (stamp ? 1.5 : 1);
        c.save();
        c.translate(Math.cos(a) * r, Math.sin(a) * r * 0.55);
        c.rotate(Math.PI / 4);
        const d = (stamp ? 6 : 4) * (1 - u);
        c.fillRect(-d / 2, -d / 2, d, d);
        c.restore();
      }
      c.restore();
    }
    left += w + 7;
  }
  c.restore();
}

const CROWN = "M4 17h16M5 17 3.5 8l5 4L12 5l3.5 7 5-4L19 17";
/** Width of the admin tab, so callers can keep other banners clear of it. */
export const ADMIN_TAB = { w: 262, h: 32 };
/**
 * Gold "TECMON ADMIN" tab whose bottom edge sits on (x, y). It rises out of the plate,
 * then a sheen crosses it every 5 s and the crown sparkles. `reduced` draws it still.
 */
// `down` hangs the tab from (x, y) below a card edge instead of standing on it.
export function paintAdminTab(c, x, y, t, reduced = false, down = false) {
  const { w, h } = ADMIN_TAB;
  const s = down ? -1 : 1;
  const age = reduced ? 9 : t - 0.38;
  if (age < 0) return;
  const rise = reduced ? 1 : out3(clamp(age / 0.34));
  c.save();
  c.translate(x, y);
  c.beginPath();
  if (down) c.rect(-20, 0, w + 60, h + 30);
  else c.rect(-20, -h - 30, w + 60, h + 30);
  c.clip();
  c.translate(0, s * h * (1 - rise));
  c.save();
  c.scale(1, s);
  const tab = new Path2D("M0 0L13 " + -h + "H" + (w - 13) + "L" + w + " 0Z");
  c.shadowColor = "#f5b94a";
  c.shadowBlur = reduced ? 8 : 10 + 6 * (0.5 + 0.5 * Math.sin(t * 2.4));
  const fill = down ? c.createLinearGradient(0, 0, 0, -h) : c.createLinearGradient(0, -h, 0, 0);
  fill.addColorStop(0, "#fff1b8");
  fill.addColorStop(0.45, "#f2c25a");
  fill.addColorStop(1, "#b97a2c");
  c.fillStyle = fill;
  c.fill(tab);
  c.shadowBlur = 0;
  c.strokeStyle = "#fff6d0";
  c.lineWidth = 1.4;
  c.stroke(tab);
  // Inner violet rule, matching the plate's gold-violet edge.
  c.strokeStyle = "#7a3fd6aa";
  c.lineWidth = 1;
  c.stroke(new Path2D("M16 -4L25 " + (-h + 5) + "H" + (w - 25) + "L" + (w - 16) + " -4Z"));
  const cycle = age < 1 ? age - 0.2 : ((age - 1) % 5) - 0.1;
  if (!reduced && cycle > 0 && cycle < 0.6) {
    const sx = -40 + (w + 80) * (cycle / 0.6);
    c.save();
    c.clip(tab);
    const g = c.createLinearGradient(sx - 30, 0, sx + 30, 0);
    g.addColorStop(0, "#ffffff00");
    g.addColorStop(0.5, "#ffffffd8");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.transform(1, 0, -0.4, 1, 0, 0);
    c.fillRect(sx - 30, -h, 60, h);
    c.restore();
  }
  c.restore();
  c.font = "21px TM";
  c.letterSpacing = "2.2px";
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.lineCap = "round";
  const label = "TECMON ADMIN";
  const tw = c.measureText(label).width;
  const left = (w - tw - 34) / 2;
  c.save();
  c.translate(left, (s * -h) / 2 - 12);
  c.strokeStyle = "#2a1640";
  c.lineWidth = 2.6;
  c.stroke(new Path2D(CROWN));
  c.restore();
  c.fillStyle = "#24113a";
  c.fillText(label, left + 32, (s * -h) / 2 + 1);
  // Two sparkles hop around the crown.
  if (!reduced) {
    for (let k = 0; k < 2; k++) {
      const u = ((t * 0.9 + k * 0.5) % 1);
      const a = Math.sin(u * Math.PI);
      const sx = left + 3 + k * 20, sy = down ? h + 2 - k * 4 : -h - 2 + k * 4;
      c.save();
      c.translate(sx, sy);
      c.globalAlpha = a;
      c.fillStyle = "#ffffff";
      const d = 3 + 4 * a;
      c.beginPath();
      c.moveTo(0, -d); c.lineTo(d * 0.3, 0); c.lineTo(0, d); c.lineTo(-d * 0.3, 0); c.closePath();
      c.moveTo(-d, 0); c.lineTo(0, d * 0.3); c.lineTo(d, 0); c.lineTo(0, -d * 0.3); c.closePath();
      c.fill();
      c.restore();
    }
  }
  c.restore();
}
