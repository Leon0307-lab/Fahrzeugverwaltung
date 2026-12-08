// Browser-Durchlauf gegen die Firebase-Nachbildung: node tests/e2e.cjs [Ausgabeordner]
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const wurzel = path.resolve(__dirname, '..');
const aus = path.resolve(process.argv[2] || path.join(__dirname, 'out', 'e2e'));
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

async function seite(browser, opt) {
  const ctx = await browser.newContext({ acceptDownloads: true, locale: 'de-DE', ...opt });
  await ctx.route('http://app.test/**', (r) => {
    let p = new URL(r.request().url()).pathname.slice(1) || 'index.html';
    if (p === 'js/backend/sdk.js') p = 'tests/fake-sdk.js';
    if (p === 'js/firebase-config.js') return r.fulfill({ contentType: 'text/javascript', body: "export const firebaseConfig={apiKey:'x',projectId:'x'};" });
    r.fulfill({ contentType: TYPEN[path.extname(p)], body: fs.readFileSync(path.join(wurzel, p)) });
  });
  const page = await ctx.newPage();
  page.fehler = [];
  page.on('pageerror', (e) => page.fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.fehler.push(m.text()); });
  await page.goto('http://app.test/');
  await page.getByLabel('E-Mail *').fill('admin@test.local');
  await page.getByLabel('Passwort *').fill('geheim123');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await page.getByRole('heading', { name: 'Übersicht' }).waitFor();
  return page;
}

