/*
 * Bewegtes Overlay-Fadenkreuz (Experiment, Nutzerwunsch 06.12.2026, gedacht für Spiele ohne eigenes
 * Fadenkreuz wie Bodycam). Reine Schätzung aus eigenen Eingaben: Mausbewegung, W/A/S/D, Umschalt,
 * Strg/C, linke und rechte Maustaste. Kein Spielzugriff, keine Spieldaten, keine Eingaben an das Spiel.
 * Dieselbe Rechnung steht in TecMon.cs (CrosshairMotion.Step); Änderungen in beiden Dateien gleich halten.
 * Ausgabe in Pixeln bei 1080p: x/y = Versatz des Fadenkreuzes, spread = zusätzlicher Abstand.
 */
(() => {
  const LIMIT = 150, DRAG_LIMIT = 80, KICK_LIMIT = 120, SPRAY_LIMIT = 220;
  /* CS2-genau (Nutzerwunsch 09.12.2026): Musterpunkte sind Grad × 18,5 (lib/cs2RecoilSim.ts der Webseite), die
     Kamera folgt dem Rückstoß zu 45 % (view_recoil_tracking 0,45), der Rest ist der Versatz des Einschlags zur
     Bildmitte. CS2 hat bei fov 90 vertikal tan(Halbwinkel) = 0,75, Bezug 1080p. Maus: 0,022 Grad je Zählschritt
     (m_yaw/m_pitch) × Sensitivity. */
  const UNITS_PER_DEGREE = 18.5, VIEW_TRACKING = 0.45, M_YAW = 0.022, TAN_HALF_VFOV = 0.75, AIM_LIMIT = 240, AIM_MAX_DEG = 45;
  /* CS2-genau: feste Erholung des Rückstoßes nach dem Loslassen (gleich wie recover 50), nicht vom Regler abhängig.
     m_yaw/m_pitch kommen als Grad × 100000 (Standard 2200 = 0,022), Nutzerentscheid 13.12.2026. */
  const EXACT_RECOVER = 8, M_DEFAULT = 2200;
  const mouseDeg = (v) => clamp(Number(v) || M_DEFAULT, 100, 10000) / 100000;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const follow = (dt, rate) => 1 - Math.exp(-dt * rate);
  const DEFAULTS = Object.freeze({ sway: 30, drag: 50, walk: 50, sprint: 60, crouch: 50, ads: 70, recoil: 40, recover: 50, bloom: 40, smooth: 50, mouse: 50, rpm: 600, sens: 100, dpi: 800, yaw: 2200, pitch: 2200, hideOnAds: true, exact: false, stretch: false });
  /* Winkel (Grad) → Pixel bei 1080p Höhe; waagrecht bei „4:3 gestreckt“ breiter (Seitenverhältnis × 0,75). */
  function toPx(deg, wide) { const v = Math.tan(clamp(deg, -80, 80) * Math.PI / 180) * 540 / TAN_HALF_VFOV; return v * (wide || 1); }
  /* Mausweg in cm, um einen Winkel auszugleichen: Grad / (0,022 × Sensitivity) Zählschritte, durch DPI, × 2,54. */
  function mouseCm(deg, sens, dpi, yaw) { const s = clamp(Number(sens) || 100, 1, 2000) / 100, d = clamp(Number(dpi) || 800, 100, 32000); return deg / (mouseDeg(yaw) * s) / d * 2.54; }
  function create() {
    return { t: 0, phase: 0, walkAmp: 0, leanX: 0, dragX: 0, dragY: 0, kickX: 0, kickY: 0, spread: 0, shots: 0, sprayShot: 0, cooldown: 0, firing: false, empty: false, x: 0, y: 0, thX: 0, thY: 0, aimX: 0, aimY: 0, ax: 0, ay: 0 };
  }
  /* Musterstelle, an der ein neuer Feuerstoß weitermacht: letzter Punkt, dessen Höhe der abgeklungene Ausschlag
     (kickY, Pixel des Musters × k) noch erreicht; unter 1 Einheit (≈ 0,05°) beginnt das Muster neu. */
  function resumeShot(points, kickY, k) {
    const up = -(Number(kickY) || 0) / (k > 0 ? k : 1);
    if (!(up > 1)) return 0;
    let r = 0;
    while (r < points.length - 1 && -(Number(points[r + 1] && points[r + 1][1]) || 0) <= up + 1) r += 1;
    return r;
  }
  /* Fester Pseudo-Zufall je Schuss, damit Vorschau, Tests und Figur gleich rechnen. */
  function shotNoise(n) { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }
  function step(s, input, dtRaw, p0) {
    const p = { ...DEFAULTS, ...(p0 || {}) }, i0 = input || {};
    // Sichtbarer Mauszeiger (Kaufmenü, Scoreboard, Menü): linke Maustaste ist dann kein Schuss.
    const i = i0.cursor ? { ...i0, fire: false } : i0;
    const dt = clamp(Number(dtRaw) || 0, 0, 0.1);
    const moving = !!(i.w || i.a || i.s || i.d), crouch = !!i.crouch, ads = !!i.ads;
    const sprinting = moving && !!i.shift && !crouch && !ads;
    const calm = (crouch ? 1 - p.crouch / 100 * 0.6 : 1) * (ads ? 1 - p.ads / 100 * 0.8 : 1);
    // Nachziehen: die Waffe bleibt bei schnellen Mausbewegungen kurz zurück und federt zurück.
    const m = p.mouse / 50 * p.drag / 100 * 0.08;
    s.dragX = clamp(s.dragX - (Number(i.dx) || 0) * m, -DRAG_LIMIT, DRAG_LIMIT) * Math.exp(-dt * 6);
    s.dragY = clamp(s.dragY - (Number(i.dy) || 0) * m, -DRAG_LIMIT, DRAG_LIMIT) * Math.exp(-dt * 6);
    // Laufbewegung: Schritt-Pendel, Sprint stärker, Ducken und Zielen ruhiger; seitliches Neigen bei A/D.
    s.phase = (s.phase + dt * (sprinting ? 13 : moving ? 8 : 0)) % (Math.PI * 2000);
    const amp = moving ? p.walk / 100 * (sprinting ? 1 + p.sprint / 100 * 1.5 : 1) * calm : 0;
    s.walkAmp += (amp - s.walkAmp) * follow(dt, 8);
    const strafe = (i.d ? 1 : 0) - (i.a ? 1 : 0);
    s.leanX += (-strafe * 8 * p.walk / 100 * calm - s.leanX) * follow(dt, 5);
    const bobX = Math.sin(s.phase) * 10 * s.walkAmp, bobY = Math.sin(2 * s.phase) * 5 * s.walkAmp;
    // Schwanken im Stand.
    const sw = p.sway / 100 * calm;
    const swayX = (Math.sin(s.t * 1.1) + 0.5 * Math.sin(s.t * 2.3 + 1)) * 6 * sw;
    const swayY = (Math.sin(s.t * 0.8 + 2) + 0.4 * Math.sin(s.t * 1.9)) * 4 * sw;
    // Rückstoß: gehaltene linke Maustaste schießt mit der eingestellten Kadenz.
    // Erster Druck: genau ein Schuss, Zeit davor zählt nicht. Gehalten: Restzeit bleibt erhalten (unabhängig von der Bildrate).
    // Spraymuster (p.spray = { points, rpm }, Einschlagpunkte in Pixeln, y negativ = oben): gehaltene linke Taste
    // fährt die Punkte der Waffe nacheinander ab, das Fadenkreuz zeigt jeweils, wohin der nächste Schuss geht.
    const spray = p.spray && Array.isArray(p.spray.points) && p.spray.points.length ? p.spray : null;
    const interval = 60 / clamp(spray && Number(spray.rpm) > 0 ? Number(spray.rpm) : p.rpm, 60, 1200);
    let due = 0;
    if (!i.fire) { s.cooldown = 0; s.empty = false; }
    else if (!s.firing) {
      due = 1; s.cooldown = interval;
      // Wie CS2 (und Aim3D der Webseite): Der Rückstoß baut sich in der Pause nur langsam ab. Ein neuer Feuerstoß
      // setzt dort im Muster an, wo der abgeklungene Ausschlag gerade steht, statt immer bei Schuss 1.
      s.sprayShot = spray ? resumeShot(spray.points, s.kickY, p.exact ? 1 : p.recoil / 50 * (crouch ? 0.8 : 1)) : 0;
    }
    else { s.cooldown -= dt; while (s.cooldown <= 0) { due += 1; s.cooldown += interval; } }
    s.firing = !!i.fire;
    const response = 30 - p.smooth / 100 * 26;
    if (p.exact) {
      // CS2-genau: nur Rückstoß, keine geschätzte Lauf- oder Mausbewegung. Ohne Muster bleibt es in der Mitte.
      for (let n = 0; n < due; n++) {
        if (spray && (s.empty || s.sprayShot >= spray.points.length - 1)) { if (!s.empty) s.shots += 1; s.empty = true; break; } // letzter Schuss, dann leer
        s.shots += 1;
        if (!spray) continue;
        s.sprayShot += 1;
        const pt = spray.points[Math.min(s.sprayShot, spray.points.length - 1)] || [0, 0];
        s.kickX = clamp(Number(pt[0]) || 0, -600, 600);
        s.kickY = clamp(Number(pt[1]) || 0, -600, 600);
      }
      // Magazin leer (Muster zu Ende): wie nach dem Loslassen zurück zur Mitte, auch wenn die Taste gehalten wird.
      const holding = spray && i.fire && !s.empty;
      if (!holding) { s.kickX *= Math.exp(-dt * EXACT_RECOVER); s.kickY *= Math.exp(-dt * EXACT_RECOVER); }
      // Feste schnelle Nachführung (Zeitkonstante 25 ms): der Punkt soll dem Rückstoß folgen, nicht nachschleifen.
      s.thX += (s.kickX - s.thX) * follow(dt, 40);
      s.thY += (s.kickY - s.thY) * follow(dt, 40);
      // Zielpunkt: wohin der beim ersten Schuss anvisierte Punkt durch deine Mausbewegung gewandert ist.
      const sens = clamp(Number(p.sens) || 100, 1, 2000) / 100;
      if (holding) {
        s.aimX = clamp(s.aimX + (Number(i.dx) || 0) * mouseDeg(p.yaw) * sens, -AIM_MAX_DEG, AIM_MAX_DEG);
        s.aimY = clamp(s.aimY + (Number(i.dy) || 0) * mouseDeg(p.pitch) * sens, -AIM_MAX_DEG, AIM_MAX_DEG);
      } else { s.aimX = 0; s.aimY = 0; }
      const wide = p.stretch ? clamp(Number(p.aspect) || 16 / 9, 1, 4) * TAN_HALF_VFOV : 1;
      const degX = s.thX / UNITS_PER_DEGREE, degY = s.thY / UNITS_PER_DEGREE;
      s.x = clamp(toPx(degX * (1 - VIEW_TRACKING), wide), -SPRAY_LIMIT, SPRAY_LIMIT);
      s.y = clamp(toPx(degY * (1 - VIEW_TRACKING), 1), -SPRAY_LIMIT, SPRAY_LIMIT);
      s.ax = clamp(toPx(-s.aimX - degX * VIEW_TRACKING, wide), -AIM_LIMIT, AIM_LIMIT);
      s.ay = clamp(toPx(-s.aimY - degY * VIEW_TRACKING, 1), -AIM_LIMIT, AIM_LIMIT);
      s.spread = 0;
      s.t = (s.t + dt) % 10000;
      return { x: s.x, y: s.y, spread: 0, hidden: !!p.hideOnAds && ads, ax: s.ax, ay: s.ay, anchor: !!holding };
    }
    for (let n = 0; n < due; n++) {
      if (spray && (s.empty || s.sprayShot >= spray.points.length - 1)) { if (!s.empty) s.shots += 1; s.empty = true; break; } // letzter Schuss, dann leer
      s.shots += 1;
      if (spray) {
        s.sprayShot += 1;
        const pt = spray.points[Math.min(s.sprayShot, spray.points.length - 1)] || [0, 0];
        const k = p.recoil / 50 * (crouch ? 0.8 : 1);
        s.kickX = clamp((Number(pt[0]) || 0) * k, -SPRAY_LIMIT, SPRAY_LIMIT);
        s.kickY = clamp((Number(pt[1]) || 0) * k, -SPRAY_LIMIT, SPRAY_LIMIT);
      } else {
        const kick = p.recoil / 100 * (crouch ? 0.8 : 1);
        s.kickY = clamp(s.kickY - kick * 14, -KICK_LIMIT, KICK_LIMIT);
        s.kickX = clamp(s.kickX + (shotNoise(s.shots) - 0.5) * kick * 8, -KICK_LIMIT, KICK_LIMIT);
      }
      s.spread += p.bloom / 100 * 6;
    }
    // Beim Spraymuster bleibt der Punkt stehen, solange geschossen wird; erst nach dem Loslassen geht es zurück.
    if (!(spray && i.fire && !s.empty)) { const recover = 2 + p.recover / 100 * 12; s.kickX *= Math.exp(-dt * recover); s.kickY *= Math.exp(-dt * recover); }
    const spreadBase = p.bloom / 100 * ((moving ? 4 : 0) + (sprinting ? 6 : 0)) * calm;
    s.spread = clamp(s.spread + (spreadBase - s.spread) * follow(dt, 6), 0, 40);
    const tx = s.dragX + bobX + s.leanX + swayX + s.kickX, ty = s.dragY + bobY + swayY + s.kickY;
    const limit = spray ? SPRAY_LIMIT : LIMIT;
    s.x = clamp(s.x + (tx - s.x) * follow(dt, response), -limit, limit);
    s.y = clamp(s.y + (ty - s.y) * follow(dt, response), -limit, limit);
    s.t = (s.t + dt) % 10000;
    return { x: s.x, y: s.y, spread: s.spread, hidden: !!p.hideOnAds && ads, ax: 0, ay: 0, anchor: false };
  }
  globalThis.TecMonMotion = { DEFAULTS, LIMIT, SPRAY_LIMIT, UNITS_PER_DEGREE, VIEW_TRACKING, M_YAW, EXACT_RECOVER, create, step, shotNoise, toPx, mouseCm, resumeShot };
})();
