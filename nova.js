// Nova auf der Meta Ray-Ban Display.
// Die Brille wirft Fragen verschlüsselt in einen geheimen Briefkasten bei ntfy.sh, Nova am PC holt sie dort ab
// und antwortet in einen zweiten. Der Schlüssel steht nur hinter # im Link (geht nie an einen Server).
import { schluessel, seal, open } from "./krypto.js";
import { sprachAufnahme, foto, grund } from "./aufnahme.js";

const $ = (id) => document.getElementById(id);
const augen = $("augen"), status = $("status"), frageEl = $("frage"), antwortEl = $("antwort");
const eingabe = $("eingabe"), form = $("form"), weiterBtn = $("weiter"), vorlesenBtn = $("vorlesen"),
  sprechenBtn = $("sprechen"), fotoBtn = $("foto"), video = $("kamera");

const params = new URLSearchParams(location.hash.slice(1));
let token = params.get("k") || "";
try {
  if (token) localStorage.setItem("nova-k", token);
  else token = localStorage.getItem("nova-k") || "";
} catch {}
const base = (params.get("n") || "https://ntfy.sh").replace(/\/$/, "");
let vorlesen = true;
try { vorlesen = localStorage.getItem("nova-vorlesen") !== "0"; } catch {}

let k = null;
let pcDa = false;
const offen = new Map(); // id → {angekommen, fertig, timer}

