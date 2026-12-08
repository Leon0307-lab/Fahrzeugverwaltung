// Kleiner DOM-Baukasten. Inhalte werden immer als Text eingefügt (kein innerHTML, kein XSS).
const SVG = 'http://www.w3.org/2000/svg';

function bauen(el, attrs, kinder) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.dataset.wert = v;
    else if (k === 'checked') el.checked = true;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kinder.flat(Infinity).filter((c) => c != null && c !== false));
  if (attrs && attrs.value != null) el.value = attrs.value; // nach den <option>-Kindern
  return el;
}
export const h = (tag, attrs, ...kinder) => bauen(document.createElement(tag), attrs, kinder);
export const s = (tag, attrs, ...kinder) => bauen(document.createElementNS(SVG, tag), attrs, kinder);

export function meldung(text, fehler = false) {
  const m = h('div', { class: fehler ? 'fehler' : '' }, text);
  document.getElementById('meldung').append(m);
  setTimeout(() => m.remove(), fehler ? 7000 : 3000);
}

// Aktion mit Fehlerbehandlung; Knopf bleibt währenddessen gesperrt (kein Doppelklick)
export function aktion(fn) {
  return async (e) => {
    e?.preventDefault?.();
    const knopf = e?.submitter || (e?.currentTarget instanceof HTMLButtonElement ? e.currentTarget : null);
    if (knopf?.disabled) return;
    if (knopf) knopf.disabled = true;
    try { await fn(e); } catch (err) {
      console.error(err);
      meldung(err?.code === 'permission-denied' ? 'Keine Berechtigung für diese Aktion.' : err?.message || String(err), true);
    } finally { if (knopf) knopf.disabled = false; }
  };
}

export const knopf = (text, fn, attrs = {}) => h('button', { type: 'button', ...attrs, onclick: aktion(fn) }, text);

export function dialog(titel, ...inhalt) {
  const d = h('dialog', {}, h('div', { class: 'leiste' }, h('h2', {}, titel), h('button', { type: 'button', onclick: () => d.close() }, 'Schließen')), ...inhalt);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

export function frage(text, jaText = 'Ja') {
  return new Promise((ok) => {
    let antwort = false;
    const d = dialog('Bitte bestätigen', h('p', {}, text), h('button', { type: 'button', class: 'haupt', onclick: () => { antwort = true; d.close(); } }, jaText));
    d.addEventListener('close', () => ok(antwort));
  });
}

export function feld([k, label, typ = 'text', opt = {}], wert = '') {
  const attrs = { name: k, required: opt.pflicht };
  let eingabe;
  if (typ === 'select') {
    const optionen = opt.optionen.map((o) => (Array.isArray(o) ? o : [o, o]));
    eingabe = h('select', { ...attrs, value: wert ?? '' }, h('option', { value: '', disabled: opt.pflicht }, opt.pflicht ? 'Bitte wählen' : '–'), optionen.map(([v, t]) => h('option', { value: v }, t)));
  } else if (typ === 'textarea') eingabe = h('textarea', { ...attrs, value: wert ?? '' });
  else eingabe = h('input', { ...attrs, type: typ, value: wert ?? '', min: typ === 'number' ? 0 : null, step: typ === 'number' ? opt.schritt || 1 : null, placeholder: typ === 'month' ? 'JJJJ-MM' : null, maxlength: opt.max || 200 });
  return h('label', { class: typ === 'textarea' ? 'breit' : null }, label + (opt.pflicht ? ' *' : ''), eingabe);
}

// Formular aus Felddefinitionen mit Validierung
export function formular(felder, werte, absenden, { text = 'Speichern', pruefe } = {}) {
  const form = h('form', { class: 'raster' },
    felder.map((f) => (f.length === 1 ? h('h3', { class: 'breit' }, f[0]) : feld(f, werte[f[0]]))),
    h('div', { class: 'breit' }, h('button', { type: 'submit', class: 'haupt' }, text)));
  form.addEventListener('submit', aktion(async () => {
    const daten = {};
    for (const [k, label, typ, opt = {}] of felder.filter((f) => f.length > 1)) {
      let v = form.elements[k].value.trim();
      if (opt.gross) v = v.toUpperCase();
      if (opt.pflicht && !v) throw new Error(`Bitte ausfüllen: ${label}`);
      if (typ === 'month' && v && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new Error(`${label}: Format JJJJ-MM`);
      if (typ === 'number' && v !== '') { v = Number(v.replace(',', '.')); if (!Number.isFinite(v) || v < 0) throw new Error(`${label}: ungültige Zahl`); }
      daten[k] = v;
    }
    const fehler = pruefe?.(daten);
    if (fehler) throw new Error(fehler);
    await absenden(daten);
  }));
  return form;
}
