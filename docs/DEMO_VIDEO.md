# Демо-видео

## Вариант 1: автоматически, одной командой (рекомендую)

Скрипт сам снимает и монтирует видео. Windows озвучивает урок встроенным голосом, Edge в фоне открывает ClassCue, где вместо микрофона звучит этот урок, а скрипт нажимает кнопки. Распознавание, метки, пересказы и конспект работают по-настоящему, через твой сайт. Монтаж тоже делает скрипт: титры, плавный зум на важное, ускорение со значком «2×», пока урок просто идёт, и финальные карточки с цифрами.

В папке проекта, в терминале:

```
npm install
npm run demo -- --name Timur
```

- `npm install` нужен один раз: ставит Playwright, который управляет браузером. Скачивать отдельный браузер не нужно, используется твой Edge.
- Через `--name` укажи имя, которое учитель назовёт в уроке.
- Около двух с половиной минут не трогай мышь и клавиатуру: идёт запись.
- Готовое видео: `demo\out\ClassCue-demo.webm`. YouTube принимает .webm, загружай как есть.
- Если в Windows нет английского голоса, урок будет на русском (голос Irina) и интерфейс тоже. Принудительно: `--lang en` или `--lang ru`.

Не понравилось — запусти ещё раз, каждый прогон перезаписывает видео.

---

## Вариант 2: снять вручную (до 3:00)

Голос не нужен. Всё объясняют надписи на экране (английский текст ниже), поэтому видео понятно и без звука.

## Подготовка (10 минут)

1. **Браузер: Edge или Chrome.** В Firefox звук вкладки не работает.
2. **Урок.** Найди на YouTube короткий урок на английском, где учитель объясняет тему и задаёт вопросы классу. Например, поиск: `photosynthesis lesson for students`. Лучше включить фильтр **Фильтры → Creative Commons**: такие видео можно показывать в своём ролике. В описании своего видео укажи автора урока.
3. **Два окна рядом.** Окно 1 — YouTube-урок, окно 2 — `classcue-xi.vercel.app`. Нажми **Win + ←** на одном окне и **Win + →** на другом.
4. **В ClassCue:** открой **Settings** и впиши своё имя и **Subject words** (например, `photosynthesis, chlorophyll, chloroplast`). Сверху выбери **Computer sound**.
5. **Запись экрана:** «Ножницы» Windows, **Win + Shift + R**, выдели весь экран → **Start**. Остановить — кнопкой на панели «Ножниц».
6. **Монтаж:** Clipchamp (уже есть в Windows 11). Обрезать, добавить надписи, проверить, что получилось **не больше 3:00**.

Записывай куски по отдельности, монтаж всё склеит.

---

## Сцены

| Время | Что снимаешь | Надпись на экране |
|---|---|---|
| 0:00–0:12 | Только надписи на тёмном фоне (сделать в Clipchamp). | **Captions help deaf students follow a lesson.** / **But you can't read captions and watch the teacher at the same time.** |
| 0:12–0:22 | Первый экран ClassCue крупно. | **ClassCue: live captions that tell you what matters.** |
| 0:22–1:00 | **Живой урок.** Слева YouTube, справа ClassCue. Нажимаешь **Start listening**, выбираешь вкладку YouTube, ставишь галочку **«Share tab audio»** и запускаешь видео. Появляются субтитры, метки ❓ Question / 📖 Definition, тема сверху. | **Works with online lessons: Zoom, Meet, YouTube.** / **Captions in under a second.** / **Questions, homework, test hints and definitions get marked.** |
| 1:00–1:15 | Переключаешься на другое окно, потом возвращаешься и нажимаешь **I'm lost**: пересказ и «Right now». | **Looked away? One tap: what you missed.** |
| 1:15–1:30 | **Rest eyes**: остаются только важные моменты. Потом **I'm back**: окно «While you rested». | **Tired? Rest your eyes. Keep only what matters.** |
| 1:30–1:55 | Пауза. **End lesson → Start a new lesson → Try a sample lesson first.** Ждёшь фразу с твоим именем: экран вспыхивает, появляется **It's you!** | **When the teacher says your name, you'll know. And what you were asked.** |
| 1:55–2:10 | **Homework** (значок с цифрой): задание с датой → **Add to my calendar**. | **Homework and deadlines are collected automatically.** |
| 2:10–2:25 | **End lesson** → конспект → ответить на вопрос квиза → **Check my answers**. | **After class: notes, new words and a quiz.** |
| 2:25–2:40 | **Settings → Colours → High contrast**, нажатия **A+**, интерфейс на русском. | **Designed for everyone: high contrast, big text, plain words, English, Russian, Kazakh.** |
| 2:40–2:50 | Скриншот терминала с таблицей точности (eval). | **Tested on labelled lessons: 28 of 28 key moments caught, 97% precision.** |
| 2:50–3:00 | Надпись и ссылка. | **For deaf and hard-of-hearing students, students with ADHD, and students learning in a second language.** / **classcue-xi.vercel.app** |

## Советы

- **Сцена с именем идёт на примере урока.** В YouTube-уроке никто не назовёт твоё имя, а в примере урока учитель обращается к тебе по имени из настроек. Это честно: кнопка так и называется — Sample lesson.
- **Если субтитры не появляются**, проверь, стояла ли галочка «Share tab audio» при выборе вкладки. Без неё ClassCue сам напишет, что звук не пришёл.
- **Громкость YouTube** в своём видео лучше приглушить: смотрящим важны надписи и субтитры.
- **Крупнее для видео:** перед записью нажми пару раз **A+**, чтобы субтитры хорошо читались на YouTube.
