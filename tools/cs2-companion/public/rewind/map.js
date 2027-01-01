// Title look "Holo-Karte": the ground that was walked in this demo rises as a map of light. The intro follows the player's own way to
// the first scene and dives into its first frame, the outro climbs out of the last frame and lights up every kill of the video.
// `clip.ground` holds checked whole numbers only (title-map.mjs). Nothing here is guessed or invented.
import * as T from "./three.module.min.js";
import { videoText } from "./video-text.js";
import { NOISE, bell, clamp, into, mix, out, random, sm, snap, stage } from "./kit.js";

export const SECONDS = { intro: 5, outro: 5 };
/** Longest side of the map in scene units, height a little stronger than real. */
const SIDE = 10, STEEP = 1.25, EYE = 64, CURTAIN = 0.44, DEEP = 0.3;
const INK = { gold: [1, 0.7, 0.26], violet: [0.5, 0.2, 1] };
const vec = (v) => "vec3(" + v.map((n) => n.toFixed(3)).join(",") + ")";

/** Cells as one mesh: tops, edges down and curtains of light along the outer border. `born(x, z)` tells when a cell appears. */
function ground(g, born) {
  const { cols, rows, cell, rise, floor } = g, at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : floor[y * cols + x]);
  let x0 = cols, x1 = 0, y0 = rows, y1 = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (at(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const k = SIDE / (Math.max(x1 - x0, y1 - y0) * cell), cx = ((x0 + x1) / 2) * cell, cy = ((y0 + y1) / 2) * cell;
  const place = (x, y, z) => new T.Vector3((x - cx) * k, z * k * STEEP, -(y - cy) * k);
  const level = (byte) => (((byte - 1) / 254) * rise) * k * STEEP, near = 44 * k * STEEP;
  /** Shared corners make ramps smooth; real ledges stay edges. */
  const corner = (x, y, own) => {
    let sum = 0, n = 0;
    for (const [i, j] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) {
      const b = at(i, j);
      if (b && Math.abs(level(b) - own) < near) { sum += level(b); n++; }
    }
    return n ? sum / n : own;
  };
  const tiles = { position: [], spot: [], rim: [], info: [] }, walls = { position: [], spot: [], info: [] };
  const quad = (into, points, spots, info, rim) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      into.position.push(...points[i]);
      into.spot.push(...spots[i]);
      into.info.push(...info);
      if (rim) into.rim.push(...rim);
    }
  };
  const cells = [], square = [[0, 0], [1, 0], [1, 1], [0, 1]], rand = random(7919);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const byte = at(x, y);
    if (!byte) continue;
    const own = level(byte), h = [corner(x, y, own), corner(x + 1, y, own), corner(x + 1, y + 1, own), corner(x, y + 1, own)];
    const base = square.map(([i, j]) => place((x + i) * cell, (y + j) * cell, 0)), mid = place((x + 0.5) * cell, (y + 0.5) * cell, 0);
    const info = [born(mid.x, mid.z), (byte - 1) / 254, rand()];
    cells.push(new T.Vector3(mid.x, own, mid.z));
    const next = [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)];
    quad(tiles, base.map((p, i) => [p.x, h[i], p.z]), square, info, next.map((b) => (b ? 0 : 1)));
    next.forEach((b, side) => {
      const i = side, j = (side + 1) % 4, p = base[i], q = base[j], open = !b, drop = open ? DEEP : own - level(b);
      if (!open && drop < near) return;
      quad(tiles, [[p.x, h[i], p.z], [q.x, h[j], q.z], [q.x, h[j] - drop, q.z], [p.x, h[i] - drop, p.z]], [[0, 2], [1, 2], [1, 3], [0, 3]], info, [0, 0, 0, 0]);
      if (open) quad(walls, [[p.x, h[i], p.z], [q.x, h[j], q.z], [q.x, h[j] + CURTAIN, q.z], [p.x, h[i] + CURTAIN, p.z]], [[0, 0], [1, 0], [1, 1], [0, 1]], info);
    });
  }
  const shape = (data) => {
    const geometry = new T.BufferGeometry();
    for (const [name, list] of Object.entries(data)) geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(list), name === "spot" ? 2 : name === "rim" ? 4 : 3));
    return geometry;
  };
  return { k, place, cells, tiles: shape(tiles), walls: shape(walls) };
}

