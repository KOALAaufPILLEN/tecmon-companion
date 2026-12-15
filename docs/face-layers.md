# Local eyes and mouth layers

Open **Malstudio → Gesicht entwerfen** and choose eyes, resting mouth or speaking mouth.
Each slot accepts painting, erasing and a local PNG. Loading/clearing a slot preserves the other slots,
shell paint, base-model identity and materials. Save commits the draft; undo/redo and design files retain all slots.
The original button restores the entire built-in face. Downloaded legacy eye packs still replace the whole face.

Keep the full-face checkbox on for matching, aligned canvases such as the user's 2496×1664 eye/mouth exports.
All layers share the same 3:2 frame and are reduced proportionally to 48×32; no individual recentering occurs.
Turn it off for tightly cropped motifs: eyes fit the upper area, mouths the lower area, without stretching.
Use transparent PNGs; opaque backgrounds can cover other artwork. Tiny detail is lost at the current resolution.
Files are checked for PNG signature/IHDR bounds before decoding: up to 32 MB, dimensions up to 4096².
Only RGBA pixels remain in a saved profile, never a file path or original PNG.

## Stored representation

Version 1 gains optional `faceLayers`: required `eyes` and `mouth`, optional `talk`, each 6144 RGBA bytes
as canonical Base64. Mouth composites over eyes with identical rounded straight-alpha calculations in C# and JS.
The flattened resting image remains in `face` for older clients. If both representations are supplied they must match.
Explicitly empty layered faces stay active, including talk-only designs. Older one-piece faces remain untouched
until a layered edit, whose starting split is at row 21. A first edit of the default face samples the model's idle pixels.

Each base model keeps its own look as before. Existing packages, texture layouts and published hashes are unchanged.

## Mouth states

For layered designs, `talkA` uses eyes plus speaking mouth, `talkB` uses eyes plus resting mouth.
Without a speaking slot, both use the resting mouth. Other expressions retain the custom resting artwork;
blinking compresses the eye layer alone and leaves the resting mouth unchanged. The studio shows the open state
while the speaking slot is selected. This follows the companion's existing speech/text animation, not phonemes,
a microphone or audio lip sync. Old one-piece faces retain the previous expression behavior.

## Verification

- Node tests cover alpha composition, strict input limits, matching flattened pixels, restart, cloning and base-model isolation.
- Native `FaceLayerSelfTest` covers PNG import/alignment/transparency, malformed and oversized headers, separate brush edits,
  undo/redo/save and design roundtrips. All eight models render resting/speaking/closed/blink faces without rear leakage.
- Native studio regression and appearance/eye-download tests pass.
- All 219 existing non-UI gallery images are pixel-identical to the previous native render output.
  Only renderer provenance is refreshed; gallery JPEGs and immutable packages remain unchanged.

The new Imagegen sheets are concept previews stored in the user's `codex-concepts-v1` folder.
They are not published transparent eye/mouth packs or built-in catalogue options.
