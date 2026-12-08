// Nachbildung der benutzten Firebase-Funktionen im Arbeitsspeicher (nur für Tests).
// Prüft typische Firestore-Grenzen, aber KEINE Sicherheitsregeln.
export const db = new Map();       // Pfad -> Daten
const versionen = new Map();
const konten = new Map([['admin@test.local', { uid: 'u1', pw: 'geheim123' }]]);
db.set('benutzer/u1', { rolle: 'admin', name: 'Test Admin', email: 'admin@test.local' });
let nutzer = null, hoerer = null, zaehler = 0;
globalThis.__db = db;

export class Bytes { constructor(a) { this.a = a; } static fromUint8Array(a) { return new Bytes(a.slice()); } toUint8Array() { return this.a.slice(); } }

function pruefe(v, pfad, inArray = false) {
  if (v === undefined) throw new Error(`Firestore: undefined in ${pfad}`);
  if (Array.isArray(v)) { if (inArray) throw new Error(`Firestore: verschachteltes Array in ${pfad}`); v.forEach((x) => pruefe(x, pfad, true)); }
  else if (v && typeof v === 'object' && !(v instanceof Bytes)) Object.entries(v).forEach(([k, x]) => pruefe(x, `${pfad}.${k}`));
}
function kopie(v) {
  if (v instanceof Bytes) return v;
  if (Array.isArray(v)) return v.map(kopie);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, kopie(x)]));
  return v;
}
function schreibe(pfad, daten) {
  pruefe(daten, pfad);
  const groesse = daten.daten instanceof Bytes ? daten.daten.a.length : JSON.stringify(daten).length;
  if (groesse > 1_048_000) throw new Error(`Firestore: Dokument zu groß (${pfad})`);
  db.set(pfad, kopie(daten)); versionen.set(pfad, (versionen.get(pfad) || 0) + 1);
}
const snap = (pfad) => ({ id: pfad.split('/').pop(), exists: () => db.has(pfad), data: () => kopie(db.get(pfad)) });

export const initializeApp = () => ({});
export const getAuth = () => ({});
export const onAuthStateChanged = (_, cb) => { hoerer = cb; setTimeout(() => cb(nutzer), 0); };
const an = (u) => { nutzer = u; setTimeout(() => hoerer?.(u), 0); };
export async function signInWithEmailAndPassword(_, mail, pw) {
  const k = konten.get(mail);
  if (!k || k.pw !== pw) throw Object.assign(new Error('x'), { code: 'auth/invalid-credential' });
  an({ uid: k.uid, email: mail });
}
export async function createUserWithEmailAndPassword(_, mail, pw) {
  const k = { uid: `u${konten.size + 1}`, pw };
  konten.set(mail, k); const user = { uid: k.uid, email: mail }; an(user); return { user };
}
export const signOut = async () => an(null);
export const sendPasswordResetEmail = async () => {};

export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const collection = (_, ...p) => ({ pfad: p.join('/') });
export const doc = (basis, ...p) => {
  if (basis.pfad && !p.length) { const id = `id${Date.now().toString(36)}${++zaehler}`; return { id, pfad: `${basis.pfad}/${id}` }; }
  return { id: p.at(-1), pfad: p.join('/') };
};
export const getDoc = async (r) => snap(r.pfad);
export async function getDocs(q) {
  const tiefe = q.pfad.split('/').length + 1;
  let docs = [...db.keys()].filter((k) => k.startsWith(`${q.pfad}/`) && k.split('/').length === tiefe).map(snap);
  if (q.sort) docs.sort((a, b) => b.data()[q.sort].localeCompare(a.data()[q.sort]));
  if (q.max) docs = docs.slice(0, q.max);
  return { docs };
}
export const setDoc = async (r, d) => schreibe(r.pfad, d);
export function writeBatch() {
  const ops = [];
  return {
    set: (r, d) => ops.push(() => schreibe(r.pfad, d)),
    update: (r, d) => ops.push(() => { if (!db.has(r.pfad)) throw new Error(`fehlt: ${r.pfad}`); schreibe(r.pfad, { ...db.get(r.pfad), ...d }); }),
    delete: (r) => ops.push(() => db.delete(r.pfad)),
    commit: async () => ops.forEach((f) => f()),
  };
}
export async function runTransaction(_, fn) {
  for (let versuch = 0; versuch < 50; versuch++) {
    const gelesen = new Map(), ops = [];
    const ergebnis = await fn({
      get: async (r) => { gelesen.set(r.pfad, versionen.get(r.pfad) || 0); await new Promise((ok) => setTimeout(ok, Math.random() * 5)); return snap(r.pfad); },
      set: (r, d) => ops.push(() => schreibe(r.pfad, d)),
    });
    if ([...gelesen].every(([p, v]) => (versionen.get(p) || 0) === v)) { ops.forEach((f) => f()); return ergebnis; }
  }
  throw new Error('Transaktion fehlgeschlagen');
}
export const query = (c, ...teile) => Object.assign({ pfad: c.pfad }, ...teile);
export const orderBy = (feld) => ({ sort: feld });
export const limit = (n) => ({ max: n });
