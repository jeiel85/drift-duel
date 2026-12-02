import { describe, expect, it } from 'vitest';
import { createQualityGovernor, FAST_FRAME, SLOW_FRAME, UP_AFTER, WINDOW } from '../src/game/quality.js';

const SLOW = SLOW_FRAME * 1.5; // ~27 fps
const FAST = 1 / 60;
const OK = (SLOW_FRAME + FAST_FRAME) / 2; // between the thresholds: no change either way

/** Feed `windows` decision windows of frames at frame time `dt`; returns every level change. */
function run(gov, dt, windows) {
  const changes = [];
  // Exactly n frames close each window: nudge dt so float sums cannot fall short.
  const n = Math.round(WINDOW / dt);
  const step = (WINDOW / n) * 1.000001;
  for (let i = 0; i < n * windows; i++) {
    const next = gov.sample(step);
    if (next !== null) changes.push(next);
  }
  return changes;
}

describe('adaptive quality governor', () => {
  it('starts at the best level and steps down one level per slow window', () => {
    const gov = createQualityGovernor(3);
    expect(gov.level).toBe(0);
    expect(run(gov, SLOW, 1)).toEqual([1]);
    expect(run(gov, SLOW, 1)).toEqual([2]);
    expect(run(gov, SLOW, 3)).toEqual([]); // already at the lowest level
    expect(gov.level).toBe(2);
  });

  it('steps back up after sustained fast frames instead of staying low for the session', () => {
    const gov = createQualityGovernor(3);
    run(gov, SLOW, 2);
    expect(gov.level).toBe(2);
    expect(run(gov, FAST, UP_AFTER - 1)).toEqual([]); // one short good spell is not enough
    expect(run(gov, FAST, 1)).toEqual([1]);
    expect(run(gov, FAST, UP_AFTER)).toEqual([0]);
    expect(run(gov, FAST, UP_AFTER * 3)).toEqual([]); // never above the best level
  });

  it('does not step up while frames are merely acceptable', () => {
    const gov = createQualityGovernor(3);
    run(gov, SLOW, 1);
    expect(run(gov, OK, UP_AFTER * 4)).toEqual([]);
    expect(gov.level).toBe(1);
  });

  it('a slow window resets the fast streak', () => {
    const gov = createQualityGovernor(3);
    run(gov, SLOW, 1);
    run(gov, FAST, UP_AFTER - 1);
    run(gov, OK, 1);
    expect(run(gov, FAST, UP_AFTER - 1)).toEqual([]);
    expect(run(gov, FAST, 1)).toEqual([0]);
  });

  it('waits longer before retrying a level that was too slow right after a step up', () => {
    const gov = createQualityGovernor(3);
    run(gov, SLOW, 1); // -> 1
    run(gov, FAST, UP_AFTER); // -> 0
    expect(run(gov, SLOW, 1)).toEqual([1]); // level 0 is too heavy here
    expect(run(gov, FAST, UP_AFTER)).toEqual([]); // so the next try needs a longer good spell
    expect(run(gov, FAST, UP_AFTER)).toEqual([0]);
  });

  it('a step up that held does not lengthen later waits', () => {
    const gov = createQualityGovernor(3);
    run(gov, SLOW, 1); // -> 1
    run(gov, FAST, UP_AFTER); // -> 0
    run(gov, OK, UP_AFTER); // level 0 held up
    expect(run(gov, SLOW, 1)).toEqual([1]);
    expect(run(gov, FAST, UP_AFTER)).toEqual([0]);
  });
});
