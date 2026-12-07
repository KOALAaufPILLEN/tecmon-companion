/*
 * Bewegtes Overlay-Fadenkreuz (Experiment, Nutzerwunsch 06.12.2026, gedacht für Spiele ohne eigenes
 * Fadenkreuz wie Bodycam). Reine Schätzung aus eigenen Eingaben: Mausbewegung, W/A/S/D, Umschalt,
 * Strg/C, linke und rechte Maustaste. Kein Spielzugriff, keine Spieldaten, keine Eingaben an das Spiel.
 * Dieselbe Rechnung steht in TecMon.cs (CrosshairMotion.Step); Änderungen in beiden Dateien gleich halten.
 * Ausgabe in Pixeln bei 1080p: x/y = Versatz des Fadenkreuzes, spread = zusätzlicher Abstand.
 */
(() => {
  const LIMIT = 150, DRAG_LIMIT = 80, KICK_LIMIT = 120, SPRAY_LIMIT = 220;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const follow = (dt, rate) => 1 - Math.exp(-dt * rate);
  const DEFAULTS = Object.freeze({ sway: 30, drag: 50, walk: 50, sprint: 60, crouch: 50, ads: 70, recoil: 40, recover: 50, bloom: 40, smooth: 50, mouse: 50, rpm: 600, hideOnAds: true });
  function create() {
    return { t: 0, phase: 0, walkAmp: 0, leanX: 0, dragX: 0, dragY: 0, kickX: 0, kickY: 0, spread: 0, shots: 0, sprayShot: 0, cooldown: 0, firing: false, x: 0, y: 0 };
  }
  /* Fester Pseudo-Zufall je Schuss, damit Vorschau, Tests und Figur gleich rechnen. */
  function shotNoise(n) { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }
  function step(s, input, dtRaw, p0) {
    const p = { ...DEFAULTS, ...(p0 || {}) }, i = input || {};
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
    if (!i.fire) { s.cooldown = 0; s.sprayShot = 0; }
    else if (!s.firing) { due = 1; s.cooldown = interval; }
    else { s.cooldown -= dt; while (s.cooldown <= 0) { due += 1; s.cooldown += interval; } }
    s.firing = !!i.fire;
    for (let n = 0; n < due; n++) {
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
    if (!(spray && i.fire)) { const recover = 2 + p.recover / 100 * 12; s.kickX *= Math.exp(-dt * recover); s.kickY *= Math.exp(-dt * recover); }
    const spreadBase = p.bloom / 100 * ((moving ? 4 : 0) + (sprinting ? 6 : 0)) * calm;
    s.spread = clamp(s.spread + (spreadBase - s.spread) * follow(dt, 6), 0, 40);
    const tx = s.dragX + bobX + s.leanX + swayX + s.kickX, ty = s.dragY + bobY + swayY + s.kickY;
    const response = 30 - p.smooth / 100 * 26;
    const limit = spray ? SPRAY_LIMIT : LIMIT;
    s.x = clamp(s.x + (tx - s.x) * follow(dt, response), -limit, limit);
    s.y = clamp(s.y + (ty - s.y) * follow(dt, response), -limit, limit);
    s.t = (s.t + dt) % 10000;
    return { x: s.x, y: s.y, spread: s.spread, hidden: !!p.hideOnAds && ads };
  }
  globalThis.TecMonMotion = { DEFAULTS, LIMIT, SPRAY_LIMIT, create, step, shotNoise };
})();
