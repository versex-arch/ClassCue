// POST /api/recap
// Body: { lines: [text], mode: "lost" | "tired", outLang?: "en"|"ru"|"kk" }
// Returns: { recap: [sentences], now: string, cues: [string] }
//   "lost":  the last couple of minutes, so the student can rejoin right now.
//   "tired": everything since the student switched to Tired mode.

import { route, json, readJson, chatJson, cleanLines, str, MODELS, outLanguage } from "./_lib/shared.js";
import { validateRecap } from "./_lib/validate.js";

function system(mode, language) {
  const langRule = language
    ? `Write in ${language}, even if the lesson is in another language.`
    : "Write in the same language as the lesson.";
  const scope = mode === "tired"
    ? "The student rested their eyes for a while. Summarise what they missed in 3-5 short sentences."
    : "The student lost track of the lesson. Summarise the last few minutes in 2-3 short sentences.";
  return `You help a deaf or hard-of-hearing student catch up during a live lesson, using the live captions.
${scope}
Use plain, simple words (B1 level). No filler like "The teacher talked about". Captions may contain recognition errors: fix obvious ones silently, never invent facts.
Also give "now": one short sentence saying what is happening right now, so the student can rejoin.
Also give "cues": up to 3 short items the student must not miss (questions asked, homework, test hints), or an empty list.
${langRule}
Reply with JSON only: {"recap":["..."],"now":"...","cues":["..."]}`;
}


export const POST = route(async (request) => {
  const body = await readJson(request, 120_000);
  const mode = body.mode === "tired" ? "tired" : "lost";
  const lines = cleanLines(body.lines, { maxLines: mode === "tired" ? 400 : 40, maxChars: mode === "tired" ? 24_000 : 5000 });
  if (lines.length === 0) return json({ error: "nothing_to_recap" }, 400);
  const raw = await chatJson({
    model: MODELS.fast(),
    system: system(mode, outLanguage(body.outLang)),
    user: `Live captions, oldest first:\n${lines.map((l) => `- ${l.text}`).join("\n")}`,
    maxTokens: 700,
  });
  const result = validateRecap(raw);
  if (result.recap.length === 0) return json({ error: "ai_failed" }, 502);
  return json(result);
});
