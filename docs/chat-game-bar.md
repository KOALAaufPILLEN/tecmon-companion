# Fullscreen chat display: Xbox Game Bar

Status, 12 December 2026: investigated, **not implemented or shipped**. The regular Companion overlay still needs
windowed/borderless mode. Do not label this release as supporting exclusive fullscreen or guaranteeing no bans.

Microsoft provides an official [Game Bar widget SDK](https://learn.microsoft.com/en-us/xbox/game-bar/).
The suitable extension is a separate UWP/XAML widget, pinned by the user, with Game Bar click-through enabled.
Keep translation and the user-approved OCR region in the Companion. Send only transient translated lines,
appearance and enabled state to the widget; the widget does not access the game. Existing regular overlays remain
available for borderless games. Avoid duplicate output by choosing one display at a time.

The desktop connection is an actual packaging task, not a Discord integration or simply another topmost window.
Microsoft documents [desktop IPC and package identity restrictions](https://learn.microsoft.com/en-us/xbox/game-bar/guide/communicating-apps).
Prefer an MSIX package with a small full-trust bridge and an App Service. Authenticate the package identity;
do not expose the Companion session token to arbitrary packages, add unauthenticated localhost endpoints,
disable loopback isolation or introduce game hooks. An unpackaged desktop integration may require Store policy
exceptions. Decide package identity, signing, install/update distribution and Store requirements before shipping.
Use the official [samples](https://github.com/microsoft/XboxGameBarSamples) as the implementation reference.

Unitra's [fullscreen widget](https://unitra.ai/fullscreen-game-translator/) demonstrates this product flow.
Its documented requirement is that Game Bar must open in the game. This is not support for every game.
Discord's [current overlay](https://support.discord.com/hc/en-us/articles/25289844838551--Known-Issue-Game-Overlay)
does not support true exclusive fullscreen, so it is not the selected path.

Rendering subtitles over fullscreen does **not** make the current GDI OCR capture work in every fullscreen game.
Check display and reading separately. A black/blocked frame must produce a clear unavailable state, never a hook,
injection or workaround against game restrictions. If a widget covers the read region, confirm that capture still
reads the source rather than its own translations; otherwise use a separate area and report the limitation.

Acceptance before release:

- Signed install/update/uninstall without changing game files or Windows security settings.
- Explicit enablement, pinning and click-through; movable/resizable bounds and matching text/colours.
- Only active for a chosen foreground game; clear immediately on disable, disconnect and recording.
- Local identity-checked transport, bounded payloads, no stored chat or screenshots, no secret in widget URLs.
- Real tests in windowed, borderless and exclusive fullscreen on the target Windows/Game Bar versions, including
  alt-tab, multiple monitors and blocked capture. Document tested games and failures.

Valve documents [Trusted Mode](https://help.steampowered.com/en/faqs/view/09a0-4879-4353-ef95)
and [VAC](https://help.steampowered.com/en/faqs/view/571A-97DA-70E9-FF74), but these are not an approval of TecMon.
An external display with no game-memory access or injection is the intended design. Neither an official Windows
SDK nor this design is a blanket anti-cheat or tournament approval.
