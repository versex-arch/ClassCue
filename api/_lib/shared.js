// Shared helpers for the API routes. Files under api/_lib are not exposed as routes on Vercel.

export const GROQ_BASE = "https://api.groq.com/openai/v1";

export const MODELS = {
  // Fast model for live cues and recaps; stronger one for the after-class pack.
  fast: () => process.env.GROQ_FAST_MODEL || "openai/gpt-oss-20b",
  smart: () => process.env.GROQ_SMART_MODEL || "openai/gpt-oss-120b",
};

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Common checks: key configured, origin allowed. Returns an error Response or null. */
export function guard(request) {
  if (!process.env.GROQ_API_KEY) return json({ error: "server_not_configured" }, 500);
  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = request.headers.get("origin");
  if (allowed && origin && origin !== allowed) return json({ error: "forbidden_origin" }, 403);
  return null;
}

/** Read a JSON body with a size cap. Throws a Response on failure. */
export async function readJson(request, maxBytes = 200_000) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw json({ error: "too_large" }, 413);
  const text = await request.text();
  if (text.length > maxBytes) throw json({ error: "too_large" }, 413);
  try { return JSON.parse(text); } catch { throw json({ error: "bad_json" }, 400); }
}

export class UpstreamError extends Error {
  constructor(status, retryAfter, detail) {
    super(`Groq error ${status}`);
    this.status = status;
    this.retryAfter = retryAfter;
    this.detail = detail;
  }
}

/** Pull the first JSON object out of model output, tolerating code fences or stray text. */
export function extractJson(content) {
  const text = String(content || "").trim();
  try { return JSON.parse(text); } catch { /* fall through */ }
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) { try { return JSON.parse(fenced[1]); } catch { /* fall through */ } }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) { try { return JSON.parse(text.slice(start, end + 1)); } catch { /* fall through */ } }
  return null;
}

/** Call a Groq chat model in JSON mode and return the parsed object. */
export async function chatJson({ model, system, user, maxTokens = 800 }) {
  const body = {
    model,
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    response_format: { type: "json_object" },
    temperature: 0.2,
    max_completion_tokens: maxTokens,
  };
  if (model.startsWith("openai/gpt-oss")) {
    body.reasoning_effort = "low";   // speed matters more than deep reasoning here
    body.include_reasoning = false;  // we only need the answer
  }
  let res;
  try {
    res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new UpstreamError(502, undefined, "Groq unreachable or timed out");
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new UpstreamError(res.status, Number(res.headers.get("retry-after")) || undefined, detail);
  }
  const data = await res.json();
  const parsed = extractJson(data?.choices?.[0]?.message?.content);
  if (!parsed || typeof parsed !== "object") throw new UpstreamError(502, undefined, "model returned no JSON");
  return parsed;
}

/** Wrap a handler: turns thrown Responses / upstream errors into clean JSON replies. */
export function route(handler) {
  return async (request) => {
    const blocked = guard(request);
    if (blocked) return blocked;
    try {
      return await handler(request);
    } catch (err) {
      if (err instanceof Response) return err;
      if (err instanceof UpstreamError) {
        const limited = err.status === 429;
        return json({ error: limited ? "rate_limited" : "ai_failed", upstreamStatus: err.status, retryAfter: err.retryAfter, detail: err.detail }, limited ? 429 : 502);
      }
      console.error(err);
      return json({ error: "server_error" }, 500);
    }
  };
}

// ---------- input / output hygiene ----------

export const str = (v, max = 500) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export const LANG_NAMES = { en: "English", ru: "Russian", kk: "Kazakh" };
export function outLanguage(code) {
  return LANG_NAMES[code] || null;
}

/** Normalise [{id, text}] lines from the client. */
export function cleanLines(lines, { maxLines = 400, maxChars = 40_000 } = {}) {
  if (!Array.isArray(lines)) return [];
  const out = [];
  let total = 0;
  for (const l of lines.slice(-maxLines)) {
    const text = str(l?.text ?? l, 600);
    if (!text) continue;
    total += text.length;
    out.push({ id: str(String(l?.id ?? out.length), 40), text });
  }
  // Keep the most recent part if the lesson is very long.
  while (total > maxChars && out.length > 1) total -= out.shift().text.length;
  return out;
}

/** "Fri 2026-12-11 (today), Sat 2026-12-12, …" so the model looks dates up instead of computing them. */
export function calendarHint(today, days = 14) {
  const start = new Date(`${today}T12:00:00Z`);
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    const name = d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    out.push(`${name} ${iso}${i === 0 ? " (today)" : ""}`);
  }
  return `Calendar (use it, do not compute dates yourself): ${out.join(", ")}.`;
}
