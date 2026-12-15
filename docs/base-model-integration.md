# Meshy base models in the Companion

Development version 0.73.0, stacked after local image projection. Not a released installer yet.

The model selector lives in **Anpassen → TecMon gestalten**. It offers the original TecMon and seven
converted bases: Tiger, Kaiju, Dragon, Amethyst, Orbit, Steel and Deep Sea. Each fixed `*-v1` ID binds
one mesh, UV layout, texture and visor mask. Further colour variants require a compatible texture
catalogue; equal triangle counts alone are not evidence of UV compatibility.

## Runtime and local storage

- `figure-model-catalog.json` ships with the app and fixes IDs, filenames, byte counts, SHA-256 and
  immutable repository commit URLs. No network manifest, arbitrary URL, file path or archive extraction.
- Repository sources are split into bounded parts (at most 384 KiB each) to avoid large-upload transport
  failures. Each part and the assembled ZIP have fixed hashes. Downloads are streamed within the declared
  size, bounded to 180 seconds for the whole model, verified and atomically
  renamed. Requests for the same model share one promise; model downloads run serially.
- `scripts/assemble-base-models.mjs` verifies local source parts and builds full ZIPs for the installer,
  portable package and Windows tests. The full installer/portable package includes all runtime ZIPs. The small updater includes the
  catalogue and code, preserves installed ZIPs and fetches missing ones on demand. Low mode never
  starts a background model download; selecting a model explicitly can download it.
- `FigureModelSource` alone reads model files in the native app and verifies the selected package.
  Embedded test resources only override the **original** model. Desktop and studio load the same ZIP.
- `figure-base.json` in the private profile remembers selection. The original slot remains
  `figure-paint.json`; new slots use `figure-paint-<catalogue-id>.json`. Each has independent paint,
  eyes, strokes, part styling and effects. Selection and saves share a write queue.
- A missing model must finish downloading before selection changes. Failed downloads retain the
  active base. Studio saves carry `baseModel`; stale saves and incompatible imported design files
  are rejected instead of crossing UV layouts. Legacy files without a model ID belong to Original.
- An open studio reports its state through the existing desktop heartbeat. Model changes are blocked
  while that heartbeat is fresh. The native app also defers a remote model change while its studio
  remains open; a stale draft can never overwrite the newly selected model's slot.
- New bases use coarse editable regions: front/sides, rear shell and lights. The LED is protected.
  The original retains its detailed region groups and all existing UV skin downloads.
- In low/economy mode, installed new bases use cached, stepped views of their own geometry.

## Offline conversion

`scripts/figure-3d/import_base_model.py` reads self-contained, single-material GLBs. It rejects missing
colour textures, unsupported primitive layouts and runtime geometry beyond 40,000 triangles. Current
packages target 24,000 triangles with gltfpack 1.3.0's permissive simplification (`-sp -se 0.02`),
retain one 1024² colour atlas and sample metallic/roughness values at vertices. The existing software
renderer does not evaluate the original normal maps. The source GLBs are unchanged.

Aggressive reduction was rejected for Deep Sea after visual inspection. A visible-front depth test
and connected dark-glass mask locate the visor. Baked LED pixels are blanked only in the runtime
copy. Small UV slivers on rear antennas need conservative UV polygon coverage plus a filtering
margin: centre-sampled masks alone missed two blinking pixels on Orbit. Native front/rear expression
tests guard this. Each model gets its own UV-to-face projection and editable 48×32 LED faces.

Seamless patterns are copied from the original runtime pack and remain triplanar patterns, not
original-model UV skins. Painting and image projection still use the existing **256² RGBA** format;
this integration does not advertise high-resolution skin baking or reconstruct geometry from photos.

Use `--parts-dir assets/figure-models-v1` when importing a new model to write bounded source parts; existing
parts with different bytes are rejected. Publish parts first, then pin their commit in the catalogue.

Inputs and hashes are recorded in the catalogue and asset provenance file. Other local Meshy exports
remain outside the catalogue, including untextured models and models without usable UVs. No paid
Meshy generation or retexturing jobs were started for this integration.

## Verification

- Node tests bind package hashes and sources, exercise authenticated model switching through the
  service, failed downloads, independent persisted paint, restart, open-studio protection and stale saves.
- `BaseModelSelfTest.cs` loads every catalogue model through the real native source, opens its studio,
  checks front/rear LED isolation, custom eyes, image projection and design identity. It exports native
  front/angle/back/studio views as the Windows CI artifact `base-model-renders`.
- Original skin gallery parity is checked against the previous native build: all 219 non-UI images
  match decoded RGBA bytes. Original model/skin package bytes and their preview JPEGs are retained.

The optimisation tool's options are documented by its author in the
[gltfpack guide](https://github.com/zeux/meshoptimizer/tree/master/gltf).
