# My setup & recording guide

**Source version 0.95.1.** See the [changelog](../../CHANGELOG.md).

## Standard smokes with pictures

In **Spiele › CS2 › Granaten-Pakete**, press **Paket laden** for the maps you play. I check the size and SHA-256 of every picture before saving it on your PC. **Ansehen** shows the smokes for T and CT, **In CS2 üben** sends one to your practice server, **Löschen** removes the pack again.

With a pack on your PC, I show one smoke of your side during buy time. The picture stays up for 15 seconds after the round starts. Set **Bild nach Rundenstart zeigen** to „Gar nicht“ or up to 30 seconds to change that. Turn this off under **Rundentipps › Standard-Smokes in der Kaufzeit**.

## Practise a throw

In **Spiele › CS2 › Lineups üben**, choose a map tile and click a violet target or a place name to see the matching throws. Choose **Abwürfe** to start with a gold throwing position. The line connects the two locations. It does not predict the flight path. **Alle Punkte** clears a point selection. **Map wechseln** returns to the seven tiles. Expand **Filter & Suche** to filter by grenade, side, throw type or location.

The three views need an internet connection. I check the photo size and SHA-256 before showing it. The instructions use movement commands recorded in the demo and default key names. Times are relative to mouse release. Very short inputs can fall between ticks. Follow the steps yourself on your own practice server.

**Einzeln üben** replaces your active exercise with that throw. For a sequence, select **Zur Übungsliste** for up to ten throws on the same map, then **Liste übernehmen**. I keep separate drafts for each map until you close the interface. Applying a list uses the existing practice commands and key settings.

## Recording highlights

The built-in labels in the exported video are in English. Your menu language, player names and custom titles stay as you set them.

[← Back to my overview](../../README.md)

**Start → Quick access** opens the clip buffer, recent videos or the crosshair overlay. Press **Ctrl+K** to find another setting. Click the emblem above Search to return to Start. The gold TecMon wordmark and www.TecMon.Online appear in highlight videos and Shorts.

The recorder uses the scene numbers and tick rate in the analysis job. Each camera move belongs to its own scene, including when a victim intro and a different player's recording overlap. With FFprobe available, the recorder checks the video duration and the time of the last marked kill before combining scenes. If the check fails, the log identifies the affected scene and the raw takes stay in the job folder.

I'm TecMon. Let me walk you from setup to your first local recording. The installer asks for your language first and continues in it; parts of my app are still German, so I've included the German labels where you need to click. You can switch my menus to English (or Spanish, French, Portuguese, Polish, Turkish, Russian) under Einstellungen › Figur, Ansicht, Autostart › „Sprache der Oberfläche“. Changes and release history live in [CHANGELOG.md](../../CHANGELOG.md).

In the paint studio, **Designs** shows every base model, including earlier revisions. **Original-Skins** opens the original model's skin gallery. **Passende Augen mitladen** offers the matching LED face when choosing a model, with the option to turn it off; saved custom faces stay intact. The Companion page offers the same option. **TecMon Original** is the first tile in **Augen & Münder**: choosing it restores my original animated face on the original model while keeping your shell paint. Save applies this face choice.

For my new Meshy bodies, open **Anpassen → TecMon gestalten**, choose a base and close the studio before switching.
In **Malstudio → Augen & Münder**, choose one of 23 small LED faces matched to the additional models.
Eyes and resting/speaking mouths stay editable; suitable models have subtle brows or tiny fangs. The existing
original TecMon keeps its active original face. Choosing creates a draft; **Save** applies it. Earlier illustrated
and simple LED drafts stay preserved, hidden from the gallery. Saved custom faces remain intact.
Earlier base revisions remain selectable as **bisherige Version**, with their own paint and original UV layout.

<img src="../../docs/readme/start.svg" width="100%" alt="">

## Settle me in

