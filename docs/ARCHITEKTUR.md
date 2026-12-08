# Aufbau

Ausgangslage: Das Repository war leer. Es gab keinen bestehenden Code, der erhalten oder migriert werden musste.

Kein Build-Schritt. HTML, CSS und JavaScript-Module; PDF mit pdf-lib (lokal in `vendor/`, MIT-Lizenz);
Firebase Authentication und Cloud Firestore (SDK von gstatic, Version zentral in `js/backend/sdk.js`).

| Ordner / Datei | Inhalt |
|---|---|
| `js/core/` | Stammdaten und Felder, Berechnungen, Erinnerungen, Code 128 |
| `js/backend/` | Firebase-Zugriff, Nummernvergabe, Dateiablage, Änderungsprotokoll |
| `js/graphics/` | Fahrzeugskizzen und Fotomarkierungen (gleiche Pfade für Bildschirm und PDF) |
| `js/pdf/engine.js` | zentrales Layout: DIN A4, Marken, Kopf/Fuß, Tabellen, Bilder, Unterschriften |
| `js/pdf/templates.js` | die 14 Vorlagen |
| `js/ui/` | Oberfläche |
| `firestore.rules` | Rollen und Rechte |

## Datenbank (Firestore-Sammlungen)
`fahrzeuge`, `auftraege`, `schaeden`, `protokolle`, `fotos`, `dokumente`, `wartungen`, `einstellungen`,
`zaehler` (fortlaufende Nummern), `benutzer` (Rollen), `anfragen`, `protokollbuch` (Änderungen),
`dateien/{id}/teile/{n}` (Dateiinhalte in Stücken zu 900 kB, max. 15 MB je Datei).

Alle Vorgänge tragen `fahrzeugId`. Nummern: `AU` Auftrag, `SD` Schaden, `AN` Annahme, `UE` Übergabe,
`IN` Inspektion, `PR` Prüfung. Zähler und Datensatz werden in einer Transaktion geschrieben.

## Rollen
| Rolle | lesen | anlegen/ändern | löschen, Benutzer, Sicherung |
|---|---|---|---|
| Administrator | ja | ja | ja |
| Mitarbeiter | ja | ja | nein |
| Nur lesen | ja | nein | nein |

## PDF-Maße
A4 210 × 297 mm; Falzmarken 105 und 210 mm, Lochmarke 148,5 mm (DIN 5008 Form B); Rand links 25 mm, rechts 20 mm.
Die Fahrzeugskizze ist A4 quer und hat bewusst keine Falzmarken.

## Tests
- `npm test`: Logik-Tests, alle 14 PDFs mit Testdaten, Nachmessen von Format, Marken, Rändern, Seitenzahlen (braucht Python mit pdfplumber).
- `npm run e2e`: Browser-Durchlauf (Playwright) gegen eine Nachbildung von Firebase (`tests/fake-sdk.js`).

**Nicht getestet:** echtes Firebase, `firestore.rules`, echte Geräte (iPad/iPhone, Kamera, HEIC), Ausdruck auf Papier,
Scannen des Barcodes.

## Grenzen und offene Punkte
- Spark-Tarif: 1 GiB Speicher, 50.000 Lese- und 20.000 Schreibvorgänge pro Tag. Fotos werden als Original gespeichert (bei 3 MB etwa 300 Stück).
- Keine vollautomatische Sicherung: Die App erinnert Admins nach 7 Tagen, der Download ist ein Klick. Das Änderungsprotokoll wird nicht mit gesichert. Sehr große Sicherungen können auf Mobilgeräten scheitern, dann am PC sichern.
- Erinnerungen erscheinen in der App; bei geschlossener App nur über den Kalender-Export (.ics).
- Speichern braucht Internet.
- HEIC-Vorschau und HEIC im PDF nur in Safari; das Original bleibt immer erhalten.
- Die Suche in Dokumenten durchsucht Titel, Notiz, Dateiname, Art und Kennzeichen, nicht den Text im Dokument.
- Unterschriften sind gezeichnete Unterschriften, keine qualifizierte elektronische Signatur.
- Abgeschlossene Protokolle sind gesperrt. Die Sperre ihrer Fotos wirkt in der App, nicht in den Datenbankregeln.
- Nicht enthalten: Kundenverwaltung, Rechnungen, FIN-Scan.
