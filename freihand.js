// Freihändig: Das Mikrofon der Brille hört zu, solange Nova „wach“ ist. Jeder gesprochene Satz wird
// herausgeschnitten und (klein verpackt) an Nova am PC geschickt; der PC entscheidet, ob „Hey Nova“ gemeint war.
// Antworten kommen mit Novas eigener Stimme zurück und werden hier abgespielt.

export const ULAW_RATE = 16000;

export const b64 = (u8) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x2000) s += String.fromCharCode(...u8.subarray(i, i + 0x2000));
  return btoa(s);
};
export const unb64 = (s) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));

// µ-law (G.711): 8 Bit je Messwert, halb so groß wie WAV – genauso rechnet Nova am PC (brille.rs)
export function lin2ulaw(pcm) {
  const BIAS = 0x84;
  let sign = 0;
  if (pcm < 0) { pcm = -pcm; sign = 0x80; }
  pcm = Math.min(pcm, 32635) + BIAS;
  let exp = 7;
  for (let mask = 0x4000; exp > 0 && !(pcm & mask); mask >>= 1) exp--;
  return ~(sign | (exp << 4) | ((pcm >> (exp + 3)) & 0x0f)) & 0xff;
}
export function ulaw2lin(u) {
  u = ~u & 0xff;
  const s = ((((u & 0x0f) << 3) + 0x84) << ((u >> 4) & 7)) - 0x84;
  return u & 0x80 ? -s : s;
}
export function ulawEncode(float32) {
  const out = new Uint8Array(float32.length);
  for (let i = 0; i < float32.length; i++) out[i] = lin2ulaw(Math.round(Math.max(-1, Math.min(1, float32[i])) * 32767));
  return out;
}
export function ulawDecode(u8) {
  const out = new Float32Array(u8.length);
  for (let i = 0; i < u8.length; i++) out[i] = ulaw2lin(u8[i]) / 32768;
  return out;
}

/** Auf 16 kHz herunterrechnen (gemittelt). */
export function auf16k(samples, rate) {
  if (rate === ULAW_RATE) return samples;
  const f = rate / ULAW_RATE;
  const n = Math.floor(samples.length / f);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * f), b = Math.min(samples.length, Math.max(a + 1, Math.floor((i + 1) * f)));
    let s = 0;
    for (let j = a; j < b; j++) s += samples[j];
    out[i] = s / (b - a);
  }
  return out;
}

/**
 * Das Ohr: hält das Mikrofon offen und schneidet Sätze heraus (Anfang = lauter als das Grundrauschen,
 * Ende = kurze Stille). `taub = true` überhört alles (während Nova denkt oder spricht).
 */
export class Ohr {
  // onAnfang(vorlauf, rate), onStueck(block, rate, gesprocheneMs), onEnde(gueltig): derselbe Satz laufend, während er spricht
  // (für den direkten Weg zu Google: Die Antwort kann schon entstehen, bevor der Satz fertig verpackt wäre).
  constructor({ onSatz, onSpricht = () => {}, onAnfang = () => {}, onStueck = () => {}, onEnde = () => {}, onWeg = () => {}, stilleMs = 900, maxMs = 15000, minMs = 300 } = {}) {
    Object.assign(this, { onSatz, onSpricht, onAnfang, onStueck, onEnde, onWeg, stilleMs, maxMs, minMs });
    this.taub = false;
    this.ctx = null;
    this.stream = null;
  }

  get laeuft() { return !!this.stream; }

