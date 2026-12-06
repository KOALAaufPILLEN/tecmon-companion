# Bergamot wrapper source — MPL-2.0

[`translator-worker.js`](translator-worker.js) is the modified source file used by TecMon's local translator. It remains licensed under the **Mozilla Public License 2.0**, reproduced in [`LICENSE`](LICENSE). The repository's MIT licence does not replace this file's MPL licence. Original authorship and notices are retained.

The source comes from `@browsermt/bergamot-translator` **0.4.9**, upstream commit [`8cc5d0495479c9ec56eafafd6bcd7fb5b929ca98`](https://github.com/browsermt/bergamot-translator/tree/8cc5d0495479c9ec56eafafd6bcd7fb5b929ca98). [`source.json`](source.json) records the verified npm archive integrity, upstream and patched file hashes, and the complete licence's hash and origin.

Line endings and upstream whitespace are preserved so the published bytes match the runtime file; `.gitattributes` prevents checkout conversion for this file and the licence.

TecMon changes exactly one expression in `worker/translator-worker.js`:

```diff
- await readFile(url.pathname)
+ await readFile(require(/* TecMon: Windows-Pfad */ 'node:url').fileURLToPath(url))
```

This converts a file URL to a Windows-compatible filesystem path. The runtime patch is defined by `ENGINE_PATCH` and `patchEngineFile()` in [`chat-translate.mjs`](../../tools/cs2-companion/chat-translate.mjs). No other engine files or model files are modified.

To reproduce this file, verify and extract the archive identified in `source.json`, then apply `patchEngineFile()` to `worker/translator-worker.js`. To check this checked-in source against the runtime patch and recorded hashes without downloading anything:

```sh
node scripts/verify-bergamot-source.mjs
```

The remaining upstream engine source is available at the pinned commit linked above. Model attribution and redistribution notes are in [`docs/licenses/translation.md`](../../docs/licenses/translation.md).
