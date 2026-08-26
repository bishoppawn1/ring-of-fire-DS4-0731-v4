import { test } from 'node:test';
import assert from 'node:assert/strict';

import { hashString, createRng, deriveStreams } from '../src/core/rng.js';

// Golden values computed with a reference Python implementation
// (mulberry32 + FNV-1a, mod-2^32 arithmetic). See
// /tmp/ring-of-fire-evidence/t1/golden-values.txt
const M32_GOLDEN = [
  0.3588899802416563,
  0.10590326134115458,
  0.675290479324758,
  0.9179345588199794,
  0.10157715040259063,
  0.30100292386487126,
  0.02499035419896245,
  0.4663846483454108,
  0.4331261452753097,
  0.5474899902474135,
];

test('mulberry32 golden sequence matches reference', () => {
  const rng = createRng(0x9e3779b9);
  for (let i = 0; i < 10; i++) {
    assert.equal(rng.next(), M32_GOLDEN[i], `draw ${i}`);
  }
});

test('FNV-1a golden hash', () => {
  assert.equal(hashString('hello'), 1335831723);
  assert.equal(hashString('ring-of-fire:daily:2026-08-26'), 4161337737);
});

test('zero seed guard', () => {
  const rng = createRng(0);
  const draws = [];
  for (let i = 0; i < 10; i++) draws.push(rng.next());
  assert.notEqual(draws[0], 0);
  assert.ok(draws.some((d) => d !== 0));
  // Guard maps seed 0 to 0x9e3779b9, so the sequence matches that seed.
  const ref = createRng(0x9e3779b9);
  for (let i = 0; i < 10; i++) {
    assert.equal(draws[i], ref.next(), `draw ${i}`);
  }
});

test('string seeds hash to the same sequence and are stored', () => {
  const fromString = createRng('hello');
  const fromHash = createRng(hashString('hello'));
  assert.deepEqual(
    [fromString.next(), fromString.next()],
    [fromHash.next(), fromHash.next()],
  );
  assert.equal(createRng('hello').seed, 'hello');
  assert.equal(createRng(42).seed, 42);
});

test('branch(label) derives an independent stream without consuming a draw', () => {
  const parent = createRng(5);
  const stateBefore = parent.state;
  const child = parent.branch('foo');
  assert.equal(parent.state, stateBefore, 'branch must not consume a parent draw');

  // Contract: branch(label) === createRng(hashString(String(seed) + ':' + label))
  const reference = createRng(hashString('5:foo'));
  assert.deepEqual(
    [child.next(), child.next(), child.next()],
    [reference.next(), reference.next(), reference.next()],
  );
});

test('branch streams are independent', () => {
  const spawn = createRng('x').branch('spawn');
  const pattern = createRng('x').branch('pattern');
  const control = createRng('x').branch('spawn');

  const expected = [control.next(), control.next(), control.next()];
  const interleaved = [
    spawn.next(), pattern.next(),
    spawn.next(), pattern.next(),
    spawn.next(), pattern.next(),
  ];
  assert.deepEqual(interleaved.filter((_, i) => i % 2 === 0), expected);
});

test('deriveStreams fixed order', () => {
  const s1 = deriveStreams('x');
  const s2 = deriveStreams('x');
  const labels = ['spawn', 'pattern', 'wave', 'boss', 'misc'];

  // Two calls yield identical per-stream sequences.
  for (const label of labels) {
    assert.deepEqual(
      [s1[label].next(), s1[label].next()],
      [s2[label].next(), s2[label].next()],
      `stream ${label}`,
    );
  }

  // The 5 streams differ from each other.
  const firstDraws = labels.map((label) => s1[label].next());
  assert.equal(new Set(firstDraws).size, 5);

  // deriveStreams(seed).spawn === createRng(seed).branch('spawn')
  // (fresh streams — s1's streams were consumed above)
  const fresh = deriveStreams('x');
  const branchSpawn = createRng('x').branch('spawn');
  assert.equal(fresh.spawn.next(), branchSpawn.next());
});

test('int/float/bool/pick/weighted ranges', () => {
  const rng = createRng(42);
  for (let i = 0; i < 200; i++) {
    const n = rng.int(1, 6);
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 6, `int in [1,6], got ${n}`);
    const f = rng.float(-1, 1);
    assert.ok(f >= -1 && f < 1, `float in [-1,1), got ${f}`);
    const b = rng.bool();
    assert.ok(b === true || b === false);
    const p = rng.pick(['a', 'b', 'c']);
    assert.ok(['a', 'b', 'c'].includes(p), `pick from array, got ${p}`);
  }

  // bool(p): deterministic edges.
  assert.equal(createRng(1).bool(0), false);
  assert.equal(createRng(1).bool(1), true);

  // weighted: zero-weight option is never picked.
  const w = createRng(7);
  for (let i = 0; i < 100; i++) {
    assert.notEqual(w.weighted([{ w: 1, value: 'a' }, { w: 0, value: 'b' }]), 'b');
  }
  const w2 = createRng(7).weighted([{ w: 5, value: 'x' }, { w: 1, value: 'y' }]);
  assert.ok(w2 === 'x' || w2 === 'y');
});

test('derived methods consume exactly one draw', () => {
  const methods = [
    (r) => r.int(0, 100),
    (r) => r.float(0, 1),
    (r) => r.bool(),
    (r) => r.pick([1, 2, 3]),
    (r) => r.weighted([{ w: 1, value: 1 }, { w: 1, value: 2 }]),
  ];
  for (const method of methods) {
    const control = createRng(99);
    const probe = createRng(99);
    control.next(); // control consumes draw 0
    method(probe); // probe must consume exactly draw 0
    assert.equal(probe.next(), control.next(), `one-draw consumption`);
  }
});
