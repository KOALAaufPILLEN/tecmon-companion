// Title look "Hologramm": a projector builds TecMon and pictures of the scene out of light, then switches off.
import * as T from "./three.module.min.js";
import { loadBot } from "./intro.js";
import { NOISE, TAU, bell, clamp, into, mix, out, random, sm, snap, stage } from "./kit.js";

export const SECONDS = { intro: 5, outro: 5 };
const CARDS = 9;

export async function boot(w, h, clip, kind = "intro") {
  const S = await stage(w, h, kind), { tall, W, H, X, Y, c, gl, glow, star } = S, end = kind === "outro";
  const { bot, skin, clock, eyes, idle, blink, happy, wink, focus } = await loadBot(gl);
  const atlas = { value: S.texture(S.reel) }, still = { value: S.texture(S.still) }, mark = { value: S.texture(S.emblem) };
  const power = { value: 0 }, base = { value: -1.62 };

  // TecMon first as light, line by line, then as metal.
  const build = { value: -2 }, solid = { value: -2 }, ghost = { value: 1 };
  Object.assign(skin.uniforms, { build, solid, ghost });
  skin.vertexShader = skin.vertexShader.replace("void main(){", "varying vec3 O;void main(){O=position;");
  skin.fragmentShader = skin.fragmentShader
    .replace("void main(){", "varying vec3 O;uniform float build,solid,ghost;\n void main(){\n if(O.y>build)discard;")
    .replace("gl_FragColor=vec4(result,1.);", `
 float raw=smoothstep(solid-.02,solid+.05,O.y)*ghost;
 float scan=.55+.45*sin(gl_FragCoord.y*1.55+t*22.);
 float form=dot(result,vec3(.3,.55,.15));
 vec3 light=(vec3(.36,.13,1.)*(.16+rim*1.35)+vec3(1.,.72,.36)*form*.85+e*.9)*(.55+.45*scan);
 result=mix(result,light,raw);
 float seam=exp(-abs(O.y-build)*38.)*step(build,.72)+exp(-abs(O.y-solid)*30.)*step(solid,.72);
 result+=vec3(1.,.82,.5)*seam*1.5;
 gl_FragColor=vec4(result,mix(1.,clamp(.30+form*.9+rim*.7+seam,0.,1.),raw));`);
  skin.transparent = true;

  const world = new T.Scene(), view = new T.PerspectiveCamera(tall ? 50 : 34, W / H, 0.05, 80);
  const wide = tall ? 1.5 : 2.55;

  const floorShape = { t: clock, power, mark };
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShaderMaterial({
    uniforms: floorShape, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 q;uniform float t,power;uniform sampler2D mark;${NOISE}
void main(){
 float r=length(q),a=atan(q.y,q.x);
 vec2 g=abs(fract(q*1.1)-.5),w=fwidth(q*1.1);
 float grid=max(1.-smoothstep(0.,w.x*1.6,.5-g.x),1.-smoothstep(0.,w.y*1.6,.5-g.y));
 vec3 violet=vec3(.45,.16,1.),gold=vec3(1.,.66,.26);
 vec3 c=vec3(.020,.009,.046)+violet*.10*exp(-r*.34)*power;
 c+=violet*grid*(.30*exp(-r*.24)+.02)*(.3+.7*power);
 float wave=fract(t*.55);
 c+=violet*gauss((r-1.-wave*7.)*5.)*(1.-wave)*.55*power;
 // The projector itself.
 c+=gold*(gauss((r-1.02)*46.)*1.25+gauss((r-.86)*70.)*.6)*power;
 c+=violet*(gauss((r-1.18)*30.)*.95+gauss((r-.5)*60.)*.7)*power;
 float tick=smoothstep(.36,.42,abs(fract(a*36./6.2832+t*.35)-.5))*smoothstep(.03,.02,abs(r-1.29));
 c+=gold*tick*power*.95;
 float dash=step(.5,fract(a*5./6.2832-t*.23))*smoothstep(.022,.014,abs(r-1.45));
 c+=vec3(.8,.55,1.)*dash*power*.9;
 vec2 m=.5+vec2(q.x,-q.y)/1.66;
 if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.){vec4 e=texture2D(mark,m);c+=e.rgb*e.a*.34*power;}
 c+=(gold*.55+violet)*exp(-r*2.1)*.55*power;
 c*=.86+.14*noise(q*3.);
 float fade=smoothstep(15.,3.,r);
 gl_FragColor=vec4(c,fade);
}`,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -5;
  world.add(floor);

  const beam = new T.Mesh(new T.CylinderGeometry(wide * 0.98, 0.9, 3.6, 96, 1, true), new T.ShaderMaterial({
    uniforms: { t: clock, power }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, premultipliedAlpha: true,
    vertexShader: "varying vec2 q;varying vec3 n,v;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}",
    fragmentShader: `varying vec2 q;varying vec3 n,v;uniform float t,power;${NOISE}
void main(){
 float face=abs(dot(normalize(n),normalize(v)));
 // Closed around the cone, so no seam shows where the texture ends.
 vec2 o=vec2(cos(q.x*6.2832),sin(q.x*6.2832));
 float ray=pow(cloud(o*8.+t*.4),2.2),drift=cloud(o*2.6+vec2(t*.3,q.y*3.-t*.8));
 float k=pow(1.-q.y,1.35)*(.10+ray*1.05+drift*.22)*smoothstep(.04,.8,face)*1.3;
 gl_FragColor=vec4(mix(vec3(.42,.14,1.),vec3(1.,.62,.28),ray*.55+.12*q.y)*k*power*.62,0.);
}`,
  }));
  world.add(beam);

  // Curved panes on a ring. In the outro one of them starts as the full picture.
  const panes = [];
  const paneShape = new T.PlaneGeometry(1, 1, 32, 1);
  for (let i = 0; i < CARDS; i++) {
    const own = { index: { value: i }, k: { value: 0 }, real: { value: 0 }, bend: { value: 0 }, wipe: { value: 1 } };
    const mesh = new T.Mesh(paneShape, new T.ShaderMaterial({
      uniforms: { t: clock, atlas, still, ...own }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `varying vec2 q;uniform float bend;void main(){q=uv;vec3 p=position;
 float a=p.x*bend;if(bend>.001){p.z-=(1.-cos(a))/bend;p.x=sin(a)/bend;}gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 q;uniform sampler2D atlas,still;uniform float t,index,k,real,wipe;${NOISE}
void main(){
 vec2 uv=vec2(gl_FrontFacing?q.x:1.-q.x,1.-q.y);
 float n=mod(index*3.+floor(t*3.+index*.37),28.);
 float jump=(1.-real)*step(.93,noise(vec2(floor(uv.y*26.),floor(t*19.)+index*7.)))*.035;
 vec2 st=clamp(uv+vec2(jump,0.),.004,.996);
 vec3 a=index<.5?texture2D(still,st).rgb:texture2D(atlas,(vec2(mod(n,4.),floor(n/4.))+clamp(st,.01,.99))/vec2(4.,7.)).rgb;
 float l=dot(a,vec3(.26,.65,.09));
 vec3 holo=mix(vec3(.10,.035,.26),vec3(.86,.62,1.),l)+a*.62;
 holo*=.72+.28*sin(uv.y*210.-t*9.);
 vec3 c=mix(mix(holo,a*(.92+.2*sin(uv.y*210.-t*9.)),.42),a,real);
 vec2 e=min(uv,1.-uv)*vec2(16.,9.);float d=min(e.x,e.y);
 // Cut corner like every TecMon frame.
 float cut=max(uv.x*16.+uv.y*9.-1.1,0.);float cut2=max((1.-uv.x)*16.+(1.-uv.y)*9.-1.1,0.);
 float inside=min(d,min(cut,cut2)*.75);
 float line=1.-smoothstep(.05,.11,abs(inside-.09));
 c=mix(c,mix(vec3(.72,.45,1.),vec3(1.,.78,.36),.5+.5*sin(uv.x*5.+t*2.+index)),line*(1.-real));
 float shown=smoothstep(wipe,wipe-.02,1.-uv.y);
 c+=vec3(1.,.82,.5)*exp(-abs(1.-uv.y-wipe)*50.)*step(wipe,.999)*1.4;
 float alpha=mix(smoothstep(0.,.03,inside)*(.56+.26*l),1.,real)*k*shown;
 gl_FragColor=vec4(c,alpha);
}`,
    }));
    mesh.userData = own;
    mesh.renderOrder = 4;
    world.add(mesh);
    panes.push(mesh);
  }
  bot.renderOrder = 2;
  world.add(bot);

  const rand = random(end ? 881 : 3571);
  const motes = Array.from({ length: 260 }, () => [rand() * TAU, rand(), rand(), rand()]);
  const spot = new T.Vector3();
  const project = (x, y, z) => {
    spot.set(x, y, z).project(view);
    return [X * (1 + spot.x), Y * (1 - spot.y)];
  };
  function rising(t, k) {
    if (k <= 0) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const [a, u, v, s] of motes) {
      const life = (u + t * (0.16 + 0.24 * v)) % 1, r = 0.25 + s * wide * (0.45 + 0.6 * life), turn = a + t * 0.5 * (v - 0.3);
      const [x, y] = project(Math.cos(turn) * r, base.value + life * 3.5, Math.sin(turn) * r);
      c.globalAlpha = k * Math.sin(life * Math.PI) * (0.3 + 0.7 * v);
      c.fillStyle = s < 0.42 ? "#ffd479" : "#c994ff";
      const size = 1.4 + 3 * v;
      c.fillRect(x - size / 2, y - size * 1.6, size, size * 3.2);
    }
    c.restore();
  }
  /** Artwork appears like the figure: from bottom to top behind one bright line, with short jumps to the side. */
  function materialize(t, from, to, x, y, half, tallness, draw) {
    const u = clamp((t - from) / (to - from));
    if (u <= 0) return;
    if (u >= 1) return draw();
    const edge = y + tallness - 2 * tallness * u, strips = 14;
    for (let i = 0; i < strips; i++) {
      const top = y - tallness + (2 * tallness * i) / strips, bottom = top + (2 * tallness) / strips + 0.5;
      if (bottom < edge) continue;
      const wild = Math.sin(i * 12.99 + Math.floor(t * 30) * 78.2) * (1 - u) * 26;
      c.save();
      c.beginPath();
      c.rect(x - half * 1.3, Math.max(edge, top), half * 2.6, bottom - Math.max(edge, top));
      c.clip();
      c.translate(wild, 0);
      c.globalAlpha *= 0.55 + 0.45 * u;
      draw();
      c.restore();
    }
    glow(x, edge, half * 1.15, 9, "#ffdf9a", 0.95);
    glow(x, edge, half * 0.95, 70, "#8f3dff", 0.5);
  }
  /** Switched off like an old screen: the picture becomes a line, the line becomes a point. */
  function off(t, from) {
    if (t < from) return;
    const flat = into(from, from + 0.24, t, 2.4), slim = into(from + 0.21, from + 0.42, t, 1.8);
    const height = Math.max(0.004, 1 - flat), width = Math.max(0, 1 - slim) * (1 + 0.03 * flat);
    const art = S.freeze();
    S.next();
    if (width > 0.002) {
      c.save();
      c.translate(X, Y);
      c.scale(width, height);
      c.drawImage(art, -X, -Y, W, H);
      c.globalCompositeOperation = "lighter";
      c.fillStyle = "rgba(255,226,180," + 0.42 * flat * flat + ")";
      c.fillRect(-X, -Y, W, H);
      c.restore();
      const k = flat * (1 - slim * 0.4);
      glow(X, Y - Y * height, X * width * 1.05, 14, "#c27cff", k * 0.8);
      glow(X, Y + Y * height, X * width * 1.05, 14, "#c27cff", k * 0.8);
      glow(X, Y, X * width * 1.1, 34, "#a14bff", k * k);
    }
    star(X, Y, bell(t, from + 0.42, 0.05), 170);
  }

  const ring = (i, spin, r, y, tilt = 1) => {
    const a = (TAU * i) / CARDS + spin;
    // The ring leans towards the viewer: the front stays below the face, the back rises above the head.
    return [Math.sin(a) * r, y - Math.cos(a) * 0.62 * tilt + Math.sin(a * 2) * 0.06, Math.cos(a) * r, a];
  };
  function place(pane, x, y, z, turn, width, k) {
    pane.position.set(x, y, z);
    pane.rotation.set(0, turn, 0);
    pane.scale.set(width, (width * 9) / 16, width);
    pane.userData.k.value = k;
    pane.visible = k > 0.003;
  }

  function sampleIntro(t) {
    clock.value = t;
    S.begin();
    const gather = sm(1.72, 2.4, t), off2 = sm(2.05, 2.5, t);
    power.value = sm(0.08, 0.5, t) * (0.9 + 0.1 * Math.sin(t * 31) * (1 - sm(0.3, 0.9, t))) * mix(1, 0.72, gather);
    const orbit = 0.62 * (1 - out(0, 1.9, t, 2)) - 0.10;
    const dist = mix(tall ? 6.6 : 6.2, tall ? 6.9 : 6.35, gather);
    view.position.set(Math.sin(orbit) * dist, 0.55 - 0.25 * gather, Math.cos(orbit) * dist);
    // Landscape: TecMon moves to the left and leaves room for the title. Short: it moves up.
    const side = tall ? 0 : gather * 1.16, lift = tall ? gather * 0.62 : 0;
    view.lookAt(side, -0.12 - lift, 0);

    build.value = mix(-0.75, 0.8, sm(0.42, 1.02, t));
    solid.value = mix(-0.8, 0.85, sm(1.08, 1.62, t));
    const hop = bell(t, 1.8, 0.16);
    bot.position.set(0, -0.12 + 0.05 * Math.sin(t * 3.4) + 0.1 * hop, 0);
    bot.rotation.set(0.05 - 0.12 * hop, mix(-2.6, 0, out(0.42, 1.55, t, 2.2)) + (tall ? 0 : 0.34 * gather) + 0.05 * Math.sin(t * 2.2), 0.05 * Math.sin(t * 2.6));
    bot.scale.setScalar(mix(1.24, tall ? 1.12 : 1.18, gather));
    eyes.value = t < 1.3 ? idle : t < 1.4 ? blink : t < 1.72 ? happy : t < 2.55 ? focus : t < 3.3 ? idle : t < 3.42 ? blink : t < 3.95 ? wink : idle;
    skin.uniforms.energy.value = 1 + 0.9 * bell(t, 1.62, 0.12) + 0.5 * bell(t, 2.62, 0.1);
    panes.forEach((pane, i) => {
      const show = sm(0.72 + i * 0.05, 1.0 + i * 0.05, t), away = into(1.95 + i * 0.02, 2.55 + i * 0.02, t, 2);
      const [x, y, z, a] = ring(i, -t * 0.62 - 2.3 * into(1.55, 2.6, t, 2) + 0.35, wide * (0.72 + 0.28 * out(0.7, 1.3, t)) * (1 + away * 1.6), 0.06 + away * 0.9, 1 - away);
      pane.userData.bend.value = 1.05;
      pane.userData.wipe.value = mix(0, 1.05, sm(0.72 + i * 0.05, 1.1 + i * 0.05, t));
      place(pane, x, y, z, a, tall ? 0.98 : 1.42, show * (1 - sm(0.45, 1, away)));
    });
    S.render(space);
    S.render(world, view);
    rising(t, sm(0.3, 0.8, t) * (1 - 0.45 * off2));

    const cx = tall ? X : 1258, cy = tall ? 1310 : 470, wide2 = tall ? 930 : 900;
    if (t > 2.3) {
      glow(cx, cy, wide2 * 0.7, 230, "#7c2dff", 0.34 * sm(2.35, 2.8, t));
      materialize(t, 2.38, 2.86, cx, cy, wide2 / 2, 150, () => S.word(cx, cy, wide2, 1));
      S.tagline(cx, cy + 158, sm(2.8, 3.14, t));
      S.site(cx, cy + 256, tall ? 790 : 600, sm(2.98, 3.32, t));
      S.subtitle(cx, cy + 340, clip.subtitle, sm(3.12, 3.45, t));
      star(cx - wide2 * 0.29, cy - 78, bell(t, 3.02, 0.11), 140);
      star(cx + wide2 * 0.3, cy - 34, bell(t, 3.86, 0.12), 112);
    }
    S.bloom(0.8);
    off(t, 4.5);
    return S.screen;
  }

  const ly = tall ? 690 : 318, diameter = tall ? 640 : 474, wy = tall ? 1160 : 688;
  function sampleOutro(t) {
    clock.value = t;
    S.begin();
    const shrink = sm(0.06, 0.78, t), join = sm(0.62, 1.2, t), fall = into(1.42, 2.1, t, 2);
    power.value = sm(0.25, 0.7, t) * (1 - 0.5 * sm(2.25, 2.8, t));
    // The camera starts straight in front of the last frame, so the cut from the video is invisible.
    const dist = tall ? 6.8 : 6.3, up = sm(0.1, 1.1, t);
    view.position.set(0, 0.5 * up, dist);
    view.lookAt(0, -0.12 * up + (tall ? 0.8 : 0.48) * sm(1.6, 2.3, t), 0);
    build.value = Math.min(mix(-0.75, 0.8, sm(0.66, 1.08, t)), mix(0.8, -0.75, sm(1.72, 2.12, t)));
    solid.value = Math.min(mix(-0.8, 0.85, sm(1.0, 1.3, t)), mix(0.85, -0.8, sm(1.62, 1.8, t)));
    bot.position.set(0, -0.12 + 0.05 * Math.sin(t * 3.4), 0);
    bot.rotation.set(0.04, mix(1.9, 0, out(0.66, 1.4, t, 2.2)), 0.12 * Math.sin(t * 7) * bell(t, 1.5, 0.22));
    bot.scale.setScalar(1.2);
    bot.visible = build.value > -0.7;
    eyes.value = t < 1.2 ? idle : t < 1.28 ? blink : t < 1.52 ? happy : t < 1.68 ? wink : focus;
    skin.uniforms.energy.value = 1 + 0.6 * bell(t, 1.4, 0.15);
    const reach = Math.tan(((view.fov / 2) * Math.PI) / 180);
    panes.forEach((pane, i) => {
      const front = i === 0, spin = -2.6 * into(0.8, 2.1, t, 1.6) - 0.35 * join, r = wide * (1 - 0.86 * fall);
      const [x, y, z, a] = ring(i, spin, r, mix(0.06, base.value + 0.15, fall), shrink * (1 - fall));
      const small = (tall ? 0.98 : 1.42) * (1 - 0.8 * fall), gone = 1 - sm(0.82, 1, fall);
      pane.userData.bend.value = 1.05 * (front ? shrink : 1);
      pane.userData.real.value = front ? 1 - sm(0.1, 0.62, t) : 0;
      pane.userData.wipe.value = front ? 1.05 : mix(0, 1.05, sm(0.66 + i * 0.04, 0.98 + i * 0.04, t));
      if (front) {
        // At first exactly as large as the screen.
        const full = tall ? (2 * reach * (dist - r) * 16) / 9 : 2 * reach * (dist - r) * (W / H);
        place(pane, x, mix(0, y, shrink), z, a, mix(full * 1.004, small, shrink), gone);
      } else place(pane, x, y, z, a, small, sm(0.66 + i * 0.04, 0.9 + i * 0.04, t) * gone);
    });
    S.render(space);
    S.render(world, view);
    rising(t, sm(0.6, 1, t) * (1 - 0.5 * sm(2.4, 3, t)));
    const pulse = bell(t, 2.12, 0.09), [px, py] = project(0, base.value + 0.1, 0);
    glow(px, py, 720, 150, "#ffd07a", pulse * 0.75);
    glow(px, py, 1500, 26, "#ffe4a3", pulse * 0.9);
    if (t > 2.02) {
      const k = sm(2.02, 2.3, t);
      glow(X, ly, diameter * 0.95, diameter * 0.75, "#8b36ff", 0.55 * k);
      materialize(t, 2.06, 2.58, X, ly, diameter * 0.52, diameter * 0.52, () => S.logo(X, ly, diameter, clamp((t - 3.1) / 0.8)));
      glow(X, wy, 640, 200, "#070314", 0.5 * k);
      materialize(t, 2.36, 2.8, X, wy, 455, 150, () => S.word(X, wy, tall ? 940 : 905, 1));
      S.tagline(X, wy + (tall ? 178 : 150), sm(2.72, 3.04, t));
      S.site(X, wy + (tall ? 290 : 246), tall ? 800 : 690, sm(2.88, 3.2, t));
      star(X + diameter * 0.2, ly - diameter * 0.27, bell(t, 3.52, 0.1), 130);
      star(X - 270, wy - 72, bell(t, 2.98, 0.11), 140);
    }
    S.bloom(0.8 * shrink);
    off(t, 4.4);
    return S.screen;
  }
  const space = S.backdrop({ t: clock, power }, `
uniform float t,power;
void main(){
 vec2 q=p/600.;float n=cloud(q*1.2+vec2(t*.05,-t*.03)),m=cloud(q*2.6+vec2(n,-t*.07));
 vec3 c=vec3(.016,.007,.038)+vec3(.40,.13,.92)*m*n*gauss(length(q*vec2(.7,1.))*.95)*(.3+.7*power);
 c+=vec3(1.,.55,.2)*.10*power*pow(n,2.)*gauss((q.y+.5)*1.7);
 c*=1.-.55*smoothstep(.5,1.4,length(p/size*2.));
 c+=(rand(gl_FragCoord.xy+floor(t*30.))-.5)*.02;
 gl_FragColor=vec4(c,1.);
}`);
  base.value = -1.36;
  floor.position.y = base.value;
  beam.position.y = base.value + 1.8;
  return end
    ? S.shutter(sampleOutro, [[0.1, 0.75], [1.5, 2.1], [4.4, 4.85]])
    : S.shutter(sampleIntro, [[0.42, 0.9], [1.75, 2.55], [4.5, 4.95]]);
}
