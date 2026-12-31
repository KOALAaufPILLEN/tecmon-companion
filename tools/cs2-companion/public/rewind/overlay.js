import { badgeOpen, isAdmin, paintAdminTab, paintBadges } from "./badges.js";
import { paintInputs } from "./panel.js";
import { copyright, videoTags, videoText } from "./video-text.js";
import { letters, loadWordmark, address } from "./word.js";
const f = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
const smooth = (a, b, t) => {
  const u = f((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const names = ["", "KILL", "DOUBLE KILL", "TRIPLE KILL", "QUAD KILL", "ACE"];
const amber = "#ffd675",
  ivory = "#fffaf2",
  light = "#ede5ff",
  iris = "#bb83ff";
export async function makeHud(src, canvas, track, info) {
  const ctx = canvas.getContext("2d", { alpha: true }),
    c = ctx;
  await loadWordmark(src);
  const is = await Promise.all(
    ["logo.webp", "bot0.webp", "bot1.webp", "bot2.webp", "bot3.webp", "bot4.webp"].map(async (name) => {
      const img = new Image();
      img.src = src(name);
      await img.decode();
      return img;
    }),
  );
  const [logo, normal, blink, happy, wink, focus] = is;
  let calm = false;
  const font = await new FontFace("TM", "url(" + src("font.ttf") + ")").load();
  document.fonts.add(font);
  const poly = (path, fill, stroke, width = 1) => {
    let p = new Path2D(path);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(p);
    }
  };
  const rect = (x, y, w, h, fill) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  const grad = (x, y, u, v, colors) => {
    let g = c.createLinearGradient(x, y, u, v);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  const radial = (x, y, r, colors) => {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  function txt(s, x, y, size, color, track = 0, align = "left", max = 900, ital = 0) {
    c.save();
    c.translate(x, y);
    if (ital) c.transform(1, 0, -ital, 1, 0, 0);
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = size + "px TM, Bahnschrift, sans-serif";
    c.letterSpacing = track + "px";
    c.fillStyle = color;
    c.fillText(s, 0, 0, max);
    c.restore();
  }
  const skull = (x, y, d, ink, hs = false) => {
    c.save();
    c.translate(x, y);
    c.scale(d / 24, d / 24);
    c.beginPath();
    const cut = new Path2D(
      "M12 1C6 1 2 5 2 10L3 16L7 18L8 22H10V19H11V22H13V19H14V22H16L17 18L21 16L22 10C22 5 18 1 12 1Z M5 9L11 11L10 14L7 14L5 12Z M19 9L13 11L14 14L17 14L19 12Z M12 13L10.4 16.9L13.6 16.9Z",
    );
    c.fillStyle = ink;
    c.fill(cut, "evenodd");
    if (hs) {
      c.lineWidth = 1.65;
      c.strokeStyle = ink;
      c.beginPath();
      c.arc(12, 9.5, 13, Math.PI * 0.79, Math.PI * 2.21);
      c.stroke();
      poly("M12 -8V0 M-5 10H1 M23 10H29", null, ink, 1.9);
    }
    c.restore();
  };
  const pin = (x, y, d, ink) => {
    c.save();
    c.translate(x, y);
    c.scale(d / 22, d / 22);
    c.fillStyle = ink;
    c.fill(
      new Path2D(
        "M10 1 A8.8 8.8 0 0 0 1.2 9.8 Q1.2 15 10 23Q18.8 15 18.8 9.8A8.8 8.8 0 0 0 10 1 M10 6A3.5 3.5 0 1 0 10 13A3.5 3.5 0 1 0 10 6",
      ),
      "evenodd",
    );
    c.restore();
  };
  // Tags and copyright share the logo's line at the top right. The kill feed of CS2 starts right below at y = 66 and the
  // scoreboard ends at x = 1290, so this strip never grows downwards or further to the left.
  function tagLine(t) {
    const { fixed, moment, at } = videoTags(info.map, info.kills, t);
    c.save();
    c.shadowColor = "#080413ac";
    c.shadowBlur = 6;
    c.shadowOffsetY = 3;
    poly("M-580 -1H-260L-240 43H-570L-580 33Z", grad(-580, 0, -240, 0, ["#150d24e0", "#0c0a18e6", "#0c0914c4"]));
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    poly("M-580 -1H-576V31.5L-566.5 41V43H-570L-580 33Z", grad(0, 0, 0, 43, ["#ffe497", "#d59745"]));
    c.font = "21px TM";
    c.letterSpacing = "0.6px";
    let x = -562;
    fixed.forEach((tag, i) => {
      txt(tag, x, 11.5, 21, i ? light : amber, 0.6);
      x += c.measureText(tag).width + 9;
    });
    if (moment) {
      const u = calm ? 1 : smooth(at, at + 0.22, t);
      c.save();
      c.globalAlpha *= u;
      txt(moment, x + 14 * (1 - u), 11.5, 21, "#d8a1ff", 0.6, "left", -272 - x);
      c.restore();
    }
    txt(copyright(info.year), -562, 32, 17.5, "#ded2f4", 0.7, "left", 296);
    c.restore();
  }
  function topBrand(t) {
    c.save();
    c.translate(1890, 16);
    tagLine(t);
    c.shadowColor = "#080413ac";
    c.shadowBlur = 6;
    c.shadowOffsetY = 3;
    poly("M-233 -1H-10L0 9V43H-213Z", grad(-235, 0, 0, 0, ["#0c0914ad", "#0c0a18e6", "#150d24e0"]));
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    poly("M-242 -1H-237L-217 43H-222Z", amber);
    poly("M-252 -1H-247L-227 43H-232Z", iris);
    c.drawImage(logo, -213, -3, 49, 49);
    letters(c, -83, 21.5, 137);
    c.restore();
  }
  function signature(t, n, head, age, name) {
    const active = age >= 0 && age < 1.84;
    const enter = active ? smooth(0, 0.11, age) * (1 - smooth(1.55, 1.84, age)) : 0;
    const bump = active ? Math.sin(f(age / 0.29) * Math.PI) * 0.14 : 0;
    c.save();
    c.translate(44, 817);
    c.font = "54px TM";
    c.letterSpacing = ".25px";
    let sw = Math.min(297, Math.max(196, c.measureText(name).width));
    const W = Math.round(186 + sw + 105),
      end = W - 92;
    const center = (W - 20) / 2;
    const gold = grad(16, 110, W - 23, 110, ["#ffda88", "#b57837", "#fff1ad", "#d39742", "#ffe29a"]);
    // The strip unfolds after the name plate, or with the first badge if this player has none yet.
    const open = badgeOpen(info.badges, t, info.kills, info.badgeAt, calm);
    if (open > 0) {
      c.save();
      c.translate(16, 0);
      c.scale(Math.max(0.001, open), 1);
      c.translate(-16, 0);
      poly(
        "M16 148H" + (W - 31) + "l-9 43H30l-14-14Z",
        grad(16, 148, W - 31, 191, ["#1c1033fa", "#090715fa", "#211038fa"]),
        gold, 2,
      );
      c.restore();
      if (open > 0.98) paintBadges(c, info.badges, center - 2, 169, W - 82, t, info.kills, calm, info.badgeAt);
    }
    poly(
      "M16 109H" + (W - 23) + "l-8 39H16Z",
      grad(16, 109, W - 23, 109, ["#1b0e2fec", "#0a0818f7", "#1c0c31eb"]),
      gold, 2.4,
    );
    for (const sign of [-1, 1]) {
      const x = center + sign * 148,
        u = center + sign * (W / 2 - 43);
      rect(x, 129, u - x, 1.8, grad(x, 0, u, 0, ["#cb94ff", "#a578ff14"]));
    }
    const plate = "M26 0H" + W + "l-23 110H16L0 94V26Z";
    c.save();
    c.shadowColor = "#03010fc9";
    c.shadowBlur = 18;
    c.shadowOffsetY = 6;
    poly(plate, grad(6, 0, W, 110, ["#281343f5", "#100e21f5", "#0a0915ed"]));
    c.restore();
    address(c, center, 129, 272);
    c.save();
    c.clip(new Path2D(plate));
    rect(0, 0, 247, 110, radial(72, 52, 157, ["#c56fffbb", "#7a28eb77", "#511fc500"]));
    for (let i = 0; i < 95; i += 6) poly("M" + (i + 52) + " 0l-37 111", null, "#f8cbff25", 1.3);
    poly("M144 -5L115 115", null, "#bd81ff9e", 1.8);
    poly("M" + (end - 8) + " 0l-24 112h94l26 -112Z", grad(0, 0, 0, 110, ["#46285ca0", "#1b122da8"]));
    poly("M" + (end - 8) + " 0l-24 112", null, "#ad94cd56", 1.5);
    if (active) {
      let x = age * 1100 - 80;
      poly(
        "M" + x + " 0h110l-48 110h-110z",
        grad(x - 40, 0, x + 78, 50, ["#effcff00", "#ffffff1a", "#ffffff00"]),
      );
    }
    c.restore();
    poly(plate, null, grad(0, 0, W, 0, ["#ecc070", "#aa72fc", "#f5bf5d"]), 1.6);
    poly("M1 26L26 0H143L142 4H28L5 28V90L0 88Z", grad(0, 0, 145, 0, ["#faf0af", "#eda84b", "#eeb45900"]));
    // The gold edge runs flush down the whole card: plate, address row and, when shown, the badge strip.
    const edge = 148 + 43 * open;
    const drop = (23 * edge) / 110;
    poly(
      "M" + (W + 6) + " 0h6l" + -drop + " " + edge + "h-6Z",
      grad(0, 0, 0, edge, ["#ffe497", "#eab45a", "#d59745"]),
    );
    // TecMon Admin is a special badge: its own gold tab on top of the plate, not a slot in the row.
    // TecMon Admin hangs below the card, under the badge strip, so the kill banner keeps the top.
    if (isAdmin(info.badges)) paintAdminTab(c, 150, edge - 1, t, calm, true);
    // The drone reads the real event. No extra attention cues while aiming.
    const img =
      active && age < 0.52
        ? n >= 3
          ? happy
          : head
            ? wink
            : focus
        : Math.abs(t - 1.42) < 0.053
          ? blink
          : normal;
    c.save();
    c.translate(66, 51 - 2 * Math.sin(t * 3) - bump * 27);
    c.scale(1 + bump * 0.34, 1 + bump * 0.34);
    c.shadowBlur = 15;
    c.shadowOffsetY = 7;
    c.shadowColor = "#07010caa";
    c.drawImage(img, -77, -57.75, 154, 115.5);
    c.restore();
    pin(149, 16, 19, amber);
    txt(info.map.toUpperCase(), 174, 25.5, 21, amber, 1.5, "left", 68);
    rect(247, 17, 1.5, 18, "#b8a1d48f");
    txt(
      videoText.scene + " " + info.scene + "/" + info.total,
      261,
      25.5,
      20,
      light,
      1.25,
      "left",
      Math.max(58, end - 274),
    );
    txt(name, 146, 69, 55, ivory, 0.25, "left", sw, 0.068);
    const cx = end + 26;
    c.save();
    c.translate(cx, 50);
    c.scale(1 + bump, 1 + bump);
    skull(-29, -9, 24, head && active ? iris : amber, head && active);
    txt(String(n), 12, -2, 49, n ? amber : ivory, 0, "center");
    c.restore();
    for (let i = 0; i < 5; i++) {
      const x = cx - 34 + 12 * i;
      const hs = info.kills.find((k) => k[1] === i + 1)?.[2];
      poly("M" + x + " 84h9l-3 9h-9Z", i < n ? (hs ? "#d8a1ff" : amber) : "#554961");
    }
    if (enter > 0) {
      c.save();
      c.globalAlpha = enter;
      c.translate(142, -40 * enter);
      const label = head && n === 1 ? "HEADSHOT" : names[n] || n + " KILLS";
      const full = 205 + Math.max(0, label.length - 8) * 9 + (head && n > 1 ? 30 : 0);
      poly("M11 0H" + full + "l-11 38H0Z", grad(0, 0, full, 32, ["#ffbd50", "#fff0ba", "#efaf40"]));
      poly("M-1 0H6L-5 38H-12Z", iris);
      poly("M" + (full + 4) + " 0h4l-11 38h-4z", amber);
      skull(21, 9, 23, "#241426", head);
      txt(label, 56, 17.4, 27, "#1c1027", 1.7, "left", full - 70, 0.05);
      if (head && n > 1) {
        rect(full - 49, 8, 1.5, 21, "#74401c9c");
        txt("HS", full - 29, 18, 20, "#2b1539", 1, "center");
      }
      c.restore();
    }
    c.restore();
  }
  return (
    t,
    visible = true,
    name = info.actor,
    death = false,
    reduced = false,
    showKeys = false,
    opacity = 0.42,
  ) => {
    calm = reduced;
    let [tick, n, hs] = [...info.kills].reverse().find(([s]) => t >= s) || [-5, 0, 0];
    let age = t - tick;
    const time = t;
    c.setTransform(canvas.width / 1920, 0, 0, canvas.height / 1080, 0, 0);
    c.clearRect(0, 0, 1920, 1080);
    c.imageSmoothingQuality = "high";
    if (!visible) return canvas;
    if (showKeys) paintInputs(c, track, t, 1302, 815, 438, opacity);
    c.save();
    const enter = reduced ? 1 : 1 - (1 - f((t + 0.03) / 0.35)) ** 3;
    c.globalAlpha = enter;
    c.translate(-86 * (1 - enter), 0);
    if (reduced) {
      if (age < 1.65) age = 0.35;
      else age = 2;
      t = 1;
    }
    signature(t, n, hs, age, name);
    c.restore();
    topBrand(time);
    if (death) {
      const x = 960,
        y = 235;
      c.save();
      c.translate(x, y);
      poly("M-210 -22H210L194 22H-194Z", "#140f20f7");
      poly("M-194 22H194", null, "#fa8a8b", 2);
      skull(-157, -10, 23, "#ff9792");
      txt("DEATHCAM", -121, -1, 22, "#ffb3af", 1.5);
      txt(typeof death === "string" ? death : name, 73, -1, 28, ivory, 0.3, "center", 181);
      c.restore();
    }
    return canvas;
  };
}
