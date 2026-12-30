// Pure gesture logic: hand landmarks in, gesture state + events out. No DOM.
// Landmark indices: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker

export const CONFIG = {
  pinchOn: 0.42, // thumb-index gap / palm length that counts as a pinch
  pinchOff: 0.6, // must reopen past this before the next pinch
  swipeWindow: 600, // ms; longer accepts slower swipes
  openDistance: 0.3, // palm lengths travelled down within the window
  closeDistance: 0.8, // the same, upward; longer so aiming does not close the menu
  swipeCooldown: 900, // ms, so the hand's return stroke is not a second swipe
  lostGrace: 250, // ms of lost tracking or misread fingers tolerated (fast swipes blur the image)
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

/**
 * Classify one frame. `aspect` is video width / height. `world` is the same hand in 3D
 * metres: finger shape is read from it, because a hand pointing at the camera looks
 * foreshortened in the image and its 2D proportions are wrong.
 */
export function readPose(landmarks, aspect, world) {
  const p = landmarks.map(({ x, y }) => ({ x: x * aspect, y }));
  const palm = dist(p[0], p[9]) || 1e-6;
  const w = world ?? p;
  const extended = (tip, pip) => dist(w[tip], w[0]) > dist(w[pip], w[0]) * 1.1;
  // In a fist the thumb also rests on the index finger; its tip is then curled in to the palm.
  const indexReaching = dist(w[8], w[0]) > dist(w[5], w[0]);
  return {
    palm,
    tip: p[8],
    gap: indexReaching ? dist(w[4], w[8]) / (dist(w[0], w[9]) || 1e-6) : Infinity,
    indexOut: extended(8, 6),
    twoFingers: extended(8, 6) && extended(12, 10),
  };
}

export class GestureEngine {
  constructor(config = {}) {
    this.config = { ...CONFIG, ...config };
    this.reset();
  }

  reset() {
    this.pinching = false;
    this.trail = [];
    this.cooldownUntil = -Infinity;
    this.lastSeen = -Infinity;
    this.lastPosed = -Infinity;
  }

  /**
   * `swipe` is the only direction that counts right now ('down' or 'up'), so lowering
   * the hand to prepare an upward swipe neither triggers nor starts the cooldown.
   * @returns {{pinching: boolean, gap: number, twoFingers: boolean, events: string[]}}
   */
  update(landmarks, aspect, now, swipe, world) {
    const c = this.config;
    const events = [];
    if (!landmarks) {
      if (now - this.lastSeen > c.lostGrace) {
        this.pinching = false;
        this.trail = [];
      }
      return { pinching: this.pinching, gap: Infinity, twoFingers: false, events };
    }
    this.lastSeen = now;
    const pose = readPose(landmarks, aspect, world);

    if (!this.pinching && pose.gap < c.pinchOn) {
      this.pinching = true;
      events.push('pinch');
    } else if (this.pinching && pose.gap > c.pinchOff) {
      this.pinching = false;
    }

    // Opening takes just the index finger. Closing takes two, since one is used for aiming.
    const posed = swipe === 'down' ? pose.indexOut : pose.twoFingers;
    if (posed) this.lastPosed = now;
    if (this.pinching || now - this.lastPosed > c.lostGrace || now < this.cooldownUntil) {
      this.trail = [];
    } else if (posed) {
      this.trail.push({ ...pose.tip, t: now });
      this.trail = this.trail.filter((s) => now - s.t <= c.swipeWindow);
      const sign = swipe === 'down' ? 1 : -1;
      const from = this.trail.reduce((a, b) => (sign * b.y < sign * a.y ? b : a));
      const needed = swipe === 'down' ? c.openDistance : c.closeDistance;
      const travel = sign * (pose.tip.y - from.y);
      if (travel > needed * pose.palm && travel > 2 * Math.abs(pose.tip.x - from.x)) {
        events.push(`swipe-${swipe}`);
        this.trail = [];
        this.cooldownUntil = now + c.swipeCooldown;
      }
    }
    return { pinching: this.pinching, gap: pose.gap, twoFingers: pose.twoFingers, events };
  }
}

/** One Euro filter: steady when the hand is still, low lag when it moves. */
export class OneEuro {
  constructor(minCutoff = 1.4, beta = 0.004, dCutoff = 1) {
    Object.assign(this, { minCutoff, beta, dCutoff });
    this.reset();
  }

  reset() {
    this.t = null;
  }

  filter(x, now) {
    if (this.t === null || now <= this.t) {
      if (this.t === null) [this.x, this.dx, this.t] = [x, 0, now];
      return this.x;
    }
    const dt = (now - this.t) / 1000;
    const alpha = (cutoff) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    this.dx += alpha(this.dCutoff) * ((x - this.x) / dt - this.dx);
    this.x += alpha(this.minCutoff + this.beta * Math.abs(this.dx)) * (x - this.x);
    this.t = now;
    return this.x;
  }
}
