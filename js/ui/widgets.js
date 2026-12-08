import { h, s, knopf, dialog, meldung, frage, aktion } from './dom.js';
import { ANSICHTEN, STRICH, MARKE_R, kurzNr } from '../graphics/silhouettes.js';
import { formen, FARBE } from '../graphics/annotations.js';
import { SCHWERE_FARBE } from '../core/model.js';
import { heute, datum, km, dateiTyp } from '../core/util.js';
import { speicher } from './store.js';

export function skizzen(schaeden, { tippen, oeffnen } = {}) {
  return h('div', { class: 'skizzen' }, Object.entries(ANSICHTEN).map(([key, a]) => {
    const svg = s('svg', { viewBox: `-4 -4 ${a.w + 8} ${a.h + 8}`, 'data-ansicht': key },
      a.formen.map((f) => s('path', { d: f.d, fill: f.fill, stroke: '#111827', 'stroke-width': STRICH })),
      schaeden.filter((d) => d.ansicht === key).map((d) => s('g', { onclick: (e) => { e.stopPropagation(); oeffnen?.(d); } },
        s('circle', { cx: d.x * a.w, cy: d.y * a.h, r: MARKE_R, fill: SCHWERE_FARBE[d.schwere] || FARBE, stroke: '#fff', 'stroke-width': MARKE_R * 0.15 }),
        s('text', { x: d.x * a.w, y: d.y * a.h, fill: '#fff', 'font-size': MARKE_R * 1.15, 'font-weight': 'bold', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, kurzNr(d)))));
    if (tippen) svg.addEventListener('click', (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const grenze = (v) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000;
      tippen(key, grenze(p.x / a.w), grenze(p.y / a.h));
    });
    return h('figure', {}, h('figcaption', {}, a.name), svg);
  }));
}

// Unterschriftsfeld: liefert Striche als Text "x,y x,y" (Firestore erlaubt keine verschachtelten Arrays)
export function unterschrift(label, start = []) {
  let striche = [...(start || [])], aktiv = null;
  const svg = s('svg', { class: 'unterschrift', viewBox: '0 0 300 100', 'aria-label': label });
  const punkte = (t) => t.split(' ').map((q) => { const [x, y] = q.split(','); return `${x * 300},${y * 100}`; }).join(' ');
  const male = () => svg.replaceChildren(...[...striche, ...(aktiv ? [aktiv.join(' ')] : [])].map((t) => s('polyline', { points: punkte(t.includes(' ') ? t : `${t} ${t}`), fill: 'none', stroke: '#111827', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
  const punkt = (e) => { const r = svg.getBoundingClientRect(); const n = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000; return `${n((e.clientX - r.left) / r.width)},${n((e.clientY - r.top) / r.height)}`; };
  svg.addEventListener('pointerdown', (e) => { e.preventDefault(); svg.setPointerCapture(e.pointerId); aktiv = [punkt(e)]; male(); });
  svg.addEventListener('pointermove', (e) => { if (aktiv) { aktiv.push(punkt(e)); male(); } });
  const ende = () => { if (aktiv) striche.push(aktiv.join(' ')); aktiv = null; male(); };
  svg.addEventListener('pointerup', ende);
  svg.addEventListener('pointercancel', ende);
  male();
  return {
    el: h('div', {}, h('div', { class: 'leiste' }, h('b', {}, label), knopf('Löschen', () => { striche = []; male(); })), svg),
    get wert() { return striche; },
  };
}

async function bildLaden(blob) {
  try { return await createImageBitmap(blob); } catch { return null; } // HEIC kann nur Safari
}
async function verkleinert(blob, max, qualitaet = 0.82) {
  const bild = await bildLaden(blob);
  if (!bild) return null;
  const f = Math.min(1, max / Math.max(bild.width, bild.height));
  const c = h('canvas', { width: Math.round(bild.width * f), height: Math.round(bild.height * f) });
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bild, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', qualitaet));
}
const alsDataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });

// Foto für das PDF: gedreht nach EXIF und auf Druckauflösung verkleinert
export async function pdfFoto(foto) {
  const { bytes, typ } = await speicher.backend.loadFile(foto.dateiId);
  const klein = await verkleinert(new Blob([bytes], { type: typ }), 1600);
  return { ...foto, titel: fotoTitel(foto), ...(klein ? { bytes: new Uint8Array(await klein.arrayBuffer()), typ: 'image/jpeg' } : { hinweis: 'HEIC: Export bitte auf iPad/iPhone' }) };
}
export const fotoTitel = (f) => [datum(f.datum), km(f.km), f.auftragId, f.phase !== 'allgemein' ? f.phase : '', f.beschreibung].filter(Boolean).join(' · ');

export async function fotoHochladen(datei, bezug) {
  const typ = dateiTyp(datei.name, datei.type);
  if (!typ || !typ.startsWith('image/')) throw new Error(`${datei.name}: nur JPG, PNG oder HEIC.`);
  const dateiId = await speicher.backend.saveFile(new Uint8Array(await datei.arrayBuffer()), datei.name, typ); // Original, unverändert
  const mini = await verkleinert(datei, 320, 0.7);
  await speicher.neu('fotos', { datum: heute(), phase: 'allgemein', markierungen: [], beschreibung: '', ...bezug, dateiId, vorschau: mini ? await alsDataUrl(mini) : '' }, datei.name);
}

// Foto-Block mit Kamera, Galerie und Liste. bezug: {fahrzeugId, auftragId?, schadenId?, protokollId?, pruefpunkt?}
export function fotoBlock(bezug, filter, neuLaden, { phasen = false, gesperrt = false } = {}) {
  const fz = speicher.fahrzeug(bezug.fahrzeugId);
  const phase = h('select', {}, [['vorher', 'Vorher'], ['nachher', 'Nachher'], ['allgemein', 'Allgemein']].map(([v, t]) => h('option', { value: v }, t)));
  const stand = h('input', { type: 'number', min: 0, value: bezug.km ?? fz?.km ?? '' });
  const eingabe = (kamera) => {
    const i = h('input', { type: 'file', accept: 'image/*,.heic', multiple: !kamera, capture: kamera ? 'environment' : null, hidden: true, 'data-foto': kamera ? 'kamera' : 'galerie' });
    i.addEventListener('change', aktion(async () => {
      meldung('Foto wird gespeichert …');
      for (const d of i.files) await fotoHochladen(d, { ...bezug, km: stand.value === '' ? '' : +stand.value, phase: phasen ? phase.value : 'allgemein' });
      i.value = '';
      meldung('Gespeichert.');
      neuLaden();
    }));
    return h('label', { class: 'knopf' }, kamera ? '📷 Aufnehmen' : '🖼 Aus Galerie', i);
  };
  const liste = speicher.fotos.filter(filter);
  const kachel = (f) => h('figure', { onclick: aktion(() => fotoAnsehen(f, neuLaden, gesperrt)) },
    f.vorschau ? h('img', { src: f.vorschau, alt: fotoTitel(f) }) : h('div', { class: 'klein' }, 'Vorschau nur in Safari (HEIC)'),
    h('figcaption', {}, fotoTitel(f), f.markierungen?.length ? ' ✎' : ''));
  return h('div', {},
    gesperrt ? null : h('div', { class: 'leiste' },
      phasen ? h('label', {}, 'Phase', phase) : null,
      phasen ? h('label', {}, 'km-Stand', stand) : null,
      eingabe(true), eingabe(false)),
    phasen && liste.some((f) => f.phase !== 'allgemein')
      ? h('div', { class: 'vergleich' }, ['vorher', 'nachher'].map((p) => h('div', {}, h('h3', {}, p === 'vorher' ? 'Vorher' : 'Nachher'), h('div', { class: 'fotos' }, liste.filter((f) => f.phase === p).map(kachel)))))
      : null,
    h('div', { class: 'fotos' }, liste.filter((f) => !phasen || f.phase === 'allgemein' || !liste.some((x) => x.phase !== 'allgemein')).map(kachel)));
}

export async function fotoAnsehen(foto, neuLaden, gesperrt) {
  const { bytes, typ, name } = await speicher.backend.loadFile(foto.dateiId);
  const url = URL.createObjectURL(new Blob([bytes], { type: typ }));
  let marken = [...(foto.markierungen || [])], werkzeug = 'pfeil', beginn = null;
  // Fotos eines unterschriebenen Protokolls bleiben unverändert
  if (speicher.protokolle.some((p) => p.id === foto.protokollId && p.abgeschlossen)) gesperrt = true;
  const schreibbar = speicher.darfSchreiben && !gesperrt;
  const img = h('img', { src: url, alt: fotoTitel(foto) });
  const svg = s('svg', {});
  const male = (vorschau) => {
    const w = img.naturalWidth || 1, hh = img.naturalHeight || 1;
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    svg.replaceChildren(...[...marken, ...(vorschau ? [vorschau] : [])].map((m) => {
      const f = formen(m, w, hh);
      return f.pfad ? s('path', { d: f.pfad, fill: 'none', stroke: FARBE, 'stroke-width': f.strich })
        : s('text', { x: f.text.x, y: f.text.y, fill: FARBE, 'font-size': f.text.groesse, 'font-weight': 'bold', stroke: '#fff', 'stroke-width': f.strich / 2, 'paint-order': 'stroke' }, f.text.text);
    }));
  };
  img.addEventListener('load', () => male());
  const text = h('input', { placeholder: 'Text für Textmarkierung', maxlength: 60 });
  const punkt = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000); };
  if (schreibbar) {
    svg.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const [x, y] = punkt(e);
      if (werkzeug === 'text') {
        if (!text.value.trim()) return meldung('Erst den Text eingeben, dann auf das Foto tippen.', true);
        marken.push({ art: 'text', x1: x, y1: y, text: text.value.trim() });
        return male();
      }
      svg.setPointerCapture(e.pointerId);
      beginn = [x, y];
    });
    const neu = (e) => { const [x, y] = punkt(e); return { art: werkzeug, x1: beginn[0], y1: beginn[1], x2: x, y2: y }; };
    svg.addEventListener('pointermove', (e) => { if (beginn) male(neu(e)); });
    svg.addEventListener('pointerup', (e) => {
      if (!beginn) return;
      const m = neu(e);
      if (Math.hypot(m.x2 - m.x1, m.y2 - m.y1) > 0.02) marken.push(m);
      beginn = null; male();
    });
  }
  const knoepfe = [['pfeil', '➚ Pfeil'], ['kreis', '◯ Kreis'], ['text', 'T Text']].map(([k, t]) => h('button', { type: 'button', class: k === werkzeug ? 'an' : '', onclick: (e) => { werkzeug = k; knoepfe.forEach((b) => b.classList.remove('an')); e.currentTarget.classList.add('an'); } }, t));
  const beschr = h('input', { value: foto.beschreibung || '', maxlength: 200 });
  const d = dialog(fotoTitel(foto) || 'Foto',
    schreibbar ? h('div', { class: 'leiste' }, knoepfe, knopf('↶ Zurück', () => { marken.pop(); male(); })) : null,
    schreibbar ? text : null,
    h('div', { class: 'foto-buehne' }, img, svg),
    schreibbar ? h('label', {}, 'Beschreibung', beschr) : null,
    h('div', { class: 'leiste' },
      schreibbar ? knopf('Speichern', async () => { await speicher.aendern('fotos', foto.id, { markierungen: marken, beschreibung: beschr.value.trim() }); d.close(); neuLaden(); }, { class: 'haupt' }) : null,
      h('a', { class: 'knopf', href: url, download: name }, 'Original laden'),
      speicher.istAdmin && !gesperrt ? knopf('Foto löschen', async () => {
        if (!(await frage('Foto samt Original endgültig löschen?', 'Löschen'))) return;
        await speicher.loeschen('fotos', foto.id, name);
        await speicher.backend.deleteFile(foto.dateiId);
        d.close(); neuLaden();
      }, { class: 'gefahr' }) : null));
  d.addEventListener('close', () => URL.revokeObjectURL(url));
}

