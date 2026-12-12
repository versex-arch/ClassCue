import { WhisperEngine, BrowserEngine } from "./lib/engines.js";
import { detectCues, nameKeys, mentionsName, parseDue, resolveDue } from "./lib/cues.js";
import { buildIcs } from "./lib/ics.js";
import { buildNotesMarkdown } from "./lib/notes.js";
import { sampleLines } from "./lib/sample-lesson.js";
import { setLanguage, getLanguage, t, defaultLanguage } from "./lib/i18n.js";
import { icon, hydrateIcons } from "./lib/icons.js";

// ============================================================ helpers
const $ = (id) => document.getElementById(id);
const el = new Proxy({}, { get: (cache, id) => cache[id] ?? (cache[id] = $(id)) });
const uid = () => Math.random().toString(36).slice(2, 10);
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const CUE_ORDER = ["name", "question", "task", "key", "definition"];

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) node.append(c.nodeType ? c : String(c));
  return node;
}

const storage = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or private mode */ } },
};

function announce(text) {
  el.announcer.textContent = "";
  setTimeout(() => { el.announcer.textContent = text; }, 50);
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function postJson(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (data.error === "server_not_configured") ai.enabled = false;
  return { ok: res.ok, status: res.status, data };
}

// ============================================================ settings
const SETTINGS_KEY = "classcue.settings.v2";
const settings = {
  name: "", terms: "", lang: "", outLang: "", engine: "whisper", ui: defaultLanguage(),
  size: 30, theme: "auto", dyslexia: false, vibrate: true, source: "mic",
  ...storage.get(SETTINGS_KEY, {}),
};
let myNameKeys = nameKeys(settings.name);

const SETTING_INPUTS = {
  name: ["nameInput", "value"], terms: ["termsInput", "value"], lang: ["langSelect", "value"],
  outLang: ["outLangSelect", "value"], engine: ["engineSelect", "value"], ui: ["uiSelect", "value"],
  size: ["sizeInput", "value"], theme: ["themeSelect", "value"], dyslexia: ["dyslexiaInput", "checked"],
  vibrate: ["vibrateInput", "checked"],
};

function applySettings() {
  document.documentElement.style.setProperty("--caption-size", `${settings.size}px`);
  if (settings.theme && settings.theme !== "auto") document.documentElement.dataset.theme = settings.theme;
  else delete document.documentElement.dataset.theme;
  document.body.classList.toggle("dyslexia", Boolean(settings.dyslexia));
  if (getLanguage() !== settings.ui) { setLanguage(settings.ui); renderAll(); }
  myNameKeys = nameKeys(settings.name);
}

function initSettings() {
  if (!BrowserEngine.available()) {
    el.engineSelect.querySelector('option[value="browser"]').disabled = true;
    if (settings.engine === "browser") settings.engine = "whisper";
  }
  for (const [key, [id, prop]] of Object.entries(SETTING_INPUTS)) {
    const input = el[id];
    input[prop] = settings[key];
    const update = () => {
      settings[key] = prop === "checked" ? input.checked : input.value;
      storage.set(SETTINGS_KEY, settings);
      applySettings();
    };
    input.addEventListener("input", update);
    input.addEventListener("change", update);
  }
  el.settingsBtn.addEventListener("click", () => el.settingsDialog.showModal());
}

// ============================================================ lesson state
const LESSON_KEY = "classcue.lesson.v1";
const HISTORY_KEY = "classcue.history.v1";
const HISTORY_MAX = 20;

const newLesson = () => ({ id: uid(), startedAt: Date.now(), lines: [], tasks: [], topic: "", pack: null });
let lesson = storage.get(LESSON_KEY, null) || newLesson();
// Lines that were still pending when the page closed will never arrive.
lesson.lines = lesson.lines.filter((l) => l.status === "ok");

let saveTimer = null;
function saveLesson() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => storage.set(LESSON_KEY, lesson), 400);
}

function archiveLesson(l) {
  if (!l.lines.some((x) => x.status === "ok")) return;
  const history = storage.get(HISTORY_KEY, []).filter((x) => x.id !== l.id);
  history.unshift({ ...l, lines: l.lines.filter((x) => x.status === "ok"), endedAt: l.endedAt || Date.now() });
  storage.set(HISTORY_KEY, history.slice(0, HISTORY_MAX));
}

