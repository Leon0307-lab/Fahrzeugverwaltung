import { h, knopf, dialog, formular, meldung, frage } from './dom.js';
import { speicher } from './store.js';
import { unterschrift, fotoBlock, skizzen } from './widgets.js';
import { pdfKnopf, pdfErzeugen } from './export.js';
import { PROTOKOLLTYPEN, PRUEFPUNKTE, PRUEFSTATUS, TANKSTAENDE } from '../core/model.js';
import { datum, heute } from '../core/util.js';

export const protokollZeile = (p) => h('a', { class: 'zeile', href: `#/protokoll/${p.id}` },
  h('div', { class: 'text' }, h('b', {}, p.nummer), ` ${PROTOKOLLTYPEN[p.typ].name}`, h('div', { class: 'klein' }, [speicher.fahrzeug(p.fahrzeugId)?.kennzeichen, datum(p.datum)].filter(Boolean).join(' · '))),
  h('span', { class: `marker ${p.abgeschlossen ? 'ok' : 'bald'}` }, p.abgeschlossen ? 'abgeschlossen' : 'Entwurf'));

export function neuesProtokoll(typ, fahrzeugId) {
  if (!speicher.fahrzeuge.length) return meldung('Lege zuerst ein Fahrzeug an.', true);
  const t = PROTOKOLLTYPEN[typ];
  const start = speicher.fahrzeug(fahrzeugId) || speicher.fahrzeuge[0];
  const d = dialog(`Neu: ${t.name}`, formular([
    ['fahrzeugId', 'Fahrzeug', 'select', { pflicht: true, optionen: speicher.fahrzeuge.map((f) => [f.id, `${f.kennzeichen} ${f.modell}`]) }],
    ['auftragId', 'Zum Auftrag (optional)', 'select', { optionen: speicher.auftraege.filter((a) => a.status !== 'Archiviert').map((a) => [a.id, `${a.nummer} ${a.titel}`]) }],
    ['datum', 'Datum', 'date', { pflicht: true }], ['km', 'Kilometerstand', 'number', { pflicht: true }],
    ['tank', 'Tankfüllstand', 'select', { optionen: TANKSTAENDE }], ['von', t.von, 'text', { pflicht: true }], ['an', t.an, 'text', { pflicht: true }],
  ], { fahrzeugId: start.id, datum: heute(), km: start.km, von: typ === 'annahme' ? start.halter : speicher.backend.ich.name, an: typ === 'annahme' ? speicher.backend.ich.name : start.halter }, async (daten) => {
    if (daten.auftragId && speicher.auftraege.find((a) => a.id === daten.auftragId).fahrzeugId !== daten.fahrzeugId) throw new Error('Der Auftrag gehört zu einem anderen Fahrzeug.');
    const id = await speicher.nummeriert('protokolle', t.praefix, { ...daten, typ, abgeschlossen: false, bemerkungen: '', punkte: PRUEFPUNKTE.map(() => ({ status: 'offen', bemerkung: '' })), sigVon: [], sigAn: [] });
    d.close(); location.hash = `#/protokoll/${id}`;
  }, { text: 'Anlegen' }));
}

export function protokollListe(el) {
  el.append(h('div', { class: 'leiste' }, h('h1', {}, 'Protokolle'),
    speicher.darfSchreiben ? Object.entries(PROTOKOLLTYPEN).map(([k, t]) => knopf(`+ ${t.name.replace('Fahrzeug', '').replace(/^./, (c) => c.toUpperCase())}`, () => neuesProtokoll(k), { class: k === 'annahme' ? 'haupt' : '' })) : null),
  h('div', { class: 'liste' }, [...speicher.protokolle].sort((a, b) => b.datum.localeCompare(a.datum) || b.nummer.localeCompare(a.nummer)).map(protokollZeile)));
}

