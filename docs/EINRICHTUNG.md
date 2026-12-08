# Einrichtung (einmalig, ca. 20 Minuten, auch am iPad)

## 1. Firebase-Projekt
1. https://console.firebase.google.com öffnen, **Projekt erstellen** (Google Analytics nicht nötig). Beim kostenlosen Spark-Tarif bleiben.
2. **Authentication → Anmeldemethode → E-Mail/Passwort** aktivieren.
3. **Firestore Database → Datenbank erstellen**, Standort `europe-west3` (Frankfurt), **Produktionsmodus**.
4. Reiter **Regeln**: alles ersetzen durch den Inhalt von `firestore.rules` und **Veröffentlichen**.
5. **Projekteinstellungen → Deine Apps → Web (`</>`)**: App registrieren, die Werte `apiKey`, `authDomain`, `projectId`, `appId` kopieren.

## 2. Werte eintragen
Auf GitHub `js/firebase-config.js` öffnen (Stift-Symbol), die vier Werte zwischen die Anführungszeichen setzen, speichern.

## 3. Veröffentlichen
1. GitHub: **Settings → Pages → Deploy from a branch → main / (root)**.
2. Firebase: **Authentication → Einstellungen → Autorisierte Domains** → `leon0307-lab.github.io` hinzufügen.

## 4. Ersten Administrator anlegen
1. Die Seite öffnen: https://leon0307-lab.github.io/Fahrzeugverwaltung/
2. **Zugang beantragen**. Danach wird deine Benutzer-ID angezeigt.
3. Firebase → Firestore → **Sammlung starten** `benutzer`, Dokument-ID = deine Benutzer-ID, Felder (Typ string):
   `rolle` = `admin`, `name` = dein Name, `email` = deine E-Mail.
4. In der App **Erneut prüfen**. Unter **Verwaltung** die Firmendaten für die PDFs eintragen.

Weitere Personen beantragen den Zugang selbst; du schaltest sie unter **Verwaltung** frei.
Wenn alle registriert sind, kannst du in Firebase unter **Authentication → Einstellungen → Nutzeraktionen** die Registrierung abschalten.

## 5. Abnahmetest (wichtig, konnte nicht automatisch geprüft werden)
Mit erfundenen Daten prüfen:
- [ ] Anmelden, Fahrzeug anlegen, Seite neu laden: Daten sind da.
- [ ] Auftrag anlegen: Nummer `AU-JJJJ-0001`.
- [ ] Foto mit der Kamera aufnehmen, Pfeil einzeichnen, auf zweitem Gerät ansehen.
- [ ] Schaden eintragen, Annahmeprotokoll unterschreiben und abschließen, PDF öffnen.
- [ ] Ein PDF-Dokument mit mehr als 2 MB hochladen und wieder öffnen.
- [ ] Zweites Konto mit Rolle „Nur lesen“: sieht Daten, kann nichts ändern.
- [ ] Zweites Konto ohne Freischaltung: sieht nichts.
- [ ] Ein PDF mit **100 %** drucken: Falzmarken bei 105 und 210 mm, Lochmarke bei 148,5 mm (Lineal).
- [ ] Verwaltung → Sicherung herunterladen.

Meldet die App „Keine Berechtigung“, sind meist die Regeln aus Schritt 1.4 nicht veröffentlicht.