function zustand(art, text) {
  augen.className = art;
  if (text !== undefined) status.textContent = text;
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

function sprich(text) {
  if (!vorlesen || !("speechSynthesis" in window) || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE";
    const de = speechSynthesis.getVoices().find((v) => /^de/i.test(v.lang));
    if (de) u.voice = de;
    u.onstart = () => augen.classList.contains("ruhig") && zustand("spricht");
    u.onend = () => augen.classList.contains("spricht") && zustand("ruhig");
    speechSynthesis.speak(u);
  } catch {}
}

async function senden(nachricht) {
  const id = (crypto.randomUUID?.() || String(Math.random()).slice(2)).replace(/-/g, "").slice(0, 20);
  const body = JSON.stringify({ id, zeit: Math.floor(Date.now() / 1000), ...nachricht });
  const r = await fetch(`${base}/${k.frageTopic}`, { method: "POST", body: await seal(k.key, body) });
  if (!r.ok) throw new Error(`Briefkasten ${r.status}`);
  return id;
}

/** Fragt Nova und wartet auf die Antwort (für Eingabe und Meta-AI-Werkzeug). */
function frage(nachricht) {
  return new Promise(async (resolve) => {
    let id;
    try {
      id = await senden({ art: "frage", ...nachricht });
    } catch (e) {
      return resolve({ fehler: "Keine Internetverbindung zum Briefkasten." });
    }
    const eintrag = { resolve, timer: null };
    // Ohne „angekommen“ nach 12 s läuft Nova am PC vermutlich nicht
    eintrag.timer = setTimeout(() => {
      offen.delete(id);
      pcDa = false;
      resolve({ fehler: "Nova am PC antwortet nicht. Läuft Nova und hat der PC Internet?" });
    }, 12000);
    offen.set(id, eintrag);
  });
}

async function fragen(text, extra = {}) {
  text = (text || "").trim();
  if (!text && !extra.wav && !extra.bild) return;
  frageEl.textContent = text || (extra.wav ? "(gesprochen …)" : "");
  zeigeAntwort("");
  zustand("denkt", extra.bild ? "Nova schaut …" : "Nova denkt …");
  try { speechSynthesis.cancel(); } catch {}
  const r = await frage({ text, ...extra });
  if (r.fehler) {
    zustand("fehler", "Fehler");
    zeigeAntwort(r.fehler);
    return r.fehler;
  }
  zustand("ruhig", "Nova");
  zeigeAntwort(r.antwort);
  sprich(r.antwort);
  return r.antwort;
}

async function nachricht(rohtext) {
  const klar = await open(k.key, rohtext);
  if (!klar) return;
  let m;
  try { m = JSON.parse(klar); } catch { return; }
  if (m.typ === "da") {
    pcDa = true;
    const e = offen.get(m.id);
    if (e) { clearTimeout(e.timer); offen.delete(m.id); e.resolve({ antwort: "" }); }
    if (!offen.size) zustand("ruhig", "Nova ist da" + (m.pc ? ` (${m.pc})` : "") + " · tippen zum Fragen");
    return;
  }
  const e = offen.get(m.id);
  if (!e) return;
  if (m.typ === "gehoert") {
    frageEl.textContent = m.text || "";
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
  e.resolve(m.typ === "fehler" ? { fehler: m.fehler || "Fehler am PC" } : { antwort: m.antwort || "(keine Antwort)" });
}

function abonnieren() {
  const es = new EventSource(`${base}/${k.antwortTopic}/sse`);
  es.onmessage = async (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.event !== "message") return;
    let text = msg.message;
    // Große Nachrichten legt ntfy als Anhang ab
    if (msg.attachment?.url?.startsWith(base)) {
      try { text = await (await fetch(msg.attachment.url)).text(); } catch { return; }
    }
    if (text) nachricht(text);
  };
  es.onerror = () => { if (!offen.size) zustand("weg", "Verbindung weg, verbinde neu …"); };
  es.onopen = () => hallo();
  return es;
}

async function hallo() {
  if (offen.size) return;
  zustand("ruhig", "suche Nova am PC …");
  const id = await senden({ art: "hallo" }).catch(() => null);
  if (!id) return zustand("weg", "Kein Internet");
  const e = { resolve: () => {}, timer: null };
  e.timer = setTimeout(() => {
    offen.delete(id);
    pcDa = false;
    zustand("weg", "Nova am PC ist aus");
  }, 10000);
  offen.set(id, e);
}

// Steuerung: Neural Band / Touchpad bewegen den Fokus, Kneifen = Klick. Eingabefeld öffnet Metas Diktat.
function vorlesenZeigen() {
  vorlesenBtn.textContent = vorlesen ? "Ton: an" : "Ton: aus";
  vorlesenBtn.setAttribute("aria-pressed", String(vorlesen));
}
vorlesenBtn.addEventListener("click", () => {
  vorlesen = !vorlesen;
  try { localStorage.setItem("nova-vorlesen", vorlesen ? "1" : "0"); } catch {}
  if (!vorlesen) try { speechSynthesis.cancel(); } catch {}
  vorlesenZeigen();
});
weiterBtn.addEventListener("click", blaettern);

// Sprechen: Aufnahme bis Stille (oder nochmal tippen), dann an Nova. Nur mit Entwicklermodus.
let aufnahme = null;
sprechenBtn.addEventListener("click", async () => {
  if (aufnahme) { aufnahme.stopp(); return; }
  try { speechSynthesis.cancel(); } catch {}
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
// Seite weg → Aufnahme sofort beenden
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible" && aufnahme) aufnahme.stopp(); });
addEventListener("pagehide", () => aufnahme?.stopp());
vorlesenZeigen();

function abschicken() {
  const t = eingabe.value;
  eingabe.value = "";
  fragen(t);
}
form.addEventListener("submit", (ev) => { ev.preventDefault(); abschicken(); });
eingabe.addEventListener("change", () => eingabe.value.trim() && abschicken());

// Meta AI darf Nova fragen, solange diese App vorne ist („Hey Meta, frag Nova …“)
function werkzeugAnmelden() {
  const mc = document.modelContext || navigator.modelContext;
  if (!mc?.registerTool) return;
  try {
    Promise.resolve(mc.registerTool({
      name: "nova_fragen",
      description: "Frag Nova, den persönlichen Assistenten auf dem PC des Nutzers. Nova kann den PC bedienen, kennt seinen Kalender, seine Notizen und Erinnerungen. Gib die Bitte wörtlich auf Deutsch weiter.",
      inputSchema: { type: "object", properties: { frage: { type: "string", description: "Was Nova tun oder beantworten soll" } }, required: ["frage"] },
      async execute(args, opts) {
        const text = String(args?.frage || "").trim();
        if (!text) return JSON.stringify({ error: true, message: "Keine Frage.", suggestion: "Frag, was Nova tun soll." });
        // Meta AI wartet höchstens 10 s: länger dauert es → Antwort kommt ins Display
        const fertig = fragen(text);
        const zeit = new Promise((r) => setTimeout(() => r(null), 8000));
        const a = await Promise.race([fertig, zeit]);
        return JSON.stringify(a == null
          ? { summary: "Nova arbeitet daran. Die Antwort erscheint gleich im Display." }
          : { summary: a });
      },
    })).catch(() => {});
  } catch {}
}

(async () => {
  if (!token || token.length < 32) {
    zustand("fehler", "Kein Schlüssel");
    zeigeAntwort("Öffne Nova am PC → Einstellungen → Brille → „Brillen-Link kopieren“ und trag den Link in der Meta-AI-App als Web-App ein.");
    return;
  }
  if (!crypto?.subtle) {
    zustand("fehler", "Verschlüsselung fehlt");
    zeigeAntwort("Diese Seite muss über https laufen.");
    return;
  }
  k = await schluessel(token);
  abonnieren();
  werkzeugAnmelden();
  zeilenEinpassen();
  addEventListener("resize", () => { zeilenEinpassen(); seitenAnzeige(); });
  eingabe.focus();
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && hallo());
  window.__nova = { fragen, zustand: () => ({ pcDa, status: status.textContent, antwort: antwortEl.textContent }) };
})();