  async start() {
    if (this.stream) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext();
    if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 800))]);
    if (ctx.state !== "running") {
      // Der Browser lässt Ton erst nach einer Berührung zu
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
      const e = new Error("Ton braucht erst eine Berührung");
      e.name = "BrauchtTipp";
      throw e;
    }
    this.stream = stream;
    this.ctx = ctx;
    const rate = ctx.sampleRate;
    const block = 2 ** Math.round(Math.log2(rate * 0.04));
    const blockMs = (block / rate) * 1000;
    const quelle = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(block, 1, 1);
    let boden = 0.004, laut = 0, spricht = false, still = 0, gesprochen = 0, teile = [], vor = [];
    const vorBloecke = Math.ceil(400 / blockMs);
    const ende = () => {
      const fertig = teile, ms = gesprochen;
      spricht = false; teile = []; laut = 0; still = 0; gesprochen = 0;
      this.onSpricht(false);
      const gueltig = ms >= this.minMs && !this.taub;
      this.onEnde(gueltig);
      if (!gueltig) return;
      // Stille am Ende bis auf einen kleinen Rest abschneiden
      const weg = Math.max(0, Math.floor((this.stilleMs - 250) / blockMs));
      const behalten = fertig.slice(0, Math.max(1, fertig.length - weg));
      const alle = new Float32Array(behalten.reduce((n, t) => n + t.length, 0));
      let o = 0;
      for (const t of behalten) { alle.set(t, o); o += t.length; }
      this.onSatz(alle, rate);
    };
    proc.onaudioprocess = (ev) => {
      const d = new Float32Array(ev.inputBuffer.getChannelData(0));
      if (this.taub) {
        if (spricht) { spricht = false; this.onSpricht(false); this.onEnde(false); }
        teile = []; vor = []; laut = 0;
        return;
      }
      let sum = 0;
      for (const x of d) sum += x * x;
      const rms = Math.sqrt(sum / d.length);
      const schwelle = Math.max(0.015, boden * 3.5);
      if (!spricht) {
        boden = Math.min(0.05, boden * 0.95 + rms * 0.05);
        vor.push(d);
        if (vor.length > vorBloecke) vor.shift();
        laut = rms > schwelle ? laut + 1 : 0;
        if (laut >= 2) {
          spricht = true; teile = vor; vor = []; still = 0; gesprochen = laut * blockMs;
          this.onSpricht(true);
          this.onAnfang(teile.slice(), rate);
        }
        return;
      }
      teile.push(d);
      if (rms > schwelle * 0.6) { still = 0; gesprochen += blockMs; } else still += blockMs;
      this.onStueck(d, rate, gesprochen);
      if (still >= this.stilleMs || teile.length * blockMs >= this.maxMs) ende();
    };
    quelle.connect(proc);
    proc.connect(ctx.destination); // nötig, damit der Knoten läuft; er gibt nur Stille aus
    stream.getTracks().forEach((t) => t.addEventListener("ended", () => {
      // Das Mikrofon wurde uns weggenommen (Anruf, andere App): die Seite holt es sich wieder
      if (this.stream !== stream) return;
      this.stopp();
      this.onWeg();
    }));
    ctx.onstatechange = () => { if (this.ctx === ctx && ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {}); };
    this._aus = () => {
      proc.onaudioprocess = null; proc.disconnect(); quelle.disconnect();
      if (spricht) { spricht = false; this.onEnde(false); }
    };
  }

  stopp() {
    if (!this.stream) return;
    this._aus?.();
    this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.onSpricht(false);
  }
}

/** Spielt Novas Antwort ab. `art` = "ulaw16" oder ein MIME-Typ (MP3). → {fertig, stopp} */
export async function spiele(ctx, ton, art) {
  const roh = unb64(ton);
  let buf;
  if (art === "ulaw16") {
    const f = ulawDecode(roh);
    buf = ctx.createBuffer(1, Math.max(1, f.length), ULAW_RATE);
    buf.copyToChannel(f, 0);
  } else {
    buf = await ctx.decodeAudioData(roh.buffer.slice(roh.byteOffset, roh.byteOffset + roh.byteLength));
  }
  const q = ctx.createBufferSource();
  q.buffer = buf;
  q.connect(ctx.destination);
  const fertig = new Promise((r) => (q.onended = r));
  q.start();
  return { fertig, sekunden: buf.duration, stopp: () => { try { q.stop(); } catch {} } };
}

/** Kurzer Ton als Rückmeldung: "ja" (Nova horcht auf) oder "gehoert" (Nova hat verstanden und denkt). */
export function piep(ctx, art) {
  if (!ctx) return;
  try {
    const toene = art === "ja" ? [[660, 0], [880, 0.09]] : [[520, 0]];
    for (const [hz, ab] of toene) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz;
      const t = ctx.currentTime + ab;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.015);
      g.gain.linearRampToValueAtTime(0, t + 0.085);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.1);
    }
  } catch {}
}
