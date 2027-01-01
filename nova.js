// Nova auf der Meta Ray-Ban Display.
// Die Brille schickt Fragen verschlüsselt durch ein „Rohr“ (leitung.js) zu Nova am PC, die Antworten kommen
// durch ein zweites zurück. Der Schlüssel steht nur hinter # im Link (geht nie an einen Server).
//
// Zwei Ansichten: „frei“ (nur die Augen; das Mikrofon hört zu, solange die App offen ist, „Hey Nova …“)
// und „discord“ (die letzten Nachrichten aus den Servern von Novas Discord-Bot).
//
// Ab 0.67.7 der schnelle Weg: Hat der PC einmal den Google-Schlüssel herübergegeben, spricht die Brille direkt
// mit Googles Gemini Live (direkt.js). Dann antwortet Nova in etwa einer Sekunde und auch, wenn der PC aus ist.
// Der PC wird nur noch für das gebraucht, was am PC passiert (Werkzeug nova_auftrag).
import { schluessel, seal, open } from "./krypto.js";
import { foto, grund } from "./aufnahme.js";
import { Ohr, spiele, piep, ulawEncode, auf16k, b64, unb64 } from "./freihand.js";
import { Leitung, ROHR } from "./leitung.js";
import { Direkt } from "./direkt.js";
import { wetter, malen as wetterMalen, inWorten } from "./wetter.js";

const $ = (id) => document.getElementById(id);
const augen = $("augen"), augenknopf = $("augenknopf"), untertitel = $("untertitel"), gehoertEl = $("gehoert");
const video = $("kamera"), diktatform = $("diktatform"), diktat = $("diktat");
const dkopf = $("dkopf"), dserver = $("dserver"), dpunkte = $("dpunkte"), dliste = $("dliste"), karte = $("karte");

const params = new URLSearchParams(location.hash.slice(1));
let token = params.get("k") || "";
try {
  if (token) localStorage.setItem("nova-k", token);
  else token = localStorage.getItem("nova-k") || "";
} catch {}
// Adresse des Rohr-Dienstes (nur für Tests eine andere)
const rohr = (params.get("r") || ROHR).replace(/\/$/, "");
// Jede offene App hat ihren eigenen Antwort-Pfad („ich“). Nach einem Abriss zieht sie auf einen frischen um
// und sagt dem PC beim nächsten „hallo“, wie sie vorher hieß (der alte Pfad kann beim Dienst noch besetzt sein).
const zufall = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
let ich = zufall(), vorher = "";
let leitung = null;
let zuletztGehoert = 0;
// Die letzten Ereignisse auf der Leitung (nur zum Nachsehen bei Fehlern, verlässt die Brille nie)
const spur = [];
const merke = (was) => { spur.push(`${(performance.now() / 1000).toFixed(1)} ${was}`); if (spur.length > 60) spur.shift(); };
const PC_AUS = "Nova am PC antwortet nicht. Läuft dort Nova 0.67.5 oder neuer?";
let modus = "frei";
let k = null;
let pcDa = false;
// Was Nova am PC versteht („weck“ = gehörte Sätze mit „Hey Nova“, ab 0.67.4)
let pcKann = [];
const ALT_HINWEIS = "Nova am PC ist zu alt für „Hey Nova“. Bitte Nova 0.67.7 installieren.";
const pcZuAlt = () => pcDa && !pcKann.includes("weck");
const offen = new Map(); // id → {resolve, timer}: Fragen, die auf Antwort warten

// Freihändig: wach = Mikrofon hört zu; soll = es soll an sein (immer, solange die App offen ist und Meta es hergibt)
const frei = { wach: false, soll: false, denkt: false, spricht: false, folgeBis: 0, zaehler: 0, weck: new Map(), timer: null };
// Am PC (Vorschau im großen Browserfenster) wird geklickt statt gekniffen
const AM_PC = window.matchMedia("(min-width: 700px) and (min-height: 700px)").matches;
const START_HINWEIS = AM_PC ? "Einmal klicken, dann höre ich zu" : "Einmal kneifen, dann höre ich zu";
let verbindungsHinweis = false;
// Wie er in der Augen-Ansicht mit Nova spricht: "ohr" = Mikrofon („Hey Nova“), "diktat" = Metas Diktat.
// Diktat gilt, wenn Meta der App das Mikrofon nicht freigibt (dafür verlangt Meta den Entwicklermodus).
let sprechen = "ohr";
const DIKTAT_HINWEIS = AM_PC ? "Auf die Augen klicken und die Frage tippen" : "Kneifen, dann sprechen";

let lage = ""; // nur zum Nachsehen bei Fehlern, steht nicht im Display
function zustand(art, text) {
  augen.className = art;
  if (text !== undefined) lage = text;
}

/** Augen in Ruhe: offen, wenn Nova zuhört, sonst zu. */
const ruhe = () => (frei.wach || sprechen === "diktat" ? "ruhig" : "schlaeft");

let gesagtTimer = null;
/** Was Nova von ihm verstanden hat, direkt unter den Augen. fremd = „Nova“ kam darin (noch) nicht vor. */
function gesagt(text, ms = 0, fremd = false) {
  clearTimeout(gesagtTimer);
  gehoertEl.textContent = schluss(text || "");
  gehoertEl.classList.toggle("fremd", fremd);
  if (text && ms) gesagtTimer = setTimeout(() => (gehoertEl.textContent = ""), ms);
}
function gesagtBald(ms) {
  clearTimeout(gesagtTimer);
  gesagtTimer = setTimeout(() => (gehoertEl.textContent = ""), ms);
}

let hinweisTimer = null;
/** Kleiner Text unter den Augen (nur in der Augen-Ansicht). ms = verschwindet von selbst. */
function hinweis(text, ms = 0, leise = false) {
  clearTimeout(hinweisTimer);
  untertitel.textContent = text || "";
  untertitel.classList.toggle("leise", leise);
  if (text && ms) hinweisTimer = setTimeout(() => (untertitel.textContent = ""), ms);
}

// ---------- Ton ----------

/** Die Stimme der Brille (Ersatz, wenn vom PC kein Ton kommt). Fertig, wenn sie ausgesprochen hat. */
function sprich(text) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window) || !text) return resolve();
    let fertig = false;
    const ende = () => { if (!fertig) { fertig = true; resolve(); } };
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "de-DE";
      const de = speechSynthesis.getVoices().find((v) => /^de/i.test(v.lang));
      if (de) u.voice = de;
      u.onend = ende;
      u.onerror = ende;
      speechSynthesis.speak(u);
      setTimeout(ende, 4000 + text.length * 90);
    } catch { ende(); }
  });
}

let eigenerCtx = null, wiedergabe = null;
async function tonCtx() {
  if (ohr.ctx) return ohr.ctx;
  try {
    eigenerCtx ||= new AudioContext();
    if (eigenerCtx.state !== "running") await eigenerCtx.resume();
    return eigenerCtx.state === "running" ? eigenerCtx : null;
  } catch { return null; }
}

