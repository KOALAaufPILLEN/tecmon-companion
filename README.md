<p align="center">
  <img src="docs/readme/tecmon-companion.png" width="230" alt="TecMon, a smiling gold and violet desktop companion">
</p>

<h1 align="center">Hi, I'm TecMon.</h1>
<p align="center"><strong>Your desktop companion for matches, moments and a little personality.</strong></p>
<p align="center">
  <a href="https://tecmon.online/companion">Get me for Windows</a> ·
  <a href="https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest">Latest release</a> ·
  <a href="tools/cs2-companion/README.md">Setup guide</a>
</p>

**Source version 0.95.1.** Changes and release history live in [CHANGELOG.md](CHANGELOG.md).

I live on your Windows desktop. I help turn CS2 demos into highlight videos, translate your match chat locally and keep you company between rounds. You choose my look, my voice and which tools you want to use.

I'm the local companion to [TecMon.online](https://tecmon.online). My app, the website and your game each have a different job:

| You want to… | Here's how I help |
| --- | --- |
| Make a CS2 highlight video | You pick scenes on the website; I download, record and render them on your PC. |
| Review your matches | I open **My Stats** after CS2 closes; your browser analyses and uploads the stats. |
| Understand match chat | I translate locally using Bergamot and show the result in my bubble, chat window or overlay. |
| Save something that just happened | Enable my clip buffer, then press **Ctrl+Alt+T** to save the last moments. |
| Make me your own | Paint my shell, choose eyes and skins, and style my speech bubble. |

