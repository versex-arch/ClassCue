// A short scripted biology lesson. Lets anyone (including judges) see every feature
// without a microphone or a classroom. "{name}" is replaced with the student's name.

export const SAMPLE_LESSON = {
  en: [
    "Good morning, everyone. Please open your books at page forty-two.",
    "Today we're talking about photosynthesis, how plants make their own food.",
    "Photosynthesis is the process plants use to turn light, water and carbon dioxide into sugar.",
    "It happens inside tiny parts of the leaf cell called chloroplasts.",
    "The green pigment inside them is called chlorophyll. It absorbs light.",
    "So, who can tell me what gas plants release during photosynthesis?",
    "Right, oxygen. That's why forests matter so much for the air we breathe.",
    "This is important: the photosynthesis equation will be on Friday's test, so write it down.",
    "Six carbon dioxide plus six water gives glucose plus six oxygen.",
    "{name}, can you tell us where the energy for this reaction comes from?",
    "Exactly, from sunlight. Good job.",
    "Plants store the extra glucose as starch, mostly in roots and seeds.",
    "For homework, read paragraph five and answer questions one to four by Monday.",
    "Any questions before we move on to respiration?",
  ],
  ru: [
    "Доброе утро, ребята. Откройте учебники на странице сорок два.",
    "Сегодня говорим о фотосинтезе: как растения сами делают себе пищу.",
    "Фотосинтез — это процесс, в котором растения превращают свет, воду и углекислый газ в сахар.",
    "Он идёт в маленьких частях клетки листа, которые называются хлоропласты.",
    "Зелёный пигмент внутри них называется хлорофилл. Он поглощает свет.",
    "Итак, кто может сказать, какой газ растения выделяют при фотосинтезе?",
    "Верно, кислород. Поэтому леса так важны для воздуха, которым мы дышим.",
    "Запомните: уравнение фотосинтеза будет на контрольной в пятницу, запишите его.",
    "Шесть молекул углекислого газа плюс шесть воды дают глюкозу и шесть молекул кислорода.",
    "{name}, скажи, откуда берётся энергия для этой реакции?",
    "Правильно, от солнечного света. Молодец.",
    "Лишнюю глюкозу растения запасают в виде крахмала, в основном в корнях и семенах.",
    "Домашнее задание: прочитать параграф пять и ответить на вопросы с первого по четвёртый к понедельнику.",
    "Есть вопросы, прежде чем перейдём к дыханию?",
  ],
};

export function sampleLines(lang, name) {
  const lines = SAMPLE_LESSON[lang] || SAMPLE_LESSON.en;
  const first = String(name || "").split(/[,;]/)[0].trim() || (lang === "ru" ? "Алия" : "Alex");
  return lines.map((l) => l.replace("{name}", first));
}
