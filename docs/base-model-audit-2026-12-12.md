# TecMon base models — technical check, 12 December 2026

Follow-up, 13 December: seven validated models now have dedicated runtime packages in the
[base-model integration](base-model-integration.md). The table below preserves the original source audit;
untextured exports and incompatible UV variants remain outside the runtime catalogue.

70 local GLBs checked: embedded images, material texture references, UV and normal attributes, primitive counts,
triangle counts, external dependencies and SHA-256. This is a technical audit, not a visual approval of every model.

- All 70 are self-contained: no external image/buffer files referenced.
- 42 contain base-colour texture references. 28 do not: 26 low-poly exports have only normal maps, and the two
  Tiger draft meshes have no images. In the 3D viewer, Amethyst low-poly is white while its full export has colour.
  Re-export or rebake the complete PBR set after reduction; a normal map is not a colour texture. Do not copy textures
  from a different mesh unless its UVs are verified compatible.
- Three lack TEXCOORD_0 on at least one primitive: Tiger-Grundmodell, Tiger-Grundmodell-v2 and Kupferphoenix-v2.
- The reduced exports still have 45,492–102,476 triangles. These need performance measurement and possibly further
  reduction for the current desktop renderer. Full Amethyst/Dragon exports have over four million triangles.
- Most models use a single material, including Kaiju. A black visor does not automatically provide an independently
  addressable display. Isolate the visor/face UV region and record its mapping before using dynamic eyes or mouths.
  The existing runtime uses mesh.bin + texture ZIPs and the original face rectangle; raw GLB is not a drop-in format.

Visual spot checks in a local Three.js PBR viewer: full Amethyst, Amethyst low-poly, coloured Cyber Tiger v2,
full Red/Gold Dragon and the approved Meshy Kaiju. Amethyst/Dragon retain the TecMon silhouette and a blank visor.
The coloured Tiger v2 is a useful reduced candidate, but has a visibly uneven lower visor/white-jaw boundary.
Neutral lighting is essential when comparing colours; viewer brightness is not an exported material guarantee.

## Approved Kaiju restored to the collection

`Modelle/Assistent-Kaiju-Meshy71.glb`: 45,169,880 bytes, 1,233,316 triangles, UVs and embedded 2K PBR textures.
SHA-256: `5e5ae03177e4bd918fcaa958de5f7c657988caef7e204f28a107bc6f0f6d40d6`.
The Kaiju still has its purple eyes and mouth baked into the texture; remove those from the visor before enabling
custom dynamic faces. Copied from the previously approved download without overwriting existing models. No new Meshy job or credits used.
This adds the source to the collection; it does not yet add a selectable, optimised model to the desktop Companion.

## Per-file findings

Paths are relative to the user's Alle-Modelle folder. Colour = baseColorTexture exists; UV = every primitive has TEXCOORD_0.

