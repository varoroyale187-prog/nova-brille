// Nova auf der Meta Ray-Ban Display.
// Die Brille wirft Fragen verschlüsselt in einen geheimen Briefkasten bei ntfy.sh, Nova am PC holt sie dort ab
// und antwortet in einen zweiten. Der Schlüssel steht nur hinter # im Link (geht nie an einen Server).
//
// Zwei Ansichten: „frei“ (nur die Augen, das Mikrofon hört zu, „Hey Nova …“) und „tasten“ (Eingabefeld, Knöpfe).
import { schluessel, seal, open } from "./krypto.js";
import { sprachAufnahme, foto, grund } from "./aufnahme.js";
import { Ohr, spiele, piep, ulawEncode, auf16k, b64 } from "./freihand.js";

const $ = (id) => document.getElementById(id);
const augen = $("augen"), augenknopf = $("augenknopf"), untertitel = $("untertitel"), tastenknopf = $("tastenknopf");
const status = $("status"), frageEl = $("frage"), antwortEl = $("antwort");
const eingabe = $("eingabe"), form = $("form"), weiterBtn = $("weiter"), vorlesenBtn = $("vorlesen"),
  sprechenBtn = $("sprechen"), fotoBtn = $("foto"), video = $("kamera"), diktatform = $("diktatform"), diktat = $("diktat");

const params = new URLSearchParams(location.hash.slice(1));
let token = params.get("k") || "";
try {
  if (token) localStorage.setItem("nova-k", token);
  else token = localStorage.getItem("nova-k") || "";
} catch {}
const base = (params.get("n") || "https://ntfy.sh").replace(/\/$/, "");
let vorlesen = true;
try { vorlesen = localStorage.getItem("nova-vorlesen") !== "0"; } catch {}

let modus = "frei";
let k = null;
let pcDa = false;
// Was Nova am PC versteht („weck“ = gehörte Sätze mit „Hey Nova“, ab 0.67.4)
let pcKann = [];
const ALT_HINWEIS = "Nova am PC ist zu alt für „Hey Nova“. Bitte Nova 0.67.4 installieren. Nach unten geht es zu den Tasten.";
const pcZuAlt = () => pcDa && !pcKann.includes("weck");
const offen = new Map(); // id → {resolve, timer}: Fragen, die auf Antwort warten

// Freihändig: wach = Mikrofon hört zu; soll = er will es an haben (auch wenn die App kurz weg war)
const frei = { wach: false, soll: false, denkt: false, spricht: false, folgeBis: 0, gesendet: [], zaehler: 0, weck: new Map(), timer: null };
// Am PC (Vorschau im großen Browserfenster) wird geklickt statt gekniffen
const AM_PC = window.matchMedia("(min-width: 700px) and (min-height: 700px)").matches;
const START_HINWEIS = AM_PC ? "Auf die Augen klicken, dann höre ich zu" : "Kneifen, dann höre ich zu";
let verbindungsHinweis = false;
// Wie er in der Augen-Ansicht mit Nova spricht: "ohr" = Mikrofon („Hey Nova“), "diktat" = Metas Diktat.
// Diktat gilt, wenn Meta der App das Mikrofon nicht freigibt (dafür verlangt Meta den Entwicklermodus).
let sprechen = "ohr";
const DIKTAT_HINWEIS = AM_PC ? "Auf die Augen klicken und die Frage tippen" : "Kneifen, dann sprechen";

function zustand(art, text) {
  augen.className = art;
  if (text !== undefined) status.textContent = text;
}

/** Augen in Ruhe: offen, wenn Nova zuhört (oder in der Tasten-Ansicht), sonst zu. */
const ruhe = () => (modus === "tasten" || frei.wach || sprechen === "diktat" ? "ruhig" : "schlaeft");

let hinweisTimer = null;
/** Kleiner Text unter den Augen (nur in der Augen-Ansicht). ms = verschwindet von selbst. */
function hinweis(text, ms = 0, leise = false) {
  clearTimeout(hinweisTimer);
  untertitel.textContent = text || "";
  untertitel.classList.toggle("leise", leise);
  if (text && ms) hinweisTimer = setTimeout(() => (untertitel.textContent = ""), ms);
}

