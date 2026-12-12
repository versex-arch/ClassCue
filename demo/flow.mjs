// The demo itself: what happens on the real ClassCue page, shot by shot.
// Steps wait for what is actually on screen (a caption, a mark, a recap) rather than fixed times.
// Editing effects (titles, camera zoom, fast-forward) are drawn on the page itself, so the
// recording comes out finished, with no separate editing step.

import { CAPTIONS } from "./lesson.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- page-side helpers
const STAGE_CSS = `
#demoStage, #demoCaption, #demoCursor, #demoBadge, #demoCard { margin: 0; border: 0; padding: 0; background: none; overflow: visible; }
#demoCaption { position: fixed; inset: auto 0 108px 0; margin: 0 auto; width: min(1080px, 92vw); padding: 14px 26px;
  background: #1B2330f2; color: #fff; font: 700 25px/1.3 'Atkinson Hyperlegible', system-ui, sans-serif; text-align: center;
  border-radius: 16px; box-shadow: 0 10px 30px #0007; pointer-events: none; transform: translateY(0); opacity: 1;
  transition: transform .45s cubic-bezier(.2,.8,.2,1), opacity .35s; }
#demoCaption.out { transform: translateY(24px); opacity: 0; }
#demoCaption::before { content: ""; position: absolute; left: 26px; right: 26px; top: 0; height: 4px; border-radius: 4px;
  background: linear-gradient(90deg, #1F5FBF, #B4236B, #1E7A4C, #B3261E, #6B46A8); }
#demoCursor { position: fixed; inset: auto; left: 50vw; top: 60vh; width: 30px; height: 30px; border-radius: 50%;
  border: 3px solid #fff; background: #1F5FBFd9; box-shadow: 0 2px 10px #0006; pointer-events: none;
  opacity: 0; transition: left .55s cubic-bezier(.3,.7,.2,1), top .55s cubic-bezier(.3,.7,.2,1), transform .15s, opacity .3s; }
#demoCursor.show { opacity: 1; }
#demoCursor.press { transform: scale(.75); }
#demoCursor .ripple { position: absolute; inset: -3px; border-radius: 50%; border: 3px solid #1F5FBF; animation: demoRipple .6s ease-out forwards; }
@keyframes demoRipple { from { transform: scale(1); opacity: .9; } to { transform: scale(3.2); opacity: 0; } }
#demoBadge { position: fixed; inset: 150px 24px auto auto; padding: 8px 16px; border-radius: 999px; background: #1B2330e6; color: #fff;
  font: 700 20px/1 'Atkinson Hyperlegible', system-ui, sans-serif; pointer-events: none; }
#demoCard { position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none; display: grid; place-items: center;
  background: #1B2330; color: #fff; font-family: 'Atkinson Hyperlegible', system-ui, sans-serif; pointer-events: none;
  opacity: 0; transition: opacity .5s; }
#demoCard.on { opacity: 1; }
#demoCard .inner { width: min(1100px, 88vw); }
#demoCard .l { opacity: 0; transform: translateY(28px); transition: opacity .6s, transform .7s cubic-bezier(.2,.8,.2,1); }
#demoCard.on .l { opacity: 1; transform: none; }
#demoCard .l1 { font-size: 58px; font-weight: 700; line-height: 1.12; letter-spacing: -.01em; }
#demoCard .l2 { font-size: 34px; line-height: 1.3; color: #C9D2DE; margin-top: 22px; transition-delay: .9s; }
#demoCard .l3 { font-size: 26px; color: #8AB6FF; margin-top: 30px; transition-delay: 1.7s; }
#demoCard .bar { height: 6px; width: 220px; margin-bottom: 30px; border-radius: 6px;
  background: linear-gradient(90deg, #1F5FBF, #B4236B, #1E7A4C, #B3261E, #6B46A8); }
#demoCard .stats { display: flex; gap: 60px; margin-top: 30px; }
#demoCard .stat b { display: block; font-size: 96px; line-height: 1; }
#demoCard .stat span { font-size: 24px; color: #C9D2DE; }
#demoCard img { width: 88px; height: 88px; margin-bottom: 26px; border-radius: 20px; }
body.demo-camera { transform-origin: 0 0; transition: transform .9s cubic-bezier(.4,0,.2,1); }
`;

