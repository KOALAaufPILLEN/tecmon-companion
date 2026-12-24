import * as T from "./three.module.min.js";
import { loadBot } from "./intro.js";
import { videoText } from "./video-text.js";
import { letters, loadWordmark, address } from "./word.js";

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const bell = (t, a, w) => Math.exp(-(((t - a) / w) ** 2));
const lerp = (a, b, t) => a + (b - a) * t;
const tau = Math.PI * 2;
const sheet = (w, h) => {
  const s = document.createElement("canvas");
  s.width = w;
  s.height = h;
  return s;
};

export async function boot(w, h) {
  const tall = h > w,
    W = tall ? 1080 : 1920,
    H = tall ? 1920 : 1080,
    X = W / 2,
    Y = H / 2;
  const screen = sheet(w, h),
    c = screen.getContext("2d", { alpha: false });
  document.body.appendChild(screen);
  const gl = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  gl.setSize(w, h, false);
  gl.setClearColor(0, 0);
  const layer = new T.Scene(),
    hero = new T.Scene();
  const cam = new T.PerspectiveCamera((2 * Math.atan(H / 3000) * 180) / Math.PI, W / H, 0.025, 90);
  cam.position.z = 5;
  const { bot, skin, clock, eyes, load, idle, blink, happy, wink, focus } = await loadBot(gl);
  bot.rotation.order = "YXZ";
  hero.add(bot);
  const emblem = new Image();
  emblem.src = "assets/logo.webp";
  const [atlas, last] = await Promise.all([
    load("spool.jpg"),
    load("example.jpg"),
    emblem.decode(),
    loadWordmark((k) => "assets/" + k),
  ]);
  const uniforms = {
    t: clock,
    sz: { value: new T.Vector2(W, H) },
    center: { value: 0 },
    atlas: { value: atlas },
    last: { value: last },
  };
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 p;uniform vec2 sz;void main(){p=position.xy*sz*.5;gl_Position=vec4(position.xy,.999,1.);}`,
      fragmentShader: `
  varying vec2 p;uniform float center,t;uniform vec2 sz;
  float rand(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rand(i),rand(i+vec2(1.,0.)),f.x),mix(rand(i+vec2(0.,1.)),rand(i+1.),f.x),f.y);}
  float cloud(vec2 p){return noise(p)*.49+noise(p*2.15)*.29+noise(p*4.64)*.15+noise(p*9.3)*.07;}
  float gauss(float x){return exp(-x*x);}
  void main(){
   vec2 q=vec2(p.x,p.y-center)/500.;
   float r=length(q),a=atan(q.y,q.x);
   float hit=exp(-abs(t-2.405)*6.);
   float n=cloud(q*1.52+vec2(t*.06,-t*.17));
   float m=cloud(q*3.1+vec2(n*.75,t*.12));
   float roll=smoothstep(.03,.94,t);
   vec3 violet=vec3(.43,.11,1.),gold=vec3(1.,.51,.115);
   float d=q.y-.16*q.x-.15*sin(q.x*1.8+t*.51);
   vec3 c=vec3(.029,.013,.064)+vec3(.14,.079,.25)*n*n;
   c+=violet*(.10+.56*m*m)*gauss((d+n*.67)*1.6);
   c+=mix(violet,gold,.58+.28*sin(a*2.+t*.4))*pow(m,2.)*gauss((r-.78)*1.85)*1.46;
   float rays=cloud(vec2(sin(a)*33.+cos(a)*18.,r*.8-t*.78));
   c+=mix(violet,gold,smoothstep(.1,.98,n))*pow(rays,3.)*gauss((r-.62)*2.)*(.46+hit);
   c+=violet*.35*gauss((r-.58)*6.)*(1.-smoothstep(2.31,2.52,t));
   c+=vec3(.65,.39,.86)*gauss((r-.59-hit*.54)*14.)*hit*.62;
   c+=gold*.25*gauss((q.y-.012)*52.)*gauss(r*.88);
   c*=1.-.56*smoothstep(.35,1.38,length(p/sz*2.));
   c+=(rand(gl_FragCoord.xy)-.5)*.021;
   gl_FragColor=vec4(c,1.);
  }`,
    }),
  );
  sky.renderOrder = -5;
  sky.frustumCulled = false;
  layer.add(sky);
  // A real strip of film. Its first cell fills the viewport at the cut, then
  // the two rails curl in depth, pulling stills from the current clip's atlas.
  for (const side of [1, -1]) {
    const reel = new T.Mesh(
      new T.PlaneGeometry(2, 2, 288, 6),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        transparent: true,
        uniforms: { ...uniforms, side: { value: side } },
        vertexShader: `
   uniform float side,t,center;uniform vec2 sz;varying vec2 uv0;varying float light;
   void main(){
     float tall=step(sz.x,sz.y);
     float up=smoothstep(.07,.87,t);
     float open=smoothstep(.28,1.02,t);
     float lock=smoothstep(1.73,2.58,t);
     float width=mix(sz.y*16./9.*1.017,mix(374.,331.,tall),1.-pow(1.-up,1.64));
     float s=position.x*5.;
     float a=s*.34;
     float u=s+side*(open*.81+lock*1.9+t*.17*open);
     float h=width*9./16./.8;
     float x=mix(s*width,sin(a)*width/.34,up);
     float twist=up*(.21*s+.28*sin(t*1.62+side));
     float y=position.y*h*.5;
     float wave=sin(s*1.06+side+t*.58)*43.+s*46.;
     float dy=mix(mix(435.,712.,tall),mix(685.-min(abs(s)*23.,77.),862.,tall),lock);
     float z=up*((1.-cos(a))*1.89+.4*sin(s-t*.75)) + y*sin(twist)/300.;
     float elev=side*dy*(side>0.?open:1.)+up*wave+y*cos(twist);
     vec3 pos=vec3(x/300.,elev/300.,z);
     uv0=vec2(u,position.y);
     light=.5+.5*sin(u*2.48-t*1.5);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
   }`,
        fragmentShader: `
   uniform float side,t;uniform sampler2D atlas,last;varying vec2 uv0;varying float light;
   void main(){
    float u=uv0.x,cell=floor(u+.5);
    float idx=mod(25.-cell*3.+side*2.,28.);
    vec2 uv=vec2(fract(u+.5),.5-uv0.y*.625);
    vec2 tex=(vec2(mod(idx,4.),floor(idx/4.))+clamp(uv,.012,.988))/vec2(4.,7.);
    vec3 rgb=texture2D(atlas,tex).rgb;
    if(cell==0.&&side>0.)rgb=texture2D(last,uv).rgb;
    float y=abs(uv0.y),mask=max(y-.80,(abs(uv.x-.5)-.494)*1.5);
    float l=dot(rgb,vec3(.263,.66,.077));
    float pull=smoothstep(.08,.74,t),lock=smoothstep(1.79,2.57,t);
    vec3 trim=mix(vec3(.64,.36,1.),vec3(1.,.675,.25),light);
    vec3 c=mix(rgb,vec3(.052,.018,.12)+vec3(.52,.38,.72)*l,pull*.95);
    c=mix(c,vec3(.034,.012,.063),smoothstep(-.004,.003,mask));
    float holes=max(abs(fract(17.*u)-.5)-.264,abs(y-.893)*5.-.272);
    c+=trim*(.4+.55*light)*(1.-smoothstep(-.03,.03,holes));
    c+=trim*(.44*exp(-abs(mask)*169.)+.74*exp(-abs(y-.987)*100.));
    c*=1.-pull*.23-lock*.10;
    gl_FragColor=vec4(c, (side>0.?1.:smoothstep(.24,.56,t))*(1.-lock*.37));
   }`,
      }),
    );
    reel.frustumCulled = false;
    reel.renderOrder = side === 1 ? 2 : 1;
    layer.add(reel);
  }
  const shine = sheet(1200, 1200),
    sh = shine.getContext("2d");
  function glow(x, y, r, h, ink, k) {
    if (k <= 0.001) return;
    c.save();
    c.globalAlpha *= clamp(k);
    c.globalCompositeOperation = "lighter";
    c.translate(x, y);
    c.scale(r, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, ink);
    g.addColorStop(0.24, ink + "72");
    g.addColorStop(0.61, ink + "1a");
    g.addColorStop(1, ink + "00");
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
  let seed = 1124;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const dust = Array.from({ length: 560 }, () => [rand() * tau, rand(), rand(), rand()]);
  function field(t, y, hit) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const progress = clamp((t - 2.37) * 0.67);
    const open = smooth(0.2, 0.82, t);
    for (let i = 0; i < dust.length; i++) {
      const [a, u, v, p] = dust[i],
        spark = i < 215;
      if (spark && (progress <= 0 || progress >= 1)) continue;
      const r = spark ? 172 + (156 + u * 1100) * (1 - (1 - progress) ** 3) : ((u + t * 0.033) % 1) * 1490;
      const length = spark ? 1 + 76 * hit * p : 1.55 + p * open;
      const dir = a + (spark ? 0.03 : t * 0.042) * v;
      const dx = Math.cos(dir),
        dy = Math.sin(dir);
      const px = X + dx * r,
        py = y + dy * r + (spark ? 170 * progress * progress : 0);
      if (px < -95 || py < -95 || px > W + 95 || py > H + 95) continue;
      c.globalAlpha = spark
        ? (1 - progress) * (0.43 + 0.56 * v)
        : open * (0.25 + 0.22 * Math.sin(t * 5 + u * 100)) * (0.2 + 0.8 * p);
      c.strokeStyle = v < 0.51 ? "#ffd479" : "#ebbcff";
      c.lineWidth = (spark ? 1.5 : 0.6) + v * 1.45;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + dx * length, py + dy * length);
      c.stroke();
      if (v > 0.938) glow(px, py, 12, 12, "#fdac54", 0.78);
    }
    c.restore();
  }
  function orbit(t, y, arrive, lock, hit) {
    c.save();
    c.translate(X, y);
    const r = (tall ? 392 : 355) * (1 - 0.24 * lock) * (1 + 0.08 * hit);
    const power = arrive * (1 - 0.59 * lock);
    const angle = 0.76 * t + 1.6 * arrive + 1.6 * lock;
    const arc = (r, a, b, line, color, opacity) => {
      c.strokeStyle = color;
      c.lineWidth = line;
      c.globalAlpha = clamp(opacity);
      c.beginPath();
      c.arc(0, 0, r, a, b);
      c.stroke();
    };
    glow(0, 0, r * 1.78, r * 1.54, "#8a35ff", arrive * 0.72);
    c.fillStyle = "#080117";
    c.globalAlpha = arrive * (0.76 - 0.37 * lock);
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fill();
    c.globalAlpha = 1;
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      let d = r * (1 - i * 0.2);
      arc(d, 0, tau, 2.2, "#b759ff", power * (1 - i * 0.19));
      arc(d, 0, tau, 12, "#a12bff", power * (0.25 - i * 0.04));
      arc(d, 0, tau, 41, "#8423ff", power * 0.083);
      for (let j = 0; j < 4; j++) {
        const a = angle * (i % 2 ? 0.58 : -0.76) + (tau * j) / 4 + i;
        arc(d, a, a + 0.43, 3.8, "#ffc980", power * (0.91 - 0.17 * i));
      }
    }
    for (let i = 0; i < 164; i++) {
      const a = (tau * i) / 164 - angle * 0.26;
      arc(r + 13, a, a + 0.004, i % 4 === 0 ? 13 : 5, i % 4 === 0 ? "#ffe87e" : "#d99cff", power * 0.86);
    }
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8 + angle * 0.32;
      arc(r + 27, a, a + 0.62, 1.9, "#ffb54b", power * 0.76);
      arc(r + 32, a + 0.08, a + 0.24, 3.2, "#e2a8ff", power * 0.87);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 2; i++) {
      const a = angle * 0.69 + Math.PI * i;
      star(r * Math.cos(a), r * Math.sin(a), power, 113);
    }
    if (t > 2.385 && t < 3.1) {
      const q = 1 - (1 - clamp((t - 2.385) / 0.71)) ** 2;
      arc(r * 0.58 + 816 * q, 0, tau, 3, "#fee39e", 1 - q);
      arc(r * 0.58 + 812 * q, 0, tau, 30, "#f293ff", (1 - q) * 0.38);
    }
    c.restore();
  }
  // The drone escapes the spool, turns toward the player, then banks past the lens.
  function drone(t, y) {
    if (t < 0.44 || t > 2.43) return;
    const fly = smooth(0.448, 1.21, t),
      turn = smooth(0.98, 1.45, t),
      dash = smooth(1.73, 2.5, t),
      rise = dash * dash;
    const size = (tall ? 566 : 504) * (0.022 + fly + 0.11 * bell(t, 1.12, 0.13) + 2.1 * rise);
    const tx =
      X +
      (tall ? 219 : 325) * Math.sin(fly * Math.PI) -
      60 * bell(t, 1.75, 0.22) -
      (tall ? 1640 : 2220) * rise * rise;
    const ty =
      y - 80 * Math.sin(fly * Math.PI) + 26 * Math.sin(t * 7) + 108 * bell(t, 1.97, 0.2) - 840 * rise * rise;
    const z = -3.6 + 4.38 * fly + 2.72 * rise;
    const perPixel = (5 - z) / 1500;
    bot.position.set((tx - X) * perPixel, (Y - ty) * perPixel, z);
    bot.scale.setScalar((size * perPixel) / 1.26);
    bot.rotation.set(
      0.16 - 0.24 * turn + 0.36 * bell(t, 1.72, 0.15) - 0.34 * dash,
      -1.7 * (1 - fly) - 0.43 * (1 - turn) + 0.22 * turn - 1.42 * dash,
      -1.32 * (1 - fly) + 0.28 * Math.sin(t * 5.6) - 0.4 * turn + 0.96 * dash,
    );
    eyes.value =
      t < 1.04 ? focus : t < 1.15 ? blink : t < 1.34 ? idle : t < 1.64 ? wink : t < 1.86 ? happy : focus;
    skin.uniforms.energy.value = 1 + 0.8 * bell(t, 1.49, 0.12) + dash;
    gl.render(hero, cam);
    const tip = bot.localToWorld(new T.Vector3(0, -0.619, 0.04)).project(cam);
    const px = X * (1 + tip.x),
      py = Y * (1 - tip.y);
    c.save();
    c.translate(px, py);
    c.rotate(-bot.rotation.z - dash * 0.53);
    const speed = 0.4 + dash * 2 + bell(t, 0.81, 0.2),
      len = size * speed * 0.49;
    glow(0, len * 0.44, size * 0.17, len, "#9b37ff", 0.94);
    glow(0, len * 0.29, size * 0.048, len * 0.64, "#ffd3ff", 0.87);
    c.restore();
    c.drawImage(gl.domElement, 0, 0, W, H);
    glow(px, py, size * 0.31, size * 0.12, "#bc4dff", 0.61);
    star(px, py, 0.55, 67);
  }
  function closing(t, y, hit) {
    if (t < 2.23) return;
    const phase = smooth(2.237, 2.426, t),
      title = smooth(2.32, 2.665, t),
      site = smooth(2.5, 2.834, t);
    const diameter = (tall ? 636 : 480) * (0.18 + 0.82 * phase + 0.127 * hit - 0.032 * smooth(2.78, 4.52, t));
    const sweep = clamp((t - 2.67) / 0.845);
    const width = tall ? 913 : 895,
      baseline = tall ? 1156 : 676;
    c.save();
    c.globalAlpha = phase;
    glow(X, y, diameter * 0.84, diameter * 0.64, "#ffb239", 0.71);
    if (sweep > 0 && sweep < 1) {
      sh.clearRect(0, 0, 1200, 1200);
      sh.drawImage(emblem, 0, 0, 1200, 1200);
      sh.globalCompositeOperation = "source-atop";
      const x = -480 + 1900 * sweep;
      const band = sh.createLinearGradient(x, 0, x + 374, 149);
      for (const [u, col] of [
        [0, "#ffdd7700"],
        [0.47, "#ffe39838"],
        [0.59, "#fff6b8bf"],
        [1, "#ffeeaa00"],
      ])
        band.addColorStop(u, col);
      sh.fillStyle = band;
      sh.fillRect(0, 0, 1200, 1200);
      sh.globalCompositeOperation = "source-over";
    }
    c.drawImage(
      sweep > 0 && sweep < 1 ? shine : emblem,
      X - diameter / 2,
      y - diameter / 2,
      diameter,
      diameter,
    );
    star(X + diameter * 0.199, y - diameter * 0.273, bell(t, 3.185, 0.104), 130);
    c.globalAlpha = title;
    glow(X, baseline, width * 0.63, 135, "#070314", 0.8);
    letters(c, X, baseline + 48 * (1 - title), width * (1 + 0.183 * (1 - title)));
    star(X - width * 0.28, baseline - 77, bell(t, 2.84, 0.113), 148);
    star(X + width * 0.296, baseline - 32, bell(t, 3.63, 0.118), 113);
    c.globalAlpha = site;
    const sy = baseline + (tall ? 165 : 147);
    c.font = (tall ? "37" : "35") + "px TM, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.letterSpacing = (tall ? 6.6 : 6) + "px";
    c.fillStyle = "#efe6ff";
    c.shadowColor = "#ad5bff";
    c.shadowBlur = 15;
    c.fillText(videoText.matchOutro, X, sy, 706);
    c.shadowBlur = 0;
    for (const sign of [-1, 1]) {
      const x = X + sign * (tall ? 327 : 306),
        edge = X + sign * 457;
      const g = c.createLinearGradient(x, 0, edge, 0);
      g.addColorStop(0, "#ffdb7b");
      g.addColorStop(0.21, "#c6a0fa");
      g.addColorStop(1, "#8e60ef00");
      c.fillStyle = g;
      c.fillRect(x, sy, edge - x, 2);
      c.save();
      c.translate(x - sign * 13, sy + 1);
      c.rotate(Math.PI * 0.25);
      c.fillStyle = "#ffcb59";
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
    const linkY = sy + (tall ? 111 : 100);
    glow(X, linkY, 490, 82, "#a43cff", 0.22);
    address(c, X, linkY + 24 * (1 - site), tall ? 796 : 698);
    c.restore();
  }
  function sample(t) {
    const lock = smooth(1.82, 2.419, t),
      hit = bell(t, 2.407, 0.081);
    const y = lerp(Y, tall ? 699 : 309, lock);
    clock.value = t;
    uniforms.center.value = Y - y;
    gl.render(layer, cam);
    c.setTransform(w / W, 0, 0, h / H, 0, 0);
    c.imageSmoothingQuality = "high";
    c.drawImage(gl.domElement, 0, 0, W, H);
    orbit(t, y, smooth(0.31, 0.77, t), lock, hit);
    field(t, y, Math.exp(-Math.abs(t - 2.385) * 5));
    closing(t, y, hit);
    drone(t, y);
    const beat = bell(t, 0.505, 0.06);
    glow(X, Y, 1170, 11, "#ebacff", beat);
    glow(X, Y, 550, 550, "#f1a4ff", beat * 0.72);
    glow(X, y, 1592, 43, "#ffe4a3", hit);
    glow(X, y, 1032, 880, "#ffc079", hit * 0.87);
    // Mechanical shutter, cut on the sample's final click. Leave a clean black tail.
    if (t > 4.36) {
      const u = smooth(4.36, 4.672, t);
      const slit = Y * (1 - u);
      c.fillStyle = "#05030b";
      c.fillRect(0, 0, W, Y - slit);
      c.fillRect(0, Y + slit, W, Y - slit);
      for (const s of [-1, 1]) glow(X, Y + s * slit, W * 0.88, 6, "#ad57ff", u * 0.61 * (1 - u));
      const click = bell(t, 4.664, 0.051);
      glow(X, Y, W * 0.6, 5, "#ffbe4b", click);
      star(X, Y, click, 114);
      c.save();
      c.globalAlpha = smooth(4.7, 4.9, t);
      c.fillStyle = "#000";
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    return screen;
  }
  const result = sheet(w, h),
    cc = result.getContext("2d", { alpha: false });
  return (t, mode) => {
    if (mode !== "signature" || !((t > 0.08 && t < 0.97) || (t > 1.92 && t < 2.58) || (t > 4.36 && t < 4.68)))
      return sample(t);
    for (let i = 0; i < 3; i++) {
      cc.globalAlpha = 1 / (1 + i);
      cc.drawImage(sample(t + (i - 1) / 225), 0, 0);
    }
    return result;
  };
}
