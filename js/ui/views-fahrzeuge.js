import { h, knopf, formular, dialog, frage, meldung } from './dom.js';
import { speicher } from './store.js';
import { skizzen, fotoBlock } from './widgets.js';
import { pdfKnopf } from './export.js';
import { auftragZeile, neuerAuftrag } from './views-auftraege.js';
import { protokollZeile, neuesProtokoll } from './views-protokolle.js';
import { dokumentListe } from './views-dokumente.js';
import { wartungListe } from './views-wartung.js';
import { FAHRZEUGFELDER, SCHADENSARTEN, SCHWEREGRADE, SCHWERE_FARBE } from '../core/model.js';
import { datum, km, heute, pruefeFin } from '../core/util.js';
import { ANSICHTEN } from '../graphics/silhouettes.js';

export const fahrzeugName = (f) => (f ? `${f.kennzeichen} · ${f.hersteller} ${f.modell}` : 'Unbekanntes Fahrzeug');

function fahrzeugForm(f, fertig) {
  return formular(FAHRZEUGFELDER, f, async (daten) => {
    const doppelt = speicher.fahrzeuge.find((x) => x.id !== f.id && (x.kennzeichen === daten.kennzeichen || (daten.fin && x.fin === daten.fin)));
    if (doppelt) throw new Error(`Kennzeichen oder FIN bereits vergeben (${doppelt.kennzeichen}).`);
    if (f.id) { await speicher.aendern('fahrzeuge', f.id, daten, daten.kennzeichen); fertig(f.id); }
    else fertig(await speicher.neu('fahrzeuge', daten, daten.kennzeichen));
    meldung('Gespeichert.');
  }, { pruefe: (d) => pruefeFin(d.fin) });
}

export function fahrzeugListe(el) {
  const liste = h('div', { class: 'liste' });
  const suche = h('input', { type: 'search', placeholder: 'Suchen: Kennzeichen, Modell, FIN, Halter' });
  const male = () => {
    const q = suche.value.toLowerCase();
    liste.replaceChildren(...speicher.fahrzeuge.filter((f) => [f.kennzeichen, f.hersteller, f.modell, f.fin, f.halter].join(' ').toLowerCase().includes(q))
      .sort((a, b) => a.kennzeichen.localeCompare(b.kennzeichen))
      .map((f) => h('a', { class: 'zeile', href: `#/fahrzeug/${f.id}` }, h('div', { class: 'text' }, h('b', {}, f.kennzeichen), ` ${f.hersteller} ${f.modell}`, h('div', { class: 'klein' }, [f.halter, km(f.km), f.hu ? `HU ${datum(f.hu)}` : ''].filter(Boolean).join(' · '))), '›')));
    if (!liste.children.length) liste.append(h('p', { class: 'klein' }, 'Noch keine Fahrzeuge.'));
  };
  suche.addEventListener('input', male);
  el.append(h('div', { class: 'leiste' }, h('h1', {}, 'Fahrzeuge'), speicher.darfSchreiben ? knopf('+ Fahrzeug', () => {
    const d = dialog('Neues Fahrzeug', fahrzeugForm({}, (id) => { d.close(); location.hash = `#/fahrzeug/${id}`; }));
  }, { class: 'haupt' }) : null), suche, h('p'), liste);
  male();
}

const REITER = { akte: 'Akte', auftraege: 'Aufträge', schaeden: 'Schäden', fotos: 'Fotos', protokolle: 'Protokolle', dokumente: 'Dokumente', wartung: 'Wartung', berichte: 'PDF-Berichte' };

