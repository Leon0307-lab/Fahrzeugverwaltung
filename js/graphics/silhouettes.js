// Eigene Fahrzeugskizzen als reine Pfaddaten. Bildschirm (SVG) und PDF zeichnen
// exakt dieselben Pfade, dadurch verändert sich die Darstellung beim Export nicht.
const K = 0.5523;
const kreis = (x, y, r) => `M${x - r},${y} C${x - r},${y - r * K} ${x - r * K},${y - r} ${x},${y - r} C${x + r * K},${y - r} ${x + r},${y - r * K} ${x + r},${y} C${x + r},${y + r * K} ${x + r * K},${y + r} ${x},${y + r} C${x - r * K},${y + r} ${x - r},${y + r * K} ${x - r},${y} Z`;
const box = (x, y, w, h, r = 0) => `M${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} L${x + r},${y + h} Q${x},${y + h} ${x},${y + h - r} L${x},${y + r} Q${x},${y} ${x + r},${y} Z`;
// Alle Befehle (M L C Q) bestehen aus x,y-Paaren, Spiegeln ist daher trivial.
const spiegeln = (d, w) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${Math.round((w - x) * 100) / 100},${y}`);

const W = '#ffffff', G = '#e3e8ee', D = '#3a3f46';
const p = (d, fill = W) => ({ d, fill });

const seite = [
  p('M12,112 C10,96 16,86 34,82 L108,70 C132,48 158,34 196,32 L284,32 C316,34 344,52 366,72 C382,76 390,86 390,100 L388,116 C386,122 380,124 372,124 L28,124 C18,124 13,120 12,112 Z'),
  p('M122,70 C142,52 164,42 196,40 L208,40 L208,72 Z', G),
  p('M216,40 L276,40 L282,72 L216,72 Z', G),
  p('M286,41 C310,45 330,56 346,72 L292,72 Z', G),
  p('M118,76 L212,76 L212,120 L130,120 Z'), p('M212,76 L296,76 C300,92 294,110 282,120 L212,120 Z'),
  p(box(188, 84, 16, 5, 2), G), p(box(272, 84, 16, 5, 2), G),
  p('M104,72 L118,64 L124,66 L122,76 Z', G),
  p('M16,92 L40,88 L38,98 L14,102 Z', G), p('M368,78 L386,86 L386,96 L372,92 Z', G),
  p(kreis(78, 122, 30), D), p(kreis(78, 122, 18), G), p(kreis(78, 122, 5), W),
  p(kreis(318, 122, 30), D), p(kreis(318, 122, 18), G), p(kreis(318, 122, 5), W),
];

const vorne = [
  p(box(30, 128, 32, 40, 6), D), p(box(158, 128, 32, 40, 6), D),
  p('M24,92 C28,78 38,70 52,66 L66,28 C70,20 78,18 110,18 C142,18 150,20 154,28 L168,66 C182,70 192,78 196,92 L198,134 C198,142 192,146 184,146 L36,146 C28,146 22,142 22,134 Z'),
  p('M72,30 C80,26 140,26 148,30 L160,66 L60,66 Z', G),
  p(box(8, 66, 22, 14, 5), G), p(box(190, 66, 22, 14, 5), G),
  p('M32,90 L66,94 L62,108 L34,106 Z', G), p('M188,90 L154,94 L158,108 L186,106 Z', G),
  p(box(74, 96, 72, 22, 4), G), p(box(80, 124, 60, 14, 2)), p(box(40, 128, 24, 10, 3), G), p(box(156, 128, 24, 10, 3), G),
];
const heck = [
  p(box(30, 128, 32, 40, 6), D), p(box(158, 128, 32, 40, 6), D),
  p('M24,92 C28,78 38,70 52,66 L62,28 C66,20 78,18 110,18 C142,18 154,20 158,28 L168,66 C182,70 192,78 196,92 L198,134 C198,142 192,146 184,146 L36,146 C28,146 22,142 22,134 Z'),
  p('M72,30 C80,27 140,27 148,30 L156,60 L64,60 Z', G),
  p(box(8, 68, 20, 12, 5), G), p(box(192, 68, 20, 12, 5), G),
  p(box(28, 82, 36, 18, 5), G), p(box(156, 82, 36, 18, 5), G),
  p(box(78, 90, 64, 18, 2)), p('M24,118 L196,118'), p(box(46, 128, 22, 8, 4), D), p(box(152, 128, 22, 8, 4), D),
];

// Draufsicht: Front links, linke Fahrzeugseite unten
const oben = [
  p('M14,100 C14,56 30,36 70,32 L330,30 C372,34 388,56 388,100 C388,144 372,166 330,170 L70,168 C30,164 14,144 14,100 Z'),
  p('M118,46 C106,70 106,130 118,154 L158,142 C150,118 150,82 158,58 Z', G),
  p(box(162, 56, 116, 88, 8)),
  p('M282,58 L320,48 C332,76 332,124 320,152 L282,142 C288,118 288,82 282,58 Z', G),
  p('M122,42 L312,42 L278,52 L162,52 Z', G), p('M122,158 L312,158 L278,148 L162,148 Z', G),
  p('M132,31 L144,14 L156,14 L150,31 Z', G), p('M132,169 L144,186 L156,186 L150,169 Z', G),
  p('M30,58 C46,52 80,50 100,54'), p('M30,142 C46,148 80,150 100,146'), p('M346,56 L346,144'),
  p(box(18, 54, 10, 22, 4), G), p(box(18, 124, 10, 22, 4), G), p(box(374, 54, 10, 22, 4), G), p(box(374, 124, 10, 22, 4), G),
];

// Innenraum von oben: Front oben, Lenkrad links
const innen = [
  p(box(20, 10, 360, 240, 28)),
  p('M34,34 C120,18 280,18 366,34 L366,62 L34,62 Z', G),
  p(kreis(112, 68, 27), 'none'), p(kreis(112, 68, 7), D), p('M85,68 L105,68'), p('M119,68 L139,68'),
  p(box(174, 40, 52, 18, 3)), p(box(182, 70, 36, 108, 8), G), p(kreis(200, 94, 8)),
  p(box(76, 102, 82, 68, 14)), p(box(86, 170, 62, 14, 6), G),
  p(box(242, 102, 82, 68, 14)), p(box(252, 170, 62, 14, 6), G),
  p(box(56, 196, 288, 36, 10)), p('M152,196 L152,232'), p('M248,196 L248,232'),
  p(box(26, 80, 14, 150, 5), G), p(box(360, 80, 14, 150, 5), G),
];

export const ANSICHTEN = {
  links: { name: 'Linke Seite', w: 400, h: 160, formen: seite },
  rechts: { name: 'Rechte Seite', w: 400, h: 160, formen: seite.map((f) => ({ ...f, d: spiegeln(f.d, 400) })) },
  vorne: { name: 'Vorderansicht', w: 220, h: 180, formen: vorne },
  heck: { name: 'Heckansicht', w: 220, h: 180, formen: heck },
  oben: { name: 'Draufsicht', w: 400, h: 200, formen: oben },
  innen: { name: 'Innenraum', w: 400, h: 260, formen: innen },
};
export const STRICH = 1.4;
export const MARKE_R = 9;
// Beschriftung einer Markierung: laufender Teil der Schadensnummer
export const kurzNr = (s) => String(s.laufnr ?? '?');
