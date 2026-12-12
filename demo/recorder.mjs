// High-quality screen recorder for the demo.
// Grabs JPEG frames from the browser as fast as it can, at full output resolution (the page is
// drawn at 4/3 scale, so a 1440x810 layout becomes a sharp 1920x1080 frame), and pipes them to
// ffmpeg at a steady frame rate. setSpeed(n) keeps only every n-th tick,
// so boring stretches play back n times faster ("2×" badge on screen says so).

import { spawn, spawnSync } from "node:child_process";

/**
 * ffmpeg builds differ (Playwright ships a minimal one, and it changes between versions),
 * so ask this one which video encoders it has and pick the best available.
 */
export function pickEncoder(ffmpeg) {
  const r = spawnSync(ffmpeg, ["-hide_banner", "-encoders"], { encoding: "utf8" });
  const list = `${r.stdout || ""}${r.stderr || ""}`;
  const has = (name) => new RegExp(`^\\s*V\\S*\\s+${name}\\s`, "m").test(list);
  if (has("libx264")) return { name: "H.264", ext: "mp4", args: ["-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart"] };
  if (has("libvpx-vp9")) return { name: "VP9", ext: "webm", args: ["-c:v", "libvpx-vp9", "-b:v", "10M", "-deadline", "realtime", "-cpu-used", "8", "-row-mt", "1", "-pix_fmt", "yuv420p"] };
  if (has("libvpx")) return { name: "VP8", ext: "webm", args: ["-c:v", "libvpx", "-b:v", "14M", "-qmin", "0", "-qmax", "30", "-crf", "6", "-deadline", "realtime", "-cpu-used", "4", "-auto-alt-ref", "0"] };
  // Last resort: keep the JPEG frames as they are (no re-encoding, top quality, bigger file).
  return { name: "Motion JPEG (no re-encoding)", ext: "mkv", args: ["-c:v", "copy"] };
}

export async function startRecorder(page, { ffmpeg, out, encoder = pickEncoder(ffmpeg), fps = 30, width = 1920, height = 1080, log = () => {} }) {
  let capturing = true;
  const cdp = await page.context().newCDPSession(page);
  const vp = page.viewportSize();
  const clip = { x: 0, y: 0, width: vp.width, height: vp.height, scale: width / vp.width };
  let last = null;
  let grabbed = 0;
  const grabLoop = (async () => {
    while (capturing) {
      try {
        const r = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 85, clip, optimizeForSpeed: true });
        last = Buffer.from(r.data, "base64");
        grabbed++;
      } catch {
        await new Promise((res) => setTimeout(res, 30));
      }
    }
  })();
  const startedAt = Date.now();

  const proc = spawn(ffmpeg, [
    "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "pipe:0",
    "-an", ...encoder.args, "-threads", "8",
    "-y", out,
  ], { stdio: ["pipe", "ignore", "pipe"] });
  let ffErr = "";
  proc.stderr.on("data", (d) => { ffErr += d; });
  proc.stdin.on("error", () => {});
  let exited = false;
  let stopping = false;
  const exit = new Promise((resolve) => proc.on("close", (code) => {
    exited = true;
    if (!stopping) log(`The video encoder stopped during recording (code ${code}). ${ffErr.trim().slice(0, 300)}`);
    resolve(code);
  }));
  // If the encoder can't start (e.g. the output file is open in a video player), stop right away.
  await new Promise((r) => setTimeout(r, 800));
  if (exited) {
    capturing = false;
    throw new Error(`The video encoder stopped at once. Is an old video open in a player? Details: ${ffErr.trim().slice(0, 300) || "none"}`);
  }

  let speed = 1;
  let tick = 0;
  let written = 0;
  let dropped = 0;
  const timer = setInterval(() => {
    tick++;
    if (!last || tick % speed !== 0) return;
    if (proc.stdin.writableNeedDrain) { dropped++; return; } // encoder busy: skip rather than pile up memory
    proc.stdin.write(last);
    written++;
  }, 1000 / fps);

  return {
    setSpeed(n) { speed = Math.max(1, Math.round(n)); },
    get failed() { return exited && !stopping; },
    async stop() {
      stopping = !exited;
      clearInterval(timer);
      capturing = false;
      await grabLoop;
      const grabFps = grabbed / ((Date.now() - startedAt) / 1000);
      if (grabFps < fps * 0.6) log(`Note: the browser gave ${grabFps.toFixed(0)} frames per second, so motion may look a little choppy.`);
      proc.stdin.end();
      const code = await Promise.race([exit, new Promise((r) => setTimeout(() => { proc.kill(); r("timeout"); }, 120_000))]);
      if (code !== 0) throw new Error(`ffmpeg failed: ${ffErr.slice(0, 400)}`);
      if (dropped > written * 0.05) log(`Note: ${dropped} frames were skipped because the encoder was busy.`);
      return written / fps;
    },
  };
}