1. Run setup. Choose your games, then **Videos and stats** (`Videos und Stats`) or **Stats and tips only** (`Nur Stats und Tipps`) for CS2. Pick Simple (`Einfach`) or Advanced (`Erweitert`) view, then review the summary and licences.
2. Use **Change locations** (`Speicherorte ändern …`) to choose another drive. The file picker can reach locations your Windows account can access.
3. Setup opens Microsoft's official installer if a required runtime is missing; it may ask for administrator approval. **Videos and stats** (`Videos und Stats (Videowerkzeuge nachladen)`) asks to download HLAE and FFmpeg from their original providers and verifies their hashes. The Stats-only choice skips video tools; you can add them later in Settings. Without CS2 the same step asks about the clip buffer instead (`Clips aufnehmen (FFmpeg nachladen)`), which downloads only FFmpeg. Every optional package can be left out: game packages, video tools and both extra chat translators, Hy-MT3 (`Ausgewogen`) and Gemma (`Genau`), which download in the background after setup. My complete model, branding and animations are included in every installer.
4. I'll appear on your desktop, with desktop and Start menu shortcuts. Follow my tour or start it again from **Start tour** (`Rundgang starten`). It opens each area for you, so it shows every card your installed packages offer, wherever it lives in the menu.

Steam and CS2 must already be installed for CS2 recording. My private profile lives under `<your data folder>/TecMon-Private`, protected with Windows account permissions. If WebView2 Evergreen is missing, my figure remains available and offers a browser alternative and Microsoft's runtime download.

My current engine doesn't use CS Demo Manager, PostgreSQL or a database password. Older installations keep their old files; I don't start or silently delete them.

## Connect your browser once

1. On **https://tecmon.online**, choose **Connect Companion** (`Companion verbinden`). Allow local access if your browser asks.
2. Compare the numeric code and approve that website in my app. Approval applies to that exact website address and browser, and survives restarts.
3. **Forget connection** on the website removes its browser token. **Revoke connection** in my app disables it permanently.

Chrome and Edge may request local-network access. If you decline, you can still exchange a JSON job and MP4 through Advanced options.

| English name in this guide | Current app label |
| --- | --- |
| Games / Settings | Spiele / Einstellungen |
| Updates & Info | Updates & Info |
| My Stats | Meine Stats |
| Record in CS2 | In CS2 aufnehmen |
| Paint studio / Save | Malstudio / Speichern |

<img src="../../docs/readme/create.svg" width="100%" alt="">

## Give me a moment to record

1. Open a match in the demo manager on TecMon.online. Choose players and scenes, then **Record in CS2**.
2. If a sharecode is available, I fetch the original demo from Valve and unpack it on your PC while it downloads. Otherwise, your browser sends its loaded demo directly to me: up to **2 GB**, in validated chunks up to **4 MiB**.
3. I record, add branding and return the MP4 to the website. Watch the page for progress and errors; my speech bubble also tells you what I'm doing.
4. Use the website's publishing controls for YouTube, with public or private visibility, and optional Discord. I don't receive their account credentials.

Keep Steam signed in and close CS2 before recording. If CS2 is running, I refuse the recording instead of ending your game. Only one download or recording job runs at a time. Navigating away interrupts the page's status display, not the local job.

To keep using your PC, turn on **CS2 beim Aufnehmen verstecken** under Games › CS2 › Recording setup. CS2 then records in a window next to your screens, never minimized, because that takes almost three times as long. If hiding doesn't work on your PC, I record visibly and say so in the job log. Error messages from CS2 always stay on screen. Setting camera points in the game is never hidden.

**Limits:** 500 scenes per job and 20 minutes per single scene; the video itself can be as long as you like. Long videos take a while, because CS2 records in real time, and they need free disk space. HLAE is for offline demo playback; don't use it with matchmaking. A CS2 update may require a newer HLAE build.

### Port 29000

Every CS2 start needs port 29000 for its developer console; the number is fixed inside CS2. Without it, CS2 stops at the error **“VConComm failed to listen on port 29000”** and then crashes. I check the port before I start CS2, wait up to ten seconds if it is only briefly busy, and otherwise tell you why I didn't start.

- **A program uses the port:** close the program I name, then record again.
- **Windows blocks the port** (`Windows sperrt den Port`): no program is using it. Hyper-V, WSL and Docker reserve whole blocks of ports. Restart your PC first; the blocks often move. If that doesn't help, open **Terminal (Administrator)** and run these lines one by one. They release the blocks and keep port 29000 out of them, also after a restart. WSL, Docker and virtual machines lose their network for a moment.

