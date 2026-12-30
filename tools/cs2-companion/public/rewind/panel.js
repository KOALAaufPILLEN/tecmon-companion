import { videoText } from "./video-text.js";
import { SHORT_KEYS } from "./short-layout.js";
// Input display in both aspect ratios. No device hooks, no inferred buttons.
/** Inputs of the demo at one moment, or null outside the scene. */
function read(track, time) {
  if (
    !track ||
    !Number.isFinite(track.tickRate) ||
    !Number.isInteger(track.every) ||
    track.every <= 0 ||
    time < 0
  )
    return null;
  const at = Math.floor((time * track.tickRate) / track.every + 0.0001);
  if (at < 0 || at >= track.dx.length) return null;
  const key = track.keys?.[at],
    has = key != null,
    command = track.mx?.[at] != null && track.my?.[at] != null;
  const held = (id) => has && !!(key & (1 << id));
  /** 1 right after the release, 0 when the key has been up for a moment. */
  const pulse = (id) => {
    if (!has || held(id)) return 0;
    const span = (0.093 * track.tickRate) / track.every;
    for (let j = 1; j <= span && at >= j; j++) {
      if (track.keys?.[at - j] & (1 << id)) return 1 - j / (span + 1);
    }
    return 0;
  };
  /** Path in relative game units, fixed display scale and no smoothing across seeks. */
  const path = (seconds, limit, zoom = 1) => {
    const count = Math.ceil((seconds * track.tickRate) / track.every);
    const ax = command ? track.mx : track.dx,
      ay = command ? track.my : track.dy;
    const gain = (command ? 0.278 : 1.04) * zoom,
      points = [[0, 0]];
    let px = 0,
      py = 0;
    for (let i = Math.max(0, at - count + 1); i <= at; i++) {
      px += (ax?.[i] ?? 0) * gain;
      py += (ay?.[i] ?? 0) * gain;
      const r = Math.hypot(px, py) || 1,
        z = (limit * Math.tanh(r / limit)) / r;
      points.push([px * z, py * z]);
    }
    return points;
  };
  return { at, has, command, held, pulse, path };
}

