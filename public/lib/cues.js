// Instant, on-device cue detection. Runs on every caption line with zero latency and
// zero API cost; the AI pass (/api/cues) later confirms and enriches these.
// Pure module: no DOM, unit-tested in test/cues.test.mjs.

export const CUE_TYPES = ["name", "question", "task", "key", "definition"];

// JS \b only understands ASCII letters, so Russian patterns use explicit stems instead.
const RULES = {
  question: [
    /\?\s*["»”]?\s*$/,
    /\b(any questions|who can (tell|explain|answer)|can anyone|does anyone|who knows|what do you think)\b/i,
    /(кто (может|знает|скажет|ответит)|есть вопросы|как вы думаете|кто хочет ответить)/i,
  ],
  task: [
    /\b(homework|home ?work|assignment|for next (class|lesson|time|week|monday|tuesday|wednesday|thursday|friday)|hand (it )?in|turn (it )?in|submit|due (on|by|tomorrow|next)|deadline|essay by|read (chapter|pages?|paragraph))\b/i,
    /(домашн|домашк|(^|[^\p{L}])дз([^\p{L}]|$)|задани[ея] на дом|на дом задан|задан[аоы]? (на|к|до) (понедельник|вторник|сред|четверг|пятниц|суббот|завтра)|к следующему (уроку|занятию|разу|понедельнику|вторнику|четвергу)|к (понедельнику|вторнику|среде|четвергу|пятнице|субботе)|сдать до|сдайте|дедлайн|прочитайте (параграф|главу|страниц)|выучите)/iu,
  ],
  key: [
    /\b(on the (test|exam|quiz|final)|in the (test|exam)|will be tested|important|remember (this|that)|write (this|that) down|key (point|idea)|don'?t forget|make sure you|pay attention)\b/i,
    /(на (экзамене|контрольной|тесте|зачёте|зачете|сор|соч)|будет на|важно|запомните|запишите|обратите внимание|не забудьте|ключев|это нужно знать)/i,
  ],
  definition: [
    /\b(is called|are called|is (the|a) process|is defined as|is known as|means that|stands for|definition of|we call (it|this|that))\b/i,
    /(называется|называются|это когда|означает|определение|мы называем|по определению|это процесс)/i,
  ],
};

/** Rule-based cue types for one caption line (without the name cue). */
export function detectCues(text) {
  const t = String(text || "");
  const found = [];
  for (const type of ["question", "task", "key", "definition"]) {
    if (RULES[type].some((re) => re.test(t))) found.push(type);
  }
  return found;
}

// ---------- name matching ----------

const CYR = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "i", к: "k", л: "l",
  м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh",
  щ: "sch", ъ: "", ы: "i", ь: "", э: "e", ю: "iu", я: "ia",
  // Kazakh
  ә: "a", ғ: "g", қ: "k", ң: "n", ө: "o", ұ: "u", ү: "u", һ: "h", і: "i",
};

/**
 * Reduce a word to a rough phonetic Latin key so that "Даниял", "Daniyal" and "Danial"
 * all compare equal: transliterate, then smooth spelling variants.
 */
export function phoneticKey(word) {
  let s = String(word || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  s = [...s].map((ch) => (ch in CYR ? CYR[ch] : ch)).join("");
  s = s.replace(/[^a-z]/g, "");
  s = s
    .replace(/kh/g, "h").replace(/q/g, "k").replace(/w/g, "v").replace(/ph/g, "f")
    .replace(/j/g, "zh").replace(/x/g, "ks").replace(/c(?!h)/g, "k")
    .replace(/y/g, "i").replace(/ii+/g, "i").replace(/ia/g, "ia").replace(/iu/g, "iu")
    .replace(/(.)\1+/g, "$1");
  return s;
}

function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** "Daniyal, Даник" → list of phonetic keys (ignores very short fragments). */
export function nameKeys(nameSetting) {
  return String(nameSetting || "")
    .split(/[,;/]+/)
    .flatMap((part) => part.trim().split(/\s+/))
    .map(phoneticKey)
    .filter((k) => k.length >= 3);
}

/**
 * Does the text contain one of the student's names?
 * Allows one spelling slip for longer names and Russian case endings
 * ("Даниялу", "Даниялом", "Danial").
 */
export function mentionsName(text, keys) {
  if (!keys || keys.length === 0) return false;
  const words = String(text || "").split(/[^\p{L}]+/u).filter(Boolean);
  for (const w of words) {
    const k = phoneticKey(w);
    if (k.length < 3) continue;
    for (const key of keys) {
      if (k === key) return true;
      const tolerance = key.length >= 5 ? 1 : 0;
      if (tolerance && editDistance(k, key, tolerance) <= tolerance) return true;
      // Case endings: the word starts with the name and adds at most 3 letters.
      if (key.length >= 4 && k.startsWith(key) && k.length - key.length <= 3) return true;
    }
  }
  return false;
}

// ---------- due dates ----------

const WEEKDAYS = [
  [/\b(sunday)\b|воскресень/i, 0],
  [/\b(monday)\b|понедельник/i, 1],
  [/\b(tuesday)\b|вторник/i, 2],
  [/\b(wednesday)\b|сред[уы]/i, 3],
  [/\b(thursday)\b|четверг/i, 4],
  [/\b(friday)\b|пятниц/i, 5],
  [/\b(saturday)\b|суббот/i, 6],
];

function isoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Best-effort due date from phrases like "by Friday", "к среде", "tomorrow", "next week". */
export function parseDue(text, now = new Date()) {
  const t = String(text || "");
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (/\b(day after tomorrow)\b|послезавтра/i.test(t)) { base.setDate(base.getDate() + 2); return isoDate(base); }
  if (/\btomorrow\b|завтра/i.test(t)) { base.setDate(base.getDate() + 1); return isoDate(base); }
  for (const [re, dow] of WEEKDAYS) {
    if (re.test(t)) {
      let diff = (dow - base.getDay() + 7) % 7;
      if (diff === 0) diff = 7; // "by Friday" said on a Friday means next Friday
      base.setDate(base.getDate() + diff);
      return isoDate(base);
    }
  }
  if (/\bnext (week|lesson|class)\b|на следующей неделе|к следующему (уроку|занятию)/i.test(t)) {
    base.setDate(base.getDate() + 7);
    return isoDate(base);
  }
  return null;
}

/**
 * Pick the due date for a task. Weekday arithmetic is where language models slip
 * ("на вторник" said on a Friday came back as Sunday), so when the teacher's own words
 * contain a day we can compute, that wins; the AI date is used only otherwise.
 */
export function resolveDue(text, aiDue, now = new Date()) {
  return parseDue(text, now) || (typeof aiDue === "string" && /^\d{4}-\d{2}-\d{2}$/.test(aiDue) ? aiDue : null);
}
