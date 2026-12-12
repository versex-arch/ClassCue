import test from "node:test";
import assert from "node:assert/strict";
import { concatFloat32, encodeWav, isHallucination, buildPrompt, SegmentBuffer } from "../public/lib/core.js";

test("concatFloat32 joins chunks in order", () => {
  const out = concatFloat32([new Float32Array([1, 2]), new Float32Array([3])]);
  assert.deepEqual([...out], [1, 2, 3]);
});

test("encodeWav writes a valid 16 kHz mono PCM header", () => {
  const buf = encodeWav(new Float32Array([0, 1, -1]), 16000);
  const v = new DataView(buf);
  const str = (o, n) => String.fromCharCode(...new Uint8Array(buf, o, n));
  assert.equal(buf.byteLength, 44 + 6);
  assert.equal(str(0, 4), "RIFF");
  assert.equal(str(8, 4), "WAVE");
  assert.equal(v.getUint16(22, true), 1);
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getInt16(46, true), 32767);
  assert.equal(v.getInt16(48, true), -32768);
});

test("isHallucination drops Whisper silence artefacts but keeps real speech", () => {
  assert.equal(isHallucination(""), true);
  assert.equal(isHallucination(" ... "), true);
  assert.equal(isHallucination("Thank you for watching!"), true);
  assert.equal(isHallucination("Продолжение следует..."), true);
  assert.equal(isHallucination("Субтитры сделал DimaTorzok"), true);
  assert.equal(isHallucination("Open your books at page 42."), false);
  assert.equal(isHallucination("Домашнее задание — параграф пять."), false);
});

test("buildPrompt combines name and terms and caps length", () => {
  assert.equal(buildPrompt(" Daniyal ", "osmosis, mitosis"), "Daniyal, osmosis, mitosis");
  assert.equal(buildPrompt("", ""), "");
  assert.equal(buildPrompt("a", "x".repeat(1000)).length, 400);
});

function fakeTimers() {
  const timers = new Map(); let id = 0;
  return {
    setTimer: (fn) => { timers.set(++id, fn); return id; },
    clearTimer: (t) => timers.delete(t),
    runAll: () => { for (const [k, fn] of [...timers]) { timers.delete(k); fn(); } },
    count: () => timers.size,
  };
}

test("SegmentBuffer sends long segments immediately", () => {
  const flushed = []; const t = fakeTimers();
  const b = new SegmentBuffer({ minSeconds: 1, sampleRate: 10, onFlush: (s) => flushed.push(s.length), ...t });
  b.push(new Float32Array(15));
  assert.deepEqual(flushed, [15]);
  assert.equal(t.count(), 0);
});

test("SegmentBuffer merges short segments, and flushes leftovers after a pause", () => {
  const flushed = []; const t = fakeTimers();
  const b = new SegmentBuffer({ minSeconds: 1, sampleRate: 10, onFlush: (s, at) => flushed.push([s.length, at]), ...t });
  b.push(new Float32Array(4), 100);
  b.push(new Float32Array(4), 200);
  assert.deepEqual(flushed, []);
  b.push(new Float32Array(4), 300);           // 12 samples >= 10 → flush, latency measured from last segment
  assert.deepEqual(flushed, [[12, 300]]);
  b.push(new Float32Array(3), 400);
  t.runAll();                                  // nothing else said → timer flushes the short one
  assert.deepEqual(flushed, [[12, 300], [3, 400]]);
});
