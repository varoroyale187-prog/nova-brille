// Die Leitung zum Handy in der Tasche: Nova-App am Handy (android/…/Brille.kt) als Rückhalt der Brille.
// Nachrichten (WhatsApp, Discord, …), Gedächtnis, Kalender, Listen, Musik: dafür muss kein PC laufen.
// Dasselbe Rohr wie zum PC (leitung.js), aber eigene Pfade und ein eigener Schlüssel.
import { handySchluessel, seal, open } from "./krypto.js";
import { Leitung } from "./leitung.js";

const zufall = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");

export class Handy {
  /** onDa(da, m): Handy ist (nicht mehr) erreichbar. onMeldung(m): Das Handy meldet von sich aus etwas. */
  constructor({ token, base, onDa, onMeldung, onSchub, onSpur }) {
    Object.assign(this, { token, base, onDa: onDa || (() => {}), onMeldung: onMeldung || (() => {}), onSchub: onSchub || (() => {}), onSpur: onSpur || (() => {}) });
    this.da = false;
    this.info = {};
    this.vorrat = null;     // die neuesten Chats, die das Handy von selbst geschickt hat (und bei Neuem wieder schickt)
    this.ich = zufall(8);
    this.offen = new Map(); // id → {resolve, timer, nochmal}
    this.gehoert = 0;       // wann zuletzt etwas vom Handy kam
    this.hallo = 0;
    this.fehl = 0;
  }

  async start() {
    this.k = await handySchluessel(this.token);
    this.leitung = new Leitung({
      base: this.base,
      sendePfad: this.k.frageTopic,
      hoerPfad: () => this.k.antwortTopic + this.ich,
      onNachricht: (t) => this.#nachricht(t),
      // Neuer Pfad: dem Handy gleich sagen, wo es jetzt antworten soll
      onAbriss: () => { this.ich = zufall(8); setTimeout(() => this.da && !document.hidden && this.klopfen(), 1500); },
    });
    this.leitung.start();
    this.klopfen();
    // Ist das Handy da: alle 40 s ein Lebenszeichen (es merkt daran, dass Nova offen ist). Sonst alle 20 s nachsehen.
    setInterval(() => {
      if (document.hidden) return;
      const still = Date.now() - (this.da ? this.gehoert : this.hallo);
      if (still > (this.da ? 40000 : 20000) && Date.now() - this.hallo > 8000) this.klopfen();
    }, 4000);
  }

  /** „Bist du da?“ */
  async klopfen() {
    this.hallo = Date.now();
    const r = await this.#frage({ art: "hallo" }, 5000);
    if (!r.fehler) { this.fehl = 0; return; }
    // Einmal verschluckt ist noch nicht weg (beim Dienst kann ein toter Empfänger gehangen haben): gleich nochmal
    if (++this.fehl === 1) return this.klopfen();
    this.#stand(false);
  }

  #stand(da, m) {
    const neu = da !== this.da;
    this.da = da;
    if (!da) this.vorrat = null;
    if (m) this.info = m;
    if (neu) this.onSpur(da ? "Handy da" : "Handy weg");
    if (neu || m) this.onDa(da, this.info);
  }

  /** Fragt das Handy. → seine Nachricht, oder {fehler} */
  frage(nachricht, ms = 15000) { return this.#frage(nachricht, ms); }

  /** Ohne Antwort. */
  sage(nachricht) { return this.#senden(nachricht, zufall(10)).catch(() => {}); }

  async #senden(nachricht, id) {
    const text = JSON.stringify({ id, zeit: Math.floor(Date.now() / 1000), ...nachricht, von: this.ich });
    await this.leitung.senden(await seal(this.k.key, text));
  }

  #frage(nachricht, ms) {
    return new Promise((resolve) => {
      const id = zufall(10);
      const fertig = (r) => {
        const e = this.offen.get(id);
        if (!e) return;
        clearTimeout(e.timer);
        clearTimeout(e.nochmal);
        this.offen.delete(id);
        resolve(r);
      };
      const WEG = { fehler: "Das Handy antwortet nicht.", weg: true };
      const e = { fertig, timer: setTimeout(() => fertig(WEG), ms), nochmal: null, lang: nachricht.art === "frage" || nachricht.art === "senden" || nachricht.art === "werkzeug" };
      this.offen.set(id, e);
      this.#senden(nachricht, id).then(() => {
        // Abgeholt, aber keine Bestätigung: einmal nachschicken (das Handy erkennt die doppelte an der id)
        if (e.lang && this.offen.has(id)) e.nochmal = setTimeout(() => { if (this.offen.has(id) && !e.bestaetigt) this.#senden(nachricht, id).catch(() => {}); }, 4000);
      }, () => fertig(WEG));
    });
  }

  async #nachricht(roh) {
    const klar = await open(this.k.key, roh);
    if (!klar) return;
    let m;
    try { m = JSON.parse(klar); } catch { return; }
    this.gehoert = Date.now();
    this.onSpur(`Handy: ${m.typ}`);
    if (m.typ === "meldung") { this.#stand(true); return this.onMeldung(m); }
    if (m.typ === "chats" && m.schub) { this.#stand(true); this.vorrat = Array.isArray(m.kanaele) ? m.kanaele : []; return this.onSchub(); }
    const e = this.offen.get(m.id);
    if (m.typ === "da") this.#stand(true, m);
    if (!e) return;
    if (m.typ === "angekommen") {
      // Der Auftrag läuft: Jetzt darf es dauern
      e.bestaetigt = true;
      clearTimeout(e.nochmal);
      clearTimeout(e.timer);
      e.timer = setTimeout(() => e.fertig({ fehler: "Das hat am Handy zu lange gedauert." }), 130000);
      return;
    }
    e.fertig(m);
  }

  /** Die App war weg oder das Netz hat gewechselt. */
  wieder() { if (this.leitung) { this.leitung.neu(); this.klopfen(); } }
}