/** Antwort hörbar machen: Novas eigene Stimme vom PC, sonst die Stimme der Brille. */
async function sagen(r) {
  const text = r.antwort || r.fehler || "";
  try {
    const ctx = r.ton ? await tonCtx() : null;
    if (!ctx) return await sprich(text);
    wiedergabe = await spiele(ctx, r.ton, r.ton_art);
    await wiedergabe.fertig;
  } catch {
    await sprich(text);
  } finally {
    wiedergabe = null;
  }
}

function still() {
  try { wiedergabe?.stopp(); } catch {}
  try { speechSynthesis.cancel(); } catch {}
  direkt.still();
}

// Ton geht im Browser erst nach einer Berührung: bei jedem Kneifen und Tastendruck gleich bereit machen,
// damit Novas Stimme später ohne Verzögerung loslegen kann. Wartet das Mikrofon noch darauf, geht es gleich mit an.
for (const art of ["pointerdown", "keydown", "click"]) addEventListener(art, () => { tonCtx(); if (k && frei.soll && !frei.wach && sprechen === "ohr") wachAuf(); }, { capture: true, passive: true });

// ---------- Leitung zum PC ----------

const neueId = () => (crypto.randomUUID?.() || String(Math.random()).slice(2)).replace(/-/g, "").slice(0, 20);

/** Schickt eine Nachricht an den PC und kommt zurück, sobald der PC sie abgeholt hat.
 *  Wer auf die Antwort wartet, merkt sich die `id` VOR dem Senden: Die Antwort kann sehr schnell da sein.
 *  „von“ sagt dem PC, auf welchem Pfad diese App ihre Antworten abholt. */
async function senden(nachricht, id = neueId()) {
  const body = JSON.stringify({ id, zeit: Math.floor(Date.now() / 1000), von: ich, ...nachricht });
  const verpackt = await seal(k.key, body);
  // Nur was die Leitung meldet, ist ein Netzfehler. Verpacken usw. soll nicht als „kein Internet“ erscheinen.
  const was = `${nachricht.art}${nachricht.weck ? " (Satz)" : ""} ${id.slice(0, 4)}`;
  try {
    await leitung.senden(verpackt);
    merke(`→ ${was} abgeholt`);
  } catch (e) {
    merke(`→ ${was} FEHLER ${e?.grund || e?.message}`);
    throw e;
  }
  return id;
}

/** Nach einem Netzfehler nachsehen, woran es liegt: gar kein Internet, oder nur der Dienst für die Leitung? */
async function netzGrund() {
  const holen = async (url) => {
    const ab = new AbortController();
    const t = setTimeout(() => ab.abort(), 6000);
    try { return (await fetch(url, { cache: "no-store", signal: ab.signal })).ok; } catch { return false; } finally { clearTimeout(t); }
  };
  const [internet, dienst] = await Promise.all([holen(`gesicht-96.png?t=${Date.now()}`), leitung.erreichbar()]);
  if (!internet && !dienst) return "Die Brille hat gerade kein Internet.";
  if (!dienst) return "Internet geht, aber der Dienst für die Leitung zum PC (ppng.io) ist von hier nicht erreichbar.";
  return "Die Leitung zum PC hakt gerade. Gleich nochmal versuchen.";
}

/** Warum das Abschicken nicht ging, ehrlich und kurz (nicht alles ist „kein Internet“). */
function sendeGrund(e) {
  if (e?.grund === "pcAus") return PC_AUS;
  if (e?.grund === "langsam") return "Die Leitung zum PC ist gerade zu langsam. Nochmal versuchen.";
  if (e?.status) return `Der Dienst für die Leitung meldet Fehler ${e.status}.`;
  if (e?.netz) return "Leitung zum PC nicht erreichbar, ich sehe nach …";
  return `Fehler in der Brillen-App: ${e?.message || e}`;
}

/** Fragt Nova und wartet auf die Antwort. → {antwort, ton, ton_art} oder {fehler} */
function frage(nachricht) {
  return new Promise(async (resolve) => {
    const id = neueId();
    const eintrag = { resolve, timer: null, nochmal: null, bestaetigt: false };
    // Ohne „angekommen“ nach 14 s läuft Nova am PC vermutlich nicht
    eintrag.timer = setTimeout(() => {
      clearTimeout(eintrag.nochmal);
      offen.delete(id);
      pcDa = false;
      resolve({ fehler: PC_AUS });
    }, 14000);
    offen.set(id, eintrag);
    try {
      await senden({ art: "frage", ...nachricht }, id);
      // Abgeholt, aber keine Bestätigung vom PC: Dann hat beim Dienst ein toter Empfänger sie verschluckt
      // (der PC war kurz weg). Einmal nachschicken; der PC erkennt die doppelte an der gleichen id.
      eintrag.nochmal = setTimeout(() => {
        if (offen.get(id) === eintrag && !eintrag.bestaetigt) senden({ art: "frage", ...nachricht }, id).catch(() => {});
      }, 4000);
    } catch (e) {
      clearTimeout(eintrag.timer);
      offen.delete(id);
      resolve({ fehler: e?.netz ? await netzGrund() : sendeGrund(e) });
    }
  });
}

// ---------- Direkt zu Google (schnell, auch ohne PC) ----------

const DIREKT_MERK = "nova-direkt";
// Nur für Tests: ein nachgebauter Google-Dienst auf diesem Rechner. Nie eine fremde Adresse (der Schlüssel ginge dorthin).
const testGoogle = /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(params.get("g") || "") ? params.get("g") : "";
const direkt = new Direkt({
  ...(testGoogle ? { url: testGoogle } : {}),
  tonCtx, pcDa: () => pcDa, onSpur: merke,
  onGehoert: direktGehoert, onSagt: direktSagt, onSpricht: direktSpricht, onFertig: direktFertig, onWerkzeug: direktWerkzeug,
  onStand: (steht) => steht && gruss(),
});
try { direkt.setze(JSON.parse(localStorage.getItem(DIREKT_MERK) || "null")); } catch {}

/** Der PC gibt Schlüssel, Stimme und Gedächtnis herüber (oder sagt, dass der direkte Weg aus ist). */
let direktGeholt = 0;
async function direktHolen() {
  // Das Gedächtnis höchstens alle zehn Minuten auffrischen
  if (direkt.paket && Date.now() - direktGeholt < 600000) return;
  if (offen.size || frei.denkt || frei.spricht) return;
  direktGeholt = Date.now();
  const r = await frage({ art: "direkt" });
  if (!r.direkt) { direktGeholt = 0; return; }
  if (r.direkt.aus || !r.direkt.key) return direktAus();
  const p = { key: r.direkt.key, name: r.direkt.name || "", stimme: r.direkt.stimme || "", fakten: Array.isArray(r.direkt.fakten) ? r.direkt.fakten : [] };
  const neu = !direkt.paket;
  try { localStorage.setItem(DIREKT_MERK, JSON.stringify(p)); } catch {}
  direkt.setze(p);
  direktBereit();
  if (neu) merke("Direkt eingerichtet");
}