```powershell
net stop winnat
netsh int ipv4 add excludedportrange protocol=tcp startport=29000 numberofports=1 store=persistent
net start winnat
```

To undo it: `netsh int ipv4 delete excludedportrange protocol=tcp startport=29000 numberofports=1 store=persistent`. I never change these Windows settings myself.

### Team videos and cameras

For a Short from one match, choose **Kamera → Kamerafahrten → Heldenbild** on the website. The companion records one still camera twice, with and without the player. After the last burst, the highlighted player appears in the upper view. The lower view keeps playing. The effect is optional and has a separate setting from landscape videos. It requires a clear view and a quiet moment. If it would push the Short past three minutes, the editor skips it.

Multiple selected players, **All players**, or **Selected player's team** are recorded into one MP4 in sequence, with a shared scene budget. Two selected players never share the screen. The optional enemy view is separate: it shows the killed opponent for a moment beside the player, and in Shorts below the player for the whole scene (`enemy-view-v1`). Player transitions add the next name without cutting time from the scenes.

The theme cameras follow your player automatically when there is time between shots. Turn them off separately in the camera menu. The extra effects in `video-edit-v5` and the sound and beat effects in `video-edit-v6` and the returning effects in `video-edit-v7`, including themes that change their effects from scene to scene, work in both landscape and Shorts. With `video-edit-v8` every scene can bring its own effects: the website recognises aces, grenade, smoke, jump, no-scope and other kills and sends a different prepared set for each, so long videos do not repeat themselves. Keep the website and Companion up to date together so the editor can use individual shot ticks, including misses. With older jobs only known marks can be protected.

I support first person, fixed free-camera cuts, smooth paths and follow cameras through my HLAE script. **Set camera in game** lets you save points with **F8**. Fixed-camera plans allow up to 12 cuts per scene; path plans allow up to eight points. X-ray is on by default for demo recording. Browser camera effects, slow motion, music and web overlays are not transferred to native recording.

### When you prefer a file

Export a `.tecmon.json` job from the replay, import it under Advanced options, choose the original demo and confirm the recording. Sharecode exports contain up to ten sharecodes, without API keys or login codes.

### Branding that stays with the video

Rewind builds the opening filmstrip from a scene in the current job. The outro starts on the last recorded scene. Each animation lasts five seconds. The job can pick another look for the intro and the outro: Rewind, Scope, Hologram, Short, which takes about three seconds, Holo map, which shows the map of the match with your way and your kills, or for the intro only Team, which slams in the logo of the team named in a pro demo. Shorts keep the entire gameplay and skip titles that would exceed three minutes. The player card shows the current player, map, kill count and scene number. Both layouts use the gold www.TecMon.Online artwork. Inputs come only from the demo data in the job and stay hidden during deathcams.

The gold-framed address on the player card has room below for up to three animated TecMon badges: the strip unfolds with the first badge, and each badge stamps in at the kill that earned it. TecMon Admin is special and hangs as its own gold tab below the badges. In Shorts the badges and the Admin tab sit in the header, above the timeline, so they never cover the game. A Short plays your own view with the CS2 radar on top and the enemy’s view below it at the same time, both equally large. Without a recorded enemy view, a close-up of your crosshair takes its place. The website derives performance badges from the local demo and can include public badges when you request them. Rewind uses built-in artwork. The FFmpeg fallback displays their English names. For a player change, Rewind shows the next name with the intro’s gold logo, violet light and a filmstrip from the new perspective. The 1.1-second transition preserves both scenes. Without the browser renderer, the filmstrip uses stills from both players.

Rewind renders locally using Microsoft Edge with a temporary profile. It draws and cuts up to six scenes at once, depending on processor threads and memory, and needs space for their temporary layers. Each scene is compressed once and then joined without re-encoding. The job log tells you if the checked FFmpeg branding takes over when Edge or WebGL is unavailable. The raw recordings stay on your PC.

The packs and individual files have pinned SHA-256 values. A native helper opens inputs read-only, verifies them through those handles and holds the handles through rendering. Text is literal UTF-8 with FFmpeg's `drawtext expansion=none`. Only a successfully branded MP4 is offered to the website.

This protects against corrupt downloads and file replacement during rendering, not someone who can change my code or process with sufficient local rights.

