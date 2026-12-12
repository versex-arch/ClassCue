import test from "node:test";
import assert from "node:assert/strict";
import { POST as cues } from "../api/cues.js";
import { POST as recap } from "../api/recap.js";
import { POST as studypack } from "../api/studypack.js";
import { extractJson, cleanLines } from "../api/_lib/shared.js";
import { validateCues, validatePack } from "../api/_lib/validate.js";

const req = (body) => new Request("http://localhost/api/x", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});
const groqReply = (obj, status = 200) => new Response(
  JSON.stringify({ choices: [{ message: { content: typeof obj === "string" ? obj : JSON.stringify(obj) } }] }), { status },
);

test.beforeEach(() => { process.env.GROQ_API_KEY = "test-key"; delete process.env.ALLOWED_ORIGIN; });

test("extractJson tolerates fences and stray text", () => {
  assert.deepEqual(extractJson('{"a":1}'), { a: 1 });
  assert.deepEqual(extractJson('```json\n{"a":2}\n```'), { a: 2 });
  assert.deepEqual(extractJson('Sure! {"a":3} done'), { a: 3 });
  assert.equal(extractJson("no json here"), null);
});

test("cleanLines trims, drops empties and keeps the most recent part of long lessons", () => {
  const lines = cleanLines([{ id: 1, text: "  a  b " }, { id: 2, text: "" }, "plain"], {});
  assert.deepEqual(lines.map((l) => l.text), ["a b", "plain"]);
  const long = cleanLines(Array.from({ length: 10 }, (_, i) => ({ id: i, text: "x".repeat(100) })), { maxChars: 350 });
  assert.equal(long.length, 3);
  assert.equal(long.at(-1).id, "9");
});

test("validateCues drops unknown ids, unknown cue types and malformed dates", () => {
  const out = validateCues({
    lines: [
      { id: "1", cues: ["question", "banana", "question"] },
      { id: "2", cues: ["task"], task: { title: "Read chapter 5", due: "Friday" } },
      { id: "99", cues: ["key"] },
    ],
    topic: "Photosynthesis",
  }, ["1", "2"]);
  assert.deepEqual(out, {
    lines: [{ id: "1", cues: ["question"] }, { id: "2", cues: ["task"], task: { title: "Read chapter 5", due: null } }],
    topic: "Photosynthesis",
  });
});

test("validatePack keeps only well-formed quiz questions", () => {
  const pack = validatePack({
    title: "Cells", summary: ["One", ""], glossary: [{ term: "Cell", meaning: "Unit of life" }, { term: "x" }],
    quiz: [
      { q: "Good?", options: ["a", "b", "c", "d"], answer: 2, why: "because" },
      { q: "Three options", options: ["a", "b", "c"], answer: 0 },
      { q: "Bad index", options: ["a", "b", "c", "d"], answer: 7 },
    ],
    tasks: [{ title: "Essay", due: "2026-12-11" }, { title: "" }],
  });
  assert.equal(pack.quiz.length, 1);
  assert.deepEqual(pack.summary, ["One"]);
  assert.equal(pack.glossary.length, 1);
  assert.deepEqual(pack.tasks, [{ title: "Essay", due: "2026-12-11" }]);
});

test("/api/cues sends gpt-oss in JSON mode with low reasoning and returns cleaned cues", async (t) => {
  let sent;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    sent = JSON.parse(init.body);
    return groqReply({ lines: [{ id: "l2", cues: ["task"], task: { title: "Read §5", due: "2026-12-11" } }], topic: "Biology" });
  });
  const res = await cues(req({ lines: [{ id: "l1", text: "Hello" }, { id: "l2", text: "Read paragraph five by Friday" }], context: ["Earlier"], today: "2026-12-10" }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { lines: [{ id: "l2", cues: ["task"], task: { title: "Read §5", due: "2026-12-11" } }], topic: "Biology" });
  assert.equal(sent.model, "openai/gpt-oss-20b");
  assert.deepEqual(sent.response_format, { type: "json_object" });
  assert.equal(sent.reasoning_effort, "low");
  assert.equal(sent.include_reasoning, false);
  assert.match(sent.messages[1].content, /Thursday, 2026-12-10/);
  assert.match(sent.messages[1].content, /\[l2\] Read paragraph five by Friday/);
});

test("/api/recap writes in the requested language and validates output", async (t) => {
  let sent;
  t.mock.method(globalThis, "fetch", async (_u, init) => {
    sent = JSON.parse(init.body);
    return groqReply({ recap: ["Учитель объяснил фотосинтез."], now: "Сейчас разбирают хлорофилл.", cues: ["Домашка: §5"] });
  });
  const res = await recap(req({ lines: ["Plants make food from light.", "Chlorophyll is green."], mode: "lost", outLang: "ru" }));
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.now, "Сейчас разбирают хлорофилл.");
  assert.match(sent.messages[0].content, /Write in Russian/);
});

test("/api/recap refuses empty input", async () => {
  const res = await recap(req({ lines: [], mode: "lost" }));
  assert.equal(res.status, 400);
});

test("/api/studypack falls back to the fast model when the big one is rate-limited", async (t) => {
  const models = [];
  t.mock.method(globalThis, "fetch", async (_u, init) => {
    const body = JSON.parse(init.body);
    models.push(body.model);
    if (body.model === "openai/gpt-oss-120b") return new Response("limit", { status: 429 });
    return groqReply({ title: "Photosynthesis", summary: ["Plants use light."], glossary: [], quiz: [], tasks: [] });
  });
  const res = await studypack(req({ lines: ["a", "b", "c", "d"] }));
  assert.equal(res.status, 200);
  assert.deepEqual(models, ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  assert.equal((await res.json()).title, "Photosynthesis");
});

test("rate limits are reported as 429 with retryAfter, bad JSON bodies as 400", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("slow", { status: 429, headers: { "retry-after": "7" } }));
  const res = await recap(req({ lines: ["x"], mode: "lost" }));
  assert.equal(res.status, 429);
  assert.equal((await res.json()).retryAfter, 7);
  const bad = await cues(new Request("http://x", { method: "POST", body: "{nope" }));
  assert.equal(bad.status, 400);
});

test("routes refuse to run without a key", async () => {
  delete process.env.GROQ_API_KEY;
  const res = await cues(req({ lines: [{ id: "1", text: "hi" }] }));
  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, "server_not_configured");
});

test("network failures become a clean 502, not a crash", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new TypeError("fetch failed"); });
  const res = await recap(req({ lines: ["x"], mode: "lost" }));
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, "ai_failed");
});
