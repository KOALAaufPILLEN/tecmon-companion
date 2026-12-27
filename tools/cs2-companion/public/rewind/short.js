import { letters, loadWordmark, address } from "./word.js";
import { badgeOpen, isAdmin, paintAdminTab, paintBadges, rowBadges } from "./badges.js";
import { paintInputs } from "./panel.js";
import { killTime } from "./video-text.js";
// Portrait overlay for a centre crop. The source remains on its original timeline.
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
  const poly = (d, col) => {
    c.fillStyle = col;
    c.fill(new Path2D(d));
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
  return function portrait(t, name = meta.actor, showKeys = true, visible = true, opacity = 0.42) {
    c.setTransform(canvas.width / 1080, 0, 0, canvas.height / 1920, 0, 0);
    c.clearRect(0, 0, 1080, 1920);
    c.imageSmoothingQuality = "high";
    c.globalAlpha = 1;
    const total = hits.length,
      n = hits.filter((k) => k[0] <= t).length,
      active = n ? hits[n - 1] : null;
    const age = active ? t - active[0] : 99,
      pulse = 1 - ease(age / 0.32),
      cue = active && active[2];
    const plate = showKeys && track;
    if (!visible) return;
    // No matting or lower band. Protect only the top line against the captured scoreboard.
    rect(
      0,
      0,
      1080,
      444,
      grad(0, 0, 0, 444, [
        [0, "#090714f8"],
        [0.34, "#0a0915f2"],
        [0.61, "#100c1de9"],
        [0.74, "#100c1db7"],
        [0.89, "#100c1d2c"],
        [1, "#100c1d00"],
      ]),
    );
    c.save();
    c.shadowColor = "#04020dd4";
    c.shadowBlur = 13;
    c.shadowOffsetY = 3;
    c.drawImage(age < 0.4 ? smile : n === total ? idle : bot, 34, 51, 140, 105);
    print(name, 180, 92, 55, white, 0.4, 0.06, 381);
    print((meta.map || "").replace(/^de_|^cs_/, "").toUpperCase(), 180, 137, 26, gold, 2.1, 0, 362);
    c.drawImage(badge, 606, 67, 80, 80);
    letters(c, 798, 90, 211);
    address(c, 798, 137, 224);
    c.restore();
    if (rowBadges(meta.badges).length) {
      c.save();
      c.translate(476, 331);
      c.scale(1.25, 1.25);
      paintBadges(c, meta.badges, 0, 0, 652, t, hits, false, meta.badgeAt);
      c.restore();
    }
    // TecMon Admin hangs under the badge row, like on the landscape card.
    if (isAdmin(meta.badges)) paintAdminTab(c, 409, 310 + 58 * badgeOpen(meta.badges, t, hits, meta.badgeAt), t, false, true);
    const accel = 1 - ease(t / 0.205);
    c.save();
    c.translate(56 - 24 * accel, 220);
    c.shadowColor = "#050512bd";
    c.shadowBlur = 14;
    c.shadowOffsetY = 4;
    const head =
      n >= 2
        ? ["", "", "DOUBLE KILL", "TRIPLE KILL", "QUAD KILL", "ACE"][n] || n + " KILLS"
        : n === 1
          ? cue
            ? "HEADSHOT"
            : "KILL"
          : total > 1
            ? total + " KILLS"
            : "HIGHLIGHT";
    const detail =
      total < 2
        ? ""
        : n === 0 || n === total
          ? killTime(hits.at(-1)[0] - hits[0][0])
          : cue && n > 1
            ? "HEADSHOT"
            : "";
    const fs = 82 + 6 * pulse;
    c.font = fs + "px TM";
    c.letterSpacing = "1px";
    const w = Math.min(c.measureText(head).width, detail ? 480 : 615);
    print(head, 0, 0, fs, white, 1, 0.11, w);
    if (detail) print(detail, w + 27, 12, 39, gold, 1, 0.105, 192);
    if (total) {
      print(String(n).padStart(2, "0"), 763, 4, 53, gold, 1, 0.07, 75, "right");
      print("/ " + String(total).padStart(2, "0"), 775, 7, 33, white, 0.55, 0.06, 74);
    }
    c.restore();
    const span = 840;
    c.save();
    c.translate(58, 284);
    rect(0, 0, span, 3, "#ffffff46");
    rect(
      0,
      0,
      Math.min(1, Math.max(t / meta.duration, 0)) * span,
      3,
      grad(0, 0, 840, 0, [
        [0, "#a171ff"],
        [1, "#ffdd8f"],
      ]),
    );
    hits.forEach(([time, k, hs], i) => {
      const x = (span * time) / meta.duration;
      const reach = 1 - ease((t - time) / 0.23),
        on = i < n;
      c.save();
      c.translate(x, 1.5);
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
    if (meta.death) {
      const label = typeof meta.death === "string" ? meta.death : name;
      poly("M58 312H648L634 366H58Z", "#100b1ef5");
      rect(58, 312, 5, 54, "#ff9792");
      print("DEATHCAM", 81, 340, 29, "#ffb3af", 1.3, 0, 158);
      print(label, 255, 340, 33, white, 0.6, 0.05, 349);
    }
    if (plate && !meta.death) paintInputs(c, track, t, 62, 1550, 655, opacity);
    if (pulse > 0) {
      c.save();
      c.globalAlpha = 0.38 * pulse;
      rect(
        0,
        0,
        127,
        1920,
        grad(0, 0, 127, 0, [
          [0, "#c68bfaad"],
          [1, "#b783e900"],
        ]),
      );
      rect(
        952,
        0,
        128,
        1920,
        grad(1080, 0, 952, 0, [
          [0, "#fac4649a"],
          [1, "#d6a44500"],
        ]),
      );
      c.restore();
    }
  };
}
