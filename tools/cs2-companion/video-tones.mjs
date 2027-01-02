/**
 * Filmlooks des Effekt-Modus (`video-edit-v4`). Jeder Look ist ein Rezept aus Zahlen: Es wird einmal je Szene auf eine kleine
 * Farbtafel gerechnet und dann Bild für Bild nur noch nachgeschlagen (`haldclut`), ohne Bilddatei. So gehen echte
 * Filmkurven mit tiefem Schwarz und getrennten Farben für Schatten und Lichter, und trotzdem bleibt es schnell.
 * Danach kommt für alle derselbe Abschluss: Licht blüht an hellen Stellen leicht auf, der Rand wird dunkler, feines Korn.
 */
const n = (value) => Number(value.toFixed(4)).toString();
/** Farbton auf gleiche Helligkeit bringen: Die Farbe ändert sich, das Licht im Bild nicht. */
const even = ([r, g, b]) => {
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r / light, g / light, b / light];
};

/**
 * `gain` Belichtung, `pivot`/`slope` die Filmkurve, `own` Anteil der eigenen Farben, `cool`/`warm` Farbton dunkler und heller
 * Stellen, `apart` in welchem Bereich sie ineinander übergehen, `dark`/`light` Farbstich ganz unten und ganz oben,
 * `keep` eine Farbe, die kräftig stehen bleibt. `glow` ist das Aufblühen heller Stellen, `rim` der dunkle Rand, `grain` das Korn.
 */
