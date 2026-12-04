// Astral Chart — the sector itself: stars, nebulae, planets, depots, the beacon
// and the asteroid belts. buildWorld is deterministic: the same seed always
// builds the same sector, so a screenshot can be reproduced.

import { WORLD, SITES, DEPOTS, BEACON, ASTEROID_BELTS, NEBULAE } from './config.js';
import { makeRandom, rangeRandom } from './random.js';

export function buildWorld() {
  const random = makeRandom(WORLD.seed);

  // Three parallax star layers: far, mid and near, each a scatter of points
  // inside one tile that wraps with the camera.
  const starLayers = [0.25, 0.5, 0.85].map((parallax, layer) => {
    const count = 130 - layer * 30;
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: random() * 2560,
        y: random() * 1440,
        size: rangeRandom(random, 0.6, 1.4 + layer),
        bright: rangeRandom(random, 0.35, 1),
        tint: random() < 0.12 ? '180, 210, 255' : random() < 0.22 ? '255, 220, 170' : '255, 255, 255',
        twinkle: rangeRandom(random, 0, Math.PI * 2),
      });
    }
    return { parallax, stars };
  });

  const nebulae = NEBULAE.map((n) => ({ ...n }));

  const sites = SITES.map((s) => ({
    ...s,
    charted: false,
    // A few surface marks per planet, seeded so they never move.
    marks: Array.from({ length: 9 }, () => ({
      angle: random() * Math.PI * 2,
      dist: random() * 0.72,
      size: rangeRandom(random, 0.05, 0.16),
    })),
    bandPhase: random() * Math.PI * 2,
  }));

  const depots = DEPOTS.map((d) => ({ ...d }));

  const asteroids = [];
  for (const belt of ASTEROID_BELTS) {
    for (let i = 0; i < belt.count; i++) {
      const angle = random() * Math.PI * 2;
      const dist = Math.sqrt(random()) * belt.radius;
      asteroids.push({
        x: belt.x + Math.cos(angle) * dist,
        y: belt.y + Math.sin(angle) * dist,
        radius: rangeRandom(random, 9, 26),
        spin: rangeRandom(random, -0.6, 0.6),
        angle: random() * Math.PI * 2,
        driftX: rangeRandom(random, -6, 6),
        driftY: rangeRandom(random, -6, 6),
        vertices: Array.from({ length: 8 }, (_, k) => ({
          angle: (k / 8) * Math.PI * 2,
          r: rangeRandom(random, 0.72, 1.08),
        })),
      });
    }
  }

  return {
    width: WORLD.width,
    height: WORLD.height,
    starLayers,
    nebulae,
    sites,
    depots,
    beacon: { ...BEACON },
    asteroids,
  };
}

// Distance in "km" as the fiction shows it: 10 px to a kilometre.
export function distanceKm(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by) / 10;
}

export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const site of world.sites) {
    const d = Math.hypot(site.x - x, site.y - y) - site.radius;
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best;
}
