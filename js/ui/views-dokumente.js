import { h, knopf, dialog, formular, frage, meldung } from './dom.js';
import { speicher } from './store.js';
import { DOKUMENTARTEN, DATEI_ENDUNGEN } from '../core/model.js';
import { datum, heute, dateiTyp } from '../core/util.js';
import { bewerte } from '../core/reminders.js';

function dokumentDialog(doc, fahrzeugId, neuLaden) {
  const neu = !doc;
  const datei = h('input', { type: 'file', name: 'datei', accept: DATEI_ENDUNGEN.map((e) => `.${e}`).join(',') });
  const form = formular([
    ['fahrzeugId', 'Fahrzeug', 'select', { pflicht: true, optionen: speicher.fahrzeuge.map((f) => [f.id, `${f.kennzeichen} ${f.modell}`]) }],
    ['kategorie', 'Dokumentart', 'select', { pflicht: true, optionen: DOKUMENTARTEN }],
    ['titel', 'Titel', 'text', { pflicht: true }], ['datum', 'Dokumentdatum', 'date'], ['ablauf', 'Läuft ab am (Erinnerung)', 'date'],
    ['notiz', 'Notiz / Stichwörter', 'textarea', { max: 1000 }],
  ], doc || { fahrzeugId: fahrzeugId || speicher.fahrzeuge[0]?.id, datum: heute() }, async (daten) => {
    if (neu) {
      const d = datei.files[0];
      if (!d) throw new Error('Bitte eine Datei wählen.');
      const typ = dateiTyp(d.name, d.type);
      if (!typ) throw new Error('Erlaubt: PDF, JPG, JPEG, PNG, HEIC.');
      const dateiId = await speicher.backend.saveFile(new Uint8Array(await d.arrayBuffer()), d.name, typ);
      await speicher.neu('dokumente', { ...daten, dateiId, dateiname: d.name }, daten.titel);
    } else await speicher.aendern('dokumente', doc.id, daten, daten.titel);
    dlg.close(); meldung('Gespeichert.'); neuLaden();
  });
  if (neu) form.prepend(h('label', { class: 'breit' }, 'Datei (max. 15 MB) *', datei));
  const dlg = dialog(neu ? 'Dokument hochladen' : doc.titel, form,
    !neu && speicher.istAdmin ? knopf('Dokument löschen', async () => {
      if (!(await frage('Dokument endgültig löschen?', 'Löschen'))) return;
      await speicher.loeschen('dokumente', doc.id, doc.titel);
      await speicher.backend.deleteFile(doc.dateiId);
      dlg.close(); neuLaden();
    }, { class: 'gefahr' }) : null);
}

async function oeffnen(doc) {
  const { bytes, typ, name } = await speicher.backend.loadFile(doc.dateiId);
  const url = URL.createObjectURL(new Blob([bytes], { type: typ }));
  dialog(doc.titel, h('div', { class: 'leiste' },
    h('a', { class: 'knopf haupt', href: url, target: '_blank', rel: 'noopener' }, 'Öffnen'),
    h('a', { class: 'knopf', href: url, download: name }, 'Herunterladen')))
    .addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 60_000));
}

export function dokumentListe(el, fahrzeugId, neuLaden) {
  const liste = h('div', { class: 'liste' });
  const suche = h('input', { type: 'search', placeholder: 'Suchen: Titel, Notiz, Dateiname, Kennzeichen' });
  const art = h('select', {}, h('option', { value: '' }, 'Alle Dokumentarten'), DOKUMENTARTEN.map((a) => h('option', { value: a }, a)));
  const male = () => {
    const q = suche.value.toLowerCase();
    const l = speicher.dokumente.filter((d) => (!fahrzeugId || d.fahrzeugId === fahrzeugId) && (!art.value || d.kategorie === art.value)
      && [d.titel, d.notiz, d.dateiname, d.kategorie, speicher.fahrzeug(d.fahrzeugId)?.kennzeichen].join(' ').toLowerCase().includes(q));
    liste.replaceChildren(...l.sort((a, b) => (b.datum || '').localeCompare(a.datum || '')).map((d) => h('div', { class: 'zeile' },
      h('div', { class: 'text' }, h('b', {}, d.titel), h('div', { class: 'klein' }, [speicher.fahrzeug(d.fahrzeugId)?.kennzeichen, d.kategorie, datum(d.datum)].filter(Boolean).join(' · '))),
      d.ablauf ? h('span', { class: `marker ${bewerte({ faellig: d.ablauf }, null, heute())}` }, `bis ${datum(d.ablauf)}`) : null,
      knopf('Öffnen', () => oeffnen(d)), speicher.darfSchreiben ? knopf('Bearbeiten', () => dokumentDialog(d, d.fahrzeugId, neuLaden)) : null)));
    if (!l.length) liste.append(h('p', { class: 'klein' }, 'Keine Dokumente.'));
  };
  suche.addEventListener('input', male);
  art.addEventListener('change', male);
  el.append(h('div', { class: 'leiste' }, h(fahrzeugId ? 'h2' : 'h1', {}, 'Dokumente'),
    speicher.darfSchreiben && speicher.fahrzeuge.length ? knopf('+ Hochladen', () => dokumentDialog(null, fahrzeugId, neuLaden), { class: 'haupt' }) : null),
    h('div', { class: 'raster' }, suche, art), h('p'), liste);
  male();
}
