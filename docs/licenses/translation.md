# Local translation: licence and source

Bergamot and the Firefox Translations models used by TecMon are available under the **Mozilla Public License 2.0 (MPL-2.0)**. This permits use in TecMon, including commercial use and redistribution, subject to the MPL's notice and source requirements. TecMon's own, separate files remain MIT-licensed.

## Engine

TecMon downloads `@browsermt/bergamot-translator` **0.4.9** from its fixed npm archive and verifies the SHA-512 integrity recorded in [`ENGINE`](../../tools/cs2-companion/chat-translate.mjs). The [package metadata](https://registry.npmjs.org/@browsermt/bergamot-translator/0.4.9) declares MPL-2.0 and identifies upstream commit `8cc5d0495479c9ec56eafafd6bcd7fb5b929ca98`.

- [Upstream source at the package commit](https://github.com/browsermt/bergamot-translator/tree/8cc5d0495479c9ec56eafafd6bcd7fb5b929ca98)
- [Upstream MPL licence at that commit](https://github.com/browsermt/bergamot-translator/blob/8cc5d0495479c9ec56eafafd6bcd7fb5b929ca98/LICENSE)
- [TecMon's modified wrapper source and complete licence](../../third_party/bergamot/README.md)

The engine is **not entirely unmodified**: `patchEngineFile()` changes one expression in `worker/translator-worker.js` from `readFile(url.pathname)` to `readFile(require(/* TecMon: Windows-Pfad */ 'node:url').fileURLToPath(url))`. This lets Node read Windows paths correctly. The actual patched file is published under MPL-2.0 in `third_party/bergamot/`; the rest of the downloaded package is unchanged.

## Models

Mozilla explicitly states that its Firefox Translations **model files** are MPL-2.0 in the [model project's README](https://github.com/mozilla/translations#firefox-translations). The [archived Firefox Translations models repository](https://github.com/mozilla/firefox-translations-models) also includes the [MPL-2.0 licence](https://github.com/mozilla/firefox-translations-models/blob/main/LICENSE).

TecMon downloads unchanged model, vocabulary and shortlist files from the Bergamot/Firefox Translations locations recorded in [`chat-models.mjs`](../../tools/cs2-companion/chat-models.mjs), including the legacy Bergamot S3 store and Mozilla's model CDN. That catalogue records fixed file sizes and SHA-256 checksums. TecMon neither trains nor modifies these model files. Hosting on a particular CDN is not itself a licence grant; the project's published model licence is the basis for using them.

## Redistribution

The [MPL-2.0 text](https://www.mozilla.org/en-US/MPL/2.0/) is authoritative. In particular, sections 3.1–3.4 require the applicable source to remain available under MPL, recipients to be told how to obtain it, and licence notices to be preserved. Section 3.3 allows a larger work to use other terms for its separate files. Mozilla explains this file-level scope in its [MPL FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/).

Keep the [shipped third-party notices](../../tools/cs2-companion/windows/THIRD-PARTY-NOTICES.txt), the complete licence and the modified wrapper source available when redistributing TecMon. If the engine version, patch or model provider changes, update the corresponding provenance and notices with that change. These notes cover local translation; other bundled tools retain their own licences.

## Optional: precise translation with Gemma (since 0.71.0)

Only downloaded when the user picks “Genau (Gemma)” in the Companion or the matching setup option. Nothing of it is in
the TecMon executables.

| Part | Source (fixed) | Licence | Check |
| --- | --- | --- | --- |
| Gemma 4 E4B, Q4_K_M GGUF (4,977,171,584 bytes) | `huggingface.co/unsloth/gemma-4-E4B-it-GGUF`, revision `bfc15c382204943c3a8fff0c750b94ae2364d7a3` | Apache-2.0 (Google; Unsloth quantisation) | SHA-256 `85a896a0…cd1fab87` |
| Hy-MT3 1.8B, Q4_K_M GGUF (1,348,432,160 bytes), stage “Ausgewogen” since 0.71.9 | `huggingface.co/tencent/Hy-MT3-1.8B-GGUF`, revision `02969629feae5b30a9c084179517a5de188f8862` | Apache-2.0 (Tencent, [LICENSE.txt](https://github.com/Tencent-Hunyuan/Hy-MT3/blob/main/LICENSE.txt)) | SHA-256 `bae6e591…c399a942` |
| llama.cpp `b12418`, `llama-b12418-bin-win-vulkan-x64.zip` | `github.com/ggml-org/llama.cpp/releases` | MIT | SHA-256 `528df34c…f36034a4` |

Full values are in `tools/cs2-companion/chat-gemma.mjs` (`GEMMA_PACKAGES`). All are used unchanged and each model is downloaded only when its own button is pressed. The Apache-2.0
licence requires passing on the licence text and notices when redistributing; TecMon does not redistribute the model,
the user downloads it from the original source, and the shipped third-party notices name source and licence.
