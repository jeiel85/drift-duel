// Adaptive quality governor: steps rendering quality down when frames are slow
// and back up once they have been fast for a while, so one hiccup (a GC pause,
// a notification) does not pin a session to the lowest quality.

export const WINDOW = 2.5; // s of frames averaged per decision
export const SLOW_FRAME = 1 / 40; // average frame time above this steps quality down
export const FAST_FRAME = 1 / 55; // average frame time below this counts as headroom
export const UP_AFTER = 4; // fast windows in a row before stepping back up (10 s)
export const UP_AFTER_MAX = 48; // longest wait after repeated failed step-ups (2 min)

/**
 * @param {number} levels number of quality levels (0 = best, levels - 1 = lowest)
 * @returns {{ level: number, sample(dt: number): number | null }} sample() returns the new level when it changes
 */
export function createQualityGovernor(levels) {
  let level = 0;
  let time = 0;
  let frames = 0;
  let fastWindows = 0;
  let upAfter = UP_AFTER;
  let justRaised = false; // last change was a step up...
  let steadyWindows = 0; // ...and this many windows have passed without a slowdown since

  return {
    get level() {
      return level;
    },
    sample(dt) {
      time += dt;
      frames++;
      if (time < WINDOW) return null;
      const avg = time / frames;
      time = 0;
      frames = 0;
      if (avg > SLOW_FRAME) {
        fastWindows = 0;
        steadyWindows = 0;
        if (level >= levels - 1) return null;
        // Slow again right after a step up: that level is too heavy here, so wait
        // longer before trying it again instead of flip-flopping every few seconds.
        if (justRaised) upAfter = Math.min(upAfter * 2, UP_AFTER_MAX);
        justRaised = false;
        return ++level;
      }
      // A raised level that held up for a while counts as a success.
      if (justRaised && ++steadyWindows >= UP_AFTER) justRaised = false;
      if (avg < FAST_FRAME && level > 0) {
        if (++fastWindows < upAfter) return null;
        fastWindows = 0;
        justRaised = true;
        steadyWindows = 0;
        return --level;
      }
      fastWindows = 0;
      return null;
    },
  };
}