function startNewLesson() {
  archiveLesson(lesson);
  lesson = newLesson();
  storage.set(LESSON_KEY, lesson);
  tiredSince = null;
  document.body.classList.remove("tired");
  renderAll();
}

const okLines = () => lesson.lines.filter((l) => l.status === "ok");
const lineById = (id) => lesson.lines.find((l) => l.id === id);

// ============================================================ status
let statusKey = "status.ready";
function setStatus(key, vars = {}, kind = "") {
  statusKey = key;
  el.status.textContent = t(key, vars);
  el.status.className = `status ${kind}`;
}

// ============================================================ captions
let followLive = true;

function lineNode(line) {
  const li = h("li", { class: `line ${line.status}`, dataset: { id: line.id } });
  const time = new Date(line.at).toLocaleTimeString(getLanguage(), { hour: "2-digit", minute: "2-digit" });
  const meta = h("div", { class: "meta" }, h("time", { datetime: new Date(line.at).toISOString() }, time));
  if (line.cues?.length) {
    const sorted = CUE_ORDER.filter((c) => line.cues.includes(c));
    meta.append(h("span", { class: "marks" }, sorted.map((c) => h("span", { class: `mark cue-${c}` }, icon(c, 18), t(`cue.${c}`)))));
    li.classList.add(`has-${sorted[0]}`);
  }
  li.append(meta);
  const text = line.status === "pending" ? (line.interim || "…")
    : line.status === "failed" ? t(`line.${line.reason === "rateLimited" ? "rateLimited" : line.reason === "noKey" ? "noKey" : "failed"}`)
    : line.text;
  li.append(h("span", { class: "text" }, text));
  return li;
}

function renderLine(line) {
  const old = el.lines.querySelector(`[data-id="${line.id}"]`);
  const node = lineNode(line);
  if (old) old.replaceWith(node); else el.lines.append(node);
  el.empty.hidden = true;
  scrollToLive();
}

function renderLines() {
  el.lines.replaceChildren(...lesson.lines.map(lineNode));
  el.empty.hidden = lesson.lines.length > 0;
  scrollToLive();
}

function scrollToLive() {
  if (!lesson.lines.length) { el.captions.scrollTop = 0; return; } // welcome screen starts at the top
  if (followLive) el.captions.scrollTop = el.captions.scrollHeight;
}

function initScrolling() {
  el.captions.addEventListener("scroll", () => {
    const atBottom = el.captions.scrollHeight - el.captions.scrollTop - el.captions.clientHeight < 60;
    followLive = atBottom;
    el.jumpBtn.hidden = atBottom || document.body.classList.contains("tired");
  });
  el.jumpBtn.addEventListener("click", () => { followLive = true; el.jumpBtn.hidden = true; scrollToLive(); });
}

function focusLine(id) {
  if (document.body.classList.contains("tired")) toggleTired(false);
  const node = el.lines.querySelector(`[data-id="${id}"]`);
  if (!node) return;
  followLive = false;
  node.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  node.classList.add("flash");
  setTimeout(() => node.classList.remove("flash"), 1600);
  el.jumpBtn.hidden = false;
}

// ============================================================ cue rail
function cueEvents() {
  const events = [];
  for (const line of okLines()) {
    for (const c of CUE_ORDER) if (line.cues?.includes(c)) events.push({ line, cue: c });
  }
  return events;
}

function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 10) return t("ago.now");
  if (s < 60) return t("ago.s", { n: s });
  return t("ago.m", { n: Math.round(s / 60) });
}

function renderRail() {
  const events = cueEvents().slice(-8).reverse();
  el.railList.replaceChildren(...events.map(({ line, cue }) => h("li", {},
    h("button", { class: `rail-chip cue-${cue}`, onclick: () => focusLine(line.id), title: line.text },
      icon(cue, 18),
      h("span", { class: "rail-label" }, t(`cue.${cue}`)),
      h("span", { class: "rail-ago" }, ago(line.at))))));
  el.railEmpty.hidden = events.length > 0 || Boolean(lesson.topic);
  el.topic.hidden = !lesson.topic;
  el.topic.textContent = lesson.topic ? t("rail.topic", { topic: lesson.topic }) : "";
  renderTired();
}