export async function boot(w, h, clip, kind = "intro") {
  const S = await stage(w, h, kind, { entry: true }), { tall, W, H, X, Y, c, glow, star } = S, end = kind === "outro", g = clip.ground;
  const clock = { value: 0 }, head = { value: new T.Vector3() }, heat = { value: 0 }, sink = { value: 0 }, dark = { value: 1 };
  const world = new T.Scene(), view = new T.PerspectiveCamera(tall ? 54 : 38, W / H, 0.02, 90), reach = Math.tan((view.fov * Math.PI) / 360);

  // The player's way, smoothed. Without a way (the scene starts right at the spawn) the light falls in from above.
  const probe = ground(g, () => 0), { k, place } = probe;
  const spots = g.path.map((p) => place(...p)), goal = spots.at(-1).clone();
  let length = spots.reduce((sum, p, i) => sum + (i ? p.distanceTo(spots[i - 1]) : 0), 0);
  const falling = length < 0.5;
  if (falling) spots.splice(0, spots.length, goal.clone().add(new T.Vector3(3.4, 3.1, 2.2)), goal.clone().add(new T.Vector3(1.5, 1.2, 1)), goal.clone().add(new T.Vector3(0.45, 0.3, 0.3)), goal.clone());
  const curve = new T.CatmullRomCurve3(spots, false, "centripetal"), N = 240;
  curve.arcLengthDivisions = 600;
  length = curve.getLength();
  const way = Array.from({ length: N + 1 }, (_, i) => curve.getPointAt(i / N));
  const soften = (list, width) => list.map((_, i) => {
    const sum = new T.Vector3();
    let all = 0;
    for (let d = -3 * width; d <= 3 * width; d += 2) {
      const force = Math.exp(-((d / width) ** 2));
      sum.addScaledVector(list[clamp(i + d, 0, N)], force);
      all += force;
    }
    return sum.divideScalar(all);
  });
  const calm = soften(way, 9), course = soften(way.map((_, i) => way[Math.min(N, i + 3)].clone().sub(way[Math.max(0, i - 3)]).setY(0).normalize()), 22).map((d) => d.normalize());
  const sample = (list, u) => {
    const x = clamp(u) * N, i = Math.min(N - 1, Math.floor(x));
    return list[i].clone().lerp(list[i + 1], x - i);
  };
  const START = 0.18, ARRIVE = 2.3;
  const along = (t) => {
    const u = clamp((t - START) / (ARRIVE - START));
    return 0.42 * u + 0.58 * u * u * (3 - 2 * u);
  };

  const facing = (yaw) => new T.Vector3(Math.cos((yaw * Math.PI) / 180), 0, -Math.sin((yaw * Math.PI) / 180));
  const eye = end ? place(g.end[0], g.end[1], g.end[2] + EYE) : place(...g.path.at(-1)).add(new T.Vector3(0, EYE * k * STEEP, 0));
  const ahead = facing(end ? g.end[3] : g.start);
  // When does each cell appear? In the intro ahead of the travelling light, in the outro as a ring around the last place.
  const steps = Array.from({ length: 64 }, (_, i) => { const t = START + ((ARRIVE - START) * i) / 63; return [t, sample(way, along(t))]; });
  const born = end
    ? (x, z) => 0.03 + Math.hypot(x - eye.x, z - eye.z) * 0.066
    : (x, z) => Math.min(3, Math.min(...steps.map(([t, p]) => t - 0.34 + Math.max(0, Math.hypot(x - p.x, z - p.z) - 0.7) * (falling ? 0.2 : 0.17))));
  const { cells, tiles, walls } = ground(g, born);
  const low = Math.min(...cells.map((p) => p.y));

  const shared = { t: clock, head, heat, sink, dark };
  const GROW = `
attribute vec2 spot;attribute vec3 info;uniform float t,sink;varying vec2 q;varying vec3 P;varying float age,tone,lot;
vec3 grow(vec3 p){
 age=t-info.x;tone=info.y;lot=info.z;q=spot;
 float u=clamp(age/.55,0.,1.);
 p.y-=pow(1.-u,3.)*(.75+.5*lot)+sink*sink*(1.2+2.6*lot);
 return p;
}`;
  const LIGHT = `
uniform float t,heat,dark;uniform vec3 head;varying vec2 q;varying vec3 P;varying float age,tone,lot;
const vec3 gold=${vec(INK.gold)},violet=${vec(INK.violet)};`;
  const board = new T.Mesh(tiles, new T.ShaderMaterial({
    uniforms: shared, side: T.DoubleSide,
    vertexShader: GROW + "attribute vec4 rim;varying vec4 edge;void main(){edge=rim;vec3 p=grow(position);P=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
    fragmentShader: LIGHT + NOISE + `varying vec4 edge;
void main(){
 if(age<0.)discard;
 float side=step(1.5,q.y);
 vec2 u=vec2(q.x,q.y-side*2.),f=fwidth(u)+1e-4;
 vec2 e=min(u,1.-u);
 float fine=clamp(1.4-max(f.x,f.y)*3.,0.,1.);
 float line=max(1.-smoothstep(.02,.02+f.x*1.5,e.x),1.-smoothstep(.02,.02+f.y*1.5,e.y))*mix(.32,1.,fine);
 // Outer border of the walked ground: the brightest line of the map.
 vec4 d=vec4(u.y,1.-u.x,1.-u.y,u.x);
 float rim=0.;for(int i=0;i<4;i++)rim=max(rim,edge[i]*(1.-smoothstep(.10,.10+max(f.x,f.y)*1.6,d[i])));
 float fresh=exp(-age*3.6),near=exp(-dot(P-head,P-head)*3.2)*heat,wide=exp(-length(P-head)*1.15)*heat;
 vec3 deep=mix(vec3(.030,.012,.085),vec3(.085,.030,.22),tone);
 vec3 c=deep*(.75+.5*noise(P.xz*7.));
 c+=violet*line*(.13+.20*tone)*(1.-side);
 c+=mix(violet*1.25,vec3(.86,.66,1.),.35)*rim*.85;
 c+=gold*(near*.75+wide*.16)*(1.-side*.5)+gold*line*near*1.3;
 c+=mix(gold,vec3(1.,.95,.8),.4)*fresh*(.16+line*.75+rim*.6);
 c=mix(c,violet*.42*exp(-(q.y-2.)*3.2)+gold*near*.35+gold*fresh*.35,side);
 // A slow wave of light keeps the map alive.
 float wave=exp(-pow((fract(length(P.xz)*.09-t*.16)-.5)*9.,2.));
 c+=violet*wave*(.05+line*.20)*(1.-side);
 gl_FragColor=vec4(c*dark,1.);
}`,
  }));
  world.add(board);
  const curtain = new T.Mesh(walls, new T.ShaderMaterial({
    uniforms: shared, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, premultipliedAlpha: true,
    vertexShader: GROW + "void main(){vec3 p=grow(position);P=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
    fragmentShader: LIGHT + NOISE + `
void main(){
 if(age<.12)discard;
 float up=smoothstep(.12,.8,age),y=q.y/max(up,.01);if(y>1.)discard;
 float near=exp(-dot(P-head,P-head)*2.1)*heat,fresh=exp(-(age-.12)*3.2);
 float scan=.72+.28*sin(P.y*150.-t*7.);
 vec3 c=mix(violet,gold,clamp(near*1.2+fresh*.55,0.,.92))*(pow(1.-y,2.1)*.30+exp(-y*16.)*.42)*scan*(.5+near*1.1+fresh*.9);
 c+=vec3(.75,.55,1.)*exp(-abs(y-.97)*60.)*.10;
 gl_FragColor=vec4(c*dark,0.);
}`,
  }));
  curtain.renderOrder = 2;
  world.add(curtain);

  // Far below: a faint grid, so the map floats above something.
  const below = new T.Mesh(new T.PlaneGeometry(70, 70), new T.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 s;void main(){s=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 s;uniform float t,dark;${NOISE}
void main(){
 float r=length(s);vec2 u=s*.8,w=fwidth(u),e=abs(fract(u)-.5);
 float grid=max(1.-smoothstep(0.,w.x*1.5,.5-e.x),1.-smoothstep(0.,w.y*1.5,.5-e.y))*clamp(1.-max(w.x,w.y)*2.,0.,1.);
 vec3 c=${vec(INK.violet)}*(grid*.16+.11*exp(-r*.2)*(.5+noise(s*.7+t*.1)));
 float k=smoothstep(19.,4.,r);
 gl_FragColor=vec4(c*dark*k,0.);
}`,
    blending: T.AdditiveBlending, premultipliedAlpha: true,
  }));
  below.rotation.x = -Math.PI / 2;
  below.position.y = low - 1.5;
  below.renderOrder = -5;
  world.add(below);

  // The way itself as a band of light.
  const band = { from: { value: 0 }, to: { value: 0 }, strength: { value: 1 } }, strip = { position: [], uv: [] }, up = new T.Vector3(0, 1, 0);
  const edgeOf = (i, side) => way[i].clone().addScaledVector(new T.Vector3().crossVectors(way[Math.min(N, i + 1)].clone().sub(way[Math.max(0, i - 1)]), up).normalize(), side * 0.075).add(new T.Vector3(0, 0.035, 0));
  for (let i = 0; i < N; i++) for (const [j, s] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) {
    strip.position.push(...edgeOf(j, s));
    strip.uv.push(j / N, s);
  }
  const ribbonShape = new T.BufferGeometry();
  ribbonShape.setAttribute("position", new T.BufferAttribute(new Float32Array(strip.position), 3));
  ribbonShape.setAttribute("uv", new T.BufferAttribute(new Float32Array(strip.uv), 2));
  const ribbon = new T.Mesh(ribbonShape, new T.ShaderMaterial({
    uniforms: { ...shared, ...band }, side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, premultipliedAlpha: true,
    vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 q;uniform float from,to,strength,dark,t;
void main(){
 float back=to-q.x;if(back<0.||q.x<from)discard;
 float core=exp(-q.y*q.y*26.),soft=exp(-q.y*q.y*3.6);
 float run=.34+1.5*exp(-back*9.)+.25*pow(.5+.5*sin(q.x*70.-t*13.),6.);
 gl_FragColor=vec4((vec3(1.,.84,.5)*core*1.1+vec3(1.,.52,.14)*soft*.36)*run*strength*dark,0.);
}`,
  }));
  ribbon.renderOrder = 3;
  ribbon.visible = !end;
  world.add(ribbon);

  // Column of light at the place where the first scene begins or the last one ended.
  const pillar = { value: 0 };
  const beam = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 3.2, 40, 1, true), new T.ShaderMaterial({
    uniforms: { ...shared, pillar }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, premultipliedAlpha: true,
    vertexShader: "varying vec2 q;varying vec3 n,v;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}",
    fragmentShader: `varying vec2 q;varying vec3 n,v;uniform float pillar,dark,t;
void main(){float f=abs(dot(normalize(n),normalize(v)));
 float k=pow(1.-q.y,2.2)*(pow(f,3.)*.55+pow(1.-f,4.)*.35)*(.85+.15*sin(q.y*60.-t*12.));
 gl_FragColor=vec4(mix(vec3(1.,.66,.24),vec3(.7,.36,1.),q.y)*k*pillar*dark,0.);}`,
  }));
  beam.position.copy(eye).add(new T.Vector3(0, 1.6 - EYE * k * STEEP, 0));
  beam.renderOrder = 3;
  world.add(beam);

  // The real frame stands upright at that place. Seen from the player's eye it fills the picture exactly.
  const near = tall ? 0.46 : 0.62, straight = new T.Object3D(), frame = { real: { value: 0 }, shown: { value: 0 } };
  straight.up.copy(up);
  straight.position.copy(eye);
  straight.lookAt(eye.clone().sub(ahead));
  const facingFrame = straight.quaternion.clone();
  const pane = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms: { ...shared, ...frame, art: { value: S.texture(end ? S.still : S.first) } }, side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 q;uniform sampler2D art;uniform float real,shown,t;