function schadenDialog(schaden, neuLaden) {
  const neu = !schaden.id;
  const d = dialog(neu ? `Neuer Schaden (${ANSICHTEN[schaden.ansicht].name})` : `Schaden ${schaden.nummer}`,
    formular([
      ['art', 'Schadensart', 'select', { optionen: SCHADENSARTEN, pflicht: true }],
      ['schwere', 'Schweregrad', 'select', { optionen: SCHWEREGRADE, pflicht: true }],
      ['datum', 'Festgestellt am', 'date', { pflicht: true }],
      ['km', 'Kilometerstand', 'number'],
      ['beschreibung', 'Beschreibung', 'textarea', { max: 1000 }],
      ['bemerkung', 'Bemerkungen', 'textarea', { max: 1000 }],
      ['behoben', 'Zustand', 'select', { optionen: [['nein', 'offen'], ['ja', 'behoben']], pflicht: true }],
    ], { art: 'Kratzer', schwere: 'leicht', datum: heute(), km: speicher.fahrzeug(schaden.fahrzeugId).km, ...schaden, behoben: schaden.behoben ? 'ja' : 'nein' }, async (daten) => {
      daten.behoben = daten.behoben === 'ja';
      if (neu) await speicher.nummeriert('schaeden', 'SD', { fahrzeugId: schaden.fahrzeugId, ansicht: schaden.ansicht, x: schaden.x, y: schaden.y, ...daten });
      else await speicher.aendern('schaeden', schaden.id, daten, schaden.nummer);
      d.close(); neuLaden();
    }),
    neu ? h('p', { class: 'klein' }, 'Fotos kannst du nach dem Speichern hinzufügen (Schaden antippen).')
      : h('div', {}, h('h3', {}, 'Fotos zum Schaden'), fotoBlock({ fahrzeugId: schaden.fahrzeugId, schadenId: schaden.id }, (f) => f.schadenId === schaden.id, () => { d.close(); neuLaden(); schadenDialog(speicher.schaeden.find((x) => x.id === schaden.id), neuLaden); })),
    !neu && speicher.istAdmin ? knopf('Schaden löschen', async () => {
      if (!(await frage(`Schaden ${schaden.nummer} löschen?`, 'Löschen'))) return;
      await speicher.loeschen('schaeden', schaden.id, schaden.nummer); d.close(); neuLaden();
    }, { class: 'gefahr' }) : null);
}