/** Am PC abgeschaltet: Der Schlüssel verschwindet von der Brille. */
function direktAus() {
  if (!direkt.paket) return;
  try { localStorage.removeItem(DIREKT_MERK); } catch {}
  direkt.setze(null);
  ohr.stilleMs = 900;
  merke("Direkt abgeschaltet");
}

/** Verbindung zu Google offen halten, solange die App vorne ist (dann wartet die erste Frage nicht aufs Verbinden). */
function direktBereit() {
  direkt.halten = direkt.an && document.visibilityState === "visible";
  if (!direkt.an) return;
  // Direkt reicht eine kürzere Pause als Satzende (der Ton ist dann schon bei Google)
  ohr.stilleMs = 650;
  if (direkt.halten) direkt.verbinden();
  else if (!direkt.zug) direkt.trennen();
}

/** Lange Antworten: unter den Augen läuft das Ende mit (dort ist nur Platz für ein paar Zeilen). */
const schluss = (t) => (t.length > 170 ? "… " + t.slice(-165).replace(/^\S*\s/, "") : t);

function direktGehoert(text, gemeint, fertig) {
  if (!gemeint) {
    // Nova reagiert nicht darauf, aber er sieht, was angekommen ist (z. B. wenn „Nova“ falsch verstanden wurde)
    if (modus === "frei" && !frei.denkt && !frei.spricht) gesagt(text, 2500, true);
    return;
  }
  if (modus === "discord") {
    // Der Nachzügler des Satzes, der Discord geöffnet hat
    if (frei.zaehler <= dc.satz) return;
    zuAugen();
  }
  if (!frei.denkt && !frei.spricht) hinweis("");
  gesagt(text);
  // Er hat ausgeredet und Nova gemeint: Ab jetzt hört das Mikrofon weg, bis Nova geantwortet hat
  if (fertig && !frei.denkt && !frei.spricht) {
    karteAus();
    frei.denkt = true;
    ohr.taub = true;
    zustand("denkt", "Nova denkt …");
  }
}

function direktSagt(text) {
  if (modus === "frei") hinweis(schluss(text));
}

let gegruesst = false, wegSeit = 0;
/** Beim Öffnen ein kurzer Gruß mit Stimme, ohne Text. Nur, wenn er nicht schon selbst angefangen hat zu reden. */
function gruss() {
  if (gegruesst || !frei.wach || modus !== "frei" || frei.denkt || frei.spricht || augen.classList.contains("lauscht") || document.hidden) return;
  if (direkt.gruss("(Er hat dich gerade auf seiner Brille geöffnet. Begrüß ihn mit höchstens fünf Wörtern, passend zur Uhrzeit, und nenn ihn Chef. Keine Frage, kein Angebot.)")) gegruesst = true;
}

function direktSpricht(an) {
  if (!an) return;
  frei.denkt = false;
  frei.spricht = true;
  ohr.taub = true;
  zustand("spricht", "Nova");
}

let karteTimer = null;
/** Karte unter den Augen zeigen. Nach Novas Antwort bleibt sie noch eine Weile stehen (karteBald). */
function karteAn(name) {
  clearTimeout(karteTimer);
  document.body.dataset.karte = name;
  $("wetter").hidden = name !== "wetter";
}
function karteAus() {
  clearTimeout(karteTimer);
  if (!document.body.dataset.karte) return false;
  delete document.body.dataset.karte;
  $("wetter").hidden = true;
  return true;
}
function karteBald() {
  clearTimeout(karteTimer);
  if (document.body.dataset.karte) karteTimer = setTimeout(karteAus, 20000);
}

async function direktFertig(r) {
  if (!r.ignoriert) karteBald();
  const ruhig = () => {
    frei.denkt = false;
    frei.spricht = false;
    ohr.taub = false;
  };
  if (r.gruss) { ruhig(); return zustand(ruhe()); }
  if (r.ignoriert || r.abgebrochen) {
    // Nicht gemeint, oder er hat Nova mitten im Satz gestoppt
    const zeigte = frei.denkt || frei.spricht;
    ruhig();
    if (zeigte) { zustand(ruhe()); hinweis(r.antwort ? schluss(r.antwort) : "", 3000); gesagtBald(3000); }
    return;
  }
  if (r.fehler) return freiAntwort({ fehler: r.fehler });
  const text = r.antwort || "";
  // Der Browser ließ keinen Ton zu: dann liest die Stimme der Brille vor
  if (r.ohneTon) {
    frei.spricht = true;
    ohr.taub = true;
    zustand("spricht", "Nova");
    hinweis(schluss(text));
    await sprich(text);
  }
  // kurz warten, damit Nova sich nicht selbst hört
  await new Promise((f) => setTimeout(f, 400));
  ruhig();
  folgen(text);
  zustand(ruhe());
  hinweis(schluss(text), 6000);
  gesagtBald(6000);
  // Läuft der PC, merkt sich Nova dort, was auf der Brille geredet wurde
  if (pcDa && pcKann.includes("direkt") && text) senden({ art: "merken", du: r.gehoert || "", nova: text }).catch(() => {});
}

/** Nova reagiert nur auf „Hey Nova“. Ausnahme: Nova hat selbst etwas gefragt (auch „Ja?“), dann gilt die Antwort so. */
function folgen(text) {
  frei.folgeBis = /\?/.test(text.slice(-160)) ? Date.now() + 20000 : 0;
}

/** Was das Modell nicht selbst kann: etwas am PC tun, ein Foto machen. → Text für das Modell */
async function direktWerkzeug(name, args) {
  if (name === "wetter_zeigen") {
    try {
      const w = await wetter(args?.ort), tag = Math.max(0, Math.min(5, Math.round(Number(args?.tag) || 0)));
      if (modus === "frei") { wetterMalen($("wetter"), w, tag); karteAn("wetter"); }
      return inWorten(w, tag);
    } catch (e) {
      return `Das Wetter ließ sich nicht holen: ${e?.name === "AbortError" ? "Der Wetterdienst antwortet nicht" : e?.message || e}. Sag ihm in einem kurzen Satz, dass die Karte gerade nicht geht. Wenn du die Google-Suche hast, such das Wetter damit und sag es ihm; sonst erfinde keine Werte.`;
    }
  }
  if (name === "kamera_foto") {
    try {
      direkt.bild(await foto(video));
      return "Das Foto ist da. Beschreibe kurz, was zu sehen ist, passend zu seiner Frage.";
    } catch (e) {
      return `Kein Foto: ${grund(e)} Sag ihm das.`;
    }
  }
  if (name === "nova_auftrag") {
    const auftrag = String(args?.auftrag || "").trim();
    if (!auftrag) return "Kein Auftrag angegeben.";
    if (!pcDa) return "Sein PC ist gerade aus oder Nova läuft dort nicht. Das geht nur, wenn der PC an ist. Sag ihm das ehrlich.";
    const r = await frage({ text: auftrag });
    if (r.discord) { discordZeigen(r.discord); return "Discord ist jetzt im Display offen. Sag nur kurz, dass es offen ist."; }
    if (r.fehler) return `Am PC ging das nicht: ${r.fehler}`;
    return r.antwort || "Erledigt.";
  }
  return "Dieses Werkzeug gibt es auf der Brille nicht.";
}

