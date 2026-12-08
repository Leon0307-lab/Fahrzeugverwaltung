// Die 14 Dokumentvorlagen. Jede beschreibt nur den Inhalt; das Layout kommt aus engine.js.
// ctx: { lib, logo, firma, fahrzeug, auftrag?, protokoll?, auftraege, schaeden, protokolle, wartungen, dokumente, fotos }
import { neuesDokument } from './engine.js';
import { PRUEFPUNKTE, PRUEFSTATUS, PROTOKOLLTYPEN } from '../core/model.js';
import { datum, km, euro, zahl, summen, heute, runde } from '../core/util.js';
import { erinnerungen } from '../core/reminders.js';
import { ANSICHTEN, kurzNr } from '../graphics/silhouettes.js';

const stempel = () => { const d = new Date(); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };

async function start(ctx, titel, praefix, extra = {}, opt = {}) {
  const f = ctx.fahrzeug;
  return neuesDokument(ctx.lib, {
    titel, nummer: extra.nummer || `${praefix}-${stempel()}`, kennzeichen: f.kennzeichen,
    auftragsNr: ctx.auftrag?.nummer || ctx.protokoll?.auftragId || '', firma: ctx.firma, ...extra,
  }, { logo: ctx.logo, ...opt });
}

function fahrzeugBlock(d, f, kmStand) {
  d.ueberschrift('Fahrzeug');
  d.daten([
    ['Hersteller / Modell', `${f.hersteller || ''} ${f.modell || ''}`], ['Kennzeichen', f.kennzeichen],
    ['FIN', f.fin], ['Erstzulassung', datum(f.erstzulassung)],
    ['Kilometerstand', km(kmStand ?? f.km)], ['Kraftstoff', f.kraftstoff],
    ['Farbe', f.farbe], ['HU / AU', `${datum(f.hu) || '–'} / ${datum(f.au) || '–'}`],
    ['Halter', f.halter], ['Eigentümer', f.eigentuemer],
  ]);
}

const schadensTabelle = (d, schaeden) => {
  if (!schaeden.length) return d.absatz('Keine Schäden erfasst.');
  d.tabelle([{ t: 'Nr.', w: 8 }, { t: 'Schadens-Nr.', w: 24 }, { t: 'Ansicht', w: 22 }, { t: 'Art', w: 24 }, { t: 'Schwere', w: 15 }, { t: 'Beschreibung / Bemerkung', w: 52 }, { t: 'Stand', w: 16 }],
    schaeden.map((s) => [kurzNr(s), s.nummer, ANSICHTEN[s.ansicht]?.name, s.art, s.schwere, [s.beschreibung, s.bemerkung].filter(Boolean).join('\n'), s.behoben ? 'behoben' : 'offen']));
};

const auftragsTabelle = (d, auftraege, mitKosten = true) => {
  if (!auftraege.length) return d.absatz('Keine Einträge.');
  d.tabelle([{ t: 'Datum', w: 18 }, { t: 'Auftrags-Nr.', w: 25 }, { t: 'km', w: 18, rechts: true }, { t: 'Arbeiten', w: 60 }, { t: 'Status', w: 22 }, ...(mitKosten ? [{ t: 'Kosten', w: 20, rechts: true }] : [])],
    auftraege.map((a) => [datum(a.datum), a.nummer, zahl(a.km), [a.titel, a.reparatur, ...(a.positionen || []).map((p) => `• ${p.text}`)].filter(Boolean).join('\n'), a.status, ...(mitKosten ? [euro(summen(a).gesamt)] : [])]));
};

const neuesteZuerst = (l) => [...l].sort((a, b) => (b.datum || '').localeCompare(a.datum || '') || (b.nummer || '').localeCompare(a.nummer || ''));
const fotosZu = (ctx, filter) => ctx.fotos.filter(filter);