function zeigeAntwort(text) {
  antwortEl.textContent = text;
  antwortEl.scrollTop = 0;
  seitenAnzeige();
}

// Lange Antworten: „Weiter“ blättert seitenweise (nur ganze Zeilen), am Ende wieder an den Anfang
let seitenHoehe = 0;
function zeilenEinpassen() {
  antwortEl.style.height = "";
  antwortEl.style.flex = "";
  const lh = parseFloat(getComputedStyle(antwortEl).lineHeight) || 36;
  seitenHoehe = Math.max(lh, Math.floor(antwortEl.clientHeight / lh) * lh);
  antwortEl.style.flex = "none";
  antwortEl.style.height = `${seitenHoehe}px`;
  antwortEl.style.marginBottom = "auto";
}

function seitenAnzeige() {
  const h = seitenHoehe || antwortEl.clientHeight || 1;
  const n = Math.max(1, Math.ceil((antwortEl.scrollHeight - 2) / h));
  const i = Math.min(n, Math.round(antwortEl.scrollTop / h) + 1);
  weiterBtn.disabled = n < 2;
  weiterBtn.textContent = n > 1 ? `Weiter (${i}/${n})` : "Weiter";
}

function blaettern() {
  const h = seitenHoehe || antwortEl.clientHeight;
  const ende = antwortEl.scrollTop + h >= antwortEl.scrollHeight - 2;
  antwortEl.scrollTop = ende ? 0 : antwortEl.scrollTop + h;
  seitenAnzeige();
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
}

// ---------- Briefkasten ----------

const neueId = () => (crypto.randomUUID?.() || String(Math.random()).slice(2)).replace(/-/g, "").slice(0, 20);

/** Schickt eine Nachricht an den PC. Wer auf die Antwort wartet, merkt sich die `id` VOR dem Senden:
 *  Die Antwort kann schneller da sein als die Bestätigung des Briefkastens. */
async function senden(nachricht, id = neueId()) {
  const body = JSON.stringify({ id, zeit: Math.floor(Date.now() / 1000), ...nachricht });
  const verpackt = await seal(k.key, body);
  let r;
  try {
    r = await fetch(`${base}/${k.frageTopic}`, { method: "POST", body: verpackt });
  } catch (e) {
    // Nur das ist ein Netzfehler. Alles andere (Verpacken usw.) soll nicht als „kein Internet“ erscheinen.
    throw Object.assign(new Error(`Briefkasten nicht erreichbar (${e?.message || e})`), { netz: true });
  }
  if (!r.ok) throw Object.assign(new Error(`Briefkasten ${r.status}`), { status: r.status });
  return id;
}

/** Nach einem Netzfehler nachsehen, woran es liegt: gar kein Internet, oder nur der Briefkasten? */
async function netzGrund() {
  const holen = async (url) => {
    const ab = new AbortController();
    const t = setTimeout(() => ab.abort(), 6000);
    try { return (await fetch(url, { cache: "no-store", signal: ab.signal })).ok; } catch { return false; } finally { clearTimeout(t); }
  };
  const [internet, briefkasten] = await Promise.all([holen(`icon.png?t=${Date.now()}`), holen(`${base}/v1/health`)]);
  if (!internet && !briefkasten) return "Die Brille hat gerade kein Internet.";
  if (!briefkasten) return "Internet geht, aber der Briefkasten (ntfy.sh) ist von hier nicht erreichbar.";
  return "Der Briefkasten ist erreichbar, nimmt aber gerade nichts an. Gleich nochmal versuchen.";
}

/** Warum das Abschicken nicht ging, ehrlich und kurz (nicht alles ist „kein Internet“). */
function sendeGrund(e) {
  if (e?.status === 429) return "Der Briefkasten nimmt gerade nichts mehr an (zu viele Nachrichten). Später nochmal.";
  if (e?.status === 413 || e?.status === 507) return "Das war zu groß für den Briefkasten. Kürzer sprechen.";
  if (e?.status) return `Der Briefkasten meldet Fehler ${e.status}.`;
  if (e?.netz) return "Briefkasten nicht erreichbar, ich sehe nach …";
  return `Fehler in der Brillen-App: ${e?.message || e}`;
}