export const TONES = Object.freeze({
  blockbuster: { gain: 1.06, pivot: 0.45, slope: 6.4, own: 0.62, cool: [0.72, 1.01, 1.1], warm: [1.02, 1, 0.97], apart: [0.08, 0.92], dark: [-0.004, 0.006, 0.012] },
  midnight: { gain: 0.9, pivot: 0.51, slope: 6.4, own: 0.42, cool: [0.72, 0.92, 1.16], warm: [1.04, 1, 0.92], apart: [0.2, 1], dark: [0, 0.003, 0.012], glow: [0.62, 0.3], rim: 4.6 },
  noir: { gain: 1.08, pivot: 0.48, slope: 9, own: 0, cool: [0.97, 0.99, 1.05], warm: [1, 1, 0.98], keep: { over: 2.3, width: 0.9, from: 55, tint: [1.45, 0.08, 0.08] }, glow: [0.5, 0], rim: 4.4, grain: 9 },
  steel: { gain: 1.05, pivot: 0.47, slope: 8, own: 0.2, cool: [0.84, 0.99, 1.1], warm: [1.01, 1, 0.97], apart: [0.2, 1], dark: [0, 0.004, 0.012] },
  cyber: { gain: 0.94, pivot: 0.48, slope: 7, own: 0.28, cool: [0.86, 0.62, 1.38], warm: [1.38, 0.74, 1.14], apart: [0.14, 0.76], light: [-0.14, 0.12, 0.06], dark: [0.014, 0, 0.024], glow: [0.62, 0.2], rim: 4.6 },
  dusk: { gain: 1.03, pivot: 0.46, slope: 6.5, own: 0.58, cool: [1.06, 0.84, 1.16], warm: [1.1, 0.98, 0.88], apart: [0.1, 0.9], dark: [0.018, -0.004, 0.02], glow: [0.55, 0.35] },
  celluloid: { gain: 1.05, pivot: 0.46, slope: 7, own: 0.6, cool: [0.84, 1.04, 1], warm: [1.01, 1.01, 0.95], apart: [0.1, 0.9], dark: [0, 0.012, 0.01], glow: [0.5, 0.35], grain: 9 },
  bleach: { gain: 1.14, pivot: 0.48, slope: 9.5, own: 0.34, cool: [0.9, 1, 1.08], warm: [1.05, 1, 0.9], apart: [0.4, 0.9], grain: 8 },
  cctv: { gain: 1.06, pivot: 0.45, slope: 7, own: 0.06, cool: [0.72, 1.08, 0.86], warm: [0.9, 1.05, 0.92], apart: [0.5, 1], dark: [0, 0.016, 0.01], glow: [0.4, 0], rim: 4.2, grain: 10 },
  twotone: { gain: 1, pivot: 0.47, slope: 6.8, own: 0.16, cool: [1, 0.68, 1.42], warm: [1.16, 1, 0.66], apart: [0.16, 0.86], dark: [0.014, -0.004, 0.022] },
  fever: { gain: 1.05, pivot: 0.48, slope: 8.2, own: 0.16, cool: [1.95, 0.72, 0.78], warm: [1.1, 1, 0.84], apart: [0.16, 0.6], dark: [0.022, -0.004, 0.002], glow: [0.5, 0.4], rim: 4.4, grain: 8 },
  // Hell und klar statt düster: kräftige eigene Farben, tiefes Schwarz, kaum Rand und kaum Korn.
  vivid: { gain: 1.3, pivot: 0.43, slope: 7, own: 0.96, cool: [0.86, 1, 1.15], warm: [0.96, 1, 1.07], apart: [0.1, 0.9], dark: [0, 0.002, 0.006], glow: [0.4, 0.1], rim: 9, grain: 3 },
  // Unterlagen für Effekte mit eigenem Bild, nicht einzeln wählbar.
  stage: { gain: 1.1, pivot: 0.49, slope: 7.2, own: 0.5, cool: [0.86, 0.97, 1.1], warm: [1.01, 1, 0.98], apart: [0.15, 1], dark: [0, 0.003, 0.012], glow: [0.5, 0.35] },
  ash: { gain: 0.96, pivot: 0.48, slope: 7.4, own: 0.34, cool: [0.92, 0.95, 1.05], warm: [1.14, 0.99, 0.82], apart: [0.2, 0.95], dark: [0.006, 0.002, 0.01], glow: [0.5, 0.35], rim: 4.6 },
  frost: { gain: 1.16, pivot: 0.46, slope: 6.4, own: 0.12, cool: [0.86, 0.98, 1.14], warm: [1.02, 1, 0.98], apart: [0.5, 1], dark: [0, 0.008, 0.014] },
  wet: { gain: 1, pivot: 0.48, slope: 7.4, own: 0.55, cool: [0.8, 1, 1.02], warm: [0.97, 1.01, 1], apart: [0.45, 1], dark: [-0.004, 0.01, 0.022], glow: [0.62, 0], rim: 4.6 },
  silver: { gain: 1.08, pivot: 0.48, slope: 9, own: 0.03, cool: [0.93, 1, 1.08], warm: [1.03, 1, 0.93], apart: [0.35, 0.95], dark: [0, 0.002, 0.008], glow: [0.6, 0.1], rim: 4.2, grain: 10 },
  ember: { gain: 1.05, pivot: 0.46, slope: 6.9, own: 0.6, cool: [1.14, 0.92, 0.95], warm: [1.08, 1, 0.9], apart: [0.1, 0.9], dark: [0.022, 0.004, 0.01], glow: [0.55, 0.35], grain: 9 },
  sun: { gain: 1.03, pivot: 0.46, slope: 6.6, own: 0.66, cool: [0.95, 0.97, 1.05], warm: [1.07, 1, 0.9], apart: [0.1, 0.9], dark: [0.01, 0.004, 0.01], glow: [0.6, 0.35] },
  club: { gain: 1.08, pivot: 0.47, slope: 7.2, own: 0.66, cool: [1.12, 0.82, 1.14], warm: [1.02, 0.995, 0.985], apart: [0.08, 0.62], dark: [0.016, -0.004, 0.018], glow: [0.6, 0.15], rim: 4.8 },
  tube: { gain: 1.1, pivot: 0.44, slope: 6.4, own: 0.6, cool: [0.84, 1.03, 1.08], warm: [1, 1, 0.98], apart: [0.15, 0.95], dark: [0.008, 0.01, 0.014], glow: [0.5, 0.15] },
});