/** Eine diktierte Frage (oder eine von Meta AI) auf dem direkten Weg. → {antwort} | {fehler} */
async function direktFragen(text, extra = {}) {
  karteAus();
  if (extra.bild) direkt.bild(extra.bild);
  return direkt.text(text || (extra.bild ? "Was siehst du auf dem Bild?" : ""));
}

/** Eine Frage von außen (Meta AI: „frag Nova …“): zurück zu den Augen, Nova antwortet. */
async function fragen(text, extra = {}) {
  text = (text || "").trim();
  if (!text && !extra.bild) return;
  if (modus === "discord") zuAugen();
  still();
  hinweis("");
  gesagt(text);
  return freiFragen({ text, ...extra });
}

async function nachricht(rohtext) {
  const klar = await open(k.key, rohtext);
  if (!klar) return;
  let m;
  try { m = JSON.parse(klar); } catch { return; }
  zuletztGehoert = Date.now();
  merke(`← ${m.typ} ${String(m.id || "").slice(0, 4)}`);
  if (m.typ === "da") {
    pcDa = true;
    clearTimeout(halloTimer);
    halloVersuch = 0;
    // Der PC kennt jetzt unseren Pfad
    vorher = "";
    pcKann = Array.isArray(m.kann) ? m.kann : [];
    // Der schnelle Weg: Schlüssel und Gedächtnis holen; am PC abgeschaltet → von der Brille löschen
    if (pcKann.includes("direkt")) setTimeout(direktHolen, 0);
    else if (m.direkt === false) direktAus();
    const e = offen.get(m.id);
    if (e) { clearTimeout(e.timer); offen.delete(m.id); e.resolve({ antwort: "" }); }
    // Alter PC: Er würde mit gehörten Sätzen nichts anfangen können. Mikrofon aus lassen.
    if (pcZuAlt() && !direkt.an && modus === "frei" && sprechen !== "diktat") { verbindungsHinweis = false; zustand("schlaeft", "Nova ist da"); return schlafen(ALT_HINWEIS); }
    if (!offen.size && !frei.denkt && !frei.spricht) {
      zustand(ruhe(), "Nova ist da" + (m.pc ? ` (${m.pc})` : ""));
      if (verbindungsHinweis) { verbindungsHinweis = false; hinweis(frei.wach ? "" : sprechen === "diktat" ? DIKTAT_HINWEIS : START_HINWEIS, sprechen === "diktat" ? 8000 : 0); }
    }
    return;
  }
  if (m.typ === "meldung") return meldung(m);
  if (freiNachricht(m)) return;
  const e = offen.get(m.id);
  if (!e) return;
  if (m.typ === "gehoert") {
    gesagt(m.text || "");
    return;
  }
  if (m.typ === "angekommen") {
    pcDa = true;
    e.bestaetigt = true;
    clearTimeout(e.nochmal);
    clearTimeout(e.timer);
    e.timer = setTimeout(() => { offen.delete(m.id); e.resolve({ fehler: "Nova braucht zu lange. Schau am PC nach." }); }, 240000);
    return;
  }
  clearTimeout(e.timer);
  clearTimeout(e.nochmal);
  offen.delete(m.id);
  e.resolve(m.typ === "fehler" ? { fehler: m.fehler || "Fehler am PC" }
    : m.typ === "discord" ? { discord: m }
    : m.typ === "direkt" ? { direkt: m }
    : { antwort: m.antwort || "(keine Antwort)", ton: m.ton, ton_art: m.ton_art });
}

let wegTimer = null;
/** Auf einen frischen Antwort-Pfad umziehen (der alte kann beim Dienst noch „besetzt“ sein). */
function umziehen() {
  vorher = vorher || ich;
  ich = zufall();
}

function verbinden() {
  leitung = new Leitung({
    base: rohr,
    sendePfad: k.frageTopic,
    hoerPfad: () => k.antwortTopic + ich,
    onNachricht: nachricht,
    // Kurze Aussetzer sind normal (die Leitung baut sich selbst neu auf): erst nach ein paar Sekunden zeigen
    onStand: (steht) => {
      merke(steht ? "Leitung steht" : "Leitung weg");
      clearTimeout(wegTimer);
      if (steht) return;
      wegTimer = setTimeout(() => {
        if (offen.size || frei.denkt || frei.spricht) return;
        // Mit dem direkten Weg braucht Nova die Leitung zum PC nur für PC-Sachen: kein Alarm
        if (direkt.an) return;
        zustand("weg", "Verbindung weg, verbinde neu …");
        if (modus === "frei") { verbindungsHinweis = true; hinweis("Verbindung weg, verbinde neu …"); }
      }, 5000);
    },
    // Das Abholen ist abgerissen: neuer Pfad, und dem PC gleich Bescheid geben
    onAbriss: () => {
      merke("Abriss beim Abholen, neuer Pfad");
      umziehen();
      clearTimeout(halloTimer);
      halloTimer = setTimeout(() => { if (!document.hidden) hallo(true); }, 1500);
    },
  });
  leitung.start();
  hallo();
  // Lebenszeichen: Ist länger nichts vom PC gekommen, kurz anklopfen. Das hält die Leitung wach
  // (stille Verbindungen werden unterwegs gern gekappt) und merkt, wenn der PC ausgegangen ist.
  setInterval(() => {
    if (document.hidden || offen.size || frei.denkt || frei.spricht) return;
    if (Date.now() - zuletztGehoert > 40000 && Date.now() - halloZeit > 19000) hallo(true);
  }, 5000);
}

