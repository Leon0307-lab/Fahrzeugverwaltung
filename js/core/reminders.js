import { datum, km as kmText } from './util.js';

const TAG = 86_400_000;
const alsDatum = (s) => { const [j, m, t] = s.split('-').map(Number); return new Date(Date.UTC(j, m - 1, t || 1)); };
const iso = (d) => d.toISOString().slice(0, 10);
// "2027-11" -> letzter Tag des Monats
export const monatsEnde = (s) => { const [j, m] = s.split('-').map(Number); return iso(new Date(Date.UTC(j, m, 0))); };
export function plusMonate(s, n) {
  const d = alsDatum(s);
  const ziel = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const letzter = new Date(Date.UTC(ziel.getUTCFullYear(), ziel.getUTCMonth() + 1, 0)).getUTCDate();
  ziel.setUTCDate(Math.min(d.getUTCDate(), letzter));
  return iso(ziel);
}

export function bewerte({ faellig, faelligKm }, stand, heute) {
  const tage = faellig ? Math.round((alsDatum(faellig) - alsDatum(heute)) / TAG) : null;
  const rest = faelligKm && stand !== '' && stand != null ? faelligKm - stand : null;
  if ((tage !== null && tage < 0) || (rest !== null && rest <= 0)) return 'ueberfaellig';
  if ((tage !== null && tage <= 30) || (rest !== null && rest <= 1000)) return 'bald';
  return 'ok';
}

export function wartungFaellig(w) {
  return {
    faellig: w.letztesDatum && +w.intervallMonate ? plusMonate(w.letztesDatum, +w.intervallMonate) : '',
    faelligKm: +w.intervallKm && w.letzterKm !== '' && w.letzterKm != null ? +w.letzterKm + +w.intervallKm : 0,
  };
}

// Alle Termine aus Fahrzeugen, Wartungen und Dokumenten, dringendste zuerst
export function erinnerungen({ fahrzeuge, wartungen, dokumente }, heute) {
  const liste = [];
  const fz = new Map(fahrzeuge.map((f) => [f.id, f]));
  const plus = (f, art, titel, termin) => {
    if (!f || (!termin.faellig && !termin.faelligKm)) return;
    liste.push({
      fahrzeugId: f.id, kennzeichen: f.kennzeichen, art, titel, ...termin,
      status: bewerte(termin, f.km, heute),
      text: [datum(termin.faellig), termin.faelligKm ? `bei ${kmText(termin.faelligKm)}` : ''].filter(Boolean).join(' / '),
    });
  };
  for (const f of fahrzeuge) {
    if (f.hu) plus(f, 'huau', 'HU', { faellig: monatsEnde(f.hu) });
    if (f.au) plus(f, 'huau', 'AU', { faellig: monatsEnde(f.au) });
    if (f.versicherungBis) plus(f, 'dokument', 'Versicherung läuft ab', { faellig: f.versicherungBis });
  }
  for (const w of wartungen) plus(fz.get(w.fahrzeugId), w.art === 'HU/AU' ? 'huau' : 'wartung', w.art, wartungFaellig(w));
  for (const d of dokumente) if (d.ablauf) plus(fz.get(d.fahrzeugId), 'dokument', `${d.kategorie}: ${d.titel}`, { faellig: d.ablauf });
  const rang = { ueberfaellig: 0, bald: 1, ok: 2 };
  return liste.sort((a, b) => rang[a.status] - rang[b.status] || (a.faellig || '9').localeCompare(b.faellig || '9'));
}

// Kalenderdatei, damit iPad/Handy auch bei geschlossener App erinnern
export function ics(liste, jetzt = new Date()) {
  const esc = (s) => String(s).replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n');
  const stempel = jetzt.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const zeilen = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fahrzeugverwaltung//DE'];
  liste.filter((e) => e.faellig).forEach((e) => zeilen.push(
    'BEGIN:VEVENT', `UID:${e.fahrzeugId}-${e.titel.replace(/\W+/g, '')}-${e.faellig}@fahrzeugverwaltung`, `DTSTAMP:${stempel}`,
    `DTSTART;VALUE=DATE:${e.faellig.replaceAll('-', '')}`, `SUMMARY:${esc(`${e.kennzeichen}: ${e.titel}`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.titel)}`, 'TRIGGER:-P14D', 'END:VALARM', 'END:VEVENT'));
  zeilen.push('END:VCALENDAR');
  return zeilen.join('\r\n') + '\r\n';
}