export function fahrzeugDetail(el, id, reiter = 'akte', neuLaden) {
  const f = speicher.fahrzeug(id);
  if (!f) { el.append(h('p', {}, 'Fahrzeug nicht gefunden.')); return; }
  const meine = (c) => speicher[c].filter((x) => x.fahrzeugId === id);
  el.append(h('h1', {}, fahrzeugName(f)),
    h('div', { class: 'reiter' }, Object.entries(REITER).map(([k, t]) => h('a', { href: `#/fahrzeug/${id}/${k}`, class: k === reiter ? 'aktiv' : '' }, t))));

  if (reiter === 'akte') {
    if (speicher.darfSchreiben) {
      el.append(h('div', { class: 'leiste' },
        knopf('+ Auftrag', () => neuerAuftrag(id), { class: 'haupt' }),
        knopf('+ Annahme', () => neuesProtokoll('annahme', id), { class: 'haupt' }),
        h('a', { class: 'knopf', href: `#/fahrzeug/${id}/schaeden` }, 'Schaden aufnehmen')),
      h('div', { class: 'karte' }, fahrzeugForm(f, neuLaden)));
    } else el.append(h('div', { class: 'karte' }, FAHRZEUGFELDER.filter((x) => x.length > 1).map(([k, label]) => h('div', {}, h('span', { class: 'klein' }, `${label}: `), String(f[k] ?? '')))));
    if (speicher.istAdmin) el.append(h('p'), knopf('Fahrzeug löschen', async () => {
      const anzahl = ['auftraege', 'schaeden', 'protokolle', 'fotos', 'dokumente', 'wartungen'].reduce((n, c) => n + meine(c).length, 0);
      if (anzahl) throw new Error(`Nicht möglich: Dem Fahrzeug sind noch ${anzahl} Vorgänge zugeordnet.`);
      if (await frage('Fahrzeug endgültig löschen?', 'Löschen')) { await speicher.loeschen('fahrzeuge', id, f.kennzeichen); location.hash = '#/fahrzeuge'; }
    }, { class: 'gefahr' }));
  }
  if (reiter === 'auftraege') {
    el.append(speicher.darfSchreiben ? knopf('+ Auftrag', () => neuerAuftrag(id), { class: 'haupt' }) : '', h('p'),
      h('div', { class: 'liste' }, meine('auftraege').sort((a, b) => b.nummer.localeCompare(a.nummer)).map(auftragZeile)));
  }
  if (reiter === 'schaeden') {
    const liste = meine('schaeden').sort((a, b) => a.nummer.localeCompare(b.nummer));
    el.append(h('p', { class: 'klein' }, speicher.darfSchreiben ? 'Auf die Skizze tippen, um einen Schaden einzutragen. Markierung antippen zum Bearbeiten.' : ''),
      skizzen(liste, speicher.darfSchreiben ? { tippen: (ansicht, x, y) => schadenDialog({ fahrzeugId: id, ansicht, x, y }, neuLaden), oeffnen: (s) => schadenDialog(s, neuLaden) } : {}),
      h('h2', {}, `Schäden (${liste.length})`),
      h('div', { class: 'liste' }, liste.map((s) => h('div', { class: 'zeile' },
        h('span', { class: 'marker', style: `background:${SCHWERE_FARBE[s.schwere]};color:#fff` }, String(s.laufnr)),
        h('div', { class: 'text' }, h('b', {}, `${s.art} · ${ANSICHTEN[s.ansicht].name}`), h('div', { class: 'klein' }, [s.nummer, datum(s.datum), s.schwere, s.behoben ? 'behoben' : 'offen', s.beschreibung].filter(Boolean).join(' · '))),
        speicher.darfSchreiben ? knopf('Bearbeiten', () => schadenDialog(s, neuLaden)) : null))),
      h('p'), h('div', { class: 'leiste' }, pdfKnopf('schadensbericht', { fahrzeugId: id }), pdfKnopf('skizze', { fahrzeugId: id })));
  }
  if (reiter === 'fotos') {
    el.append(fotoBlock({ fahrzeugId: id }, (x) => x.fahrzeugId === id, neuLaden, { phasen: true }), h('p'), pdfKnopf('fotodoku', { fahrzeugId: id }));
  }
  if (reiter === 'protokolle') {
    el.append(speicher.darfSchreiben ? h('div', { class: 'leiste' }, [['annahme', '+ Annahme'], ['uebergabe', '+ Übergabe'], ['inspektion', '+ Inspektion'], ['pruefung', '+ Prüfung']].map(([t, n]) => knopf(n, () => neuesProtokoll(t, id)))) : '',
      h('div', { class: 'liste' }, meine('protokolle').sort((a, b) => b.datum.localeCompare(a.datum)).map(protokollZeile)));
  }
  if (reiter === 'dokumente') dokumentListe(el, id, neuLaden);
  if (reiter === 'wartung') wartungListe(el, id, neuLaden);
  if (reiter === 'berichte') {
    const aus = (typ, liste, text) => {
      const wahl = h('select', {}, liste.map((x) => h('option', { value: x.id }, `${x.nummer} · ${datum(x.datum)}`)));
      return h('div', { class: 'karte' }, h('h3', {}, text), liste.length ? [wahl, h('p'), typ(() => wahl.value)] : h('p', { class: 'klein' }, 'Noch kein passender Vorgang vorhanden.'));
    };
    el.append(h('div', { class: 'leiste' }, ['historie', 'service', 'zustand', 'wartungsbericht', 'schadensbericht', 'skizze', 'fotodoku'].map((k) => pdfKnopf(k, { fahrzeugId: id }))),
      h('div', { class: 'raster' },
        aus((wahl) => h('div', { class: 'leiste' }, ['reparaturauftrag', 'arbeitsauftrag', 'nachweis'].map((k) => pdfKnopf(k, () => ({ fahrzeugId: id, auftrag: speicher.auftraege.find((a) => a.id === wahl()) })))), meine('auftraege'), 'Zu einem Auftrag'),
        ['annahme', 'uebergabe', 'inspektion', 'pruefung'].map((t) => aus((wahl) => pdfKnopf(t, () => ({ fahrzeugId: id, protokoll: speicher.protokolle.find((p) => p.id === wahl()) })), meine('protokolle').filter((p) => p.typ === t), { annahme: 'Annahme', uebergabe: 'Übergabe', inspektion: 'Inspektion', pruefung: 'Prüfung' }[t]))));
  }
}