(async () => {
  fs.mkdirSync(aus, { recursive: true });
  const browser = await chromium.launch();
  const page = await seite(browser, { viewport: { width: 1180, height: 900 } });
  const dlg = () => page.locator('dialog').last();
  const nav = (hash) => page.evaluate((h) => { location.hash = h; }, hash);
  const db = (praefix) => page.evaluate((p) => [...window.__db].filter(([k]) => k.startsWith(p) && k.split('/').length === 2).map(([k, v]) => ({ ...v, id: k.split('/')[1] })), praefix);
  const schliessen = () => dlg().getByRole('button', { name: 'Schließen' }).click();
  const zeichne = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    await page.mouse.move(b.x + 20, b.y + b.height * 0.7); await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 20 + i * 14, b.y + b.height * (i % 2 ? 0.25 : 0.75));
    await page.mouse.up();
  };
  const pdf = async (key) => {
    await dlg().locator('#pdf-laden').waitFor();
    const [dl] = await Promise.all([page.waitForEvent('download'), dlg().locator('#pdf-laden').click()]);
    await dl.saveAs(path.join(aus, `${key}.pdf`));
    await schliessen();
  };
  const png = await page.screenshot(); // dient als Testfoto

  // Fahrzeug anlegen, Validierung
  await nav('#/fahrzeuge');
  await page.getByRole('button', { name: '+ Fahrzeug' }).click();
  await dlg().getByLabel('Hersteller *').fill('Musterwerk');
  await dlg().getByLabel('Modell *').fill('Kombi');
  await dlg().getByLabel('Kennzeichen *').fill('xx-te 1');
  await dlg().getByLabel('FIN / Fahrgestellnummer').fill('ZUKURZ');
  await dlg().getByLabel('Kilometerstand').fill('100000');
  await dlg().getByLabel('HU fällig (Monat)').fill('2026-12');
  await dlg().getByRole('button', { name: 'Speichern' }).click();
  await page.getByText('FIN muss 17 Zeichen').waitFor();
  assert.equal((await db('fahrzeuge/')).length, 0, 'ungültige FIN darf nicht gespeichert werden');
  await dlg().getByLabel('FIN / Fahrgestellnummer').fill('WXXTEST0123456789');
  await dlg().getByRole('button', { name: 'Speichern' }).click();
  await page.getByRole('heading', { name: /XX-TE 1/ }).waitFor();
  const [fz] = await db('fahrzeuge/');

  // Auftrag
  await page.getByRole('button', { name: '+ Auftrag' }).click();
  await dlg().getByLabel('Kurztitel *').fill('Ölwechsel');
  await dlg().getByLabel('Kilometerstand *').fill('100500');
  await dlg().getByRole('button', { name: 'Auftrag anlegen' }).click();
  await page.getByRole('heading', { name: /Auftrag AU-/ }).waitFor();
  await page.locator('[data-neu=positionen]').click();
  await page.locator('[data-posten=positionen] [data-k=text]').fill('Öl und Filter gewechselt');
  await page.locator('[data-posten=positionen] [data-k=stunden]').fill('0.5');
  await page.locator('[data-posten=positionen] [data-k=satz]').fill('40');
  await page.locator('[data-neu=material]').click();
  await page.locator('[data-posten=material] [data-k=text]').fill('Motoröl 5W-30');
  await page.locator('[data-posten=material] [data-k=menge]').fill('6');
  await page.locator('[data-posten=material] [data-k=preis]').fill('9.5');
  await zeichne(page.locator('svg.unterschrift').first());
  await zeichne(page.locator('svg.unterschrift').nth(1));
  await page.getByLabel('Status *').selectOption('Abgeschlossen');
  await page.getByRole('button', { name: 'Auftrag speichern' }).click();
  await page.getByText('Gespeichert.').last().waitFor();
  const [au] = await db('auftraege/');
  assert.equal(au.status, 'Abgeschlossen');
  assert.ok(au.sigAuftraggeber.length && au.sigAusfuehrend.length, 'Unterschriften gespeichert');
  assert.equal((await db('fahrzeuge/'))[0].km, 100500, 'km nachgezogen');

  // Fotos: Original unverändert, Markierung als Daten
  await page.locator('[data-foto=galerie]').setInputFiles({ name: 'vorher.png', mimeType: 'image/png', buffer: png });
  await page.locator('.fotos figure').first().waitFor();
  await page.locator('.fotos figure').first().click();
  const buehne = dlg().locator('.foto-buehne svg');
  await page.waitForFunction(() => document.querySelector('.foto-buehne svg')?.getAttribute('viewBox') !== '0 0 1 1' && document.querySelector('.foto-buehne img').complete);
  await zeichne(buehne);
  await dlg().getByRole('button', { name: 'Speichern', exact: true }).click();
  await page.locator('dialog').waitFor({ state: 'detached' });
  const [foto] = await db('fotos/');
  assert.equal(foto.markierungen.length, 1);
  assert.equal(foto.auftragId, au.id);
  assert.equal(foto.fahrzeugId, fz.id);
  const original = await page.evaluate((id) => [...window.__db].filter(([k]) => k.startsWith(`dateien/${id}/teile/`)).reduce((n, [, v]) => n + v.daten.a.length, 0), foto.dateiId);
  assert.equal(original, png.length, 'Original byteweise gleich groß');

  // Schaden
  await nav(`#/fahrzeug/${fz.id}/schaeden`);
  await page.locator('svg[data-ansicht=links]').click({ position: { x: 150, y: 70 } });
  await dlg().getByLabel('Beschreibung').fill('Delle in der Fahrertür');
  await dlg().getByRole('button', { name: 'Speichern' }).click();
  await page.getByText('Schäden (1)').waitFor();
  const [sch] = await db('schaeden/');
  assert.match(sch.nummer, /^SD-\d{4}-0001$/);
  assert.ok(sch.x > 0 && sch.x < 1 && sch.y > 0 && sch.y < 1);

  // Alle vier Protokolltypen, Annahme vollständig abschließen
  const protokoll = {};
  for (const [typ, knopf] of [['annahme', '+ Annahme'], ['uebergabe', '+ Übergabe'], ['inspektion', '+ Inspektion'], ['pruefung', '+ Prüfung']]) {
    await nav(`#/fahrzeug/${fz.id}/protokolle`);
    await page.getByRole('button', { name: knopf }).click();
    await dlg().getByLabel(typ === 'annahme' || typ === 'uebergabe' ? 'Übergeber *' : 'Prüfer *').fill('Person A');
    await dlg().getByLabel(typ === 'annahme' || typ === 'uebergabe' ? 'Übernehmer *' : 'Halter *').fill('Person B');
    await dlg().getByRole('button', { name: 'Anlegen' }).click();
    await page.locator('[data-status="0-ok"]').waitFor();
    await page.locator('[data-status="0-ok"]').click();
    await page.locator('[data-status="1-defekt"]').click();
    await page.getByRole('button', { name: 'Abschließen und PDF erstellen' }).click();
    await page.getByText('Beide Unterschriften fehlen noch.').first().waitFor();
    await zeichne(page.locator('svg.unterschrift').first());
    await zeichne(page.locator('svg.unterschrift').nth(1));
    await page.getByRole('button', { name: 'Abschließen und PDF erstellen' }).click();
    await dlg().getByRole('button', { name: 'Abschließen', exact: true }).click();
    await pdf(typ);
    protokoll[typ] = (await db('protokolle/')).find((p) => p.typ === typ);
    assert.ok(protokoll[typ].abgeschlossen);
    assert.equal(protokoll[typ].punkte[1].status, 'defekt');
  }
  assert.ok(await page.locator('[data-status="0-ok"]').isDisabled(), 'abgeschlossen = gesperrt');

  // Dokument hochladen (3 MB, mehrere Teilstücke), suchen
  const gross = Buffer.alloc(3 * 1024 * 1024, 7);
  await nav(`#/fahrzeug/${fz.id}/dokumente`);
  await page.getByRole('button', { name: '+ Hochladen' }).click();
  await dlg().locator('input[type=file]').setInputFiles({ name: 'tuev.pdf', mimeType: 'application/pdf', buffer: gross });
  await dlg().getByLabel('Dokumentart *').selectOption('HU/AU-Bericht');
  await dlg().getByLabel('Titel *').fill('HU-Bericht 2025');
  await dlg().getByLabel('Läuft ab am (Erinnerung)').fill('2026-12-20');
  await dlg().getByRole('button', { name: 'Speichern' }).click();
  await page.getByText('HU-Bericht 2025').waitFor();
  const [dok] = await db('dokumente/');
  const heil = await page.evaluate(async ({ id, n }) => {
    const { createBackend } = await import('/js/backend/firebase.js');
    const { bytes } = await createBackend({}).loadFile(id);
    return bytes.length === n && bytes.every((b) => b === 7);
  }, { id: dok.dateiId, n: gross.length });
  assert.ok(heil, 'große Datei kommt unverändert zurück');
  await page.getByPlaceholder(/Suchen: Titel/).fill('gibtsnicht');
  await page.getByText('Keine Dokumente.').waitFor();

  // Wartung
  await nav(`#/fahrzeug/${fz.id}/wartung`);
  await page.getByRole('button', { name: '+ Intervall' }).click();
  await dlg().getByLabel('Zuletzt am').fill('2025-11-01');
  await dlg().getByRole('button', { name: 'Speichern' }).click();
  await page.getByText('überfällig').waitFor();

  // Übrige PDF-Vorlagen
  await nav(`#/fahrzeug/${fz.id}/berichte`);
  for (const k of ['historie', 'service', 'zustand', 'wartungsbericht', 'schadensbericht', 'skizze', 'fotodoku', 'reparaturauftrag', 'arbeitsauftrag', 'nachweis']) {
    await page.locator(`[data-pdf=${k}]`).click();
    await pdf(k);
  }

  // Gleichzeitige Nummernvergabe: 25 parallel, alle eindeutig und lückenlos
  const nummern = await page.evaluate(async () => {
    const { speicher } = await import('/js/ui/store.js');
    return Promise.all(Array.from({ length: 25 }, () => speicher.backend.createNumbered('auftraege', 'TEST', { titel: 'x' }, 2026)));
  });
  assert.equal(new Set(nummern).size, 25);
  assert.equal([...nummern].sort().at(-1), 'TEST-2026-0025');
  await page.evaluate(() => [...window.__db.keys()].filter((k) => k.startsWith('auftraege/TEST')).forEach((k) => window.__db.delete(k)));

  // Dashboard, Sicherung und Wiederherstellung
  await nav('#/');
  await page.getByRole('heading', { name: 'Übersicht' }).waitFor();
  await page.screenshot({ path: path.join(aus, 'dashboard.png'), fullPage: true });
  await nav('#/verwaltung');
  const [sicherung] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sicherung herunterladen' }).click()]);
  await sicherung.saveAs(path.join(aus, 'sicherung.jsonl'));
  const vorher = (await db('fotos/')).length;
  await page.evaluate(() => [...window.__db.keys()].filter((k) => k.startsWith('fotos/') || k.startsWith('dateien/')).forEach((k) => window.__db.delete(k)));
  await page.locator('input[accept=".jsonl"]').setInputFiles(path.join(aus, 'sicherung.jsonl'));
  await dlg().getByRole('button', { name: 'Wiederherstellen' }).click();
  await page.getByText(/Einträge wiederhergestellt/).waitFor();
  assert.equal((await db('fotos/')).length, vorher);
  assert.ok((await db('protokollbuch/')).length > 10, 'Änderungsprotokoll');
  assert.deepEqual(page.fehler.filter((f) => !/FIN muss|Unterschriften fehlen/.test(f)), []);

  // Registrierung ohne Freischaltung sieht keine Daten; Handy ohne Querscrollen
  const handy = await seite(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await handy.getByRole('button', { name: '+ Annahme' }).waitFor();
  for (const h of ['#/', '#/fahrzeuge', '#/auftraege', '#/protokolle', '#/dokumente', '#/wartung', '#/verwaltung']) {
    await handy.evaluate((x) => { location.hash = x; }, h);
    await handy.waitForTimeout(150);
    assert.ok(await handy.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Querscrollen auf ${h}`);
  }
  await handy.getByRole('button', { name: 'Abmelden' }).click();
  await handy.getByRole('button', { name: 'Neu hier? Zugang beantragen' }).click();
  await handy.getByLabel('Name *').fill('Neu');
  await handy.getByLabel('E-Mail *').fill('neu@test.local');
  await handy.getByLabel('Passwort *').fill('geheim123');
  await handy.getByRole('button', { name: 'Registrieren' }).click();
  await handy.getByRole('heading', { name: 'Noch nicht freigeschaltet' }).waitFor();

  await browser.close();
  console.log('E2E bestanden');
})().catch((e) => { console.error(e); process.exit(1); });
