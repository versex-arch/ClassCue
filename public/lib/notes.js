// Turn a finished lesson into a Markdown file the student can keep. Pure, unit-tested.

const CUE_ICON = { name: "🔔", question: "❓", task: "📝", key: "📌", definition: "📖" };

export function buildNotesMarkdown(lesson, L, locale = "en") {
  const started = new Date(lesson.startedAt);
  const date = started.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
  const pack = lesson.pack || {};
  const out = [`# ${pack.title || L.title} — ${date}`, ""];

  if (pack.summary?.length) {
    out.push(`## ${L.summary}`, "", ...pack.summary.map((s) => `- ${s}`), "");
  }
  const tasks = lesson.tasks?.length ? lesson.tasks : pack.tasks || [];
  if (tasks.length) {
    out.push(`## ${L.tasks}`, "", ...tasks.map((t) => `- [${t.done ? "x" : " "}] ${t.title}${t.due ? ` (${t.due})` : ""}`), "");
  }
  if (pack.glossary?.length) {
    out.push(`## ${L.glossary}`, "", ...pack.glossary.map((g) => `- **${g.term}** — ${g.meaning}`), "");
  }
  if (pack.quiz?.length) {
    out.push(`## ${L.quiz}`, "");
    pack.quiz.forEach((q, i) => {
      out.push(`${i + 1}. ${q.q}`);
      q.options.forEach((o, j) => out.push(`   ${"ABCD"[j]}) ${o}`));
      out.push(`   → ${"ABCD"[q.answer]}${q.why ? ` — ${q.why}` : ""}`, "");
    });
  }
  out.push(`## ${L.transcript}`, "");
  for (const line of lesson.lines || []) {
    if (line.status !== "ok") continue;
    const time = new Date(line.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    const icons = (line.cues || []).map((c) => CUE_ICON[c] || "").join("");
    out.push(`- \`${time}\` ${icons ? `${icons} ` : ""}${line.text}`);
  }
  out.push("", "_Made with ClassCue_", "");
  return out.join("\n");
}
