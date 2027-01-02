// Die Wetter-Karte: Daten von Open-Meteo (kostenlos, ohne Schlüssel, CC BY 4.0), Icons selbst gezeichnet.

const ORT_URL = "https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name=";
const URL_WETTER = "https://api.open-meteo.com/v1/forecast?timezone=auto&forecast_days=6" +
  "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day" +
  "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max";
const ZUHAUSE = { name: "Bozen", latitude: 46.4983, longitude: 11.3548 };

// Wettercode (WMO) → [Icon, Wort]
export function art(code) {
  if (code === 0) return ["klar", "Klar"];
  if (code === 1) return ["klar", "Meist klar"];
  if (code === 2) return ["heiter", "Teils bewölkt"];
  if (code === 3) return ["wolken", "Bewölkt"];
  if (code === 45 || code === 48) return ["nebel", "Nebel"];
  if (code >= 51 && code <= 57) return ["regen", "Nieselregen"];
  if (code >= 61 && code <= 67) return ["regen", "Regen"];
  if (code >= 71 && code <= 77) return ["schnee", "Schnee"];
  if (code >= 80 && code <= 82) return ["regen", "Regenschauer"];
  if (code === 85 || code === 86) return ["schnee", "Schneeschauer"];
  if (code >= 95) return ["gewitter", "Gewitter"];
  return ["wolken", "Bewölkt"];
}

