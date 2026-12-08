// Markierungen liegen als Vektordaten über dem Foto (Koordinaten 0..1).
// Das Originalbild wird nie verändert.
export const FARBE = '#e10600';
export function formen(m, w, h) {
  const s = Math.max(w, h);
  const strich = s * 0.006;
  const [x1, y1, x2, y2] = [m.x1 * w, m.y1 * h, (m.x2 ?? m.x1) * w, (m.y2 ?? m.y1) * h];
  if (m.art === 'text') return { strich, text: { x: x1, y: y1, text: m.text, groesse: s * 0.032 } };
  if (m.art === 'kreis') {
    const rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, k = 0.5523;
    return { strich, pfad: `M${cx - rx},${cy} C${cx - rx},${cy - ry * k} ${cx - rx * k},${cy - ry} ${cx},${cy - ry} C${cx + rx * k},${cy - ry} ${cx + rx},${cy - ry * k} ${cx + rx},${cy} C${cx + rx},${cy + ry * k} ${cx + rx * k},${cy + ry} ${cx},${cy + ry} C${cx - rx * k},${cy + ry} ${cx - rx},${cy + ry * k} ${cx - rx},${cy} Z` };
  }
  const a = Math.atan2(y2 - y1, x2 - x1), l = s * 0.035;
  const spitze = (d) => `${x2 - l * Math.cos(a + d)},${y2 - l * Math.sin(a + d)}`;
  return { strich, pfad: `M${x1},${y1} L${x2},${y2} M${spitze(0.5)} L${x2},${y2} L${spitze(-0.5)}` };
}