let halloTimer = null, halloVersuch = 0, halloZeit = 0;
/** Klopft beim PC an („bist du da?“) und sagt ihm, wo diese App ihre Antworten abholt. leise = Status nicht anfassen. */
async function hallo(leise = false) {
  if (offen.size || frei.denkt || frei.spricht) return;
  clearTimeout(halloTimer);
  halloZeit = Date.now();
  if (!leise) zustand(ruhe(), direkt.an ? "Nova" : "suche Nova am PC …");
  const weg = (text) => {
    pcDa = false;
    // Mit dem direkten Weg antwortet Nova auch ohne PC: nur merken, nichts anzeigen
    if (direkt.an) { if (!frei.denkt && !frei.spricht) zustand(ruhe(), "Nova (ohne PC)"); return; }
    zustand("weg", text);
    if (modus === "frei") { verbindungsHinweis = true; hinweis(text); }
  };
  // Erst zweimal zügig nachfassen, dann alle 20 s: Nova am PC kann inzwischen gestartet sein
  const spaeter = (ms) => {
    clearTimeout(halloTimer);
    halloTimer = setTimeout(() => { if (!document.hidden) hallo(true); }, ms);
  };
  const id = neueId();
  const e = { resolve: () => {}, timer: null };
  offen.set(id, e);
  try {
    await senden({ art: "hallo", ...(vorher ? { vorher } : {}) }, id);
  } catch (err) {
    offen.delete(id);
    weg(sendeGrund(err));
    if (err?.netz) netzGrund().then((t) => { if (!pcDa) weg(t); });
    return spaeter(20000);
  }
  // Das „da“ kann schon angekommen sein
  if (!offen.has(id)) return;
  e.timer = setTimeout(() => {
    // Abgeholt, aber keine Antwort: Beim Dienst hing noch ein toter Empfänger (vom PC oder von uns).
    // Der ist jetzt weg. Gleich nochmal, beim zweiten Mal mit frischem Pfad, und erst dann „PC aus“ zeigen.
    offen.delete(id);
    halloVersuch++;
    if (halloVersuch >= 2) {
      weg(PC_AUS);
      umziehen();
      leitung.neu();
    }
    spaeter(halloVersuch <= 2 ? 300 : 20000);
  }, 5000);
}

// ---------- Freihändig: nur die Augen, „Hey Nova …“ ----------

const ohr = new Ohr({
  onSatz: satz,
  onWeg: () => {
    frei.wach = false;
    if (!frei.denkt && !frei.spricht) zustand(ruhe());
    setTimeout(() => { if (frei.soll && !document.hidden) wachAuf(); }, 2000);
  },
  onSpricht: (an) => {
    if (an) frei.begonnen = Date.now();
    augen.classList.toggle("lauscht", an && frei.wach && !frei.denkt && !frei.spricht);
  },
  // Der direkte Weg: Der Ton geht schon zu Google, während er noch spricht
  onAnfang: (vorlauf, rate) => {
    frei.direktSatz = false;
    if (!frei.wach || frei.denkt || frei.spricht || !direkt.an) return;
    // Nova hat eben gefragt „Soll ich Discord öffnen?“: Das „Ja“ darauf versteht der PC
    if (Date.now() < meldungBis && pcDa) return;
    frei.zaehler++;
    frei.direktSatz = true;
    direkt.anfang(vorlauf, rate, Date.now() < frei.folgeBis);
  },
  onStueck: (block, rate) => { if (frei.direktSatz) direkt.stueck(block, rate); },
  onEnde: (gueltig) => {
    frei.direktWar = !!frei.direktSatz;
    if (frei.direktSatz) direkt.ende(gueltig);
    frei.direktSatz = false;
  },
});

let startet = false;
/** Mikrofon an. Läuft beim Öffnen von selbst; beim allerersten Mal fragt die Brille dabei um Erlaubnis. */
async function wachAuf() {
  if (startet || frei.wach) return;
  if (pcZuAlt() && !direkt.an) { zustand("schlaeft"); return hinweis(ALT_HINWEIS); }
  frei.soll = true;
  startet = true;
  try {
    await ohr.start();
    // Inzwischen ist die App nicht mehr vorne oder der PC hat sich als zu alt gemeldet
    if (!frei.soll || document.hidden || (pcZuAlt() && !direkt.an)) { ohr.stopp(); frei.wach = false; return; }
    ohr.taub = frei.denkt || frei.spricht;
    frei.wach = true;
    diktatModus(false);
    if (!frei.denkt && !frei.spricht) { zustand(pcDa || direkt.an || !verbindungsHinweis ? "ruhig" : "weg"); if (!verbindungsHinweis || direkt.an) hinweis(""); }
    gruss();
  } catch (e) {
    frei.wach = false;
    zustand("schlaeft");
    // Das Mikrofon selbst gäbe es (nur der Ton braucht noch eine Berührung): also kein Diktat mehr nötig
    if (e.name === "BrauchtTipp") { diktatModus(false); return hinweis(START_HINWEIS); }
    frei.soll = false;
    // Meta gibt das Mikrofon nicht her (kein Entwicklermodus): Dann eben über Metas Diktat sprechen
    if (e.name === "NotFoundError") {
      // Beim ersten Mal sagen, warum; danach reicht der kurze Hinweis
      let bekannt = false;
      try { bekannt = localStorage.getItem("nova-ohne-mikro") === "1"; } catch {}
      if (bekannt) return diktatModus(true);
      return diktatModus(true, AM_PC ? "Kein Mikrofon gefunden. Auf die Augen klicken und die Frage tippen." : "Meta gibt das Mikrofon nicht frei. Kneifen, dann sprechen.");
    }
    hinweis(grund(e));
  } finally {
    startet = false;
  }
}

/** Diktat an/aus: Das unsichtbare Textfeld über den Augen wird zum Ziel fürs Kneifen. */
function diktatModus(an, text) {
  const war = sprechen === "diktat";
  sprechen = an ? "diktat" : "ohr";
  document.body.dataset.sprechen = sprechen;
  diktatform.hidden = !an;
  augenknopf.tabIndex = an || modus !== "frei" ? -1 : 0;
  // Merken: Beim nächsten Öffnen gleich das Diktat anbieten (und still nachsehen, ob das Mikrofon inzwischen geht)
  try { an ? localStorage.setItem("nova-ohne-mikro", "1") : localStorage.removeItem("nova-ohne-mikro"); } catch {}
  if (modus !== "frei") return;
  if (an) {
    if (!frei.denkt && !frei.spricht) zustand(pcDa || direkt.an || !verbindungsHinweis ? "ruhig" : "weg");
    diktat.focus();
    if (!verbindungsHinweis || direkt.an) hinweis(text ?? DIKTAT_HINWEIS, text ? 0 : 8000);
  } else if (war && document.activeElement === diktat) {
    augenknopf.focus();
  }
}

/** Der diktierte (oder am PC getippte) Text geht als Frage an Nova. */
let diktatTimer = null;
function diktatAb() {
  clearTimeout(diktatTimer);
  const text = diktat.value.trim();
  diktat.value = "";
  if (!text || frei.denkt || modus !== "frei") return;
  fragen(text);
}
diktatform.addEventListener("submit", (ev) => { ev.preventDefault(); diktatAb(); });
diktat.addEventListener("change", diktatAb);
// Metas Diktat übergibt den fertigen Text auf einmal; kommt danach kein „change“, nach kurzer Pause abschicken.
// Am PC wird getippt, dort zählt nur Enter.
diktat.addEventListener("input", () => {
  clearTimeout(diktatTimer);
  if (!AM_PC) diktatTimer = setTimeout(diktatAb, 1500);
});