**Find your way:** [Get started](#lets-get-started) · [Videos](#lets-make-something) · [Games & chat](#ill-keep-you-company) · [My appearance](#make-me-yours) · [Privacy & updates](#a-little-trust-goes-a-long-way) · [Developers](#for-the-people-building-me)

<img src="docs/readme/start.svg" width="100%" alt="">

## Let's get started

1. **Install me.** Download the [Windows setup](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest/download/TecMon-Companion-Setup.exe) and launch TecMon Companion. I'll appear on your desktop.
2. **Choose what you need.** Pick your games, then **Videos and stats** or **Stats and tips only** for CS2. You can add video tools later. I also ask how much computing power I may use (automatic for your PC, Eco or High-end) and whether you stream, so I can stay out of your stream from the start.
3. **Connect once.** On [TecMon.online](https://tecmon.online), choose **Connect Companion**, compare the code and approve that browser in my app.
4. **Try something.** Open a match in the demo manager, choose your player and scenes, then use **Record in CS2**. Or start with my appearance and chat settings.

My app speaks German by default, and you can switch my menus to **English, Spanish, French, Portuguese, Polish, Turkish or Russian** under Settings › Figure, view, autostart (German: Einstellungen › Figur, Ansicht, Autostart › „Sprache der Oberfläche“). That covers my Companion page, my settings window and my right-click menu; the installer asks for the language on its first page and continues in it. Since I follow the same setting when I talk, my tips, jokes, speech bubbles and Windows notifications switch too. My paint studio still talks German for now, and native speakers haven't reviewed my translations yet. Details and what's next: [localisation](docs/localization.md).

**What you'll need:** Windows x64, Steam and CS2 for CS2 recording, and Microsoft WebView2 Evergreen for my settings window. The installer includes my complete 3D model, branding and animations. It asks whether to download HLAE and FFmpeg for videos or use Stats and tips only. It also explains missing Microsoft runtimes. You'll need an internet connection for setup and downloads.

<details>
<summary><strong>Already have me? Use the update, not a fresh setup.</strong></summary>

[Download the Windows update](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest/download/TecMon-Companion-Update.exe). It replaces my program files and keeps your tools, demos, videos and settings. My automatic updater normally handles this for you. Close CS2 before updating; for a manual update EXE, close the Companion too.

Versioned files, the update manifest and `SHA256SUMS.txt` are in the [latest release](https://github.com/KOALAaufPILLEN/tecmon-companion/releases/latest). The setup also has its own `.sha256` file. See [BUILDING.md](BUILDING.md) for runtime and build requirements.

</details>

<img src="docs/readme/create.svg" width="100%" alt="">

## Let's make something

**You pick the moment. I'll handle the local work.**

Choose players and scenes on TecMon.online. I can fetch the demo through your signed-in Steam account, accept it directly from your browser, record the scenes in CS2 and render a branded MP4. The website shows progress and receives the finished video; my bubble keeps you posted too.

Keep Steam signed in and close CS2 before recording. I won't end a running game to make room. If Windows or another program blocks port 29000, CS2 can't start at all; I check that first and [explain the fix](tools/cs2-companion/README.md#port-29000). Each job supports up to **500 scenes, with no limit on the total length**. CS2 records in real time. Afterwards I brand and cut up to six scenes at once, depending on your processor and memory, and compress the picture only once. You can close the website once the recording has started; the finished video then waits under **Letzte Videos**.

| Make it yours | Available tools |
| --- | --- |
| Camera | First person, fixed free-camera cuts, smooth paths through up to eight points, follow camera, front-facing player intro and camera points saved in CS2 with **F8**. |
| Video style | Rewind uses a filmstrip from your own highlight, a single gold and violet player overlay and intro and outro animations of up to five seconds. Pick from **36 gameplay filters** and apply a separate look to titles. |
| Profile badges | Up to three animated English badges under the gold-framed address, or in the header above the progress line in Shorts. Each badge stamps in at the kill that earned it and stays from then on; roles are there from the start. TecMon Admin gets its own gold tab hanging below the badges, in Shorts at the right end of the same line. The website selects earned badges from match counters and always adds public roles: TecMon Banned first, then only the highest role. The renderer uses only built-in symbols. |
| Intro and outro | Six looks, chosen separately for the start and the end. **Rewind** runs your highlight as a filmstrip, **Scope** searches through a rifle scope, locks on and shatters into the title, **Hologram** builds TecMon and your scenes out of light, **Short** is over in about three seconds, and **Holo map** reads the match itself: the map rises as a hologram from everywhere players walked, the camera flies the way you really took to your first scene, and at the end the same map shows every kill from the video with your kills, headshots and farthest hit. **Team** is an intro for pro demos: when everyone in your video plays for the same known team, its logo slams in by itself, with the team name, opponent, map and players next to it. It knows 61 team logos; they belong to their organisations. All of them use pictures from your own recording and sound effects without music. See [how they work](docs/title-looks.md). |
| Theme cameras | Each of the 56 themes has its own follow camera. A quiet opening, a move between exchanges or a final portrait depends on the available time. Disable automatic moves separately. Manual camera cuts and deathcams take priority. |
| Shot protection | With `video-edit-v5` the website sends demo fire ticks including misses. Around each kill (200 ms before until 220 ms after) and each other known shot (60 ms before until 120 ms after) nothing is painted or distorted in either layout; the film look and the slow motion after a kill keep running. The player card stays above the edit. Older jobs can protect only the events they provide. |
| Edit style | Effects around your kills and optional slow motion at the end of a play and on quick kill streaks, not after every kill. I never paint anything over your shots: muzzle flash, blood and impacts are what CS2 shows. **Calm** moves in softly after a kill, **Cinema** adds bars and a film look, **Hard** adds motion blur at the cuts and tighter scenes. **Fast** keeps only the tighter scenes and a small accent, **Neon** goes violet and pink, **Black and white** brings colour back on each kill, **Retro** looks like an old camera, **Gold** is warm, and **Focus** moves in and darkens the edges after a kill. Six more change the cut itself: **Tempo** runs the whole video fast and drops to normal speed at each kill, **Rewind** winds back and shows the last kill again, **Comic** draws outlines and freezes on hits, **Staccato** plays the hit three times, **Magnifier** opens a zoomed window on the crosshair, and **Split screen** divides the picture into three strips. Slow motion works with all of them. You can also mix your own style on the website from **118 single effects** (film looks, ink and film-burn transitions, heartbeat, silence before the last shot, a picture that splits on the beat, and eight sound effects such as a deep impact, a trailer horn or a rising tone that stops right before the shot) or take one of **27 ready-made themes** there, each a full mix of 10 to 13 effects that build up to the kill and hit on the music. With a current demo the effects react to what really happened: they follow the enemy in the picture, know when you were the last one alive and how much health you had left, and give the most special kill the longest slow motion. If you pick **enemy view** on the website, I also record the last seconds through the eyes of the player you killed and show them for a moment beside your own view: as half of the picture in Split screen, as a small window everywhere else, and with both opponents at once on a double kill. Each enemy view is an extra short recording, so capturing takes a little longer. Choose **camera moves** and I film a few moments again with a moving outside camera in slow motion: a crane shot around a double kill, a descent at the start of a round, a portrait after the last kill, a short orbit, a flight along the line of fire, a whip pan to the opponent, a dolly zoom, a run alongside you, the view over the opponent's shoulder, a drone pull-away or a hero shot, where the picture freezes and you stand out with a glowing outline. The website checks the camera path against the map. Each move requires one extra recording, a hero shot needs two. In Shorts you can opt into one hero shot after the last burst. It fills the upper window while the close-up or opponent view continues below. Other camera moves are available in landscape videos. I never cut a kill, and the player card and address stay readable above every effect. Off unless you choose it on the website. See [how it works](docs/video-edit.md). |
| Soundtrack | Pick one of 22 instrumentals on the website, from drift phonk and drum and bass to nu metal and synthwave. I listen for the shot behind each kill and put it on the strongest accents or on the beat, start the music right after the intro, bring in the big drop with your first kill and duck the music for a moment on every shot. Three volume levels, and no music unless you choose it. The tracks were made with AI for TecMon, and the YouTube description says so. I download only the track you pick, about 1 MB. See [how it works](docs/video-music.md). One video can also switch songs, so each map or section gets its own beat and its own drop. |
| Match moments | Kill badges from **1K** to **ACE**, headshot markers and a named deathcam intro. |
| Video language | Built-in titles and captions use English regardless of menu language. Player names and custom titles keep their original language. |
| Team videos | Several players share the scene budget. Rewind keeps each shot at its original length. Landscape player changes use a 1.1-second gold and violet filmstrip with the incoming player’s name. The FFmpeg fallback uses stills from the adjacent shots. Repeated perspectives and deathcams cut directly. |
| Recording in the background | Off by default, switchable under Games › CS2 › Recording setup („CS2 beim Aufnehmen verstecken“). CS2 then records in a window next to your screens and I hand the focus back to the program you were using. Three scenes took the same time as a visible recording on the developer's PC, with no black or frozen pictures. CS2 may flash up briefly when it starts, it stays in the taskbar, it still needs your processor and graphics card, and you can't play CS2 yourself meanwhile. Switching it off during a recording brings the window back. I only move the window; I don't touch the game's memory and press no keys. |
| Several demos, one video | With `multi-demo-v1` a job can carry scenes from 2 to 10 demos. I record one demo after another, so CS2 starts once per demo, and then cut everything into a single video with one intro and one outro. If one demo fails I continue with the others and name the missing match; after two failures in a row I stop starting CS2. |
| CS2 demo branding | Every recording includes the TecMon watermark, intro and outro. Older jobs with disabled branding also receive all three. Oversized Shorts are rejected before recording. |
| YouTube Shorts | Vertical **1080×1920** video that plays two views at the same time: a slim header with player and badges, your own view on top with the round score, health bar and radar of CS2, and the view of the enemy you are about to get below. Both pictures are the same size and use the full width. The optional key display (keys, mouse and aim trail) sits in the middle across both views as see-through outlines, and pressed keys turn gold. Your health and ammunition stay readable right above it. Only one enemy is shown at a time; on quick kills the picture changes to the next enemy halfway between the two. Words like HEADSHOT or TRIPLE KILL pop up briefly below the radar. Without a recorded enemy view, a close-up of your crosshair fills the lower part. Text and keys stay clear of the area where YouTube puts its title and buttons. Edit styles run inside each view. Intro and outro have their own vertical layout. Rewind reserves five seconds for each title, leaving **2:50** of gameplay within the **3-minute** limit. |
| CS2 music kits | Music kits stay silent in every recording: MVP anthem, round start and end, bomb and ten-second music, deathcam and menu music. Shots, footsteps and voices stay. The setting only applies to my own CS2 config folder for recordings, so your normal CS2 volume stays as it is. My clip buffer records the live game sound, so set music to 0 in CS2 yourself there. |
| Demo inputs | The optional overlay in both formats shows keys and buttons when the job supplies them, including with the FFmpeg fallback. The trail estimates changes in viewing direction. Deathcams hide inputs. I never record keyboard or mouse activity for these displays. |
| Demo cosmetics | Optional skins follow the player holding a picked-up weapon in the recorded scenes. Guns with a chosen skin can carry your own stickers on the five standard positions; they replace the original ones. Gloves follow the agent and defuse kit. Knives use a skeleton present in the demo. When needed, the log reports a matching finish on another model or the original knife. Agent swaps and experimental chicken mode also run on the local demo copy. |

Cosmetic swapping is an optional add-on, off until you acknowledge its notice. Your original demo and live inventory stay unchanged; swapped weapons in the video carry the `www.TecMon.Online` name tag.

### After your match

I can offer a highlight video after Premier, Competitive or Wingman matches. Once you accept and close CS2, I fetch the demo; the website picks a short set of your best moments, with a three-minute scene budget, and handles the connected workflow.

For **My Stats**, I open the website once Steam supplies your recent matches. You can switch this to an ask-first flow or open it manually. Analysis and stats uploads happen in your browser; I show their progress locally.

### Clips beyond CS2

My optional screen-recording buffer keeps the last **10–120 seconds**. Press **Ctrl+Alt+T** to save them. Recording uses NVENC, AMF or Quick Sync where available. Add branding locally, then let the website collect the branded clip for YouTube.

The clip buffer starts **off**. Screen capture does not inject into the game. YouTube and optional Discord publishing belong to the website and your browser settings; I don't receive their account credentials.

<details>
<summary><strong>Recording details and manual workflows</strong></summary>

- My own recording engine needs neither CS Demo Manager nor a database. Old tool folders from earlier installations remain on disk unless you remove them yourself.
- Direct demo fetching for the website streams Valve's file to your browser without saving a demo copy through that path. Your browser unpacks and analyses it.
- If local browser access is unavailable, export a `.tecmon.json` job, import it under the advanced options and select the original demo yourself.
- Existing browser camera effects, slow motion, music from the browser editor and web overlays are not transferred to native recording. X-ray is on by default for demo recording.
- A page change stops the visible status updates, not an already running local job. Publishing is handled on the website.

See the [setup and recording guide](tools/cs2-companion/README.md) for the full flow.

</details>

<img src="docs/readme/play.svg" width="100%" alt="">

## I'll keep you company

### CS2: a little help between rounds

My round tips cover buy decisions, economy, spray patterns, map callouts and habits from a summary of your own matches. I speak during buy time, after your death, at half-time and at match end, with at most three tips per buy phase. Once a round is live and you're alive, I stay quiet.

Optional standing displays include buy time, the planted-bomb timer, round balance and ammunition. These use the official Game State Integration feed and your own player data. You can turn each tip category off.

I also have a callout quiz, a weapon-price quiz, **16 ready-made configs**, and a CS2 crosshair editor with preview, CFG import and export. Its „Folgt dem Rückstoß“ checkbox writes CS2's own `cl_crosshair_recoil` setting, so CS2 itself moves the crosshair with the spray of the AK-47 and every other weapon. My CFG files don't replace your sensitivity or somebody else's config.

**Practising lineups.** In **Spiele › CS2 › Lineups üben** pick a map and side and I take the most common pro grenade lineups from tecmon.online, or the website's callout page sends them to me with „In CS2 üben“. I write my own practice cfgs: one key puts you on the throwing spot and turns your view to the aim point, one goes to the next lineup, one rethrows your last grenade (F5, F6 and F9 by default, because my chat translator uses F7 and F8). „Übungsserver starten“ opens CS2 through Steam on your own practice server; without it you type `exec tecmon_practice` in the console. The teleport only works on your own server with `sv_cheats`, never in matchmaking, and the keys stay as normal CS2 binds until you change them. Each lineup lists how it's thrown (standing, running forward, jump throw, left or right click); where the website has a picture from a practice server, I show the view at release with the aim point and CS2's own trajectory preview. Every few buy times I also show two common pro lineups for your side with a small map; you can turn that off under Rundentipps.

**Grenade packs.** In **Spiele › CS2 › Granaten-Pakete** download a small pack per map (about 2 MB) with the standard smokes for T and CT. During buy time I then show one of them on my own: where to stand, where to aim, how to throw and what the smoke covers, with pictures and a radar cut-out. The first round starts with a smoke, later buy times go through the pack. The picture stays up for 15 seconds after the round starts; change that to anything from not at all to 30 seconds under „Bild nach Rundenstart zeigen“. It goes away earlier when you die, the bomb is planted or you click it. You can turn the smokes off under Rundentipps. The card shows every smoke of a pack and sends one or a whole side to your practice server. Packs exist for Dust II, Mirage, Inferno, Ancient, Anubis, Cache and Nuke; Office, Overpass, Train and Vertigo have no pictures yet. Smoke names and instructions are in German.

### Pick a throw on the map

Open **Spiele › CS2 › Lineups üben** and pick one of the seven radar tiles. Choose a violet landing spot or select a place by name. To start from a throwing spot, choose **Abwürfe** and pick a gold point. **Map wechseln** takes you back to the tiles. You can also open **Pro-Lineups nach Seite** for the most common throws by team.

Browse 1,396 throws from the Singapore Major. Each throw has three demo views and a sequence of movement, jump and mouse commands using the default CS2 keys. The radar and places are available offline. I fetch the selected photo when you open it. Browsing leaves your active practice session alone.

Choose **Einzeln üben** for one throw, or use **Zur Übungsliste** and **Liste übernehmen** for up to ten throws on one map. Two obstructed positions on Dust II are for viewing only. Practice on your own server and throw the grenade yourself.

### Chat, without a translation server

I read CS2's `console.log`, enabled through the **`-condebug` launch option**, and translate with Bergamot on your PC. The selection covers [57 languages and 58 language variants](docs/chat-languages.md), including simplified and traditional Chinese. Models download once when needed; translation then works offline.

I can show translated messages in my bubble, a movable chat window or an overlay. Like CS2, each line starts with `[ALLE]` or `[TEAM]`, and overlay and window list messages directly below each other with the name in its team colour (CT blue, T yellow). CS2's log names no team for all-chat, so I colour only you (from your own GSI) and teammates who used team chat; other names keep your chosen name colour. Write your own reply in TecMon, then copy it or use a configured CFG hotkey. I don't simulate typing into the game. The CS2 chat window works without switching on the chat overlay; you only confirm the overlay notice once.

**Every other game:** turn on „Chat aller Spiele“ (Übersetzer › Einrichten), switch to your game and press **Ctrl+Alt+C**, then drag a box around its chat. I remember one box per game, recognised by its program name. With two or more games the list turns into a menu: pick a game to see its settings, and from eight games on a search field finds it by name. While that game is in front, I photograph only that box every 0.5 to 3 seconds, read it with the **Windows text recognition** (Windows.Media.Ocr) and translate new lines with the same offline Bergamot models. The images stay in memory and are never saved. Translations appear in the chat overlay above the game and in my bubble. With **Cover original chat** switched on, the overlay sits on the bottom of the box you marked, only as tall as the fresh translations, and hides the game's own chat there; with nothing new to show it disappears (if my chat window is on, the window shows again in its usual place), and you can set its opacity from 40 to 100 %; my text recognition still reads the real chat underneath, because Windows leaves that overlay out of screenshots (Windows 10 2004 or newer, recordings and clips still show the original chat). For replies I translate your text and put it on the clipboard; you paste it into the game chat yourself, because I never press keys in a game. Limits: text recognition can misread names or letters, it needs borderless or windowed mode, and Windows reads only scripts whose OCR language is installed (Settings › Time & language › Language). Some anti-cheat systems or tournaments forbid overlays or screen reading, so you confirm a notice first. The same card holds the look of my overlay: font size, colours, shape, a background colour or pattern (carbon, grid, scanlines, dots, starry sky, gradient), any font installed on your PC (lines in Cyrillic, Japanese, Arabic and similar scripts always use the standard font) and ready-made presets. The header reads „TecMon - game - DE“, ending with the language you chose. Under „Chatregeln“ you name the chat channels a game uses: each rule has a name, plain keywords (for example „gruppe, party“), an optional colour and a mode (show, show without translating, hide). Ready-made rules cover all, team, group, guild, raid, local, trade and whisper; every game can get its own set. Matches show „[rule name]“ in front, in the rule's colour. You can enter your own names: your own lines and lines that mention you get a colour of their own, with an optional system sound on a mention. Under „Moderation“ you can hide players (a „Ausblenden“ button next to each message, or a list for all games or one game) and add your own expressions: keep them untranslated (for example gg or callouts), censor them with *** or hide the whole message. Hidden players and messages are dropped before translating. This only changes what I show; the game chat itself stays the same. A test field shows how I read a typed chat line, and a recognised line can be clicked to test it. If you prefer, „Als eigenes Fenster“ shows the translations in a window you can drag anywhere, including another monitor, instead of the overlay on top of the game; it appears while one of your marked games is running. With „Farben aus dem Spiel“ (on by default) I take over the colours the game uses for names and text, such as team or channel colours; white or grey text keeps your own look, and your own lines, mentions and rule colours come first. When the game wraps a line right after „Name@Place:“, I join it with the next line so the message keeps its name and colours when they are detected; the colours stay the same whichever translator (Fast, Balanced, Exact) you use. Without the window, „Overlay verschieben“ lets you drag the overlay to another spot or monitor, and „Nach unten mittig“ puts it back. Windows leaves this window out of screenshots, recordings and streams, so my text recognition never reads it as chat.

Short Romanian greetings such as “salutare” and “te pup” are recognised too. Language detection is still a guess, and slang can trip up a model. Unknown messages stay in their original form. Chat text is neither saved nor sent to a translation service.

#### How fast is it, and what does it cost? (reference PC)

Measured on the developer's gaming laptop (Intel Core i9-13900HX with 32 threads and integrated graphics, 64 GB RAM, NVIDIA GeForce RTX 4080 Laptop GPU with 12 GB, Windows 11) in December 2026. Treat these as a guide, not a promise: your hardware, drivers, the game running at the same time and the length of a line all change the result. CPU load is given as a share of **one** processor core, averaged over 20–30 seconds; memory is the working set; on this CPU, 100 % of one core is about 3 % of the whole processor.

| What | Time per chat line | CPU (one core) | Memory | Graphics memory |
| --- | --- | --- | --- | --- |
| Gemma „Genau“ on the RTX 4080 (Vulkan) | about 0.2–0.3 s | about 7 % (0.22 s of CPU time per line) | about 3.2 GB | about 3.3 GB |
| Gemma „Genau“ on the processor (4 threads) | about 1.2–2.4 s | about 175 % (5.4 s of CPU time per line) | about 5.3 GB (2.7 GB of it its own, the rest the mapped model file) | none |
| Gemma „Genau“ on integrated Intel graphics | about 13 s | about 41 % | about 5.6 GB (shared with the graphics) | uses main memory |
| Hy-MT3 „Ausgewogen“ on the RTX 4080 (Vulkan) | about 0.09 s (median of 22 lines) | not measured | about 1.6 GB | about 1.6 GB |
| Hy-MT3 „Ausgewogen“ on the processor | about 0.5 s (median of 22 lines) | not measured | about 1.6 GB | none |
| Bergamot „Schnell“ (default) | about 0.03 s from English, 0.03–0.05 s from other languages (via English); first line after a language change 0.6–0.7 s | about 1.5 % (0.05 s of CPU time per line) | about 0.25–0.5 GB | none |

| Part that keeps running | CPU (one core) | Notes |
| --- | --- | --- |
| Chat reading for other games (Windows text recognition) | about 7–8 %, about 140 MB | One photo of the marked chat box every 0.5–3 s (adjustable); nothing runs while a recording is active. |
| Me, the desktop figure, with full 3D drawing | about 0.3 % with the mouse still, about 3 % with some and about 17 % with a lot of mouse movement (peaks up to 50 %) | Measured in December 2026 without a game, while I follow the mouse with my eyes; I only draw when something changes. |
| Me in power-saving mode | about 4–5.5 %, about 200 MB (measured before I learned to draw only on change) | Switches on by itself while a game runs („Beim Spielen automatisch sparsam“): known games, games you marked, programs from the game folders of Steam, Epic, GOG, Ubisoft and EA, and games in exclusive fullscreen. Tools you set to „Kein Spiel“ under Settings › Figure never count. |
| Background service (Node) | under 1 %, about 80 MB | |
| Check that keeps my overlays in front of the game | about 0.004 ms per check | Every tick for the first 5 s after a game starts, then at most once a second. |

**Adding it up while you play** (power-saving figure, text recognition every 1.5 s, one short message every 3 s; all Companion processes measured together over 30 s):

| Setup | CPU (one core) | Share of the whole i9-13900HX | Memory | Graphics memory |
| --- | --- | --- | --- | --- |
| Chat reading without translation (added from the parts) | about 14 % | about 0.4 % | about 0.4 GB | none |
| With Bergamot | about 12 % | about 0.4 % | about 0.75 GB | none |
| With Gemma on the RTX 4080 | about 21 % | about 0.7 % | about 3.9 GB | about 3.3 GB |
| With Gemma on the processor | about 190 % | about 6 % | about 6 GB | none |
| With Gemma on integrated Intel graphics (not recommended) | about 65 % | about 2 % | about 6.3 GB | uses main memory |

**Graphics card, power and disk:**

- Gemma on the RTX 4080 keeps the card busy about 4 % on average (short peaks up to 38 %) with one message every 3 s, and 0 % while it waits. Its graphics memory (about 3.3 GB) stays in use until Gemma unloads after a break.
- The whole NVIDIA card drew roughly 10–13 W more while Gemma translated (rough guide only: other programs used the card at the same time).
- I, the desktop figure, use no graphics card and no graphics memory; I draw on the processor.
- Saving memory while you play: with **„Beim Spielen automatisch sparsam“** on, I close my hidden settings window after a minute (it held about 260 MB). Under Translator › Local translators you can also let „Schnell“ (Bergamot) take over from Gemma while you play, which unloads Gemma (it used about 3.5 GB while running) but translates less smoothly; how much memory that saves in total is not measured yet. That switch is off until you turn it on. While it is on, „Ausgewogen“ and „Genau“ are greyed out with a note that „Schnell“ translates during games, and a button „Übersetzer vom Sparmodus ausnehmen“ turns it off right there; I stay in power-saving mode myself either way, only the translator is exempted.
- Disk space: the Companion folder about 2.2 GB, Gemma with llama.cpp about 4.8 GB, Bergamot about 5 MB plus its language models (382 MB on the reference PC with the languages used so far). The update file is about 7 MB.
- Network: translation runs offline; only setup, Gemma and new languages download anything (not measured).
- **Not measured yet:** how many frames per second the Companion costs in a real game.

For a busier or quieter chat: CPU in % of one core ≈ 14 + messages per minute × CPU time per line in ms ÷ 600. Example, Gemma on the RTX 4080 with 20 messages a minute: 14 + 20 × 216 ÷ 600 ≈ 21 %. Divide by the number of threads of your processor for its share of the whole CPU. This only holds while the translator keeps up: lines are translated one after another, so if messages arrive faster than one translation takes, they wait in line instead of raising the load further. Gemma on integrated Intel graphics already fell behind at one message every 3 s (translations arrived 10–38 s late), so I don't recommend it for live chat. If a line waits longer than about 6 s for Gemma, Bergamot translates it instead, and Bergamot unloads itself after 5 minutes without a line to free its memory.

One photo of a 6-line chat box takes the text recognition about 0.03 s. From the moment a line appears in the game until its translation is shown, it took about 3.3 s in the middle (2.4–3.8 s, 23 lines, Gemma on the RTX 4080, reading pause 1.5 s); most of that is waiting for the next photo, so a shorter pause makes it faster and costs more CPU.

Loading Gemma from scratch takes about 15 s; after a short break, when Windows still has the model in memory, the first line takes about 4–5 s. Once, right after a cold start, a single Gemma test on the graphics card used about one full core; this did not happen inside the Companion. Twice the figure briefly used far more (up to about one full core) while the test game was not in focus; the cause isn't known yet. On a weaker PC, keep Bergamot and choose a longer reading pause.

#### Performance presets and a quick test

Under **Settings › Performance and streaming** (Einstellungen › Leistung und Stream) one click sets how much I compute. A preset changes only my figure, the translator stage and how often I read the chat; clip buffer, recordings, overlays and game packages stay as you set them.

| Preset | Figure | Translator | Chat reading |
| --- | --- | --- | --- |
| **Eco** (Sparsam) | simple sprites, stays put, doesn't follow the mouse | „Schnell“ (Bergamot), also while gaming | every 2 s |
| **Balanced** (Ausgewogen, default) | 3D, relaxed movement, eyes follow the mouse, power-saving while gaming | „Ausgewogen“ if downloaded, otherwise „Schnell“ | every 1 s |
| **Gaming** | 3D, stays put, doesn't follow the mouse, power-saving while gaming | „Ausgewogen“ if downloaded, otherwise „Schnell“ | every 1.5 s |
| **High-end** | 3D, relaxed movement, follows the mouse, also while gaming | best downloaded: „Genau“, „Ausgewogen“ or „Schnell“ | every 0.5 s |

The **performance test** reads processor, memory and graphics cards, renders a few figure poses, times one photo of a chat box with the Windows text recognition and translates sample lines with every translator you've downloaded. It then recommends a preset and explains why, for example when a processor with 8 threads or fewer may lose frames in graphically demanding games. Nothing changes until you click **Apply recommendation**, and **Undo** brings back your previous values. I refuse to run the test while a game, a recording or a download is running, because those would skew the result. On first start after setup I pick Eco, Balanced or Gaming from the hardware alone if you chose „automatic“. If you change single values yourself, the card shows „Eigene Einstellung“.

### Other games and overlays

| Tool | What to expect |
| --- | --- |
| Dota 2 package | Optional tips from official GSI, such as last-hit pace, buyback gold and unspent gold. Your own data, during pauses, after death and at match end. Requires Steam's `-gamestateintegration` launch option. |
| Balanced chat translation (optional) | The middle stage „Ausgewogen“: on request I download Hy-MT3 1.8B by Tencent (about 1.35 GB, Apache-2.0), a pure translation model that runs through the same llama.cpp as Gemma. It is quicker and lighter than Gemma (about 0.09 s per line and 1.6 GB on the reference graphics card) and needs a dedicated card with 2.5 GB or the processor. Load, pick and delete it under Übersetzer › Lokale Übersetzer; Gemma and Hy-MT3 are independent. If it fails, Bergamot translates. |
| Precise chat translation (optional) | Bergamot stays my fast default. If you want, I download Gemma 4 E4B (about 5 GB, Apache-2.0) and llama.cpp (MIT) from their original sources, check fixed checksums and then translate chat lines more naturally, slang and typos included, on your own graphics card (5 GB or more; integrated graphics stay on Bergamot unless you pick a card yourself). Choose it in the setup or later under Übersetzer › Einrichten; you can pause, resume or delete the download. Nothing leaves your PC, and if Gemma fails, Bergamot translates. |
| Crosshair overlay | Optional click-through window with shapes, game templates, pixel editing, a pause hotkey and optional CS2 sniper behaviour. |
| Moving crosshair experiment | Input-based sway, lag, movement, sprint, crouch, aim and recoil estimates for games such as Bodycam. Not in CS2: there, CS2's own „Folgt dem Rückstoß“ setting (`cl_crosshair_recoil`) moves the crosshair with the spray. Off by default, with its own notice and calibration area. |
| Valorant and Deadlock | Planned Companion packages; not implemented. |
| Single scenes after a highlight | Next to every finished highlight I keep the single scenes. After each highlight I ask what to do with them: keep the ones you pick and delete the rest, keep them for 24 hours only, or keep them all, and I can remember your choice. The finished highlight is never deleted, and nothing is deleted while a recording runs. |
| Automatic cleanup | On by default, switchable under Games › CS2 › Recent videos („Alte Aufnahmen und Demos selbst aufräumen“). I delete raw files of aborted recordings after 24 hours, single scenes you never answered about after 7 days and demos I downloaded 14 days after their last use. Every item shows its deletion date, with „Behalten“ (keep) and „Jetzt löschen“ (delete now). Finished highlights, scenes you chose to keep, clips from the clip buffer and your own demos stay. |
| Fortnite package (ALPHA) | Finds your own replays in Fortnite's replay folder (`FortniteGame\Saved\Demos`) and, on request, hands them to the connected tecmon.online page, which analyzes them in the browser. Only time and size are shown, never paths. Fortnite has no Game State Integration and uses Easy Anti-Cheat, so I never touch the running game and give no live tips. Map, drop plan and public stats live on the website. |
| Highlights & Clips package | Listed under „Valve“ next to CS2, Dota 2 and Deadlock. Brings FFmpeg for the clip buffer and clip branding in every game, plus HLAE for highlight videos from CS2 demos when the CS2 package is installed. Install or remove it on its own; removing deletes only those tools, never your videos or clips. Automatic highlight videos exist for CS2 only so far. |

**Game and league rules still apply.** Overlays, bomb timers and input-reading tools may be disallowed by an anti-cheat or tournament. An available feature or a passed test is not a guarantee of permission or protection against bans.

<details>
<summary><strong>Defaults, inputs and overlay behaviour</strong></summary>

CS2 is the default game package. Tips, chat translation, post-match highlights and stats prompts are enabled by default; features needing an acknowledgement remain off until you accept their notice. The crosshair overlay and clip buffer start off. Dota 2 and Fortnite are optional packages; for other games, chat translation needs no package, and the clip buffer needs only the Highlights & Clips package (the scoreboard reader is on hold for now).

My chat overlay is click-through and works with CS2 in **borderless fullscreen** while the game is foreground. In exclusive fullscreen, use my Companion window instead. Chat overlay and chat window have separate colours, placement, opacity, text size, line count, display time and five shape options.

The **moving crosshair** is an explicit exception to my normally static overlay: while the experiment and overlay are enabled and the chosen app is foreground, it reads relative mouse movement through Raw Input and only W/A/S/D, Shift, Ctrl, C and the mouse buttons. It's an estimate, with no game-memory access, game input, saved input history or input transmission. I never send input to the game. FACEIT, tournaments or other anti-cheats may still forbid such overlays.

</details>

<img src="docs/readme/style.svg" width="100%" alt="">

## Make me yours

**Gold and violet are my favourites. Your design is welcome too.**

I can float as a live 3D figure or use pre-rendered sprites in **Low process** mode. During games I switch to the lighter display mode. Choose still, relaxed or hyper movement, and adjust my size separately from my bubble and chat.

| Part of me | Things you can change |
| --- | --- |
| Shell | Paint on the 3D model, use six orthogonal side views or project PNG/JPEG pictures onto my shell. |
| Materials & effects | **20 materials**, **24 part effects**, patterns, glow and model effects. Select several areas together, then undo or redo a change. |
| Skins & faces | **42 downloadable original skins**, **10 eye designs** and **23 detailed LED face sets**, plus painted or PNG eyes, separate resting/speaking mouths and editable designs. |
| Speech bubble | Six shapes, nine presets, your own colours and glow, 40–100% opacity, size and position. Drag it to detach it; click it to dismiss it. |
| Info field | Optional movable panel with recent messages, live values and analysis progress. It hides during a live round while you're alive. |
| Personality | Super Nice, Normal, Nerdy or the opt-in **18+ HUAN mode**. This changes my tone, not when I speak or which information I use. |

Choose my **base model** in **Anpassen → TecMon gestalten**: Original, Tiger, Kaiju, Dragon, Amethyst, Orbit, Deep Sea, Steel, Cyber Tigers, skull and bone designs, three Mechas, two Phoenixes, Industry, Reef, Rosegold, Green Crest, Wolf or Scarab. I keep a separate saved look for each model, including your pictures, eyes and material settings. Close the paint studio before switching. My installer includes the models; an updater downloads a missing model only when needed. Earlier model revisions remain selectable as **bisherige Version**, with their own saved looks.

My existing skins stay under **TecMon Original · previous base model** in the paint studio. I only accept a shared design on the base model it was made for. New bases use their own Meshy texture, direct painting and image projection; their additional texture skins will come later.

In the paint studio, **Designs** shows every base model, including earlier revisions. **Original-Skins** opens the original model's skin gallery. **Passende Augen mitladen** offers the matching LED face when choosing a model, with the option to turn it off; saved custom faces stay intact. The Companion page offers the same option. **TecMon Original** is the first tile in **Augen & Münder**: choosing it restores my original animated face on the original model while keeping your shell paint. Save applies this face choice.

In **Augen & Münder**, choose from 23 small, detailed LED faces matched to the additional models. Each has editable eyes and resting/speaking mouths, with subtle brows or tiny fangs where they suit the shell. The existing original TecMon keeps its active original face. Downloading caches artwork; choosing creates a draft and **Save** applies it without changing your shell or base. Earlier illustrated and simple LED drafts are preserved but hidden from the gallery; saved custom faces remain intact.

In **Malstudio → Gesicht entwerfen**, give me separate **eyes**, a **resting mouth** and an optional **speaking mouth**. Paint each layer or choose **PNG hochladen**. Aligned images keep their shared face layout; uncheck the full-face option to fit a tightly cropped motif. Transparent PNGs stay local (up to 32 MB and 4096²); each layer becomes 48 × 32 editable pixels, so fine artwork loses detail. I alternate resting and speaking mouths during my existing speaking animation; this is not audio lip sync. Without a speaking mouth I keep the resting one. Blinking keeps the mouth still. Save, undo and shared design files include the separate layers; older one-piece faces still work.

In **Bilder auftragen**, choose front, left, back or right and load a separate picture for each view. Top and bottom are optional. Drag a picture into place, adjust its size, rotation, opacity or mirroring, and check the result in 3D. Transparent PNGs work as stickers. **Alle Bilder übernehmen** bakes the prepared views into one editable paint draft; you can undo it or keep painting. My LED face stays free for your eye designs. The file picker accepts local PNG/JPEG files up to 32 MB and 4096 × 4096 pixels. Pictures are processed on your PC; saved designs contain the baked paint, not the source file or its path. The current paint format has 256 × 256 texels, so very small details are simplified.

The paint studio keeps changes as a draft until **Save**. You can share a design as a `.tecmon-design` file. While you're painting, my desktop figure pauses and hides so the studio has room to work.

I keep level, mood, energy and friendship locally. Give me an energy snack or play a quick round between matches: reaction test, rock-paper-scissors, aim targets (with misses and accuracy), pattern memory or guess-the-number. Switching games stops the old one cleanly.

<details>
<summary><strong>A quick tour of my menu</strong></summary>

Right-click my figure or tray icon, left-click for my settings window, or open the local Companion page. All lead to **Start, Games, Translator, Customize, TecMon and Settings**. The browser and settings window share one left sidebar with **Search** (Ctrl+K). Select my logo to return to Start without losing edits. Quick access opens the clip buffer, recent videos and crosshair overlay directly. On narrow screens the sidebar keeps an icon and label for each area.

Hover an area in my window and a submenu opens below it, like the game selector on the website, with every option of that area in groups; pick one and I open exactly that card. **Customize** gathers everything you can style: my look, my speech bubble, the crosshair overlay and the in-game CS2 crosshair. **Translator** holds everything for chat translation: setup for any game and for CS2 chat, then the chat overlay and chat window. Things that only exist for one game, such as the in-game CS2 crosshair, live under that game in **Games**, sorted into in game, after the game, videos and extras. Videos belong to their game too: CS2 has highlight videos, recent videos, the recording setup and skins & agents for your videos; Dota 2, Deadlock and Fortnite are marked **ALPHA**; Dota 2 and Deadlock offer clips and replays, Fortnite lists your replays for the website. The clip buffer works for every game and sits under **For all games**.

My settings window sizes itself to your screen, and you can drag any edge to make it bigger or smaller. Under **Games** each game is just a tile with its icon and name; click it to see all its options, click again to fold them away. Mark the options you use most with the star (☆) in the header of each option, right next to on/off, or in the submenu; the ★ at the top of my window (**★ Favoriten** in the browser) then shows only your favorites and switches back to the whole menu. I keep the list locally, the same for my window and the browser. Options with a longer explanation show an **i** left of the star instead of a block of text: point at it (or tap it, or reach it with Tab) and the explanation pops up; Esc closes it. If something goes wrong, the error still shows right in the option.

Pick Simple or Advanced view, replay the guided tour, or set a menu hotkey. My bubble can sit by me, on the CS2 monitor or in both places, without taking focus from the game. It avoids my figure and open menus.

The visual language is shared with the website: a plain dark background, violet edges, gold selections and cut corners. See the [design notes](docs/companion-style.md) if you're building a new screen for me.

</details>

<img src="docs/readme/trust.svg" width="100%" alt="">

## A little trust goes a long way

I run with your Windows account's permissions. My local API listens on **`127.0.0.1:31977`**, checks the host, origin and session token, and asks you to approve each browser connection. Your demo files, recording and encoding stay on your PC; the website only receives results through the permitted workflow.

I don't ship website secrets, YouTube credentials or personal installation files. My chat translators work locally; the one for every game reads only the screen box you marked, keeps it in memory and never saves it. Round tips use your own official GSI data, without reading game memory or injecting into the game. The optional moving-crosshair input behaviour is described above.

**Invisible on stream.** With „TecMon in Aufnahmen und Streams ausblenden“ (Settings › Performance and streaming, also asked in the installer) Windows leaves all my windows out of screen capture: figure, speech bubbles, menu, crosshair, chat overlay and translator. You still see everything on your monitor; OBS, Discord, screenshots, screen sharing and my own clip buffer don't. This uses Windows' display affinity and needs Windows 10 version 2004 or newer; if Windows refuses, the card says so. It's off by default.

**Open source and automated tests aren't an independent security audit.** My [security notes](SECURITY.md) explain the trust boundaries, reporting route and limits in detail.

### Keeping me up to date

I check for a stable update two minutes after starting, then every six hours. I verify the manifest, size and SHA-256, wait for CS2 and local jobs to finish, and restart after replacing my program files. You can disable automatic installation in settings.

My browser and native menu distinguish **checking → waiting → downloading (% / MB) → verifying → starting installation**, with a visible error if something fails. A running CS2 also blocks manual updates. Tools, demos, videos and settings are kept.

HLAE and FFmpeg are checked against stable original releases and are replaced only when idle; failed replacements restore the previous files. The small updater preserves existing artwork; if my model, branding or animations are missing, I fetch the checked files from fixed GitHub repository commits. Skins and eyes also come from the repository with checksums. The browser manages its own extension updates.

GitHub keeps the three newest published program releases. Older releases and their downloads are removed after the repository assets are verified; Git tags and source history remain available. Existing older installations need to update to use the repository download sources. Removing an old download does not patch an installed copy.

## For the people building me

<details>
<summary><strong>Run from source, build Windows, and check the browser bridge</strong></summary>

Use **Node.js 24 or newer**. Runtime code uses built-in Node modules; development dependencies support builds and checks.

```sh
npm ci
npm test
npm start
```

Source mode opens my local web page. Native file dialogs, the desktop figure and a managed installation require the Windows build. See [BUILDING.md](BUILDING.md) for packaging and [AGENTS.md](AGENTS.md) for contribution rules. Merging a new app version to `main` automatically triggers a release.

The website checks `/bridge/state` before using a feature. Existing capability identifiers are kept stable. With `job-progress-v1`, `/bridge/job` also reports the current step, "scene x of y" while recording and branding, elapsed time and, after a failure, the step and my own error message without file paths, so the website can show what a video job is doing even after CS2 has closed. With `job-delete-v1`, the website can ask me to delete a finished job folder (video, single scenes and temporary files of that job) once its upload is confirmed and you chose not to keep the video on your PC; I refuse while I'm working on a video and never touch other jobs. With `cs2-running-v1`, the website can ask me whether `cs2.exe` is still open, so it can remind you to close the game before a recording starts; I only look at the Windows process list and answer yes, no or unknown. With `demo-reuse-v1`, I tell the website whether the demo of a match is already on your PC, so it is only checked briefly instead of being downloaded or transferred again:

| Available when | Capabilities |
| --- | --- |
| Always | `browser-demo-v1`, `demo-reuse-v1`, `xray-v1`, `insights-v1`, `insights-v2`, `demo-fetch-v1`, `job-progress-v1` |
| Managed installation | `job-delete-v1`, `clips-v1`, `video-branding-v1`, `video-style-v1`, `video-filter-v1`, `video-filter-v2`, `kill-badge-v1`, `video-edit-v1`, `video-edit-v2`, `video-edit-v3`, `video-edit-v4`, `video-edit-v5`, `video-edit-v6`, `video-edit-v7`, `video-edit-v8`, `video-edit-v9`, `enemy-view-v1`, `cinema-shot-v1`, `cinema-shot-v2`, `cinema-hero-short-v1`, `title-looks-v1`, `title-looks-v2`, `title-looks-v3`, `demo-moments-v1`, `scenes-100-v1`, `scenes-500-v1`, `multi-demo-v1`, `video-music-v1`, `video-music-v2`, `profile-badges-v1`, `badge-times-v1`, `deathcam-label-v1`, `shorts-v1`, `input-overlay-v1`, `camera-points-v1`, `recorder-internal-v1` |
| Managed installation (camera, highlights and skin setup) | `camera-script-v1`, `camera-session-v1`, `camera-angle-v1`, `auto-highlights-v1`, `skin-swap-setup-v1` |
| Managed installation with CS2 package | `recent-matches-v1`, `stats-progress-v1` |
| CS2 package installed | `lineup-practice-v1` |
| CS2 package installed, on Windows | `cs2-running-v1` |
| Fortnite package installed | `fortnite-replays-v1` |
| Bundled `tecmon-demo-rewriter.exe` also available | `agent-swap-v1`, `chicken-v1`, `chicken-breed-v1` |
| Skin swapping enabled and rewriter present (including scene-based weapon selection and knife animation checks) | `skin-swap-v1`, `skin-swap-v2`, `skin-side-v1`, `skin-legacy-v1`, `skin-stickers-v1`, `skin-vanilla-v1`, `skin-sticker-pick-v1` |
| Agent swapping available: skins and agents for other players who appear in a scene (opponents whose guns get picked up) | `skin-others-v1` |

`npm test` covers local flows, GSI restrictions, config allowlists, translation and more. Windows CI adds native checks; releases add an isolated setup test. Passing these checks doesn't prove every demo will record on every CS2 build.

</details>

## Credits & licences

My own code is [MIT-licensed](LICENSE). The TecMon mascot and logo identify TecMon; this does not grant trademark rights. Third-party components keep their own licences, including MPL, MIT, GPL and AGPL. Redistributors must meet the applicable notice and source obligations.

My local translator uses **Bergamot and Firefox Translations models under MPL 2.0**. TecMon applies a small Windows-path patch to the engine wrapper; the model files are unchanged. See the [translation licence notes and source links](docs/licenses/translation.md) and [third-party notices](tools/cs2-companion/windows/THIRD-PARTY-NOTICES.txt).

<details>
<summary><strong>The projects behind my tools</strong></summary>

- **Node.js** ships with its licence; optional **HLAE** and **FFmpeg** come from their original providers.
- The CS2 recording plugin comes from [AkiVer's CS Demo Manager](https://github.com/akiver/cs-demo-manager) (MIT), pinned with its checksum. TecMon's recording flow follows the upstream 3.20.1 integration, including fix #1483.
- **boiler-writter** (MIT) is downloaded from its pinned npm package for Steam demo fetching.
- [Bergamot](https://github.com/browsermt/bergamot-translator) provides local translation. [Mozilla's model project](https://github.com/mozilla/translations) publishes the model licence explicitly.
- The idea of replacing cosmetics in a demo copy was inspired by **Lyan-edit's CS2-nskinz**. TecMon's demo rewriter is a separate implementation and does not download that project's code.
- My own [demo unpacker](native/bunzip2/bunzip2.rs) (MIT, Rust compiled to WebAssembly) unpacks the `.dem.bz2` files from Valve on your PC; if it can't start, my JavaScript version takes over.
- My own [demo rewriter](native/tecmon-demo-rewriter) (MIT) uses [Artem Rupasov's source2-demo](https://github.com/Rupas1k/source2-demo) (MIT or Apache-2.0).
- Radar images aren't bundled. An existing CS Demo Manager installation can provide them; otherwise I fetch the website's own 512-pixel radar for that map once from tecmon.online (fixed address, size and checksum). Without either, map tips use text.

Pinned packages and attribution are recorded in [THIRD-PARTY-NOTICES.txt](tools/cs2-companion/windows/THIRD-PARTY-NOTICES.txt) and [dependency-manifest.json](tools/cs2-companion/windows/dependency-manifest.json).

</details>
