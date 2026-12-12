import test from "node:test";
import assert from "node:assert/strict";
import { detectCues, phoneticKey, nameKeys, mentionsName, parseDue } from "../public/lib/cues.js";
import { buildIcs } from "../public/lib/ics.js";

test("detects questions, tasks, key points and definitions in English", () => {
  assert.deepEqual(detectCues("What does chlorophyll do?"), ["question"]);
  assert.deepEqual(detectCues("For homework, read chapter five."), ["task"]);
  assert.deepEqual(detectCues("This will be on the test, so write this down."), ["key"]);
  assert.deepEqual(detectCues("This process is called osmosis."), ["definition"]);
  assert.deepEqual(detectCues("Open your books."), []);
});

test("detects the same cues in Russian", () => {
  assert.deepEqual(detectCues("Кто может объяснить, что такое фотосинтез"), ["question"]);
  assert.deepEqual(detectCues("Домашнее задание: параграф пять к пятнице."), ["task"]);
  assert.deepEqual(detectCues("Запомните, это будет на контрольной."), ["key"]);
  assert.deepEqual(detectCues("Этот процесс называется осмос."), ["definition"]);
  assert.deepEqual(detectCues("Откройте учебники."), []);
});

test("a line can carry several cues", () => {
  assert.deepEqual(detectCues("Homework is important: the essay is due on Friday?"), ["question", "task", "key"]);
});

test("phonetic keys make Cyrillic and Latin spellings meet", () => {
  assert.equal(phoneticKey("Даниял"), phoneticKey("Daniyal"));
  assert.equal(phoneticKey("Айгерим"), phoneticKey("Aigerim"));
  assert.equal(phoneticKey("Мухаммед"), phoneticKey("Muhammed"));
  assert.equal(phoneticKey("Нұрсұлтан"), phoneticKey("Nursultan"));
});

test("name matching handles spelling slips and Russian case endings", () => {
  const keys = nameKeys("Daniyal, Даник");
  assert.equal(mentionsName("Даниял, ответь на вопрос", keys), true);
  assert.equal(mentionsName("Daniyal, can you answer?", keys), true);
  assert.equal(mentionsName("Danial, what do you think?", keys), true);
  assert.equal(mentionsName("Спросим Даниялу", keys), true);
  assert.equal(mentionsName("Даник, к доске", keys), true);
  // Whisper often writes "Daniyal" as "Daniel"; for this use case a rare false alarm
  // is far cheaper than missing your name, so near-spellings are accepted on purpose.
  assert.equal(mentionsName("Daniel, your turn", keys), true);
  assert.equal(mentionsName("Daria, your turn", keys), false);
  assert.equal(mentionsName("Dinara, your turn", keys), false);
  assert.equal(mentionsName("Open the window please", keys), false);
  assert.equal(mentionsName("anything", []), false);
});

test("short names need an exact match to avoid false alarms", () => {
  const keys = nameKeys("Ali");
  assert.equal(mentionsName("Ali, come here", keys), true);
  assert.equal(mentionsName("Али, иди к доске", keys), true);
  assert.equal(mentionsName("all of you", keys), false);
});

test("parseDue understands weekdays, tomorrow and next week", () => {
  const thu = new Date(2026, 11, 10); // Thursday 10 Dec 2026
  assert.equal(parseDue("Hand it in by Friday", thu), "2026-12-11");
  assert.equal(parseDue("к понедельнику", thu), "2026-12-14");
  assert.equal(parseDue("due on Thursday", thu), "2026-12-17");
  assert.equal(parseDue("до завтра", thu), "2026-12-11");
  assert.equal(parseDue("послезавтра", thu), "2026-12-12");
  assert.equal(parseDue("for next week", thu), "2026-12-17");
  assert.equal(parseDue("read chapter five", thu), null);
});

test("buildIcs creates valid all-day events and skips undated tasks", () => {
  const ics = buildIcs([
    { id: "a", title: "Essay; 500 words, about osmosis", due: "2026-12-11", source: "Essay by Friday" },
    { id: "b", title: "No date", due: null },
  ], new Date(Date.UTC(2026, 11, 10, 8, 0, 0)));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261211\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20261212\r\n/);
  assert.match(ics, /SUMMARY:Essay\\; 500 words\\, about osmosis/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});

test("buildIcs rolls DTEND over month and year ends", () => {
  const ics = buildIcs([{ id: "x", title: "Test", due: "2026-12-31" }]);
  assert.match(ics, /DTEND;VALUE=DATE:20270101/);
});

test("resolveDue trusts the teacher's weekday over a wrong AI date", async () => {
  const { resolveDue } = await import("../public/lib/cues.js");
  const fri = new Date(2026, 11, 11); // Friday 11 Dec 2026 — the real bug report
  const line = "Короче делаем домашечку, домашнее задание на вторник, ко второму уроку алгебра задания 2 и 10.";
  assert.equal(resolveDue(line, "2026-12-13", fri), "2026-12-15");
  assert.equal(resolveDue("Сдайте, когда будет готово", "2026-12-20", fri), "2026-12-20"); // no day in words → AI date
  assert.equal(resolveDue("whenever", "not a date", fri), null);
});

test("calendarHint lists real weekdays", async () => {
  const { calendarHint } = await import("../api/_lib/shared.js");
  const hint = calendarHint("2026-12-11", 5);
  assert.match(hint, /Friday 2026-12-11 \(today\), Saturday 2026-12-12, Sunday 2026-12-13, Monday 2026-12-14, Tuesday 2026-12-15/);
});

test("colloquial Russian homework phrases are caught", () => {
  assert.deepEqual(detectCues("Домашка будет задана на среду"), ["task"]);
  assert.deepEqual(detectCues("Домашка задана в среду сделать упражнение 5"), ["task"]);
  assert.deepEqual(detectCues("Записывайте дз: номер 12"), ["task"]);
  assert.deepEqual(detectCues("Упражнение задано на пятницу"), ["task"]);
  assert.deepEqual(detectCues("Подзаголовок на доске"), []); // "дз" inside a word is not homework
});
