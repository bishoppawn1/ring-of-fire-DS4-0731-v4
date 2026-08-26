import { test } from 'node:test';
import assert from 'node:assert/strict';

import { circleOverlap, hitRadius, within } from '../src/core/collision.js';

test('overlapping circles collide', () => {
  assert.equal(circleOverlap(0, 0, 5, 3, 0, 5), true);
});

test('tangent circles do not collide', () => {
  assert.equal(circleOverlap(0, 0, 5, 10, 0, 5), false);
});

test('separated circles do not collide', () => {
  assert.equal(circleOverlap(0, 0, 5, 20, 0, 5), false);
});

test('hitbox is 70% of visual radius', () => {
  assert.equal(hitRadius(10), 7);
  assert.equal(hitRadius(5), 3.5);
});

test('within checks point in circle', () => {
  assert.equal(within(0, 0, 5, 4, 0), true);
  assert.equal(within(0, 0, 5, 6, 0), false);
  assert.equal(within(0, 0, 5, 5, 0), false);
});