function kosten(d, a) {
  const s = summen(a);
  if (a.positionen?.length) {
    d.ueberschrift('Arbeitspositionen');
    d.tabelle([{ t: 'Pos.', w: 10 }, { t: 'Arbeit', w: 90 }, { t: 'Stunden', w: 18, rechts: true }, { t: 'Satz', w: 22, rechts: true }, { t: 'Betrag', w: 25, rechts: true }],
      a.positionen.map((p, i) => [String(i + 1), p.text, zahl(p.stunden, 2), euro(p.satz), euro(runde((+p.stunden || 0) * (+p.satz || 0)))]));
  }
  if (a.material?.length) {
    d.ueberschrift('Material und Ersatzteile');
    d.tabelle([{ t: 'Pos.', w: 10 }, { t: 'Bezeichnung', w: 72 }, { t: 'Teilenummer', w: 30 }, { t: 'Menge', w: 15, rechts: true }, { t: 'Einzelpreis', w: 20, rechts: true }, { t: 'Betrag', w: 20, rechts: true }],
      a.material.map((m, i) => [String(i + 1), m.text, m.teilenr, zahl(m.menge, 2), euro(m.preis), euro(runde((+m.menge || 0) * (+m.preis || 0)))]));
  }
  d.platz(26);
  d.ueberschrift('Kosten');
  d.tabelle([{ t: '', w: 130 }, { t: '', w: 35, rechts: true }], [['Arbeitszeit gesamt', `${zahl(s.stunden, 2)} h`], ['Arbeitskosten', euro(s.arbeit)], ['Materialkosten', euro(s.material)], ['Gesamt', euro(s.gesamt)]]);
}

async function auftragsDokument(ctx, titel, praefix, { preise, intern }) {
  const a = ctx.auftrag;
  const d = await start(ctx, titel, praefix, { nummer: `${praefix}-${a.nummer.replace(/^AU-/, '')}`, auftragsNr: a.nummer });
  fahrzeugBlock(d, ctx.fahrzeug, a.km);
  d.ueberschrift('Auftrag');
  d.daten([['Auftragsdatum', datum(a.datum)], ['Status', a.status], ['Art', a.art], ['Typ', a.intern ? 'Interner Auftrag' : 'Auftrag'], ['Ausführende Person', a.person], ['Auftraggeber', a.auftraggeber]]);
  d.ueberschrift('Auftragsbeschreibung'); d.absatz([a.titel, a.beschreibung].filter(Boolean).join('\n'));
  if (a.fehlercodes) { d.ueberschrift('Fehlercodes (Diagnose)'); d.absatz(a.fehlercodes); }
  if (preise) {
    d.ueberschrift('Reparaturbeschreibung'); d.absatz(a.reparatur);
    kosten(d, a);
  } else {
    d.ueberschrift('Auszuführende Arbeiten');
    const zeilen = (a.positionen || []).map((p, i) => [String(i + 1), p.text, '', '']);
    while (zeilen.length < 6) zeilen.push([String(zeilen.length + 1), '', '', '']);
    d.tabelle([{ t: 'Pos.', w: 10 }, { t: 'Arbeit', w: 105 }, { t: 'Erledigt', w: 20 }, { t: 'Kürzel / Zeit', w: 30 }], zeilen);
    if (a.material?.length) { d.ueberschrift('Benötigtes Material'); d.tabelle([{ t: 'Bezeichnung', w: 100 }, { t: 'Teilenummer', w: 45 }, { t: 'Menge', w: 20, rechts: true }], a.material.map((m) => [m.text, m.teilenr, zahl(m.menge, 2)])); }
  }
  if (a.bemerkungen) { d.ueberschrift('Bemerkungen'); d.absatz(a.bemerkungen); }
  if (intern) {
    const bilder = fotosZu(ctx, (f) => f.auftragId === a.id);
    if (bilder.length) { d.ueberschrift('Vorher / Nachher', 80); await d.fotos(bilder); }
    d.absatz('Die aufgeführten Arbeiten wurden in Eigenleistung durchgeführt. Dieser Nachweis ist keine Rechnung und keine Werkstattbestätigung.', { g: 8 });
  }
  d.unterschriften([
    { rolle: intern ? 'Ausgeführt von' : 'Auftraggeber', name: intern ? a.person : a.auftraggeber, striche: intern ? a.sigAusfuehrend : a.sigAuftraggeber },
    { rolle: intern ? 'Fahrzeughalter' : 'Ausführend', name: intern ? ctx.fahrzeug.halter : a.person, striche: intern ? a.sigAuftraggeber : a.sigAusfuehrend },
  ]);
  return d.fertig();
}

