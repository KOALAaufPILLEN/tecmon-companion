# TecMon interface style

The local Companion page, native settings window, quick menu and speech bubble share the website's visual language. Follow these rules when adding or revising an interface.

| Element | Rule |
| --- | --- |
| Surfaces | Cut corners, `border-radius: 0`; use `clip-path` and a border-colour gradient. Existing tokens: `--cut`, `--edge`, `--fill` in `public/style.css`, under `body.desktop-panel.holo`. |
| Corner sizes | Large cards 16 px, rows 9 px, buttons 7 px, fields 6 px, badges 5 px. |
| Colours | Black and deep violet foundations, violet `#a78bfa` edges, meaningful gold `#e8c573` accents. Large cards have gold edges at their two main corners. |
| Selection | A selected tab is a gold parallelogram; enabled options and installed packages have a gold edge. Other options stay violet or neutral. |
| Inputs | Angular fields, dark fill, thin border; gold focus edge. |
| Background | Plain dark background (`--bg`), no starfield since 14 Dec 2026 (user request). Do not add it back. |
| Shapes | Diamond status points and parallelogram tabs. Use the existing angular vocabulary for new controls. |
| Categories | Vertical titles, state on the right, diamond arrow: violet when closed, gold when open. Open categories have a gold edge; keep one open at a time. |
| Motion | Name transitioned properties and use `--tm-dur-*`; never `transition: all`. Press scale is `0.96`, never below `0.95`. Hover effects only for `@media (hover: hover) and (pointer: fine)`; wide cards change colour only. |
| Interaction | Hit targets at least 40 px. Escape closes questions. Avoid Windows default dialogs during a game; the speech bubble never takes focus from CS2. |
| Menus | Area list and folding cards stay as they are. Each area gets a hover submenu (mouse only; Arrow Down and Escape for everyone else) in the companion's own cut-corner style (`--cut`/`--edge`, violet edge, purple fill) with grouped entries: violet diamond (gold when on), name, short hint, state. A click opens exactly that card. Same idea as the website's `NavDropdown` and game selector, without website frames. |
| Identity | Keep the original emblem. Pair it with the gold TecMon wordmark on wide screens. The black stroke follows the letters without a drop shadow. The violet reticle sits in the transparent opening of the o. |
| Navigation | Use one left rail in both the webview and the browser. Highlight the current area in gold. At 914 px and below, keep the emblem, icons and area labels. The emblem takes the user to Start without a page reload. |
| Start | Keep the main action, quick access and status separate. Shortcuts open the same cards used by the submenus. Hide shortcuts when their cards are unavailable. |

The binding repository rules are in [AGENTS.md](../AGENTS.md), under “Oberfläche”. The website repository `tecmon` keeps the fuller design guide in `docs/tecmon-style.md`. Keep both sets of rules in sync when changing the shared style.