// ============================================================ tasks
function upsertTaskFromLine(line, aiTask) {
  const existing = lesson.tasks.find((tk) => tk.lineId === line.id);
  if (aiTask) {
    const due = resolveDue(line.text, aiTask.due) || existing?.due || null;
    if (existing) Object.assign(existing, { title: aiTask.title, due, ai: true });
    else lesson.tasks.push({ id: uid(), lineId: line.id, title: aiTask.title, due, source: line.text, done: false, ai: true });
  } else if (!existing) {
    lesson.tasks.push({ id: uid(), lineId: line.id, title: line.text.slice(0, 140), due: parseDue(line.text), source: line.text, done: false, ai: false });
  }
}

function removeTaskForLine(lineId) {
  lesson.tasks = lesson.tasks.filter((tk) => tk.lineId !== lineId || tk.manual);
}

function renderTasksBadge() {
  const open = lesson.tasks.filter((tk) => !tk.done).length;
  el.tasksBadge.hidden = open === 0;
  el.tasksBadge.textContent = String(open);
}

function formatDue(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(getLanguage(), { weekday: "short", day: "numeric", month: "short" });
}

function renderTasks() {
  el.tasksList.replaceChildren(...lesson.tasks.map((task) => h("li", { class: task.done ? "done" : "" },
    h("label", {},
      h("input", { type: "checkbox", checked: task.done, onchange: (e) => { task.done = e.target.checked; saveLesson(); renderTasks(); renderTasksBadge(); } }),
      h("span", { class: "task-title" }, task.title)),
    h("span", { class: "task-due" }, task.due ? t("tasks.due", { date: formatDue(task.due) }) : t("tasks.noDate")),
    task.source && task.source !== task.title ? h("q", { class: "task-source" }, task.source) : null)));
  el.tasksEmpty.hidden = lesson.tasks.length > 0;
  el.icsBtn.hidden = lesson.tasks.length === 0;
  el.icsNote.hidden = true;
}

function initTasks() {
  el.tasksBtn.addEventListener("click", () => { renderTasks(); el.tasksDialog.showModal(); });
  el.icsBtn.addEventListener("click", () => {
    const dated = lesson.tasks.filter((tk) => tk.due && !tk.done);
    if (dated.length === 0) { el.icsNote.hidden = false; return; }
    download("classcue-homework.ics", buildIcs(dated), "text/calendar");
  });
}

// ============================================================ adding lines + cues
function addPendingLine() {
  const line = { id: uid(), at: Date.now(), text: "", cues: [], status: "pending" };
  lesson.lines.push(line);
  renderLine(line);
  updateButtons();
  return line;
}

function setInterim(line, text) {
  line.interim = text;
  renderLine(line);
}

function failLine(line, reason) {
  if (reason === "empty") {
    lesson.lines = lesson.lines.filter((l) => l !== line);
    el.lines.querySelector(`[data-id="${line.id}"]`)?.remove();
    el.empty.hidden = lesson.lines.length > 0;
    return;
  }
  line.status = "failed";
  line.reason = reason;
  renderLine(line);
  if (reason === "noKey") setStatus("status.noKey", {}, "error");
  else if (reason === "offline") setStatus("status.offline", {}, "error");
}

function finishLine(line, text, endedAt) {
  line.status = "ok";
  line.text = text;
  delete line.interim;
  line.cues = detectCues(text);
  if (mentionsName(text, myNameKeys)) line.cues.unshift("name");
  if (line.cues.includes("task")) upsertTaskFromLine(line);
  renderLine(line);
  renderRail();
  renderTasksBadge();
  saveLesson();
  if (endedAt) el.latency.textContent = `⏱ ${((Date.now() - endedAt) / 1000).toFixed(1)}s`;
  if (running && statusKey !== "status.browserEngine") setStatus(running === "demo" ? "status.demo" : "status.listening", {}, "live");

  if (line.cues.includes("name")) nameAlert(line);
  else if (line.cues.length) announce(`${line.cues.map((c) => t(`cue.${c}`)).join(", ")}: ${text}`);
  ai.queue(line);
}

