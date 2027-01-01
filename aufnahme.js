// Kamera der Brille, und warum Mikrofon oder Kamera nicht gehen (beides geht nur mit Metas Entwicklermodus, sonst NotFoundError ohne Nachfrage).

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
