import test from "node:test";
import assert from "node:assert/strict";
import { POST, GET } from "../api/transcribe.js";

function makeRequest(fields, headers = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return new Request("http://localhost/api/transcribe", { method: "POST", body: form, headers });
}
const wav = () => new Blob([new Uint8Array(100)], { type: "audio/wav" });

test("reports missing key", async () => {
  delete process.env.GROQ_API_KEY;
  const res = await POST(makeRequest({ audio: wav() }));
  assert.equal(res.status, 500);
  assert.equal((await GET().json()).configured, false);
});

test("forwards audio, language and prompt to Groq and returns trimmed text", async (t) => {
  process.env.GROQ_API_KEY = "test-key";
  let sent;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    sent = { url, init };
    return new Response(JSON.stringify({ text: "  Hello class.  " }), { status: 200 });
  });
  const res = await POST(makeRequest({ audio: wav(), lang: "ru", prompt: "Daniyal" }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { text: "Hello class." });
  assert.match(sent.url, /audio\/transcriptions$/);
  assert.equal(sent.init.headers.authorization, "Bearer test-key");
  assert.equal(sent.init.body.get("language"), "ru");
  assert.equal(sent.init.body.get("prompt"), "Daniyal");
  assert.equal(sent.init.body.get("model"), "whisper-large-v3-turbo");
});

test("ignores unknown language codes", async (t) => {
  process.env.GROQ_API_KEY = "test-key";
  let body;
  t.mock.method(globalThis, "fetch", async (_u, init) => { body = init.body; return new Response('{"text":"x"}'); });
  await POST(makeRequest({ audio: wav(), lang: "zz" }));
  assert.equal(body.get("language"), null);
});

test("passes rate limits through with retryAfter", async (t) => {
  process.env.GROQ_API_KEY = "test-key";
  t.mock.method(globalThis, "fetch", async () => new Response("slow down", { status: 429, headers: { "retry-after": "3" } }));
  const res = await POST(makeRequest({ audio: wav() }));
  assert.equal(res.status, 429);
  const data = await res.json();
  assert.equal(data.error, "rate_limited");
  assert.equal(data.retryAfter, 3);
});

test("rejects requests without audio and from foreign origins", async () => {
  process.env.GROQ_API_KEY = "test-key";
  assert.equal((await POST(makeRequest({ lang: "en" }))).status, 400);
  process.env.ALLOWED_ORIGIN = "https://classcue.vercel.app";
  const res = await POST(makeRequest({ audio: wav() }, { origin: "https://evil.example" }));
  assert.equal(res.status, 403);
  delete process.env.ALLOWED_ORIGIN;
});