// ============================================================ AI cue pass
const ai = {
  enabled: true,
  pending: [],
  timer: null,
  busy: false,
  backoffUntil: 0,

  queue(line) {
    if (!this.enabled) return;
    this.pending.push(line.id);
    if (this.pending.length >= 4) this.flush();
    else if (!this.timer) this.timer = setTimeout(() => this.flush(), 8000);
  },

  async flush() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.busy || !this.enabled || this.pending.length === 0) return;
    if (Date.now() < this.backoffUntil) { this.timer = setTimeout(() => this.flush(), this.backoffUntil - Date.now()); return; }
    const ids = this.pending.splice(0, 10);
    const batch = ids.map(lineById).filter((l) => l && l.status === "ok");
    if (batch.length === 0) return;
    const firstIndex = lesson.lines.indexOf(batch[0]);
    const context = lesson.lines.slice(Math.max(0, firstIndex - 3), firstIndex).filter((l) => l.status === "ok").map((l) => l.text);
    this.busy = true;
    try {
      // Models copy short ids ("L1") reliably; random ids sometimes come back mangled.
      const { ok, status, data } = await postJson("/api/cues", {
        lines: batch.map((l, i) => ({ id: `L${i + 1}`, text: l.text })), context, today: todayIso(), lang: settings.lang,
      });
      if (status === 429) { this.backoffUntil = Date.now() + Math.min(60, (Number(data.retryAfter) || 20) + 1) * 1000; this.pending.unshift(...ids); return; }
      if (!ok) return;
      const mapped = (data.lines || []).map((l) => ({ ...l, id: batch[Number(String(l.id).slice(1)) - 1]?.id })).filter((l) => l.id);
      this.apply(batch, { ...data, lines: mapped });
    } catch { /* offline: rule-based cues stay */ } finally {
      this.busy = false;
      if (this.pending.length) this.timer = setTimeout(() => this.flush(), 1500);
    }
  },

  apply(batch, data) {
    const byId = new Map((data.lines || []).map((l) => [l.id, l]));
    for (const line of batch) {
      const result = byId.get(line.id);
      if (!result) continue; // no verdict for this line: keep the instant rule-based cues
      // Rules had zero false alarms on our labelled lessons, so the AI may ADD cues but never remove
      // a rule cue (in testing it sometimes dropped correct ones). Name matching stays on-device.
      const ruleCues = [...(line.cues.includes("name") ? ["name"] : []), ...detectCues(line.text)];
      line.cues = [...new Set([...ruleCues, ...result.cues])];
      line.ai = true;
      if (result.cues.includes("task")) upsertTaskFromLine(line, result.task);
      else if (!line.cues.includes("task")) removeTaskForLine(line.id);
      renderLine(line);
    }
    if (data.topic) lesson.topic = data.topic;
    renderRail();
    renderTasksBadge();
    saveLesson();
  },
};

// ============================================================ "It's you!" alert
function nameAlert(line) {
  const index = lesson.lines.indexOf(line);
  const before = lesson.lines.slice(0, index).reverse().find((l) => l.status === "ok");
  el.alertContext.textContent = before ? before.text : "";
  el.alertContext.hidden = !before;
  el.alertLine.textContent = line.text;
  if (!el.alertDialog.open) el.alertDialog.showModal();
  document.body.classList.remove("flashing");
  void document.body.offsetWidth; // restart the animation
  document.body.classList.add("flashing");
  setTimeout(() => document.body.classList.remove("flashing"), 2600);
  if (settings.vibrate) navigator.vibrate?.([400, 150, 400, 150, 700]);
  announce(`${t("alert.title")} ${line.text}`);
}

// ============================================================ recap ("I'm lost" / after Tired)
let lastRecapArgs = null;