function schlafen(text = "") {
  frei.soll = false;
  frei.wach = false;
  ohr.stopp();
  still();
  if (!frei.denkt && !frei.spricht) zustand("schlaeft");
  hinweis(text);
}

/** Ein gehörter Satz: an den PC, der entscheidet, ob Nova gemeint ist. */
async function satz(samples, rate) {
  // Dieser Satz ging schon direkt zu Google
  if (frei.direktWar) return;
  // Ist der PC nicht da, geht nichts raus
  if (!frei.wach || frei.denkt || frei.spricht || !k || !pcDa) return;
  const jetzt = Date.now();
  frei.zaehler++;
  for (const [id, t] of frei.weck) if (jetzt - t > 120000) frei.weck.delete(id);
  const id = neueId();
  frei.weck.set(id, jetzt);
  try {
    const ulaw = b64(ulawEncode(auf16k(samples, rate)));
    await senden({ art: "frage", weck: true, folge: (frei.begonnen || jetzt) < frei.folgeBis, ton: true, ulaw }, id);
  } catch (e) {
    frei.weck.delete(id);
    hinweis(sendeGrund(e), 6000);
    if (e?.netz) netzGrund().then((t) => hinweis(t, 8000));
    // Der PC holt nicht mehr ab: keine weiteren Sätze schicken, bis er sich wieder meldet
    if (e?.grund === "pcAus") { pcDa = false; hallo(true); }
  }
}

/** Antworten des PCs auf gehörte Sätze. true = war eine davon. */
function freiNachricht(m) {
  if (!frei.weck.has(m.id)) return false;
  pcDa = true;
  if (modus === "discord" && (m.typ === "ja" || m.typ === "gehoert")) zuAugen();
  if (m.typ === "ja") {
    // Nur „Hey Nova“: aufhorchen, der nächste Satz gilt ohne Anrede
    frei.weck.delete(m.id);
    frei.folgeBis = Date.now() + 10000;
    piep(ohr.ctx, "ja");
    augen.classList.add("horcht");
    setTimeout(() => augen.classList.remove("horcht"), 600);
    hinweis("Ja?", 2500);
  } else if (m.typ === "gehoert") {
    frei.denkt = true;
    ohr.taub = true;
    zustand("denkt");
    piep(ohr.ctx, "gehoert");
    hinweis("");
    gesagt(m.text || "");
    clearTimeout(frei.timer);
    frei.timer = setTimeout(() => freiAntwort({ fehler: "Nova braucht zu lange. Schau am PC nach." }), 240000);
  } else if (m.typ === "foto") {
    // „Was siehst du?“: Foto machen und damit fragen
    frei.weck.delete(m.id);
    clearTimeout(frei.timer);
    (async () => {
      try {
        const bild = await foto(video);
        freiAntwort(await frage({ text: m.text || "Was siehst du?", bild, ton: true }));
      } catch (e) {
        freiAntwort({ fehler: grund(e) });
      }
    })();
  } else if (m.typ === "discord") {
    frei.weck.delete(m.id);
    freiAntwort({ discord: m });
  } else if (m.typ === "antwort" || m.typ === "fehler") {
    frei.weck.delete(m.id);
    freiAntwort(m.typ === "fehler" ? { fehler: m.fehler || "Fehler am PC" } : { antwort: m.antwort || "", ton: m.ton, ton_art: m.ton_art });
  }
  return true;
}

/** Nova antwortet in der Augen-Ansicht: sprechen, Text klein darunter, danach wieder zuhören. */
async function freiAntwort(r) {
  clearTimeout(frei.timer);
  if (r.discord) {
    // Statt einer gesprochenen Antwort: die Discord-Ansicht
    frei.denkt = false;
    ohr.taub = false;
    zustand(ruhe());
    hinweis("");
    gesagt("");
    return discordZeigen(r.discord);
  }
  frei.denkt = false;
  frei.spricht = true;
  ohr.taub = true;
  const text = r.fehler || r.antwort || "";
  zustand(r.fehler ? "fehler" : "spricht");
  hinweis(text);
  await sagen(r);
  // kurz warten, damit Nova sich nicht selbst hört
  await new Promise((f) => setTimeout(f, 400));
  frei.spricht = false;
  ohr.taub = false;
  folgen(r.fehler ? "" : text);
  zustand(ruhe());
  hinweis(text, 6000);
  gesagtBald(6000);
}

/** Frage ohne Mikrofon in der Augen-Ansicht (Meta AI: „frag Nova …“). */
async function freiFragen(nachricht) {
  frei.denkt = true;
  ohr.taub = true;
  zustand("denkt");
  if (direkt.an && !antwortAnPc(nachricht.text)) {
    // Anzeige und Ton laufen über direktSagt / direktFertig mit
    const d = await direktFragen(nachricht.text, nachricht);
    return d.fehler || d.antwort;
  }
  const r = await frage({ ton: true, ...nachricht });
  freiAntwort(r);
  return r.discord ? "Discord ist offen." : r.fehler || r.antwort;
}

// Kneifen auf die Augen: Nova schweigt, die Karte geht weg, oder „ja“ zu Discord. Das Mikrofon bleibt immer an.
augenknopf.addEventListener("click", () => {
  if (modus !== "frei") return;
  if (frei.spricht) return still();
  // Steht noch eine Karte da, räumt das Kneifen sie weg
  if (karteAus()) return hinweis("");
  // Nova hat eben gefragt „Soll ich Discord öffnen?“: Kneifen heißt ja
  if (Date.now() < meldungBis) return discordOeffnen();
  if (!frei.wach) wachAuf();
});

/** Von Discord zurück zu den Augen. zurueck = auch im Verlauf (sonst kam schon die Zurück-Geste). */
function zuAugen(zurueck = true) {
  if (modus === "frei") return;
  modus = "frei";
  document.body.dataset.modus = modus;
  if (zurueck) history.back();
  if (!frei.denkt && !frei.spricht) zustand(ruhe());
  if (sprechen === "diktat") return diktatModus(true, "");
  augenknopf.tabIndex = 0;
  augenknopf.focus();
  if (!frei.wach) wachAuf();
}

// ---------- Discord ----------

// Was gerade gezeigt wird: die Kanäle vom PC, welcher davon, und nach welchem gehörten Satz Discord aufging
const dc = { kanaele: [], i: 0, satz: 0, laedt: false };
let meldungBis = 0, meldungTimer = null;
// Solange wartet auch der PC auf die Antwort zu „Soll ich Discord öffnen?“ (dort 45 s)
let pcFrageBis = 0;
/** Ein kurzes „Ja“/„Nein“ auf diese Frage gehört zum PC, nicht zu Google (das kennt die Frage nicht). */
const antwortAnPc = (text) => pcDa && Date.now() < pcFrageBis && /^\W*(ja|jo|jap|klar|gerne?|ok|okay|bitte|öffne|zeig|mach|nein|nö|nee|nicht|später)(?![a-zäöüß])/i.test(text || "") && text.trim().split(/\s+/).length <= 6;

