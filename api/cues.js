// POST /api/cues
// Body: { lines: [{id, text}], context: [text], today: "YYYY-MM-DD", lang?: "en"|"ru"|"kk" }
// Returns: { lines: [{ id, cues: [...], task?: {title, due} }], topic: string }
// The student's name is never sent here: name alerts run on the device.

import { route, json, readJson, chatJson, cleanLines, str, MODELS, calendarHint } from "./_lib/shared.js";
import { validateCues } from "./_lib/validate.js";

const SYSTEM = `You label live classroom captions for a deaf or hard-of-hearing student who glances at the screen.
For each caption line decide which cues apply:
- "question": the teacher asks the class or a student something that expects an answer (not rhetorical filler).
- "task": something to do AFTER the lesson: homework, an assignment, something to bring next time, a deadline. Instructions for right now ("write this down", "open your books", "look at the board") are NOT tasks.
- "key": the teacher stresses importance: will be on the test/exam, remember this, write this down (now), key idea.
- "definition": a specific term is named and its meaning is given ("X is…", "X means…", "this is called X"). Facts, examples and explanations without a named term are NOT definitions.
Return an entry for EVERY line, using its id exactly as given (e.g. "L1"); use "cues": [] when none apply. Most lines have no cue. Be precise: false alarms make the student stop trusting cues.
If a line is a task, give "task": {"title": short imperative in the lesson's language (max 12 words), "due": "YYYY-MM-DD" if a date or weekday is stated or clearly implied, else null}. A weekday means its NEXT occurrence after today; look the date up in the calendar given.
Also give "topic": what the lesson is about right now, 2-6 words, in the lesson's language.
Reply with JSON only: {"lines":[{"id":"...","cues":[...],"task":{...}}],"topic":"..."}`;


export const POST = route(async (request) => {
  const body = await readJson(request, 40_000);
  const lines = cleanLines(body.lines, { maxLines: 12, maxChars: 6000 });
  if (lines.length === 0) return json({ lines: [], topic: "" });
  const context = (Array.isArray(body.context) ? body.context : []).slice(-4).map((t) => str(t, 400)).filter(Boolean);
  const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today || "") ? body.today : new Date().toISOString().slice(0, 10);
  const weekday = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

  const user = [
    `Today is ${weekday}, ${today}.`,
    calendarHint(today),
    context.length ? `Earlier lines (context only, do not label):\n${context.map((t) => `- ${t}`).join("\n")}` : "",
    `Lines to label:\n${lines.map((l) => `[${l.id}] ${l.text}`).join("\n")}`,
  ].filter(Boolean).join("\n\n");

  const raw = await chatJson({ model: MODELS.fast(), system: SYSTEM, user, maxTokens: 900 });
  return json(validateCues(raw, lines.map((l) => l.id)));
});