export function paintInputs(c, track, time, x, y, width, opacity = 0.42) {
  const now = read(track, time);
  if (!now) return;
  const { at, has, command, held, pulse } = now;
  const gold = "#ffd477",
    ink = "#171222",
    cream = "#f8f6ff",
    muted = "#cfc8e3",
    lilac = "#bf8aff";
  const scale = width / 888;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  function box(x, y, w, h, r, bg, bd, line = 1.65) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (bg) {
      c.fillStyle = bg;
      c.fill();
    }
    if (bd) {
      c.lineWidth = line;
      c.strokeStyle = bd;
      c.stroke();
    }
  }
  const grad = (x, y, w, h, top, bot) => {
    const g = c.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    return g;
  };
  const print = (s, x, y, sz, col, spacing = 0.55) => {
    c.fillStyle = col;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = sz + "px TM, sans-serif";
    c.letterSpacing = spacing + "px";
    c.fillText(s, x, y - sz * 0.085);
  };
  const alpha = Math.max(0, Math.min(1, opacity));
  const highlight = Math.min(1, alpha * 1.95),
    legend = Math.min(1, alpha * 1.66);
  c.globalAlpha = alpha;
  function button(id, label, x, y, w, s) {
    const on = held(id),
      tail = pulse(id);
    const v = y + (on ? 4 : 0);
    c.save();
    c.globalAlpha = on ? highlight : alpha;
    if (on) {
      c.shadowColor = "#ffba495a";
      c.shadowBlur = 15 * scale;
    }
    box(x + 6, y + 67, w - 12, 5, 2, on ? "#ad6612" : "#07061059");
    if (on || tail > 0)
      box(x - 1, y + 4, w + 2, 71, 12, null, on ? "#ffaf52" : "rgba(244,178,75," + tail * 0.8 + ")", 2.4);
    box(
      x,
      v,
      w,
      68,
      12,
      on ? grad(x, v, 5, 74, "#fff2bb", "#f6a92f") : grad(x, v, 0, 72, "#302a42", "#1c192c"),
      on ? "#fff5ce" : "#645b7b",
      1.65,
    );
    c.shadowBlur = on ? 0 : 4.7 * scale;
    c.shadowColor = "#13091e";
    c.globalAlpha = on ? highlight : legend;
    print(label, x + w / 2, v + 35, s || 37, on ? ink : cream);
    c.restore();
  }
  if (has) {
    button(11, "TAB", 0, 0, 107, 25);
    button(0, "W", 140, 0, 75);
    button(7, "E", 224, 0, 75);
    button(8, "R", 308, 0, 75);
    button(6, "SHIFT", 0, 82, 112, 26);
    button(1, "A", 121, 82, 75);
    button(2, "S", 205, 82, 75);
    button(3, "D", 289, 82, 75);
    button(12, "F", 373, 82, 75);
    button(5, videoText.control, 0, 164, 119, 26);
    button(4, "SPACE", 134, 164, 278, 25);
    if (track.gun?.[at]) print(String(track.gun[at]), 423, 37, 29, gold);
    // Continuous silhouette with two independently animated switches.
    c.save();
    c.translate(485, 0);
    const outline = new Path2D("M73 1C126 1 147 36 148 87L148 153Q147 234 74 234Q1 234 0 153L0 87Q1 1 73 1Z");
    c.save();
    c.clip(outline);
    c.fillStyle = grad(5, 15, 125, 197, "#474056", "#171424");
    c.fillRect(0, 102, 152, 137);
    for (let i = 0; i < 2; i++) {
      const on = held(9 + i),
        start = i * 75;
      c.globalAlpha = on ? highlight : alpha;
      c.fillStyle = on ? grad(0, 0, 0, 102, "#fff3c2", "#f7a72b") : grad(0, 0, 0, 109, "#413952", "#262137");
      c.fillRect(start, 0, 73, 102);
      if (pulse(9 + i)) {
        c.fillStyle = "rgba(255,194,81," + pulse(9 + i) * 0.3 + ")";
        c.fillRect(start, 0, 73, 102);
      }
      c.globalAlpha = on ? highlight : legend;
      print(i ? "M2" : "M1", i ? 115 : 33, 66 + (on ? 4 : 0), 24, on ? ink : muted, 0);
    }
    c.globalAlpha = alpha;
    c.fillStyle = "#0c0819";
    c.fillRect(0, 101, 149, 5);
    c.fillRect(71.5, 0, 5, 102);
    c.restore();
    c.globalAlpha = held(9) || held(10) ? highlight : alpha;
    c.strokeStyle = held(9) || held(10) ? gold : "#817591";
    c.lineWidth = 2;
    c.stroke(outline);
    c.globalAlpha = alpha;
    box(60, 26, 28, 58, 14, "#110e1c", "#554a6a");
    box(67, 35, 14, 39, 7, held(9) || held(10) ? gold : lilac);
    c.translate(74, 164);
    c.rotate(Math.PI / 4);
    box(-8, -8, 16, 16, 2, held(9) ? gold : "#b490f8");
    c.restore();
  }
  // Path over the last 180 ms.
  c.save();
  c.translate(767, 104);
  const dot = (x, y, r, colour, stroke, w) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (colour) {
      c.fillStyle = colour;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = w;
      c.strokeStyle = stroke;
      c.stroke();
    }
  };
  dot(0, 0, 96, "#131120dc", "#74658d", 2);
  dot(0, 0, 62, null, "#443654", 1.4);
  dot(0, 0, 31, null, "#443654", 1.4);
  c.beginPath();
  c.arc(0, 0, 94, 0, Math.PI * 2);
  c.clip();
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16);
    c.fillStyle = i % 8 ? "#8e809f" : "#d6b3ff";
    c.fillRect(i % 8 ? -1 : -2.5, 83, i % 8 ? 2 : 5, i % 8 ? 4 : 12);
  }
  c.fillStyle = "#ffffff26";
  c.fillRect(-94, -1, 188, 2);
  c.fillRect(-1, -94, 2, 188);
  const points = now.path(0.18, 85);
  c.globalAlpha = highlight;
  c.lineCap = "round";
  for (let j = 1; j < points.length; j++) {
    c.beginPath();
    c.moveTo(...points[j - 1]);
    c.lineTo(...points[j]);
    c.strokeStyle = "rgba(180,126,255," + (0.35 + (0.64 * j) / points.length) + ")";
    c.lineWidth = 2 + (5 * j) / points.length;
    c.stroke();
  }
  const [xx, yy] = points.at(-1);
  c.shadowBlur = 14 * scale;
  c.shadowColor = lilac;
  dot(xx, yy, 10, held(9) ? gold : lilac, "#fff6f1", 2.4);
  c.restore();
  c.globalAlpha = legend;
  c.shadowColor = "#130d20";
  c.shadowBlur = 3 * scale;
  print(command ? videoText.mouse : videoText.aimTrail, 767, 226, 22, muted, 2.4);
  c.restore();
}

const SHORT_LABELS = Object.freeze({ tab: "TAB", w: "W", e: "E", r: "R", a: "A", s: "S", d: "D", f: "F", shift: "SHIFT", ctrl: videoText.control, space: "SPACE" });
/** Bit of each key, same order as KEYS in input-overlay.mjs. */
const BITS = Object.freeze({ w: 0, a: 1, s: 2, d: 3, space: 4, ctrl: 5, shift: 6, e: 7, r: 8, m1: 9, m2: 10, tab: 11, f: 12 });

