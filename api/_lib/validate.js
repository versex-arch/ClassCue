// Validators that turn raw model output into safe, well-shaped data.
import { str } from "./shared.js";

const ALLOWED = new Set(["question", "task", "key", "definition"]);

export function validateCues(raw, ids) {
  const known = new Set(ids);
  const lines = [];
  for (const l of Array.isArray(raw?.lines) ? raw.lines : []) {
    const id = str(String(l?.id ?? ""), 40);
    if (!known.has(id)) continue;
    const cues = [...new Set((Array.isArray(l.cues) ? l.cues : []).filter((c) => ALLOWED.has(c)))];
    const entry = { id, cues };
    if (cues.includes("task") && l.task && typeof l.task === "object") {
      const title = str(l.task.title, 120);
      const due = typeof l.task.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(l.task.due) ? l.task.due : null;
      if (title) entry.task = { title, due };
    }
    lines.push(entry);
  }
  return { lines, topic: str(raw?.topic, 60) };
}

export function validateRecap(raw) {
  const recap = (Array.isArray(raw?.recap) ? raw.recap : [raw?.recap]).map((s) => str(s, 400)).filter(Boolean).slice(0, 6);
  const cues = (Array.isArray(raw?.cues) ? raw.cues : []).map((s) => str(s, 200)).filter(Boolean).slice(0, 3);
  return { recap, now: str(raw?.now, 300), cues };
}

export function validatePack(raw) {
  const summary = (Array.isArray(raw?.summary) ? raw.summary : []).map((s) => str(s, 400)).filter(Boolean).slice(0, 8);
  const glossary = (Array.isArray(raw?.glossary) ? raw.glossary : [])
    .map((g) => ({ term: str(g?.term, 60), meaning: str(g?.meaning, 300) }))
    .filter((g) => g.term && g.meaning).slice(0, 10);
  const quiz = (Array.isArray(raw?.quiz) ? raw.quiz : [])
    .map((q) => {
      const options = (Array.isArray(q?.options) ? q.options : []).map((o) => str(o, 160)).filter(Boolean);
      const answer = Number(q?.answer);
      return { q: str(q?.q, 300), options, answer, why: str(q?.why, 300) };
    })
    .filter((q) => q.q && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .slice(0, 6);
  const tasks = (Array.isArray(raw?.tasks) ? raw.tasks : [])
    .map((t) => ({ title: str(t?.title, 120), due: typeof t?.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : null }))
    .filter((t) => t.title).slice(0, 10);
  return { title: str(raw?.title, 80), summary, glossary, quiz, tasks };
}
