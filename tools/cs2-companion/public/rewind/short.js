import { letters, loadWordmark, address } from "./word.js";
import { ADMIN_TAB, isAdmin, paintAdminTab, paintBadges, rowBadges } from "./badges.js";
import { paintShortInputs } from "./panel.js";
import { killTime, videoText } from "./video-text.js";
import { SHORT_FRAME, SHORT_HEADER, SHORT_KEYS, shortZones } from "./short-layout.js";
// Portrait overlay with fixed zones: header, the player's own view with the radar, and a second view down to the edge.
// Only the key display lies over the views, in the middle, as outlines without a background. The source remains on its original timeline.
export async function makePortrait(src, canvas, track, meta) {
  await loadWordmark(src);
  const [badge, bot, idle, smile] = await Promise.all(
    ["logo.webp", "bot4.webp", "bot0.webp", "bot2.webp"].map(async (file) => {
      const img = new Image();
      img.src = src(file);
      await img.decode();
      return img;
    }),
  );
  const c = canvas.getContext("2d", { alpha: true });
  const ease = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  };
  const rect = (x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  };
  const grad = (x, y, x2, y2, stops) => {
    let g = c.createLinearGradient(x, y, x2, y2);
    for (let [n, color] of stops) g.addColorStop(n, color);
    return g;
  };
  const print = (s, x, y, sz, col, spacing = 0.5, skew = 0, width = 900, align = "left") => {
    c.save();
    c.translate(x, y);
    c.transform(1, 0, -skew, 1, 0, 0);
    c.fillStyle = col;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = sz + "px TM, sans-serif";
    c.letterSpacing = spacing + "px";
    c.fillText(s, 0, -sz * 0.075, width);
    c.restore();
  };
  const white = "#fffafa",
    lilac = "#c89dff",
    gold = "#ffcf70";
  const hits = meta.kills;
  const { game: stage, radar, keys } = shortZones(Boolean(meta.duo), Boolean(track));
  const { width: W, height: H } = SHORT_FRAME;
  const end = stage.y + stage.h;
  const left = 58,
    right = 1022,
    span = right - left,
    LINE = 184;
  return function portrait(t, name = meta.actor, showKeys = true, visible = true) {
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    c.imageSmoothingQuality = "high";
    c.globalAlpha = 1;
    const total = hits.length,
      n = hits.filter((k) => k[0] <= t).length,
      active = n ? hits[n - 1] : null;
    const age = active ? t - active[0] : 99,
      pulse = 1 - ease(age / 0.32),
      cue = active && active[2];
    if (!visible) return;
    // Opaque violet area for the header; the views themselves stay untouched.
    rect(0, 0, W, SHORT_HEADER, grad(0, 0, 0, SHORT_HEADER, [
      [0, "#0a0716"],
      [0.6, "#110a22"],
      [1, "#1a0f33"],
    ]));
    // Window edges: violet rule with a gold main corner, brighter on a kill.
    const edge = (y, from, to) => {
      rect(0, y, W, 4, "#8b4dff");
      if (pulse > 0) {
        c.globalAlpha = pulse;
        rect(0, y, W, 4, gold);
        c.globalAlpha = 1;
      }
      rect(from, y, to - from, 4, "#efc96d");
    };
    edge(SHORT_HEADER - 4, 0, 210);
    // The border of both views stops beside the keys, so no line runs through their letters.
    c.save();
    if (keys) {
      const gap = new Path2D();
      gap.rect(0, end, keys.x - 14, 4);
      gap.rect(keys.x + SHORT_KEYS.w + 14, end, W, 4);
      c.clip(gap);
    }
    edge(end, keys ? W - 146 : W - 210, W);
    c.restore();
    // The radar of CS2 sits in the corner of the own view; the frame keeps it apart from the game behind it.
    c.strokeStyle = "#8b4dff";
    c.lineWidth = 3;
    c.strokeRect(radar.x - 1.5, radar.y - 1.5, radar.size + 3, radar.size + 3);

    c.save();
    c.shadowColor = "#04020dd4";
    c.shadowBlur = 13;
    c.shadowOffsetY = 3;
    c.drawImage(age < 0.4 ? smile : n === total ? idle : bot, 34, 20, 112, 84);
    print(name, 160, 48, 50, white, 0.4, 0.06, 440);
    const map = (meta.map || "").replace(/^de_|^cs_/, "").toUpperCase();
    print(map, 160, 92, 26, gold, 2.1, 0, 300);
    if (total) {
      c.font = "26px TM, sans-serif";
      c.letterSpacing = "2.1px";
      const x = 160 + (map ? Math.min(300, c.measureText(map).width) + 22 : 0);
      print(`${n} / ${total}`, x, 92, 26, white, 1, 0, 90);
    }
    c.drawImage(badge, 640, 20, 80, 80);
    letters(c, 832, 45, 206);
    address(c, 832, 92, 236);
    c.restore();

    // Badge strip above the timeline. TecMon Admin stands on the far end of the timeline, never inside the row.
    if (rowBadges(meta.badges).length) {
      c.save();
      c.translate(left, 142);
      c.scale(1.12, 1.12);
      paintBadges(c, meta.badges, 0, 0, 582, t, hits, false, meta.badgeAt, 0);
      c.restore();
    }
    if (isAdmin(meta.badges)) paintAdminTab(c, right - ADMIN_TAB.w, LINE - ADMIN_TAB.h, t);

    const head = meta.death
      ? "DEATHCAM"
      : n >= 2
        ? ["", "", "DOUBLE KILL", "TRIPLE KILL", "QUAD KILL", "ACE"][n] || n + " KILLS"
        : n === 1
          ? cue
            ? "HEADSHOT"
            : "KILL"
          : total > 1
            ? total + " KILLS"
            : "HIGHLIGHT";
    const detail = meta.death
      ? typeof meta.death === "string"
        ? meta.death
        : name
      : total < 2
        ? ""
        : n === 0 || n === total
          ? killTime(hits.at(-1)[0] - hits[0][0])
          : cue && n > 1
            ? "HEADSHOT"
            : "";
    // The word appears with a kill beside the radar column and leaves again; the picture itself stays free.
    const since = n ? age : t;
    const shown = meta.death ? 1 : ease(since / 0.1) * (1 - ease((since - 1.5) / 0.25));
    if (shown > 0) {
      c.save();
      c.globalAlpha = shown;
      c.translate(24 - 24 * (1 - ease(since / 0.16)), radar.y + radar.size + 62);
      c.shadowColor = "#050512";
      c.shadowBlur = 16;
      c.shadowOffsetY = 4;
      const fs = 74 + 8 * pulse;
      print(head, 0, 0, fs, meta.death ? "#ffb3af" : n ? gold : white, 1, 0.11, 400);
      if (detail) print(detail, 4, 56, 38, white, 1, 0.105, 380);
      c.restore();
    }

    c.save();
    c.translate(left, LINE);
    rect(0, 0, span, 4, "#ffffff46");
    rect(
      0,
      0,
      Math.min(1, Math.max(t / meta.duration, 0)) * span,
      4,
      grad(0, 0, span, 0, [
        [0, "#a171ff"],
        [1, "#ffdd8f"],
      ]),
    );
    hits.forEach(([time, k, hs], i) => {
      const x = (span * time) / meta.duration;
      const reach = 1 - ease((t - time) / 0.23),
        on = i < n;
      c.save();
      c.translate(x, 2);
      c.rotate(Math.PI * 0.25);
      if (on) {
        c.shadowColor = gold;
        c.shadowBlur = 14 + reach * 23;
      }
      const s = on ? 14 + 9 * reach : 10;
      rect(-s / 2 - 2, -s / 2 - 2, s + 4, s + 4, "#17101c");
      rect(-s / 2, -s / 2, s, s, on ? (hs ? lilac : gold) : "#eee8f5");
      c.restore();
    });
    c.restore();

    if (showKeys && keys) paintShortInputs(c, track, t, keys.x, keys.y);

    // Small tag in the corner of the enemy's view, so it is clear at once whose picture this is. The key display keeps its own row.
    for (const foe of meta.enemies ?? []) {
      if (t < foe.from || t >= foe.to) continue;
      const fallen = t >= foe.hit;
      const y = keys ? keys.y + SHORT_KEYS.h + 16 : foe.y + 14, h = 46, tag = 112;
      c.save();
      c.font = "30px TM, sans-serif";
      c.letterSpacing = "0.5px";
      const room = Math.min(foe.w - 40 - tag - 34, 420);
      const w = tag + 34 + Math.min(room, c.measureText(foe.name).width);
      c.translate(foe.x + 18, y);
      c.beginPath();
      c.moveTo(12, 0);
      c.lineTo(w, 0);
      c.lineTo(w, h - 12);
      c.lineTo(w - 12, h);
      c.lineTo(0, h);
      c.lineTo(0, 12);
      c.closePath();
      c.fillStyle = "#0d081ae0";
      c.fill();
      c.strokeStyle = "#8b4dff";
      c.lineWidth = 2;
      c.stroke();
      print(videoText.enemy, 16, h / 2, 27, fallen ? "#a79fb8" : gold, 1.2, 0, tag - 20);
      print(foe.name, tag + 14, h / 2, 30, fallen ? "#a79fb8" : white, 0.5, 0, room);
      c.restore();
    }

    if (pulse > 0) {
      c.save();
      c.globalAlpha = 0.38 * pulse;
      rect(0, stage.y, 96, stage.h, grad(0, 0, 96, 0, [
        [0, "#c68bfaad"],
        [1, "#b783e900"],
      ]));
      rect(W - 96, stage.y, 96, stage.h, grad(W, 0, W - 96, 0, [
        [0, "#fac4649a"],
        [1, "#d6a44500"],
      ]));
      c.restore();
    }
  };
}
