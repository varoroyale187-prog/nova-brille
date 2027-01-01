// Die Leitung zwischen Brille und PC: ein „Rohr“ (Piping Server, https://ppng.io).
//
// Warum nicht mehr ntfy.sh: Seit dem 16.12.2026 lehnt ntfy.sh jedes Absenden von fremden Webseiten ab
// (https://blog.ntfy.sh/2026/12/16/abuse-cross-site-publishing/), und die Brillen-App ist eine Webseite.
//
// So geht ein Rohr: Einer schickt mit POST an einen Pfad, der andere holt mit GET vom selben Pfad ab. Der Dienst
// verbindet die beiden direkt und speichert nichts. Wer zuerst da ist, wartet auf den anderen. Das POST ist erst
// fertig, wenn der andere alles bekommen hat. Damit weiß die Brille sicher, ob Nova am PC die Nachricht hat.
// Auf einem Pfad darf immer nur einer warten und einer senden (sonst Antwort 400).
// Die Pfade sind geheim (aus dem Schlüssel gerechnet), der Inhalt ist verschlüsselt (krypto.js).

export const ROHR = "https://ppng.io";

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const zeilen = (t) => t.split("\n").filter((z) => z.trim()).length;

/** Fehler mit Grund: "pcAus" (niemand holt ab), "netz" (Dienst nicht erreichbar), "langsam". */
function fehler(grund, text) {
  return Object.assign(new Error(text || grund), { grund, netz: grund === "netz" });
}

export class Leitung {
  /**
   * base: Adresse des Rohr-Dienstes
   * sendePfad: dort holt Nova am PC ab
   * hoerPfad(): dort holt diese Brille ihre Antworten ab (für jede offene App ein eigener; wird vor jedem
   *   Abholen neu gefragt, weil die App nach einem Abriss auf einen frischen Pfad umzieht)
   * onNachricht(text), onStand(steht: boolean)
   * onAbriss(): Das Abholen ist gescheitert. Der alte Pfad kann beim Dienst noch „besetzt“ sein.
   */
  constructor({ base = ROHR, sendePfad, hoerPfad, onNachricht, onStand, onAbriss }) {
    this.base = base.replace(/\/$/, "");
    this.sendePfad = sendePfad;
    this.hoerPfad = typeof hoerPfad === "function" ? hoerPfad : () => hoerPfad;
    this.onNachricht = onNachricht || (() => {});
    this.onStand = onStand || (() => {});
    this.onAbriss = onAbriss || (() => {});
    this.laeuft = false;
    this.lauf = 0;
    this.ab = null;
    this.steht = null;
    this.kette = Promise.resolve();
    // So lange wartet ein POST darauf, dass der PC abholt, bevor es „PC aus“ heißt
    this.warteMs = 6000;
  }

  start() {
    this.laeuft = true;
    this.#hoeren();
  }

  stop() {
    this.laeuft = false;
    this.lauf++;
    try { this.ab?.abort(); } catch {}
  }

  /** Empfang frisch aufbauen (die App war weg, die alte Anfrage ist vielleicht tot). */
  neu() {
    if (!this.laeuft) return;
    try { this.ab?.abort(); } catch {}
    this.#hoeren();
  }

