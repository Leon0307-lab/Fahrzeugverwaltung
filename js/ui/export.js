import { h, dialog, meldung, knopf } from './dom.js';
import { speicher } from './store.js';
import { pdfFoto } from './widgets.js';
import { VORLAGEN } from '../pdf/templates.js';
import { heute } from '../core/util.js';

let logo;
export async function pdfErzeugen(key, { fahrzeugId, auftrag, protokoll }) {
  const v = VORLAGEN[key];
  meldung(`${v.name} wird erstellt …`);
  logo ||= new Uint8Array(await (await fetch('assets/logo.png')).arrayBuffer());
  const von = (liste) => speicher[liste].filter((x) => x.fahrzeugId === fahrzeugId);
  const ctx = {
    lib: window.PDFLib, logo, firma: speicher.firma, fahrzeug: speicher.fahrzeug(fahrzeugId), auftrag, protokoll,
    auftraege: von('auftraege'), schaeden: von('schaeden').sort((a, b) => a.nummer.localeCompare(b.nummer)), protokolle: von('protokolle'), wartungen: von('wartungen'), dokumente: von('dokumente'),
  };
  // Nur die Fotos laden, die diese Vorlage wirklich druckt
  const brauchtFoto = {
    fotodoku: (f) => !auftrag || f.auftragId === auftrag.id, schadensbericht: (f) => f.schadenId, nachweis: (f) => f.auftragId === auftrag?.id,
    annahme: (f) => f.protokollId === protokoll?.id, uebergabe: (f) => f.protokollId === protokoll?.id, inspektion: (f) => f.protokollId === protokoll?.id, pruefung: (f) => f.protokollId === protokoll?.id,
  }[key];
  ctx.fotos = [];
  if (brauchtFoto) for (const f of von('fotos').filter(brauchtFoto)) ctx.fotos.push(await pdfFoto(f));

  const bytes = await v.bauen(ctx);
  const name = `${v.name} ${ctx.fahrzeug.kennzeichen} ${protokoll?.nummer || auftrag?.nummer || heute()}`.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/ +/g, '_') + '.pdf';
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const d = dialog(v.name,
    h('p', {}, 'Das PDF ist fertig. Beim Drucken „Tatsächliche Größe / 100 %“ wählen, damit die Falzmarken stimmen.'),
    h('div', { class: 'leiste' },
      h('a', { class: 'knopf haupt', href: url, target: '_blank', rel: 'noopener', id: 'pdf-oeffnen' }, 'Öffnen / Drucken'),
      h('a', { class: 'knopf', href: url, download: name, id: 'pdf-laden' }, 'Herunterladen'),
      speicher.darfSchreiben ? knopf('In Fahrzeugakte ablegen', async () => {
        const dateiId = await speicher.backend.saveFile(bytes, name, 'application/pdf');
        await speicher.neu('dokumente', { fahrzeugId, titel: name.replace(/\.pdf$/, '').replaceAll('_', ' '), kategorie: ['nachweis', 'reparaturauftrag'].includes(key) ? 'Reparaturbericht' : 'Sonstiges Dokument', datum: heute(), ablauf: '', notiz: '', dateiId, dateiname: name }, name);
        meldung('In der Akte gespeichert.');
      }) : null));
  d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 60_000));
}
export const pdfKnopf = (key, ctx, attrs = {}) => knopf(`PDF: ${VORLAGEN[key].name}`, () => pdfErzeugen(key, typeof ctx === 'function' ? ctx() : ctx), { 'data-pdf': key, ...attrs });