async function setup(page) {
  await page.evaluate((css) => {
    if (document.getElementById("demoStyle")) return;
    const style = document.createElement("style");
    style.id = "demoStyle";
    style.textContent = css;
    document.head.append(style);
    const make = (id, html = "") => {
      const el = document.createElement("div");
      el.id = id;
      el.setAttribute("popover", "manual");
      el.innerHTML = html;
      document.body.append(el);
      return el;
    };
    make("demoCard");
    make("demoCaption").classList.add("out");
    make("demoBadge").hidden = true;
    make("demoCursor");
    document.body.classList.add("demo-camera");
    // Keep our overlays above any dialog the app opens.
    window.__demoLift = () => {
      for (const id of ["demoCaption", "demoBadge", "demoCursor"]) {
        const el = document.getElementById(id);
        try { if (el.matches(":popover-open")) el.hidePopover(); if (!el.hidden) el.showPopover(); } catch { /* ignore */ }
      }
    };
    window.__demoLift();
    new MutationObserver(() => {
      window.__demoLift();
      if (document.getElementById("alertDialog")?.open) window.__demoAlertSeen = true;
    }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["open"] });
  }, STAGE_CSS);
}

/** Lower-third caption that slides in. Empty text hides it. */
async function caption(page, text) {
  await page.evaluate(async (t) => {
    const el = document.getElementById("demoCaption");
    el.classList.add("out");
    await new Promise((r) => setTimeout(r, t && el.textContent ? 300 : 0));
    el.textContent = t || "";
    if (t) { void el.offsetWidth; el.classList.remove("out"); }
    window.__demoLift();
  }, text);
}

/** Full-screen title card. lines: [big, small, accent] or html. */
async function card(page, { lines = [], html = "" }, holdMs) {
  await page.evaluate(({ lines, html }) => {
    const el = document.getElementById("demoCard");
    el.innerHTML = `<div class="inner"><div class="bar l"></div>${html || lines.map((t, i) => `<div class="l l${i + 1}">${t}</div>`).join("")}</div>`;
    try { el.showPopover(); } catch { /* ignore */ }
    void el.offsetWidth;
    el.classList.add("on");
    document.getElementById("demoCursor").classList.remove("show");
  }, { lines, html });
  await sleep(holdMs);
  await page.evaluate(() => document.getElementById("demoCard").classList.remove("on"));
  await sleep(550);
  await page.evaluate(() => { try { document.getElementById("demoCard").hidePopover(); } catch { /* ignore */ } });
}

/** Camera: zoom smoothly so the element fills the middle of the frame. scale 1 = full view. */
async function camera(page, selector, scale = 1.5) {
  await page.evaluate(({ selector, scale }) => {
    const body = document.body;
    if (!selector || scale <= 1) { body.style.transform = ""; return; }
    // "selector@last" picks the last match (e.g. the newest marked caption).
    const el = selector.endsWith("@last") ? [...document.querySelectorAll(selector.slice(0, -5))].pop() : document.querySelector(selector);
    if (!el) return;
    const prev = body.style.transform;
    body.style.transition = "none";
    body.style.transform = "";
    const r = el.getBoundingClientRect();
    body.style.transform = prev;
    void body.offsetWidth;
    body.style.transition = "";
    const vw = innerWidth, vh = innerHeight;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    const tx = clamp(vw / 2 - cx * scale, vw - vw * scale, 0);
    const ty = clamp(vh / 2 - cy * scale, vh - vh * scale, 0);
    body.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  }, { selector, scale });
  await sleep(950);
}

async function badge(page, text) {
  await page.evaluate((t) => {
    const el = document.getElementById("demoBadge");
    el.textContent = t || "";
    el.hidden = !t;
    try { if (t) { if (!el.matches(":popover-open")) el.showPopover(); } else el.hidePopover(); } catch { /* ignore */ }
    window.__demoLift();
  }, text);
}

