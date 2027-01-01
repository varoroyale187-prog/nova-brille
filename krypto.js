// Schlüssel, Briefkästen und Verschlüsselung – genau wie in Nova am PC (crates/nova-core/src/relay.rs, brille_keys).
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha = (s) => crypto.subtle.digest("SHA-256", enc.encode(s));
// In Stücken: Ein großes Feld auf einmal (…u8) sprengt ab etwa 120 000 Bytes den Aufrufstapel des Browsers
// („Maximum call stack size exceeded“), also bei jedem längeren Satz oder Foto.
const b64 = (u8) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x2000) s += String.fromCharCode(...u8.subarray(i, i + 0x2000));
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));

/** {frageTopic, antwortTopic, key (CryptoKey), keyHex} aus dem Brillen-Schlüssel. */
export async function schluessel(token) {
  const keyRaw = await sha("nova-brille-key:" + token);
  return {
    frageTopic: "novab" + hex(await sha("nova-brille-pc:" + token)).slice(0, 24),
    antwortTopic: "novab" + hex(await sha("nova-brille-antwort:" + token)).slice(0, 24),
    keyHex: hex(keyRaw),
    key: await crypto.subtle.importKey("raw", keyRaw, "AES-GCM", false, ["encrypt", "decrypt"]),
  };
}

/** Dasselbe für die Leitung zum Handy (android/…/BrilleLeitung.kt, BrilleKrypto): eigene Pfade, eigener Schlüssel. */
export async function handySchluessel(token) {
  return {
    frageTopic: "novah" + hex(await sha("nova-brille-handy:" + token)).slice(0, 24),
    antwortTopic: "novah" + hex(await sha("nova-brille-handy-antwort:" + token)).slice(0, 24),
    key: await crypto.subtle.importKey("raw", await sha("nova-brille-handy-key:" + token), "AES-GCM", false, ["encrypt", "decrypt"]),
  };
}

/** AES-256-GCM, base64(nonce ‖ geheimtext ‖ tag) – wie `relay::seal`. */
export async function seal(key, text) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, enc.encode(text)));
  const out = new Uint8Array(12 + ct.length);
  out.set(nonce);
  out.set(ct, 12);
  return b64(out);
}

/** Gegenstück zu `relay::open`; null bei falschem Schlüssel. */
export async function open(key, sealed) {
  try {
    const raw = unb64(sealed);
    if (raw.length < 13) return null;
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, key, raw.slice(12));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}