/** Fragt Nova und wartet auf die Antwort. → {antwort, ton, ton_art} oder {fehler} */
function frage(nachricht) {
  return new Promise(async (resolve) => {
    const id = neueId();
    const eintrag = { resolve, timer: null };
    // Ohne „angekommen“ nach 12 s läuft Nova am PC vermutlich nicht
    eintrag.timer = setTimeout(() => {
      offen.delete(id);
      pcDa = false;
      resolve({ fehler: "Nova am PC antwortet nicht. Läuft Nova und hat der PC Internet?" });
    }, 12000);
    offen.set(id, eintrag);
    try {
      await senden({ art: "frage", ...nachricht }, id);
    } catch (e) {
      clearTimeout(eintrag.timer);
      offen.delete(id);
      resolve({ fehler: e?.netz ? await netzGrund() : sendeGrund(e) });
    }
  });
}

/** Eine Frage aus der Tasten-Ansicht (oder von Meta AI): Antwort ins Display und vorlesen. */
async function fragen(text, extra = {}) {
  text = (text || "").trim();
  if (!text && !extra.wav && !extra.bild) return;
  if (modus === "frei") return freiFragen({ text, ...extra });
  frageEl.textContent = text || (extra.wav ? "(gesprochen …)" : "");
  zeigeAntwort("");
  zustand("denkt", extra.bild ? "Nova schaut …" : "Nova denkt …");
  still();
  const r = await frage({ text, ton: vorlesen, ...extra });
  if (r.fehler) {
    zustand("fehler", "Fehler");
    zeigeAntwort(r.fehler);
    return r.fehler;
  }
  zustand(vorlesen ? "spricht" : "ruhig", "Nova");
  zeigeAntwort(r.antwort);
  if (vorlesen) sagen(r).then(() => augen.classList.contains("spricht") && zustand("ruhig"));
  return r.antwort;
}

async function nachricht(rohtext) {
  const klar = await open(k.key, rohtext);
  if (!klar) return;
  let m;
  try { m = JSON.parse(klar); } catch { return; }
  if (m.typ === "da") {
    pcDa = true;
    clearTimeout(halloTimer);
    pcKann = Array.isArray(m.kann) ? m.kann : [];
    const e = offen.get(m.id);
    if (e) { clearTimeout(e.timer); offen.delete(m.id); e.resolve({ antwort: "" }); }
    // Alter PC: Er würde mit gehörten Sätzen nichts anfangen können. Mikrofon aus lassen, Tasten gehen.
    if (pcZuAlt() && modus === "frei" && sprechen !== "diktat") { verbindungsHinweis = false; zustand("schlaeft", "Nova ist da"); return schlafen(ALT_HINWEIS); }
    if (!offen.size && !frei.denkt && !frei.spricht) {
      zustand(ruhe(), "Nova ist da" + (m.pc ? ` (${m.pc})` : "") + " · tippen zum Fragen");
      if (verbindungsHinweis) { verbindungsHinweis = false; hinweis(frei.wach ? "" : sprechen === "diktat" ? DIKTAT_HINWEIS : START_HINWEIS, sprechen === "diktat" ? 8000 : 0); }
    }
    return;
  }
  if (freiNachricht(m)) return;
  const e = offen.get(m.id);
  if (!e) return;
  if (m.typ === "gehoert") {
    frageEl.textContent = m.text || "";
    if (modus === "frei") hinweis(m.text || "", 0, true);
    return;
  }
  if (m.typ === "angekommen") {
    pcDa = true;
    clearTimeout(e.timer);
    e.timer = setTimeout(() => { offen.delete(m.id); e.resolve({ fehler: "Nova braucht zu lange. Schau am PC nach." }); }, 240000);
    if (status.textContent === "sende …") status.textContent = "Nova denkt …";
    return;
  }
  clearTimeout(e.timer);
  offen.delete(m.id);
  e.resolve(m.typ === "fehler" ? { fehler: m.fehler || "Fehler am PC" } : { antwort: m.antwort || "(keine Antwort)", ton: m.ton, ton_art: m.ton_art });
}