async function showRecap(mode, lines) {
  lastRecapArgs = [mode, lines];
  el.recapTitle.textContent = t(mode === "tired" ? "recap.tiredTitle" : "recap.lostTitle");
  if (!el.recapDialog.open) el.recapDialog.showModal();
  if (lines.length === 0) { el.recapBody.replaceChildren(h("p", { class: "muted" }, t("recap.nothing"))); return; }

  const rawFallback = () => [
    h("p", { class: "muted" }, t("recap.noAi")),
    h("ul", { class: "raw-lines" }, lines.slice(-6).map((l) => h("li", {}, l.text))),
  ];
  if (!ai.enabled) { el.recapBody.replaceChildren(...rawFallback()); return; }

  el.recapBody.replaceChildren(h("p", { class: "loading" }, t("recap.loading")));
  try {
    const { ok, data } = await postJson("/api/recap", { lines: lines.map((l) => l.text), mode, outLang: settings.outLang });
    if (!ok) {
      if (!ai.enabled) { el.recapBody.replaceChildren(...rawFallback()); return; }
      throw new Error(data.error);
    }
    el.recapBody.replaceChildren(
      ...data.recap.map((s) => h("p", { class: "recap-text" }, s)),
      data.now ? h("div", { class: "recap-now" }, h("strong", {}, `${t("recap.now")}: `), data.now) : null,
      data.cues?.length ? h("div", { class: "recap-cues" }, h("strong", {}, t("recap.dontMiss")), h("ul", {}, data.cues.map((c) => h("li", {}, c)))) : null,
    );
  } catch {
    el.recapBody.replaceChildren(
      h("p", { class: "error-text" }, t("recap.failed")),
      h("button", { class: "secondary", onclick: () => showRecap(...lastRecapArgs) }, t("btn.retry")),
      ...rawFallback().slice(1),
    );
  }
}

function lostLines() {
  const ok = okLines();
  const cutoff = Date.now() - 150_000;
  const recent = ok.filter((l) => l.at >= cutoff);
  return recent.length >= 4 ? recent : ok.slice(-8);
}

// ============================================================ Tired mode
let tiredSince = null;

function toggleTired(on) {
  const enable = on ?? !document.body.classList.contains("tired");
  document.body.classList.toggle("tired", enable);
  el.tiredBtn.setAttribute("aria-pressed", String(enable));
  el.tiredLabel.textContent = t(enable ? "btn.tiredOn" : "btn.tired");
  el.tiredView.hidden = !enable;
  el.jumpBtn.hidden = true;
  if (enable) {
    tiredSince = Date.now();
    renderTired();
  } else {
    const since = tiredSince;
    tiredSince = null;
    followLive = true;
    scrollToLive();
    const missed = since ? okLines().filter((l) => l.at >= since) : [];
    // Recap if a fair amount was missed, or anything important happened meanwhile.
    if (missed.length >= 3 || missed.some((l) => l.cues?.length)) showRecap("tired", missed);
  }
}

function renderTired() {
  if (!tiredSince) return;
  const events = cueEvents().filter((e) => e.line.at >= tiredSince).reverse();
  el.tiredList.replaceChildren(...events.map(({ line, cue }) => h("li", { class: `tired-item cue-${cue}` },
    h("span", { class: "tired-cue" }, icon(cue, 18), t(`cue.${cue}`), h("span", { class: "when" }, `(${ago(line.at)})`)),
    h("span", { class: "tired-text" }, line.text))));
  el.tiredNone.hidden = events.length > 0;
}

// ============================================================ lesson notes
function packLabels() {
  return {
    title: t("pack.title"), summary: t("pack.summary"), glossary: t("pack.glossary"), quiz: t("pack.quiz"),
    tasks: t("pack.tasks"), transcript: t("pack.transcript"),
  };
}

function renderQuiz(quiz) {
  const choices = new Array(quiz.length).fill(null);
  const score = h("p", { class: "quiz-score", hidden: true });
  const list = h("ol", { class: "quiz" }, quiz.map((q, qi) => h("li", { class: "quiz-q" },
    h("p", { class: "q" }, q.q),
    h("div", { class: "options", role: "radiogroup" }, q.options.map((o, oi) => h("label", { class: "option" },
      h("input", { type: "radio", name: `q${qi}`, value: oi, onchange: () => { choices[qi] = oi; } }),
      h("span", {}, o)))),
    h("p", { class: "why", hidden: true }, q.why))));
  const check = h("button", { class: "secondary", onclick: () => {
    let right = 0;
    list.querySelectorAll(".quiz-q").forEach((node, qi) => {
      node.querySelectorAll(".option").forEach((opt, oi) => {
        opt.classList.toggle("correct", oi === quiz[qi].answer);
        opt.classList.toggle("wrong", choices[qi] === oi && oi !== quiz[qi].answer);
      });
      node.querySelector(".why").hidden = !quiz[qi].why;
      if (choices[qi] === quiz[qi].answer) right++;
    });
    score.hidden = false;
    score.textContent = t("pack.score", { n: right, total: quiz.length });
    announce(score.textContent);
  } }, t("btn.checkAnswers"));
  return [list, check, score];
}

