import { h, knopf, dialog, formular, feld, meldung, aktion, frage } from './dom.js';
import { speicher } from './store.js';
import { unterschrift, fotoBlock } from './widgets.js';
import { pdfKnopf } from './export.js';
import { STATUS, AUFTRAGSARTEN } from '../core/model.js';
import { datum, euro, heute, summen, zahl } from '../core/util.js';

const fz = (id) => speicher.fahrzeug(id);

export const auftragZeile = (a) => h('a', { class: 'zeile', href: `#/auftrag/${a.id}` },
  h('div', { class: 'text' }, h('b', {}, a.nummer), ` ${a.titel}`, h('div', { class: 'klein' }, [fz(a.fahrzeugId)?.kennzeichen, datum(a.datum), a.intern ? 'intern' : '', euro(summen(a).gesamt)].filter(Boolean).join(' · '))),
  h('span', { class: `marker ${a.status === 'Abgeschlossen' ? 'ok' : a.status === 'Wartet auf Material' ? 'bald' : ''}` }, a.status));

const GRUND = () => [
  ['titel', 'Kurztitel', 'text', { pflicht: true }],
  ['art', 'Art', 'select', { optionen: AUFTRAGSARTEN, pflicht: true }],
  ['intern', 'Typ', 'select', { optionen: [['ja', 'Interner Auftrag (Eigenleistung)'], ['nein', 'Auftrag']], pflicht: true }],
  ['datum', 'Auftragsdatum', 'date', { pflicht: true }],
  ['km', 'Kilometerstand', 'number', { pflicht: true }],
  ['person', 'Ausführende Person', 'text'],
  ['auftraggeber', 'Auftraggeber', 'text'],
];

// Kilometerstand der Fahrzeugakte nachziehen
async function kmNachziehen(fahrzeugId, km) {
  if (km !== '' && km > (+fz(fahrzeugId).km || 0)) await speicher.aendern('fahrzeuge', fahrzeugId, { km }, 'Kilometerstand');
}

export function neuerAuftrag(fahrzeugId) {
  if (!speicher.fahrzeuge.length) return meldung('Lege zuerst ein Fahrzeug an.', true);
  const wahl = ['fahrzeugId', 'Fahrzeug', 'select', { pflicht: true, optionen: speicher.fahrzeuge.map((f) => [f.id, `${f.kennzeichen} ${f.modell}`]) }];
  const start = fz(fahrzeugId) || speicher.fahrzeuge[0];
  const d = dialog('Neuer Auftrag', formular([wahl, ...GRUND(), ['beschreibung', 'Auftragsbeschreibung', 'textarea', { max: 4000 }]],
    { fahrzeugId: start.id, art: 'Reparatur', intern: 'ja', datum: heute(), km: start.km, person: speicher.backend.ich.name, auftraggeber: start.halter },
    async (daten) => {
      daten.intern = daten.intern === 'ja';
      const id = await speicher.nummeriert('auftraege', 'AU', { ...daten, status: 'Neu', reparatur: '', bemerkungen: '', fehlercodes: '', positionen: [], material: [], sigAuftraggeber: [], sigAusfuehrend: [] });
      await kmNachziehen(daten.fahrzeugId, daten.km);
      d.close(); location.hash = `#/auftrag/${id}`;
    }, { text: 'Auftrag anlegen' }));
}

export function auftragListe(el) {
  const liste = h('div', { class: 'liste' });
  const suche = h('input', { type: 'search', placeholder: 'Suchen: Nummer, Titel, Kennzeichen' });
  const status = h('select', {}, [['', 'Alle aktiven'], ['*', 'Alle inkl. Archiv'], ...STATUS.map((s) => [s, s])].map(([v, t]) => h('option', { value: v }, t)));
  const male = () => {
    const q = suche.value.toLowerCase();
    const l = speicher.auftraege.filter((a) => (status.value === '*' || (status.value ? a.status === status.value : a.status !== 'Archiviert')) && [a.nummer, a.titel, fz(a.fahrzeugId)?.kennzeichen].join(' ').toLowerCase().includes(q));
    liste.replaceChildren(...l.sort((a, b) => b.nummer.localeCompare(a.nummer)).map(auftragZeile));
    if (!l.length) liste.append(h('p', { class: 'klein' }, 'Keine Aufträge.'));
  };
  suche.addEventListener('input', male);
  status.addEventListener('change', male);
  el.append(h('div', { class: 'leiste' }, h('h1', {}, 'Aufträge'), speicher.darfSchreiben ? knopf('+ Auftrag', () => neuerAuftrag(), { class: 'haupt' }) : null),
    h('div', { class: 'raster' }, suche, status), h('p'), liste);
  male();
}

const POSTEN = {
  positionen: [['text', 'Arbeit'], ['stunden', 'Stunden'], ['satz', '€ je Std.']],
  material: [['text', 'Material / Ersatzteil'], ['teilenr', 'Teilenummer'], ['menge', 'Menge'], ['preis', 'Einzelpreis €']],
};