let wegTimer = null;
function abonnieren() {
  const es = new EventSource(`${base}/${k.antwortTopic}/sse`);
  es.onmessage = async (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.event !== "message") return;
    let text = msg.message;
    // Große Nachrichten (Ton) legt ntfy als Anhang ab
    if (msg.attachment?.url?.startsWith(base)) {
      try { text = await (await fetch(msg.attachment.url)).text(); } catch { return; }
    }
    if (text) nachricht(text);
  };
  // Kurze Aussetzer sind normal (die Leitung verbindet sich selbst neu): erst nach ein paar Sekunden zeigen
  es.onerror = () => {
    clearTimeout(wegTimer);
    wegTimer = setTimeout(() => {
      if (offen.size || frei.denkt || frei.spricht) return;
      zustand("weg", "Verbindung weg, verbinde neu …");
      if (modus === "frei") { verbindungsHinweis = true; hinweis("Verbindung weg, verbinde neu …"); }
    }, 5000);
  };
  es.onopen = () => { clearTimeout(wegTimer); hallo(); };
  return es;
}

let halloTimer = null;
async function hallo() {
  if (offen.size || frei.denkt || frei.spricht) return;
  zustand(ruhe(), "suche Nova am PC …");
  const weg = (text) => {
    pcDa = false;
    zustand("weg", text);
    if (modus === "frei") { verbindungsHinweis = true; hinweis(text); }
  };
  const id = neueId();
  const e = { resolve: () => {}, timer: null };
  e.timer = setTimeout(() => {
    offen.delete(id);
    weg("Nova am PC ist aus");
    // Später nochmal anklopfen: Nova am PC kann inzwischen gestartet sein
    clearTimeout(halloTimer);
    halloTimer = setTimeout(() => { if (!pcDa && !document.hidden) hallo(); }, 20000);
  }, 10000);
  offen.set(id, e);
  try {
    await senden({ art: "hallo" }, id);
  } catch (err) {
    clearTimeout(e.timer);
    offen.delete(id);
    weg(sendeGrund(err));
    if (err?.netz) netzGrund().then((t) => { if (!pcDa) weg(t); });
    clearTimeout(halloTimer);
    halloTimer = setTimeout(() => { if (!pcDa && !document.hidden) hallo(); }, 20000);
  }
}

// ---------- Freihändig: nur die Augen, „Hey Nova …“ ----------

const ohr = new Ohr({
  onSatz: satz,
  onSpricht: (an) => {
    if (an) frei.begonnen = Date.now();
    augen.classList.toggle("lauscht", an && frei.wach && !frei.denkt && !frei.spricht);
  },
});

async function wachAuf() {
  if (pcZuAlt()) { zustand("schlaeft"); return hinweis(ALT_HINWEIS); }
  frei.soll = true;
  try {
    await ohr.start();
    // Inzwischen wieder ausgeschaltet (zweimal gekniffen) oder der PC hat sich als zu alt gemeldet
    if (!frei.soll || pcZuAlt()) { ohr.stopp(); frei.wach = false; return; }
    ohr.taub = frei.denkt || frei.spricht;
    frei.wach = true;
    diktatModus(false);
    if (!frei.denkt && !frei.spricht) { zustand(pcDa || !verbindungsHinweis ? "ruhig" : "weg"); if (!verbindungsHinweis) hinweis(""); }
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
    hinweis(grund(e) + " Nach unten geht es zu den Tasten.");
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
    if (!frei.denkt && !frei.spricht) zustand(pcDa || !verbindungsHinweis ? "ruhig" : "weg");
    diktat.focus();
    if (!verbindungsHinweis) hinweis(text ?? DIKTAT_HINWEIS, text ? 0 : 8000);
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
  still();
  hinweis(text, 0, true);
  freiFragen({ text });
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
  // Ist der PC nicht da, geht nichts raus (spart den knappen Briefkasten)
  if (!frei.wach || frei.denkt || frei.spricht || !k || !pcDa) return;
  const jetzt = Date.now();
  // Der kostenlose Briefkasten verträgt nur wenige Nachrichten: Wird um ihn herum viel geredet, ohne dass
  // Nova gemeint ist, legt er sich schlafen.
  frei.gesendet = frei.gesendet.filter((t) => jetzt - t < 300000);
  if (frei.gesendet.length >= 15) return schlafen(AM_PC ? "Hier wird viel geredet. Klicken, dann höre ich wieder zu." : "Hier wird viel geredet. Kneifen, dann höre ich wieder zu.");
  frei.gesendet.push(jetzt);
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
  }
}