export function protokollDetail(el, id, neuLaden) {
  const p = speicher.protokolle.find((x) => x.id === id);
  if (!p) { el.append(h('p', {}, 'Protokoll nicht gefunden.')); return; }
  const t = PROTOKOLLTYPEN[p.typ];
  const zu = p.abgeschlossen || !speicher.darfSchreiben;
  const punkte = PRUEFPUNKTE.map((_, i) => ({ status: 'offen', bemerkung: '', ...p.punkte?.[i] }));
  const bemerkungen = h('textarea', { value: p.bemerkungen || '', disabled: zu, maxlength: 4000 });
  const sig1 = unterschrift(`${t.von}: ${p.von}`, p.sigVon), sig2 = unterschrift(`${t.an}: ${p.an}`, p.sigAn);
  const stand = () => ({ punkte, bemerkungen: bemerkungen.value.trim(), sigVon: sig1.wert, sigAn: sig2.wert });
  const speichern = () => speicher.aendern('protokolle', id, stand(), p.nummer);

  const liste = h('div', { class: 'karte' }, PRUEFPUNKTE.map((name, i) => {
    const knoepfe = Object.entries(PRUEFSTATUS).map(([k, text]) => h('button', { type: 'button', disabled: zu, class: punkte[i].status === k ? 'an' : '', 'data-status': `${i}-${k}`, onclick: (e) => {
      punkte[i].status = k; knoepfe.forEach((b) => b.classList.remove('an')); e.currentTarget.classList.add('an');
    } }, text));
    const bem = h('input', { value: punkte[i].bemerkung, placeholder: 'Bemerkung', disabled: zu, maxlength: 300 });
    bem.addEventListener('input', () => { punkte[i].bemerkung = bem.value.trim(); });
    const anzahl = speicher.fotos.filter((f) => f.protokollId === id && f.pruefpunkt === i).length;
    return h('div', { class: 'pruefpunkt' }, h('b', {}, name), h('div', { class: 'wahl' }, knoepfe,
      knopf(`📷 Foto${anzahl ? ` (${anzahl})` : ''}`, async () => {
        if (!zu) await speichern(); // Eingaben nicht verlieren
        const d = dialog(`Fotos: ${name}`, fotoBlock({ fahrzeugId: p.fahrzeugId, protokollId: id, pruefpunkt: i, auftragId: p.auftragId || '', km: p.km, beschreibung: name }, (f) => f.protokollId === id && f.pruefpunkt === i, () => { d.close(); neuLaden(); }, { gesperrt: zu }));
      })), bem);
  }));

  const schaeden = p.stand?.schaeden || speicher.schaeden.filter((s) => s.fahrzeugId === p.fahrzeugId && !s.behoben);
  el.append(
    h('div', { class: 'leiste' }, h('h1', {}, `${t.name} ${p.nummer}`), h('span', { class: `marker ${p.abgeschlossen ? 'ok' : 'bald'}` }, p.abgeschlossen ? 'abgeschlossen' : 'Entwurf')),
    h('p', { class: 'klein' }, [speicher.fahrzeug(p.fahrzeugId)?.kennzeichen, datum(p.datum), `${p.km} km`, p.tank ? `Tank ${p.tank}` : '', p.auftragId].filter(Boolean).join(' · ')),
    liste,
    h('h2', {}, 'Vorhandene Schäden'), skizzen(schaeden),
    zu ? '' : h('p', {}, knopf('Schäden erfassen', async () => { await speichern(); location.hash = `#/fahrzeug/${p.fahrzeugId}/schaeden`; })),
    h('h2', {}, 'Bemerkungen'), bemerkungen,
    h('h2', {}, 'Unterschriften'),
    zu ? h('p', { class: 'klein' }, 'Unterschrieben und gesperrt. Die Unterschriften stehen im PDF.') : h('div', { class: 'raster' }, sig1.el, sig2.el),
    h('p'),
    h('div', { class: 'leiste' },
      zu ? null : knopf('Entwurf speichern', async () => { await speichern(); meldung('Gespeichert.'); }),
      zu ? null : knopf('Abschließen und PDF erstellen', async () => {
        if (!sig1.wert.length || !sig2.wert.length) throw new Error('Beide Unterschriften fehlen noch.');
        if (!(await frage('Danach kann das Protokoll nicht mehr geändert werden.', 'Abschließen'))) return;
        const fahrzeug = speicher.fahrzeug(p.fahrzeugId);
        // Stand einfrieren, damit das PDF später identisch bleibt
        await speicher.aendern('protokolle', id, { ...stand(), abgeschlossen: true, stand: { fahrzeug: { ...fahrzeug }, schaeden: schaeden.map((s) => ({ ...s })) } }, `${p.nummer} abgeschlossen`);
        if (+p.km > (+fahrzeug.km || 0)) await speicher.aendern('fahrzeuge', p.fahrzeugId, { km: +p.km }, 'Kilometerstand');
        neuLaden();
        await pdfErzeugen(p.typ, { fahrzeugId: p.fahrzeugId, protokoll: speicher.protokolle.find((x) => x.id === id) });
      }, { class: 'haupt' }),
      pdfKnopf(p.typ, () => ({ fahrzeugId: p.fahrzeugId, protokoll: speicher.protokolle.find((x) => x.id === id) })),
      speicher.istAdmin ? knopf('Löschen', async () => {
        if (!(await frage(`${p.nummer} löschen?`, 'Löschen'))) return;
        await speicher.loeschen('protokolle', id, p.nummer); location.hash = '#/protokolle';
      }, { class: 'gefahr' }) : null));
}