<img src="../../docs/readme/play.svg" width="100%" alt="">

## Let me translate your chat

I support [57 languages and 58 variants](../../docs/chat-languages.md) for incoming messages and your replies. Simplified and traditional Chinese have separate models. Engine and models download when needed, are checked and then translate offline.

For CS2, add **`-condebug` to Steam's launch options** so the game writes `console.log`. I read new chat lines from that file, without reading game memory. This is a launch option, not an in-game console command.

For **any other game**, open Übersetzer › Einrichten › „Chat-Übersetzer für alle Spiele“, confirm the notice and turn it on. Switch to the game (borderless or windowed), press **Ctrl+Alt+C** and drag a box around the whole chat history, or click „Chat automatisch finden“: after 5 seconds I take one screenshot (memory only), find the block that looks like a chat and show it as a frame to check and save; „Chat suchen“ in the frame tries again. With „Gefundenen Chat überdecken“ ticked, saving also covers the original chat with the translation. Ctrl+Alt+C in a game without a box searches first, too. I store one box per game program. While that game is in front, I read only that box with the Windows text recognition and translate new lines; images stay in memory and are never saved. If a script such as Cyrillic or Japanese isn't recognised, add that language with “Optical character recognition” in Windows Settings › Time & language › Language, then pick it next to the game in my list. Replies go to the clipboard only; paste them with Ctrl+V.

**Balanced translation (optional):** under Übersetzer › „Lokale Übersetzer“, press „Hy-MT3 laden“ (about 1.35 GB) and pick „Ausgewogen (Hy-MT3)“, the middle stage between Bergamot and Gemma. Hy-MT3 1.8B by Tencent (Apache-2.0) is a pure translation model: on the reference PC about 0.09 s per line on the graphics card and 0.5 s on the processor, with about 1.6 GB of memory. It handles Russian, Polish and Spanish well; Gemma still understands slang and Turkish better. It shares the graphics card choice, the eco-mode switch and the Bergamot fallback with Gemma; a dedicated card with 2.5 GB is enough. „Hy-MT3 entfernen“ deletes only Hy-MT3.

**Precise translation (optional):** under „Übersetzung“ in the same card, pick „Genau (Gemma)“ after pressing „Gemma laden“ (about 5 GB; you can also choose it in the setup, then I load it in the background after the first start). I need your own graphics card with at least 5 GB of memory; on integrated graphics I keep using Bergamot. Once Gemma is loaded, „Grafikkarte“ lets you pin it to one card, for example to keep your gaming card free; „Automatisch“ picks your best dedicated card. Integrated graphics work but are very slow; „Prozessor (CPU)“ keeps every graphics card free and needs about 1.5 s per line. „Abbrechen“ pauses the download, „Gemma laden“ resumes it, „Gemma entfernen“ deletes it. Whenever Gemma fails, Bergamot translates the line.

To keep your own stats from a game without an interface, open Spiele › Für alle Spiele › „Scoreboard für alle Spiele“, confirm the notice, enter your in-game name and press „Spiel hinzufügen“, then switch to the game within 5 seconds. Next to the game pick its scoreboard key (Tab by default) and whether the scoreboard stays open while you **hold** the key or opens and closes on each press (**toggle**). I check only that key and only while that game is in front. When the scoreboard opens I take up to three screenshots, read only your own row (kills, deaths, assists, score, money) with the Windows text recognition and delete the images straight away. Letter keys also fire while you type in chat; I only save values when I really find a scoreboard with your name.

Use my bubble, chat window or optional chat overlay for the results. Replies can be copied or written to my own CFG files for a hotkey you configure. I don't simulate typing into CS2.

Short Romanian greetings such as “salutare”, “te pup” and “vă pup” are recognised as whole phrases, including punctuation and emoticons. In “va pup”, only that phrase gets its missing Romanian “ă” restored. Detection and model quality remain limited; unknown messages stay original. Chat text isn't stored or sent to a translation service.

**Chat translation** and **interface translation** are separate. My models don't translate my menus. The main README and this guide are in English; my menus follow the interface language you pick (German by default), and so do my tips and speech bubbles; only my paint studio and a few error messages are still German. The [localisation plan](../../docs/localization.md) tracks the next small steps.

