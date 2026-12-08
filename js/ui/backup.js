// Sicherung als JSON-Lines: eine Zeile je Datensatz bzw. Datei.
import { speicher } from './store.js';
import { SAMMLUNGEN } from '../backend/firebase.js';
import { h, meldung } from './dom.js';
import { heute, b64, ausB64 } from '../core/util.js';

export async function sichern() {
  meldung('Sicherung läuft …');
  const zeilen = [];
  for (const c of SAMMLUNGEN) for (const d of await speicher.backend.list(c)) zeilen.push(JSON.stringify({ c, d }) + '\n');
  for (const meta of await speicher.backend.list('dateien')) {
    const { bytes } = await speicher.backend.loadFile(meta.id);
    zeilen.push(JSON.stringify({ datei: meta, b: b64(bytes) }) + '\n');
  }
  const url = URL.createObjectURL(new Blob(zeilen, { type: 'application/x-ndjson' }));
  h('a', { href: url, download: `Fahrzeugverwaltung_Sicherung_${heute()}.jsonl` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  localStorage.setItem('letzteSicherung', heute());
}

export async function wiederherstellen(file) {
  // Erst alles prüfen, dann schreiben
  const eintraege = (await file.text()).split('\n').filter(Boolean).map((z) => JSON.parse(z));
  if (!eintraege.every((e) => (SAMMLUNGEN.includes(e.c) && e.d?.id) || (e.datei?.id && typeof e.b === 'string'))) throw new Error('Das ist keine gültige Sicherungsdatei.');
  const vorhanden = new Set((await speicher.backend.list('dateien')).map((d) => d.id));
  const protokolle = new Map((await speicher.backend.list('protokolle')).map((p) => [p.id, p]));
  const staende = new Map((await speicher.backend.list('zaehler')).map((z) => [z.id, z.wert]));
  let n = 0;
  for (const e of eintraege) {
    if (e.datei) { if (!vorhanden.has(e.datei.id)) { const { id, ...meta } = e.datei; await speicher.backend.restoreFile(id, meta, ausB64(e.b)); n++; } continue; }
    const { id, ...daten } = e.d;
    // Zähler nie zurückdrehen (sonst doppelte Nummern), gesperrte Protokolle nicht anfassen
    if (e.c === 'zaehler' && (staende.get(id) || 0) >= daten.wert) continue;
    if (e.c === 'protokolle' && protokolle.get(id)?.abgeschlossen) continue;
    await speicher.backend.restoreDoc(e.c, id, daten); n++;
  }
  return n;
}
