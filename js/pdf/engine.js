// Zentrale PDF-Engine: alle Vorlagen nutzen dieses eine Layout.
// Maße in Millimetern, Ursprung oben links.
import { code128 } from '../core/barcode.js';
import { ANSICHTEN, STRICH, MARKE_R, kurzNr } from '../graphics/silhouettes.js';
import { formen, FARBE } from '../graphics/annotations.js';
import { SCHWERE_FARBE } from '../core/model.js';
import { datum, heute } from '../core/util.js';

export const MM = 72 / 25.4;
export const A4 = { b: 210, h: 297 };
export const RAND = { l: 25, r: 20, o: 14, u: 26 };
// DIN 5008 Form B: Falzmarken 105 / 210 mm, Lochmarke 148,5 mm von oben
export const MARKEN = [{ y: 105, x1: 4, x2: 9 }, { y: 148.5, x1: 4, x2: 11 }, { y: 210, x1: 4, x2: 9 }];
const PT = 25.4 / 72; // 1 pt in mm

export async function neuesDokument(lib, kopf, { quer = false, logo = null } = {}) {
  const { PDFDocument, StandardFonts, rgb } = lib;
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const fett = await pdf.embedFont(StandardFonts.HelveticaBold);
  const zeichen = new Set(normal.getCharacterSet());
  // Standardschriften können nur WinAnsi; alles andere wird ersetzt statt abzustürzen.
  const text_ = (s) => [...String(s ?? '').replace(/\r/g, '').replace(/\t/g, ' ').normalize('NFC')]
    .map((c) => (c === '\n' || zeichen.has(c.codePointAt(0)) ? c : '?')).join('');
  const farbe = (hex) => rgb(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
  const BLAU = farbe('#0a5bd3'), DUNKEL = farbe('#111827'), GRAU = farbe('#6b7280'), LINIE = farbe('#c9ced6'), FLAECHE = farbe('#eef1f5'), WEISS = farbe('#ffffff');

  const seite_b = quer ? A4.h : A4.b, seite_h = quer ? A4.b : A4.h;
  const inhaltB = seite_b - RAND.l - RAND.r;
  const unten = seite_h - RAND.u;
  const logoBild = logo ? await pdf.embedPng(logo) : null;
  pdf.setTitle(`${kopf.titel} ${kopf.nummer}`);
  pdf.setAuthor(kopf.firma?.name || '');

  let seite, y;
  const Y = (mm) => (seite_h - mm) * MM;

  function text(s, x, oben, { g = 9.5, f = normal, c = DUNKEL, rechts = false, mitte = false } = {}) {
    const t = text_(s).replace(/\n/g, ' ');
    const w = f.widthOfTextAtSize(t, g) * PT;
    const xx = rechts ? x - w : mitte ? x - w / 2 : x;
    seite.drawText(t, { x: xx * MM, y: Y(oben + g * PT * 0.8), size: g, font: f, color: c });
  }
  const linie = (x1, y1, x2, y2, c = LINIE, d = 0.5) => seite.drawLine({ start: { x: x1 * MM, y: Y(y1) }, end: { x: x2 * MM, y: Y(y2) }, thickness: d, color: c });
  const rechteck = (x, oben, w, h, opt) => seite.drawRectangle({ x: x * MM, y: Y(oben + h), width: w * MM, height: h * MM, ...opt });

  function umbruch(s, breite, g = 9.5, f = normal) {
    const max = breite / PT;
    const passt = (t) => f.widthOfTextAtSize(t, g) <= max;
    const zeilen = [];
    for (const absatz of text_(s).split('\n')) {
      let z = '';
      for (let wort of absatz.split(' ')) {
        const probe = z ? `${z} ${wort}` : wort;
        if (passt(probe)) { z = probe; continue; }
        if (z) zeilen.push(z);
        while (!passt(wort) && wort.length > 1) { // überlange Wörter trennen
          let n = wort.length - 1;
          while (n > 1 && !passt(wort.slice(0, n))) n--;
          zeilen.push(wort.slice(0, n)); wort = wort.slice(n);
        }
        z = wort;
      }
      zeilen.push(z);
    }
    return zeilen;
  }

  function barcode(wert, x, oben, w, h) {
    const { balken, breite } = code128(wert);
    const modul = Math.min(w / (breite + 20), 0.5); // 10 Module Ruhezone je Seite
    const start = x + w - (breite + 10) * modul;
    for (const [pos, b] of balken) rechteck(start + pos * modul, oben, b * modul, h, { color: DUNKEL });
    text(wert, start + (breite * modul) / 2, oben + h + 0.8, { g: 7, mitte: true });
  }

  function neueSeite() {
    seite = pdf.addPage([seite_b * MM, seite_h * MM]);
    // Falz-/Lochmarken nur auf Hochformat (Geschäftsbrief), außerhalb des Satzspiegels
    if (!quer) for (const m of MARKEN) linie(m.x1, m.y, m.x2, m.y, GRAU, 0.25);
    const rechts = seite_b - RAND.r;
    if (pdf.getPageCount() === 1) {
      if (logoBild) {
        const w = 52, h = (w * logoBild.height) / logoBild.width;
        seite.drawImage(logoBild, { x: (rechts - w) * MM, y: Y(RAND.o + h), width: w * MM, height: h * MM });
      } else text(kopf.firma?.name, rechts, RAND.o, { g: 14, f: fett, rechts: true });
      const firma = [kopf.firma?.name, kopf.firma?.strasse, kopf.firma?.ort, kopf.firma?.kontakt].filter(Boolean);
      firma.forEach((z, i) => text(z, RAND.l, RAND.o + i * 4, { g: 8, c: GRAU }));
      text(kopf.titel, RAND.l, 34, { g: 17, f: fett });
      linie(RAND.l, 42.5, rechts, 42.5, BLAU, 1.4);
      const felder = [['Dokument-Nr.', kopf.nummer], ['Erstellt am', datum(kopf.erstellt || heute())], ['Kennzeichen', kopf.kennzeichen || '–'], ['Auftrags-Nr.', kopf.auftragsNr || '–']];
      felder.forEach(([k, v], i) => {
        const x = RAND.l + (i % 2) * 48, yy = 45.5 + Math.floor(i / 2) * 9.5;
        text(k, x, yy, { g: 7, c: GRAU }); text(v, x, yy + 3.2, { g: 9.5, f: fett });
      });
      barcode(kopf.nummer, rechts - 62, 46, 62, 10);
      y = 68;
    } else {
      text(kopf.titel, RAND.l, RAND.o, { g: 10, f: fett });
      text([kopf.nummer, kopf.kennzeichen, kopf.auftragsNr && kopf.auftragsNr !== kopf.nummer ? kopf.auftragsNr : '', datum(kopf.erstellt || heute())].filter(Boolean).join('  ·  '), rechts, RAND.o + 0.5, { g: 8, c: GRAU, rechts: true });
      linie(RAND.l, RAND.o + 6, rechts, RAND.o + 6, BLAU, 0.8);
      y = RAND.o + 11;
    }
  }

  // Platz sichern; gibt true zurück, wenn umgebrochen wurde
  const platz = (h) => { if (y + h > unten) { neueSeite(); return true; } return false; };

  function ueberschrift(s, danach = 14) {
    platz(8 + danach);
    y += 2.5;
    text(s, RAND.l, y, { g: 11, f: fett, c: BLAU });
    y += 6.5;
  }

  function absatz(s, { g = 9.5, c = DUNKEL } = {}) {
    for (const z of umbruch(s || '–', inhaltB, g)) {
      platz(g * PT * 1.35);
      text(z, RAND.l, y, { g, c });
      y += g * PT * 1.35;
    }
    y += 2;
  }

  // Tabelle mit Zeilenumbruch in Zellen und wiederholtem Tabellenkopf
  function tabelle(spalten, zeilen, { g = 8.5 } = {}) {
    const summe = spalten.reduce((s, sp) => s + sp.w, 0);
    const breiten = spalten.map((sp) => (sp.w / summe) * inhaltB);
    const zh = g * PT * 1.3, pad = 1.4;
    const zellen = (werte, f) => werte.map((v, i) => umbruch(v ?? '', breiten[i] - 2 * pad, g, f));
    const male = (cs, n, f, grund) => {
      const h = n * zh + 2 * pad;
      let x = RAND.l;
      cs.forEach((zl, i) => {
        rechteck(x, y, breiten[i], h, { borderColor: LINIE, borderWidth: 0.5, ...(grund ? { color: grund } : {}) });
        zl.slice(0, n).forEach((z, j) => text(z, spalten[i].rechts ? x + breiten[i] - pad : x + pad, y + pad + j * zh, { g, f, rechts: spalten[i].rechts }));
        x += breiten[i];
      });
      y += h;
    };
    const kopfZellen = zellen(spalten.map((sp) => sp.t), fett);
    const kopfN = Math.max(...kopfZellen.map((z) => z.length));
    const mitKopf = spalten.some((sp) => sp.t);
    const kopfzeile = () => { if (mitKopf) male(kopfZellen, kopfN, fett, FLAECHE); };
    platz((mitKopf ? kopfN * zh + 2 * pad : 0) + zh + 2 * pad);
    kopfzeile();
    for (const zeile of zeilen) {
      let rest = zellen(zeile, normal);
      while (true) {
        const n = Math.max(...rest.map((z) => z.length));
        const frei = Math.floor((unten - y - 2 * pad) / zh);
        if (n <= frei) { male(rest, n, normal); break; }
        // Kurze Zeilen komplett auf die nächste Seite, nur sehr hohe teilen
        if (n * zh < (unten - RAND.o - 25) / 2 || frei < 1) { neueSeite(); kopfzeile(); continue; }
        male(rest, frei, normal);
        rest = rest.map((z) => z.slice(frei));
        neueSeite(); kopfzeile();
      }
    }
    y += 3;
  }

  // Wertepaare in zwei Spalten
  function daten(paare) {
    const zeilen = [];
    for (let i = 0; i < paare.length; i += 2) zeilen.push([paare[i][0], paare[i][1] || '–', paare[i + 1]?.[0] || '', paare[i + 1] ? paare[i + 1][1] || '–' : '']);
    tabelle([{ t: '', w: 30 }, { t: '', w: 52.5 }, { t: '', w: 30 }, { t: '', w: 52.5 }], zeilen);
  }

  function skizze(schluessel, schaeden, x, oben, maxB, maxH) {
    const a = ANSICHTEN[schluessel];
    const s = Math.min(maxB / a.w, (maxH - 5) / a.h); // gleiche Skalierung in x und y
    const x0 = x + (maxB - a.w * s) / 2, y0 = oben + 5;
    text(a.name, x + maxB / 2, oben, { g: 8, f: fett, mitte: true });
    for (const form of a.formen) {
      seite.drawSvgPath(form.d, { x: x0 * MM, y: Y(y0), scale: s * MM, borderColor: DUNKEL, borderWidth: STRICH, ...(form.fill === 'none' ? {} : { color: farbe(form.fill) }) });
    }
    for (const sch of schaeden.filter((d) => d.ansicht === schluessel)) {
      const cx = x0 + sch.x * a.w * s, cy = y0 + sch.y * a.h * s, r = MARKE_R * s;
      seite.drawCircle({ x: cx * MM, y: Y(cy), size: r * MM, color: farbe(SCHWERE_FARBE[sch.schwere] || FARBE), borderColor: WEISS, borderWidth: r * MM * 0.15 });
      const g = (r * 1.15) / PT;
      text(kurzNr(sch), cx, cy - g * PT * 0.44, { g, f: fett, c: WEISS, mitte: true });
    }
  }

  // Alle Ansichten im Raster, feste Zellen
  function skizzen(schaeden, { spalten = 2, zellH = 47, ansichten = Object.keys(ANSICHTEN) } = {}) {
    const zellB = inhaltB / spalten;
    for (let i = 0; i < ansichten.length; i += spalten) {
      platz(zellH + 3);
      ansichten.slice(i, i + spalten).forEach((k, j) => skizze(k, schaeden, RAND.l + j * zellB + 2, y, zellB - 4, zellH));
      y += zellH + 3;
    }
  }

  async function einbetten(foto) {
    return foto.typ === 'image/png' ? pdf.embedPng(foto.bytes) : pdf.embedJpg(foto.bytes);
  }

  // Foto unverzerrt in eine Zelle einpassen, Markierungen als Vektoren darüber
  function zeichneFoto(bild, foto, x, oben, maxB, maxH) {
    const s = Math.min(maxB / bild.width, maxH / bild.height);
    const w = bild.width * s, h = bild.height * s, x0 = x + (maxB - w) / 2;
    seite.drawImage(bild, { x: x0 * MM, y: Y(oben + h), width: w * MM, height: h * MM });
    for (const m of foto.markierungen || []) {
      const f = formen(m, bild.width, bild.height);
      if (f.pfad) seite.drawSvgPath(f.pfad, { x: x0 * MM, y: Y(oben), scale: s * MM, borderColor: farbe(FARBE), borderWidth: f.strich });
      else {
        const g = (f.text.groesse * s) / PT;
        const breite = fett.widthOfTextAtSize(text_(f.text.text), g) * PT;
        const tx = Math.max(x0, Math.min(x0 + f.text.x * s, x0 + w - breite - 1)), ty = oben + f.text.y * s;
        rechteck(tx - 0.5, ty - g * PT, breite + 1, g * PT * 1.25, { color: WEISS });
        text(f.text.text, tx, ty - g * PT * 0.85, { g, f: fett, c: farbe(FARBE) });
      }
    }
  }

  async function fotos(liste, { zellH = 68 } = {}) {
    const zellB = (inhaltB - 5) / 2;
    for (let i = 0; i < liste.length; i += 2) {
      const paar = liste.slice(i, i + 2);
      const texte = paar.map((f) => umbruch(f.titel || '', zellB, 8));
      const textH = Math.max(...texte.map((t) => t.length)) * 3.6;
      const bilder = [];
      for (const foto of paar) bilder.push(foto.bytes ? await einbetten(foto) : null);
      // Zeilenhöhe nach dem höchsten eingepassten Bild, damit Unterschriften direkt darunter stehen
      const bildH = Math.max(...bilder.map((bi) => (bi ? Math.min(zellH, (zellB * bi.height) / bi.width) : 30)));
      platz(bildH + textH + 4);
      paar.forEach((foto, j) => {
        const x = RAND.l + j * (zellB + 5);
        if (bilder[j]) zeichneFoto(bilder[j], foto, x, y, zellB, bildH);
        else { rechteck(x, y, zellB, bildH, { borderColor: LINIE, borderWidth: 0.5 }); text(foto.hinweis || 'Bild nicht darstellbar', x + zellB / 2, y + bildH / 2, { g: 8, c: GRAU, mitte: true }); }
        texte[j].forEach((z, n) => text(z, x, y + bildH + 1.2 + n * 3.6, { g: 8, c: GRAU }));
      });
      y += bildH + textH + 5;
    }
  }

  // Unterschriften als Vektorlinien (Striche "x,y x,y …" in 0..1 eines 3:1-Feldes)
  function unterschriften(felder) {
    platz(36);
    y += 3;
    const b = (inhaltB - 10) / 2;
    felder.forEach((feld, i) => {
      const x = RAND.l + i * (b + 10), w = Math.min(b, 66), h = w / 3;
      for (const strich of feld.striche || []) {
        const pkt = strich.split(' ').map((q) => q.split(',').map(Number));
        if (pkt.length === 1) pkt.push([pkt[0][0] + 0.004, pkt[0][1]]);
        for (let k = 1; k < pkt.length; k++) linie(x + pkt[k - 1][0] * w, y + pkt[k - 1][1] * h, x + pkt[k][0] * w, y + pkt[k][1] * h, DUNKEL, 0.9);
      }
      linie(x, y + h + 1, x + b, y + h + 1, DUNKEL, 0.6);
      text([feld.rolle, feld.name].filter(Boolean).join(': '), x, y + h + 2.5, { g: 8 });
      text('Ort, Datum, Unterschrift', x, y + h + 6.5, { g: 7, c: GRAU });
    });
    y += 36;
  }

  async function fertig() {
    const seiten = pdf.getPages();
    seiten.forEach((s, i) => {
      seite = s;
      const o = seite_h - 17;
      linie(RAND.l, o, seite_b - RAND.r, o);
      text([kopf.firma?.name, kopf.firma?.kontakt].filter(Boolean).join('  ·  '), RAND.l, o + 2, { g: 7.5, c: GRAU });
      text(`${kopf.titel}  ·  ${kopf.nummer}`, RAND.l, o + 6, { g: 7.5, c: GRAU });
      text(`Seite ${i + 1} von ${seiten.length}`, seite_b - RAND.r, o + 2, { g: 8, rechts: true });
    });
    return pdf.save();
  }

  neueSeite();
  return { ueberschrift, absatz, tabelle, daten, skizzen, fotos, unterschriften, platz, neueSeite, fertig, abstand: (h) => { y += h; } };
}