function renderPack(target, opts = {}) {
  const { pack } = target;
  const lines = target.lines.filter((l) => l.status === "ok");
  const parts = [];
  if (opts.state === "loading") parts.push(h("p", { class: "loading" }, t("pack.loading")));
  if (opts.state === "noAi") parts.push(h("p", { class: "muted" }, t("pack.noAi")));
  if (opts.state === "tooShort") parts.push(h("p", { class: "muted" }, t("pack.tooShort")));
  if (opts.state === "failed") {
    parts.push(h("p", { class: "error-text" }, t("pack.failed")),
      h("button", { class: "secondary", onclick: () => generatePack(target) }, t("btn.retry")));
  }
  if (pack) {
    if (pack.title) parts.push(h("h3", { class: "pack-title" }, pack.title));
    if (pack.summary?.length) parts.push(h("h4", {}, t("pack.summary")), h("ul", { class: "summary" }, pack.summary.map((s) => h("li", {}, s))));
    const tasks = target.tasks?.length ? target.tasks : pack.tasks || [];
    if (tasks.length) parts.push(h("h4", {}, t("pack.tasks")), h("ul", { class: "summary" }, tasks.map((tk) => h("li", {}, tk.title, tk.due ? ` — ${formatDue(tk.due)}` : ""))));
    if (pack.glossary?.length) parts.push(h("h4", {}, t("pack.glossary")), h("dl", { class: "glossary" }, pack.glossary.flatMap((g) => [h("dt", {}, g.term), h("dd", {}, g.meaning)])));
    if (pack.quiz?.length) parts.push(h("h4", {}, t("pack.quiz")), ...renderQuiz(pack.quiz));
  }
  parts.push(h("details", { class: "transcript" },
    h("summary", {}, `${t("pack.transcript")} (${t("history.lines", { n: lines.length })})`),
    h("ol", {}, lines.map((l) => h("li", {}, l.text)))));
  const actions = h("div", { class: "pack-actions" },
    h("button", { class: "secondary", onclick: () => {
      const date = new Date(target.startedAt).toISOString().slice(0, 10);
      download(`classcue-${date}.md`, buildNotesMarkdown(target, packLabels(), getLanguage()), "text/markdown");
    } }, t("btn.download")));
  if (target === lesson) actions.append(h("button", { class: "primary-btn", onclick: () => { el.packDialog.close(); startNewLesson(); } }, t("btn.newLesson")));
  parts.push(actions);
  el.packBody.replaceChildren(...parts);
}

async function generatePack(target) {
  const lines = target.lines.filter((l) => l.status === "ok");
  if (lines.length < 3) { renderPack(target, { state: "tooShort" }); return; }
  if (!ai.enabled) { renderPack(target, { state: "noAi" }); return; }
  renderPack(target, { state: "loading" });
  try {
    const { ok, data } = await postJson("/api/studypack", { lines: lines.map((l) => l.text), outLang: settings.outLang, today: todayIso() });
    if (!ok) { renderPack(target, { state: ai.enabled ? "failed" : "noAi" }); return; }
    target.pack = data;
    // Add homework the notes found that live cues missed.
    target.tasks = target.tasks || [];
    for (const task of data.tasks || []) {
      const known = target.tasks.some((tk) => tk.title.toLowerCase() === task.title.toLowerCase() || (tk.due && tk.due === task.due));
      if (!known) target.tasks.push({ id: uid(), title: task.title, due: task.due, done: false, ai: true });
    }
    if (target === lesson) { saveLesson(); renderTasksBadge(); } else saveHistoryItem(target);
    renderPack(target);
  } catch {
    renderPack(target, { state: "failed" });
  }
}

