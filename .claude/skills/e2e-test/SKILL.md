---
name: e2e-test
description: "Browser-Test der Companion-Seite (127.0.0.1:31977) mit Playwright im unsichtbaren Browser: Dienst mit leerem Testprofil starten, Menü und Karten durchklicken, Konsolenfehler sammeln, Breite 980 und 470 px prüfen. Nutzen nach Änderungen an public/menu.js, public/app.js, index.html oder style.css."
argument-hint: "[<bereich> | <karten-id> | breiten]"
---

<!-- Angepasst aus dem Skill „e2e-testing“ von ECC (MIT, © 2026 Affaan Mustafa, Commit 88e768f),
     siehe .claude/licenses/ecc-MIT.txt. Für den TecMon Companion umgeschrieben. -->

# Browser-Test der Companion-Seite

Prüft die Web-Oberfläche, die auch im Linksklick-Fenster läuft. Die native Figur (`TecMon.cs`) prüfen weiter nur ihre
Selbsttests unter Windows; dieser Test ersetzt sie nicht.

## 1. Dienst isoliert starten

Nie das echte Profil des Nutzers verwenden. Unter Linux reicht ein leerer Ordner als `LOCALAPPDATA`:

```bash
D=$(mktemp -d)
LOCALAPPDATA=$D timeout 120 node tools/cs2-companion/server.mjs > /tmp/companion.log 2>&1 &
```

Ohne `--open` öffnet sich kein Browser. „Bereit nach N s“ im Protokoll abwarten. Keine Spiel-, Download- oder
Update-Knöpfe drücken, die ins Netz gehen oder Dateien außerhalb des Testordners anlegen.

## 2. Ablauf

Wegwerf-Skript `/tmp/companion-e2e.cjs` außerhalb des Repos (`node /tmp/companion-e2e.cjs`; CommonJS, weil `require`
den vorinstallierten Playwright von überall findet):

```js
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  for (const width of [980, 470]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("http://127.0.0.1:31977/");
    await page.locator(".cockpit-rail").waitFor();
    const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await page.screenshot({ path: `/tmp/companion-${width}.png` });
    console.log(width, { seitwaerts: over, errors });
  }
  await browser.close();
})();
```

- Pflicht nach Menüänderungen (`AGENTS.md`): bei 980 px und ≤ 470 px kein Seitwärtsscrollen, Untermenüs nicht hinter
  `#work-footer`.
- Karten über ihre feste Kennung ansteuern (`#cs2-lineups`, `#screen-chat` …) oder per Sprung-Hash; Texte nur mit
  `TecMonI18n.text()`-Logik vergleichen, weil die Anzeige übersetzt sein kann.
- Sprache testen: in `desktop.json` des Testprofils `language` setzen und neu starten.
- Auf Zustände warten (`waitFor`), nie feste Pausen. Screenshots für den Nutzer mit `deviceScaleFactor: 2`.

## 3. Bericht

| Ablauf | Breite | Ergebnis | Konsolenfehler | Bild |
|---|---|---|---|---|

Danach nennen, was nur am Windows-PC prüfbar ist (Figur, Overlays, Hotkeys, Spiel im Vordergrund). Den Dienst am Ende
über seine Prozess-ID beenden und den Testordner löschen.
