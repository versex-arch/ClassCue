// Speech engines. Each one turns the microphone into caption lines through the same callbacks:
//   onSpeech(active: boolean)                  speaking indicator
//   onPending() -> handle                       a line is coming (shows "…")
//   onText(handle, text, endedAt)               final text for that line
//   onFail(handle, reason)                      that line could not be transcribed
//   onStatus(key, vars)                         status message (i18n key)

import { SegmentBuffer, encodeWav, isHallucination, buildPrompt, SAMPLE_RATE } from "./core.js";

const CDN = {
  ort: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/",
  vad: "https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.29/dist/",
};
const MAX_PARALLEL = 3;
const MAX_RETRY_WAIT_S = 6;

/** Whisper on Groq, with Silero VAD in the browser cutting speech at natural pauses. */
export class WhisperEngine {
  constructor(callbacks, getOptions) {
    this.cb = callbacks;
    this.getOptions = getOptions; // () => ({ lang, name, terms })
    this.vad = null;
    this.queue = [];
    this.inFlight = 0;
    this.failStreak = 0;
    this.buffer = new SegmentBuffer({ onFlush: (samples, endedAt) => this.enqueue(samples, endedAt) });
  }

  static available() { return Boolean(window.vad?.MicVAD); }

  /** Can this browser listen to another tab's sound? (Chrome and Edge on a computer.) */
  static canCaptureTab() {
    const ua = navigator.userAgent;
    const chromium = /Chrome|Edg\//.test(ua) && !/Firefox|FxiOS/.test(ua);
    const mobile = /Android|iPhone|iPad|Mobile/.test(ua);
    return Boolean(navigator.mediaDevices?.getDisplayMedia) && chromium && !mobile;
  }

