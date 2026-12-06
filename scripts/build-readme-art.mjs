import { mkdir, writeFile } from "node:fs/promises";

// Small, self-contained SVGs render directly in GitHub READMEs.
const themes = [
  ["start", "LET'S GET STARTED", '<path d="M-12-19 20 0-12 19Z"/>'],
  ["create", "LET'S MAKE SOMETHING", '<path d="M-23-15H10V15H-23Z M10-7 26-15V15L10 7"/>'],
  ["play", "I'LL KEEP YOU COMPANY", '<path d="M-25-14H25V14H-25Z M-15-6V6 M-21 0H-9 M12-4H13 M19 4H20"/>'],
  ["style", "MAKE ME YOURS", '<path d="M-23 20-10-10 4 4Z M-10-10 4 4 24-16 10-30Z"/>'],
  ["trust", "A LITTLE TRUST GOES A LONG WAY", '<path d="M0-25 23-15V1Q23 19 0 29Q-23 19-23 1V-15Z M-11 0-2 9 14-9"/>'],
];
await mkdir(new URL("../docs/readme/", import.meta.url), { recursive: true });
for (const [id, title, icon] of themes) {
  const stars = Array.from({ length: 42 }, (_, i) => {
    const x = (i * 193 + 31) % 1200, y = (i * 71 + 9) % 128;
    return `<circle cx="${x}" cy="${y}" r="${i % 7 === 0 ? 1.6 : .8}" fill="${i % 6 === 0 ? "#e8c573" : "#c4b5fd"}" opacity="${.2 + i % 4 * .15}"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="132" viewBox="0 0 1200 132" role="img" aria-labelledby="title">
<title id="title">${title}</title>
<defs><radialGradient id="glow"><stop stop-color="#552579" stop-opacity=".65"/><stop offset="1" stop-color="#09070f" stop-opacity="0"/></radialGradient><linearGradient id="edge"><stop stop-color="#e8c573"/><stop offset=".4" stop-color="#a78bfa"/><stop offset="1" stop-color="#a78bfa" stop-opacity=".1"/></linearGradient></defs>
<path d="M18 1H1199V113L1181 131H1V19Z" fill="#09070f" stroke="#493461"/>
<ellipse cx="260" cy="66" rx="380" ry="110" fill="url(#glow)"/>${stars}
<path d="M20 20H80 M20 20V43 M1120 112H1180V89" fill="none" stroke="#e8c573" stroke-width="2"/>
<path d="M148 97C340 106 700 40 1158 64" fill="none" stroke="url(#edge)" stroke-width="1" opacity=".55"/>
<g transform="translate(100 66)" fill="none" stroke="#e8c573" stroke-width="2.5" stroke-linejoin="miter">${icon}</g>
<text x="160" y="73" font-family="Segoe UI,Arial,sans-serif" font-size="25" font-weight="700" letter-spacing="3" fill="#f3e5b9">${title}</text>
<path d="M150 91H530" stroke="url(#edge)"/>
</svg>\n`;
  await writeFile(new URL(`../docs/readme/${id}.svg`, import.meta.url), svg);
}