/** Rezept als `geq` für die Farbtafel; gerechnet wird ein einziges kleines Bild. */
function table({ gain = 1, pivot = 0.45, slope = 7, own = 0.3, cool, warm, apart = [0.3, 0.8], dark = [0, 0, 0], light = [0, 0, 0], keep = null }) {
  const base = 1 / (1 + Math.exp(slope * pivot)), top = 1 / (1 + Math.exp(-slope * (1 - pivot)));
  const low = even(cool), high = even(warm);
  const channel = (i) => {
    const steps = [
      "0*st(3,(0.2126*r(X,Y)+0.7152*g(X,Y)+0.0722*b(X,Y))/255)",
      `0*st(0,(1/(1+exp(${n(-slope)}*(ld(3)*${n(gain)}-${n(pivot)})))-${n(base)})/${n(top - base)})`,
      `0*st(7,clip((ld(0)-${n(apart[0])})/${n(apart[1] - apart[0])},0,1))`,
      "0*st(7,ld(7)*ld(7)*(3-2*ld(7)))",
      `0*st(1,min(2.6,${"rgb"[i]}(X,Y)/255/max(0.02,ld(3))))`,
      ...(keep ? [`0*st(8,clip((r(X,Y)/max(1,max(g(X,Y),b(X,Y)))-${n(keep.over)})/${n(keep.width)},0,1)*clip((r(X,Y)-${keep.from})/30,0,1))`] : []),
    ];
    const tinted = `ld(0)*(1+(ld(1)-1)*${n(own)})*(${n(low[i])}+${n(high[i] - low[i])}*ld(7))`;
    const kept = keep ? `(${tinted})*(1-ld(8))+ld(8)*r(X,Y)/255*${n(keep.tint[i])}` : tinted;
    return `${steps.join("+")}+255*clip(${kept}+${n(dark[i])}*pow(1-min(1,ld(0)),4)+${n(light[i])}*pow(min(1,ld(0)),2),0,1)`;
  };
  return `geq=r='${channel(0)}':g='${channel(1)}':b='${channel(2)}'`;
}

/** Nur die Farben. Das Stück gehört mitten in eine Filterkette; `id` muss im ganzen Auftrag einmalig sein. */
export const toneColours = (tone, id) =>
  `format=rgb24[${id}j];haldclutsrc=level=6:d=1,trim=end_frame=1,format=gbrp,${table(TONES[tone])},format=rgb24[${id}t];[${id}j][${id}t]haldclut=clut=first,format=yuv420p`;

/** Farben samt Abschluss. `glow` = [Stärke, Wärme]: an hellen Stellen blüht das Licht auf, warm wie auf Film oder neutral. */
export function toneChain(tone, id, { width, height, px }) {
  const { glow: [glow, heat] = [0.5, 0.25], rim = 5, grain = 6 } = TONES[tone];
  const side = (value) => 2 * Math.round(value / 8);
  return `${toneColours(tone, id)},split[${id}a][${id}b];` +
    `[${id}b]scale=${side(width)}:${side(height)}:flags=fast_bilinear,format=yuv444p,shuffleplanes=0:0:0,` +
    `lutyuv=y='clip((val-150)*${n(glow * 1.9)},0,120)':u='128-clip((val-150)*${n(glow * heat * 0.7)},0,34)':v='128+clip((val-150)*${n(glow * heat * 0.8)},0,38)',` +
    `gblur=sigma=${n(Math.max(1, px(30) / 4))},scale=${width}:${height}:flags=fast_bilinear,format=yuv420p[${id}g];` +
    `[${id}a][${id}g]blend=c0_mode=screen:c1_mode=grainmerge:c2_mode=grainmerge,vignette=angle=PI/${n(rim)},noise=c0s=${grain}:c0f=t+u`;
}
