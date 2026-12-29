// Title look "Visier": a scope searches the scene, locks on, one shot, the picture breaks like glass.
import * as T from "./three.module.min.js";
import { NOISE, TAU, bell, clamp, into, mix, out, random, sm, snap, stage } from "./kit.js";
import { videoText } from "./video-text.js";

export const SECONDS = { intro: 5, outro: 5 };

/** Splits the picture into shards around one hit, smaller near the hit. Every shard remembers its middle. */
function glass(W, H, hx, hy, seed) {
  const rand = random(seed), spokes = 22, reach = Math.hypot(W, H) * 0.72;
  const radii = [0, 46, 108, 196, 318, 486, 720, reach];
  const point = radii.map((r, ring) => Array.from({ length: spokes }, (_, i) => {
    const a = ((i + (ring % 2) * 0.5 + (rand() - 0.5) * 0.62) / spokes) * TAU, d = r * (1 + (rand() - 0.5) * 0.24);
    return [hx + Math.cos(a) * d, hy + Math.sin(a) * d];
  }));
  const pieces = [];
  for (let ring = 0; ring < radii.length - 1; ring++)
    for (let i = 0; i < spokes; i++) {
      const j = (i + 1) % spokes, a = point[ring][i], b = point[ring][j], d = point[ring + 1][i], e = point[ring + 1][j];
      if (ring === 0) pieces.push([a, d, e]);
      // Long outer pieces break once more, at random corners.
      else if (rand() < 0.5) pieces.push([a, d, b], [b, d, e]);
      else pieces.push([a, d, e], [a, e, b]);
    }
  const position = [], middle = [], spin = [], rim = [];
  for (const piece of pieces) {
    const mx = (piece[0][0] + piece[1][0] + piece[2][0]) / 3, my = (piece[0][1] + piece[1][1] + piece[2][1]) / 3;
    const axis = [rand() - 0.5, rand() - 0.5, (rand() - 0.5) * 0.5, rand()];
    for (let i = 0; i < 3; i++)
      for (const [x, y, edge] of [[...piece[i], 0], [...piece[(i + 1) % 3], 0], [mx, my, 1]]) {
        position.push(x, y, 0);
        middle.push(mx, my);
        spin.push(...axis);
        rim.push(edge);
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute("middle", new T.Float32BufferAttribute(middle, 2));
  geometry.setAttribute("spin", new T.Float32BufferAttribute(spin, 4));
  geometry.setAttribute("rim", new T.Float32BufferAttribute(rim, 1));
  return geometry;
}

const SHARDS = {
  vertexShader: `
attribute vec2 middle;attribute vec4 spin;attribute float rim;
uniform float age,fall;uniform vec2 hit;varying vec2 at;varying float edge,far,turn,own;
mat3 turned(vec3 a,float g){a=normalize(a);float c=cos(g),s=sin(g),d=1.-c;
 return mat3(c+a.x*a.x*d,a.y*a.x*d+a.z*s,a.z*a.x*d-a.y*s,a.x*a.y*d-a.z*s,c+a.y*a.y*d,a.z*a.y*d+a.x*s,a.x*a.z*d+a.y*s,a.y*a.z*d-a.x*s,c+a.z*a.z*d);}
void main(){
 at=position.xy;edge=rim;own=spin.w*6.28;vec2 ray=middle-hit;far=length(ray);
 // Pieces close to the hit leave first.
 float u=max(0.,age-far*mix(.00016,.00052,fall)*(.7+.6*spin.w));
 vec2 dir=ray/max(far,1.);
 float g=u*mix(5.2,3.1,fall)*(.5+spin.w);turn=g;
 vec3 local=turned(spin.xyz+vec3(.01),g)*vec3(position.xy-middle,0.);
 vec3 burst=vec3(dir*u*(620.+900.*spin.w)+vec2(0.,-420.*u*u),u*(700.+1500.*spin.w)*(1.-.35*min(far/900.,1.)));
 vec3 drop=vec3(dir*u*(90.+130.*spin.w),u*(260.*spin.w-40.));drop.y-=u*u*(1250.+500.*spin.w)-60.*u;
 vec3 pos=(vec3(middle,0.)+local+mix(burst,drop,fall))/300.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`,
  fragmentShader: `
varying vec2 at;varying float edge,far,turn,own;uniform sampler2D pic;uniform vec2 size;uniform float crack,age,punch,gray;
${NOISE}
void main(){
 float cover=max(size.x/1920.,size.y/1080.);
 vec2 uv=.5+vec2(at.x,-at.y)/(vec2(1920.,1080.)*cover)/(1.+punch*.07);
 vec3 c=texture2D(pic,uv).rgb;
 float broken=smoothstep(crack,crack-90.,far);
 c=mix(c,vec3(dot(c,vec3(.26,.65,.09)))*vec3(.72,.55,1.05),gray);
 float w=fwidth(edge);
 float line=1.-smoothstep(w*.7,w*2.1,edge);
 float bevel=1.-smoothstep(0.,.16,edge);
 float flash=pow(abs(sin(turn*1.7+own+at.y*.0016)),14.)*smoothstep(.02,.35,turn);
 if(!gl_FrontFacing)c=c*.28+vec3(.10,.035,.22);
 float loose=smoothstep(0.,.12,age);
 c*=mix(1.,.84,broken*bevel);
 line*=mix(.25+.95*noise(at*.021),1.,loose)*mix(1.,.45+.55*exp(-far/420.),1.-loose);
 c+=broken*(line*mix(vec3(.62,.47,.95),vec3(1.,.80,.42),loose)*(.72+.5*loose)+bevel*vec3(.13,.07,.24)*(.3+loose));
 c+=loose*flash*vec3(.95,.78,1.)*.55;
 gl_FragColor=vec4(c,1.);
}`,
};

export async function boot(w, h, clip, kind = "intro") {
  const S = await stage(w, h, kind), { tall, W, H, X, Y, c, glow, star } = S, end = kind === "outro";
  const clock = { value: 0 };
  const pic = { value: S.texture(S.still) };
  const lens = { aim: { value: new T.Vector2() }, radius: { value: 300 }, open: { value: 0 }, lock: { value: 0 }, punch: { value: 0 } };
  const search = S.backdrop({ t: clock, pic, ...lens }, `
uniform float t,radius,open,lock,punch;uniform vec2 aim;uniform sampler2D pic;
vec3 look(vec2 q,float zoom,float soft){float cover=max(size.x/1920.,size.y/1080.);
 return texture2D(pic,.5+vec2(q.x,-q.y)/(vec2(1920.,1080.)*cover*zoom),soft).rgb;}
void main(){
 vec2 d=p-aim;float r=length(d),k=r/radius;
 vec3 far=look(p,1.06,3.6);
 float l=dot(far,vec3(.26,.65,.09));
 vec3 c=mix(vec3(.018,.008,.045),vec3(.40,.20,.78),l*l)*.62+far*.05;
 vec2 g=abs(fract(p/90.)-.5);
 c+=vec3(.32,.14,.62)*.10*(smoothstep(.488,.5,max(g.x,g.y)));
 float ang=atan(d.y,d.x),beam=mod(ang+t*3.4,6.2832)/6.2832;
 c+=vec3(.45,.18,.95)*pow(beam,9.)*.20*(1.-lock)*smoothstep(1700.,250.,r);
 c*=1.-.5*smoothstep(.5,1.25,length(p/size*2.));
 // Inside the scope: closer, sharp, real colours, slightly bent at the rim.
 float bend=1.-.10*k*k*(1.-open);
 vec2 q=mix(aim+d*bend,p,open);
 float zoom=mix(1.42,1.,open)*(1.+.07*punch);
 float split=(1.-open)*6.*k*k;
 vec3 near=vec3(look(q+d/max(r,1.)*split,zoom,-.5).r,look(q,zoom,-.5).g,look(q-d/max(r,1.)*split,zoom,-.5).b);
 near*=1.-(1.-open)*.72*smoothstep(.62,1.,k);
 near+=vec3(.5,.28,.95)*.06*(1.-open);
 float inside=smoothstep(1.,1.-2./radius,k);
 c=mix(c*(1.-.55*(1.-smoothstep(1.,1.35,k))),near,inside);
 vec3 ring=mix(vec3(.66,.38,1.),vec3(1.,.74,.30),max(lock,.35));
 c+=ring*(gauss((r-radius)/2.6)*1.1+gauss((r-radius-15.)/1.3)*.6+gauss((r-radius)/26.)*.32)*(1.-open);
 c+=(rand(gl_FragCoord.xy+floor(t*30.))-.5)*.03;
 gl_FragColor=vec4(c,1.);
}`);
  const middle = { value: 0 };
  const power = { value: 0 };
  const smoke = S.backdrop({ t: clock, middle, power }, `
uniform float t,middle,power;
void main(){
 vec2 q=vec2(p.x,p.y-middle)/500.;float r=length(q),a=atan(q.y,q.x);
 float n=cloud(q*1.35+vec2(t*.10,-t*.12)),m=cloud(q*2.7+vec2(n*.9,t*.15));
 vec3 violet=vec3(.40,.12,1.),gold=vec3(1.,.55,.13);
 vec3 c=vec3(.024,.011,.056)+vec3(.13,.07,.25)*n*n;
 c+=violet*pow(m,1.7)*gauss(r*.72)*(.62+power*.8);
 c+=gold*pow(n,3.)*gauss((r-.66)*1.7)*(.85+power*1.3);
 // Long soft shafts, the light that comes through the broken picture.
 float shaft=pow(cloud(vec2(sin(a)*9.+cos(a)*7.,t*.25)),3.);
 c+=mix(violet,gold,.35+.3*sin(a*3.+t))*shaft*gauss(r*.55)*(.62+power*1.7);
 c+=vec3(.55,.30,1.)*.13*(gauss((r-.98)*160.)+gauss((r-1.32)*190.)*.7+gauss((r-1.78)*200.)*.5);
 c*=1.-.6*smoothstep(.4,1.4,length(p/size*2.));
 c+=(rand(gl_FragCoord.xy+floor(t*30.))-.5)*.022;
 gl_FragColor=vec4(c,1.);
}`);

  const hitY = 0, burst = end ? 0.86 : 2.3, shot = end ? 0.44 : 2.02;
  const uniforms = {
    pic, size: { value: new T.Vector2(W, H) }, hit: { value: new T.Vector2(0, hitY) }, age: { value: 0 },
    crack: { value: 0 }, fall: { value: end ? 1 : 0 }, punch: lens.punch, gray: { value: 0 },
  };
  const pane = new T.Scene();
  const shards = new T.Mesh(glass(W, H, 0, hitY, end ? 9137 : 4211), new T.ShaderMaterial({ ...SHARDS, uniforms, side: T.DoubleSide, transparent: true }));
  shards.frustumCulled = false;
  pane.add(shards);

  const rand = random(end ? 733 : 5211);
  const dust = Array.from({ length: 420 }, () => [rand() * TAU, rand(), rand(), rand()]);
  function splinters(t, y) {
    const age = t - burst;
    if (age <= 0) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const [a, u, v, s] of dust) {
      const fade = 1 - sm(0.6 + v, 1.5 + v * 1.9, age);
      if (fade <= 0) continue;
      const run = 1 - Math.exp(-age * (1.6 + v * 1.6)), d = 60 + run * (260 + u * 1150);
      const x = X + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.86 + age * age * (40 + 110 * v);
      if (x < -20 || x > W + 20 || py < -20 || py > H + 20) continue;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * (4 + 7 * v) + u * 60));
      c.globalAlpha = fade * twinkle * (0.35 + 0.65 * s);
      c.fillStyle = v < 0.45 ? "#ffd479" : "#dcb8ff";
      const size = 1.4 + s * 4.6, turn = t * (2 + 5 * v) + u * 9;
      c.save();
      c.translate(x, py);
      c.rotate(turn);
      c.scale(1, Math.max(0.15, Math.abs(Math.cos(turn * 1.3))));
      c.beginPath();
      c.moveTo(-size, size * 0.7);
      c.lineTo(size * 0.9, size * 0.4);
      c.lineTo(size * 0.1, -size);
      c.fill();
      c.restore();
    }
    c.restore();
  }

  const line = (x1, y1, x2, y2) => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  /** Cross lines, ticks and brackets of the scope. `gold` is 0 while searching and 1 once locked. */
  function reticle(x, y, r, k, gold, t) {
    if (k <= 0) return;
    const ink = gold > 0.5 ? "#ffd06a" : "#d9b9ff";
    c.save();
    c.globalAlpha = k;
    c.strokeStyle = ink;
    c.lineWidth = 2;
    const gap = mix(34, 15, gold);
    for (const s of [-1, 1]) {
      line(x + s * gap, y, x + s * (r - 4), y);
      line(x, y + s * gap, x, y + s * (r - 4));
      c.save();
      c.globalAlpha = k * 0.34;
      line(x + s * (r + 24), y, x + s * W, y);
      line(x, y + s * (r + 24), x, y + s * H);
      c.restore();
      c.lineWidth = 7;
      line(x + s * r * 0.62, y, x + s * (r - 4), y);
      line(x, y + s * r * 0.62, x, y + s * (r - 4));
      c.lineWidth = 2;
      for (let i = 1; i < 5; i++) {
        const d = gap + ((r * 0.62 - gap) * i) / 5, len = i % 2 ? 7 : 12;
        line(x + s * d, y - len, x + s * d, y + len);
        line(x - len, y + s * d, x + len, y + s * d);
      }
    }
    c.fillStyle = "#ff9c3a";
    c.beginPath();
    c.arc(x, y, 4, 0, TAU);
    c.fill();
    const turn = t * 0.7 * (1 - gold) + gold * 0.4;
    for (let i = 0; i < 72; i++) {
      const a = (TAU * i) / 72 + turn, big = i % 6 === 0, d = r + 30;
      c.globalAlpha = k * (big ? 0.95 : 0.45);
      c.lineWidth = big ? 3 : 1.5;
      line(x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + (big ? 17 : 8)), y + Math.sin(a) * (d + (big ? 17 : 8)));
    }
    c.globalAlpha = k;
    c.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const a = -t * 1.25 * (1 - gold) + (TAU * i) / 3 - gold * 0.52;
      c.strokeStyle = i ? "#a75cff" : "#ffc45c";
      c.beginPath();
      c.arc(x, y, r + 62, a, a + 0.62);
      c.stroke();
    }
    c.restore();
  }
  function brackets(x, y, half, k, ink) {
    if (k <= 0) return;
    c.save();
    c.globalAlpha = k;
    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.lineJoin = "miter";
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + sx * half, y + sy * half * 0.52);
      c.lineTo(x + sx * half, y + sy * half * 0.82);
      c.lineTo(x + sx * half * 0.82, y + sy * half);
      c.lineTo(x + sx * half * 0.52, y + sy * half);
      c.stroke();
    }
    c.restore();
  }
  function readout(x, y, text, k, gold) {
    if (k <= 0) return;
    c.save();
    c.globalAlpha = k;
    c.font = "34px TM, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const width = c.measureText(text).width + 60;
    c.translate(x, y);
    c.beginPath();
    c.moveTo(-width / 2 + 14, -27);
    c.lineTo(width / 2, -27);
    c.lineTo(width / 2, 13);
    c.lineTo(width / 2 - 14, 27);
    c.lineTo(-width / 2, 27);
    c.lineTo(-width / 2, -13);
    c.closePath();
    c.fillStyle = gold ? "#ffc552" : "#0c0619d9";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = gold ? "#fff0bb" : "#a566ff";
    c.stroke();
    c.fillStyle = gold ? "#1a0a2c" : "#efe2ff";
    c.fillText(text, 0, 2);
    c.restore();
  }
  const code = (seconds) => {
    const at = Math.max(0, seconds), pad = (n) => String(Math.floor(n)).padStart(2, "0");
    return pad(at / 60) + ":" + pad(at % 60) + "." + pad((at % 1) * 100);
  };

  const ly = tall ? 690 : 318, diameter = tall ? 640 : 474, wy = tall ? 1160 : 688;
  /** Logo in the reticle, wordmark, line, address. `z` is the moment the logo lands. */
  function brand(t, z) {
    const arrive = snap(z - 0.26, z + 0.1, t, 1.1), k = sm(z - 0.26, z - 0.08, t);
    if (k <= 0) return;
    const ring = out(z - 0.1, z + 0.62, t), ringR = diameter * 0.565 * (1.65 - 0.65 * ring);
    c.save();
    c.globalAlpha = ring * 0.95;
    c.strokeStyle = "#ffcf72";
    c.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (TAU * i) / 4 + TAU / 8 + (1 - ring) * 2.2 + t * 0.14;
      c.beginPath();
      c.arc(X, ly, ringR, a - 0.5, a + 0.5);
      c.stroke();
    }
    c.strokeStyle = "#ad68ff";
    for (let i = 0; i < 96; i++) {
      const a = (TAU * i) / 96 - t * 0.2, long = i % 8 === 0 ? 16 : 7;
      c.globalAlpha = ring * (i % 8 ? 0.5 : 0.95);
      c.lineWidth = i % 8 ? 2 : 3;
      line(X + Math.cos(a) * (ringR + 14), ly + Math.sin(a) * (ringR + 14), X + Math.cos(a) * (ringR + 14 + long), ly + Math.sin(a) * (ringR + 14 + long));
    }
    c.restore();
    const d = diameter * (0.3 + 0.7 * arrive) * (1 + 0.012 * sm(z, 4.6, t));
    c.save();
    c.globalAlpha = k;
    glow(X, ly, d * 0.86, d * 0.68, "#ffb239", 0.62);
    S.logo(X, ly, d, clamp((t - z - 0.55) / 0.8));
    c.restore();
    const title = out(z + 0.16, z + 0.52, t);
    S.word(X, wy + 46 * (1 - title), (tall ? 940 : 905) * (1 + 0.16 * (1 - title)), sm(z + 0.14, z + 0.36, t));
    S.tagline(X, wy + (tall ? 178 : 150), sm(z + 0.42, z + 0.78, t));
    S.site(X, wy + (tall ? 290 : 246), tall ? 800 : 690, sm(z + 0.6, z + 0.95, t));
    S.subtitle(X, wy + (tall ? 395 : 330), clip.subtitle, sm(z + 0.75, z + 1.1, t));
    star(X + d * 0.2, ly - d * 0.27, bell(t, z + 1.02, 0.1), 130);
    star(X - 270, wy - 72, bell(t, z + 0.62, 0.11), 140);
    star(X + 285, wy - 30, bell(t, z + 1.5, 0.12), 112);
  }
  /** The scope closes: outside the ring waits whatever follows the title. */
  function iris(t, from, to) {
    if (t < from) return;
    const u = into(from, to, t, 1.7), full = Math.hypot(X, Y) + 60, r = full * (1 - u);
    const art = S.freeze();
    S.next();
    if (r > 1) {
      c.save();
      c.beginPath();
      c.arc(X, Y, r, 0, TAU);
      c.clip();
      c.drawImage(art, 0, 0, W, H);
      c.restore();
      c.save();
      c.globalCompositeOperation = "lighter";
      const k = 1 - into(to - 0.06, to, t);
      for (const [width, alpha, ink] of [[60, 0.1, "#8b35ff"], [22, 0.28, "#b061ff"], [6, 1, "#ffd578"]]) {
        c.globalAlpha = alpha * k;
        c.strokeStyle = ink;
        c.lineWidth = width;
        c.beginPath();
        c.arc(X, Y, r, 0, TAU);
        c.stroke();
      }
      c.restore();
      reticle(X, Y, Math.max(20, r), sm(from + 0.05, from + 0.2, t) * k * 0.9, 1, t);
    }
    star(X, Y, bell(t, to, 0.045), 150);
  }

  function sampleIntro(t) {
    clock.value = t;
    S.begin();
    const lock = sm(1.5, 1.68, t), open = sm(1.8, 1.98, t), sway = 1 - sm(1.28, 1.56, t);
    const path = out(0.12, 1.5, t, 2.2);
    // A searching hand: wide swing, short stop, overshoot, then dead still on the hit.
    const ax = (tall ? 330 : 620) * sway * Math.cos(path * 4.3 + 2.6) * (1.1 - 0.5 * path);
    const ay = (tall ? 520 : 240) * sway * Math.sin(path * 5.2 + 0.5) * (1.1 - 0.6 * path);
    const R = (tall ? 330 : 318) * snap(0.05, 0.42, t, 1.2) * (1 - 0.07 * bell(t, 1.62, 0.07)) + open * open * 1500;
    lens.aim.value.set(ax, -ay);
    lens.radius.value = Math.max(2, R);
    lens.lock.value = lock;
    lens.open.value = open;
    lens.punch.value = t < shot ? 0 : Math.exp(-(t - shot) * 9);
    uniforms.crack.value = t < shot ? -200 : 70 + 1500 * out(shot, burst + 0.05, t, 2.4);
    uniforms.age.value = t - burst;
    if (t < shot) {
      S.render(search);
      const k = sm(0.18, 0.4, t) * (1 - open);
      reticle(X + ax, Y + ay, R, k, lock, t);
      brackets(X + ax, Y + ay, mix(330, 92, out(1.42, 1.66, t)), sm(1.42, 1.5, t) * (1 - sm(1.9, 2, t)), "#ffce62");
      const under = Math.min(H - 60, Y + ay + R + 140);
      readout(X + ax, under, code(clip.focus - 1.9 * (1 - path)), k * (1 - sm(1.5, 1.56, t)), false);
      readout(X + ax, under, videoText.locked, k * sm(1.53, 1.6, t), true);
      c.save();
      c.globalAlpha = k * (1 - lock) * (0.55 + 0.45 * Math.sin(t * 15));
      c.font = "30px TM, sans-serif";
      c.textAlign = "center";
      c.fillStyle = "#ffd074";
      c.fillText(videoText.searching, X + ax, Math.max(44, Y + ay - R - 100));
      c.restore();
    } else {
      power.value = Math.exp(-Math.abs(t - 2.62) * 3.4);
      middle.value = Y - ly;
      S.render(smoke);
      splinters(t, Y);
      brand(t, 2.72);
      if (t < burst + 1.35) {
        const jolt = Math.exp(-(t - shot) * 11) * 16;
        S.render(pane, S.cam, Math.sin(t * 190) * jolt, Math.cos(t * 230) * jolt);
      }
      // One single flash for the shot.
      const flash = Math.exp(-(t - shot) * 13);
      glow(X, Y, 1150, 760, "#ffe2a8", flash * 0.62);
      glow(X, Y, 1900, 22, "#ffd27a", flash);
      star(X, Y, flash, 260);
      glow(X, ly, 1500, 36, "#ffe4a3", bell(t, 2.76, 0.07) * 0.8);
    }
    // The recording is already bright; only the title gets the full soft light.
    S.bloom(mix(0.16, 1, sm(burst, burst + 0.35, t)));
    if (t < 0.2) {
      c.fillStyle = "rgba(4,3,13," + (1 - sm(0, 0.2, t)) + ")";
      c.fillRect(0, 0, W, H);
    }
    iris(t, 4.44, 4.93);
    return S.screen;
  }
  function sampleOutro(t) {
    clock.value = t;
    S.begin();
    lens.punch.value = t < shot ? 0 : Math.exp(-(t - shot) * 9);
    uniforms.gray.value = sm(0.05, 0.42, t) * 0.36;
    uniforms.crack.value = t < shot ? -200 : 70 + 1500 * out(shot, burst + 0.12, t, 2);
    uniforms.age.value = t - burst;
    power.value = Math.exp(-Math.abs(t - 1.62) * 2.6);
    middle.value = Y - ly;
    S.render(smoke);
    splinters(t, Y);
    brand(t, 1.72);
    if (t < burst + 1.75) {
      const jolt = t < shot ? 0 : Math.exp(-(t - shot) * 11) * 14;
      S.render(pane, S.cam, Math.sin(t * 190) * jolt, Math.cos(t * 230) * jolt);
    }
    if (t < burst) {
      const k = sm(0.06, 0.2, t) * (1 - sm(shot, shot + 0.12, t));
      reticle(X, Y, mix(520, 210, out(0.06, 0.38, t)), k, 1, t);
    }
    if (t >= shot) {
      const flash = Math.exp(-(t - shot) * 13);
      glow(X, Y, 1050, 700, "#ffe2a8", flash * 0.6);
      glow(X, Y, 1900, 22, "#ffd27a", flash);
      star(X, Y, flash, 240);
    }
    glow(X, ly, 1500, 36, "#ffe4a3", bell(t, 1.76, 0.07) * 0.8);
    S.bloom(sm(burst, burst + 0.5, t));
    iris(t, 4.34, 4.8);
    return S.screen;
  }
  return end
    ? S.shutter(sampleOutro, [[0.84, 1.95], [4.4, 4.82]])
    : S.shutter(sampleIntro, [[0.1, 1.5], [1.8, 2.0], [2.28, 3.0], [4.5, 4.95]]);
}
