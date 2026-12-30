import test from 'node:test';
import assert from 'node:assert/strict';
import { GestureEngine, OneEuro } from '../src/gestures.js';

// Upright hand, palm length 0.2. Options move the parts that matter.
function hand({ y = 0, x = 0, gap = 0.2, middle = true, fist = false } = {}) {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6 }));
  p[0] = { x: 0.5, y: 0.8 };
  p[5] = { x: 0.47, y: 0.6 };
  p[9] = { x: 0.5, y: 0.6 };
  p[6] = { x: 0.47, y: 0.5 };
  p[8] = fist ? { x: 0.47, y: 0.65 } : { x: 0.47, y: 0.4 };
  p[10] = { x: 0.5, y: 0.5 };
  p[12] = { x: 0.5, y: middle && !fist ? 0.38 : 0.65 };
  p[4] = { x: p[8].x - gap, y: p[8].y };
  return p.map((q) => ({ x: q.x + x, y: q.y + y }));
}

function run(engine, frames, { start = 0, swipe = 'down' } = {}) {
  return frames.flatMap((f, i) => engine.update(f, 1, start + i * 33, swipe).events);
}
const sweep = (from, to, opts = {}, n = 8) =>
  Array.from({ length: n }, (_, i) => hand({ ...opts, y: from + ((to - from) * i) / (n - 1) }));

test('two-finger swipe down opens, up closes', () => {
  assert.deepEqual(run(new GestureEngine(), sweep(-0.2, 0.15)), ['swipe-down']);
  assert.deepEqual(run(new GestureEngine(), sweep(0.15, -0.2), { swipe: 'up' }), ['swipe-up']);
});

test('return stroke straight after a swipe is ignored, a later one is not', () => {
  const e = new GestureEngine();
  assert.deepEqual(run(e, sweep(-0.2, 0.15)), ['swipe-down']);
  assert.deepEqual(run(e, sweep(0.15, -0.2), { start: 264, swipe: 'up' }), []);
  assert.deepEqual(run(e, sweep(0.15, -0.2), { start: 2000, swipe: 'up' }), ['swipe-up']);
});

test('lowering the hand first does not block the upward swipe', () => {
  const frames = [...sweep(-0.2, 0.15), ...sweep(0.15, -0.2)];
  assert.deepEqual(run(new GestureEngine(), frames, { swipe: 'up' }), ['swipe-up']);
});

test('one finger opens but does not close', () => {
  assert.deepEqual(run(new GestureEngine(), sweep(0, 0.12, { middle: false })), ['swipe-down']);
  assert.deepEqual(run(new GestureEngine(), sweep(0.15, -0.2, { middle: false }), { swipe: 'up' }), []);
});

test('a small, unhurried swipe opens', () => {
  assert.deepEqual(run(new GestureEngine(), sweep(0, 0.08, {}, 18)), ['swipe-down']);
});

test('drift, sideways movement and a fist are not a swipe', () => {
  assert.deepEqual(run(new GestureEngine(), sweep(0, 0.1, {}, 60)), []);
  assert.deepEqual(run(new GestureEngine(), sweep(-0.2, 0.15, { fist: true })), []);
  const sideways = Array.from({ length: 8 }, (_, i) => hand({ x: i * 0.05, y: i * 0.04 }));
  assert.deepEqual(run(new GestureEngine(), sideways), []);
});

test('a short flick opens, but closing needs a longer one', () => {
  assert.deepEqual(run(new GestureEngine(), sweep(0, 0.12)), ['swipe-down']);
  assert.deepEqual(run(new GestureEngine(), sweep(0.12, 0), { swipe: 'up' }), []);
});

test('swipe survives frames where the fingers are misread', () => {
  const f = sweep(0, 0.12);
  f[3] = hand({ y: 0.05, middle: false });
  f[5] = hand({ y: 0.08, middle: false });
  assert.deepEqual(run(new GestureEngine(), f), ['swipe-down']);
});

test('swipe survives a few frames of lost tracking', () => {
  const f = sweep(-0.2, 0.15);
  f[3] = f[4] = null;
  assert.deepEqual(run(new GestureEngine(), f), ['swipe-down']);
});

test('a pinch clicks once until released past the hysteresis band', () => {
  const gaps = [0.2, 0.06, 0.05, 0.1, 0.06, 0.15, 0.06];
  assert.deepEqual(run(new GestureEngine(), gaps.map((gap) => hand({ gap }))), ['pinch', 'pinch']);
});

test('a foreshortened hand is judged by its 3D shape', () => {
  const flat = hand({ gap: 0.04 }).map((q) => ({ x: q.x, y: 0.5 + (q.y - 0.5) * 0.2 }));
  const { events } = new GestureEngine().update(flat, 1, 0, 'up', hand({ gap: 0.04 }));
  assert.deepEqual(events, ['pinch']);
});

test('a fist is not a pinch', () => {
  assert.deepEqual(run(new GestureEngine(), [hand({ fist: true, gap: 0.01 })]), []);
});

test('OneEuro damps jitter and follows real movement', () => {
  const f = new OneEuro();
  let out;
  for (let i = 0; i < 60; i++) out = f.filter(500 + (i % 2 ? 4 : -4), i * 33);
  assert.ok(Math.abs(out - 500) < 2);
  for (let i = 60; i < 75; i++) out = f.filter(900, i * 33);
  assert.ok(Math.abs(out - 900) < 15);
});
