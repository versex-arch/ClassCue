// Records the ClassCue demo video automatically (Windows, Microsoft Edge).
//
//   npm install            (once: installs Playwright, uses your Edge, no extra browser download)
//   npm run demo -- --name Timur
//
// What happens:
//   1. Windows' built-in voice reads a short lesson into demo/out/lesson.wav.
//   2. Edge opens ClassCue in the background (no window), at exactly 1920x1080, with that file as the "microphone".
//   3. The script presses the buttons, adds titles, captions, zooms and fast-forwards, and records every frame.
//   4. The video is saved to demo/out/ClassCue-demo-<time>.mp4 / .webm / .mkv (YouTube accepts all three).
//   Your screen's size and scaling don't matter, and you can keep using the computer meanwhile.
//
// Options: --name <your name>  --url <site>  --lang en|ru  --show (show the browser window while recording)

import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LESSON } from "./lesson.mjs";
import { runDemo } from "./flow.mjs";
import { startRecorder, pickEncoder } from "./recorder.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "out");
mkdirSync(out, { recursive: true });

const arg = (flag, fallback) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const name = arg("--name", "Alex");
const url = arg("--url", "https://classcue-xi.vercel.app");
let lang = arg("--lang", "auto");
const show = process.argv.includes("--show");
const ffmpegArg = arg("--ffmpeg", "");