/** Glide the pointer to an element, press with a ripple, click. */
async function click(page, selector) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout: 30_000 });
  const box = await loc.boundingBox();
  if (box) {
    await page.evaluate(({ x, y }) => {
      const c = document.getElementById("demoCursor");
      clearTimeout(window.__demoCursorHide);
      c.classList.add("show");
      c.style.left = `${x - 15}px`;
      c.style.top = `${y - 15}px`;
    }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await sleep(650);
    await page.evaluate(() => {
      const c = document.getElementById("demoCursor");
      c.classList.add("press");
      const r = document.createElement("span");
      r.className = "ripple";
      c.append(r);
      setTimeout(() => { c.classList.remove("press"); r.remove(); }, 600);
      window.__demoCursorHide = setTimeout(() => c.classList.remove("show"), 1400); // fade out when idle
    });
    await sleep(120);
  }
  await loc.click();
  await sleep(300);
}

const okLines = (page) => page.locator(".line.ok").count();
/** Close one dialog by id. Escape would close whichever dialog is on top, e.g. a name alert. */
const closeDialog = (page, id) => page.evaluate((id) => document.getElementById(id)?.close(), id);
async function waitFor(fn, timeout = 60_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await fn()) return true; await sleep(250); }
  return false;
}
const notLoading = (page, sel) => async () => {
  const t = await page.locator(sel).innerText().catch(() => "");
  return t && !t.includes("…");
};

// ---------------------------------------------------------------- the film
/**
 * opts: { name, lessonSeconds, rec (recorder: setSpeed), pace (1 real time; smaller for tests), log }
 */