async function protokollDokument(ctx, titel) {
  const p = ctx.protokoll, typ = PROTOKOLLTYPEN[p.typ];
  // Abgeschlossene Protokolle verwenden den eingefrorenen Stand von damals
  const fz = p.stand?.fahrzeug || ctx.fahrzeug, schaeden = p.stand?.schaeden || ctx.schaeden.filter((s) => !s.behoben);
  const d = await start({ ...ctx, fahrzeug: fz }, titel, typ.praefix, { nummer: p.nummer, erstellt: p.datum });
  fahrzeugBlock(d, fz, p.km);
  d.daten([['Datum', datum(p.datum)], ['Tankfüllstand', p.tank], [typ.von, p.von], [typ.an, p.an]]);
  d.ueberschrift('Checkliste');
  d.tabelle([{ t: 'Prüfpunkt', w: 38 }, { t: 'In Ordnung', w: 20 }, { t: 'Beschädigt', w: 21 }, { t: 'Nicht geprüft', w: 23 }, { t: 'Bemerkung', w: 63 }],
    PRUEFPUNKTE.map((name, i) => { const e = p.punkte?.[i] || { status: 'offen' }; return [name, ...Object.keys(PRUEFSTATUS).map((k) => (e.status === k ? 'X' : '')), e.bemerkung || '']; }));
  if (p.bemerkungen) { d.ueberschrift('Bemerkungen'); d.absatz(p.bemerkungen); }
  d.ueberschrift('Vorhandene Schäden', 60);
  d.skizzen(schaeden, { spalten: 3, zellH: 36 });
  schadensTabelle(d, schaeden);
  const bilder = fotosZu(ctx, (f) => f.protokollId === p.id);
  if (bilder.length) { d.ueberschrift('Fotos zur Prüfung', 80); await d.fotos(bilder); }
  if (!p.abgeschlossen) d.absatz('ENTWURF – dieses Protokoll ist noch nicht abgeschlossen.', { g: 11 });
  d.unterschriften([{ rolle: typ.von, name: p.von, striche: p.sigVon }, { rolle: typ.an, name: p.an, striche: p.sigAn }]);
  return d.fertig();
}