/** Antworten des PCs auf gehörte Sätze. true = war eine davon. */
function freiNachricht(m) {
  if (!frei.weck.has(m.id)) return false;
  pcDa = true;
  if (m.typ === "ja") {
    // Nur „Hey Nova“: aufhorchen, der nächste Satz gilt ohne Anrede
    frei.weck.delete(m.id);
    frei.gesendet = [];
    frei.folgeBis = Date.now() + 10000;
    piep(ohr.ctx, "ja");
    augen.classList.add("horcht");
    setTimeout(() => augen.classList.remove("horcht"), 600);
    hinweis("Ja?", 2500);
  } else if (m.typ === "gehoert") {
    frei.gesendet = [];
    frei.denkt = true;
    ohr.taub = true;
    zustand("denkt");
    piep(ohr.ctx, "gehoert");
    hinweis(m.text || "", 0, true);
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
  } else if (m.typ === "antwort" || m.typ === "fehler") {
    frei.weck.delete(m.id);
    freiAntwort(m.typ === "fehler" ? { fehler: m.fehler || "Fehler am PC" } : { antwort: m.antwort || "", ton: m.ton, ton_art: m.ton_art });
  }
  return true;
}

/** Nova antwortet in der Augen-Ansicht: sprechen, Text klein darunter, danach wieder zuhören. */
async function freiAntwort(r) {
  clearTimeout(frei.timer);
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
  frei.folgeBis = Date.now() + 10000;
  zustand(ruhe());
  hinweis(text, 6000);
}

/** Frage ohne Mikrofon in der Augen-Ansicht (Meta AI: „frag Nova …“). */
async function freiFragen(nachricht) {
  frei.denkt = true;
  ohr.taub = true;
  zustand("denkt");
  const r = await frage({ ton: true, ...nachricht });
  freiAntwort(r);
  return r.fehler || r.antwort;
}

// Kneifen auf die Augen: Mikrofon an/aus; während Nova spricht: Ruhe
augenknopf.addEventListener("click", () => {
  if (modus !== "frei") return;
  if (frei.spricht) return still();
  if (frei.wach) schlafen();
  else wachAuf();
});

function zuTasten() {
  const war = frei.soll;
  schlafen();
  frei.soll = war;
  modus = "tasten";
  document.body.dataset.modus = modus;
  augenknopf.tabIndex = -1;
  history.pushState({ modus: "tasten" }, "");
  zustand(pcDa ? "ruhig" : "weg", pcDa ? "Nova ist da · tippen zum Fragen" : "Nova am PC ist aus");
  zeilenEinpassen();
  seitenAnzeige();
  eingabe.focus();
}

function zuAugen() {
  aufnahme?.stopp();
  still();
  modus = "frei";
  document.body.dataset.modus = modus;
  zustand(ruhe());
  if (sprechen === "diktat") return diktatModus(true);
  augenknopf.tabIndex = 0;
  augenknopf.focus();
  if (frei.soll) wachAuf();
  else hinweis(START_HINWEIS);
}
tastenknopf.addEventListener("click", zuTasten);
// Nach unten: der sonst unsichtbare Knopf „Tasten“ erscheint; nach oben: zurück zu den Augen
document.addEventListener("keydown", (ev) => {
  if (modus !== "frei") return;
  if (ev.key === "ArrowDown" && document.activeElement !== tastenknopf) { ev.preventDefault(); tastenknopf.focus(); }
  else if (ev.key === "ArrowUp" && document.activeElement === tastenknopf) { ev.preventDefault(); (sprechen === "diktat" ? diktat : augenknopf).focus(); }
});
addEventListener("popstate", () => { if (modus === "tasten") zuAugen(); });

// ---------- Tasten-Ansicht ----------

function vorlesenZeigen() {
  vorlesenBtn.textContent = vorlesen ? "Ton: an" : "Ton: aus";
  vorlesenBtn.setAttribute("aria-pressed", String(vorlesen));
}
vorlesenBtn.addEventListener("click", () => {
  vorlesen = !vorlesen;
  try { localStorage.setItem("nova-vorlesen", vorlesen ? "1" : "0"); } catch {}
  if (!vorlesen) still();
  vorlesenZeigen();
});
weiterBtn.addEventListener("click", blaettern);

