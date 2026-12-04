// Astral Chart — the survey ship: position, drift physics and damage.
// Thrust accelerates, nothing stops the ship on its own: flying here is about
// planning a burn and living with the drift afterwards.

import { SHIP_TUNING, START } from './config.js';

export function createShip() {
  return {
    x: START.x,
    y: START.y,
    vx: 0,
    vy: 0,
    angle: START.angle,
    fuel: START.fuel,
    hull: START.hull,
    credits: START.credits,
    thrusting: false,
    turning: 0,
    braking: false,
    invulnerableUntil: 0,
    flameFlicker: 0,
  };
}

export function resetShip(ship) {
  const fresh = createShip();
  Object.assign(ship, fresh);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// One physics step. dt is seconds. Returns the fuel burned this step.
export function stepShip(ship, dt, world) {
  const t = SHIP_TUNING;
  let burned = 0;

  if (ship.turning !== 0) {
    ship.angle += ship.turning * t.rotateSpeed * dt;
  }

  if (ship.thrusting && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * t.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * t.thrustAccel * dt;
    burned = t.thrustDrain * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
    ship.flameFlicker = 0.7 + Math.random() * 0.6;
  } else {
    ship.flameFlicker = Math.max(0, ship.flameFlicker - dt * 4);
  }

  if (ship.braking && shipSpeed(ship) > 1) {
    const speed = shipSpeed(ship);
    const brake = Math.min(t.brakeAccel * dt, speed);
    ship.vx -= (ship.vx / speed) * brake;
    ship.vy -= (ship.vy / speed) * brake;
    burned += t.thrustDrain * 0.5 * dt;
    ship.fuel = Math.max(0, ship.fuel - t.thrustDrain * 0.5 * dt);
  }

  // Gentle drag keeps top speed honest without killing the drift feel.
  const dragFactor = Math.max(0, 1 - t.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  const speed = shipSpeed(ship);
  if (speed > t.maxSpeed) {
    ship.vx = (ship.vx / speed) * t.maxSpeed;
    ship.vy = (ship.vy / speed) * t.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall: bounce back in, slowly, with a warning.
  const margin = 40;
  if (ship.x < margin) {
    ship.x = margin;
    ship.vx = Math.abs(ship.vx) * 0.4;
  }
  if (ship.x > world.width - margin) {
    ship.x = world.width - margin;
    ship.vx = -Math.abs(ship.vx) * 0.4;
  }
  if (ship.y < margin) {
    ship.y = margin;
    ship.vy = Math.abs(ship.vy) * 0.4;
  }
  if (ship.y > world.height - margin) {
    ship.y = world.height - margin;
    ship.vy = -Math.abs(ship.vy) * 0.4;
  }

  return burned;
}

export function damageShip(ship, amount, nowMs) {
  if (nowMs < ship.invulnerableUntil) return false;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerableUntil = nowMs + 1200;
  return true;
}
