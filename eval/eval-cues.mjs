// Measures how well ClassCue marks classroom moments, on hand-labelled lessons.
//
//   node eval/eval-cues.mjs                 → on-device rules only (no key needed)
//   node --env-file=.env eval/eval-cues.mjs → rules + the AI pass through Groq
//
// Prints precision / recall per cue type: precision = "when it marks something, is it right?",
// recall = "of the real moments, how many did it catch?".

import { readFile } from "node:fs/promises";
import { detectCues, mentionsName, nameKeys } from "../public/lib/cues.js";
import { POST as cuesRoute } from "../api/cues.js";

const TYPES = ["name", "question", "task", "key", "definition"];
const files = ["eval/lesson-en.json", "eval/lesson-ru.json"];

function score(results) {
  const rows = [];
  let tpAll = 0, fpAll = 0, fnAll = 0;
  for (const type of TYPES) {
    let tp = 0, fp = 0, fn = 0;
    for (const r of results) {
      const want = r.expected.includes(type);
      const got = r.got.includes(type);
      if (want && got) tp++; else if (!want && got) fp++; else if (want && !got) fn++;
    }
    tpAll += tp; fpAll += fp; fnAll += fn;
    rows.push({ type, caught: `${tp}/${tp + fn}`, falseAlarms: fp, precision: pct(tp, tp + fp), recall: pct(tp, tp + fn) });
  }
  rows.push({ type: "ALL", caught: `${tpAll}/${tpAll + fnAll}`, falseAlarms: fpAll, precision: pct(tpAll, tpAll + fpAll), recall: pct(tpAll, tpAll + fnAll) });
  return rows;
}
const pct = (a, b) => (b === 0 ? "—" : `${Math.round((100 * a) / b)}%`);

async function aiCues(lines) {
  const out = new Map();
  // Same batching as the app: groups of 4 with up to 3 lines of context.
  for (let i = 0; i < lines.length; i += 4) {
    const batch = lines.slice(i, i + 4).map((text, j) => ({ id: `L${j + 1}`, text }));
    const context = lines.slice(Math.max(0, i - 3), i);
    let res, data;
    for (let attempt = 1; ; attempt++) {
      res = await cuesRoute(new Request("http://local/api/cues", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ lines: batch, context, today: "2026-12-10" }),
      }));
      data = await res.json();
      // Free tier allows ~8000 tokens/minute: wait and retry instead of failing.
      if (res.status === 429 && attempt < 6) {
        const wait = (Number(data.retryAfter) || 10) + 1;
        process.stdout.write(`  (rate limit, waiting ${wait}s)\n`);
        await new Promise((r) => setTimeout(r, wait * 1000));
        continue;
      }
      break;
    }
    if (!res.ok) throw new Error(`AI pass failed: ${JSON.stringify(data)}`);
    for (const l of data.lines) out.set(i + Number(String(l.id).slice(1)) - 1, l.cues);
    await new Promise((r) => setTimeout(r, 3000)); // stay under the free tier's tokens-per-minute limit
  }
  return out;
}

const useAi = Boolean(process.env.GROQ_API_KEY);
for (const file of files) {
  const lesson = JSON.parse(await readFile(file, "utf8"));
  const keys = nameKeys(lesson.student);
  const texts = lesson.lines.map((l) => l.text);
  const nameHits = texts.map((t) => (mentionsName(t, keys) ? ["name"] : []));

  const rules = lesson.lines.map((l, i) => ({ expected: l.cues, got: [...nameHits[i], ...detectCues(l.text)], text: l.text }));
  console.log(`\n=== ${file} — on-device rules`);
  console.table(score(rules));

  if (useAi) {
    const ai = await aiCues(texts);
    // Same merge as the app: rule cues are kept, the AI can only add.
    const final = lesson.lines.map((l, i) => ({ expected: l.cues, got: [...new Set([...nameHits[i], ...detectCues(l.text), ...(ai.get(i) || [])])], text: l.text }));
    console.log(`=== ${file} — rules + AI (what the app shows after a few seconds)`);
    console.table(score(final));
    const misses = final.filter((r) => r.expected.join() !== r.got.slice().sort().join() && r.expected.slice().sort().join() !== r.got.slice().sort().join());
    for (const m of misses) console.log(`  ✗ expected [${m.expected}] got [${m.got}]  ${m.text}`);
  }
}
if (!useAi) console.log("\n(Add GROQ_API_KEY in .env and run with --env-file=.env to measure the AI pass too.)");
