// Erzeugt alle 14 Vorlagen mit Testdaten: node tests/make-pdfs.mjs <Zielordner>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { VORLAGEN } from '../js/pdf/templates.js';
import * as fx from './fixtures.mjs';

const lib = createRequire(import.meta.url)('../vendor/pdf-lib.min.js');
const ziel = process.argv[2] || 'tests/out';
mkdirSync(ziel, { recursive: true });
const logo = readFileSync(new URL('../assets/logo.png', import.meta.url));
const bild = { bytes: logo, typ: 'image/png' };
const fotos = [
  { ...bild, titel: '01.12.2026 · 210.450 km · AU-2026-0001 · vorher', phase: 'vorher', auftragId: 'AU-2026-0001', schadenId: 'SD-2026-0001', protokollId: 'AN-2026-0001', markierungen: [{ art: 'pfeil', x1: 0.1, y1: 0.9, x2: 0.3, y2: 0.4 }, { art: 'kreis', x1: 0.5, y1: 0.2, x2: 0.7, y2: 0.8 }, { art: 'text', x1: 0.72, y1: 0.3, text: 'Riss hier' }] },
  { ...bild, titel: 'nachher', phase: 'nachher', auftragId: 'AU-2026-0001' },
];
const firma = { name: 'Avdija IT & Digitalservice', strasse: 'Musterstraße 1', ort: '00000 Musterstadt', kontakt: 'info@example.org' };
for (const [key, v] of Object.entries(VORLAGEN)) {
  const ctx = { lib, logo, firma, fahrzeug: fx.fahrzeug, auftraege: [fx.auftrag], schaeden: fx.schaeden, protokolle: [fx.protokoll('annahme')], wartungen: fx.wartungen, dokumente: fx.dokumente, fotos };
  if (v.braucht === 'auftrag') ctx.auftrag = fx.auftrag;
  else if (v.braucht) ctx.protokoll = fx.protokoll(v.braucht);
  const bytes = await v.bauen(ctx);
  writeFileSync(`${ziel}/${key}.pdf`, bytes);
}
console.log(`${Object.keys(VORLAGEN).length} PDFs in ${ziel}`);
