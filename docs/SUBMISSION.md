# Submission — copy & paste

## Project title

ClassCue: live captions that tell you what matters

## Theme

Accessible Education (+ AI in Education, Student Wellbeing)

## Short description

Live captions help deaf and hard-of-hearing students follow a lesson, but they cause a new problem: you can't read captions and look at the board at the same time. Look up for twenty seconds and you have lost the thread. Reading a stream of text for 45 minutes is also exhausting.

ClassCue is a web app for the classroom (on a phone) and for online lessons (on a computer, it can listen to a Zoom, Meet or YouTube tab). It turns live captions into **cues**. As the teacher speaks, it marks the moments that matter (❓ questions, 📝 homework and deadlines, 📌 "this will be on the test", 📖 definitions) in a cue rail you can read in one glance. When your name is called, the phone flashes and vibrates and shows what you were asked. If you lose track, **I'm lost** gives a 2-sentence recap of the last few minutes. **Tired mode** hides the word stream and shows only important moments, so you can rest your eyes without missing anything. After class you get notes with a summary, key terms, a self-check quiz and a homework list you can add to your calendar.

It helps deaf and hard-of-hearing students, students with ADHD or auditory processing difficulties, and students learning in a second language (recaps and notes can be in a different language from the lesson). It works in English, Russian and Kazakh, with light, dark and high-contrast themes, text size buttons on the main screen, and a plain-language help page. On two hand-labelled lessons it caught 28 of 28 key moments with 97% precision, and captions appear in under a second. Your name is matched on the device, audio is never stored, and lesson notes stay in your browser.

## Links

- Demo video: https://www.youtube.com/watch?v=ewjvB5E5m4Y
- Live demo: https://classcue-xi.vercel.app. Tap **Try a sample lesson first** to see every feature without a microphone.
- Code: https://github.com/versex-arch/ClassCue

## Tools, APIs and AI models used

- **Whisper large-v3-turbo** (via Groq API): speech-to-text
- **gpt-oss-20b** (via Groq API): live cue detection, homework extraction, recaps
- **gpt-oss-120b** (via Groq API): lesson notes, glossary and quiz
- **Silero VAD** via `@ricky0123/vad-web` + ONNX Runtime Web: on-device voice activity detection
- **Web Speech API**: fallback speech engine
- **Vercel**: hosting and serverless functions
- HTML, CSS, JavaScript (no framework), Node.js
- Atkinson Hyperlegible font (Braille Institute)
- `node:test` and Playwright for testing
- Claude (Anthropic) as a coding assistant
