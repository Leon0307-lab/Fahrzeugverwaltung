import { h, aktion, knopf, meldung, formular } from './dom.js';
import { speicher } from './store.js';
import { createBackend } from '../backend/firebase.js';
import { firebaseConfig } from '../firebase-config.js';
import { fahrzeugListe, fahrzeugDetail } from './views-fahrzeuge.js';
import { auftragListe, auftragDetail, auftragZeile, neuerAuftrag } from './views-auftraege.js';
import { protokollListe, protokollDetail, protokollZeile, neuesProtokoll } from './views-protokolle.js';
import { dokumentListe } from './views-dokumente.js';
import { terminListe, terminZeile } from './views-wartung.js';
import { verwaltung } from './views-verwaltung.js';
import { erinnerungen } from '../core/reminders.js';
import { heute, datum } from '../core/util.js';

const app = document.getElementById('app');
const NAV = [['', 'Übersicht'], ['fahrzeuge', 'Fahrzeuge'], ['auftraege', 'Aufträge'], ['protokolle', 'Protokolle'], ['dokumente', 'Dokumente'], ['wartung', 'Wartung'], ['verwaltung', 'Verwaltung']];

function dashboard(el) {
  const offen = speicher.auftraege.filter((a) => !['Abgeschlossen', 'Archiviert'].includes(a.status));
  const fertig = speicher.auftraege.filter((a) => ['Abgeschlossen', 'Archiviert'].includes(a.status));
  const termine = erinnerungen(speicher, heute()).filter((t) => t.status !== 'ok');
  const kachel = (zahl, text, ziel) => h('a', { class: 'karte kennzahl', href: ziel }, h('b', {}, String(zahl)), text);
  const block = (titel, eintraege) => h('div', {}, h('h2', {}, titel), h('div', { class: 'liste' }, eintraege.length ? eintraege : h('p', { class: 'klein' }, 'Nichts vorhanden.')));
  const neueste = (liste, k, n = 5) => [...liste].sort((a, b) => (b[k] || '').localeCompare(a[k] || '')).slice(0, n);
  const aktivitaeten = neueste([
    ...speicher.auftraege.map((a) => ({ zeit: a.geaendertAm, text: `Auftrag ${a.nummer}: ${a.titel}`, ziel: `#/auftrag/${a.id}`, wer: a.geaendertVon })),
    ...speicher.protokolle.map((p) => ({ zeit: p.geaendertAm, text: `Protokoll ${p.nummer}`, ziel: `#/protokoll/${p.id}`, wer: p.geaendertVon })),
    ...speicher.schaeden.map((s) => ({ zeit: s.geaendertAm, text: `Schaden ${s.nummer}: ${s.art}`, ziel: `#/fahrzeug/${s.fahrzeugId}/schaeden`, wer: s.geaendertVon })),
    ...speicher.fahrzeuge.map((f) => ({ zeit: f.geaendertAm, text: `Fahrzeug ${f.kennzeichen}`, ziel: `#/fahrzeug/${f.id}`, wer: f.geaendertVon })),
  ], 'zeit', 8);
  const letzte = localStorage.getItem('letzteSicherung');
  const alt = speicher.istAdmin && speicher.fahrzeuge.length && (!letzte || (Date.now() - Date.parse(letzte)) / 86_400_000 > 7);
  el.append(h('h1', {}, 'Übersicht'),
    alt ? h('a', { class: 'zeile', href: '#/verwaltung' }, h('span', { class: 'marker bald' }, 'Sicherung'), h('div', { class: 'text' }, 'Letzte Datensicherung ist älter als 7 Tage. Jetzt sichern ›')) : '',
    speicher.darfSchreiben ? h('div', { class: 'leiste' }, knopf('+ Auftrag', () => neuerAuftrag(), { class: 'haupt' }), knopf('+ Annahme', () => neuesProtokoll('annahme'), { class: 'haupt' }), h('a', { class: 'knopf', href: '#/fahrzeuge' }, 'Fahrzeuge')) : '',
    h('div', { class: 'raster' },
      kachel(speicher.fahrzeuge.length, 'Fahrzeuge', '#/fahrzeuge'), kachel(offen.length, 'Offene Aufträge', '#/auftraege'), kachel(fertig.length, 'Abgeschlossene Aufträge', '#/auftraege'),
      kachel(termine.filter((t) => t.art === 'wartung').length, 'Anstehende Wartungen', '#/wartung'), kachel(termine.filter((t) => t.art === 'huau').length, 'Fällige HU/AU', '#/wartung')),
    block('Fällige Termine', termine.slice(0, 6).map(terminZeile)),
    block('Offene Aufträge', neueste(offen, 'nummer').map(auftragZeile)),
    block('Letzte Reparaturen', neueste(fertig, 'datum').map(auftragZeile)),
    block('Letzte Dokumente', neueste(speicher.dokumente, 'erstelltAm').map((d) => h('a', { class: 'zeile', href: `#/fahrzeug/${d.fahrzeugId}/dokumente` }, h('div', { class: 'text' }, h('b', {}, d.titel), h('div', { class: 'klein' }, [speicher.fahrzeug(d.fahrzeugId)?.kennzeichen, d.kategorie, datum(d.datum)].join(' · ')))))),
    block('Aktuelle Fahrzeugaktivitäten', aktivitaeten.map((a) => h('a', { class: 'zeile', href: a.ziel }, h('div', { class: 'text' }, a.text, h('div', { class: 'klein' }, `${new Date(a.zeit).toLocaleString('de-DE')} · ${a.wer}`))))),
    speicher.protokolle.some((p) => !p.abgeschlossen) ? block('Offene Protokolle', speicher.protokolle.filter((p) => !p.abgeschlossen).map(protokollZeile)) : '');
}

