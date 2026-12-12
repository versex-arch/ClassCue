// Calendar export for homework and deadlines (RFC 5545, all-day events).

function esc(text) {
  return String(text || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

// Lines longer than 75 octets must be folded (RFC 5545 §3.1).
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(current); current = ""; size = 0; }
    current += ch;
    size += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

const compact = (iso) => iso.replace(/-/g, "");
function nextDay(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
}
function stamp(now) {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Build an .ics file from tasks that have a due date (YYYY-MM-DD). */
export function buildIcs(tasks, now = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ClassCue//Homework//EN", "CALSCALE:GREGORIAN"];
  for (const task of tasks) {
    if (!task.due || !/^\d{4}-\d{2}-\d{2}$/.test(task.due)) continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${task.id || Math.random().toString(36).slice(2)}@classcue`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${compact(task.due)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(task.due))}`,
      `SUMMARY:${esc(task.title)}`,
      `DESCRIPTION:${esc(task.source ? `Teacher said: "${task.source}"` : "")}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
