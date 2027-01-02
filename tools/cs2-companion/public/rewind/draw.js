// Called only by the isolated renderer. No device input or access to the user's profile.
async function draw() {
  const { kind, width, height, fps, frames, scene } = await (await fetch("./plan")).json();
  // Selectable titles: only these fixed modules, anything else keeps the first look.
  const look = kind === "intro" || kind === "outro" ? { scope: "./scope.js", holo: "./holo.js", flash: "./flash.js", map: "./map.js", team: "./team.js" }[scene.look] : null;
  const { boot } = await import(
    look ?? (kind === "hud" ? "./deck.js" : kind === "intro" || kind === "switch" ? "./intro.js" : "./outro.js")
  );
  const paint = await boot(width, height, scene, kind);
  const type = kind === "hud" ? "image/png" : "image/jpeg";
  for (let i = 0; i < frames; i++) {
    const canvas = paint(i / fps, "signature");
    const body = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.965));
    if (!body || !(await fetch("./frame/" + i, { method: "POST", body })).ok) throw Error();
  }
}
draw().catch(() => fetch("./failed", { method: "POST" }).catch(() => {}));
