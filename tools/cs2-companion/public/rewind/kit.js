// Shared parts of the selectable title looks: drawing surface, brand block, light and the way out.
// Only the pictures of the current job and the shipped artwork are drawn here. No text from the job except the subtitle.
import * as T from "./three.module.min.js";
import { videoText } from "./video-text.js";
import { letters, loadWordmark, address } from "./word.js";

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, u) => a + (b - a) * u;
export const sm = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Fast start, soft landing. */
export const out = (a, b, t, power = 3) => 1 - (1 - clamp((t - a) / (b - a))) ** power;
/** Slow start, hard finish. */
export const into = (a, b, t, power = 3) => clamp((t - a) / (b - a)) ** power;
/** Arrives, overshoots a little and settles. */
export const snap = (a, b, t, s = 1.6) => {
  const u = clamp((t - a) / (b - a)) - 1;
  return 1 + u * u * ((s + 1) * u + s);
};
export const bell = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));
export const sheet = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
/** Same numbers for every render, so all frames of a title belong together. */
export function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export const NOISE = `
float rand(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rand(i),rand(i+vec2(1.,0.)),f.x),mix(rand(i+vec2(0.,1.)),rand(i+1.),f.x),f.y);}
float cloud(vec2 p){return noise(p)*.49+noise(p*2.15)*.29+noise(p*4.64)*.15+noise(p*9.3)*.07;}
float gauss(float x){return exp(-x*x);}`;

export const picture = async (name) => {
  const image = new Image();
  image.src = "assets/" + name;
  await image.decode();
  return image;
};

