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