/** Nach Novas Frage „Soll ich Discord öffnen?“ heißt Kneifen auf die Augen „ja“ (auch wenn sonst das Diktat aufginge). */
function meldungFenster(an) {
  clearTimeout(meldungTimer);
  meldungBis = an ? Date.now() + 25000 : 0;
  if (!an) karte.hidden = true;
  if (modus !== "frei" || sprechen !== "diktat") return;
  diktatform.hidden = an;
  augenknopf.tabIndex = an ? 0 : -1;
  (an ? augenknopf : diktat).focus();
}

/** Zu welchem Server ein Kanal gehört (aus der letzten Discord-Ansicht), für die Ansage-Karte. */
const serverMerk = () => { try { return JSON.parse(localStorage.getItem("nova-server")) || {}; } catch { return {}; } };

/** Nova meldet von sich aus etwas (jemand hat auf Discord geschrieben). */
async function meldung(m) {
  if (m.quelle !== "discord" || document.hidden) return;
  // Discord ist schon offen: einfach neu laden
  if (modus === "discord") return discordOeffnen(true);
  // Nicht dazwischenreden: warten, bis Nova fertig ist (höchstens 20 s, dann ist die Meldung alt)
  for (let i = 0; (frei.denkt || frei.spricht || offen.size) && i < 40; i++) await new Promise((f) => setTimeout(f, 500));
  if (frei.denkt || frei.spricht || document.hidden || modus === "discord") return;
  const text = m.text || "Auf Discord gibt es etwas Neues. Soll ich Discord öffnen?";
  pcFrageBis = Date.now() + 40000;
  frei.spricht = true;
  ohr.taub = true;
  zustand("spricht");
  // Die Karte zeigt, wer wo geschrieben hat („Max · #allgemein“), dazu den Server
  const [wer, ...wo] = String(m.kurz || "Discord").split(" · ");
  $("kwer").textContent = wer;
  const server = m.server || serverMerk()[wo[0]] || "";
  $("kwo").textContent = [server, ...wo].filter(Boolean).join(" · ") || "Discord";
  $("kwie").textContent = "Öffnen?";
  karteAus();
  karte.hidden = false;
  hinweis("");
  gesagt("");
  await sagen({ antwort: text, ton: m.ton, ton_art: m.ton_art });
  await new Promise((f) => setTimeout(f, 400));
  frei.spricht = false;
  ohr.taub = false;
  if (modus !== "frei") { karte.hidden = true; return; }
  zustand(ruhe());
  const wie = AM_PC ? "klicken" : "kneifen";
  hinweis(frei.wach ? `„Ja“ sagen oder ${wie}` : `${wie[0].toUpperCase() + wie.slice(1)} zum Öffnen`, 25000, true);
  meldungFenster(true);
  meldungTimer = setTimeout(() => meldungFenster(false), 25000);
}

/** Holt die Nachrichten vom PC und zeigt sie. leise = Ansicht ist schon offen, nur auffrischen. */
async function discordOeffnen(leise = false) {
  if (dc.laedt) return;
  meldungFenster(false);
  pcFrageBis = 0;
  if (!pcKann.includes("discord")) {
    const t = pcDa ? "Discord ist am PC noch nicht verbunden (Nova 0.67.6 oder neuer, Einstellungen, Discord)." : PC_AUS;
    return hinweis(t, 8000);
  }
  dc.laedt = true;
  still();
  if (!leise) {
    if (modus === "frei") { zustand("denkt"); hinweis("Discord …", 0, true); }
    else discordKopf("Lädt …", dserver.textContent);
  }
  const neuLaden = modus === "discord";
  const r = await frage({ art: "discord" });
  dc.laedt = false;
  // Inzwischen zurück bei den Augen: nicht ungefragt wieder aufmachen
  if (neuLaden && modus !== "discord") return;
  if (r.discord) return discordZeigen(r.discord);
  if (leise) return;
  const t = r.fehler || "Discord ließ sich nicht laden.";
  if (modus === "frei") { zustand(ruhe()); hinweis(t, 9000); }
  else { dc.kanaele = []; discordKopf("Discord"); dliste.replaceChildren(leer(t)); }
}

function leer(text) {
  const p = document.createElement("p");
  p.className = "leer";
  p.textContent = text;
  return p;
}

/** Rundes Bild mit dem Anfangsbuchstaben; jede Person behält ihre Farbe, die ersten acht haben verschiedene. */
const farben = new Map();
function bildVon(name, el = document.createElement("span")) {
  const n = String(name || "?").trim();
  if (!farben.has(n)) {
    let h = 0;
    for (const c of n) h = (h * 31 + c.codePointAt(0)) >>> 0;
    const belegt = new Set(farben.values());
    let f = h % 8;
    for (let i = 0; i < 8 && belegt.has(f); i++) f = (f + 1) % 8;
    farben.set(n, f);
  }
  el.className = `bild f${farben.get(n)}`;
  el.textContent = ([...n].find((c) => /[\p{L}\p{N}]/u.test(c)) || "?").toUpperCase();
  return el;
}

function discordKopf(titel, unten = "") {
  dkopf.textContent = titel;
  dserver.textContent = unten;
  const n = dc.kanaele.length;
  dpunkte.replaceChildren(...(n > 1 ? dc.kanaele.map((_, i) => {
    const p = document.createElement("i");
    if (i === dc.i) p.className = "an";
    return p;
  }) : []));
}

function discordMalen() {
  const kanal = dc.kanaele[dc.i];
  if (!kanal) {
    discordKopf("Discord");
    return dliste.replaceChildren(leer("Noch keine Nachrichten."));
  }
  // Oben: Logo, Server, und darunter wer zuletzt wo geschrieben hat
  const letzter = (kanal.nachrichten || []).at(-1)?.wer;
  discordKopf(kanal.server || "Discord", letzter ? `${letzter} in #${kanal.name}` : `#${kanal.name}`);
  // Schreibt jemand mehrmals hintereinander, stehen die Nachrichten zusammen (ein Bild, ein Name)
  const gruppen = [];
  for (const n of kanal.nachrichten || []) {
    const g = gruppen[gruppen.length - 1];
    if (g && g[0].wer === n.wer) g.push(n); else gruppen.push([n]);
  }
  // Was Leute auf Discord schreiben, kommt nur als Text ins Display (nie als HTML)
  dliste.replaceChildren(...gruppen.map((g) => {
    const d = document.createElement("div"), b = document.createElement("div"), k = document.createElement("p"),
      wer = document.createElement("span"), zeit = document.createElement("span");
    d.className = "dg"; b.className = "db"; k.className = "dk"; wer.className = "dw"; zeit.className = "dz";
    wer.textContent = g[0].wer || "?";
    zeit.textContent = g[g.length - 1].zeit || "";
    k.append(wer, zeit);
    b.append(k, ...g.map((n) => {
      const t = document.createElement("p");
      t.className = "dn";
      t.textContent = n.text || "";
      return t;
    }));
    d.append(bildVon(g[0].wer), b);
    return d;
  }));
  // Die neueste steht unten
  dliste.scrollTop = dliste.scrollHeight;
}