export async function runDemo(page, { name, lessonSeconds, rec = { setSpeed() {} }, pace = 1, log = console.log }) {
  const hold = (ms) => sleep(ms * pace);
  const fast = async (n) => {
    if (rec.failed) throw new Error("recording failed, stopping the demo");
    rec.setSpeed(n);
    await badge(page, n > 1 ? `▶▶ ${n}×` : "");
  };
  page.on("dialog", (d) => d.accept()); // "End this lesson?" confirmation
  await setup(page);

  // ---- 1. Opening titles
  await card(page, { lines: [CAPTIONS.intro1a, CAPTIONS.intro1b] }, 5200 * pace);
  await card(page, { html: `<img src="icon.svg" class="l" alt=""><div class="l l1">ClassCue</div><div class="l l2">${CAPTIONS.intro2a}</div><div class="l l3">${CAPTIONS.intro2b}</div>` }, 4400 * pace);

  // ---- 2. First steps: type the name (camera on the form)
  await caption(page, CAPTIONS.name);
  await camera(page, ".steps", 1.45);
  const nameBox = page.locator("#welcomeName");
  await click(page, "#welcomeName");
  await nameBox.fill("");
  await nameBox.pressSequentially(name, { delay: 110 });
  await hold(900);
  await camera(page, null);

  // ---- 3. Start listening
  await caption(page, CAPTIONS.start);
  await click(page, "#startBtn");
  const lessonEndsAt = Date.now() + lessonSeconds * 1000;
  const untilLessonEnd = async (marginMs) => { const ms = lessonEndsAt + marginMs - Date.now(); if (ms > 0) await sleep(ms); };
  log("listening…");
  await waitFor(async () => (await okLines(page)) >= 1);
  await caption(page, CAPTIONS.cues);
  await hold(1500);
  // Fast-forward until the first marked line, then zoom on it.
  await fast(2);
  await waitFor(async () => (await page.locator(".line.ok[class*='has-']").count()) >= 1);
  await fast(1);
  await camera(page, ".line.ok[class*='has-']@last", 1.35);
  await hold(2600);
  await camera(page, null);

  // ---- 4. Recent moments rail
  await fast(2);
  await waitFor(async () => (await okLines(page)) >= 5);
  await fast(1);
  await caption(page, CAPTIONS.rail);
  await camera(page, "#rail", 1.6);
  await hold(2800);
  await camera(page, null);

  // ---- 5. I'm lost
  await fast(2);
  await waitFor(async () => (await okLines(page)) >= 5);
  await fast(1);
  await caption(page, CAPTIONS.lost);
  await click(page, "#lostBtn");
  await waitFor(notLoading(page, "#recapBody"), 30_000);
  await hold(4000);
  await closeDialog(page, "recapDialog");

  // ---- 6. The name call (it may already be waiting)
  await caption(page, CAPTIONS.alert);
  if (!(await page.evaluate(() => window.__demoAlertSeen))) {
    // The name is in the 9th of 13 sentences: wait until a little after it should have been heard.
    await fast(2);
    const deadline = Math.max(8_000, lessonEndsAt - Date.now() - lessonSeconds * 250);
    await page.locator("#alertDialog[open]").waitFor({ timeout: deadline }).catch(() => log("no name alert seen"));
    await fast(1);
  }
  await hold(4500);
  if (await page.locator("#alertDialog[open]").count()) await click(page, "#alertDialog button");

  // ---- 7. Rest eyes while the lesson goes on
  await caption(page, CAPTIONS.rest);
  await click(page, "#tiredBtn");
  await hold(1200);
  await fast(3);
  await waitFor(async () => (await page.locator(".tired-item.cue-task").count()) >= 1, Math.max(5_000, lessonEndsAt - Date.now() + 8_000));
  await fast(1);
  await camera(page, ".tired-list", 1.3);
  await hold(2800);
  await camera(page, null);
  await fast(3);
  await untilLessonEnd(-1500);
  await fast(1);
  await click(page, "#tiredBtn");
  await caption(page, CAPTIONS.back);
  if (await page.locator("#recapDialog[open]").count()) {
    await waitFor(notLoading(page, "#recapBody"), 30_000);
    await hold(4500);
    await closeDialog(page, "recapDialog");
  }
  await fast(3);
  await untilLessonEnd(3500);
  await fast(1);
  await click(page, "#startBtn"); // pause listening
  log("lesson finished");

  // ---- 8. Homework
  await caption(page, CAPTIONS.homework);
  await click(page, "#tasksBtn");
  await hold(4500);
  await closeDialog(page, "tasksDialog");

  // ---- 9. Lesson notes and quiz
  await caption(page, CAPTIONS.notes);
  await click(page, "#endBtn");
  await fast(2);
  await page.locator("#packBody .summary").first().waitFor({ timeout: 60_000 }).catch(() => log("notes did not arrive"));
  await fast(1);
  await hold(3200);
  const quiz = page.locator("#packBody .quiz-q");
  if (await quiz.count()) {
    await quiz.first().scrollIntoViewIfNeeded();
    await hold(1000);
    const n = Math.min(2, await quiz.count());
    for (let i = 0; i < n; i++) await click(page, `#packBody .quiz-q >> nth=${i} >> .option >> nth=1`);
    await click(page, "#packBody .quiz + button");
    await hold(3500);
  }
  await closeDialog(page, "packDialog");

  // ---- 10. Designed for everyone
  await caption(page, CAPTIONS.access);
  await click(page, "#settingsBtn");
  await page.selectOption("#themeSelect", "contrast");
  await hold(1200);
  await closeDialog(page, "settingsDialog");
  await camera(page, ".strip", 1.25);
  await click(page, "#sizeUp");
  await click(page, "#sizeUp");
  await camera(page, null);
  await hold(2200);
  await caption(page, "");

  // ---- 11. Results and end card
  await card(page, { html: `<div class="l l1">${CAPTIONS.accuracyTitle}</div><div class="stats l l2"><div class="stat"><b>28/28</b><span>${CAPTIONS.statCaught}</span></div><div class="stat"><b>97%</b><span>${CAPTIONS.statPrecision}</span></div><div class="stat"><b>&lt;1 s</b><span>${CAPTIONS.statLatency}</span></div></div>` }, 5200 * pace);
  await card(page, { html: `<img src="icon.svg" class="l" alt=""><div class="l l1">ClassCue</div><div class="l l2">${CAPTIONS.outro}</div><div class="l l3">classcue-xi.vercel.app · github.com/versex-arch/ClassCue</div>` }, 5200 * pace);
}