export const VORLAGEN = {
  reparaturauftrag: { name: 'Reparaturauftrag', braucht: 'auftrag', bauen: (c) => auftragsDokument(c, 'Reparaturauftrag', 'RA', { preise: true }) },
  arbeitsauftrag: { name: 'Arbeitsauftrag', braucht: 'auftrag', bauen: (c) => auftragsDokument(c, 'Arbeitsauftrag', 'AA', { preise: false }) },
  nachweis: { name: 'Interner Reparaturnachweis', braucht: 'auftrag', bauen: (c) => auftragsDokument(c, 'Interner Reparaturnachweis', 'IR', { preise: true, intern: true }) },
  annahme: { name: 'Fahrzeugannahmeprotokoll', braucht: 'annahme', bauen: (c) => protokollDokument(c, 'Fahrzeugannahmeprotokoll') },
  uebergabe: { name: 'Fahrzeugübergabeprotokoll', braucht: 'uebergabe', bauen: (c) => protokollDokument(c, 'Fahrzeugübergabeprotokoll') },
  inspektion: { name: 'Inspektionsbericht', braucht: 'inspektion', bauen: (c) => protokollDokument(c, 'Inspektionsbericht') },
  pruefung: { name: 'Prüfprotokoll', braucht: 'pruefung', bauen: (c) => protokollDokument(c, 'Prüfprotokoll') },

  schadensbericht: { name: 'Schadensbericht', async bauen(c) {
    const d = await start(c, 'Schadensbericht', 'SB');
    fahrzeugBlock(d, c.fahrzeug);
    d.ueberschrift('Schadensübersicht', 52); d.skizzen(c.schaeden, { spalten: 2, zellH: 44 });
    d.ueberschrift('Schadensliste'); schadensTabelle(d, c.schaeden);
    for (const s of c.schaeden) {
      const bilder = fotosZu(c, (f) => f.schadenId === s.id);
      if (bilder.length) { d.ueberschrift(`Fotos zu Schaden ${kurzNr(s)} (${s.art})`, 78); await d.fotos(bilder); }
    }
    d.unterschriften([{ rolle: 'Aufgenommen von' }, { rolle: 'Zur Kenntnis' }]);
    return d.fertig();
  } },

  skizze: { name: 'Fahrzeugskizze mit Schadensmarkierungen', async bauen(c) {
    const d = await start(c, 'Fahrzeugskizze', 'SK', {}, { quer: true });
    d.skizzen(c.schaeden, { spalten: 3, zellH: 56 });
    d.ueberschrift('Legende'); schadensTabelle(d, c.schaeden);
    return d.fertig();
  } },

  fotodoku: { name: 'Fotodokumentation', async bauen(c) {
    const d = await start(c, 'Fotodokumentation', 'FD');
    fahrzeugBlock(d, c.fahrzeug);
    const bilder = c.auftrag ? c.fotos.filter((f) => f.auftragId === c.auftrag.id) : c.fotos;
    if (!bilder.length) d.absatz('Keine Fotos vorhanden.');
    for (const [phase, titel] of [['vorher', 'Vorher'], ['nachher', 'Nachher'], ['allgemein', 'Allgemein']]) {
      const gruppe = bilder.filter((f) => (f.phase || 'allgemein') === phase);
      if (gruppe.length) { d.ueberschrift(titel, 80); await d.fotos(gruppe); }
    }
    return d.fertig();
  } },

  wartungsbericht: { name: 'Wartungsbericht', async bauen(c) {
    const d = await start(c, 'Wartungsbericht', 'WB');
    fahrzeugBlock(d, c.fahrzeug);
    d.ueberschrift('Wartungsintervalle');
    const termine = erinnerungen({ fahrzeuge: [c.fahrzeug], wartungen: c.wartungen, dokumente: [] }, heute());
    if (!c.wartungen.length) d.absatz('Keine Wartungsintervalle erfasst.');
    else d.tabelle([{ t: 'Wartung', w: 32 }, { t: 'Intervall', w: 34 }, { t: 'Zuletzt', w: 34 }, { t: 'Nächste Fälligkeit', w: 40 }, { t: 'Stand', w: 25 }], c.wartungen.map((w) => {
      const t = termine.find((e) => e.titel === w.art);
      return [w.art, [w.intervallMonate ? `${w.intervallMonate} Monate` : '', w.intervallKm ? km(w.intervallKm) : ''].filter(Boolean).join('\n'), [datum(w.letztesDatum), km(w.letzterKm)].filter(Boolean).join('\n'), t?.text || '–', { ueberfaellig: 'überfällig', bald: 'bald fällig', ok: 'in Ordnung' }[t?.status] || '–'];
    }));
    d.ueberschrift('Durchgeführte Wartungen');
    auftragsTabelle(d, neuesteZuerst(c.auftraege.filter((a) => a.art === 'Wartung')));
    return d.fertig();
  } },

  historie: { name: 'Fahrzeughistorie', async bauen(c) {
    const d = await start(c, 'Fahrzeughistorie', 'FH');
    fahrzeugBlock(d, c.fahrzeug);
    const ereignisse = [
      ...c.auftraege.map((a) => ({ datum: a.datum, km: a.km, art: `Auftrag (${a.art})`, nr: a.nummer, text: a.titel })),
      ...c.protokolle.map((p) => ({ datum: p.datum, km: p.km, art: PROTOKOLLTYPEN[p.typ].name, nr: p.nummer, text: p.abgeschlossen ? 'abgeschlossen' : 'Entwurf' })),
      ...c.schaeden.map((s) => ({ datum: s.datum, km: s.km, art: 'Schaden', nr: s.nummer, text: `${s.art}, ${ANSICHTEN[s.ansicht]?.name}: ${s.beschreibung || ''}` })),
      ...c.dokumente.map((x) => ({ datum: x.datum, art: x.kategorie, nr: '', text: x.titel })),
    ];
    d.ueberschrift('Chronik');
    if (!ereignisse.length) d.absatz('Keine Einträge.');
    else d.tabelle([{ t: 'Datum', w: 19 }, { t: 'km', w: 18, rechts: true }, { t: 'Vorgang', w: 36 }, { t: 'Nummer', w: 26 }, { t: 'Beschreibung', w: 66 }],
      neuesteZuerst(ereignisse).map((e) => [datum(e.datum), e.km === '' || e.km == null ? '' : zahl(e.km), e.art, e.nr, e.text]));
    return d.fertig();
  } },

  service: { name: 'Serviceübersicht', async bauen(c) {
    const d = await start(c, 'Serviceübersicht', 'SU');
    fahrzeugBlock(d, c.fahrzeug);
    d.ueberschrift('Reifen und Versicherung');
    const f = c.fahrzeug;
    d.daten([['Dimension', f.reifenDimension], ['Lagerort', f.reifenLager], ['Sommerreifen', f.reifenSommer], ['Winterreifen', f.reifenWinter], ['Versicherung', f.versicherer], ['Nummer', f.versicherungsnr], ['Deckung', f.versicherungsart], ['Gültig bis', datum(f.versicherungBis)]]);
    d.ueberschrift('Anstehende Termine');
    const termine = erinnerungen({ fahrzeuge: [f], wartungen: c.wartungen, dokumente: c.dokumente }, heute());
    if (!termine.length) d.absatz('Keine Termine erfasst.');
    else d.tabelle([{ t: 'Termin', w: 80 }, { t: 'Fällig', w: 55 }, { t: 'Stand', w: 30 }], termine.map((t) => [t.titel, t.text, { ueberfaellig: 'überfällig', bald: 'bald fällig', ok: 'in Ordnung' }[t.status]]));
    d.ueberschrift('Letzte Arbeiten');
    auftragsTabelle(d, neuesteZuerst(c.auftraege.filter((a) => ['Abgeschlossen', 'Archiviert'].includes(a.status))).slice(0, 15), false);
    return d.fertig();
  } },

  zustand: { name: 'Fahrzeugzustandsbericht', async bauen(c) {
    const d = await start(c, 'Fahrzeugzustandsbericht', 'ZB');
    fahrzeugBlock(d, c.fahrzeug);
    const letzte = neuesteZuerst(c.protokolle.filter((p) => p.abgeschlossen))[0];
    d.ueberschrift('Letzte Prüfung');
    if (letzte) {
      d.absatz(`${PROTOKOLLTYPEN[letzte.typ].name} ${letzte.nummer} vom ${datum(letzte.datum)} bei ${km(letzte.km) || 'unbekanntem Kilometerstand'}`);
      d.tabelle([{ t: 'Prüfpunkt', w: 45 }, { t: 'Ergebnis', w: 30 }, { t: 'Bemerkung', w: 90 }], PRUEFPUNKTE.map((n, i) => [n, PRUEFSTATUS[letzte.punkte?.[i]?.status || 'offen'], letzte.punkte?.[i]?.bemerkung || '']));
    } else d.absatz('Es liegt noch kein abgeschlossenes Protokoll vor.');
    const offen = c.schaeden.filter((s) => !s.behoben);
    d.ueberschrift('Offene Schäden', 52); d.skizzen(offen, { spalten: 3, zellH: 36 }); schadensTabelle(d, offen);
    d.unterschriften([{ rolle: 'Erstellt von' }, { rolle: 'Zur Kenntnis' }]);
    return d.fertig();
  } },
};