void main(){
 vec2 u=vec2(q.x,1.-q.y);vec3 a=texture2D(art,u).rgb;float l=dot(a,vec3(.26,.65,.09));
 vec3 holo=mix(vec3(.12,.04,.30),vec3(.95,.72,1.),l)*(.78+.22*sin(u.y*150.-t*9.));
 vec2 e=min(u,1.-u)*vec2(16.,9.);float d=min(e.x,e.y);
 vec3 c=mix(mix(holo,a,.5),a,real)+${vec(INK.gold)}*(1.-smoothstep(.10,.22,d))*(1.-real)*1.1;
 float open=step(abs(u.y-.5),.5*shown);
 gl_FragColor=vec4(c,mix(.9,1.,real)*open);
}`,
  }));
  pane.quaternion.copy(facingFrame);
  pane.position.copy(eye).addScaledVector(ahead, near);
  pane.scale.set((2 * near * reach * 16) / 9, 2 * near * reach, 1);
  pane.renderOrder = 9;
  world.add(pane);

  // Overview: the camera stands behind the player's view, so the dive needs no turn around.
  const box = new T.Box3().setFromPoints(cells), middle = box.getCenter(new T.Vector3()), turnUp = new T.Vector3(0, 1, 0);
  const spot = new T.Vector3();
  const project = (p) => {
    spot.copy(p).project(view);
    return [X * (1 + spot.x), Y * (1 - spot.y), spot.z < 1];
  };
  const shift = (pixels) => view.setViewOffset(W, H, 0, -pixels, W, H);
  const high = (tall ? 47 : 34) * (Math.PI / 180);
  const overlook = (turn, distance) => {
    const back = ahead.clone().negate().applyAxisAngle(turnUp, turn).multiplyScalar(Math.cos(high)).add(new T.Vector3(0, Math.sin(high), 0));
    return middle.clone().addScaledVector(back, distance);
  };
  const lookFrom = (from, target) => {
    straight.position.copy(from);
    // Object3D.lookAt points +z at the target; a camera looks along -z.
    straight.lookAt(from.clone().multiplyScalar(2).sub(target));
    return straight.quaternion.clone();
  };
  // Where the middle of the map sits in the overview, in pixels below the centre.
  const drop = end ? (tall ? 430 : 185) : tall ? 330 : 190;
  let far = 5;
  for (shift(0); far < 40; far += 0.2) {
    view.position.copy(overlook(0.1, far));
    view.quaternion.copy(lookFrom(view.position, middle));
    view.updateMatrixWorld();
    let wide = 0, under = 0;
    for (let i = 0; i < cells.length; i += 5) { spot.copy(cells[i]).project(view); wide = Math.max(wide, Math.abs(spot.x)); under = Math.max(under, drop / Y - spot.y); }
    if (wide < (tall ? 0.98 : 0.84) && under < 0.93) break;
  }

  const space = S.backdrop({ t: clock, dark }, `
