import { h, knopf, dialog, formular, frage } from './dom.js';
import { speicher } from './store.js';
import { WARTUNGSARTEN } from '../core/model.js';
import { datum, km, heute } from '../core/util.js';
import { erinnerungen, ics, wartungFaellig, bewerte } from '../core/reminders.js';

export const STAND_TEXT = { ueberfaellig: 'überfällig', bald: 'bald fällig', ok: 'in Ordnung' };
export const terminZeile = (e) => h('a', { class: 'zeile', href: `#/fahrzeug/${e.fahrzeugId}/wartung` },
  h('div', { class: 'text' }, h('b', {}, e.kennzeichen), ` ${e.titel}`, h('div', { class: 'klein' }, e.text)), h('span', { class: `marker ${e.status}` }, STAND_TEXT[e.status]));

function wartungDialog(w, fahrzeugId, neuLaden) {
  const f = speicher.fahrzeug(fahrzeugId);
  const d = dialog(w ? w.art : 'Neues Wartungsintervall', formular([
    ['art', 'Wartung', 'select', { pflicht: true, optionen: WARTUNGSARTEN }],
    ['intervallMonate', 'Intervall in Monaten', 'number'], ['intervallKm', 'Intervall in km', 'number'],
    ['letztesDatum', 'Zuletzt am', 'date'], ['letzterKm', 'Zuletzt bei km', 'number'], ['notiz', 'Notiz', 'textarea', { max: 1000 }],
  ], w || { art: 'Ölwechsel', intervallMonate: 12, intervallKm: 15000, letztesDatum: heute(), letzterKm: f.km }, async (daten) => {
    if (w) await speicher.aendern('wartungen', w.id, daten, daten.art); else await speicher.neu('wartungen', { ...daten, fahrzeugId }, daten.art);
    d.close(); neuLaden();
  }, { pruefe: (x) => ((x.intervallMonate && x.letztesDatum) || (x.intervallKm && x.letzterKm !== '') ? '' : 'Bitte Monate mit Datum oder km-Intervall mit km-Stand angeben.') }),
  w && speicher.istAdmin ? knopf('Löschen', async () => { if (await frage('Wartungsintervall löschen?', 'Löschen')) { await speicher.loeschen('wartungen', w.id, w.art); d.close(); neuLaden(); } }, { class: 'gefahr' }) : null);
}

export function kalenderExport() {
  const url = URL.createObjectURL(new Blob([ics(erinnerungen(speicher, heute()))], { type: 'text/calendar' }));
  h('a', { href: url, download: 'Fahrzeugtermine.ics' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function wartungListe(el, fahrzeugId, neuLaden) {
  const f = speicher.fahrzeug(fahrzeugId);
  const eigene = speicher.wartungen.filter((w) => w.fahrzeugId === fahrzeugId);
  el.append(h('div', { class: 'leiste' }, h('h2', {}, 'Wartungsintervalle'), speicher.darfSchreiben ? knopf('+ Intervall', () => wartungDialog(null, fahrzeugId, neuLaden), { class: 'haupt' }) : null),
    h('div', { class: 'liste' }, eigene.map((w) => {
      const t = wartungFaellig(w), s = bewerte(t, f.km, heute());
      return h('div', { class: 'zeile' }, h('div', { class: 'text' }, h('b', {}, w.art), h('div', { class: 'klein' }, `Fällig: ${[datum(t.faellig), t.faelligKm ? km(t.faelligKm) : ''].filter(Boolean).join(' / ')}`)),
        h('span', { class: `marker ${s}` }, STAND_TEXT[s]),
        speicher.darfSchreiben ? [knopf('Heute erledigt', async () => {
          if (!(await frage(`${w.art} heute bei ${km(f.km)} erledigt?`, 'Eintragen'))) return;
          await speicher.aendern('wartungen', w.id, { letztesDatum: heute(), letzterKm: f.km }, `${w.art} erledigt`); neuLaden();
        }), knopf('Bearbeiten', () => wartungDialog(w, fahrzeugId, neuLaden))] : null);
    })));
}

export function terminListe(el) {
  const alle = erinnerungen(speicher, heute());
  el.append(h('div', { class: 'leiste' }, h('h1', {}, 'Wartung und Termine'), knopf('In Kalender übernehmen (.ics)', kalenderExport)),
    h('p', { class: 'klein' }, 'Erinnerungen erscheinen hier und im Dashboard. Für Hinweise bei geschlossener App den Kalender-Export nutzen.'),
    h('div', { class: 'liste' }, alle.length ? alle.map(terminZeile) : h('p', { class: 'klein' }, 'Keine Termine. Intervalle legst du in der Fahrzeugakte an.')));
}
