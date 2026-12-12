// POST /api/studypack
// Body: { lines: [text], outLang?: "en"|"ru"|"kk", today?: "YYYY-MM-DD" }
// Returns: { title, summary: [..], glossary: [{term, meaning}], quiz: [{q, options[4], answer, why}], tasks: [{title, due}] }

import { route, json, readJson, chatJson, cleanLines, str, MODELS, outLanguage, UpstreamError, calendarHint } from "./_lib/shared.js";
import { validatePack } from "./_lib/validate.js";

function system(language) {
  const langRule = language
    ? `Write everything in ${language}. For glossary terms, keep the term as said in the lesson and explain it in ${language}.`
    : "Write in the same language as the lesson.";
  return `You turn the live captions of one lesson into a study pack for a student who is deaf, hard of hearing, has ADHD, or studies in a second language.
Captions may contain recognition errors: fix obvious ones silently. Use only what the lesson says; never invent content.
Return:
- "title": the lesson topic, max 8 words.
- "summary": 4-7 short bullet sentences in plain language (B1), in lesson order.
- "glossary": up to 8 key terms from the lesson with a one-sentence meaning.
- "quiz": 5 multiple-choice questions that check understanding of this lesson. Each: "q", "options" (exactly 4 short strings), "answer" (index 0-3 of the correct option), "why" (one sentence). Vary the position of the correct answer.
- "tasks": homework or deadlines the teacher gave, each {"title", "due": "YYYY-MM-DD" or null}. Empty list if none.
If the lesson is too short for a quiz, return fewer questions.
${langRule}
Reply with JSON only.`;
}


export const POST = route(async (request) => {
  const body = await readJson(request, 200_000);
  const lines = cleanLines(body.lines, { maxLines: 1500, maxChars: 28_000 });
  if (lines.length < 3) return json({ error: "too_short" }, 400);
  const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today || "") ? body.today : new Date().toISOString().slice(0, 10);
  const args = {
    system: system(outLanguage(body.outLang)),
    user: `Today is ${today}. ${calendarHint(today)}\nLesson captions, oldest first:\n${lines.map((l) => `- ${l.text}`).join("\n")}`,
    maxTokens: 2500,
  };
  let raw;
  try {
    raw = await chatJson({ model: MODELS.smart(), ...args });
  } catch (err) {
    // If the big model is rate-limited or unavailable, the fast one still gives a good pack.
    if (!(err instanceof UpstreamError)) throw err;
    raw = await chatJson({ model: MODELS.fast(), ...args });
  }
  const pack = validatePack(raw);
  if (pack.summary.length === 0) return json({ error: "ai_failed" }, 502);
  return json(pack);
});