  #stand(steht) {
    if (this.steht === steht) return;
    this.steht = steht;
    try { this.onStand(steht); } catch {}
  }

  async #hoeren() {
    const lauf = ++this.lauf;
    const gilt = () => this.laeuft && lauf === this.lauf;
    let pause = 500;
    while (gilt()) {
      const ab = (this.ab = new AbortController());
      const beginn = Date.now();
      // Bleibt die Anfrage ein paar Sekunden offen, steht die Leitung (sie wartet jetzt auf Post vom PC)
      const stehtTimer = setTimeout(() => { if (gilt()) this.#stand(true); }, 2500);
      try {
        const r = await fetch(`${this.base}/${this.hoerPfad()}`, { cache: "no-store", signal: ab.signal });
        if (r.status === 200) {
          const t = await r.text();
          clearTimeout(stehtTimer);
          if (!gilt()) return;
          pause = 500;
          this.#stand(true);
          if (t) { try { this.onNachricht(t); } catch {} }
          continue;
        }
        // 400: Der Dienst meint, hier warte schon jemand (unsere eigene alte Anfrage, die er noch nicht vergessen hat)
        clearTimeout(stehtTimer);
        await r.text().catch(() => {});
        if (!gilt()) return;
        try { this.onAbriss(); } catch {}
        await schlaf(300);
      } catch (e) {
        clearTimeout(stehtTimer);
        if (!gilt()) return;
        try { this.onAbriss(); } catch {}
        // Nach langem Warten getrennt: Das ist nur eine müde Leitung, gleich neu aufbauen.
        // Scheitert es sofort, ist der Dienst (oder das Internet) weg: langsamer werden.
        if (Date.now() - beginn > 15000) { pause = 500; continue; }
        this.#stand(false);
        await schlaf(pause);
        pause = Math.min(pause * 2, 10000);
      }
    }
  }

  /**
   * Schickt einen Text zu Nova am PC. Kommt erst zurück, wenn der PC ihn abgeholt hat.
   * Nachrichten gehen der Reihe nach (auf einem Pfad darf nur einer gleichzeitig senden).
   */
  senden(inhalt) {
    const p = this.kette.then(() => this.#sende(inhalt));
    this.kette = p.catch(() => {});
    return p;
  }

  async #sende(inhalt) {
    // Große Nachrichten (Ton, Foto) brauchen auf langsamer Leitung länger
    const gesamtMs = 10000 + Math.round(inhalt.length / 15);
    const beginn = Date.now();
    const ende = beginn + gesamtMs;
    for (;;) {
      const ab = new AbortController();
      let grund = "";
      let r;
      const kopfTimer = setTimeout(() => { grund = "netz"; ab.abort(); }, 10000);
      try {
        r = await fetch(`${this.base}/${this.sendePfad}`, {
          method: "POST",
          body: inhalt,
          headers: { "Content-Type": "text/plain" },
          cache: "no-store",
          signal: ab.signal,
        });
      } catch {
        throw fehler("netz", "Der Dienst für die Leitung ist nicht erreichbar");
      } finally {
        clearTimeout(kopfTimer);
      }
      if (r.status === 400) {
        // Auf diesem Pfad wartet schon eine Nachricht auf den PC (eine frühere von uns, oder eine zweite offene
        // App sendet gerade): kurz warten, nochmal. Bleibt es dabei, holt der PC offenbar nicht ab.
        await r.text().catch(() => {});
        if (Date.now() - beginn > this.warteMs) throw fehler("pcAus", "Nova am PC holt nicht ab");
        await schlaf(250);
        continue;
      }
      if (!r.ok) throw Object.assign(fehler("netz", "Der Dienst für die Leitung antwortet mit Fehler " + r.status), { status: r.status });
      // Die Antwort kommt zeilenweise: erst „wartet auf den Empfänger“, und sobald der PC abholt, geht es weiter.
      let bisher = "";
      const dec = new TextDecoder();
      const warteTimer = setTimeout(() => { if (zeilen(bisher) < 2) { grund = "pcAus"; ab.abort(); } }, this.warteMs);
      const gesamtTimer = setTimeout(() => { grund = grund || "langsam"; ab.abort(); }, Math.max(1000, ende - Date.now()));
      try {
        const leser = r.body.getReader();
        for (;;) {
          const { done, value } = await leser.read();
          if (done) break;
          bisher += dec.decode(value, { stream: true });
        }
      } catch {
        if (grund === "pcAus") throw fehler("pcAus", "Nova am PC holt nicht ab");
        if (grund === "langsam") throw fehler("langsam", "Die Leitung ist zu langsam");
        throw fehler("netz", "Die Leitung ist abgerissen");
      } finally {
        clearTimeout(warteTimer);
        clearTimeout(gesamtTimer);
      }
      if (/\[ERROR\]/.test(bisher)) throw fehler("netz", "Die Leitung ist abgerissen");
      return;
    }
  }

  /** Ist der Dienst von hier aus überhaupt erreichbar? */
  async erreichbar() {
    try {
      const r = await fetch(`${this.base}/version`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
      return r.ok;
    } catch {
      return false;
    }
  }
}