| File | Triangles | MiB | Colour | UV |
| --- | ---: | ---: | :---: | :---: |
| Entwuerfe/Tiger/Tiger-Grundmodell-v2.glb | 3,832,702 | 87.7 | **missing** | **missing** |
| Entwuerfe/Tiger/Tiger-Grundmodell.glb | 3,832,702 | 87.7 | **missing** | **missing** |
| Modelle/Assistent-Amethyst-low-poly.glb | 63,466 | 7.8 | **missing** | yes |
| Modelle/Assistent-Amethyst.glb | 4,024,590 | 179.5 | yes | yes |
| Modelle/Assistent-Blau-Gold-Mecha-low-poly.glb | 74,162 | 8.5 | **missing** | yes |
| Modelle/Assistent-Blau-Gold-Mecha.glb | 4,614,740 | 186.2 | yes | yes |
| Modelle/Assistent-Cyber-Tiger-Orange-low-poly.glb | 76,316 | 3.8 | yes | yes |
| Modelle/Assistent-Cyber-Tiger-Orange-v2-low-poly-farbig.glb | 60,526 | 8.6 | yes | yes |
| Modelle/Assistent-Cyber-Tiger-Orange-v2-low-poly.glb | 60,918 | 6.9 | **missing** | yes |
| Modelle/Assistent-Cyber-Tiger-Orange-v2.glb | 3,529,892 | 154.1 | yes | yes |
| Modelle/Assistent-Cyber-Tiger-Orange-v3-low-poly.glb | 83,740 | 8.7 | **missing** | yes |
| Modelle/Assistent-Cyber-Tiger-Orange-v3.glb | 4,615,148 | 170.1 | yes | yes |
| Modelle/Assistent-Cyber-Tiger-Orange.glb | 3,469,060 | 148.7 | yes | yes |
| Modelle/Assistent-Cyber-Tiger-Weiss-low-poly.glb | 56,156 | 6.4 | **missing** | yes |
| Modelle/Assistent-Cyber-Tiger-Weiss.glb | 3,469,060 | 140.5 | yes | yes |
| Modelle/Assistent-Drache-Rot-Gold-low-poly.glb | 72,561 | 8.2 | **missing** | yes |
| Modelle/Assistent-Drache-Rot-Gold.glb | 4,322,482 | 185.2 | yes | yes |
| Modelle/Assistent-Feuerphoenix-low-poly.glb | 68,338 | 8.1 | **missing** | yes |
| Modelle/Assistent-Feuerphoenix-v2.glb | 4,042,156 | 163.6 | yes | yes |
| Modelle/Assistent-Feuerphoenix.glb | 4,042,156 | 161.2 | yes | yes |
| Modelle/Assistent-Industrie-Grau-low-poly.glb | 84,054 | 9.3 | **missing** | yes |
| Modelle/Assistent-Industrie-Grau.glb | 4,992,114 | 209.6 | yes | yes |
| Modelle/Assistent-Kaiju-Meshy71.glb | 1,233,316 | 43.1 | yes | yes |
| Modelle/Assistent-Knochen-Fang-low-poly.glb | 57,944 | 7.1 | **missing** | yes |
| Modelle/Assistent-Knochen-Fang.glb | 3,049,184 | 148.7 | yes | yes |
| Modelle/Assistent-Knochen-Schaedel-low-poly.glb | 50,360 | 6.6 | **missing** | yes |
| Modelle/Assistent-Knochen-Schaedel.glb | 2,732,894 | 142.7 | yes | yes |
| Modelle/Assistent-Kupferphoenix-low-poly.glb | 66,884 | 9.0 | **missing** | yes |
| Modelle/Assistent-Kupferphoenix-v2.glb | 3,692,208 | 174.3 | yes | **missing** |
| Modelle/Assistent-Kupferphoenix-v3-low-poly.glb | 68,938 | 8.7 | **missing** | yes |
| Modelle/Assistent-Kupferphoenix-v3.glb | 3,844,206 | 172.9 | yes | yes |
| Modelle/Assistent-Kupferphoenix-v4-low-poly.glb | 68,938 | 8.7 | **missing** | yes |
| Modelle/Assistent-Kupferphoenix-v4.glb | 3,844,206 | 172.9 | yes | yes |
| Modelle/Assistent-Kupferphoenix.glb | 3,834,172 | 174.0 | yes | yes |
| Modelle/Assistent-Orbit-Blau-low-poly.glb | 50,850 | 6.6 | **missing** | yes |
| Modelle/Assistent-Orbit-Blau-v2.glb | 4,011,338 | 131.3 | yes | yes |
| Modelle/Assistent-Orbit-Blau.glb | 4,011,338 | 159.2 | yes | yes |
| Modelle/Assistent-Riff-Petrol-low-poly.glb | 45,492 | 5.7 | **missing** | yes |
| Modelle/Assistent-Riff-Petrol.glb | 2,985,008 | 134.5 | yes | yes |
| Modelle/Assistent-Rosegold-low-poly.glb | 68,620 | 7.9 | **missing** | yes |
| Modelle/Assistent-Rosegold-v2.glb | 4,330,626 | 167.4 | yes | yes |
| Modelle/Assistent-Rosegold.glb | 4,330,626 | 177.3 | yes | yes |
| Modelle/Assistent-Rot-Cyan-Mecha-low-poly.glb | 65,262 | 8.1 | **missing** | yes |
| Modelle/Assistent-Rot-Cyan-Mecha.glb | 4,460,042 | 177.6 | yes | yes |
| Modelle/Assistent-Rot-Silber-Mecha-low-poly.glb | 74,188 | 8.2 | **missing** | yes |
| Modelle/Assistent-Rot-Silber-Mecha.glb | 4,610,648 | 187.6 | yes | yes |
| Modelle/Assistent-Schuppenkamm-Gruen-low-poly.glb | 74,554 | 7.9 | **missing** | yes |
| Modelle/Assistent-Schuppenkamm-Gruen.glb | 3,871,428 | 161.9 | yes | yes |
| Modelle/Assistent-Schwarzer-Wolf-low-poly.glb | 75,260 | 8.4 | **missing** | yes |
| Modelle/Assistent-Schwarzer-Wolf-v2.glb | 4,492,406 | 182.4 | yes | yes |
| Modelle/Assistent-Schwarzer-Wolf-v3-low-poly.glb | 86,510 | 9.1 | **missing** | yes |
| Modelle/Assistent-Schwarzer-Wolf-v3.glb | 5,038,456 | 195.4 | yes | yes |
| Modelle/Assistent-Schwarzer-Wolf.glb | 4,492,406 | 192.6 | yes | yes |
| Modelle/Assistent-Silber-Tuerkis-low-poly.glb | 72,198 | 8.4 | **missing** | yes |
| Modelle/Assistent-Silber-Tuerkis-v2.glb | 4,615,030 | 185.6 | yes | yes |
| Modelle/Assistent-Silber-Tuerkis-v3-low-poly.glb | 91,024 | 9.4 | **missing** | yes |
| Modelle/Assistent-Silber-Tuerkis-v3.glb | 5,666,242 | 213.2 | yes | yes |
| Modelle/Assistent-Silber-Tuerkis.glb | 4,615,032 | 189.3 | yes | yes |
| Modelle/Assistent-Skarabaeus-low-poly.glb | 72,848 | 8.5 | **missing** | yes |
| Modelle/Assistent-Skarabaeus.glb | 4,440,060 | 196.2 | yes | yes |
| Modelle/Assistent-Stahl-Rot-low-poly.glb | 56,046 | 7.2 | **missing** | yes |
| Modelle/Assistent-Stahl-Rot-v2.glb | 3,725,408 | 165.7 | yes | yes |
| Modelle/Assistent-Stahl-Rot-v3.glb | 3,725,408 | 171.2 | yes | yes |
| Modelle/Assistent-Stahl-Rot-v4.glb | 3,725,408 | 138.9 | yes | yes |
| Modelle/Assistent-Stahl-Rot.glb | 3,725,408 | 171.2 | yes | yes |
| Modelle/Assistent-Tiefsee-low-poly.glb | 102,476 | 9.9 | **missing** | yes |
| Modelle/Assistent-Tiefsee-v2.glb | 5,415,862 | 185.9 | yes | yes |
| Modelle/Assistent-Tiefsee.glb | 5,415,862 | 213.6 | yes | yes |
| Modelle/Assistent-Tiger-low-poly.glb | 77,552 | 4.5 | yes | yes |
| Modelle/Assistent-Tiger.glb | 842,978 | 70.7 | yes | yes |