async function endLesson() {
  if (!okLines().length) return;
  if (!confirm(t("confirm.end"))) return;
  if (running) await stop();
  if (document.body.classList.contains("tired")) toggleTired(false);
  lesson.endedAt = Date.now();
  saveLesson();
  el.packDialog.showModal();
  await generatePack(lesson);
  archiveLesson(lesson);
}

// ============================================================ history
function saveHistoryItem(item) {
  const history = storage.get(HISTORY_KEY, []);
  const i = history.findIndex((x) => x.id === item.id);
  if (i >= 0) history[i] = item;
  storage.set(HISTORY_KEY, history);
}

function renderHistory() {
  const history = storage.get(HISTORY_KEY, []);
  el.historyList.replaceChildren(...history.map((item) => {
    const date = new Date(item.startedAt).toLocaleString(getLanguage(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const title = item.pack?.title || item.topic || item.lines[0]?.text || "—";
    return h("li", {}, h("button", { class: "history-item", onclick: () => {
      el.historyDialog.close();
      el.packDialog.showModal();
      if (item.pack) renderPack(item); else generatePack(item);
    } }, h("span", { class: "history-title" }, title), h("span", { class: "history-meta" }, `${date} · ${t("history.lines", { n: item.lines.length })}`)));
  }));
  el.historyEmpty.hidden = history.length > 0;
}

// ============================================================ engines + start/stop
let running = false; // false | "mic" | "demo"
let engine = null;
let wakeLock = null;
let demoTimer = null;

const engineCallbacks = {
  onSpeech: (active) => el.meterDot.classList.toggle("speaking", active),
  onPending: () => addPendingLine(),
  onInterim: (line, text) => setInterim(line, text),
  onText: (line, text, endedAt) => finishLine(line, text, endedAt),
  onFail: (line, reason) => failLine(line, reason),
  onStatus: (key, vars, kind) => setStatus(key, vars, kind),
  onEnded: () => { if (running === "mic") stop(); },
};
const engineOptions = () => ({ lang: settings.lang, name: settings.name, terms: settings.terms, source: settings.source });

async function keepScreenOn() {
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch { /* not critical */ }
}

async function start() {
  el.startBtn.disabled = true;
  setStatus("status.starting");
  try {
    // The browser's own recogniser only hears the microphone, so a tab's sound always goes to Whisper.
    engine = settings.engine === "browser" && settings.source !== "tab" && BrowserEngine.available()
      ? new BrowserEngine(engineCallbacks, engineOptions)
      : new WhisperEngine(engineCallbacks, engineOptions);
    await engine.start();
    running = "mic";
    if (statusKey !== "status.browserEngine") setStatus("status.listening", {}, "live");
    keepScreenOn();
  } catch (err) {
    console.error(err);
    const tab = settings.source === "tab";
    const key = err?.code === "noVad" ? "status.noVad"
      : err?.code === "noTabAudio" ? "status.noTabAudio"
      : err?.code === "tabUnsupported" ? "status.tabUnsupported"
      : err && (err.name === "NotAllowedError" || err.name === "SecurityError") ? (tab ? "status.tabCancelled" : "status.denied")
      : tab ? "status.tabFailed" : "status.micFailed";
    setStatus(key, {}, "error");
    engine = null;
  } finally {
    el.startBtn.disabled = false;
    updateButtons();
  }
}

async function stop() {
  if (running === "demo") { clearTimeout(demoTimer); demoTimer = null; }
  const wasRunning = running;
  running = false;
  if (wasRunning === "mic") await engine?.stop();
  engine = null;
  el.meterDot.classList.remove("speaking");
  setStatus("status.stopped");
  try { await wakeLock?.release(); } catch { /* ignore */ }
  wakeLock = null;
  updateButtons();
}

function startDemo() {
  if (okLines().length) startNewLesson();
  const lines = sampleLines(settings.ui === "ru" ? "ru" : "en", settings.name);
  running = "demo";
  setStatus("status.demo", {}, "live");
  updateButtons();
  let i = 0;
  const next = () => {
    if (running !== "demo") return;
    if (i >= lines.length) { stop(); return; }
    const text = lines[i++];
    el.meterDot.classList.add("speaking");
    const line = addPendingLine();
    demoTimer = setTimeout(() => {
      el.meterDot.classList.remove("speaking");
      finishLine(line, text, null);
      demoTimer = setTimeout(next, 1800 + Math.min(2600, text.length * 25));
    }, 900);
  };
  next();
}

function updateButtons() {
  el.startBtn.replaceChildren(icon(running ? "stop" : "mic", 24), h("span", {}, t(running ? "btn.stop" : "btn.start")));
  el.startBtn.classList.toggle("stop", Boolean(running));
  document.body.classList.toggle("is-listening", Boolean(running));
  const hasLines = okLines().length > 0;
  el.lostBtn.disabled = !hasLines;
  el.tiredBtn.disabled = !hasLines && !running;
  el.endBtn.disabled = !hasLines;
}

// ============================================================ render all + init
function renderAll() {
  renderLines();
  renderRail();
  renderTasksBadge();
  updateButtons();
  el.tiredLabel.textContent = t(document.body.classList.contains("tired") ? "btn.tiredOn" : "btn.tired");
  if (statusKey) el.status.textContent = t(statusKey);
}

function initSource() {
  const tabOk = WhisperEngine.canCaptureTab();
  if (!tabOk && settings.source === "tab") settings.source = "mic";
  el.sourceGroup.hidden = !tabOk; // phones and Firefox can't share a tab's sound
  const sync = () => {
    for (const input of el.sourceGroup.querySelectorAll("input")) input.checked = input.value === settings.source;
    document.body.classList.toggle("source-tab", settings.source === "tab");
  };
  for (const input of el.sourceGroup.querySelectorAll("input")) {
    input.addEventListener("change", async () => {
      if (running === "mic") await stop(); // switching source restarts listening
      settings.source = input.value;
      storage.set(SETTINGS_KEY, settings);
      sync();
    });
  }
  sync();
}

function initExtras() {
  initSource();
  // Text size buttons on the main screen.
  const setSize = (delta) => {
    settings.size = Math.max(18, Math.min(64, Number(settings.size) + delta));
    el.sizeInput.value = settings.size;
    storage.set(SETTINGS_KEY, settings);
    applySettings();
  };
  el.sizeDown.addEventListener("click", () => setSize(-4));
  el.sizeUp.addEventListener("click", () => setSize(4));
  // The welcome screen's name box is the same setting as in Settings.
  el.welcomeName.value = settings.name;
  el.welcomeName.addEventListener("input", () => {
    settings.name = el.welcomeName.value;
    el.nameInput.value = settings.name;
    storage.set(SETTINGS_KEY, settings);
    applySettings();
  });
  el.nameInput.addEventListener("input", () => { el.welcomeName.value = el.nameInput.value; });
  const openHelp = () => el.helpDialog.showModal();
  el.helpBtn.addEventListener("click", openHelp);
  el.welcomeHelp.addEventListener("click", openHelp);
}

function init() {
  hydrateIcons();
  setLanguage(settings.ui);
  initSettings();
  applySettings();
  initScrolling();
  initTasks();
  initExtras();

  el.startBtn.addEventListener("click", () => (running ? stop() : start()));
  el.sampleBtn.addEventListener("click", startDemo);
  el.lostBtn.addEventListener("click", () => showRecap("lost", lostLines()));
  el.tiredBtn.addEventListener("click", () => toggleTired());
  el.endBtn.addEventListener("click", endLesson);
  el.historyBtn.addEventListener("click", () => { renderHistory(); el.historyDialog.showModal(); });

  // Close sheets by tapping the dimmed backdrop.
  for (const dialog of document.querySelectorAll("dialog.sheet")) {
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }

  document.addEventListener("visibilitychange", () => {
    if (running && document.visibilityState === "visible" && (!wakeLock || wakeLock.released)) keepScreenOn();
  });
  setInterval(renderRail, 5000);

  renderAll();

  fetch("/api/transcribe").then((r) => r.json()).then((d) => {
    if (!d.configured) { ai.enabled = false; setStatus("status.noKey", {}, "error"); }
  }).catch(() => { /* offline or static preview */ });
}

init();
