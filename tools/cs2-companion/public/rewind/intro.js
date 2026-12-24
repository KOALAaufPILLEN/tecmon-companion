import { letters, loadWordmark, address } from "./word.js";
import { videoText } from "./video-text.js";
import * as T from "./three.module.min.js";
const PI = Math.PI,
  TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
  mix = (a, b, x) => a + (b - a) * x;
const sm = (a, b, t) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const bell = (t, a, width) => Math.exp(-((t - a) ** 2) / (width * width));
function canvas(w, h) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function gradient(c, x, y, rx, ry, colors) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  let g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [i, v] of colors.entries()) g.addColorStop(i / (colors.length - 1), v);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
export async function loadBot(gl) {
  const load = async (file) => {
    const tex = await new T.TextureLoader().loadAsync("./assets/" + file);
    tex.flipY = false;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return tex;
  };
  const [diff, em, idle, blink, happy, wink, focus, buffer, font] = await Promise.all([
    ...[
      "diffuse.webp",
      "emissive.webp",
      "face-idle.webp",
      "face-blink.webp",
      "face-happy.webp",
      "face-wink.webp",
      "face-focus.webp",
    ].map(load),
    fetch("assets/mesh.bin").then((r) => r.arrayBuffer()),
    new FontFace("TM", "url(assets/font.ttf)").load(),
  ]);
  document.fonts.add(font);
  const geo = new T.BufferGeometry(),
    nb = new Uint32Array(buffer, 4, 2);
  const buf = new T.InterleavedBuffer(new Float32Array(buffer, 12, nb[0] * 10), 10);
  for (const [a, count, offset] of [
    ["position", 3, 0],
    ["normal", 3, 3],
    ["uv", 2, 6],
    ["metal", 2, 8],
  ])
    geo.setAttribute(a, new T.InterleavedBufferAttribute(buf, count, offset));
  geo.setIndex(new T.BufferAttribute(new Uint32Array(buffer, 12 + nb[0] * 40, nb[1]), 1));
  geo.translate(0, -0.638, 0);
  const clock = { value: 0 },
    eyes = { value: idle },
    skin = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        albedo: { value: diff },
        emission: { value: em },
        faces: eyes,
        t: clock,
        energy: { value: 1 },
      },
      vertexShader: `
 attribute vec2 metal;varying vec3 N,P;varying vec2 uv0,mr;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);P=p.xyz;N=normalMatrix*normal;uv0=uv;mr=metal;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `
 uniform sampler2D albedo,emission,faces;uniform float t,energy;
 varying vec3 N,P;varying vec2 uv0,mr;
 float sq(float x){return x*x;}
 float beam(vec3 ray,vec3 axis,float w,float h){
 vec3 b=normalize(axis),r=normalize(cross(b,vec3(0.,1.,0.))),u=cross(b,r);
 return max(0.,dot(ray,b))*exp(-sq(dot(ray,r)/w)-sq(dot(ray,u)/h));}
 void main(){
 vec3 n=normalize(N),v=normalize(-P);if(dot(n,v)<0.)n=-n;
 vec3 r=reflect(-v,n);
 vec3 a=texture2D(albedo,uv0).rgb;
 vec3 e=texture2D(emission,uv0).rgb;
 vec2 f=(uv0*1024.-vec2(335.,452.))/vec2(170.,281.);
 if(f.x>=.0&&f.x<1.&&f.y>=0.&&f.y<1.){
 vec2 st=clamp(f,vec2(.022),vec2(.978));
 float inner=smoothstep(.0,.035,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
 a=mix(a,texture2D(faces,vec2(st.x*.5,st.y)).rgb,inner);
 e=mix(e,texture2D(faces,vec2(.5+st.x*.5,st.y)).rgb,inner);
 }
 float gold=smoothstep(.03,.25,a.r-a.b);
 float glass=1.-smoothstep(.067,.185,a.r);
 float bright=clamp((a.r+a.g+a.b)*.7,.0,1.);
 float rim=pow(1.-clamp(dot(n,v),.0,1.),2.);
 float key=max(0.,dot(n,normalize(vec3(-.6,.7,.75)))),fill=max(.0,dot(n,normalize(vec3(.4,.1,.6))));
 float gloss=1.-mr.x;
 vec3 base=a*(.38+.53*key+.12*fill);
 vec3 spec=vec3(1.,.87,.74)*beam(r,vec3(-.66,.86,.54),.62,.135)
 +vec3(.69,.46,1.)*beam(r,vec3(1.,.15,-.15),.19,.8)
 +vec3(1.,.73,.26)*beam(r,vec3(-.65,.24,-.58),.125,.78)
 +vec3(.79,.80,1.)*beam(r,vec3(.15,1.,-.33),.75,.22)
 +vec3(.9,.53,1.)*beam(r,vec3(.34,-.6,.15),.8,.12)*.35;
 float slide=sin(t*3.1-1.6);
 spec+=vec3(1.,.77,.4)*beam(r,vec3(slide*2.,.22,.55),.09,.72)*.67;
 vec3 edge=mix(vec3(1.,.63,.18),vec3(.73,.33,1.),smoothstep(-.26,.36,n.x));
 vec3 result=base+spec*(.16+.39*gold+.26*rim)*mix(vec3(1.),vec3(1.,.82,.52),gold);
 result+=edge*rim*(.44+.38*gold)+pow(abs(n.y),5.)*vec3(.11,.055,.18);
 result+=vec3(.4,.07,.85)*max(.0,-n.y)*(.19+.28*rim);
 result+=e*energy*.72;
 result=mix(result,vec3(.73)+.266*(1.-exp(-max(vec3(0.),result-.73)*3.76)),step(vec3(.73),result));
 result+=vec3(.48,.04,.68)*glass*.13*exp(-abs(P.y+.09)*7.);
 gl_FragColor=vec4(result,1.);
 }`,
    });
  const bot = new T.Mesh(geo, skin);
  return { bot, skin, clock, eyes, load, idle, blink, happy, wink, focus };
}
export async function boot(w, h, clip, kind = "intro") {
  const portrait = h > w,
    sw = portrait ? 1080 : 1920,
    sh = portrait ? 1920 : 1080;
  const first = new Image();
  if (portrait) {
    first.src = "assets/start.jpg";
    await first.decode();
  }
  const dest = canvas(w, h),
    c = dest.getContext("2d", { alpha: false });
  document.body.appendChild(dest);
  const gl = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  gl.setSize(w, h, false);
  gl.setClearColor(0, 0);

  const cam = new T.PerspectiveCamera(portrait ? 47 : 36, sw / sh, 0.02, 60),
    scene = new T.Scene();
  cam.position.set(0, 0, 3.8);
  const { bot, skin, clock, eyes, load, idle, blink, happy, wink, focus } = await loadBot(gl);
  const hover = new T.Group();
  hover.add(bot);
  scene.add(hover);
  const project = (obj, x, y, z) => {
    let v = new T.Vector3(x, y, z);
    obj.localToWorld(v);
    v.project(cam);
    return [sw * 0.5 * (1 + v.x), sh * 0.5 * (1 - v.y)];
  };
  const reel = await load("spool.jpg"),
    freeze = await load("example.jpg");
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { t: clock },
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 V;void main(){V=position.xy;gl_Position=vec4(V,.999,1.);}`,
      fragmentShader: `
  varying vec2 V;uniform float t;
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  float fb(vec2 p){return .47*ns(p)+.29*ns(p*2.15)+.15*ns(p*4.12)+.07*ns(p*8.46);}
  float stripe(float d,float w){return exp(-abs(d)/w);}
  void main(){
    vec2 p=V*${portrait ? "vec2(.891,1.584)" : "vec2(1.7778,1.)"};
    float pop=exp(-abs(t-2.824)*12.);
    float pull=smoothstep(.15,.98,t),hand=smoothstep(1.86,2.77,t);
    float tilt=mix(.155,-.145,hand)+sin(t*3.)*.03;
    vec2 q=vec2(p.x,p.y-tilt*p.x);
    vec3 purple=vec3(.51,.21,1.);
    vec3 gold=vec3(.98,.58,.21);
    float r=length(p-${portrait ? "vec2(0.,.308)" : "vec2(-.875,.0)"});
    vec2 drift=q*3.+vec2(.73*t,-.34*t);
    float n=fb(drift), haze=fb(drift*.47+n*.29);
    vec3 fog=vec3(.031,.023,.062)+purple*pow(haze,.93)*.115;
    fog+=mix(vec3(.33,.25,.83),vec3(.14,.08,.28),n)*haze*haze*.73;
    float speed=.8*t+.38*pull+1.6*hand;
    float grid=q.y*13.+speed*.02;
    fog+=purple*.07*stripe(fract(grid)-.5,.015);
    fog+=vec3(.38,.15,.61)*.1*stripe(fract(q.x*13.+speed*.2)-.5,.019);
    fog+=vec3(.34,.14,.67)*pow(haze+.14,2.)*.19*stripe(q.y,.6);
    float band=fb(vec2(q.x*.62+speed,q.y*45.));
    float glow=.9+.1*sin(t*4.2);
    for(int i=0;i<5;i++){
      float k=float(i);
      float side=mod(k,2.)*2.-1.;
      float z=sin(k*3.)*.15+.31+(.09+.2*hand)*k;
      float u=q.y-side*z;
      float g=pow(.5+.5*cos(q.x*2.+speed*(.96+.26*k)+k*5.),2.);
      vec3 neon=mix(purple,gold,step(.6,mod(k,2.)));
      fog+=neon*g*(stripe(u,.0025)*.49+stripe(u,.05)*.16+stripe(u,.2)*.14);
    }
    fog+=vec3(.71,.34,1.)*pow(band,5.)*stripe(q.y,.45)*(.56+.15*sin(speed));
    fog+=gold*.25*pow(n,2.)*stripe(r-.63,.48)*hand;
    float spl=exp(-abs(.55-2.*(t-2.83)-r)*18.)*pop;
    fog+=gold*.68*spl+gold*.34*pop*stripe(r,1.);
    fog*=1.-.44*smoothstep(.6,2.,length(p));
    fog+=(hash(gl_FragCoord.xy+floor(t*24.))-.5)*.024;
    gl_FragColor=vec4(fog,1.);
  }`,
    }),
  );
  screen.frustumCulled = false;
  screen.renderOrder = -10;
  scene.add(screen);
  // Each strip is a tessellated ribbon. Its left and right halves peel away at different depths.
  const stock = new T.PlaneGeometry(2, 2, 196, 16);
  const film = [];
  for (const id of [-2, -1, 1, 2]) {
    const u = { t: clock, id: { value: id }, atlas: { value: reel }, hero: { value: freeze } };
    const card = new T.Mesh(
      stock,
      new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexShader: `
    varying vec2 st;varying float depth;
    uniform float t,id;
    void main(){
    float back=smoothstep(.19,1.12,t),peel=smoothstep(1.81,2.69,t);
    float move=smoothstep(.25,1.05,t);
    float dir=sign(id);
    float fold=peel*peel;
    float part=abs(id);
    float axis=position.x;
    vec3 p;
    if(part<1.5){
      float a=3.15*(axis+1.);
      float phi=a*(.105+back*.105)+peel*1.52;
      float x=(cos(phi*.53)*a+fold*4.6)*dir;
      float y=.87*position.y;
      float twist=peel*dir*(a*.22+.15);
      float z=sin(phi)*a*.31;
      z+=peel*.83+fold*.61;
      p=vec3(x,y*cos(twist)-sin(twist)*.26,z+y*sin(twist));
      p.y+=dir*(.12*a*back+.87*fold);
      p.z-=.16*back*dir*a;
      p*=1.43-.72*back-.14*peel;
      p.x+=${portrait ? ".0" : ".6"}*back-.44*peel;
      p.y+=${portrait ? ".58" : ".056"}*back;
      st=vec2(a*dir*.395,position.y);
    }else{
      float q=axis*5.2;
      float angle=q*.25+dir*.06+peel*.15;
      p=vec3(sin(angle)*3.88,
        dir*(${portrait ? "2.26-.126*back-.33*peel" : "2.15-.445*back-.258*peel"}+.051*cos(q*2.+t))+.335*position.y-.118*q,
        -1.42+1.68*(1.-cos(angle)));
      st=vec2(q*.94,position.y);
    }
    depth=p.z;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
        fragmentShader: `
    varying vec2 st;varying float depth;
    uniform float t,id;
    uniform sampler2D atlas,hero;
    float box(vec2 p,vec2 s,float r){vec2 d=abs(p)-(s-r);return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
    float beam(float x,float w){return exp(-abs(x)/w);}
    void main(){
      bool mainStrip=abs(id)<1.5;
      float back=smoothstep(.19,1.12,t);
      float peel=smoothstep(1.81,2.69,t);
      float roll=smoothstep(.23,1.023,t);
      float u=st.x+(mainStrip?(roll-1.)*3.-.46*peel:sign(id)*(.48-t*.143-.37*roll-.82*peel));
      float cell=floor(u+.5);
      float y=abs(st.y);
      vec2 uv=vec2(fract(u+.5),.5-st.y*.639);
      float idx=mod(23.+(mainStrip?-cell:cell*4.+id*3.),28.);
      vec2 tex=(vec2(mod(idx,4.),floor(idx/4.))+clamp(uv,.012,.988))/vec2(4.,7.);
      tex=(vec2(mod(idx,4.),floor(idx/4.))+.5+(clamp(uv,.0,1.)-.5)*.816)/vec2(4.,7.);
      vec3 a=texture2D(atlas,tex).rgb;
      if(mainStrip&&abs(cell)<.1)a=texture2D(hero,.5+(uv-.5)*.833).rgb;
      float b=dot(a,vec3(.26,.65,.09));
      vec3 duotone=mix(vec3(.032,.022,.097),vec3(.43,.26,.81),smoothstep(.15,.92,b));
      duotone+=vec3(.44,.55,.31)*smoothstep(.62,1.,b)*smoothstep(.6,1.,b);
      float vivid=mainStrip ? (cell==0.?.86:.22):.08;
      vec3 c=mix(duotone,a,vivid);
      float edge=abs(uv.x-.5);
      c*=1.-.25*pow(edge*2.,3.);
      c*=.98+.022*sin(uv.y*997.);
      vec3 gold=vec3(1.,.693,.26);
      vec3 violet=vec3(.64,.31,1.);
      float gleam=pow(.5+.5*cos(st.x*4.+t*2.7),2.);
      vec3 trim=mix(violet,gold,.19+.64*gleam);
      float mask=max(y-.794,(edge-.489)*2.);
      c=mix(c,vec3(.048,.026,.087)+trim*gleam*.089,smoothstep(-.003,.003,mask));
      c+=trim*(.4*beam(mask,.004)+.12*beam(mask,.035));
      float holes=box(vec2(fract(u*18.)-.5,(y-.888)*6.76),vec2(.26,.293),.063);
      vec3 gate=trim*(.21+gleam*.7)+vec3(.033,.016,.085);
      c=mix(c,gate,1.-smoothstep(-.02,.04,holes));
      c+=trim*(.84*beam(y-.985,.01)+.59*beam(y-.825,.004));
      float scan=st.x-1.36+.7*t;
      c+=vec3(.69,.53,.9)*(.23*beam(scan,.122)+.26*beam(scan,.019));
      if(mainStrip)c*=1.-.12*back;
      else c*=.57+.12*gleam;
      gl_FragColor=vec4(c,1.);
    }`,
      }),
    );
    card.frustumCulled = false;
    card.renderOrder = -6;
    scene.add(card);
    film.push(card);
  }
  // The original, transparent TecMon artwork. Keep it planar through the complete reveal.
  await loadWordmark((name) => "assets/" + name);
  const emblem = new Image();
  emblem.src = "assets/logo.webp";
  await emblem.decode();
  const emblemLayer = canvas(1100, 1100),
    ec = emblemLayer.getContext("2d");
  ec.imageSmoothingQuality = "high";
  function drawEmblem(t, impact) {
    if (t < (portrait ? 2.54 : 2.355)) return;
    const z = sm(portrait ? 2.535 : 2.355, 2.85, t);
    const x = portrait ? 540 : 477 + 259 * (1 - z),
      y = portrait ? 748 + 179 * (1 - z) : 536 + 24 * (1 - z);
    const d = (portrait ? 642 : 468) * (0.083 + 0.917 * z + 0.086 * impact);
    c.save();
    c.globalAlpha = portrait ? sm(2.54, 2.705, t) : sm(2.355, 2.6, t);
    if (t >= 3.25 && t < 3.86) {
      ec.clearRect(0, 0, 1100, 1100);
      ec.drawImage(emblem, 0, 0, 1100, 1100);
      ec.globalCompositeOperation = "source-atop";
      let u = (t - 3.25) * 2640 - 230;
      const g = ec.createLinearGradient(u - 162, 0, u + 182, 121);
      g.addColorStop(0, "#ffdf8200");
      g.addColorStop(0.48, "#ffefbb26");
      g.addColorStop(0.62, "#fff9e289");
      g.addColorStop(1, "#fff3df00");
      ec.fillStyle = g;
      ec.fillRect(0, 0, 1100, 1100);
      ec.globalCompositeOperation = "source-over";
      c.drawImage(emblemLayer, x - d / 2, y - d / 2, d, d);
    } else c.drawImage(emblem, x - d / 2, y - d / 2, d, d);
    c.restore();
  }

  let seed = 12719;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pts = Array.from({ length: 680 }, (_, i) => ({
    a: rnd() * TAU,
    r: rnd() ** 0.59,
    depth: rnd(),
    inten: rnd(),
    spin: (rnd() - 0.5) * 0.8,
    vy: rnd() * 83,
    k: i % 2,
  }));
  const glow = canvas(sw / 4, sh / 4),
    gc = glow.getContext("2d");
  function sparkles(t, pulse, x0, y0) {
    const age = Math.max(0, t - 2.805),
      fly = sm(0.3, 0.96, t),
      burst = sm(0, 0.35, age),
      fast = bell(t, 0.68, 0.25) + bell(t, 2.73, 0.125);
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const [i, p] of pts.entries()) {
      const isFlying = i > 239;
      if (isFlying && !age) continue;
      const near = p.depth ** 4;
      let a = p.a + (isFlying ? Math.sin(p.a * 3) * 0.07 * age : p.spin * (t * 0.26 + fly * 0.32));
      const radius = isFlying
        ? 156 + p.r * 1350 * (1 - Math.exp(-age * (1.9 + near)))
        : 166 + 1100 * p.r * (1 - 0.41 * near * fly);
      const cx = Math.cos(a),
        cy = Math.sin(a);
      let x = x0 + radius * cx,
        y =
          y0 +
          radius * cy * (isFlying ? 0.9 : 0.73) +
          (isFlying ? age * age * (30 + p.vy) : Math.sin(t + p.a * 4) * p.vy);
      if (x < -45 || x > sw + 45 || y < -40 || y > sh + 40) continue;
      let opacity =
        (0.21 + 0.53 * p.inten) *
        (0.6 + 0.4 * Math.sin(p.a * 21 + t * 6)) *
        (isFlying ? 1.8 * sm(0, 0.032, age) * (1 - sm(0.33, 1.68, age)) : 0.86);
      if (opacity < 0.012) continue;
      c.globalAlpha = clamp(opacity);
      c.fillStyle = c.strokeStyle = p.k ? "#ffc25a" : "#c89aff";
      const len = isFlying ? 1 + 145 * p.r * Math.exp(-age * 5) : 1 + fast * 110 * near;
      const size = 0.6 + 1.6 * near + 0.45 * p.inten;
      if (len > 2) {
        c.lineWidth = size;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - cx * len, y - cy * len);
        c.stroke();
      } else {
        c.beginPath();
        c.arc(x, y, size, 0, TAU);
        c.fill();
      }
      if (near > 0.89 || p.inten > 0.96) {
        c.globalAlpha *= 0.28;
        gradient(c, x, y, 7 + 8 * near, 7 + 8 * near, [p.k ? "#ffae43" : "#b179f4", "transparent"]);
      }
    }
    c.restore();
  }
  function flare(x, y, k, width, col = "#ffe39c") {
    if (k < 0.005) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = clamp(k);
    gradient(c, x, y, width, 4, [col, "#f4985909", "transparent"]);
    gradient(c, x, y, width * 0.46, 1.33, [col, "#f6d79a99", "transparent"]);
    gradient(c, x, y, width * 0.17, width * 0.16, [col, "#ec922631", "transparent"]);
    gradient(c, x, y, 18, 18, ["white", col, "#fbebc000"]);
    c.restore();
  }
  function transport(t) {
    const move = sm(0.25, 1.023, t),
      pull = sm(0.19, 1.12, t),
      lock = sm(0.975, 1.065, t);
    const x = portrait ? 540 + pull * 177 : 960 + pull * 258,
      y = portrait ? 960 - pull * 326 : 540 - pull * 23;
    const ready = 1 - sm(1.796, 2.104, t);
    if (!ready) return;
    const rr = 1 - 0.27 * pull + 0.1 * bell(t, 1.034, 0.036);
    c.save();
    c.translate(x, y);
    c.scale(rr, rr);
    c.globalAlpha = sm(0.034, 0.32, t) * ready;
    c.shadowBlur = 41;
    c.shadowColor = "#1c022889";
    c.fillStyle = "#0a041acb";
    c.strokeStyle = "#fff0b0";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 90, 0, TAU);
    c.fill();
    c.stroke();
    c.shadowColor = "transparent";
    c.lineWidth = 6;
    c.lineCap = "butt";
    c.strokeStyle = "#ffbf4c";
    c.beginPath();
    c.arc(0, 0, 100, -0.25 * TAU - TAU * (0.05 + 0.947 * move), -0.25 * TAU);
    c.stroke();
    c.fillStyle = "#ffe096";
    c.save();
    c.scale(1 - lock, 1);
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      c.moveTo(-60 + i * 51, 0);
      c.lineTo(-2 + i * 51, 40);
      c.lineTo(-2 + i * 51, -40);
      c.closePath();
      c.fill();
    }
    c.restore();
    c.save();
    c.scale(lock, 1);
    c.fillRect(-34, -37, 23, 74);
    c.fillRect(11, -37, 23, 74);
    c.restore();
    c.font = "26px TM";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.letterSpacing = "3px";
    const rate = clip.fps;
    const stop = Math.round(clip.focus * rate),
      lead = Math.max(0, Math.min(Math.floor(0.79 * rate), Math.round(clip.duration * rate) - 1 - stop));
    const kf = stop + Math.floor(lead * (1 - move));
    const tc = [
      Math.floor(kf / (3600 * rate)),
      Math.floor(kf / (60 * rate)) % 60,
      Math.floor(kf / rate) % 60,
      kf % rate,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    c.fillStyle = "#0d081beb";
    c.fillRect(-97, 126, 194, 44);
    c.fillStyle = "#fff2cf";
    c.fillText(tc, 1, 147);
    c.restore();
    const q = sm(1.065, 1.285, t) * (1 - sm(1.8, 2.035, t));
    if (q > 0) {
      const [u, v] = project(hover, 0.395, -0.008, 0.468);
      c.save();
      c.globalAlpha = q;
      c.globalCompositeOperation = "lighter";
      let g = c.createLinearGradient(u, v, x, y);
      g.addColorStop(0, "#ec99ff9e");
      g.addColorStop(0.85, "#a843ff15");
      g.addColorStop(1, "#e997ff22");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(u, v);
      c.lineTo(x - 25, y - 78);
      c.lineTo(x - 22, y + 76);
      c.fill();
      for (let i = 0; i < 6; i++) {
        c.strokeStyle = i === 3 ? "#ffdbff9a" : "#ba51ff67";
        c.lineWidth = i === 3 ? 3 : 1.75;
        c.beginPath();
        c.moveTo(u, v);
        c.lineTo(x - 67, y - 49 + i * 19);
        c.stroke();
      }
      c.restore();
      flare(u, v, q * 0.7, 455, "#f0abff");
      flare(x - 67, y, q * 0.44, 235, "#d591ff");
    }
  }
  function endTitle(t, alpha) {
    const at = sm(2.788, 3.193, t);
    if (!at) return;
    const cx = portrait ? 540 : 1226,
      cy = portrait ? 1193 : 479,
      s = (portrait ? 1.014 : 1.027) + 0.286 * (1 - at) - 0.023 * sm(3.12, 4.59, t);
    c.save();
    c.translate(cx + 82 * (1 - at), cy);
    c.transform(s, 0, 0, s, 0, 0);
    c.globalAlpha = at * alpha;
    c.save();
    c.beginPath();
    c.rect(-498, -125, 1005 * sm(2.768, 3.275, t), 265);
    c.clip();
    letters(c, 0, -16, 904);
    c.restore();
    const in2 = sm(3.038, 3.401, t);
    c.globalAlpha *= in2;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#f3ecff";
    c.font = "51px TM";
    c.shadowColor = "#5224c3";
    c.shadowBlur = 10;
    const sub = "HIGHLIGHTS";
    for (let i = 0; i < sub.length; i++) c.fillText(sub[i], (i - 4.5) * (29 + 19 * in2), 133);
    c.shadowBlur = 0;
    for (const sign of [-1, 1]) {
      const g = c.createLinearGradient(sign * 274, 0, sign * 454, 0);
      g.addColorStop(0, "#ecd5ff");
      g.addColorStop(0.24, "#b384ff");
      g.addColorStop(1, "#773cff00");
      c.fillStyle = g;
      c.fillRect(sign * 274, 133, sign * 197, 3);
      c.fillStyle = "#ffcc57";
      c.save();
      c.translate(sign * 254, 134);
      c.rotate(0.7854);
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
    c.globalAlpha *= sm(3.21, 3.54, t);
    address(c, 0, 211, portrait ? 494 : 460);
    if (clip.subtitle) {
      c.font = "34px TM";
      c.fillStyle = "#f1e7ff";
      c.fillText(clip.subtitle, 0, 281, 760);
    }
    c.restore();
  }
  // Reuse the intro's curved film ribbons, depth, particles and emblem. The
  // switch has its own short timeline, with the player legible during the hold.
  if (kind === "switch") {
    const [outgoing, incoming] = await Promise.all(["outgoing.jpg", "example.jpg"].map(async (file) => {
      const img = new Image();
      img.src = "assets/" + file;
      await img.decode();
      return img;
    }));
    hover.visible = false;
    for (const card of film) card.visible = Math.abs(card.material.uniforms.id.value) === 2;
    return (t) => {
      const u = clamp(t / (clip.duration - 1 / clip.fps));
      const arrive = sm(0.025, 0.21, u), depart = sm(0.80, 1, u);
      const stamp = 3.08 + 1.17 * u + 0.1 * (arrive + depart - 1);
      clock.value = stamp;
      gl.render(scene, cam);
      c.setTransform(w / sw, 0, 0, h / sh, 0, 0);
      c.imageSmoothingQuality = "high";
      c.drawImage(gl.domElement, 0, 0, sw, sh);
      sparkles(stamp, 0, 477, 536);
      c.save();
      c.translate(477, 536);
      const scale = 1.01 + 0.052 * (1 - arrive) - 0.04 * u + 0.06 * depart;
      c.scale(scale, scale);
      c.translate(-477, -536);
      drawEmblem(stamp, 0);
      c.restore();

      const cx = 1216 + 75 * (1 - arrive) - 50 * depart;
      c.save();
      c.translate(cx, 527);
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.shadowColor = "#8c3dff";
      c.shadowBlur = 18;
      c.fillStyle = "#fff6ff";
      c.font = "48px TM";
      const label = videoText.nextPlayer;
      for (let i = 0; i < label.length; i++) c.fillText(label[i], (i - (label.length - 1) / 2) * 41, -140);
      c.shadowBlur = 0;
      for (const sign of [-1, 1]) {
        const rule = c.createLinearGradient(sign * 271, 0, sign * 475, 0);
        rule.addColorStop(0, "#ffeda7");
        rule.addColorStop(0.22, "#cca5ff");
        rule.addColorStop(1, "#8349ff00");
        c.fillStyle = rule;
        c.fillRect(sign * 271, -142, sign * 207, 3);
        c.save();
        c.translate(sign * 251, -141);
        c.rotate(PI / 4);
        c.fillStyle = "#ffda77";
        c.fillRect(-6, -6, 12, 12);
        c.restore();
      }

      // Measure the actual face (including fallback glyphs) before fitting long names.
      const name = clip.nextPlayer;
      c.font = "172px TM, sans-serif";
      const size = Math.min(172, Math.max(78, 172 * 940 / Math.max(1, c.measureText(name).width)));
      c.font = size + "px TM, sans-serif";
      const metrics = c.measureText(name), width = Math.min(953, metrics.width);
      const y = 5 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
      const half = Math.max(1, (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) / 2);
      const ink = c.createLinearGradient(0, 5 - half, 0, 5 + half);
      for (const [at, color] of [
        [0, "#fff6ca"], [0.23, "#ffdc74"], [0.48, "#ffbd43"],
        [0.53, "#ef9f32"], [0.86, "#ffd367"], [1, "#fff0a3"],
      ]) ink.addColorStop(at, color);
      c.lineJoin = "round";
      c.strokeStyle = "#13091e";
      c.shadowColor = "#06020d";
      c.shadowOffsetY = 7;
      c.shadowBlur = 24;
      c.lineWidth = 12;
      c.strokeText(name, 0, y, width);
      c.shadowColor = "transparent";
      c.fillStyle = "#854611";
      c.fillText(name, 0, y + 5, width);
      c.lineWidth = 2;
      c.strokeStyle = "#ffedaa";
      c.strokeText(name, 0, y, width);
      c.fillStyle = ink;
      c.fillText(name, 0, y, width);
      address(c, 0, 164, 403);
      c.restore();
      flare(476, 356, 0.58 * bell(u, 0.26, 0.098), 619);
      flare(cx + width * (u - 0.36), 527 - half, 0.55 * bell(u, 0.58, 0.14), 502);

      // Reveal exactly the previous/next frame at the ends. Moving bevels share
      // the title's diagonal, with no fade or overlap in the actual game tracks.
      const exit = u > 0.5;
      if (u < 0.19 || u > 0.81) {
        const pos = -160 + 2530 * sm(0, 0.19, exit ? u - 0.81 : u);
        c.save();
        c.beginPath();
        c.moveTo(pos, 0);
        c.lineTo(pos - 297, sh);
        c.lineTo(exit ? 0 : sw, sh);
        c.lineTo(exit ? 0 : sw, 0);
        c.closePath();
        c.clip();
        c.drawImage(exit ? incoming : outgoing, 0, 0, sw, sh);
        c.restore();
        c.save();
        c.transform(1, 0, -0.275, 1, pos, 0);
        const beam = c.createLinearGradient(-115, 0, 98, 0);
        for (const [at, color] of [[0, "#690dee00"], [0.35, "#aa67ffad"], [0.53, "#ffe477ed"], [1, "#e6761400"]])
          beam.addColorStop(at, color);
        c.fillStyle = beam;
        c.fillRect(-115, 0, 213, sh);
        for (const [x, width, color] of [[-72, 4, "#d5b1ff"], [-38, 13, "#a15cff"], [-6, 16, "#fff2ba"], [25, 4, "#ffbe50"]]) {
          c.fillStyle = color;
          c.fillRect(x, 0, width, sh);
        }
        c.restore();
      }
      return dest;
    };
  }
  const shutter = canvas(w, h),
    acc = shutter.getContext("2d", { alpha: false });
  return (t, mode) => {
    if (
      mode !== "signature" ||
      !((t > 0.255 && t < 0.98) || (t > 1.91 && t < 3.115) || (t > 4.49 && t < 4.96))
    )
      return sample(t);
    const samples = t > 2.42 && t < 2.87 ? 7 : 4;
    for (let i = 0; i < samples; i++) {
      acc.globalAlpha = 1 / (i + 1);
      acc.drawImage(sample(t + (i / (samples - 1) - 0.5) / 222), 0, 0);
    }
    return shutter;
  };
  function sample(t) {
    const back = sm(0.22, 1.12, t),
      fly = sm(0.51, 1.135, t),
      stop = sm(1.095, 1.44, t),
      cut = sm(1.8, 2.73, t),
      jet = sm(2.083, 2.84, t),
      impact = bell(t, 2.836, 0.094),
      hit = sm(2.702, 3.124, t);
    const outro = sm(4.442, 4.974, t);
    clock.value = t;

    for (const card of film) card.visible = Math.abs(card.material.uniforms.id.value) !== 1 || t < 2.77;
    hover.visible = t < 2.81;
    hover.position.set(
      -2.95 + 2.207 * fly - 0.048 * stop + 0.225 * cut + 4.08 * jet * jet,
      0.433 - 0.487 * fly + 0.09 * Math.sin(t * 7.4) * fly - 0.248 * cut + 1.123 * jet * jet,
      0.83 + 0.118 * Math.cos(t * 6) + 0.19 * stop + 0.7 * jet,
    );
    hover.scale.setScalar(0.772 + 0.088 * bell(t, 0.95, 0.18) + 0.043 * Math.sin(t * 4.52) + 0.62 * jet);
    if (portrait) {
      hover.position.x = -1.85 + 1.774 * fly - 0.029 * stop + 0.27 * cut + 1.79 * jet * jet;
      hover.position.y =
        -1.13 + 0.796 * fly + 0.063 * Math.sin(t * 7.4) * fly - 0.184 * cut + 0.92 * jet * jet;
      hover.scale.multiplyScalar(0.84);
    }
    hover.rotation.order = "YXZ";
    hover.rotation.set(
      0.09 - 0.153 * stop + 0.22 * cut - 0.25 * jet,
      0.99 - 0.437 * fly - 0.56 * stop + 0.676 * cut + 0.67 * jet,
      0.21 - 0.476 * fly + 0.414 * stop - 0.62 * cut + 0.77 * jet,
    );
    eyes.value =
      t < 1.126 ? focus : t < 1.278 ? blink : t < 1.53 ? idle : t < 1.749 ? wink : t < 2.07 ? happy : focus;
    skin.uniforms.energy.value = 0.92 + 0.37 * bell(t, 1.56, 0.105);
    gl.render(scene, cam);
    c.setTransform(w / sw, 0, 0, h / sh, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.imageSmoothingQuality = "high";
    c.drawImage(gl.domElement, 0, 0, sw, sh);
    drawEmblem(t, impact);
    sparkles(t, impact, portrait ? 540 : 960 - sm(2.28, 2.77, t) * 481, portrait ? 773 : 540);
    // Rotor wash and servo flare, attached to the drone's lower nozzle.
    if (hover.visible && t > 0.68) {
      const [x, y] = project(hover, 0, -0.619, 0.04),
        l = 110 + 340 * jet;
      c.save();
      c.translate(x, y);
      c.rotate(-hover.rotation.z + 0.57 * jet);
      c.globalCompositeOperation = "lighter";
      gradient(c, 0, 2, 214, 77, ["#fd99ffc1", "#8426ff46", "transparent"]);
      gradient(c, 0, l * 0.4, 48, l * 0.74, ["#b75dffa9", "#7304eb26", "transparent"]);
      gradient(c, 0, 11, 26, l * 0.65, ["#ffeaff", "#b15bff7d", "transparent"]);
      c.restore();
    }
    if (t > 2.31 && t < 2.855) {
      const progress = sm(2.31, 2.752, t);
      const end = 240 + 2380 * progress;
      c.save();
      if (portrait) {
        c.translate(-250, 591);
        c.scale(0.81, 1);
      }
      c.globalAlpha = 0.72 * sm(2.31, 2.51, t) * (1 - sm(2.69, 2.855, t));
      c.globalCompositeOperation = "lighter";
      let haze = c.createLinearGradient(0, 0, end, 0);
      haze.addColorStop(0, "#dc2eff00");
      haze.addColorStop(0.51, "#b355ff4d");
      haze.addColorStop(0.91, "#ffcc6ae8");
      haze.addColorStop(1, "#ffed9200");
      c.strokeStyle = haze;
      for (let i = 0; i < 8; i++) {
        c.lineWidth = i === 2 ? 9 : 2;
        c.beginPath();
        c.moveTo(238, 505 + i * 10);
        c.bezierCurveTo(481, 683 + i * 5, 817, 802 + i * 11, end, 480 + i * 13 - 361 * progress);
        c.stroke();
      }
      c.restore();
    }
    transport(t);
    const pulse = bell(t, 1.04, 0.063);
    flare(portrait ? 717 : 960 + 260 * back, portrait ? 634 : 540 - 26 * back, 0.48 * pulse, 943);
    if (impact > 0.005) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = impact * 0.74;
      gradient(c, portrait ? 540 : 503, portrait ? 773 : 540, 1210, 610, [
        "#fffbe9",
        "#ffbd51a0",
        "#e96d1f2c",
        "transparent",
      ]);
      c.restore();
      flare(portrait ? 540 : 492, portrait ? 773 : 524, impact * 0.99, 1719);
    }
    endTitle(t, 1);
    flare(portrait ? 257 : 787, portrait ? 1114 : 398, 0.54 * bell(t, 3.24, 0.126), 590);
    flare(portrait ? 814 : 1313, portrait ? 1138 : 414, 0.48 * bell(t, 3.68, 0.125), 480);
    gc.filter = "none";
    gc.drawImage(dest, 0, 0, sw / 4, sh / 4);
    gc.filter = "brightness(64%) contrast(290%)";
    gc.drawImage(glow, 0, 0);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.122;
    c.filter = "blur(" + (7 * w) / sw + "px)";
    c.drawImage(glow, 0, 0, sw, sh);
    c.filter = "blur(" + (35 * w) / sw + "px)";
    c.globalAlpha = 0.141;
    c.drawImage(glow, 0, 0, sw, sh);
    c.restore();
    if (t < 0.27) {
      c.fillStyle = "rgba(4,3,13," + 0.886 * (1 - sm(0, 0.255, t)) + ")";
      c.fillRect(0, 0, sw, sh);
    }
    if (t >= 4.46) {
      const pos = portrait ? (t - 4.46) * 4770 - 513 : (t - 4.46) * 6380 - 568;
      c.save();
      c.transform(1, 0, -0.275, 1, pos, 0);
      if (portrait) {
        c.save();
        c.beginPath();
        c.rect(-4700, 0, 4665, sh);
        c.clip();
        c.transform(1, 0, 0.275, 1, -pos, 0);
        c.drawImage(first, (sw - (sh * 16) / 9) / 2, 0, (sh * 16) / 9, sh);
        const cover = c.createLinearGradient(0, 0, 0, 444);
        for (const [at, color] of [
          [0, "#090714f8"],
          [0.34, "#0a0915f2"],
          [0.61, "#100c1de9"],
          [0.74, "#100c1db7"],
          [0.89, "#100c1d2c"],
          [1, "#100c1d00"],
        ])
          cover.addColorStop(at, color);
        c.fillStyle = cover;
        c.fillRect(0, 0, 1080, 444);
        c.restore();
      } else {
        c.fillStyle = "#07050f";
        c.fillRect(-4700, 0, 4700, sh);
      }
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        c.translate(i === 0 ? 0 : -95, 0);
        const g = c.createLinearGradient(-115, 0, 46, 0);
        g.addColorStop(0, "#5b00ff00");
        g.addColorStop(0.67, i === 1 ? "#bd60ffd0" : "#ffaa36d1");
        g.addColorStop(1, "#ffb23000");
        c.fillStyle = g;
        c.fillRect(-114, 0, 163, sh);
        c.fillStyle = i === 1 ? "#eed0ff" : "#fff7b4";
        c.fillRect(-4, 0, i === 0 ? 23 : 9, sh);
        c.fillRect(-32, 0, 2, sh);
      }
      c.restore();
    }
    return dest;
  }
}
