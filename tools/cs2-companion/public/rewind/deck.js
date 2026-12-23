import { makePortrait } from "./short.js";
import { makeHud } from "./overlay.js";
export async function boot(w, h, scene) {
  const meta = scene.meta;
  const overlay = document.createElement("canvas");
  overlay.width = w;
  overlay.height = h;
  const src = (file) => "assets/" + file;
  const track = scene.track;
  const portrait = h > w;
  let paint;
  if (portrait) {
    const face = await new FontFace("TM", "url(assets/font.ttf)").load();
    document.fonts.add(face);
    paint = await makePortrait(src, overlay, track, meta);
  } else paint = await makeHud(src, overlay, track, meta);
  return (t, mode = "inputs") => {
    if (portrait) paint(t, meta.actor, mode !== "clean", true, scene?.opacity);
    else paint(t, true, meta.actor, meta.death, false, mode !== "clean", scene?.opacity);
    return overlay;
  };
}
