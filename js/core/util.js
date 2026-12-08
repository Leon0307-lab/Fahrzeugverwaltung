export const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const datum = (s) => {
  if (!s) return '';
  const [j, m, t] = String(s).slice(0, 10).split('-');
  return t ? `${t}.${m}.${j}` : `${m}/${j}`;
};
export const zahl = (v, stellen = 0) => Number(v || 0).toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
export const euro = (v) => `${zahl(v, 2)} €`;
export const km = (v) => (v === '' || v == null ? '' : `${zahl(v)} km`);
export const runde = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

export function summen(auftrag) {
  const arbeit = runde((auftrag.positionen || []).reduce((s, p) => s + runde((+p.stunden || 0) * (+p.satz || 0)), 0));
  const material = runde((auftrag.material || []).reduce((s, m) => s + runde((+m.menge || 0) * (+m.preis || 0)), 0));
  const stunden = runde((auftrag.positionen || []).reduce((s, p) => s + (+p.stunden || 0), 0));
  return { arbeit, material, stunden, gesamt: runde(arbeit + material) };
}

export function pruefeFin(fin) {
  return !fin || /^[A-HJ-NPR-Z0-9]{17}$/.test(fin) ? '' : 'FIN muss 17 Zeichen haben (ohne I, O, Q).';
}

export function dateiTyp(name, mime) {
  const e = (name.split('.').pop() || '').toLowerCase();
  const map = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic' };
  if (map[e]) return map[e];
  return Object.values(map).includes(mime) ? mime : null;
}

export const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export const ausB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