<img src="../../docs/readme/trust.svg" width="100%" alt="">

## Keep me up to date

Two minutes after startup, then every six hours, I check the latest stable Companion release. I verify its manifest, size and SHA-256 before installation. You can also use **Check for updates** (`Auf Updates prüfen`).

My browser view and native menu distinguish programme checks, waiting with a reason, download progress in percent and MB, checksum verification and the installation handoff. A stalled download fails visibly and releases the busy state so you can retry.

I wait for downloads, recording, the clip buffer and CS2 to finish. This also applies to manual updates, including installations without video tools. Slow but progressing downloads are allowed; a prolonged lack of data triggers a timeout.

The updater waits for my service and figure to close, replaces my own programme files, skips identical files by hash and starts me again. Failed replacement attempts restore the previous files and restart the earlier version. Results are recorded in `update-result.json` in the programme folder. Your tools, credentials, demos, videos and settings stay in place.

If I'm not running, use the small **TecMon-Companion-Update.exe** from the [latest release](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest). Close CS2 and the Companion first. The updater finds my programme folder from the uninstall registration.

### My other components

Under **Settings → Updates & Info → External components**, you'll find installed/latest HLAE and FFmpeg versions, the last check and errors. I check stable original releases at startup, every six hours and before recording or camera work. Hashes are required; FFmpeg also gets an encoder check before replacement. I don't end games or jobs to replace tools, and failed replacements restore the old files.

Missing video tools in a Stats-only installation are added only when you choose to install them. Your browser manages the browser extension separately; updating me doesn't replace that extension.

The small updater preserves existing artwork. Missing model, branding and animation files download from fixed GitHub repository commits and are checked before use. They do not depend on old release attachments. GitHub keeps only the three newest published program releases; Git tags and source history are retained. Update older installations before relying on artwork downloads, because their old download addresses are no longer maintained.

## My local connection, in detail

I listen only on **`127.0.0.1:31977`**. The allowed website origins are `https://tecmon.online`, `https://app.tecmon.app` and `https://tecmon-app.vercel.app`; preview domains aren't automatically allowed.

Pairing uses a code valid for five minutes and your explicit local approval, with at most 16 saved connections. My private profile stores the browser token's SHA-256 and exact origin, not its raw token.

Approved websites can request validated demos and recording scenes, and retrieve their own job state and completed videos. The callout page can also send up to ten grenade lineups to practise (`lineup-practice-v1`): map, grenade, side, position, view angle and throw technique as plain numbers and fixed words, from which I write my own practice cfgs. They can't provide arbitrary local paths, executables, game commands or update packages. `/bridge/state` reports my capabilities; see the [README table](../../README.md#for-the-people-building-me).

## If you're helping build me

Use `scripts/build-companion-installer.ps1`; see [BUILDING.md](../../BUILDING.md). The build checks `windows/dependency-manifest.json`, extracts verified upstream packages and compiles the launcher and setup with the Windows .NET Framework compiler. My Rust demo rewriter is built with `cargo build --locked`.

Run `npm test` from the repository root. Setup tests use their own test data folder. Automated tests don't replace a real CS2 recording check. Don't commit runtime binaries or personal data. Package and attribution records are in `windows/THIRD-PARTY-NOTICES.txt` and `windows/dependency-manifest.json`.

## Choose my shape and paint it


In **Malstudio → Gesicht entwerfen**, paint or load a local PNG separately for eyes, resting mouth and speaking mouth. Shared full-face canvases keep their alignment; tightly cropped artwork can be fitted instead. PNG limits: 32 MB and 4096², reduced to 48 × 32 RGBA per editable layer. Only pixels are saved. Speaking uses the existing animation cadence, not audio lip sync; no speaking layer means the resting mouth stays. Blinking preserves the mouth. Undo/redo, profile saves and design files retain all three layers. Existing one-piece eye packs keep their previous behavior.

Each shape remembers its own saved paint, eyes and materials. My older UV skins stay with **TecMon Original**. Open **Malstudio → Hülle bemalen → Bilder auftragen** to place a PNG/JPEG on the front, left, back and right, with top/bottom available too. You can still paint directly on my 3D shell. Your pictures stay local; I save the projected paint, not their source files. Painting is currently 256², so small details have limited resolution.
