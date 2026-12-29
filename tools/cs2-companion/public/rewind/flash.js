// Title look "Kurz": diagonal strips slam together to the first scene, break apart and leave the brand. Half as long.
import { bell, clamp, into, mix, out, random, sm, snap, stage } from "./kit.js";

export const SECONDS = { intro: 2.6, outro: 3.2 };
const LEAN = 0.32;

export async function boot(w, h, clip, kind = "intro") {
  const S = await stage(w, h, kind), { tall, W, H, X, Y, c, glow, star } = S, end = kind === "outro";
  const clock = { value: 0 }, push = { value: 0 };
  const night = S.backdrop({ t: clock, push }, `
uniform float t,push;
void main(){
 float along=p.x*.952+p.y*.305,across=p.y*.952-p.x*.305;
 float n=cloud(vec2(across*.0021+t*.12,along*.0016)),m=cloud(vec2(across*.004-t*.2,along*.003+n));
 vec3 c=vec3(.020,.008,.050)+vec3(.36,.10,.86)*n*m*(1.05+push*1.3)*gauss(length(p/size)*1.35);
 c+=vec3(.80,.22,.62)*.30*pow(m,2.)*gauss((along-size.x*.12)/size.x*2.);
 // Wide diagonal panels like the cut corners of TecMon, slowly drifting.
 float lane=along*.0031+t*.16,edge=fract(lane);
 c*=.84+.16*step(.5,fract(lane*.5));
 c+=vec3(.55,.30,1.)*(1.-smoothstep(0.,.012,edge))*.16;
 // Fast streaks along the strips.
 float row=floor(along*.045),s=rand(vec2(row,3.)),run=fract(across*.00042*(s>.5?1.:-1.)+t*(1.1+s*1.8)+s*9.);
 float streak=step(.80,s)*smoothstep(.70,1.,run)*smoothstep(.5,.3,abs(fract(along*.045)-.5));
 c+=mix(vec3(.58,.28,1.),vec3(1.,.72,.30),step(.94,s))*streak*(.10+push*1.4);
 c*=1.-.6*smoothstep(.45,1.35,length(p/size*2.));
 c+=(rand(gl_FragCoord.xy+floor(t*30.))-.5)*.022;
 gl_FragColor=vec4(c,1.);
}`);

  // Strips lean by the same angle everywhere. Portrait uses flatter strips lying on top of each other.
  const count = tall ? 7 : 6, rand = random(7919);
  const strips = Array.from({ length: count }, (_, i) => ({ side: i % 2 ? 1 : -1, wait: Math.abs(i - (count - 1) / 2) * 0.034 + rand() * 0.012 }));
  const lean = tall ? W * LEAN * 0.62 : H * LEAN, span = (tall ? H + lean : W + lean) / count;
  function outline(i, grow = 0) {
    const a = i * span - lean / 2 - (i ? grow : 400), b = (i + 1) * span - lean / 2 + (i < count - 1 ? grow : 400);
    c.beginPath();
    if (tall) {
      c.moveTo(0, a + lean / 2);
      c.lineTo(W, a - lean / 2);
      c.lineTo(W, b - lean / 2);
      c.lineTo(0, b + lean / 2);
    } else {
      c.moveTo(a + lean / 2, 0);
      c.lineTo(b + lean / 2, 0);
      c.lineTo(b - lean / 2, H);
      c.lineTo(a - lean / 2, H);
    }
    c.closePath();
  }
  function seam(i, ink, width) {
    const a = i * span - lean / 2;
    c.beginPath();
    if (tall) {
      c.moveTo(0, a + lean / 2);
      c.lineTo(W, a - lean / 2);
    } else {
      c.moveTo(a + lean / 2, 0);
      c.lineTo(a - lean / 2, H);
    }
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
  }
  /** Moves strip i along its own slope: 0 = in place, 1 = just outside the picture. */
  function slide(i, u) {
    const { side } = strips[i], far = 1.06 * side * u;
    c.translate(tall ? W * far : -lean * far, tall ? -lean * far : H * far);
  }
  /** `at(i)` says how far strip i is away; `draw` paints the whole picture, each strip shows its part. */
  function cut(at, draw, light = 1, dark = 0) {
    for (let i = 0; i < count; i++) {
      const u = at(i);
      if (u >= 1) continue;
      c.save();
      slide(i, u);
      c.save();
      outline(i, 0.6);
      c.clip();
      draw(i, u);
      if (dark) {
        c.fillStyle = i % 2 ? "rgba(32,8,84," + dark + ")" : "rgba(8,3,26," + dark + ")";
        c.fillRect(-W, -H, W * 3, H * 3);
      }
      c.restore();
      const k = light * clamp(u * 5);
      if (k > 0.01) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = k;
        for (const n of [i, i + 1]) if (n > 0 && n < count) {
          seam(n, "#8d3dff50", 26);
          seam(n, i % 2 ? "#ffc85a" : "#c58bff", 5);
        }
      }
      c.restore();
    }
  }
  const cover = (image, zoom, x = 0) => {
    const height = H * zoom, width = (height * 16) / 9;
    c.drawImage(image, X - width / 2 + x, Y - height / 2, width, height);
  };

  const lockup = tall
    ? { lx: X, ly: 660, d: 660, wx: X, wy: 1150, ww: 950, ty: 1330, sy: 1444, sw: 800, uy: 1540 }
    : { lx: 470, ly: 508, d: 500, wx: 1214, wy: 446, ww: 980, ty: 620, sy: 730, sw: 690, uy: 822 };
  const L = lockup;
  function brand(t, at) {
    const k = sm(at - 0.02, at + 0.05, t);
    if (k <= 0) return;
    const drift = 1 + 0.016 * (t - at);
    c.save();
    c.translate(X, Y);
    c.scale(drift, drift);
    c.translate(-X, -Y);
    // The dark slanted plate keeps the brand readable over the streaks.
    if (!tall) {
      const open = out(at + 0.12, at + 0.42, t, 4);
      c.save();
      c.translate(X, 560);
      c.transform(1, 0, -LEAN, 1, 0, 0);
      c.scale(open, 1);
      const g = c.createLinearGradient(-960, 0, 960, 0);
      for (const [u, ink] of [[0, "#0b041f00"], [0.16, "#0b041fb8"], [0.84, "#0b041fb8"], [1, "#0b041f00"]]) g.addColorStop(u, ink);
      c.fillStyle = g;
      c.fillRect(-960, -290, 1920, 580);
      const line = c.createLinearGradient(-820, 0, 820, 0);
      for (const [u, ink] of [[0, "#ffc85a00"], [0.3, "#ffc85a"], [0.7, "#a65cff"], [1, "#a65cff00"]]) line.addColorStop(u, ink);
      c.fillStyle = line;
      c.fillRect(-820, -292, 1640, 3);
      c.fillRect(-820, 289, 1640, 3);
      c.restore();
    }
    const flash = t < at + 0.08 ? 0 : Math.exp(-(t - at - 0.08) * 7);
    glow(L.lx, L.ly, L.d * 0.95, L.d * 0.8, "#8d35ff", 0.5 * k + 0.4 * flash);
    const hit = snap(at, at + 0.3, t, 1.5);
    c.save();
    c.globalAlpha = k;
    c.translate(L.lx, L.ly);
    c.rotate((1 - hit) * -0.5);
    const big = mix(2.1, 1, hit);
    c.scale(big, big);
    S.logo(0, 0, L.d, clamp((t - at - 0.75) / 0.6));
    c.restore();
    const wt = sm(at + 0.06, at + 0.12, t), land = snap(at + 0.06, at + 0.36, t, 1.3);
    c.save();
    c.translate(L.wx + (tall ? 0 : (1 - land) * 420), L.wy + (tall ? (1 - land) * 260 : 0));
    if (!tall) c.transform(1, 0, -(1 - land) * 0.5, 1, 0, 0);
    S.word(0, 0, L.ww, wt);
    c.restore();
    S.tagline(L.wx, L.ty, sm(at + 0.24, at + 0.46, t));
    S.site(L.wx, L.sy, L.sw, sm(at + 0.34, at + 0.56, t));
    S.subtitle(L.wx, L.uy, clip.subtitle, sm(at + 0.44, at + 0.64, t));
    star(L.lx + L.d * 0.2, L.ly - L.d * 0.27, bell(t, at + 0.2, 0.07) + bell(t, at + 1.18, 0.1), 150);
    star(L.wx - L.ww * 0.3, L.wy - 74, bell(t, at + 0.42, 0.08), 130);
    c.restore();
    glow(X, tall ? 900 : 540, 1500, 30, "#ffe4a3", flash * 0.85);
  }
  function leave(t, from) {
    if (t < from) return;
    const art = S.freeze();
    S.next();
    cut((i) => into(from + strips[i].wait * 0.8, from + 0.24 + strips[i].wait * 0.8, t, 2.2), () => c.drawImage(art, 0, 0, W, H));
  }

  const split = 0.62;
  function sampleIntro(t) {
    clock.value = t;
    push.value = bell(t, split + 0.08, 0.16);
    S.begin();
    S.render(night);
    if (t < split + 0.5) {
      const zoom = 1.12 - 0.08 * out(0, 0.62, t, 2), nudge = 10 * Math.exp(-Math.max(0, t - 0.36) * 16) * Math.sin(t * 150) * (t > 0.36 ? 1 : 0);
      cut((i) => t < split
        ? 1 - out(0.01 + strips[i].wait * 1.7, 0.27 + strips[i].wait * 1.7, t, 3.4)
        : into(split + strips[i].wait, split + 0.24 + strips[i].wait, t, 2),
      () => cover(S.still, zoom, nudge), 1, 0.62 * (1 - sm(0.2, 0.42, t)));
      // One flash runs along the closed seams, then they break open.
      const line = bell(t, 0.4, 0.07) + sm(split - 0.1, split, t) * (1 - sm(split, split + 0.03, t));
      if (line > 0.01) {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = clamp(line);
        for (let i = 1; i < count; i++) {
          seam(i, "#a14bff40", 34);
          seam(i, "#ffe0a0", 5);
        }
        c.restore();
      }
    }
    brand(t, 0.72);
    S.bloom(mix(0.2, 1, sm(split, split + 0.2, t)));
    leave(t, SECONDS.intro - 0.4);
    return S.screen;
  }

  function sampleOutro(t) {
    clock.value = t;
    push.value = bell(t, 0.5, 0.16);
    S.begin();
    S.render(night);
    const go = into(0.3, 0.7, t, 2.2), draw = out(0.06, 0.24, t, 2), tilt = tall ? 0.32 : 0.52;
    // One clean cut through the last frame; both halves slide apart along it.
    const dx = Math.cos(-tilt), dy = Math.sin(-tilt), R = 1400;
    if (go < 1) for (const side of [-1, 1]) {
      c.save();
      c.translate(side * (dx * 420 * go - dy * 1500 * go), side * (dy * 420 * go + dx * 1500 * go));
      c.beginPath();
      c.moveTo(X - dx * R, Y - dy * R);
      c.lineTo(X + dx * R, Y + dy * R);
      c.lineTo(X + dx * R - dy * side * R * 2, Y + dy * R + dx * side * R * 2);
      c.lineTo(X - dx * R - dy * side * R * 2, Y - dy * R + dx * side * R * 2);
      c.closePath();
      c.save();
      c.clip();
      cover(S.still, 1 + 0.03 * sm(0, 0.4, t));
      c.fillStyle = "rgba(24,6,66," + 0.42 * sm(0.04, 0.3, t) + ")";
      c.fillRect(-W, -H, W * 3, H * 3);
      c.restore();
      c.globalCompositeOperation = "lighter";
      const from = [X - dx * R, Y - dy * R], to = [X + dx * R * (2 * draw - 1), Y + dy * R * (2 * draw - 1)];
      for (const [ink, width] of [["#9a45ff55", 34], ["#ffcf6a", 6]]) {
        c.strokeStyle = ink;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(...from);
        c.lineTo(...to);
        c.stroke();
      }
      c.restore();
      if (draw < 1) star(to[0], to[1], 0.9, 150);
    }
    brand(t, 0.56);
    S.bloom(mix(0.1, 1, sm(0.3, 0.7, t)));
    leave(t, SECONDS.outro - 0.42);
    return S.screen;
  }
  return end
    ? S.shutter(sampleOutro, [[0.06, 0.95], [2.78, 3.2]], 7, 1 / 200)
    : S.shutter(sampleIntro, [[0, 0.45], [0.6, 1.1], [2.2, 2.6]], 7, 1 / 200);
}