function discordZeigen(m) {
  const vorher = dc.kanaele[dc.i];
  dc.kanaele = Array.isArray(m.kanaele) ? m.kanaele : [];
  // Beim Auffrischen beim selben Kanal bleiben
  const wieder = vorher ? dc.kanaele.findIndex((x) => x.server === vorher.server && x.name === vorher.name) : -1;
  if (!frei.denkt && !frei.spricht) zustand(ruhe());
  if (modus !== "discord") {
    // Das Mikrofon hört weiter zu: „Hey Nova …“ führt zurück zu den Augen
    dc.i = 0;
    dc.satz = frei.zaehler;
    modus = "discord";
    document.body.dataset.modus = modus;
    history.pushState({ modus: "discord" }, "");
  } else {
    dc.i = Math.max(0, wieder);
  }
  // Kanalname → Server merken; gibt es den Namen auf zwei Servern, lieber nichts behaupten
  const wo = {};
  for (const x of dc.kanaele) { const n = `#${x.name}`; wo[n] = n in wo && wo[n] !== x.server ? "" : x.server || ""; }
  try { localStorage.setItem("nova-server", JSON.stringify({ ...serverMerk(), ...wo })); } catch {}
  discordMalen();
  dliste.focus();
}

// Kneifen in der Discord-Ansicht lädt neu
dliste.addEventListener("click", () => discordOeffnen());
document.addEventListener("keydown", (ev) => {
  if (modus === "discord") {
    // Discord: hoch/runter blättert, links/rechts wechselt den Kanal, Kneifen lädt neu
    const n = dc.kanaele.length;
    if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      ev.preventDefault();
      dliste.scrollTop += (ev.key === "ArrowUp" ? -1 : 1) * Math.max(80, dliste.clientHeight * 0.7);
    } else if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && n > 1) {
      ev.preventDefault();
      dc.i = (dc.i + (ev.key === "ArrowLeft" ? n - 1 : 1)) % n;
      discordMalen();
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      discordOeffnen();
    } else if (ev.key === "Escape") {
      ev.preventDefault();
      history.back();
    }
  }
});
addEventListener("popstate", () => { if (modus === "discord") zuAugen(false); });

// App nicht mehr vorne → Mikrofon sofort aus; wieder vorne → weiter zuhören, wenn er es an hatte
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") {
    wegSeit = Date.now();
    still();
    if (frei.wach) { ohr.stopp(); frei.wach = false; }
    direktBereit();
    return;
  }
  if (!k) return;
  // Länger weg gewesen: das gilt wieder als Öffnen
  if (wegSeit && Date.now() - wegSeit > 600000) gegruesst = false;
  direktBereit();
  hallo();
  if (frei.soll) wachAuf();
  else if (modus === "frei" && sprechen === "diktat") diktat.focus();
  // Wieder vorne und Discord ist offen: still auffrischen
  if (modus === "discord") discordOeffnen(true);
});
addEventListener("pagehide", () => { ohr.stopp(); direkt.halten = false; direkt.trennen(); });

// Meta AI darf Nova fragen, solange diese App vorne ist („Hey Meta, frag Nova …“)
function werkzeugAnmelden() {
  const mc = document.modelContext || navigator.modelContext;
  if (!mc?.registerTool) return;
  try {
    Promise.resolve(mc.registerTool({
      name: "nova_fragen",
      description: "Frag Nova, den persönlichen Assistenten auf dem PC des Nutzers. Nova kann den PC bedienen, kennt seinen Kalender, seine Notizen und Erinnerungen. Gib die Bitte wörtlich auf Deutsch weiter.",
      inputSchema: { type: "object", properties: { frage: { type: "string", description: "Was Nova tun oder beantworten soll" } }, required: ["frage"] },
      async execute(args) {
        const text = String(args?.frage || "").trim();
        if (!text) return JSON.stringify({ error: true, message: "Keine Frage.", suggestion: "Frag, was Nova tun soll." });
        // Meta AI wartet höchstens 10 s: länger dauert es → Antwort kommt ins Display
        const fertig = fragen(text);
        const zeit = new Promise((r) => setTimeout(() => r(null), 8000));
        const a = await Promise.race([fertig, zeit]);
        return JSON.stringify(a == null
          ? { summary: "Nova arbeitet daran. Die Antwort kommt gleich." }
          : { summary: a });
      },
    })).catch(() => {});
  } catch {}
}

(async () => {
  augenknopf.focus();
  if (!token || token.length < 32) {
    zustand("fehler", "Kein Schlüssel");
    hinweis("Kein Schlüssel. Nova am PC → Einstellungen → Brille → „Brillen-Link kopieren“ und den Link in der Meta-AI-App eintragen.");
    return;
  }
  if (!crypto?.subtle) {
    zustand("fehler", "Verschlüsselung fehlt");
    hinweis("Diese Seite muss über https laufen.");
    return;
  }
  k = await schluessel(token);
  direktBereit();
  verbinden();
  werkzeugAnmelden();
  window.__nova = {
    fragen,
    spur: () => spur.slice(),
    zustand: () => ({
      pcDa, ich, modus, status: lage, augen: augen.className, gehoert: gehoertEl.textContent,
      wetter: $("wetter").hidden ? "" : $("wetter").innerText.replace(/\s+/g, " ").trim(),
      karte: karte.hidden ? "" : karte.textContent.replace(/\s+/g, " ").trim(),
      discord: { kopf: `${dkopf.textContent} · ${dserver.textContent}`, zahl: dliste.querySelectorAll(".dn").length, letzte: [...dliste.querySelectorAll(".dn")].pop()?.textContent || "",
        scroll: Math.round(dliste.scrollTop), ueber: Math.round(dliste.scrollHeight - dliste.clientHeight) },
      untertitel: untertitel.textContent, wach: frei.wach, denkt: frei.denkt, spricht: frei.spricht, saetze: frei.zaehler,
      direkt: { an: direkt.an, steht: direkt.bereit, modell: direkt.modell, kaputt: direkt.kaputt, zug: !!direkt.zug },
    }),
  };
  // Das Mikrofon geht beim Öffnen von selbst an. Beim allerersten Mal fragt die Brille dabei um Erlaubnis;
  // gibt Meta es nicht her, kommt keine Nachfrage, und das Diktat ist sofort bereit.
  wachAuf();
})();
