# Local pictures on the current model

Status: 0.72.0 development, not released. This adds image placement to the existing native paint studio.
It does not add a GLB loader or activate the new Meshy base models. The same projection uses the geometry and
UV coordinates of whichever model the studio actually loads; additional base models still need their own
runtime conversion, visor mask and model identity.

Users choose front/left/back/right, optionally top/bottom, and load a local PNG/JPEG for each direction.
Position, rotation, scale, opacity and mirroring belong to the prepared image. Dragging moves it; switching
to 3D previews all prepared directions. The visible UV editor is replaced by **Bilder auftragen**. UVs remain
an internal mapping mechanism and the legacy flat methods remain available for saved formats and native tests.

`FigureImageProjection` projects destination texel centres into each orthographic view and rejects occluded
surfaces against its depth map. The largest absolute geometric-normal alignment chooses among visible views.
A small fallback fills texel centres missed by tiny islands using visible surface samples. This is projection
onto the existing shape, not geometric reconstruction from photographs. It does not change PBR materials.

The preview temporarily applies cached paint and restores both paint and part mask in `finally`.
Only applying all pictures, Save or design export commits the bake. Applying all sides is one undo step.
The native process stores only the existing paint pixels in designs/settings; no original image, file name,
path, external URL or service request is added. Source inputs are limited to PNG/JPEG, 32 MB and 4096² pixels;
working image data is bounded to 2048². The current paint format is **256² RGBA**, so fine details are limited.
Higher resolution painting requires a deliberate compatible format change before advertising HD skin baking.

## Verification

- `ImageProjectionSelfTest.cs`: transparent inputs, opacity without repeated accumulation, orientation,
  selected surfaces, front-to-rear isolation, four directions, unchanged LED face, misplaced/invalid/oversized
  inputs, draft-only side/3D previews, undo/redo and saving without source paths. Uses synthetic images only.
- Existing `PaintStudioSelfTest.cs`: passed including desktop lifetime, six side views, materials and prior designs.
- Existing gallery parity: built native launchers before (`ecf6eea`) and after the renderer additions and ran
  `--figure-pack-preview` against the full 42-package catalogue. All **219 non-UI PNGs** matched decoded RGBA
  bytes exactly, including all 210 package views (four angles plus UV) and additional face/isolation checks.
  UI screenshots are excluded because the controls intentionally changed. `rendererSha256` is updated on that
  evidence; preview JPEGs and published skin bytes remain unchanged.
- Local four-view bake: approximately 0.1 seconds in the synthetic test; cached projections are reused while
  only viewing/rotating. This is a local measurement, not a promise for every machine or future model.