async function holen(url) {
  const ab = new AbortController(), t = setTimeout(() => ab.abort(), 7000);
  try {
    const r = await fetch(url, { signal: ab.signal, referrerPolicy: "no-referrer" });
    // 429 = Tageslimit für diese Internetadresse; die teilt man sich im Mobilfunk mit anderen
    if (r.status === 429) throw new Error("Der Wetterdienst nimmt über diese Internetverbindung gerade nichts mehr an");
    if (!r.ok) throw new Error(`Wetterdienst meldet ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// Zuletzt geholtes Wetter: 15 Minuten lang sofort wieder da; fällt der Dienst aus, bis 3 Stunden mit ehrlichem „Stand“.
const merkzettel = () => { try { return JSON.parse(localStorage.getItem("nova-wetter")) || {}; } catch { return {}; } };
const heute = () => new Date().toDateString();

/** → {ort, zeit, alt, jetzt: {...}, tage: [{name, code, hoch, tief, regen, wind}]} */
export async function wetter(ort) {
  ort = String(ort || "").trim();
  const wo = ort.toLowerCase(), da = merkzettel()[wo], alter = da && da.tag === heute() ? Date.now() - da.zeit : Infinity;
  if (alter < 15 * 60e3) return { ...da.w, zeit: da.zeit };
  try {
    const w = await frisch(ort), zeit = Date.now();
    try {
      const alle = Object.entries({ ...merkzettel(), [wo]: { zeit, tag: heute(), w } }).sort((a, b) => b[1].zeit - a[1].zeit).slice(0, 5);
      localStorage.setItem("nova-wetter", JSON.stringify(Object.fromEntries(alle)));
    } catch {}
    return { ...w, zeit };
  } catch (e) {
    if (alter < 3 * 3600e3) return { ...da.w, zeit: da.zeit, alt: true };
    throw e;
  }
}

/** Das Wetter daheim, wenn es frisch bereitliegt (ohne Anfrage), sonst null. */
export function wetterDa() {
  const da = merkzettel()[""];
  return da && da.tag === heute() && Date.now() - da.zeit < 15 * 60e3 ? { ...da.w, zeit: da.zeit } : null;
}

const TAGE = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];
/** Will er mit diesem Satz das Wetter sehen? → {ort, tag} oder null. Braucht kein Modell, die Karte steht dann sofort da. */
export function wetterWunsch(text, jetzt = new Date()) {
  const t = String(text || "");
  if (!/wetter|regnet|regnen|\bregen\b|schneit|schneien|\bschnee\b|temperatur|wie (warm|kalt|heiß)|grad (hat|haben) (es|wir)|(sonnig|sonne).*(heute|morgen)|regenschirm/i.test(t)) return null;
  // „Merk dir …“, „schreib Max, dass es regnet“: Da geht es um etwas anderes
  if (/\b(merk|schreib|antwort|schick|erinner|notier|trag|spiel|nachricht)/i.test(t)) return null;
  let tag = 0;
  if (/übermorgen/i.test(t)) tag = 2;
  else if (/\bmorgen\b/i.test(t) && !/(heute|guten) morgen/i.test(t)) tag = 1;
  else { const w = TAGE.findIndex((x) => new RegExp(`\\b${x}`, "i").test(t)); if (w >= 0) tag = (w - jetzt.getDay() + 7) % 7; }
  // Die Vorhersage reicht sechs Tage
  if (tag > 5) return null;
  const ort = (t.match(/(?:^|\s)(?:in|für|von|bei)\s+(?!Grad|Celsius|Moment|Ordnung)([A-ZÄÖÜ][\wäöüß-]+(?:\s(?!Morgen|Heute|Übermorgen|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)[A-ZÄÖÜ][\wäöüß-]+)?)/) || [])[1] || "";
  return { ort: TAGE.includes(ort.toLowerCase()) || /^(Morgen|Heute|Übermorgen|Nova|Woche|Wochenende)$/i.test(ort) ? "" : ort, tag };
}

/** Die Antwort in einem Satz, ganz ohne Modell. */
export function kurzSatz(w, tag = 0) {
  const t = w.tage[tag] || w.tage[0], regen = t.regen == null ? "" : `, Regenrisiko ${t.regen} Prozent`;
  const stand = w.alt ? ` Die Werte sind von ${uhr(w.zeit)} Uhr.` : "";
  return (tag === 0 ? `In ${w.ort} sind es gerade ${w.jetzt.grad} Grad, ${art(w.jetzt.code)[1].toLowerCase()}. Heute ${t.tief} bis ${t.hoch} Grad${regen}.`
    : `${t.name} in ${w.ort}: ${art(t.code)[1]}, ${t.tief} bis ${t.hoch} Grad${regen}.`) + stand;
}

async function frisch(ort) {
  let o = ZUHAUSE;
  if (ort && !/^(bozen|südtirol|hier|zu ?hause|daheim)$/i.test(ort)) {
    o = (await holen(ORT_URL + encodeURIComponent(ort))).results?.[0];
    if (!o) throw new Error(`Den Ort „${ort}“ kennt der Wetterdienst nicht`);
  }
  const d = await holen(`${URL_WETTER}&latitude=${o.latitude.toFixed(3)}&longitude=${o.longitude.toFixed(3)}`);
  const rund = (x) => (Number.isFinite(x) ? Math.round(x) || 0 : null);
  const tage = d.daily.time.map((t, i) => ({
    name: i === 0 ? "Heute" : i === 1 ? "Morgen" : new Date(t + "T12:00").toLocaleDateString("de-DE", { weekday: "long" }),
    kurz: i === 0 ? "Heute" : new Date(t + "T12:00").toLocaleDateString("de-DE", { weekday: "short" }).replace(".", ""),
    code: d.daily.weather_code[i], hoch: rund(d.daily.temperature_2m_max[i]), tief: rund(d.daily.temperature_2m_min[i]),
    regen: rund(d.daily.precipitation_probability_max?.[i]), wind: rund(d.daily.wind_speed_10m_max?.[i]),
  }));
  const c = d.current;
  return { ort: o.name, jetzt: { code: c.weather_code, grad: rund(c.temperature_2m), gefuehlt: rund(c.apparent_temperature), wind: rund(c.wind_speed_10m), tag: c.is_day !== 0 }, tage };
}

const uhr = (t) => new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

/** Dasselbe in Worten, damit Nova es sagen kann. */
export function inWorten(w, tag = 0) {
  const t = w.tage[tag] || w.tage[0];
  const tage = w.tage.map((x) => `${x.name}: ${art(x.code)[1]}, ${x.tief} bis ${x.hoch} Grad${x.regen == null ? "" : `, Regen ${x.regen} %`}`).join("; ");
  return `Die Wetter-Karte für ${w.ort} ist jetzt im Display.${w.alt ? ` Achtung: Die Werte sind von ${uhr(w.zeit)} Uhr, neuere gibt es gerade nicht. Sag das dazu.` : ""} Gefragt war: ${t.name}. Jetzt ${w.jetzt.grad} Grad, ${art(w.jetzt.code)[1]}, gefühlt ${w.jetzt.gefuehlt}. ${tage}. Sag dazu nur einen kurzen Satz.`;
}

// ---------- Zeichnen ----------

const NS = "http://www.w3.org/2000/svg";
const el = (name, attr, ...kinder) => { const e = document.createElementNS(NS, name); for (const k in attr) e.setAttribute(k, attr[k]); e.append(...kinder); return e; };
const WOLKE = "M30 74a17 17 0 0 1-1-34 23 23 0 0 1 44-5 19.5 19.5 0 0 1 1 39z";
let nr = 0;

/** Ein Icon, 100×100: helle Verläufe, damit es auf dem durchsichtigen Display leuchtet. */
export function icon(welches, nacht = false) {
  const id = `w${nr++}`;
  const verlauf = (n, a, b) => el("linearGradient", { id: id + n, x1: 0, y1: 0, x2: 0.5, y2: 1 }, el("stop", { offset: 0, "stop-color": a }), el("stop", { offset: 1, "stop-color": b }));
  const s = el("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" }, el("defs", {}, verlauf("s", "#ffe9a8", "#ffa21f"), verlauf("m", "#ffffff", "#9fb4ff"), verlauf("c", "#ffffff", "#8fa3b8"), verlauf("b", "#8fe3ff", "#2694fe")));
  const gestirn = (x, y, r) => {
    if (nacht) return el("path", { d: `M${x + r * 0.25} ${y - r} a${r} ${r} 0 1 0 ${r * 0.75} ${r * 1.35} a${r * 0.82} ${r * 0.82} 0 0 1 ${-r * 0.75} ${-r * 1.35}z`, fill: `url(#${id}m)` });
    const g = el("g", {}, el("circle", { cx: x, cy: y, r: r * 0.62, fill: `url(#${id}s)` }));
    for (let i = 0; i < 8; i++) {
      const w = (i * Math.PI) / 4, p = (q) => `${(x + Math.cos(w) * r * q).toFixed(1)} ${(y + Math.sin(w) * r * q).toFixed(1)}`;
      g.append(el("path", { d: `M${p(0.86)}L${p(1.12)}`, stroke: "#ffc457", "stroke-width": r * 0.15, "stroke-linecap": "round" }));
    }
    return g;
  };
  const wolke = (t = "") => el("path", { d: WOLKE, fill: `url(#${id}c)`, ...(t ? { transform: t } : {}) });
  const strich = (d, farbe, b = 5) => el("path", { d, stroke: farbe, "stroke-width": b, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" });
  const hoch = "translate(0 -14)";
  if (welches === "klar") s.append(gestirn(50, 50, 38));
  else if (welches === "heiter") s.append(gestirn(64, 34, 25), wolke("translate(-4 12)"));
  else if (welches === "nebel") s.append(wolke(hoch), strich("M22 72H78", "#cfd8e2"), strich("M32 85H68", "#9aa9b8"));
  else if (welches === "regen") s.append(wolke(hoch), strich("M34 70l-5 14M52 70l-5 14M70 70l-5 14", `url(#${id}b)`, 6));
  else if (welches === "schnee") s.append(wolke(hoch), ...[[32, 74], [50, 84], [68, 74]].map(([x, y]) => el("circle", { cx: x, cy: y, r: 4.5, fill: "#fff" })));
  else if (welches === "gewitter") s.append(wolke(hoch), el("path", { d: "M54 54L38 77h11l-5 18 19-25H51z", fill: `url(#${id}s)` }));
  else s.append(wolke());
  return s;
}

const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

/** Füllt die Karte. tag = 0 heute (mit „jetzt“), 1 morgen … */
export function malen(ziel, w, tag = 0) {
  tag = Math.max(0, Math.min(w.tage.length - 1, Math.round(Number(tag) || 0)));
  const t = w.tage[tag], heute = tag === 0, nacht = heute && !w.jetzt.tag;
  const [bild, wort] = art(heute ? w.jetzt.code : t.code);
  ziel.className = `w-${bild}${nacht ? " w-nacht" : ""}`;
  const kopf = neu("div", "wk"), links = neu("div", "wl"), gross = neu("div", "wg");
  links.append(neu("b", "", w.ort), neu("small", "", heute ? wort : `${t.name} · ${wort}`));
  gross.append(neu("span", "", `${heute ? w.jetzt.grad : t.hoch}°`));
  kopf.append(icon(bild, nacht), links, gross);
  const fakten = neu("div", "wf");
  const fakt = (name, wert) => { const f = neu("span"); f.append(neu("small", "", name), neu("b", "", wert)); fakten.append(f); };
  fakt(heute ? "Gefühlt" : "Nachts", `${heute ? w.jetzt.gefuehlt : t.tief}°`);
  if (t.regen != null) fakt(art(t.code)[0] === "schnee" ? "Schnee" : "Regen", `${t.regen} %`);
  fakt("Wind", `${(heute ? w.jetzt.wind : t.wind) ?? 0} km/h`);
  const reihe = neu("div", "wt");
  w.tage.slice(0, 5).forEach((x, i) => {
    const s = neu("span", i === tag ? "an" : "");
    const g = neu("span", "wh");
    g.append(neu("b", "", `${x.hoch}°`), neu("small", "", `${x.tief}°`));
    s.append(neu("small", "", x.kurz), icon(art(x.code)[0]), g);
    reihe.append(s);
  });
  ziel.replaceChildren(kopf, fakten, reihe, neu("p", "wq", `Open-Meteo${w.alt ? ` · Stand ${uhr(w.zeit)}` : ""}`));
}
