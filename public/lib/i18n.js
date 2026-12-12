// Interface text in English and Russian, written in plain words.
// Static text uses data-i18n="key" (plus data-i18n-aria / -title / -placeholder);
// dynamic text calls t("key", {vars}).

const STRINGS = {
  en: {
    "a11y.skip": "Skip to captions",
    "a11y.smaller": "Smaller text",
    "a11y.bigger": "Bigger text",

    "nav.homework": "Homework",
    "nav.lessons": "Lessons",
    "nav.help": "Help",
    "nav.settings": "Settings",

    "status.ready": "Not listening",
    "status.starting": "Turning on the microphone…",
    "status.listening": "Listening",
    "status.stopped": "Paused",
    "status.demo": "Playing a sample lesson",
    "status.noVad": "The speech detector didn't load. Check the internet connection and reload the page.",
    "status.denied": "ClassCue can't use the microphone. Allow it in the browser's site settings.",
    "status.micFailed": "The microphone didn't start. Check that no other app is using it.",
    "status.noKey": "The server isn't set up yet: GROQ_API_KEY is missing (see README).",
    "status.busy": "Too many requests. Trying again in {s} s",
    "status.offline": "No internet connection",
    "status.browserEngine": "Listening (browser recognition)",
    "status.tryBrowser": "Captions keep failing. Try Settings → Speech recognition → Browser.",

    "btn.start": "Start listening",
    "btn.stop": "Pause",
    "btn.lost": "I'm lost",
    "btn.tired": "Rest eyes",
    "btn.tiredOn": "I'm back",
    "btn.end": "End lesson",
    "btn.sample": "Try a sample lesson first",
    "btn.close": "Close",
    "btn.gotIt": "Got it",
    "btn.backToLive": "Back to live captions",
    "btn.exportIcs": "Add to my calendar",
    "btn.download": "Download notes",
    "btn.newLesson": "Start a new lesson",
    "btn.retry": "Try again",
    "btn.checkAnswers": "Check my answers",
    "hint.lost": "What did I miss?",
    "hint.tired": "Key moments only",
    "hint.end": "Notes and quiz",

    "welcome.title": "Follow the lesson without missing what matters.",
    "welcome.lead": "ClassCue writes down what the teacher says and marks questions, homework, important points and your name.",
    "welcome.step1": "Write your name, so you know when the teacher calls you.",
    "welcome.namePlaceholder": "Your name",
    "welcome.step2": "Put your phone close to the teacher, about one or two metres away.",
    "welcome.step3": "Press <strong>Start listening</strong> at the bottom of the screen.",
    "welcome.how": "How does it work?",

    "rail.title": "Recent moments",
    "rail.label": "Recent moments",
    "rail.empty": "Questions, homework and important points will show up here.",
    "rail.topic": "Topic: {topic}",

    "cue.name": "Your name",
    "cue.question": "Question",
    "cue.task": "Homework",
    "cue.key": "Important",
    "cue.definition": "Definition",

    "ago.now": "just now",
    "ago.s": "{n} s ago",
    "ago.m": "{n} min ago",

    "alert.title": "It's you!",
    "alert.subtitle": "The teacher just said your name:",

    "recap.lostTitle": "What you missed",
    "recap.tiredTitle": "While you rested",
    "recap.loading": "Writing a short recap…",
    "recap.now": "Right now",
    "recap.dontMiss": "Don't miss",
    "recap.noAi": "Recaps need the server's API key. Here are the last captions instead:",
    "recap.failed": "The recap didn't work this time.",
    "recap.nothing": "Nothing to recap yet.",

    "tired.title": "Resting your eyes",
    "tired.body": "Captions keep running in the background. Only the important moments show here, and your phone will still flash if your name is said.",
    "tired.none": "Nothing important yet.",

    "tasks.title": "Homework and deadlines",
    "tasks.empty": "When the teacher gives homework or a deadline, it appears here by itself.",
    "tasks.noDate": "No date given",
    "tasks.due": "Due {date}",
    "tasks.icsNone": "None of these tasks has a date yet, so there is nothing to add to a calendar.",

    "pack.title": "Lesson notes",
    "pack.loading": "Writing your notes. This takes a few seconds…",
    "pack.summary": "In short",
    "pack.glossary": "New words",
    "pack.quiz": "Check yourself",
    "pack.tasks": "Homework",
    "pack.transcript": "Everything the teacher said",
    "pack.score": "{n} of {total} correct",
    "pack.noAi": "Notes need the server's API key. The full text of the lesson is saved below.",
    "pack.failed": "The notes didn't work this time.",
    "pack.tooShort": "This lesson is too short for notes.",

    "history.title": "Past lessons",
    "history.empty": "Lessons you finish are saved here, only on this device.",
    "history.lines": "{n} lines",

    "line.failed": "A sentence was missed.",
    "line.rateLimited": "A sentence was missed: too many requests.",
    "line.noKey": "The server has no API key yet.",
    "confirm.end": "End this lesson and make the notes?",

    "help.title": "How ClassCue works",
    "help.intro": "ClassCue listens through your phone's microphone and writes what the teacher says, about a second later. It marks the moments you shouldn't miss, so a quick look is enough to catch up after you look at the board.",
    "help.marksTitle": "What the marks mean",
    "help.name": "The teacher said your name. The screen flashes, the phone vibrates and shows what you were asked.",
    "help.question": "The teacher asked something and expects an answer.",
    "help.task": "Homework or a deadline. It is added to your homework list with the date.",
    "help.key": "The teacher said it's important or will be on a test.",
    "help.definition": "A new word and what it means.",
    "help.buttonsTitle": "The buttons",
    "help.lost": "A two or three sentence summary of the last few minutes, and what is happening right now.",
    "help.tired": "Hides the word-by-word text and shows only the important moments. When you come back, you get a summary of what you missed.",
    "help.end": "Makes notes of the lesson: a summary, new words, a short quiz and the homework.",
    "help.tipsTitle": "For better captions",
    "help.tips": "Keep the phone close to the teacher, in a quiet room. Write subject words in Settings, like names and terms the teacher will use. Tell your teacher you use live captions.",

    "settings.title": "Settings",
    "settings.groupYou": "About you",
    "settings.groupLook": "Reading",
    "settings.groupLesson": "Lesson",
    "settings.name": "Your name",
    "settings.nameHint": "Add other spellings and nicknames, separated by commas: Daniyal, Даниял, Dani",
    "settings.terms": "Subject words",
    "settings.termsHint": "Names and terms the teacher will use. They help recognise rare words.",
    "settings.lang": "Lesson language",
    "settings.auto": "Detect automatically",
    "settings.outLang": "Recaps and notes in",
    "settings.sameAsLesson": "The lesson's language",
    "settings.ui": "Interface language",
    "settings.engine": "Speech recognition",
    "settings.engineWhisper": "Whisper (most accurate)",
    "settings.engineBrowser": "Browser (instant, Chrome and Edge)",
    "settings.theme": "Colours",
    "settings.size": "Text size",
    "settings.dyslexia": "Extra space between letters (helps with dyslexia)",
    "settings.vibrate": "Vibrate when my name is said",
    "settings.privacy": "Your privacy: sound is sent only to be turned into text and is never stored. Your name is checked on this phone. Captions and notes stay in this browser. Please tell your teacher you use live captions.",
    "theme.auto": "Same as my phone",
    "theme.light": "Light",
    "theme.dark": "Dark",
    "theme.contrast": "High contrast (yellow on black)",
  },
  ru: {
    "a11y.skip": "Перейти к субтитрам",
    "a11y.smaller": "Меньше текст",
    "a11y.bigger": "Больше текст",

    "nav.homework": "Домашка",
    "nav.lessons": "Уроки",
    "nav.help": "Помощь",
    "nav.settings": "Настройки",

    "status.ready": "Не слушаю",
    "status.starting": "Включаю микрофон…",
    "status.listening": "Слушаю",
    "status.stopped": "На паузе",
    "status.demo": "Идёт пример урока",
    "status.noVad": "Не загрузился детектор речи. Проверьте интернет и обновите страницу.",
    "status.denied": "Нет доступа к микрофону. Разрешите его в настройках сайта в браузере.",
    "status.micFailed": "Микрофон не включился. Проверьте, не занят ли он другим приложением.",
    "status.noKey": "Сервер не настроен: нет GROQ_API_KEY (см. README).",
    "status.busy": "Слишком много запросов. Повтор через {s} с",
    "status.offline": "Нет интернета",
    "status.browserEngine": "Слушаю (распознаёт браузер)",
    "status.tryBrowser": "Субтитры не приходят. Попробуйте Настройки → Распознавание речи → Браузер.",

    "btn.start": "Начать слушать",
    "btn.stop": "Пауза",
    "btn.lost": "Я потерялся",
    "btn.tired": "Отдых глазам",
    "btn.tiredOn": "Я вернулся",
    "btn.end": "Конец урока",
    "btn.sample": "Сначала посмотреть пример урока",
    "btn.close": "Закрыть",
    "btn.gotIt": "Понял",
    "btn.backToLive": "К живым субтитрам",
    "btn.exportIcs": "Добавить в календарь",
    "btn.download": "Скачать конспект",
    "btn.newLesson": "Начать новый урок",
    "btn.retry": "Попробовать ещё раз",
    "btn.checkAnswers": "Проверить ответы",
    "hint.lost": "Что я пропустил?",
    "hint.tired": "Только важное",
    "hint.end": "Конспект и тест",

    "welcome.title": "Следите за уроком и не пропускайте главное.",
    "welcome.lead": "ClassCue записывает слова учителя и отмечает вопросы, домашку, важные моменты и ваше имя.",
    "welcome.step1": "Напишите своё имя, чтобы знать, когда учитель обращается к вам.",
    "welcome.namePlaceholder": "Ваше имя",
    "welcome.step2": "Положите телефон ближе к учителю, примерно в метре-двух.",
    "welcome.step3": "Нажмите <strong>Начать слушать</strong> внизу экрана.",
    "welcome.how": "Как это работает?",

    "rail.title": "Последнее важное",
    "rail.label": "Последнее важное",
    "rail.empty": "Здесь появятся вопросы, домашка и важные моменты.",
    "rail.topic": "Тема: {topic}",

    "cue.name": "Ваше имя",
    "cue.question": "Вопрос",
    "cue.task": "Домашка",
    "cue.key": "Важно",
    "cue.definition": "Определение",

    "ago.now": "только что",
    "ago.s": "{n} с назад",
    "ago.m": "{n} мин назад",

    "alert.title": "Это вам!",
    "alert.subtitle": "Учитель только что назвал ваше имя:",

    "recap.lostTitle": "Что вы пропустили",
    "recap.tiredTitle": "Пока вы отдыхали",
    "recap.loading": "Пишу короткий пересказ…",
    "recap.now": "Сейчас",
    "recap.dontMiss": "Не пропустите",
    "recap.noAi": "Для пересказа нужен ключ API на сервере. Вот последние субтитры:",
    "recap.failed": "Пересказ сейчас не получился.",
    "recap.nothing": "Пока нечего пересказывать.",

    "tired.title": "Отдых для глаз",
    "tired.body": "Субтитры пишутся в фоне. Здесь видно только важное, а если назовут ваше имя, телефон всё равно вспыхнет.",
    "tired.none": "Пока ничего важного.",

    "tasks.title": "Домашка и сроки",
    "tasks.empty": "Когда учитель задаст домашку или назовёт срок, она появится здесь сама.",
    "tasks.noDate": "Срок не назван",
    "tasks.due": "До {date}",
    "tasks.icsNone": "Ни у одной задачи пока нет даты, добавлять в календарь нечего.",

    "pack.title": "Конспект урока",
    "pack.loading": "Пишу конспект. Это займёт несколько секунд…",
    "pack.summary": "Кратко",
    "pack.glossary": "Новые слова",
    "pack.quiz": "Проверь себя",
    "pack.tasks": "Домашка",
    "pack.transcript": "Всё, что сказал учитель",
    "pack.score": "Верно {n} из {total}",
    "pack.noAi": "Для конспекта нужен ключ API на сервере. Полный текст урока сохранён ниже.",
    "pack.failed": "Конспект сейчас не получился.",
    "pack.tooShort": "Урок слишком короткий для конспекта.",

    "history.title": "Прошлые уроки",
    "history.empty": "Законченные уроки сохраняются здесь, только на этом устройстве.",
    "history.lines": "{n} фраз",

    "line.failed": "Фраза пропущена.",
    "line.rateLimited": "Фраза пропущена: слишком много запросов.",
    "line.noKey": "На сервере нет ключа API.",
    "confirm.end": "Закончить урок и сделать конспект?",

    "help.title": "Как работает ClassCue",
    "help.intro": "ClassCue слушает через микрофон телефона и примерно через секунду пишет, что говорит учитель. Важные моменты отмечаются, поэтому после взгляда на доску достаточно одного взгляда на экран, чтобы ничего не упустить.",
    "help.marksTitle": "Что значат отметки",
    "help.name": "Учитель назвал ваше имя. Экран вспыхивает, телефон вибрирует и показывает, о чём вас спросили.",
    "help.question": "Учитель что-то спросил и ждёт ответа.",
    "help.task": "Домашка или срок. Сразу попадает в список домашки с датой.",
    "help.key": "Учитель сказал, что это важно или будет на контрольной.",
    "help.definition": "Новое слово и его значение.",
    "help.buttonsTitle": "Кнопки",
    "help.lost": "Пересказ последних минут в двух-трёх предложениях и что происходит прямо сейчас.",
    "help.tired": "Прячет сплошной текст и оставляет только важное. Когда вернётесь, покажет, что вы пропустили.",
    "help.end": "Делает конспект урока: кратко, новые слова, небольшой тест и домашку.",
    "help.tipsTitle": "Чтобы субтитры были точнее",
    "help.tips": "Держите телефон ближе к учителю, в тихом классе. Впишите в настройках слова предмета: имена и термины, которые будет говорить учитель. Предупредите учителя, что пользуетесь субтитрами.",

    "settings.title": "Настройки",
    "settings.groupYou": "О вас",
    "settings.groupLook": "Чтение",
    "settings.groupLesson": "Урок",
    "settings.name": "Ваше имя",
    "settings.nameHint": "Другие написания и прозвища через запятую: Даниял, Daniyal, Даник",
    "settings.terms": "Слова предмета",
    "settings.termsHint": "Имена и термины, которые будет говорить учитель. Помогают распознавать редкие слова.",
    "settings.lang": "Язык урока",
    "settings.auto": "Определять автоматически",
    "settings.outLang": "Пересказы и конспекты на",
    "settings.sameAsLesson": "Языке урока",
    "settings.ui": "Язык интерфейса",
    "settings.engine": "Распознавание речи",
    "settings.engineWhisper": "Whisper (точнее всего)",
    "settings.engineBrowser": "Браузер (мгновенно, Chrome и Edge)",
    "settings.theme": "Цвета",
    "settings.size": "Размер текста",
    "settings.dyslexia": "Шире расстояние между буквами (помогает при дислексии)",
    "settings.vibrate": "Вибрация, когда называют моё имя",
    "settings.privacy": "Приватность: звук отправляется только для распознавания и нигде не хранится. Имя проверяется прямо на телефоне. Субтитры и конспекты остаются в этом браузере. Предупредите учителя, что пользуетесь субтитрами.",
    "theme.auto": "Как на телефоне",
    "theme.light": "Светлая",
    "theme.dark": "Тёмная",
    "theme.contrast": "Высокий контраст (жёлтый на чёрном)",
  },
};

let current = "en";

export function setLanguage(lang) {
  current = STRINGS[lang] ? lang : "en";
  document.documentElement.lang = current;
  for (const node of document.querySelectorAll("[data-i18n]")) {
    const value = t(node.dataset.i18n);
    if (node.dataset.i18nHtml !== undefined) node.innerHTML = value; // only our own static strings
    else node.textContent = value;
  }
  for (const node of document.querySelectorAll("[data-i18n-aria]")) node.setAttribute("aria-label", t(node.dataset.i18nAria));
  for (const node of document.querySelectorAll("[data-i18n-title]")) node.title = t(node.dataset.i18nTitle);
  for (const node of document.querySelectorAll("[data-i18n-placeholder]")) node.placeholder = t(node.dataset.i18nPlaceholder);
}

export function getLanguage() { return current; }

export function t(key, vars = {}) {
  const raw = STRINGS[current][key] ?? STRINGS.en[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function defaultLanguage() {
  const nav = (navigator.language || "en").toLowerCase();
  return nav.startsWith("ru") || nav.startsWith("kk") ? "ru" : "en";
}

export const KEYS = { en: Object.keys(STRINGS.en), ru: Object.keys(STRINGS.ru) };
