import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plusMonate, monatsEnde, bewerte, erinnerungen, ics } from '../js/core/reminders.js';
import { summen, pruefeFin, dateiTyp, ausB64, b64 } from '../js/core/util.js';
import { code128, MUSTER } from '../js/core/barcode.js';
import { MARKEN, A4 } from '../js/pdf/engine.js';

test('Datumsrechnung an Monatsenden', () => {
  assert.equal(plusMonate('2026-01-31', 1), '2026-02-28');
  assert.equal(plusMonate('2027-11-30', 3), '2028-02-29');
  assert.equal(monatsEnde('2027-02'), '2027-02-28');
});
test('Fälligkeit nach Datum und Kilometerstand', () => {
  assert.equal(bewerte({ faellig: '2026-12-07' }, 0, '2026-12-08'), 'ueberfaellig');
  assert.equal(bewerte({ faellig: '2027-01-07' }, 0, '2026-12-08'), 'bald');
  assert.equal(bewerte({ faelligKm: 100000 }, 99500, '2026-12-08'), 'bald');
  assert.equal(bewerte({ faelligKm: 100000 }, 100000, '2026-12-08'), 'ueberfaellig');
  assert.equal(bewerte({ faellig: '2028-01-01', faelligKm: 100000 }, 50000, '2026-12-08'), 'ok');
});
test('Erinnerungen und Kalenderdatei', () => {
  const l = erinnerungen({ fahrzeuge: [{ id: 'a', kennzeichen: 'X-1', km: 5000, hu: '2026-11' }], wartungen: [{ fahrzeugId: 'a', art: 'Ölwechsel', intervallKm: 1000, letzterKm: 1000 }], dokumente: [] }, '2026-12-08');
  assert.deepEqual(l.map((e) => [e.titel, e.status]), [['HU', 'ueberfaellig'], ['Ölwechsel', 'ueberfaellig']]);
  assert.match(ics(l), /DTSTART;VALUE=DATE:20261130/);
});
test('Summen, FIN, Dateitypen, Base64', () => {
  assert.deepEqual(summen({ positionen: [{ stunden: 1.5, satz: 33.33 }], material: [{ menge: 3, preis: 0.1 }] }), { arbeit: 50, material: 0.3, stunden: 1.5, gesamt: 50.3 });
  assert.equal(pruefeFin('WBA00000000000000'), '');
  assert.notEqual(pruefeFin('WBAIOQ00000000000'), '');
  assert.equal(dateiTyp('a.HEIC', ''), 'image/heic');
  assert.equal(dateiTyp('a.exe', 'application/x-msdownload'), null);
  const x = Uint8Array.from({ length: 70000 }, (_, i) => i % 256);
  assert.deepEqual(ausB64(b64(x)), x);
});
test('Code-128-Tabelle ist in sich stimmig', () => {
  assert.equal(MUSTER.length, 107);
  assert.equal(new Set(MUSTER).size, 107);
  const summe = (m) => [...m].reduce((s, z) => s + +z, 0);
  assert.ok(MUSTER.slice(0, 106).every((m) => summe(m) === 11));
  assert.equal(summe(MUSTER[106]), 13);
  assert.equal(code128('AU-2026-0001').breite, 11 * 14 + 13);
});
test('DIN-Maße', () => {
  assert.deepEqual(MARKEN.map((m) => m.y), [105, 148.5, 210]);
  assert.deepEqual(A4, { b: 210, h: 297 });
});
