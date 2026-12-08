export const STATUS = ['Neu', 'Offen', 'In Bearbeitung', 'Wartet auf Material', 'Abgeschlossen', 'Archiviert'];
export const AUFTRAGSARTEN = ['Reparatur', 'Wartung', 'Inspektion', 'Diagnose', 'Sonstiges'];
export const KRAFTSTOFFE = ['Benzin', 'Diesel', 'Elektro', 'Hybrid', 'Plug-in-Hybrid', 'LPG', 'CNG', 'Wasserstoff'];
export const SCHADENSARTEN = ['Kratzer', 'Delle', 'Lackschaden', 'Steinschlag', 'Riss', 'Bruch', 'Fehlendes Bauteil', 'Sonstige Beschädigung'];
export const SCHWEREGRADE = ['leicht', 'mittel', 'schwer'];
export const SCHWERE_FARBE = { leicht: '#d99a00', mittel: '#e0620d', schwer: '#c81e1e' };
export const DOKUMENTARTEN = ['TÜV-Bericht', 'HU/AU-Bericht', 'Serviceheft', 'Inspektionsnachweis', 'Rechnung', 'Versicherungsunterlage', 'Zulassungsbescheinigung Teil I', 'Zulassungsbescheinigung Teil II', 'Reparaturbericht', 'Sonstiges Dokument'];
export const DATEI_ENDUNGEN = ['pdf', 'jpg', 'jpeg', 'png', 'heic'];
export const WARTUNGSARTEN = ['Ölwechsel', 'Inspektion', 'Bremsflüssigkeit', 'Bremsen', 'Zahnriemen', 'Reifenwechsel', 'HU/AU', 'Sonstige Wartung'];
export const PRUEFPUNKTE = ['Karosserie', 'Lack', 'Scheiben', 'Beleuchtung', 'Reifen', 'Felgen', 'Innenraum', 'Sitze', 'Armaturenbrett', 'Kilometerstand', 'Tankfüllstand', 'Fahrzeugzubehör', 'Fahrzeugpapiere', 'Vorhandene Schäden'];
export const PRUEFSTATUS = { ok: 'In Ordnung', defekt: 'Beschädigt', offen: 'Nicht geprüft' };
export const PROTOKOLLTYPEN = {
  annahme: { name: 'Fahrzeugannahme', praefix: 'AN', von: 'Übergeber', an: 'Übernehmer' },
  uebergabe: { name: 'Fahrzeugübergabe', praefix: 'UE', von: 'Übergeber', an: 'Übernehmer' },
  inspektion: { name: 'Inspektion', praefix: 'IN', von: 'Prüfer', an: 'Halter' },
  pruefung: { name: 'Prüfung', praefix: 'PR', von: 'Prüfer', an: 'Halter' },
};
export const TANKSTAENDE = ['Reserve', '1/4', '1/2', '3/4', 'Voll'];
export const ROLLEN = { admin: 'Administrator', mitarbeiter: 'Mitarbeiter', leser: 'Nur lesen' };

// Felddefinitionen: [Schlüssel, Beschriftung, Typ, Zusatz]
export const FAHRZEUGFELDER = [
  ['Fahrzeug'],
  ['hersteller', 'Hersteller', 'text', { pflicht: true }],
  ['modell', 'Modell', 'text', { pflicht: true }],
  ['kennzeichen', 'Kennzeichen', 'text', { pflicht: true, gross: true }],
  ['fin', 'FIN / Fahrgestellnummer', 'text', { gross: true, pruefe: 'fin' }],
  ['erstzulassung', 'Erstzulassung', 'date'],
  ['km', 'Kilometerstand', 'number'],
  ['kraftstoff', 'Kraftstoffart', 'select', { optionen: KRAFTSTOFFE }],
  ['farbe', 'Fahrzeugfarbe', 'text'],
  ['Personen'],
  ['halter', 'Fahrzeughalter', 'text'],
  ['eigentuemer', 'Eigentümer', 'text'],
  ['Termine'],
  ['hu', 'HU fällig (Monat)', 'month'],
  ['au', 'AU fällig (Monat)', 'month'],
  ['Versicherung'],
  ['versicherer', 'Gesellschaft', 'text'],
  ['versicherungsnr', 'Versicherungsnummer', 'text'],
  ['versicherungsart', 'Deckung', 'select', { optionen: ['Haftpflicht', 'Teilkasko', 'Vollkasko'] }],
  ['versicherungBis', 'Gültig bis', 'date'],
  ['Reifen'],
  ['reifenDimension', 'Dimension', 'text'],
  ['reifenSommer', 'Sommerreifen (Marke, Profil, DOT)', 'text'],
  ['reifenWinter', 'Winterreifen (Marke, Profil, DOT)', 'text'],
  ['reifenLager', 'Lagerort', 'text'],
];