/** `entry`: the title ends in the real first frame of the video, also in landscape. */
export async function stage(w, h, kind, { entry = false } = {}) {
  const tall = h > w, W = tall ? 1080 : 1920, H = tall ? 1920 : 1080, X = W / 2, Y = H / 2;
  const screen = sheet(w, h), c = screen.getContext("2d", { alpha: false });
  document.body.appendChild(screen);
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  gl.setSize(w, h, false);
  gl.setClearColor(0, 0);
  const font = await new FontFace("TM", "url(assets/font.ttf)").load();
  document.fonts.add(font);
  // The short title is followed at once by the first scene, so its real first frame waits behind the title.
  const [emblem, still, reel, first] = await Promise.all([
    picture("logo.webp"), picture("example.jpg"), picture("spool.jpg"),
    kind === "intro" && (tall || entry) ? picture("start.jpg") : null, loadWordmark((name) => "assets/" + name),
  ]);
  const texture = (image) => {
    const tex = new T.Texture(image);
    tex.flipY = false;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return tex;
  };
  /** One logical pixel is 1/300 unit at depth 0, measured from the middle of the picture. */
  const cam = new T.PerspectiveCamera((2 * Math.atan(H / 3000) * 180) / Math.PI, W / H, 0.02, 90);
  cam.position.z = 5;

  function begin() {
    c.setTransform(w / W, 0, 0, h / H, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.filter = "none";
    c.shadowBlur = 0;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
  }
  const render = (scene, camera = cam, dx = 0, dy = 0) => {
    gl.render(scene, camera);
    c.drawImage(gl.domElement, dx, dy, W, H);
  };
  /** A shader over the whole picture. `p` counts logical pixels from the middle, y points up. */
  function backdrop(uniforms, body) {
    const scene = new T.Scene();
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { ...uniforms, size: { value: new T.Vector2(W, H) } }, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 p;uniform vec2 size;void main(){p=position.xy*size*.5;gl_Position=vec4(position.xy,.999,1.);}",
      fragmentShader: "varying vec2 p;uniform vec2 size;" + NOISE + body,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    scene.add(mesh);
    return scene;
  }

  function glow(x, y, rx, ry, ink, k = 1) {
    if (k < 0.002) return;
    c.save();
    c.globalAlpha *= clamp(k);
    c.globalCompositeOperation = "lighter";
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, a] of [[0, "ff"], [0.24, "72"], [0.61, "1a"], [1, "00"]]) g.addColorStop(at, ink + a);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function star(x, y, k, size = 90) {
    if (k < 0.003) return;
    glow(x, y, size * 1.6, size * 0.75, "#ffab38", k * 0.47);
    glow(x, y, size * 2.7, size * 0.037, "#ffd879", k * 0.87);
    glow(x, y, size * 0.05, size * 0.65, "#ffdfaa", k);
    glow(x, y, size * 0.27, size * 0.27, "#ffffdb", k);
  }
  const shine = sheet(1200, 1200), sc = shine.getContext("2d");
  /** The original logo, never redrawn. `sweep` from 0 to 1 moves one band of light over it. */
  function logo(x, y, d, sweep = 0, target = c) {
    let art = emblem;
    if (sweep > 0 && sweep < 1) {
      sc.clearRect(0, 0, 1200, 1200);
      sc.drawImage(emblem, 0, 0, 1200, 1200);
      sc.globalCompositeOperation = "source-atop";
      const at = -480 + 1900 * sweep, band = sc.createLinearGradient(at, 0, at + 374, 149);
      for (const [u, ink] of [[0, "#ffdd7700"], [0.47, "#ffe39838"], [0.59, "#fff6b8bf"], [1, "#ffeeaa00"]]) band.addColorStop(u, ink);
      sc.fillStyle = band;
      sc.fillRect(0, 0, 1200, 1200);
      sc.globalCompositeOperation = "source-over";
      art = shine;
    }
    target.drawImage(art, x - d / 2, y - d / 2, d, d);
  }
  function rules(x, y, inner, outer, k) {
    c.save();
    c.globalAlpha *= k;
    for (const sign of [-1, 1]) {
      const from = x + sign * inner, to = x + sign * outer, g = c.createLinearGradient(from, 0, to, 0);
      g.addColorStop(0, "#ffdb7b");
      g.addColorStop(0.21, "#c6a0fa");
      g.addColorStop(1, "#8e60ef00");
      c.fillStyle = g;
      c.fillRect(from, y, to - from, 3);
      c.save();
      c.translate(from - sign * 14, y + 1);
      c.rotate(Math.PI / 4);
      c.fillStyle = "#ffcb59";
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
    c.restore();
  }
  /** Line below the wordmark: HIGHLIGHTS in every intro, the closing line in every outro. */
  function tagline(x, y, k, scale = 1) {
    if (k <= 0) return;
    const end = kind === "outro", text = end ? videoText.matchOutro : videoText.highlights;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.globalAlpha *= k;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#f3ecff";
    c.shadowColor = "#8c43ff";
    c.shadowBlur = 14;
    c.font = (end ? 37 : 51) + "px TM, sans-serif";
    // Single letters stay centred; canvas letter spacing would leave a gap after the last one.
    const widths = [...text].map((char) => c.measureText(char).width);
    const gap = end ? 6 : 17 + 9 * k, full = widths.reduce((sum, width) => sum + width + gap, -gap);
    let at = -full / 2;
    [...text].forEach((char, i) => {
      c.fillText(char, at + widths[i] / 2, 0);
      at += widths[i] + gap;
    });
    c.shadowBlur = 0;
    rules(0, 0, full / 2 + 34, 470, k);
    c.restore();
  }
  function site(x, y, width, k) {
    if (k <= 0) return;
    c.save();
    c.globalAlpha *= k;
    glow(x, y, width * 0.68, 78, "#a43cff", 0.24);
    address(c, x, y + 22 * (1 - k), width);
    c.restore();
  }
  function subtitle(x, y, text, k, width = 860) {
    if (!text || k <= 0) return;
    c.save();
    c.globalAlpha *= k;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "36px TM, sans-serif";
    c.fillStyle = "#f1e7ff";
    c.shadowColor = "#5224c3";
    c.shadowBlur = 10;
    c.fillText(text, x, y, width);
    c.restore();
  }
  const word = (x, y, width, k) => {
    if (k <= 0) return;
    c.save();
    c.globalAlpha *= clamp(k);
    glow(x, y, width * 0.63, 135, "#070314", 0.8);
    letters(c, x, y, width);
    c.restore();
  };
  /** Cell of the film sheet (28 pictures of this scene) as source rectangle for drawImage. */
  const cell = (i) => {
    const n = ((i % 28) + 28) % 28, cw = reel.width / 4, ch = reel.height / 7;
    return [(n % 4) * cw + 2, Math.floor(n / 4) * ch + 2, cw - 4, ch - 4];
  };

  const small = sheet(W / 4, H / 4), dim = small.getContext("2d");
  /** Soft light around everything bright, the same for all looks. */
  function bloom(k = 1) {
    dim.filter = "none";
    dim.drawImage(screen, 0, 0, W / 4, H / 4);
    dim.filter = "brightness(64%) contrast(290%)";
    dim.drawImage(small, 0, 0);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.11 * k;
    c.filter = "blur(" + (7 * w) / W + "px)";
    c.drawImage(small, 0, 0, W, H);
    c.filter = "blur(" + (35 * w) / W + "px)";
    c.globalAlpha = 0.13 * k;
    c.drawImage(small, 0, 0, W, H);
    c.restore();
  }
  /** What follows the title: the covered first frame in a short, darkness everywhere else. */
  function next() {
    if (!first) {
      c.fillStyle = kind === "outro" ? "#000" : "#07050f";
      return c.fillRect(0, 0, W, H);
    }
    c.drawImage(first, (W - (H * 16) / 9) / 2, 0, (H * 16) / 9, H);
    if (!tall) return;
    const cover = c.createLinearGradient(0, 0, 0, 444);
    for (const [at, ink] of [[0, "#090714f8"], [0.34, "#0a0915f2"], [0.61, "#100c1de9"], [0.74, "#100c1db7"], [0.89, "#100c1d2c"], [1, "#100c1d00"]])
      cover.addColorStop(at, ink);
    c.fillStyle = cover;
    c.fillRect(0, 0, W, 444);
  }
  const copy = sheet(w, h), cc = copy.getContext("2d", { alpha: false });
  /** Current picture as image, for exits that move the finished title as a whole. */
  const freeze = () => {
    cc.drawImage(screen, 0, 0);
    return copy;
  };
  const blurred = sheet(w, h), bc = blurred.getContext("2d", { alpha: false });
  /** Real shutter blur, only where something moves fast. */
  const shutter = (sample, windows, count = 4, open = 1 / 220) => (t, mode) => {
    if (mode !== "signature" || !windows.some(([a, b]) => t > a && t < b)) return sample(t);
    for (let i = 0; i < count; i++) {
      bc.globalAlpha = 1 / (i + 1);
      bc.drawImage(sample(Math.max(0, t + (i / (count - 1) - 0.5) * open)), 0, 0);
    }
    return blurred;
  };
  return {
    tall, W, H, X, Y, w, h, c, gl, cam, screen, emblem, still, reel, first, texture, begin, render, backdrop, glow, star,
    logo, tagline, site, subtitle, word, rules, cell, bloom, next, freeze, shutter,
  };
}