/** Key display of a Short: the same keyboard, mouse and trail as outlines, no background. A pressed key turns solid gold. */
export function paintShortInputs(c, track, time, x, y) {
  const now = read(track, time);
  if (!now) return;
  const white = "#fffffff0",
    gold = "#efc96d",
    lilac = "#c89dff",
    ink = "#171222",
    shade = "#0a061299";
  c.save();
  c.translate(x, y);
  c.lineJoin = "round";
  c.lineCap = "round";
  const round = ({ x, y, w, h }, r) => {
    const p = new Path2D();
    p.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, r);
    return p;
  };
  /** The dark line under the light one keeps an outline readable on bright walls. */
  const frame = (path, colour = white, width = 2.5) => {
    c.strokeStyle = shade;
    c.lineWidth = width + 3.5;
    c.stroke(path);
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.stroke(path);
  };
  const text = (label, b, size, colour) => {
    c.font = size + "px TM, sans-serif";
    c.letterSpacing = "0.5px";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const at = [b.x + b.w / 2, b.y + b.h / 2 - size * 0.06];
    if (colour !== ink) {
      c.strokeStyle = "#0a0612b8";
      c.lineWidth = 5;
      c.strokeText(label, ...at);
    }
    c.fillStyle = colour;
    c.fillText(label, ...at);
  };
  /** Gold while held, a gold outline that fades right after the release, otherwise only the outline. */
  const press = (id, path) => {
    if (now.held(BITS[id])) {
      c.save();
      c.shadowColor = "#ffba49a0";
      c.shadowBlur = 16;
      c.fillStyle = gold;
      c.fill(path);
      c.restore();
      c.strokeStyle = "#fff2c4";
      c.lineWidth = 2.5;
      c.stroke(path);
      return ink;
    }
    frame(path);
    const tail = now.pulse(BITS[id]);
    if (tail > 0) {
      c.save();
      c.globalAlpha = tail;
      frame(path, gold);
      c.restore();
    }
    return white;
  };
  const { keys, gun, mouse, m1, m2, wheel, pad, label } = SHORT_KEYS;
  if (now.has) {
    for (const [id, b] of Object.entries(keys)) text(SHORT_LABELS[id], b, SHORT_LABELS[id].length > 1 ? 24 : 34, press(id, round(b, 10)));
    if (track.gun?.[now.at]) text(String(track.gun[now.at]), gun, 30, gold);
    // One silhouette: two buttons on top, the body below, the wheel between the buttons.
    const { x: l, y: t, w, h } = mouse,
      r = l + w,
      m = l + w / 2,
      row = t + m1.h;
    const left = new Path2D(`M${m - 2} ${t + 1.5}Q${l + 2} ${t + 3} ${l + 1.5} ${row - 2}L${m - 2} ${row - 2}Z`);
    const right = new Path2D(`M${m + 2} ${t + 1.5}Q${r - 2} ${t + 3} ${r - 1.5} ${row - 2}L${m + 2} ${row - 2}Z`);
    const body = new Path2D(`M${l + 1.5} ${row + 5}L${r - 1.5} ${row + 5}L${r - 1.5} ${t + 136}Q${r - 2} ${t + h - 1.5} ${m} ${t + h - 1.5}Q${l + 2} ${t + h - 1.5} ${l + 1.5} ${t + 136}Z`);
    frame(body);
    const low = { y: m1.y + 48, w: 36, h: 36 };
    const inks = [press("m1", left), press("m2", right)];
    text("M1", { ...low, x: m1.x + 11 }, 21, inks[0]);
    text("M2", { ...low, x: m2.x + m2.w - 47 }, 21, inks[1]);
    const middle = round(wheel, 9);
    c.fillStyle = "#120b24";
    c.fill(middle);
    frame(middle, lilac);
  }
  // Without key data only the trail is shown, then in the middle.
  else c.translate(SHORT_KEYS.w / 2 - pad.x - pad.w / 2, 0);
  // Round field with the path of the crosshair over the last moments.
  const cx = pad.x + pad.w / 2,
    cy = pad.y + pad.h / 2,
    r = pad.w / 2 - 2;
  const ring = new Path2D();
  ring.arc(cx, cy, r, 0, Math.PI * 2);
  frame(ring);
  const cross = new Path2D(`M${cx - r + 8} ${cy}H${cx - r + 24}M${cx + r - 24} ${cy}H${cx + r - 8}M${cx} ${cy - r + 8}V${cy - r + 24}M${cx} ${cy + r - 24}V${cy + r - 8}`);
  frame(cross, "#ffffffb0", 2);
  text(now.command ? videoText.mouse : videoText.aimTrail, label, 19, white);
  c.translate(cx, cy);
  const points = now.path(0.3, r - 14, 0.9);
  for (const [grow, colour] of [[4, "#0a0612"], [0, lilac]]) {
    for (let j = 1; j < points.length; j++) {
      const age = j / points.length;
      c.globalAlpha = (0.25 + 0.75 * age) * (grow ? 0.45 : 1);
      c.beginPath();
      c.moveTo(...points[j - 1]);
      c.lineTo(...points[j]);
      c.strokeStyle = colour;
      c.lineWidth = 2 + 4 * age + grow;
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  c.beginPath();
  c.arc(...points.at(-1), 8, 0, Math.PI * 2);
  c.fillStyle = now.held(BITS.m1) ? gold : lilac;
  c.fill();
  c.strokeStyle = "#fff6f1";
  c.lineWidth = 2.4;
  c.stroke();
  c.restore();
}
