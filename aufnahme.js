// Mikrofon und Kamera der Brille (gehen nur mit Metas Entwicklermodus, sonst NotFoundError ohne Nachfrage).

const GRUENDE = {
  NotFoundError: "Meta gibt Mikrofon und Kamera nicht frei. Dafür müssen dein Entwicklerkonto bestätigt und der Entwicklermodus in der Meta-AI-App an sein.",
  NotAllowedError: "Zugriff nicht erlaubt. Erlauben kannst du es im App-Menü unter Berechtigungen.",
  NotReadableError: "Mikrofon/Kamera ist gerade belegt (Anruf oder andere App?).",
  OverconstrainedError: "Die Kamera kann das gewünschte Format nicht.",
};
export function grund(e) {
  return GRUENDE[e?.name] || `Geht nicht: ${e?.message || e}`;
}

const b64 = (u8) => {
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
};

function wav(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  return new Uint8Array(buf);
}

/** Nimmt eine gesprochene Frage auf: endet nach Stille, nach maxMs oder mit stopp(). → {wav (base64), sekunden} */
export function sprachAufnahme({ maxMs = 12000, stilleMs = 1300, onPegel = () => {} } = {}) {
  let stoppen = () => {};
  const fertig = (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext();
    const quelle = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const teile = [];
    let gesprochen = false, still = 0, aus = false;
    const start = performance.now();
    await new Promise((resolve) => {
      stoppen = () => { aus = true; resolve(); };
      proc.onaudioprocess = (ev) => {
        if (aus) return;
        const d = new Float32Array(ev.inputBuffer.getChannelData(0));
        teile.push(d);
        let sum = 0;
        for (const x of d) sum += x * x;
        const rms = Math.sqrt(sum / d.length);
        onPegel(Math.min(1, rms * 12));
        if (rms > 0.02) { gesprochen = true; still = 0; } else if (gesprochen) still += (d.length / ctx.sampleRate) * 1000;
        if ((gesprochen && still > stilleMs) || performance.now() - start > maxMs) stoppen();
      };
      quelle.connect(proc);
      proc.connect(ctx.destination);
    });
    proc.disconnect(); quelle.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const rate = ctx.sampleRate;
    await ctx.close();
    // auf 16 kHz herunterrechnen (reicht für Sprache, kleinere Nachricht)
    const alle = new Float32Array(teile.reduce((n, t) => n + t.length, 0));
    let o = 0;
    for (const t of teile) { alle.set(t, o); o += t.length; }
    const f = rate / 16000;
    const n = Math.floor(alle.length / f);
    const klein = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * f), b = Math.max(a + 1, Math.floor((i + 1) * f));
      let s = 0;
      for (let j = a; j < b; j++) s += alle[j];
      klein[i] = s / (b - a);
    }
    return { wav: b64(wav(klein, 16000)), sekunden: n / 16000, gesprochen };
  })();
  return { fertig, stopp: () => stoppen() };
}

/** Ein Foto mit der Brillen-Kamera → JPEG (base64), höchstens 768 px. */
export async function foto(video) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 720 }, height: { ideal: 1280 } }, audio: false });
  try {
    video.srcObject = stream;
    await video.play().catch(() => {});
    await new Promise((r) => (video.readyState >= 2 ? r() : video.addEventListener("loadeddata", r, { once: true })));
    await new Promise((r) => setTimeout(r, 600)); // Belichtung einpendeln lassen
    const w = video.videoWidth, h = video.videoHeight;
    const s = Math.min(1, 768 / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.75));
    return b64(new Uint8Array(await blob.arrayBuffer()));
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}