// Sprechen: Aufnahme bis Stille (oder nochmal tippen), dann an Nova. Nur mit Entwicklermodus.
let aufnahme = null;
sprechenBtn.addEventListener("click", async () => {
  if (aufnahme) { aufnahme.stopp(); return; }
  still();
  aufnahme = sprachAufnahme({ onPegel: (p) => (augen.style.opacity = String(0.55 + p * 0.45)) });
  sprechenBtn.textContent = "Stopp";
  sprechenBtn.classList.add("an");
  zustand("hoert", "Ich höre zu … (Stille oder Stopp beendet)");
  try {
    const r = await aufnahme.fertig;
    if (!r.gesprochen) { zustand("ruhig", "Nichts gehört. Nochmal?"); return; }
    status.textContent = "sende …";
    await fragen(eingabe.value, { wav: r.wav });
    eingabe.value = "";
  } catch (e) {
    zustand("fehler", "Mikrofon");
    zeigeAntwort(grund(e));
  } finally {
    aufnahme = null;
    augen.style.opacity = "";
    sprechenBtn.textContent = "Sprechen";
    sprechenBtn.classList.remove("an");
  }
});

// Foto: ein Bild mit der Brillen-Kamera, Nova sagt, was es sieht (Frage aus dem Feld, sonst „Was siehst du?“)
let fotoLaeuft = false;
fotoBtn.addEventListener("click", async () => {
  if (fotoLaeuft) return;
  fotoLaeuft = true;
  fotoBtn.classList.add("an");
  zustand("denkt", "Foto …");
  try {
    const bild = await foto(video);
    const t = eingabe.value || "Was siehst du?";
    eingabe.value = "";
    await fragen(t, { bild });
  } catch (e) {
    zustand("fehler", "Kamera");
    zeigeAntwort(grund(e));
  } finally {
    fotoLaeuft = false;
    fotoBtn.classList.remove("an");
  }
});
vorlesenZeigen();

function abschicken() {
  const t = eingabe.value;
  eingabe.value = "";
  fragen(t);
}
form.addEventListener("submit", (ev) => { ev.preventDefault(); abschicken(); });
eingabe.addEventListener("change", () => eingabe.value.trim() && abschicken());

// App nicht mehr vorne → Mikrofon sofort aus; wieder vorne → weiter zuhören, wenn er es an hatte
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") {
    aufnahme?.stopp();
    still();
    if (frei.wach) { ohr.stopp(); frei.wach = false; }
    return;
  }
  if (!k) return;
  hallo();
  if (modus === "frei" && frei.soll) wachAuf();
  else if (modus === "frei" && sprechen === "diktat") diktat.focus();
});
addEventListener("pagehide", () => { aufnahme?.stopp(); ohr.stopp(); });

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
  abonnieren();
  werkzeugAnmelden();
  addEventListener("resize", () => { if (modus === "tasten") { zeilenEinpassen(); seitenAnzeige(); } });
  window.__nova = {
    fragen,
    zustand: () => ({
      pcDa, modus, status: status.textContent, antwort: antwortEl.textContent, augen: augen.className,
      untertitel: untertitel.textContent, wach: frei.wach, denkt: frei.denkt, spricht: frei.spricht, saetze: frei.zaehler,
    }),
  };
  // Hat er das Mikrofon schon einmal erlaubt, hört Nova sofort zu. Sonst erst nach dem ersten Kneifen.
  let erlaubt = false;
  try { erlaubt = (await navigator.permissions.query({ name: "microphone" })).state === "granted"; } catch {}
  let ohneMikro = false;
  try { ohneMikro = localStorage.getItem("nova-ohne-mikro") === "1"; } catch {}
  // Beim letzten Mal gab Meta das Mikrofon nicht her: still nachsehen, ob es inzwischen geht.
  // Geht es weiter nicht, kommt keine Nachfrage, und das Diktat ist sofort bereit.
  if (erlaubt || ohneMikro) wachAuf();
  else hinweis(START_HINWEIS);
})();
