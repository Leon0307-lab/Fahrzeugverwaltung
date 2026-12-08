// Zwischenspeicher aller Datensätze; jede Änderung geht über das Backend und aktualisiert ihn.
const LISTEN = ['fahrzeuge', 'auftraege', 'schaeden', 'protokolle', 'fotos', 'dokumente', 'wartungen'];

export const speicher = {
  backend: null,
  firma: { name: 'Avdija IT & Digitalservice', strasse: '', ort: '', kontakt: '' },
  async laden() {
    const alle = await Promise.all(LISTEN.map((c) => this.backend.list(c)));
    LISTEN.forEach((c, i) => { this[c] = alle[i]; });
    const firma = await this.backend.get('einstellungen', 'firma');
    if (firma) this.firma = firma;
  },
  async auffrischen(c) { this[c] = await this.backend.list(c); },
  fahrzeug(id) { return this.fahrzeuge.find((f) => f.id === id); },
  get darfSchreiben() { return ['admin', 'mitarbeiter'].includes(this.backend.ich?.rolle); },
  get istAdmin() { return this.backend.ich?.rolle === 'admin'; },
  async neu(c, daten, text) { const id = await this.backend.create(c, daten, text); await this.auffrischen(c); return id; },
  async nummeriert(c, praefix, daten) { const id = await this.backend.createNumbered(c, praefix, daten); await this.auffrischen(c); return id; },
  async aendern(c, id, daten, text) { await this.backend.update(c, id, daten, text); await this.auffrischen(c); },
  async loeschen(c, id, text) { await this.backend.remove(c, id, text); await this.auffrischen(c); },
};
