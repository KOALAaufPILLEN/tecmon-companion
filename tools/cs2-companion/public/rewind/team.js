// Title look "Team": out of the match through the letters of the team name, the logo lands in the middle, and its shape opens the first scene.
// Names, logos and colours come checked from the recording job; the logos belong to the teams and are never redrawn.
import * as T from "./three.module.min.js";
import { bell, clamp, into, mix, out, picture, sheet, sm, snap, stage } from "./kit.js";
import { videoText } from "./video-text.js";

export const SECONDS = { intro: 5 };
const ART = 1100, HIT = 1.36, SIDE = 1.86, LEAVE = 4.46;
const ink = (hex, alpha) => hex + Math.round(clamp(alpha) * 255).toString(16).padStart(2, "0");

export async function boot(w, h, clip) {
  const S = await stage(w, h, "intro", { entry: true }), { tall, W, H, X, Y, c, glow, star } = S;
  const { team } = clip, tone = team.tone, name = team.name;
  const [mark, foe] = await Promise.all([team.logo ? picture("team.svg") : null, team.foe?.logo ? picture("foe.svg") : null]);
  const font = (size) => size + "px TM, sans-serif";

  // --- The logo on a square sheet, its plain shape, and a light edge for dark logos ---
  const white = (art) => {
    const copy = sheet(art.width, art.height), p = copy.getContext("2d");
    p.drawImage(art, 0, 0);
    p.globalCompositeOperation = "source-in";
    p.fillStyle = "#fff";
    p.fillRect(0, 0, copy.width, copy.height);
    return copy;
  };
  function edged(art, width, colour) {
    const result = sheet(art.width, art.height), p = result.getContext("2d"), shape = white(art), q = shape.getContext("2d");
    q.globalCompositeOperation = "source-in";
    q.fillStyle = colour;
    q.fillRect(0, 0, shape.width, shape.height);
    for (let i = 0; i < 32; i++) p.drawImage(shape, Math.cos(i * Math.PI / 16) * width, Math.sin(i * Math.PI / 16) * width);
    p.drawImage(art, 0, 0);
    return result;
  }
  function onSheet(image, size, room) {
    const art = sheet(size, size), p = art.getContext("2d"), iw = image.naturalWidth, ih = image.naturalHeight;
    const k = Math.min((size * room) / Math.max(iw, ih), (size * room * 0.88) / Math.sqrt(iw * ih));
    p.drawImage(image, (size - iw * k) / 2, (size - ih * k) / 2, iw * k, ih * k);
    return { art, at: ([u, v]) => [(size - iw * k) / 2 + u * iw * k, (size - ih * k) / 2 + v * ih * k] };
  }
  /** No known logo: the initials on a plate with the cut corners of TecMon. */
  function initials() {
    const art = sheet(ART, ART), p = art.getContext("2d"), a = 130, b = ART - 130, cut = 150;
    const plate = new Path2D("M" + [[a + cut, a], [b, a], [b, b - cut], [b - cut, b], [a, b], [a, a + cut]].join("L") + "Z");
    p.fillStyle = "#15131c";
    p.fill(plate);
    p.strokeStyle = tone;
    p.lineWidth = 26;
    p.stroke(plate);
    const words = name.split(/[\s._-]+/).filter(Boolean);
    const short = (words.length > 1 ? words.map((word) => [...word][0]).join("") : name).slice(0, 3).toUpperCase();
    p.fillStyle = tone;
    p.textAlign = "center";
    p.textBaseline = "alphabetic";
    p.font = font(400);
    const m = p.measureText(short), k = Math.min(1.25, 640 / m.width);
    p.translate(ART / 2, ART / 2 + ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * k) / 2);
    p.scale(k, k);
    p.fillText(short, 0, 0);
    return art;
  }
  const own = mark ? onSheet(mark, ART, 0.9) : { art: initials(), at: () => [ART / 2, 205] };
  const face = mark && team.rim ? edged(own.art, 9, "#f2eefc") : own.art, shape = white(face), hold = own.at(team.hold ?? [0.5, 0.5]);
  const rival = foe ? onSheet(foe, 300, 0.92).art : null, rivalArt = rival && team.foe.rim ? edged(rival, 5, "#f2eefc") : rival;

  // --- The logo as a solid body: many thin layers behind the picture, so a turn shows real depth ---
  const scene = new T.Scene(), body = new T.Group(), LAYERS = 26, DEPTH = 0.34;
  const turn = { value: 0 }, sweep = { value: -1 }, maps = { face: { value: S.texture(face) }, shape: { value: S.texture(shape) } };
  const vertexShader = "varying vec2 at;void main(){at=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
  const square = new T.PlaneGeometry(1, 1), side = new T.Color(tone);
  for (let i = 0; i <= LAYERS; i++) {
    const front = i === LAYERS, mesh = new T.Mesh(square, new T.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, vertexShader,
      uniforms: { art: front ? maps.face : maps.shape, turn, sweep, tint: { value: [side.r, side.g, side.b] }, deep: { value: i / LAYERS } },
      fragmentShader: front
        ? `varying vec2 at;uniform sampler2D art;uniform float turn,sweep;
void main(){vec4 a=texture2D(art,at);float band=exp(-pow((at.x+at.y*.34-sweep)*7.,2.));
 gl_FragColor=vec4(a.rgb*(.94+.16*turn)+band*.55,a.a);}`
        : `varying vec2 at;uniform sampler2D art;uniform vec3 tint;uniform float deep,turn;
void main(){float a=texture2D(art,at).a;gl_FragColor=vec4(mix(vec3(.012,.010,.018),pow(tint,vec3(.8))*.55,pow(deep,1.5))*(.72+.5*abs(turn)),a);}`,
    }));
    mesh.position.z = (i / LAYERS - 1) * DEPTH;
    mesh.renderOrder = i;
    body.add(mesh);
  }
  scene.add(body);

  // --- Night in the colour of the team, and the name as a huge outline behind everything ---
  const clock = { value: 0 }, light = { value: new T.Vector3(0, 0, 0) };
  const night = S.backdrop({ t: clock, light, tint: { value: new T.Vector3(side.r, side.g, side.b) } }, `
uniform float t;uniform vec3 light,tint;
void main(){
 float n=cloud(p*.0017+vec2(t*.05,-t*.03)),m=cloud(p*.0042-vec2(t*.07,t*.02)+n);
 vec3 c=vec3(.014,.012,.020)+mix(tint,vec3(.5,.46,.56),.45)*(.05+.11*n*m);
 c+=tint*light.z*(.55+.6*m)*exp(-pow(length(p-light.xy)/520.,2.))*.24;
 c*=1.-.62*smoothstep(.42,1.3,length(p/size*2.));
 c+=(rand(gl_FragCoord.xy+floor(t*30.))-.5)*.018;
 gl_FragColor=vec4(c,1.);
}`);
  const row = sheet(2400, 300), rp = row.getContext("2d");
  rp.font = font(230);
  rp.textBaseline = "middle";
  rp.strokeStyle = tone;
  rp.lineWidth = 2.6;
  const step = Math.min(2400, rp.measureText(name).width + 150);
  rp.strokeText(name, 40, 158, 2320);
  function rows(t, k) {
    if (k <= 0.002) return;
    c.save();
    c.globalAlpha = 0.13 * k;
    c.translate(X, Y);
    c.rotate(-0.13);
    for (let i = -6; i <= 6; i++) {
      const move = (((i * 430 + (i % 2 ? -1 : 1) * 46 * t) % step) + step) % step;
      for (let x = -1500 - step + move; x < 1500; x += step) c.drawImage(row, 0, 0, step, 300, x, i * 232 - 150, step, 300);
    }
    c.restore();
  }

  // --- The name as large as the picture allows, in up to three lines ---
  const words = name.split(" "), ways = [];
  for (let bits = 0; bits < 1 << Math.min(5, words.length - 1); bits++) {
    const lines = [words[0]];
    words.slice(1).forEach((word, i) => (bits >> i) & 1 ? lines.push(word) : (lines[lines.length - 1] += " " + word));
    if (lines.length < 4) ways.push(lines);
  }
  c.font = font(200);
  const boxW = W * 0.93, boxH = H * (tall ? 0.52 : 0.74);
  const layout = ways.map((lines) => {
    const wide = Math.max(...lines.map((line) => c.measureText(line).width)) / 200, size = Math.min(boxW / wide, boxH / (lines.length * 0.86));
    return { lines, size, high: Math.min(tall ? 2.3 : 1.75, boxH / (size * lines.length * 0.86)) };
  }).sort((a, b) => b.size * Math.sqrt(b.high) - a.size * Math.sqrt(a.high))[0];
  function giant(p, draw) {
    p.font = font(layout.size);
    p.textAlign = "center";
    p.textBaseline = "alphabetic";
    p.scale(1, layout.high);
    layout.lines.forEach((line, i) => draw(line, (i - (layout.lines.length - 1) / 2) * layout.size * 0.86 + layout.size * 0.35));
  }
  // The start looks through the widest stroke of these letters: find it on a small copy.
  const tw = Math.round(W / 6), th = Math.round(H / 6), tiny = sheet(tw, th), tp = tiny.getContext("2d", { willReadFrequently: true });
  tp.scale(1 / 6, 1 / 6);
  tp.translate(X, Y);
  giant(tp, (line, y) => tp.fillText(line, 0, y));
  const dots = tp.getImageData(0, 0, tw, th).data, far = new Float32Array(tw * th);
  let wide = 1, gate = [0, 0];
  for (let y = 1; y < th - 1; y++) for (let x = 1; x < tw - 1; x++) {
    const at = y * tw + x;
    if (dots[at * 4 + 3] > 127) far[at] = Math.min(far[at - 1] + 1, far[at - tw] + 1, far[at - tw - 1] + 1.414, far[at - tw + 1] + 1.414);
  }
  for (let y = th - 2; y > 0; y--) for (let x = tw - 2; x > 0; x--) {
    const at = y * tw + x;
    if (!far[at]) continue;
    far[at] = Math.min(far[at], far[at + 1] + 1, far[at + tw] + 1, far[at + tw + 1] + 1.414, far[at + tw - 1] + 1.414);
    if (far[at] > wide + 0.01) {
      wide = far[at];
      gate = [(x + 0.5) * 6 - X, (y + 0.5) * 6 - Y];
    }
  }
  const through = (Math.hypot(X, Y) * 1.08) / (wide * 6);

  const mask = sheet(w, h), mp = mask.getContext("2d");
  const fresh = () => {
    mp.setTransform(1, 0, 0, 1, 0, 0);
    mp.globalCompositeOperation = "source-over";
    mp.globalAlpha = 1;
    mp.clearRect(0, 0, w, h);
    mp.setTransform(w / W, 0, 0, h / H, 0, 0);
  };
  /** The match itself: the seconds before the kill, then the kill. */
  function match(p, t) {
    const at = clamp(t / 0.92), zoom = t < 0.92 ? mix(1.1, 1.02, at) : 1.09 - 0.07 * out(0.92, 1.2, t), high = H * zoom, width = (high * 16) / 9;
    const place = [X - width / 2, Y - high / 2, width, high];
    if (t < 0.92) p.drawImage(S.reel, ...S.cell(Math.floor(12 + at * 11)), ...place);
    else p.drawImage(S.still, ...place);
  }
  function letters(t) {
    if (t > HIT + 0.3) return;
    const pull = out(0.04, 0.86, t, 3.6), zoom = Math.exp(Math.log(through) * (1 - pull)) * (1 - 0.05 * sm(0.8, HIT, t)), keep = (1 - pull) ** 1.2;
    const place = (p) => {
      p.translate(X, Y);
      p.scale(zoom, zoom);
      p.translate(-gate[0] * keep, -gate[1] * keep);
    };
    fresh();
    mp.save();
    place(mp);
    giant(mp, (line, y) => mp.fillText(line, 0, y));
    mp.restore();
    mp.globalCompositeOperation = "source-in";
    match(mp, t);
    mp.globalCompositeOperation = "source-over";
    mp.save();
    place(mp);
    mp.strokeStyle = tone;
    mp.lineWidth = 5 / Math.max(1, zoom * 0.4);
    mp.globalAlpha = sm(0.2, 0.6, t);
    giant(mp, (line, y) => mp.strokeText(line, 0, y));
    mp.restore();
    // The logo cuts the name in two; the halves leave along the cut.
    const go = into(HIT - 0.05, HIT + 0.27, t, 1.7), tilt = tall ? 0.34 : 0.17;
    if (go <= 0) return c.drawImage(mask, 0, 0, W, H);
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(sign * W * 1.15 * go, -sign * W * 1.15 * go * tilt + sign * 60 * go);
      c.beginPath();
      c.moveTo(-W, Y + (X + W) * tilt);
      c.lineTo(W * 2, Y - (X + W) * tilt);
      c.lineTo(W * 2, Y + sign * H * 2);
      c.lineTo(-W, Y + sign * H * 2);
      c.closePath();
      c.clip();
      c.drawImage(mask, 0, 0, W, H);
      c.restore();
    }
  }

  const L = tall
    ? { bx: X, by: 716, b: 680, x: X, w: 980, name: 218, high: 270, tag: 1096, versus: 1194, people: 1274, ex: 250, ey: 1422, e: 210, wx: 660, wy: 1422, ww: 540, sx: X, sy: 1540, sw: 740 }
    : { bx: 500, by: 446, b: 660, x: 1330, w: 1010, name: 226, high: 300, tag: 452, versus: 564, people: 668, ex: 470, ey: 912, e: 210, wx: 800, wy: 912, ww: 430, sx: 1350, sy: 912, sw: 600 };

  const move = (t) => sm(SIDE - 0.14, SIDE + 0.32, t);
  function badge(t) {
    if (t < HIT - 0.2) return;
    const u = move(t), land = snap(HIT - 0.2, HIT + 0.26, t, 1.1), calm = 1 - sm(LEAVE - 0.5, LEAVE, t);
    const big = mix(tall ? 940 : 900, L.b, u), x = mix(X, L.bx, u), y = mix(Y, L.by, u), nudge = t > HIT ? 12 * Math.exp(-(t - HIT) * 15) * Math.sin((t - HIT) * 120) : 0;
    const scale = (big / 300) * mix(3.4, 1, clamp(land, 0, 1.1)), open = sm(HIT - 0.2, HIT - 0.08, t);
    const angle = (1 - land) * -1.35 + (0.34 * Math.sin((t - HIT) * 1.5 + 0.3) + 0.5 * bell(t, SIDE + 0.08, 0.17)) * calm * sm(HIT, HIT + 0.5, t);
    body.position.set((x - X) / 300, -(y - Y + nudge) / 300, 0);
    body.rotation.set(0.1 * calm * sm(HIT, HIT + 0.5, t), angle, (1 - land) * 0.22);
    body.scale.set(scale, scale, scale * 0.55);
    turn.value = Math.sin(angle);
    sweep.value = mix(-0.4, 1.7, clamp((t - SIDE - 0.5) / 0.75));
    glow(x, y, big * 0.95, big * 0.8, tone, 0.10 * open + 0.34 * bell(t, HIT + 0.02, 0.1));
    c.save();
    c.globalAlpha = open;
    S.render(scene);
    c.restore();
  }

  /** One centred line of differently coloured parts, squeezed only if it does not fit. */
  function line(parts, x, y, size, width, k, rise = 24) {
    if (k <= 0 || !parts.length) return;
    c.save();
    c.font = font(size);
    c.textAlign = "left";
    c.textBaseline = "middle";
    const space = size * 0.36, wides = parts.map((part) => (part.art ? size * 1.9 : c.measureText(part.text).width));
    const full = wides.reduce((sum, one) => sum + one + space, -space), fit = Math.min(1, width / full);
    c.globalAlpha *= k;
    c.translate(x - (full * fit) / 2, y + rise * (1 - k));
    c.scale(fit, fit);
    c.shadowColor = "#000000c0";
    c.shadowBlur = 12;
    let at = 0;
    parts.forEach((part, i) => {
      if (part.art) c.drawImage(part.art, at, -size * 0.95, size * 1.9, size * 1.9);
      else {
        c.fillStyle = part.ink;
        c.fillText(part.text, at, 0);
      }
      at += wides[i] + space;
    });
    c.restore();
  }
  const pale = "#f4effb", gold = "#ffc85a";
  const versus = team.foe
    ? [{ text: videoText.versus, ink: gold }, ...(rivalArt ? [{ art: rivalArt }] : []), { text: team.foe.name, ink: pale }, ...(team.map ? [{ text: "·", ink: gold }, { text: team.map, ink: tone }] : [])]
    : team.map ? [{ text: team.map, ink: tone }] : [];
  const people = (team.players ?? []).flatMap((player, i) => [...(i ? [{ text: "·", ink: gold }] : []), { text: player, ink: "#cfc8dc" }]);
  c.font = font(200);
  const nameSize = Math.min((200 * L.w) / c.measureText(name).width, L.high);

  function lockup(t) {
    const k = sm(SIDE + 0.1, SIDE + 0.3, t);
    if (k <= 0) return;
    // The name comes out from behind the logo.
    const slide = out(SIDE + 0.06, SIDE + 0.46, t, 4);
    c.save();
    c.beginPath();
    if (tall) c.rect(0, L.name - 190, W, 360);
    else c.rect(mix(X, L.bx, move(t)), 0, W, H);
    c.clip();
    line([{ text: name, ink: pale }], L.x + (tall ? 0 : -560 * (1 - slide)), L.name + (tall ? 190 * (1 - slide) : 0), nameSize, L.w, k, 0);
    c.restore();
    const under = sm(SIDE + 0.3, SIDE + 0.62, t), y = L.name + nameSize * 0.56;
    const g = c.createLinearGradient(L.x - L.w / 2, 0, L.x + L.w / 2, 0);
    for (const [u, a] of [[0, 0], [0.18, 1], [0.82, 1], [1, 0]]) g.addColorStop(u, ink(tone, a));
    c.fillStyle = g;
    c.fillRect(L.x - (L.w / 2) * under, y, L.w * under, 4);
    S.tagline(L.x, L.tag, sm(SIDE + 0.34, SIDE + 0.62, t));
    line(versus, L.x, L.versus, 62, L.w, sm(SIDE + 0.48, SIDE + 0.74, t));
    line(people, L.x, L.people, tall ? 40 : 44, L.w, sm(SIDE + 0.6, SIDE + 0.86, t));
    const brand = sm(SIDE + 0.5, SIDE + 0.8, t);
    c.save();
    c.globalAlpha = brand;
    S.logo(L.ex, L.ey, L.e, clamp((t - SIDE - 1.1) / 0.6));
    c.restore();
    S.word(L.wx, L.wy, L.ww, brand);
    S.site(L.sx, L.sy, L.sw, sm(SIDE + 0.6, SIDE + 0.9, t));
    star(L.ex + L.e * 0.2, L.ey - L.e * 0.27, bell(t, SIDE + 1.3, 0.1), 80);
  }

  const title = sheet(w, h), tc = title.getContext("2d", { alpha: false });
  const coming = sheet(w, h), np = coming.getContext("2d", { alpha: false });
  let ready = false;
  /** The widest spot of the logo opens and the first scene stands behind it. */
  function leave(t) {
    if (t < LEAVE) return;
    tc.drawImage(S.screen, 0, 0);
    if (!ready) {
      S.next();
      np.drawImage(S.screen, 0, 0);
      ready = true;
    }
    const u = into(LEAVE, SECONDS.intro - 0.06, t, 2.1), unit = L.b / ART, grow = Math.exp(Math.log(90) * u), hx = (hold[0] - ART / 2) * unit, hy = (hold[1] - ART / 2) * unit;
    const px = mix(L.bx + hx, X, sm(0, 0.8, u)), py = mix(L.by + hy, Y, sm(0, 0.8, u));
    const place = (p, more, art) => {
      p.save();
      p.translate(px, py);
      p.scale(grow * more, grow * more);
      p.drawImage(art, -hold[0] * unit, -hold[1] * unit, L.b, L.b);
      p.restore();
    };
    c.drawImage(title, 0, 0, W, H);
    c.fillStyle = "rgba(6,5,10," + 0.72 * sm(0, 0.5, u) + ")";
    c.fillRect(0, 0, W, H);
    c.save();
    c.globalAlpha = sm(0, 0.1, u);
    place(c, 1.045, tinted);
    c.restore();
    fresh();
    mp.globalAlpha = sm(0.02, 0.16, u);
    place(mp, 1, shape);
    mp.globalAlpha = 1;
    mp.globalCompositeOperation = "source-in";
    mp.drawImage(coming, 0, 0, W, H);
    c.drawImage(mask, 0, 0, W, H);
    const rest = sm(SECONDS.intro - 0.12, SECONDS.intro - 0.05, t);
    if (rest > 0) {
      c.save();
      c.globalAlpha = rest;
      c.drawImage(coming, 0, 0, W, H);
      c.restore();
    }
  }
  const tinted = white(shape), tint = tinted.getContext("2d");
  tint.globalCompositeOperation = "source-in";
  tint.fillStyle = tone;
  tint.fillRect(0, 0, ART, ART);

  function sample(t) {
    clock.value = t;
    const u = move(t), glowing = sm(HIT - 0.1, HIT + 0.2, t);
    light.value.set(mix(0, L.bx - X, u), mix(0, Y - L.by, u), 0.35 + glowing);
    S.begin();
    S.render(night);
    rows(t, sm(0.3, 0.9, t));
    letters(t);
    badge(t);
    lockup(t);
    S.bloom(mix(0.15, 0.8, sm(HIT, HIT + 0.3, t)));
    leave(t);
    return S.screen;
  }
  return S.shutter(sample, [[0.04, 0.5], [HIT - 0.2, HIT + 0.3], [SIDE - 0.1, SIDE + 0.3], [LEAVE + 0.1, 4.95]], 6, 1 / 200);
}
