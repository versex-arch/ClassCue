// POST /api/transcribe
// Receives one speech segment (16 kHz mono WAV) from the browser as multipart form data,
// forwards it to Groq Whisper and returns { text }.
// The Groq key lives only on the server (env GROQ_API_KEY); audio is never stored.

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const MAX_BYTES = 4 * 1024 * 1024; // a 30 s 16 kHz mono WAV is ~1 MB
const LANGS = new Set(["en", "ru", "kk"]);

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}

export async function POST(request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return json({ error: "server_not_configured", message: "GROQ_API_KEY is not set on the server." }, 500);

  // Optional: only accept requests from our own site, so others can't spend the free quota.
  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = request.headers.get("origin");
  if (allowed && origin && origin !== allowed) return json({ error: "forbidden_origin" }, 403);

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return json({ error: "too_large" }, 413);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "bad_request", message: "Expected multipart/form-data." }, 400);
  }

  const audio = form.get("audio");
  if (!audio || typeof audio === "string" || audio.size === 0) return json({ error: "no_audio" }, 400);
  if (audio.size > MAX_BYTES) return json({ error: "too_large" }, 413);

  const lang = String(form.get("lang") || "");
  const prompt = String(form.get("prompt") || "").slice(0, 400);

  const upstream = new FormData();
  upstream.append("file", audio, "segment.wav");
  upstream.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo");
  upstream.append("response_format", "json");
  upstream.append("temperature", "0");
  if (LANGS.has(lang)) upstream.append("language", lang);
  if (prompt) upstream.append("prompt", prompt);

  let res;
  try {
    res = await fetch(GROQ_URL, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: upstream, signal: AbortSignal.timeout(20_000) });
  } catch {
    return json({ error: "upstream_unreachable" }, 502);
  }

  if (!res.ok) {
    const retryAfter = Number(res.headers.get("retry-after")) || undefined;
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    const status = res.status === 429 ? 429 : 502;
    return json({ error: res.status === 429 ? "rate_limited" : "stt_failed", upstreamStatus: res.status, retryAfter, detail }, status);
  }

  const data = await res.json().catch(() => ({}));
  return json({ text: String(data.text || "").trim() });
}

export function GET() {
  return json({ ok: true, configured: Boolean(process.env.GROQ_API_KEY) });
}