function posten(art, werte, aendert) {
  const spalten = POSTEN[art];
  const box = h('div', { 'data-posten': art });
  const zeile = (w = {}) => {
    const z = h('div', { class: 'posten' }, spalten.map(([k, t]) => h('label', {}, t, h('input', { 'data-k': k, value: w[k] ?? '', type: ['text', 'teilenr'].includes(k) ? 'text' : 'number', min: 0, step: 'any' }))),
      spalten.length < 4 ? h('span') : null, h('button', { type: 'button', 'aria-label': 'Zeile entfernen', onclick: () => { z.remove(); aendert(); } }, '✕'));
    box.append(z);
  };
  werte.forEach(zeile);
  box.addEventListener('input', aendert);
  const lesen = () => [...box.children].map((z) => Object.fromEntries([...z.querySelectorAll('input')].map((i) => [i.dataset.k, i.type === 'number' ? Math.max(0, +i.value || 0) : i.value.trim()]))).filter((p) => p.text);
  return { el: h('div', {}, box, h('button', { type: 'button', 'data-neu': art, onclick: () => zeile(art === 'material' ? { menge: 1 } : {}) }, '+ Zeile')), lesen };
}

export function auftragDetail(el, id, neuLaden) {
  const a = speicher.auftraege.find((x) => x.id === id);
  if (!a) { el.append(h('p', {}, 'Auftrag nicht gefunden.')); return; }
  const f = fz(a.fahrzeugId);
  const summe = h('p', {});
  const zeigeSumme = () => { const s = summen({ positionen: arbeit.lesen(), material: material.lesen() }); summe.textContent = `Arbeitszeit ${zahl(s.stunden, 2)} h · Arbeit ${euro(s.arbeit)} · Material ${euro(s.material)} · Gesamt ${euro(s.gesamt)}`; };
  const arbeit = posten('positionen', a.positionen || [], () => zeigeSumme());
  const material = posten('material', a.material || [], () => zeigeSumme());
  zeigeSumme();
  const sig1 = unterschrift('Unterschrift Auftraggeber', a.sigAuftraggeber);
  const sig2 = unterschrift('Unterschrift ausführende Person', a.sigAusfuehrend);
  const felder = [['status', 'Status', 'select', { optionen: STATUS, pflicht: true }], ...GRUND(),
    ['beschreibung', 'Auftragsbeschreibung', 'textarea', { max: 4000 }], ['reparatur', 'Reparaturbeschreibung', 'textarea', { max: 4000 }],
    ['fehlercodes', 'Fehlercodes aus der Diagnose', 'textarea', { max: 2000 }], ['bemerkungen', 'Bemerkungen', 'textarea', { max: 2000 }]];
  const form = h('form', {},
    h('div', { class: 'raster karte' }, felder.map((x) => feld(x, x[0] === 'intern' ? (a.intern ? 'ja' : 'nein') : a[x[0]]))),
    h('h2', {}, 'Arbeitspositionen und Arbeitszeiten'), arbeit.el,
    h('h2', {}, 'Material und Ersatzteile'), material.el, summe,
    h('h2', {}, 'Unterschriften'), h('div', { class: 'raster' }, sig1.el, sig2.el),
    h('p'), speicher.darfSchreiben ? h('button', { type: 'submit', class: 'haupt' }, 'Auftrag speichern') : null);
  form.addEventListener('submit', aktion(async () => {
    const daten = Object.fromEntries(felder.map(([k]) => [k, form.elements[k].value.trim()]));
    daten.intern = daten.intern === 'ja';
    if (!daten.titel || !daten.datum || daten.km === '') throw new Error('Titel, Datum und Kilometerstand sind Pflichtfelder.');
    daten.km = +daten.km;
    await speicher.aendern('auftraege', id, { ...daten, positionen: arbeit.lesen(), material: material.lesen(), sigAuftraggeber: sig1.wert, sigAusfuehrend: sig2.wert }, `${a.nummer} (${daten.status})`);
    await kmNachziehen(a.fahrzeugId, daten.km);
    meldung('Gespeichert.');
    neuLaden();
  }));
  el.append(
    h('div', { class: 'leiste' }, h('h1', {}, `Auftrag ${a.nummer}`), h('a', { class: 'knopf', href: `#/fahrzeug/${a.fahrzeugId}` }, f?.kennzeichen || 'Fahrzeug')),
    h('div', { class: 'leiste' }, ['reparaturauftrag', 'arbeitsauftrag', 'nachweis', 'fotodoku'].map((k) => pdfKnopf(k, () => ({ fahrzeugId: a.fahrzeugId, auftrag: speicher.auftraege.find((x) => x.id === id) })))),
    h('p', { class: 'klein' }, 'PDFs verwenden den gespeicherten Stand.'),
    form,
    h('h2', {}, 'Vorher-/Nachher-Fotos'),
    fotoBlock({ fahrzeugId: a.fahrzeugId, auftragId: id, km: a.km }, (x) => x.auftragId === id, neuLaden, { phasen: true }),
    speicher.istAdmin ? h('p', {}, knopf('Auftrag löschen', async () => {
      if (!(await frage(`${a.nummer} löschen? Die Nummer wird nicht neu vergeben.`, 'Löschen'))) return;
      await speicher.loeschen('auftraege', id, a.nummer); location.hash = '#/auftraege';
    }, { class: 'gefahr' })) : '');
}
