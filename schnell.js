// Der zweite schnelle Weg zu Google: eine ganz normale Web-Anfrage statt der Live-Leitung (direkt.js).
// Er springt ein, wenn Google die Live-Einrichtung ablehnt oder die Leitung nicht zustande kommt. Nova antwortet dann
// mit der Stimme der Brille, aber weiterhin ohne PC und ohne das langsame zweite Modell am Handy.
import { auf16k, b64 } from "./freihand.js";
import { anweisung, pcm16, werkzeugListe } from "./direkt.js";

const ADRESSE = "https://generativelanguage.googleapis.com/v1beta/models/";
// Die schnellsten zuerst; kennt Google eines nicht (mehr) oder ist sein Gratis-Kontingent leer, kommt das nächste
const MODELLE = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-flash-lite-latest"];
let erstes = 0;

/** Kurze Tonaufnahme als WAV (16 kHz, mono). */
export function wav(samples, rate) {
  const pcm = pcm16(auf16k(samples, rate)), k = new DataView(new ArrayBuffer(44)), t = (o, s) => [...s].forEach((c, i) => k.setUint8(o + i, c.charCodeAt(0)));
  t(0, "RIFF"); k.setUint32(4, 36 + pcm.length, true); t(8, "WAVEfmt "); k.setUint32(16, 16, true); k.setUint16(20, 1, true); k.setUint16(22, 1, true);
  k.setUint32(24, 16000, true); k.setUint32(28, 32000, true); k.setUint16(32, 2, true); k.setUint16(34, 16, true); t(36, "data"); k.setUint32(40, pcm.length, true);
  const alles = new Uint8Array(44 + pcm.length);
  alles.set(new Uint8Array(k.buffer)); alles.set(pcm, 44);
  return b64(alles);
}

async function anfrage(basis, key, body) {
  let grund = "";
  for (let i = 0; i < MODELLE.length; i++) {
    const nr = (erstes + i) % MODELLE.length, ab = new AbortController(), timer = setTimeout(() => ab.abort(), 12000);
    try {
      const r = await fetch(`${basis}${MODELLE[nr]}:generateContent`, { method: "POST", signal: ab.signal, referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { erstes = nr; return { j, modell: MODELLE[nr] }; }
      grund = String(j.error?.message || `Fehler ${r.status}`).slice(0, 120);
      if (/api.?key/i.test(grund) || r.status === 401) return { fehler: `Google lehnt den Schlüssel ab (${grund}).` };
    } catch (e) {
      return { fehler: e?.name === "AbortError" ? "Google hat zu lange gebraucht." : "Google ist von der Brille aus nicht erreichbar.", netz: true };
    } finally { clearTimeout(timer); }
  }
  return { fehler: `Google antwortet nicht (${grund}).` };
}

const verlauf = []; // die letzten Wortwechsel, damit Nachfragen funktionieren

/**
 * Eine Frage: text, ton (WAV, base64) oder bild (JPEG, base64). onWerkzeug wie beim direkten Weg.
 * → {antwort, gehoert, modell} oder {fehler}
 */
export async function schnellFragen({ paket, text = "", ton = "", bild = "", gemeint = () => true, onWerkzeug, pcDa = false, handyDa = false, basis = ADRESSE }) {
  const teile = [];
  if (bild) teile.push({ inlineData: { mimeType: "image/jpeg", data: bild } });
  if (ton) teile.push({ inlineData: { mimeType: "audio/wav", data: ton } });
  if (text || !ton) teile.push({ text: text || "Was siehst du auf dem Bild?" });
  const contents = [...verlauf, { role: "user", parts: teile }];
  const system = anweisung(paket, pcDa, handyDa) + (ton ? "\nDu bekommst eine Tonaufnahme. Schreib zuerst in eckigen Klammern wörtlich auf, was gesagt wurde, und danach deine Antwort, z. B.: [Hey Nova, wie spät ist es?] Es ist acht." : "");
  const body = { systemInstruction: { parts: [{ text: system }] }, tools: [{ functionDeclarations: werkzeugListe(paket) }], generationConfig: { maxOutputTokens: 500 } };
  const zug = { gehoert: text, text };
  let roh = "", modell = "";
  for (let runde = 0; runde < 4; runde++) {
    const r = await anfrage(basis, paket.key, { ...body, contents });
    if (r.fehler) return r;
    modell = r.modell;
    const inhalt = r.j.candidates?.[0]?.content || { role: "model", parts: [] }, parts = inhalt.parts || [];
    roh += parts.filter((p) => p.text && !p.thought).map((p) => p.text).join("");
    if (ton) { zug.gehoert = (roh.match(/^\s*\[([^\]]*)\]/) || [])[1] || zug.gehoert; }
    const rufe = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
    if (!rufe.length || runde === 3) break;
    // Gesprochen, aber noch keine Abschrift: nichts ausführen, bevor klar ist, dass er Nova gemeint hat
    contents.push(inhalt);
    const antworten = [];
    for (const c of rufe) {
      let result;
      if (ton && !gemeint(zug.gehoert)) result = "Er hat nicht dich gemeint. Nichts tun, antworte nur: [was gesagt wurde] still";
      else try { result = await onWerkzeug(c.name, c.args || {}, zug); } catch (e) { result = `Fehler: ${e?.message || e}`; }
      antworten.push({ functionResponse: { name: c.name, ...(c.id ? { id: c.id } : {}), response: { result: String(result).slice(0, 3000) } } });
    }
    contents.push({ role: "user", parts: [...antworten, ...(zug.bild ? [{ inlineData: { mimeType: "image/jpeg", data: zug.bild } }] : [])] });
    zug.bild = "";
  }
  const antwort = roh.replace(/\[[^\]]*\]/, ton ? "" : "$&").replace(/[*_#`]+/g, "").replace(/\s+/g, " ").trim();
  if (zug.gehoert && antwort && !/^\W*still\b/i.test(antwort)) {
    verlauf.push({ role: "user", parts: [{ text: zug.gehoert }] }, { role: "model", parts: [{ text: antwort }] });
    while (verlauf.length > 8) verlauf.shift();
  }
  return { antwort, gehoert: zug.gehoert, modell };
}
