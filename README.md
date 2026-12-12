<p align="center"><img src="public/icon.svg" width="72" alt=""></p>
<h1 align="center">ClassCue</h1>
<p align="center"><b>Live classroom captions that tell you what matters.</b><br>
Questions, homework, test hints, and your name, marked as the teacher says them.</p>

---

## The problem

Live captions help deaf and hard-of-hearing students follow a lesson, but they create a new problem: **you can't read captions and look at the board at the same time.** Look up for twenty seconds and you have lost the thread. Reading a stream of words for 45 minutes is also tiring. Listening-related fatigue is a known, under-recognised problem for students with hearing loss, and teachers often mistake it for a lack of motivation.

Existing tools (Live Transcribe, Otter, and others) give you *every word*. Nobody tells you *which words matter*.

## The solution

ClassCue is a phone-first web app. Put your phone on the desk, tap **Start**, and it:

| | Feature | What it does |
|---|---|---|
| 🖥 | **Online lessons too** | On a computer in Chrome or Edge, switch to **Computer sound** and pick the tab with Zoom, Meet, Teams or a YouTube lesson. ClassCue captions that tab's sound, no microphone needed. |
| 💬 | **Live captions** | Large, readable captions 0.4–0.8 s after each sentence in our tests. Atkinson Hyperlegible font, adjustable size, high contrast, dyslexia-friendly spacing. |
| 🏷 | **Cues** | Marks each moment that matters: ❓ question, 📝 homework/deadline, 📌 "this will be on the test", 📖 definition. A cue rail at the top shows the latest ones, so after looking at the board **one glance tells you what you missed**. |
| 🔔 | **It's you!** | When the teacher says your name, the screen flashes, the phone vibrates, and the sentence (with the one before it) is shown in large text, so you know what you were asked. Spelling variants and Russian case endings are handled (Даниял = Daniyal = Danial; Даниялу). |
| 🧭 | **I'm lost** | One tap gives a 2–3 sentence plain-language recap of the last few minutes plus what is happening *right now*, optionally in your own language. |
| 😌 | **Tired mode** | Hides the word-by-word stream and shows only important moments, so you can rest your eyes without missing anything. Your name still triggers an alert. When you come back, you get a summary of what you missed. |
| 📝 | **Homework list** | Homework and deadlines are collected automatically, with dates worked out ("by Friday"), and can be exported to any calendar (.ics). |
| 📘 | **Lesson notes** | After class: summary, key terms, a 5-question self-check quiz, homework, and the full transcript, downloadable as Markdown. Past lessons stay on the device. |
| 🌍 | **Languages** | Lessons in English, Russian or Kazakh. Interface in English and Russian. Recaps and notes can be written in a different language from the lesson, which helps students studying in a second language. |

**Watch the demo (under 2 min):** https://www.youtube.com/watch?v=ewjvB5E5m4Y

**Try it without a classroom:** open https://classcue-xi.vercel.app and tap **Try a sample lesson first**. A scripted lesson plays through every feature.

### Who it helps

- **Deaf and hard-of-hearing students.** WHO estimates that 430 million people need rehabilitation for disabling hearing loss, including 34 million children.
- **Students with ADHD or auditory processing difficulties**, who lose the thread and need to catch up quickly.
- **Students learning in a second language**, who get recaps and notes in their own language.

## Designed to be easy for everyone

The interface looks like a classroom whiteboard: dark ink on a light board, with marker colours for the moments that matter.

- **Every button has a word, not just an icon.** Icons are simple line drawings instead of emoji, which look different on every phone and are read out oddly by screen readers.
- **Colour is never the only signal.** Each mark has a colour, an icon and a word.
- **Three colour themes:** light, dark, and high contrast (yellow on black). By default it follows the phone's setting.
- **A− / A+ on the main screen** for text size. Atkinson Hyperlegible, a font made for readers with low vision, throughout.
- **Readable old captions.** Older lines change colour, not transparency, so they stay above WCAG AA contrast.
- **Big targets** (at least 48 px), visible keyboard focus, `aria-live` announcements for marks and name alerts, and reduced motion respected.
- **First steps on the first screen**, and a Help page that explains every mark and button in plain words. Interface in English and Russian.

## How it works

```
                       on the phone                                     server (Vercel)            Groq
 mic or a tab's sound ─► Silero VAD ─► speech segment ─► WAV ─────────────► /api/transcribe ─────────► Whisper large-v3-turbo
                                                                                              │
 caption ◄────────────────────────────────────────────────────────────────────────────────────┘
    │
    ├─► rules (instant, on device) ──► cues: question / homework / key point / definition
    ├─► name matcher (on device) ────► "It's you!" alert   ← your name never leaves the phone
    └─► batch of new lines ──────────► /api/cues ──► gpt-oss-20b ──► confirms or corrects cues, extracts homework + due dates, current topic
 "I'm lost" / Tired mode ────────────► /api/recap ─► gpt-oss-20b ──► plain-language recap
 End lesson ─────────────────────────► /api/studypack ► gpt-oss-120b (falls back to 20b) ► summary, glossary, quiz, homework
```

Design choices:

- **Two-layer cues.** Keyword rules mark moments instantly, with zero false alarms on our test lessons. A few seconds later the AI pass adds what the rules missed and extracts homework and due dates. Together they caught 28 of 28 labelled moments.
- **Speech is cut at natural pauses** in the browser (Silero VAD), so words are never split. Very short fragments are merged to save API calls.
- **Whisper is primed** with your name and subject terms, which improves recognition of names and rare words.
- **Known Whisper hallucinations** on silence ("Thank you for watching", "Продолжение следует…") are filtered out.
- **Dates are computed, not guessed.** When the teacher says a weekday ("by Tuesday", "к среде"), code works out the date. The model only gets a ready-made calendar, because language models often get weekday arithmetic wrong.
- **Built to degrade gracefully.** Rate limits are retried. If transcription keeps failing, the app suggests the browser's built-in engine. Without an API key the captions still work through the browser engine, and the rule cues and name alerts still run on the device.
- **No build step, no npm dependencies.** Plain HTML/CSS/JS modules plus four serverless functions.

## Privacy

- Audio is sent only to be transcribed and is **never stored**.
- **Your name is matched on the device.** It is never sent to the AI.
- Captions, notes and settings are saved **only in your browser** (localStorage).
- The API key lives only on the server. `ALLOWED_ORIGIN` stops other sites from using it.
- The app reminds students to tell their teacher they use live captions.

## Accuracy

`eval/` contains two hand-labelled lessons (English and Russian, 24 lines each: questions, homework, test hints, definitions, a name call, and distractors such as off-topic stories).

```bash
node eval/eval-cues.mjs                   # on-device rules
node --env-file=.env eval/eval-cues.mjs   # rules + AI pass (needs GROQ_API_KEY)
```

| | Caught | False alarms | Precision | Recall |
|---|---|---|---|---|
| On-device rules only (EN + RU) | 22 / 28 | 0 | 100% | 79% |
| **Rules + AI pass, English** | **14 / 14** | 1 | 93% | **100%** |
| **Rules + AI pass, Russian** | **14 / 14** | 0 | **100%** | **100%** |
| **Total** | **28 / 28** | **1** | **97%** | **100%** |

Measured on December 12, 2026 with gpt-oss-20b on Groq. The rules never raised a false alarm, so the AI pass may **add** cues but never remove a rule cue. An earlier version let the AI overrule the rules, and it dropped two correct cues. The one false alarm: "Write this down: …" got 📝 Homework next to the correct 📌 Important.

## Run locally

Requires Node.js 20.6+ and a free [Groq API key](https://console.groq.com/keys).

```bash
cp .env.example .env     # paste your key
npm run dev              # http://localhost:3000
npm test                 # 34 unit tests: cues, name matching, dates, calendar, API routes
```

## Deploy (Vercel, free)

1. Push the repo to GitHub.
2. [vercel.com](https://vercel.com) → **Add New → Project** → import the repo. Framework preset: **Other**. Leave the build command empty.
3. **Settings → Environment Variables**: `GROQ_API_KEY` (required). Optionally add `ALLOWED_ORIGIN` = your site URL, e.g. `https://classcue.vercel.app`.
4. Redeploy and open the site on your phone (the microphone needs HTTPS, which Vercel provides).

Optional: `GROQ_FAST_MODEL`, `GROQ_SMART_MODEL`, `GROQ_STT_MODEL` override the models.

## Tools, APIs and models

| Purpose | Tool |
|---|---|
| Speech-to-text | **Whisper large-v3-turbo** on Groq |
| Live cues, recaps | **gpt-oss-20b** on Groq (JSON mode, low reasoning effort) |
| Lesson notes and quiz | **gpt-oss-120b** on Groq (falls back to gpt-oss-20b) |
| Voice activity detection | **Silero VAD** via `@ricky0123/vad-web` + ONNX Runtime Web |
| Fallback speech engine | Web Speech API (Chrome/Edge) |
| Hosting | Vercel (static site + Node.js functions) |
| Font | Atkinson Hyperlegible (Braille Institute) |
| Testing | `node:test`, Playwright (end-to-end flows) |
| Development | Built with Claude (Anthropic) as a coding assistant |

## Project structure

```
api/            serverless functions: transcribe, cues, recap, studypack (+ _lib helpers)
public/         the app: index.html, styles.css, app.js
public/lib/     cues & name matching, speech engines, calendar export, notes, i18n, sample lesson
eval/           labelled lessons + accuracy script
test/           unit tests
docs/           screenshots
```

## Screenshots

| First steps | Captions with marks | It's you! | Rest eyes | Lesson notes |
|---|---|---|---|---|
| ![](docs/screenshots/0-welcome.png) | ![](docs/screenshots/1-captions.png) | ![](docs/screenshots/2-its-you.png) | ![](docs/screenshots/4-tired-mode.png) | ![](docs/screenshots/6-lesson-notes.png) |

| On a laptop: marks sit in the margin | High contrast theme | Russian interface |
|---|---|---|
| ![](docs/screenshots/8-desktop.png) | ![](docs/screenshots/9-high-contrast.png) | ![](docs/screenshots/7-russian.png) |

## Roadmap

- **Teacher mode**: the teacher's laptop microphone streams to students through a room code. Better audio, captions for the whole class.
- **Fully on-device mode** with Whisper on WebGPU, for privacy and offline use.
- **Speaker labels** for group discussions.

## License

MIT. Built during the hackathon, December 10–17, 2026.