  /**
   * Ask the browser for a tab's sound (online lessons: Zoom, Meet, YouTube...).
   * The person picks the tab and ticks "Share tab audio" in the browser's own dialog.
   */
  async getTabStream() {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 1, width: 320, height: 180 }, // browsers require video; we never use it
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      systemAudio: "include",
      selfBrowserSurface: "exclude", // don't offer ClassCue's own tab
      preferCurrentTab: false,
    });
    const audio = stream.getAudioTracks();
    if (audio.length === 0) {
      for (const track of stream.getTracks()) track.stop();
      throw Object.assign(new Error("no tab audio"), { code: "noTabAudio" });
    }
    this.tabStream = stream;
    // The person pressed "Stop sharing" in the browser bar.
    audio[0].addEventListener("ended", () => this.cb.onEnded?.());
    return new MediaStream(audio);
  }

  async start() {
    if (!WhisperEngine.available()) throw Object.assign(new Error("vad"), { code: "noVad" });
    const { source } = this.getOptions();
    if (source === "tab" && !this.vad) {
      if (!WhisperEngine.canCaptureTab()) throw Object.assign(new Error("tab"), { code: "tabUnsupported" });
      this.cb.onStatus("status.pickTab", {}, "");
    }
    if (!this.vad) {
      const options = {
        onnxWASMBasePath: CDN.ort,
        baseAssetPath: CDN.vad,
        onSpeechStart: () => this.cb.onSpeech(true),
        onVADMisfire: () => this.cb.onSpeech(false),
        onSpeechEnd: (audio) => { this.cb.onSpeech(false); this.buffer.push(audio, Date.now()); },
      };
      if (source === "tab") {
        options.getStream = () => this.getTabStream();
        options.pauseStream = async () => {};       // keep the shared tab while paused
        options.resumeStream = async (s) => s;
      }
      this.vad = await window.vad.MicVAD.new(options);
      this.source = source;
    }
    await this.vad.start();
  }

  async stop() {
    try { await this.vad?.pause(); } catch { /* ignore */ }
    this.buffer.flush();
    if (this.source === "tab") {
      // Stop sharing completely, so the browser's "sharing" bar goes away.
      for (const track of this.tabStream?.getTracks() || []) track.stop();
      try { await this.vad?.destroy?.(); } catch { /* ignore */ }
      this.vad = null;
      this.tabStream = null;
    }
  }

  enqueue(samples, endedAt) {
    const handle = this.cb.onPending();
    this.queue.push({ samples, endedAt, handle });
    this.pump();
  }

  pump() {
    while (this.inFlight < MAX_PARALLEL && this.queue.length) {
      const job = this.queue.shift();
      this.inFlight++;
      this.transcribe(job).finally(() => { this.inFlight--; this.pump(); });
    }
  }

  async post(samples) {
    const { lang, name, terms } = this.getOptions();
    const form = new FormData();
    form.append("audio", new Blob([encodeWav(samples, SAMPLE_RATE)], { type: "audio/wav" }), "segment.wav");
    form.append("lang", lang || "");
    form.append("prompt", buildPrompt(name, terms));
    const res = await fetch("/api/transcribe", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async transcribe({ samples, endedAt, handle }) {
    try {
      let { res, data } = await this.post(samples);
      if (res.status === 429) {
        const wait = Math.min(Number(data.retryAfter) || 2, MAX_RETRY_WAIT_S);
        this.cb.onStatus("status.busy", { s: wait }, "error");
        await new Promise((r) => setTimeout(r, wait * 1000));
        ({ res, data } = await this.post(samples));
      }
      if (!res.ok) {
        this.noteFailure();
        const reason = data.error === "server_not_configured" ? "noKey" : data.error === "rate_limited" ? "rateLimited" : "failed";
        this.cb.onFail(handle, reason);
        return;
      }
      this.failStreak = 0;
      if (isHallucination(data.text)) { this.cb.onFail(handle, "empty"); return; }
      this.cb.onText(handle, data.text, endedAt);
    } catch {
      this.noteFailure();
      this.cb.onFail(handle, "offline");
    }
  }

  noteFailure() {
    this.failStreak++;
    if (this.failStreak === 3 && BrowserEngine.available()) this.cb.onStatus("status.tryBrowser", {}, "error");
  }
}

const BROWSER_LANG = { en: "en-US", ru: "ru-RU", kk: "kk-KZ" };

/** The browser's built-in recogniser (Chrome/Edge). Instant and free, less accurate, needs internet. */
export class BrowserEngine {
  constructor(callbacks, getOptions) {
    this.cb = callbacks;
    this.getOptions = getOptions;
    this.rec = null;
    this.running = false;
    this.handle = null;
    this.lastInterimAt = 0;
  }

  static available() { return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition); }

  async start() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) throw Object.assign(new Error("sr"), { code: "micFailed" });
    const { lang } = this.getOptions();
    this.rec = new SR();
    this.rec.continuous = true;
    this.rec.interimResults = true;
    this.rec.lang = BROWSER_LANG[lang] || navigator.language || "en-US";
    this.rec.onresult = (e) => this.onResult(e);
    this.rec.onspeechstart = () => this.cb.onSpeech(true);
    this.rec.onspeechend = () => this.cb.onSpeech(false);
    this.rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { this.running = false; this.cb.onStatus("status.denied", {}, "error"); }
    };
    // Chrome ends continuous recognition after a while of silence: restart it.
    this.rec.onend = () => { if (this.running) { try { this.rec.start(); } catch { /* already started */ } } };
    this.running = true;
    this.rec.start();
    this.cb.onStatus("status.browserEngine", {}, "live");
  }

  onResult(event) {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0].transcript.trim();
      if (!text) continue;
      if (!this.handle) this.handle = this.cb.onPending();
      if (result.isFinal) {
        this.cb.onText(this.handle, text, Date.now());
        this.handle = null;
      } else {
        this.cb.onInterim?.(this.handle, text);
      }
    }
  }

  async stop() {
    this.running = false;
    try { this.rec?.stop(); } catch { /* ignore */ }
    if (this.handle) { this.cb.onFail(this.handle, "empty"); this.handle = null; }
  }
}