// ---------- 1. the lesson audio ----------
const wav = path.join(out, "lesson.wav");
function makeAudio() {
  if (process.platform !== "win32") {
    if (existsSync(wav)) { console.log("Using existing", wav); return lang === "auto" ? "en" : lang; }
    throw new Error("Generating the lesson voice needs Windows. Put a lesson.wav into demo/out/ and run again.");
  }
  // Text goes through UTF-8 files so Cyrillic survives PowerShell 5.
  writeFileSync(path.join(out, "lesson-en.txt"), LESSON.en.map((l) => l.replace("{name}", name)).join("\n"), "utf8");
  writeFileSync(path.join(out, "lesson-ru.txt"), LESSON.ru.map((l) => l.replace("{name}", name)).join("\n"), "utf8");
  const ps = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$want = '${lang}'
$voices = $s.GetInstalledVoices() | Where-Object { $_.Enabled }
$en = $voices | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' } | Select-Object -First 1
$ru = $voices | Where-Object { $_.VoiceInfo.Culture.Name -like 'ru-*' } | Select-Object -First 1
if (($want -eq 'en' -or $want -eq 'auto') -and $en) { $v = $en; $lang = 'en' }
elseif ($ru) { $v = $ru; $lang = 'ru' }
elseif ($en) { $v = $en; $lang = 'en' }
else { throw 'No English or Russian voice is installed in Windows.' }
$s.SelectVoice($v.VoiceInfo.Name)
$s.Rate = 0
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile('${wav.replace(/'/g, "''")}', $fmt)
$pb = New-Object System.Speech.Synthesis.PromptBuilder
$pb.AppendBreak([TimeSpan]::FromMilliseconds(800))
foreach ($line in (Get-Content -Encoding UTF8 -Path ('${out.replace(/'/g, "''")}\\lesson-' + $lang + '.txt'))) {
  $pb.AppendText($line)
  $pb.AppendBreak([TimeSpan]::FromMilliseconds(1000))
}
$s.Speak($pb)
$s.Dispose()
Write-Output ("LANG=" + $lang + ";VOICE=" + $v.VoiceInfo.Name)
`;
  const psFile = path.join(out, "make-lesson.ps1");
  writeFileSync(psFile, ps, "utf8");
  const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", psFile], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`Windows voice failed:\n${r.stderr || r.stdout}`);
  const m = /LANG=(\w+);VOICE=(.*)/.exec(r.stdout);
  console.log(`Lesson recorded with the voice "${m?.[2]?.trim()}".`);
  return m?.[1] || "en";
}

lang = makeAudio();
// 16 kHz, 16-bit mono: 32 000 bytes per second after the 44-byte header.
const lessonSeconds = (statSync(wav).size - 44) / 32000;
console.log(`Lesson length: ${lessonSeconds.toFixed(0)} s`);

// ---------- 2. Edge with the lesson as its microphone ----------
// The video is encoded with the small ffmpeg that Playwright uses; fetch it once if it's missing.
function findFfmpeg() {
  if (ffmpegArg) return ffmpegArg;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"), path.join(os.homedir(), "Library", "Caches", "ms-playwright")].filter(Boolean);
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const dir of readdirSync(root).filter((d) => d.startsWith("ffmpeg")).sort().reverse()) {
      const exe = readdirSync(path.join(root, dir)).find((f) => f.startsWith("ffmpeg"));
      if (exe) return path.join(root, dir, exe);
    }
  }
  return null;
}
let ffmpeg = findFfmpeg();
if (!ffmpeg) {
  console.log("Downloading the video encoder (once, about 1 MB)…");
  spawnSync("npx playwright install ffmpeg", { shell: true, stdio: "inherit" });
  ffmpeg = findFfmpeg();
}
if (!ffmpeg) throw new Error("No video encoder found. Run: npx playwright install ffmpeg");

const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
  headless: !show,
  args: [
    "--use-fake-ui-for-media-stream",          // allow the microphone without a prompt
    "--use-fake-device-for-media-stream",      // the "microphone" is...
    `--use-file-for-fake-audio-capture=${wav}%noloop`, // ...this lesson file, played once
    "--autoplay-policy=no-user-gesture-required",
    "--force-device-scale-factor=1.3333",
    "--hide-scrollbars",
  ],
});
// 1440x810 layout drawn at 4/3 scale = a sharp 1920x1080 picture.
const context = await browser.newContext({
  viewport: { width: 1440, height: 810 },
  deviceScaleFactor: 4 / 3,
  permissions: ["microphone"],
  locale: lang === "ru" ? "ru-RU" : "en-US",
});
const page = await context.newPage();

// A clean start: fresh lesson, demo-friendly settings.
await page.goto(url);
await page.evaluate(({ lang }) => {
  localStorage.clear();
  localStorage.setItem("classcue.settings.v2", JSON.stringify({
    name: "", terms: "photosynthesis, chlorophyll, chloroplast, glucose",
    lang, outLang: "", ui: lang, size: 32, theme: "light", source: "mic", engine: "whisper", vibrate: true,
  }));
}, { lang });
await page.reload();
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1200);

// ---------- 3. play and record ----------
// A new file each run, so an old video open in a player never blocks the recording.
const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, "-");
const encoder = pickEncoder(ffmpeg);
console.log(`Video format: ${encoder.name} (.${encoder.ext})`);
const final = path.join(out, `ClassCue-demo-${stamp}.${encoder.ext}`);
try { writeFileSync(final, ""); } catch (e) { throw new Error(`Can't write the video file ${final}: ${e.message}`); }
const rec = await startRecorder(page, { ffmpeg, out: final, encoder, fps: 25, width: 1920, height: 1080, log: console.log });
const started = Date.now();
try {
  await runDemo(page, { name, lessonSeconds, rec, log: (m) => console.log(`  [${Math.round((Date.now() - started) / 1000)} s] ${m}`) });
} catch (err) {
  console.error("The demo stopped early:", err.message);
}
const seconds = Math.round(await rec.stop());
// Save what ClassCue heard, to check recognition (e.g. how the name was written).
const heard = await page.$$eval(".line.ok .text", (els) => els.map((e) => e.textContent)).catch(() => []);
writeFileSync(path.join(out, "transcript.txt"), heard.join("\n"), "utf8");
const nameHeard = heard.find((l) => /energy|энерги/i.test(l));
if (nameHeard) console.log(`The name sentence was heard as: "${nameHeard}"`);
console.log(`Next: tell Claude the video is ready, to add music.`);
await context.close();
await browser.close();

console.log(`\nDone. Video: ${final}`);
console.log(`Length: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} (the limit is 3:00), size ${(statSync(final).size / 1e6).toFixed(0)} MB, 1920x1080.`);
if (seconds > 180) console.log("It is over 3 minutes: trim it in Clipchamp, or tell Claude to speed it up.");