uniform float t,dark;
void main(){
 vec2 q=p/700.;float n=cloud(q*1.1+vec2(t*.04,-t*.02)),m=cloud(q*2.4+vec2(n,-t*.05));
 vec3 c=vec3(.012,.006,.030)+vec3(.34,.11,.86)*m*n*gauss(length(q*vec2(.62,.9)+vec2(0.,.25)))*.75;
 c+=vec3(1.,.5,.18)*.05*pow(n,2.)*gauss((q.y+.45)*1.8);
 c*=1.-.6*smoothstep(.5,1.4,length(p/size*2.));
 c*=mix(.35,1.,dark);
 c+=(rand(gl_FragCoord.xy+floor(t*30.))-.5)*.02;
 gl_FragColor=vec4(c,1.);
}`);

  const rand = random(end ? 4409 : 2287), size = box.getSize(new T.Vector3());
  const motes = Array.from({ length: 190 }, () => [rand() - 0.5, rand(), rand() - 0.5, rand()]);
  function dust(t, power) {
    if (power <= 0) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const [x, u, z, v] of motes) {
      const life = (u + t * (0.07 + 0.1 * v)) % 1, p = new T.Vector3(middle.x + x * size.x * 1.15, low + life * 2.4, middle.z + z * size.z * 1.15);
      const [sx, sy, seen] = project(p), depth = p.distanceTo(view.position);
      if (!seen || depth < 0.4) continue;
      const s = clamp(16 / depth, 1.2, 7) * (0.5 + v);
      c.globalAlpha = power * Math.sin(life * Math.PI) * (0.25 + 0.6 * v) * clamp(depth - 0.4);
      c.fillStyle = v > 0.6 ? "#ffd27a" : "#bd8bff";
      c.fillRect(sx - s / 2, sy - s / 2, s, s);
    }
    c.restore();
  }
  /** Darkens behind type, so the map stays visible but never fights the letters. */
  function shade(x, y, rx, ry, power) {
    if (power <= 0) return;
    c.save();
    c.globalAlpha = clamp(power);
    c.translate(x, y);
    c.scale(rx, ry);
    const fade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, ink] of [[0, "#06030ff0"], [0.5, "#06030fc0"], [0.8, "#06030f48"], [1, "#06030f00"]]) fade.addColorStop(at, ink);
    c.fillStyle = fade;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  /** Artwork that arrives from the depth of the map. */
  function rise(t, from, x, y, draw) {
    const u = clamp((t - from) / 0.42);
    if (u <= 0) return;
    const s = u < 1 ? mix(0.72, 1, snap(0, 1, u, 1.1)) : 1;
    c.save();
    c.globalAlpha *= sm(0, 0.55, u);
    c.translate(x, y + 46 * (1 - out(0, 1, u)));
    c.scale(s, s);
    c.translate(-x, -y);
    draw();
    c.restore();
  }
  /** Camera between the eye of the player (0) and the overview (1). Log distance keeps the pace even, the frame stays in sight. */
  const aim = pane.position.clone();
  function between(u, turn) {
    const pull = (Math.exp(3.1 * u) - 1) / (Math.exp(3.1) - 1);
    view.position.copy(eye).lerp(overlook(turn, far), pull);
    view.position.y += Math.sin(Math.PI * pull) * 0.5;
    view.quaternion.copy(lookFrom(view.position, aim.clone().lerp(middle, sm(0.3, 1, u))));
    shift(drop * sm(0.38, 1, u));
    view.updateMatrixWorld();
  }
  const word = tall ? { x: X, y: 560, size: 950 } : { x: X, y: 318, size: 980 };

  function sampleIntro(t) {
    clock.value = t;
    S.begin();
    const climb = sm(2.12, 3, t), dive = clamp((t - 4.16) / 0.74), landed = dive >= 1, u = along(t), at = sample(way, u);
    const text = sm(2.55, 3, t) * (1 - sm(4.12, 4.36, t));
    head.value.copy(at);
    heat.value = sm(0.06, 0.3, t) * (1 - 0.45 * sm(2.6, 3.2, t));
    dark.value = mix(1, 0.84, text) * (1 - 0.35 * sm(0.75, 1, dive));
    band.to.value = u;
    band.strength.value = mix(1, 0.75, climb);
    pillar.value = sm(2.05, 2.45, t) * (1 - sm(0.45, 0.85, dive));
    frame.shown.value = sm(3.55, 3.95, t);
    frame.real.value = sm(0.25, 0.85, dive);
    pane.visible = frame.shown.value > 0;
    if (dive > 0) {
      // Slow off the edge, then a fall into the frame with a short, soft landing.
      const fall = dive < 1 ? dive ** 1.7 * (1.7 - 0.7 * dive ** 2.43) : 1;
      between(1 - clamp(fall), 0.17 * (1 - sm(0, 0.8, dive)));
    } else {
      // Low behind the light, then up and around until the player's line of sight.
      const course2 = sample(course, u), from = sample(calm, Math.max(0, u - 0.01));
      const back = mix(1.55, 2.3, sm(1.9, 2.5, t)), lift = mix(0.62, 0.9, sm(0.2, 1.2, t));
      const chase = from.clone().addScaledVector(course2, -back).add(new T.Vector3(0, lift, 0)), target = from.clone().addScaledVector(course2, 0.75).add(new T.Vector3(0, 0.05, 0));
      const away = overlook(0.17 + 0.1 * (1 - sm(2.4, 4.3, t)), far);
      view.position.copy(chase).lerp(away, climb);
      view.position.y += Math.sin(Math.PI * climb) * 1.1;
      // Look at a point that travels from the light to the middle of the map: the map never leaves the frame on the way up.
      view.quaternion.copy(lookFrom(view.position, target.clone().lerp(middle, sm(0.1, 0.85, climb))));
      // A little roll in the bends makes the flight feel like flying.
      const bend = sample(course, u - 0.05).cross(sample(course, u + 0.05)).y * 0.9 * (1 - climb);
      view.quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), clamp(bend, -0.22, 0.22)));
      shift(drop * climb);
      view.updateMatrixWorld();
    }
    S.render(space);
    S.render(world, view);
    dust(t, sm(0.3, 0.9, t) * (1 - sm(0.5, 0.9, dive)));
    if (t < 3.4 && !dive) {
      const [x, y, seen] = project(at.clone().add(new T.Vector3(0, 0.05, 0))), depth = at.distanceTo(view.position), big = clamp(190 / depth, 26, 190);
      if (seen) {
        star(x, y, sm(0.02, 0.2, t) * (0.72 + 0.12 * Math.sin(t * 41)) * (1 - sm(2.5, 3.3, t)), big);
        glow(x, y, big * 3.2, big * 1.3, "#ff9a2e", 0.3 * heat.value * (1 - climb));
        const hit = bell(t, ARRIVE, 0.09);
        glow(x, y, 560, 70, "#ffd98c", hit * 0.9);
        glow(x, y, 210, 210, "#b06bff", hit * 0.6);
      }
    }
    // The very first moment: one point of light in the dark.
    if (t < 0.34) { c.fillStyle = "rgba(4,2,10," + (1 - sm(0.06, 0.34, t)) + ")"; c.fillRect(0, 0, W, H); star(X, Y + (tall ? 60 : 40), bell(t, 0.12, 0.09), 120); }
    if (text > 0) {
      shade(word.x, word.y + 70, word.size * 0.92, tall ? 470 : 380, 0.92 * text);
      c.save();
      c.globalAlpha = 1 - sm(4.1, 4.32, t);
      rise(t, 2.55, word.x, word.y, () => S.word(word.x, word.y, word.size, 1));
      c.globalAlpha = 1;
      const gone = 1 - sm(4.1, 4.32, t);
      S.tagline(word.x, word.y + 160, sm(2.86, 3.2, t) * gone);
      S.site(word.x, word.y + 262, tall ? 800 : 650, sm(3.02, 3.36, t) * gone);
      S.subtitle(word.x, word.y + 346, clip.subtitle, sm(3.16, 3.48, t) * gone);
      star(word.x - word.size * 0.29, word.y - 82, bell(t, 2.98, 0.11), 140);
      star(word.x + word.size * 0.3, word.y - 36, bell(t, 3.72, 0.12), 112);
      c.restore();
    }
    S.bloom(0.8 * (1 - sm(0.55, 0.95, dive)));
    const join = landed ? 1 : sm(0.9, 1, dive);
    if (join > 0) {
      c.save();
      c.globalAlpha = join;
      // `next` paints its cover with the same strength, so the last frame is exactly the first one of the video.
      if (join < 1) { const art = nextSheet(); c.drawImage(art, 0, 0, W, H); } else S.next();
      c.restore();
    }
    return S.screen;
  }
  let ready = null;
  function nextSheet() {
    if (ready) return ready;
    ready = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const keep = Object.assign(document.createElement("canvas"), { width: w, height: h });
    keep.getContext("2d").drawImage(S.screen, 0, 0);
    c.save();
    c.globalAlpha = 1;
    S.next();
    ready.getContext("2d").drawImage(S.screen, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(keep, 0, 0);
    c.restore();
    return ready;
  }

  const kills = (g.kills ?? []).map((q) => ({ from: place(q[0], q[1], q[2] + EYE), to: place(q[3], q[4], q[5] + 40), head: q[6] === 1, far: Math.hypot(q[0] - q[3], q[1] - q[4], q[2] - q[5]) / 39.37 }));
  const FIRST = 0.95, beat = kills.length > 1 ? Math.min(0.17, 1.05 / (kills.length - 1)) : 0, lit = (i) => FIRST + i * beat;
  function shots(t, power) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    kills.forEach(({ from, to, head: hit }, i) => {
      const u = out(lit(i), lit(i) + 0.16, t, 2), age = t - lit(i);
      if (u <= 0) return;
      const [ax, ay, a] = project(from), [bx, by, b] = project(to);
      if (!a || !b) return;
      const x = mix(ax, bx, u), y = mix(ay, by, u), fresh = Math.exp(-age * 4.5);
      for (const [width, ink, strength] of [[13, "#ff8a1e", 0.13], [5, "#ffb648", 0.34], [1.8, "#fff0c4", 0.9]]) {
        c.globalAlpha = power * strength * (0.5 + 0.9 * fresh);
        c.strokeStyle = ink;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(x, y);
        c.stroke();
      }
      glow(ax, ay, 15, 15, "#ffe2a0", power * 0.9);
      if (u > 0.98) {
        // Where the enemy stood: a ring, and a filled core for a headshot.
        const ring = 9 + 30 * (1 - Math.exp(-age * 9)) * fresh + 2;
        c.globalAlpha = power * (0.55 + 0.45 * fresh);
        c.strokeStyle = hit ? "#ffe39a" : "#d8b2ff";
        c.lineWidth = 2.6;
        c.beginPath();
        c.ellipse(bx, by, ring, ring, 0, 0, Math.PI * 2);
        c.stroke();
        if (hit) { c.fillStyle = "#fff3cf"; c.beginPath(); c.arc(bx, by, 4.2, 0, Math.PI * 2); c.fill(); }
        glow(bx, by, 60, 60, hit ? "#ffb84a" : "#a866ff", power * (0.25 + 0.75 * fresh));
      }
    });
    c.restore();
  }
  const figures = clip.stats?.kills > 0 ? [["kills", videoText.kills, clip.stats.kills], ["headshots", videoText.headshots, clip.stats.headshots], ["longest", videoText.longest, clip.stats.longest]].filter(([, , n]) => n > 0) : [];
  /** Real numbers of this video. They count up with the lines on the map. */
  function numbers(t, x, y, s, power) {
    if (!figures.length || power <= 0) return;
    const shown = kills.filter((_, i) => t >= lit(i) + 0.1), now = { kills: shown.length, headshots: shown.filter((q) => q.head).length, longest: Math.round(Math.max(0, ...shown.map((q) => q.far))) };
    if (t > lit(kills.length - 1) + 0.12) for (const [id, , n] of figures) now[id] = n;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.globalAlpha = clamp(power);
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    const gap = tall ? 330 : 400;
    figures.forEach(([id, label], i) => {
      const cx = (i - (figures.length - 1) / 2) * gap, last = id === "headshots" ? shown.findLastIndex((q) => q.head) : shown.length - 1;
      const kick = last >= 0 ? Math.exp(-Math.max(0, t - lit(last) - 0.1) * 9) : 0, text = now[id] + (id === "longest" ? " M" : "");
      c.save();
      c.translate(cx, 0);
      c.scale(1 + 0.1 * kick, 1 + 0.1 * kick);
      c.font = "132px TM, sans-serif";
      c.fillStyle = mixInk(kick);
      c.shadowColor = "#ff9d2c";
      c.shadowBlur = 16 + 26 * kick;
      c.fillText(text, 0, 0);
      c.restore();
      c.shadowColor = "#7b35ff";
      c.shadowBlur = 12;
      c.font = "40px TM, sans-serif";
      c.fillStyle = "#e9dcff";
      const widths = [...label].map((char) => c.measureText(char).width + 5), full = widths.reduce((a, b) => a + b, -5);
      let at = cx - full / 2;
      [...label].forEach((char, j) => { c.fillText(char, at + (widths[j] - 5) / 2, 60); at += widths[j]; });
      c.shadowBlur = 0;
    });
    c.restore();
  }
  const mixInk = (u) => "rgb(" + [255, mix(214, 246, u), mix(122, 214, u)].map(Math.round).join(",") + ")";

  const logo = tall ? { y: 420, d: 430 } : { y: 196, d: 322 }, name = tall ? { y: 770, size: 930 } : { y: 452, size: 840 };
  function sampleOutro(t) {
    clock.value = t;
    S.begin();
    const leave = clamp((t - 0.05) / 0.98), card = sm(2.3, 2.75, t), close = clamp((t - 4.3) / 0.62);
    head.value.copy(eye);
    heat.value = 0.9 * sm(0.1, 0.5, t) * (1 - sm(0.9, 1.5, t)) + 0.25;
    dark.value = mix(1, 0.66, card) * (1 - sm(0.25, 1, close));
    sink.value = into(0, 1, close, 1.4) * 1.1;
    pillar.value = sm(0.25, 0.6, t) * (1 - 0.6 * card);
    frame.real.value = 1 - sm(0.12, 0.6, leave);
    frame.shown.value = 1 - sm(0.84, 1, leave);
    pane.visible = frame.shown.value > 0.01;
    between(leave < 1 ? 1 - (1 - leave) ** 2.3 * (1 + 1.3 * leave) : 1, 0.3 * sm(0.5, 4.6, t));
    S.render(space);
    S.render(world, view);
    dust(t, sm(0.4, 1, t) * (1 - close));
    shots(t, (1 - 0.35 * card) * (1 - sm(0, 0.5, close)));
    if (figures.length) {
      // First large above the map, then a small line under the brand.
      const settle = sm(2.16, 2.72, t), top = tall ? 640 : 330, foot = tall ? 1256 : 866;
      shade(X, mix(top, foot, settle) - 24, tall ? 620 : 860, mix(230, 120, settle), 0.8 * sm(0.85, 1.15, t) * (1 - sm(0, 0.4, close)));
      numbers(t, X, mix(top, foot, settle), mix(1, tall ? 0.7 : 0.64, settle), sm(0.85, 1.1, t) * (1 - sm(0, 0.45, close)));
    }
    if (t > 2.24) {
      const gone = 1 - sm(0.1, 0.62, close);
      shade(X, tall ? 720 : 400, tall ? 760 : 980, tall ? 640 : 470, 0.9 * card * gone);
      glow(X, logo.y, logo.d * 0.95, logo.d * 0.75, "#8b36ff", 0.5 * card * gone);
      c.save();
      c.globalAlpha = gone;
      if (gone > 0) {
        c.save();
        rise(t, 2.3, X, logo.y, () => S.logo(X, logo.y, logo.d, clamp((t - 3.1) / 0.8)));
        rise(t, 2.44, X, name.y, () => S.word(X, name.y, name.size, 1));
        c.restore();
      }
      c.globalAlpha = 1;
      S.tagline(X, name.y + (tall ? 172 : 142), sm(2.76, 3.08, t) * gone);
      S.site(X, name.y + (tall ? 282 : 236), tall ? 800 : 640, sm(2.92, 3.24, t) * gone);
      c.restore();
      star(X + logo.d * 0.2, logo.y - logo.d * 0.27, bell(t, 3.52, 0.1), 120);
      star(X - 270, name.y - 72, bell(t, 3.02, 0.11), 130);
    }
    S.bloom(0.8 * sm(0.1, 0.5, leave) * (1 - sm(0.6, 1, close)));
    if (close > 0.55) { c.fillStyle = "rgba(0,0,0," + sm(0.55, 1, close) + ")"; c.fillRect(0, 0, W, H); }
    return S.screen;
  }
  return end
    ? S.shutter(sampleOutro, [[0.08, 0.95]], 4, 1 / 130)
    : S.shutter(sampleIntro, [[0.3, 2.95], [4.2, 4.86]], 4, 1 / 130);
}