let lauf = 0;
async function zeigen() {
  if (!speicher.backend.ich?.rolle) return;
  const nr = ++lauf;
  const [seite = '', id, reiter] = location.hash.replace(/^#\//, '').split('/');
  const el = h('div', {});
  const neu = () => zeigen();
  try {
    if (seite === 'fahrzeuge') fahrzeugListe(el);
    else if (seite === 'fahrzeug') fahrzeugDetail(el, id, reiter, neu);
    else if (seite === 'auftraege') auftragListe(el);
    else if (seite === 'auftrag') auftragDetail(el, id, neu);
    else if (seite === 'protokolle') protokollListe(el);
    else if (seite === 'protokoll') protokollDetail(el, id, neu);
    else if (seite === 'dokumente') dokumentListe(el, null, neu);
    else if (seite === 'wartung') terminListe(el);
    else if (seite === 'verwaltung') await verwaltung(el, neu);
    else dashboard(el);
  } catch (e) { console.error(e); el.append(h('p', {}, `Fehler: ${e.message}`)); }
  if (nr !== lauf) return;
  app.replaceChildren(el);
  document.getElementById('nav').replaceChildren(...NAV.map(([k, t]) => h('a', { href: `#/${k}`, class: ({ fahrzeug: 'fahrzeuge', auftrag: 'auftraege', protokoll: 'protokolle' }[seite] || seite) === k ? 'aktiv' : '' }, t)));
}

const MELDUNGEN = { 'auth/invalid-credential': 'E-Mail oder Passwort falsch.', 'auth/email-already-in-use': 'Diese E-Mail ist schon registriert.', 'auth/weak-password': 'Passwort zu schwach (mindestens 6 Zeichen).', 'auth/too-many-requests': 'Zu viele Versuche, bitte später erneut.', 'auth/network-request-failed': 'Keine Verbindung.' };
const freundlich = async (f) => { try { await f(); } catch (e) { throw new Error(MELDUNGEN[e.code] || e.message); } };

function anmeldung() {
  let registrieren = false;
  const box = h('div', { class: 'anmeldung karte' });
  const male = () => box.replaceChildren(h('img', { src: 'assets/logo.png', alt: 'Avdija IT & Digitalservice' }), h('h1', {}, registrieren ? 'Zugang beantragen' : 'Anmelden'),
    formular([...(registrieren ? [['name', 'Name', 'text', { pflicht: true }]] : []), ['mail', 'E-Mail', 'email', { pflicht: true }], ['pw', 'Passwort', 'password', { pflicht: true }]], {},
      (d) => freundlich(() => (registrieren ? speicher.backend.register(d.mail, d.pw, d.name) : speicher.backend.login(d.mail, d.pw))), { text: registrieren ? 'Registrieren' : 'Anmelden' }),
    knopf(registrieren ? 'Zurück zur Anmeldung' : 'Neu hier? Zugang beantragen', () => { registrieren = !registrieren; male(); }),
    knopf('Passwort vergessen', async () => {
      const mail = box.querySelector('[name=mail]').value.trim();
      if (!mail) throw new Error('Bitte zuerst die E-Mail eintragen.');
      await freundlich(() => speicher.backend.resetPassword(mail)); meldung('Falls das Konto existiert, kommt eine E-Mail.');
    }));
  male();
  app.replaceChildren(box);
}

function start() {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    app.replaceChildren(h('div', { class: 'anmeldung karte' }, h('h1', {}, 'Firebase noch nicht eingerichtet'), h('p', {}, 'Trage deine Projektdaten in js/firebase-config.js ein. Die Schritte stehen in docs/EINRICHTUNG.md.')));
    return;
  }
  speicher.backend = createBackend(firebaseConfig);
  speicher.backend.onUser(aktion(async (ich) => {
    document.getElementById('kopf').hidden = !ich?.rolle;
    if (!ich) return anmeldung();
    if (!ich.rolle) {
      app.replaceChildren(h('div', { class: 'anmeldung karte' }, h('h1', {}, 'Noch nicht freigeschaltet'), h('p', {}, 'Ein Administrator muss deinen Zugang freigeben. Deine Benutzer-ID:'), h('code', {}, ich.uid),
        knopf('Erneut prüfen', () => location.reload(), { class: 'haupt' }), knopf('Abmelden', () => speicher.backend.logout())));
      return;
    }
    app.replaceChildren(h('p', { class: 'laedt' }, 'Daten werden geladen …'));
    await speicher.laden();
    await zeigen();
  }));
  window.addEventListener('hashchange', () => { document.querySelectorAll('dialog').forEach((d) => d.close()); zeigen(); window.scrollTo(0, 0); });
}
start();
