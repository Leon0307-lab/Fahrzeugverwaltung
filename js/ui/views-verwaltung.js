import { h, knopf, formular, frage, meldung, aktion } from './dom.js';
import { speicher } from './store.js';
import { ROLLEN } from '../core/model.js';
import { sichern, wiederherstellen } from './backup.js';
import { zahl, datum } from '../core/util.js';

export async function verwaltung(el, neuLaden) {
  const ich = speicher.backend.ich;
  el.append(h('h1', {}, 'Verwaltung'), h('div', { class: 'karte' }, h('div', {}, `Angemeldet: ${ich.name || ich.email} (${ROLLEN[ich.rolle]})`), knopf('Abmelden', () => speicher.backend.logout())));
  if (!speicher.istAdmin) return;
  const [benutzer, anfragen, protokoll, dateien] = await Promise.all([speicher.backend.list('benutzer'), speicher.backend.list('anfragen'), speicher.backend.auditLog(), speicher.backend.list('dateien')]);

  const rollenWahl = (wert) => h('select', { value: wert }, Object.entries(ROLLEN).map(([k, t]) => h('option', { value: k }, t)));
  el.append(h('h2', {}, 'Benutzer und Rechte'), h('div', { class: 'liste' },
    anfragen.filter((a) => !benutzer.some((b) => b.id === a.id)).map((a) => { const r = rollenWahl('mitarbeiter'); return h('div', { class: 'zeile' }, h('div', { class: 'text' }, h('b', {}, a.name), h('div', { class: 'klein' }, `${a.email} wartet auf Freischaltung`)), r,
      knopf('Freischalten', async () => { await speicher.backend.setRole(a.id, { rolle: r.value, name: a.name, email: a.email }); neuLaden(); }, { class: 'haupt' })); }),
    benutzer.map((b) => { const r = rollenWahl(b.rolle); const selbst = b.id === ich.uid;
      r.disabled = selbst;
      r.addEventListener('change', aktion(async () => { await speicher.backend.setRole(b.id, { rolle: r.value, name: b.name || '', email: b.email || '' }); meldung('Rolle geändert.'); }));
      return h('div', { class: 'zeile' }, h('div', { class: 'text' }, h('b', {}, b.name || b.email || b.id), h('div', { class: 'klein' }, selbst ? 'Das bist du' : b.email || '')), r,
        selbst ? null : knopf('Entfernen', async () => { if (await frage('Zugang entziehen?', 'Entfernen')) { await speicher.backend.setRole(b.id, null); neuLaden(); } }, { class: 'gefahr' })); })));

  el.append(h('h2', {}, 'Firmendaten für PDFs'), h('div', { class: 'karte' }, formular(
    [['name', 'Name', 'text', { pflicht: true }], ['strasse', 'Straße und Hausnummer'], ['ort', 'PLZ und Ort'], ['kontakt', 'Telefon / E-Mail']], speicher.firma,
    async (daten) => {
      if (await speicher.backend.get('einstellungen', 'firma')) await speicher.aendern('einstellungen', 'firma', daten, 'Firmendaten');
      else await speicher.backend.create('einstellungen', daten, 'Firmendaten', 'firma');
      speicher.firma = daten; meldung('Gespeichert.');
    })));

  const belegt = dateien.reduce((s, d) => s + (d.groesse || 0), 0) / 1024 / 1024;
  const letzte = localStorage.getItem('letzteSicherung');
  const datei = h('input', { type: 'file', accept: '.jsonl', hidden: true });
  datei.addEventListener('change', aktion(async () => {
    if (!datei.files[0] || !(await frage('Datensätze aus der Sicherung wiederherstellen? Gleiche Einträge werden überschrieben.', 'Wiederherstellen'))) return;
    const n = await wiederherstellen(datei.files[0]);
    await speicher.laden(); meldung(`${n} Einträge wiederhergestellt.`); neuLaden();
  }));
  el.append(h('h2', {}, 'Datensicherung'), h('div', { class: 'karte' },
    h('p', {}, `Dateien in der Datenbank: ${zahl(belegt, 1)} MB von 1024 MB (kostenloser Tarif, ohne Datensätze).`),
    h('p', { class: 'klein' }, letzte ? `Letzte Sicherung auf diesem Gerät: ${datum(letzte)}` : 'Auf diesem Gerät wurde noch nie gesichert.'),
    h('div', { class: 'leiste' }, knopf('Sicherung herunterladen', async () => { await sichern(); neuLaden(); }, { class: 'haupt' }), h('label', { class: 'knopf' }, 'Sicherung einspielen', datei))));

  el.append(h('h2', {}, 'Änderungsprotokoll (letzte 200)'), h('div', { class: 'liste' }, protokoll.map((p) => h('div', { class: 'zeile klein' },
    `${new Date(p.zeit).toLocaleString('de-DE')} · ${p.name} · ${p.sammlung} ${p.aktion} · ${p.text}`))));
}
