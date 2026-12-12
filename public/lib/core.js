// Pure helpers with no browser dependencies, so they can be unit-tested in Node.

export const SAMPLE_RATE = 16000;

/** Join several Float32Array chunks into one. */
export function concatFloat32(chunks) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  return out;
}

/** Encode mono Float32 samples [-1, 1] as a 16-bit PCM WAV file. */
export function encodeWav(samples, sampleRate = SAMPLE_RATE) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (pos, s) => { for (let i = 0; i < s.length; i++) view.setUint8(pos + i, s.charCodeAt(i)); };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);        // fmt chunk size
  view.setUint16(20, 1, true);         // PCM
  view.setUint16(22, 1, true);         // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true);         // block align
  view.setUint16(34, 16, true);        // bits per sample
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

// Phrases Whisper is known to invent on silence or noise (YouTube-subtitle artefacts).
const HALLUCINATIONS = [
  "thank you for watching", "thanks for watching", "please subscribe", "subscribe to",
  "like and subscribe", "see you in the next video", "amara.org",
  "продолжение следует", "спасибо за просмотр", "субтитры сделал", "субтитры создавал",
  "редактор субтитров", "корректор", "dimatorzok", "подписывайтесь на канал",
];

/** True if the text is empty, punctuation-only, or a known Whisper hallucination. */
export function isHallucination(text) {
  const t = String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!t) return true;
  if (!/[\p{L}\p{N}]/u.test(t)) return true;
  return HALLUCINATIONS.some((h) => t.includes(h)) && t.length < 80;
}

/** Whisper prompt: student name + subject terms improve recognition of rare words. */
export function buildPrompt(name, terms) {
  const parts = [];
  if (name && name.trim()) parts.push(name.trim());
  if (terms && terms.trim()) parts.push(terms.trim());
  return parts.join(", ").slice(0, 400);
}

/**
 * Collects VAD speech segments and releases them in sensible sizes:
 * very short segments (a cough, "ok") are merged with the next one, which saves
 * API calls and gives Whisper more context; long ones are sent straight away.
 */
export class SegmentBuffer {
  constructor({ minSeconds = 1.5, maxWaitMs = 2500, sampleRate = SAMPLE_RATE, onFlush, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
    this.minSamples = Math.round(minSeconds * sampleRate);
    this.maxWaitMs = maxWaitMs;
    this.onFlush = onFlush;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.chunks = [];
    this.length = 0;
    this.timer = null;
    this.lastEndedAt = 0;
  }

  push(samples, endedAt = Date.now()) {
    if (!samples || samples.length === 0) return;
    this.lastEndedAt = endedAt;
    this.chunks.push(samples);
    this.length += samples.length;
    if (this.timer) { this.clearTimer(this.timer); this.timer = null; }
    if (this.length >= this.minSamples) this.flush();
    else this.timer = this.setTimer(() => this.flush(), this.maxWaitMs);
  }

  flush() {
    if (this.timer) { this.clearTimer(this.timer); this.timer = null; }
    if (this.chunks.length === 0) return;
    const samples = concatFloat32(this.chunks);
    const endedAt = this.lastEndedAt;
    this.chunks = [];
    this.length = 0;
    this.onFlush?.(samples, endedAt);
  }
}
