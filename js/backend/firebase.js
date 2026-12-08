// Datenzugriff. Alles liegt in Cloud Firestore (auch Dateien, in Teilstücken),
// damit der kostenlose Spark-Tarif reicht (Cloud Storage verlangt Blaze).
import * as fb from './sdk.js';

export const SAMMLUNGEN = ['fahrzeuge', 'auftraege', 'schaeden', 'protokolle', 'fotos', 'dokumente', 'wartungen', 'einstellungen', 'zaehler'];
export const TEIL_GROESSE = 900_000;          // Firestore-Dokumente sind auf 1 MiB begrenzt
export const MAX_DATEI = 15 * 1024 * 1024;

// Firestore lehnt "undefined" ab.
const sauber = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && k !== 'id'));

export function createBackend(config) {
  const app = fb.initializeApp(config);
  const auth = fb.getAuth(app);
  const db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache() });
  let ich = null; // {uid, email, name, rolle}

  const ref = (c, id) => fb.doc(db, c, id);
  const neueId = (c) => fb.doc(fb.collection(db, c)).id;
  const stempel = () => ({ geaendertAm: new Date().toISOString(), geaendertVon: ich?.name || ich?.email || '' });
  const buche = (schreiber, aktion, sammlung, id, text) => schreiber.set(ref('protokollbuch', neueId('protokollbuch')), {
    zeit: new Date().toISOString(), uid: ich.uid, name: ich.name || ich.email, aktion, sammlung, docId: id, text: text || '',
  });
  const alle = async (c) => (await fb.getDocs(fb.collection(db, c))).docs.map((d) => ({ ...d.data(), id: d.id }));

  return {
    get ich() { return ich; },

    onUser(cb) {
      fb.onAuthStateChanged(auth, async (u) => {
        if (!u) { ich = null; return cb(null); }
        let rolle = null, name = '';
        try {
          const s = await fb.getDoc(ref('benutzer', u.uid));
          if (s.exists()) ({ rolle, name = '' } = s.data());
        } catch { /* keine Berechtigung = noch nicht freigeschaltet */ }
        ich = { uid: u.uid, email: u.email, name, rolle };
        cb(ich);
      });
    },
    login: (mail, pw) => fb.signInWithEmailAndPassword(auth, mail, pw),
    async register(mail, pw, name) {
      const { user } = await fb.createUserWithEmailAndPassword(auth, mail, pw);
      await fb.setDoc(ref('anfragen', user.uid), { email: mail, name, zeit: new Date().toISOString() });
    },
    logout: () => fb.signOut(auth),
    resetPassword: (mail) => fb.sendPasswordResetEmail(auth, mail),

    list: alle,
    async get(c, id) {
      const s = await fb.getDoc(ref(c, id));
      return s.exists() ? { ...s.data(), id: s.id } : null;
    },
    async create(c, daten, text, id = neueId(c)) {
      const b = fb.writeBatch(db);
      b.set(ref(c, id), { ...sauber(daten), erstelltAm: new Date().toISOString(), ...stempel() });
      buche(b, 'angelegt', c, id, text);
      await b.commit();
      return id;
    },
    async update(c, id, daten, text) {
      const b = fb.writeBatch(db);
      b.update(ref(c, id), { ...sauber(daten), ...stempel() });
      buche(b, 'geändert', c, id, text);
      await b.commit();
    },
    async remove(c, id, text) {
      const b = fb.writeBatch(db);
      b.delete(ref(c, id));
      buche(b, 'gelöscht', c, id, text);
      await b.commit();
    },

    // Fortlaufende Nummer: Zähler und Datensatz in EINER Transaktion, damit nie doppelt vergeben wird.
    async createNumbered(c, praefix, daten, jahr = new Date().getFullYear()) {
      const zaehlerId = `${praefix}-${jahr}`;
      return fb.runTransaction(db, async (t) => {
        const s = await t.get(ref('zaehler', zaehlerId));
        const laufnr = (s.exists() ? s.data().wert : 0) + 1;
        const nummer = `${zaehlerId}-${String(laufnr).padStart(4, '0')}`;
        t.set(ref('zaehler', zaehlerId), { wert: laufnr });
        t.set(ref(c, nummer), { ...sauber(daten), nummer, zaehlerId, laufnr, erstelltAm: new Date().toISOString(), ...stempel() });
        buche(t, 'angelegt', c, nummer, nummer);
        return nummer;
      });
    },

    async saveFile(bytes, name, typ) {
      if (!bytes.length) throw new Error('Die Datei ist leer.');
      if (bytes.length > MAX_DATEI) throw new Error('Datei ist größer als 15 MB.');
      const id = neueId('dateien');
      const teile = Math.ceil(bytes.length / TEIL_GROESSE);
      for (let i = 0; i < teile; i++) {
        await fb.setDoc(fb.doc(db, 'dateien', id, 'teile', String(i)),
          { daten: fb.Bytes.fromUint8Array(bytes.slice(i * TEIL_GROESSE, (i + 1) * TEIL_GROESSE)) });
      }
      // Kopfdatensatz zuletzt: bricht der Upload ab, gibt es keine halbe Datei.
      await fb.setDoc(ref('dateien', id), { name, typ, groesse: bytes.length, teile, erstelltAm: new Date().toISOString() });
      return id;
    },
    async loadFile(id) {
      const kopf = await fb.getDoc(ref('dateien', id));
      if (!kopf.exists()) throw new Error('Datei nicht gefunden.');
      const { name, typ, groesse, teile } = kopf.data();
      const bytes = new Uint8Array(groesse);
      for (let i = 0; i < teile; i++) {
        const s = await fb.getDoc(fb.doc(db, 'dateien', id, 'teile', String(i)));
        if (!s.exists()) throw new Error('Datei ist unvollständig.');
        bytes.set(s.data().daten.toUint8Array(), i * TEIL_GROESSE);
      }
      return { bytes, name, typ };
    },
    async deleteFile(id) {
      const kopf = await fb.getDoc(ref('dateien', id));
      if (!kopf.exists()) return;
      const b = fb.writeBatch(db);
      for (let i = 0; i < kopf.data().teile; i++) b.delete(fb.doc(db, 'dateien', id, 'teile', String(i)));
      b.delete(ref('dateien', id));
      await b.commit();
    },

    // Benutzerverwaltung (nur Admin)
    async setRole(uid, daten) {
      const b = fb.writeBatch(db);
      if (daten) b.set(ref('benutzer', uid), daten); else b.delete(ref('benutzer', uid));
      b.delete(ref('anfragen', uid));
      buche(b, daten ? 'Rolle gesetzt' : 'Zugang entfernt', 'benutzer', uid, daten?.rolle);
      await b.commit();
    },
    async auditLog(anzahl = 200) {
      const q = fb.query(fb.collection(db, 'protokollbuch'), fb.orderBy('zeit', 'desc'), fb.limit(anzahl));
      return (await fb.getDocs(q)).docs.map((d) => d.data());
    },

    async restoreDoc(c, id, daten) { await fb.setDoc(ref(c, id), sauber(daten)); },
    async restoreFile(id, meta, bytes) {
      const teile = Math.ceil(bytes.length / TEIL_GROESSE);
      for (let i = 0; i < teile; i++) {
        await fb.setDoc(fb.doc(db, 'dateien', id, 'teile', String(i)),
          { daten: fb.Bytes.fromUint8Array(bytes.slice(i * TEIL_GROESSE, (i + 1) * TEIL_GROESSE)) });
      }
      await fb.setDoc(ref('dateien', id), { ...sauber(meta), groesse: bytes.length, teile });
    },
  };
}
