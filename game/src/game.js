// Astral Chart — the game itself: phases, scanning, refuelling, collisions,
// docking, the camera and the HUD. game.js owns the rules; render.js owns
// the pixels; the ship, world and log modules own their own state.

import { SHIP_TUNING, BEACON } from './config.js';
import { buildWorld, distanceKm, nearestSite } from './world.js';
import { createShip, resetShip, stepShip, shipSpeed, damageShip } from './ship.js';
import { createLog, addLogEntry, recentEntries, formatMissionTime } from './log.js';
import { renderScene, renderMinimap } from './render.js';

export function createGame(canvas, minimapCanvas, input, audio, hud) {
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    minimapCtx: minimapCanvas.getContext('2d'),
    input,
    audio,
    hud,
    world: buildWorld(),
    ship: createShip(),
    log: createLog(),
    phase: 'menu', // menu | playing | paused | won | lost
    missionTime: 0,
    camera: { x: 0, y: 0 },
    view: { w: canvas.width, h: canvas.height },
    navTarget: null,
    scan: { active: false, target: null, progress: 0 },
    refuelling: false,
    strandedTimer: 0,
    lowFuelWarned: false,
    endReason: '',
    endStats: null,
    hoveredSite: null,
    lastTime: 0,
  };
  centreCamera(game);
  return game;
}

function centreCamera(game) {
  const { camera, view, world, ship } = game;
  camera.x = ship.x - view.w / 2;
  camera.y = ship.y - view.h / 2;
  camera.x = Math.max(-80, Math.min(world.width - view.w + 80, camera.x));
  camera.y = Math.max(-80, Math.min(world.height - view.h + 80, camera.y));
}

function chartedCount(game) {
  return game.world.sites.filter((s) => s.charted).length;
}

export function startRun(game) {
  resetShip(game.ship);
  game.world = buildWorld();
  game.log = createLog();
  game.phase = 'playing';
  game.missionTime = 0;
  game.navTarget = null;
  game.scan = { active: false, target: null, progress: 0 };
  game.refuelling = false;
  game.strandedTimer = 0;
  game.lowFuelWarned = false;
  game.endReason = '';
  game.endStats = null;
  centreCamera(game);
  addLogEntry(game.log, 0, 'Launch', 'Kestrel away from the Home Beacon. Six sites to chart, then come home.', 'info');
  game.audio.unlock();
  updateHud(game);
  renderLog(game);
}

// --- scanning ---------------------------------------------------------------

function tryStartScan(game) {
  const { ship, world } = game;
  const site = nearestSite(world, ship.x, ship.y, SHIP_TUNING.scanRange);
  if (!site) return false;
  if (site.charted) {
    addLogEntry(game.log, game.missionTime, site.name, 'Already charted. Nothing new under this sun.', 'info');
    return false;
  }
  if (shipSpeed(ship) > SHIP_TUNING.scanSpeedLimit) {
    addLogEntry(game.log, game.missionTime, 'Scan failed', `${site.name}: too fast for a lock. Brake below ${SHIP_TUNING.scanSpeedLimit} m/s.`, 'warn');
    game.audio.alarm();
    return false;
  }
  if (ship.fuel < SHIP_TUNING.scanCost) {
    addLogEntry(game.log, game.missionTime, 'Scan failed', 'Not enough fuel to run the survey sweep.', 'warn');
    game.audio.alarm();
    return false;
  }
  ship.fuel -= SHIP_TUNING.scanCost;
  game.scan = { active: true, target: site, progress: 0 };
  game.audio.scanPing();
  return true;
}

function updateScan(game, dt) {
  const { scan, ship } = game;
  if (!scan.active || !scan.target) return;
  const target = scan.target;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  if (dist > SHIP_TUNING.scanRange || shipSpeed(ship) > SHIP_TUNING.scanSpeedLimit + 40) {
    scan.active = false;
    scan.target = null;
    scan.progress = 0;
    addLogEntry(game.log, game.missionTime, 'Scan lost', `${target.name}: lock broken. Hold position and try again.`, 'warn');
    return;
  }
  scan.progress += dt / SHIP_TUNING.scanTime;
  if (scan.progress >= 1) {
    scan.active = false;
    scan.target = null;
    scan.progress = 0;
    target.charted = true;
    ship.credits += target.bounty;
    addLogEntry(game.log, game.missionTime, `✓ ${target.name} charted`, `${target.blurb} Bounty +${target.bounty} cr.`, 'find');
    game.audio.discovery();
    renderLog(game);
    if (chartedCount(game) === game.world.sites.length) {
      addLogEntry(game.log, game.missionTime, 'Sector complete', 'All six sites charted. Bring her home to the beacon, pilot.', 'find');
    }
  }
}

// --- refuelling, docking, collisions ----------------------------------------

function updateRefuel(game, dt) {
  const { ship, world } = game;
  game.refuelling = false;
  if (!game.input.refuelHeld) return;
  let depot = null;
  for (const d of world.depots) {
    if (Math.hypot(d.x - ship.x, d.y - ship.y) - d.radius < SHIP_TUNING.refuelRange) {
      depot = d;
      break;
    }
  }
  if (!depot) return;
  if (ship.fuel >= SHIP_TUNING.fuelMax) return;
  const wanted = SHIP_TUNING.refuelRate * dt;
  const affordable = ship.credits / SHIP_TUNING.refuelPrice;
  const amount = Math.min(wanted, SHIP_TUNING.fuelMax - ship.fuel, affordable);
  if (amount <= 0) return;
  ship.fuel += amount;
  ship.credits -= amount * SHIP_TUNING.refuelPrice;
  game.refuelling = true;
}

function tryDock(game) {
  const { ship, world } = game;
  const dist = Math.hypot(BEACON.x - ship.x, BEACON.y - ship.y) - BEACON.radius;
  if (dist > SHIP_TUNING.dockRange) return false;
  if (chartedCount(game) < world.sites.length) {
    const left = world.sites.length - chartedCount(game);
    addLogEntry(game.log, game.missionTime, 'Beacon', `${left} site${left > 1 ? 's' : ''} still uncharted. The survey is not done.`, 'warn');
    game.audio.alarm();
    return false;
  }
  endRun(game, 'won', 'Sector charted. The Kestrel came home.');
  return true;
}

function updateCollisions(game, nowMs) {
  const { ship, world } = game;
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const minDist = rock.radius + SHIP_TUNING.radius;
    if (dist >= minDist || dist === 0) continue;
    if (damageShip(ship, SHIP_TUNING.asteroidDamage, nowMs)) {
      // Bounce off the rock and shake the drift.
      const nx = dx / dist;
      const ny = dy / dist;
      ship.vx = nx * 120 + rock.driftX;
      ship.vy = ny * 120 + rock.driftY;
      addLogEntry(game.log, game.missionTime, 'Hull hit', `Asteroid strike: −${SHIP_TUNING.asteroidDamage}% hull. Hull at ${Math.round(ship.hull)}%.`, 'warn');
      game.audio.thud();
      renderLog(game);
      if (ship.hull <= 0) {
        endRun(game, 'lost', 'Hull breach. The Kestrel broke apart in the belt.');
      }
    }
  }
}

function updateAsteroids(game, dt) {
  for (const rock of game.world.asteroids) {
    rock.x += rock.driftX * dt;
    rock.y += rock.driftY * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 0 || rock.x > game.world.width) rock.driftX *= -1;
    if (rock.y < 0 || rock.y > game.world.height) rock.driftY *= -1;
  }
}

// --- win / lose --------------------------------------------------------------

function scoreRun(game) {
  const timeBonus = Math.max(0, Math.round(1200 - game.missionTime));
  return {
    credits: Math.round(game.ship.credits),
    fuel: Math.round(game.ship.fuel),
    hull: Math.round(game.ship.hull),
    time: formatMissionTime(game.missionTime),
    timeBonus,
    total: Math.round(game.ship.credits) + Math.round(game.ship.fuel) * 2 + Math.round(game.ship.hull) + timeBonus,
  };
}

function endRun(game, outcome, reason) {
  game.phase = outcome;
  game.endReason = reason;
  game.endStats = scoreRun(game);
  game.audio.setThrust(false);
  if (outcome === 'won') game.audio.win();
  else game.audio.lose();
  addLogEntry(game.log, game.missionTime, outcome === 'won' ? '★ Mission complete' : '✖ Mission failed', reason, outcome === 'won' ? 'find' : 'warn');
  renderLog(game);
  updateHud(game);
}

// --- input handling -----------------------------------------------------------

function handleClick(game) {
  const click = game.input.click;
  if (!click) return;
  game.input.click = null;
  if (game.phase !== 'playing') return;
  const wx = click.x + game.camera.x;
  const wy = click.y + game.camera.y;
  // Pick the nearest clickable thing within a generous radius.
  const candidates = [];
  for (const site of game.world.sites) candidates.push({ kind: 'site', obj: site });
  for (const depot of game.world.depots) candidates.push({ kind: 'depot', obj: depot });
  candidates.push({ kind: 'beacon', obj: { ...game.world.beacon, name: 'Home Beacon' } });
  let best = null;
  let bestDist = 110;
  for (const c of candidates) {
    const d = Math.hypot(c.obj.x - wx, c.obj.y - wy) - (c.obj.radius || 50);
    if (d < bestDist) {
      bestDist = d;
      best = c.obj;
    }
  }
  if (best) {
    game.navTarget = best;
    game.audio.blip();
  }
}

function updateHover(game) {
  const { x, y } = game.input.hover;
  const wx = x + game.camera.x;
  const wy = y + game.camera.y;
  let found = null;
  for (const site of game.world.sites) {
    if (Math.hypot(site.x - wx, site.y - wy) < site.radius + 24) {
      found = site;
      break;
    }
  }
  game.hoveredSite = found;
  const tip = game.hud.tooltip;
  if (found && game.phase === 'playing') {
    tip.style.display = 'block';
    tip.style.left = `${x + 14}px`;
    tip.style.top = `${y + 12}px`;
    const status = found.charted ? 'CHARTED ✓' : 'UNCHARTED — press E in range to scan';
    tip.textContent = `${found.name} — ${Math.round(distanceKm(found.x, found.y, game.ship.x, game.ship.y))} km · ${status}`;
  } else {
    tip.style.display = 'none';
  }
}

// --- HUD and log panel ---------------------------------------------------------

export function updateHud(game) {
  const { ship, hud } = game;
  hud.fuelBar.style.width = `${(ship.fuel / SHIP_TUNING.fuelMax) * 100}%`;
  hud.fuelBar.classList.toggle('low', ship.fuel < 20);
  hud.fuelText.textContent = `${Math.round(ship.fuel)} / ${SHIP_TUNING.fuelMax}`;
  hud.hullBar.style.width = `${(ship.hull / SHIP_TUNING.hullMax) * 100}%`;
  hud.hullBar.classList.toggle('low', ship.hull < 30);
  hud.hullText.textContent = `${Math.round(ship.hull)}%`;
  hud.creditsText.textContent = `${Math.round(ship.credits)} cr`;
  hud.sitesText.textContent = `${chartedCount(game)} / ${game.world.sites.length}`;
  hud.timeText.textContent = formatMissionTime(game.missionTime);
  hud.scanHint.textContent = game.scan.active
    ? `SCANNING ${game.scan.target.name} — ${Math.round(game.scan.progress * 100)}%`
    : game.refuelling
      ? 'REFUELLING…'
      : ship.fuel < 20
        ? '⚠ LOW FUEL — reach a fuel cache'
        : '';
}

export function renderLog(game) {
  const list = game.hud.logList;
  list.innerHTML = '';
  for (const entry of recentEntries(game.log, 8)) {
    const item = document.createElement('div');
    item.className = `log-entry log-${entry.kind}`;
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = entry.time;
    const title = document.createElement('span');
    title.className = 'log-title';
    title.textContent = entry.title;
    const body = document.createElement('div');
    body.className = 'log-body';
    body.textContent = entry.body;
    item.append(time, title, body);
    list.appendChild(item);
  }
  if (game.log.entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'log-empty';
    empty.textContent = 'No discoveries yet. Fly to a planet and scan it.';
    list.appendChild(empty);
  }
}

// --- overlays ------------------------------------------------------------------

export function showOverlay(game, id) {
  for (const overlay of game.hud.overlays) overlay.classList.remove('show');
  const target = document.getElementById(id);
  if (target) target.classList.add('show');
}

export function fillEndOverlay(game) {
  const stats = game.endStats;
  const won = game.phase === 'won';
  document.getElementById('end-title').textContent = won ? '★ SECTOR CHARTED ★' : '✖ MISSION FAILED';
  document.getElementById('end-title').className = won ? 'end-win' : 'end-lose';
  document.getElementById('end-reason').textContent = game.endReason;
  document.getElementById('end-stats').innerHTML =
    `Sites charted <b>${chartedCount(game)} / ${game.world.sites.length}</b> · ` +
    `Credits <b>${stats.credits} cr</b> · Fuel <b>${stats.fuel}</b> · Hull <b>${stats.hull}%</b><br>` +
    `Mission time <b>${stats.time}</b> · Time bonus <b>+${stats.timeBonus}</b><br>` +
    `<span class="end-score">SCORE ${stats.total}</span>`;
}

// --- main step ------------------------------------------------------------------

export function stepGame(game, nowMs) {
  const dt = Math.min(0.05, Math.max(0.0001, (nowMs - game.lastTime) / 1000));
  game.lastTime = nowMs;

  if (game.input.pausePressed) {
    game.input.pausePressed = false;
    if (game.phase === 'playing') {
      game.phase = 'paused';
      showOverlay(game, 'pause-overlay');
    } else if (game.phase === 'paused') {
      game.phase = 'playing';
      showOverlay(game, null);
    }
  }
  if (game.input.mutePressed) {
    game.input.mutePressed = false;
    const muted = game.audio.toggleMute();
    game.hud.muteLabel.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
  }
  if (game.input.restartPressed) {
    game.input.restartPressed = false;
    if (game.phase === 'won' || game.phase === 'lost') startRun(game);
  }

  handleClick(game);
  updateHover(game);

  if (game.phase !== 'playing') {
    // Frozen world behind the overlays still renders, asteroids drift on.
    if (game.phase === 'menu') updateAsteroids(game, dt);
    renderScene(game.ctx, game, nowMs);
    renderMinimap(game.minimapCtx, game);
    return;
  }

  game.missionTime += dt;
  const { ship, input } = game;

  ship.thrusting = input.thrust;
  ship.turning = input.turn;
  ship.braking = input.brake;
  stepShip(ship, dt, game.world);
  game.audio.setThrust(ship.thrusting && ship.fuel > 0);

  if (input.interactPressed) {
    input.interactPressed = false;
    if (!game.scan.active) {
      if (!tryStartScan(game)) tryDock(game);
    }
  }
  updateScan(game, dt);
  updateRefuel(game, dt);
  updateCollisions(game, nowMs);
  updateAsteroids(game, dt);

  // Empty tanks: drift on borrowed time, then the run ends stranded.
  if (ship.fuel <= 0) {
    game.strandedTimer += dt;
    if (!game.lowFuelWarned) {
      game.lowFuelWarned = true;
      addLogEntry(game.log, game.missionTime, '⚠ Tanks dry', 'No fuel. Drifting… reach a cache or the run is over.', 'warn');
      game.audio.alarm();
      renderLog(game);
    }
    if (game.strandedTimer > SHIP_TUNING.strandedGrace) {
      endRun(game, 'lost', 'Out of fuel, adrift in the dark. The Kestrel never came home.');
    }
  } else {
    game.strandedTimer = 0;
    if (ship.fuel > 25) game.lowFuelWarned = false;
  }

  // Camera follows the ship smoothly.
  const targetX = ship.x - game.view.w / 2;
  const targetY = ship.y - game.view.h / 2;
  game.camera.x += (targetX - game.camera.x) * Math.min(1, dt * 5);
  game.camera.y += (targetY - game.camera.y) * Math.min(1, dt * 5);
  game.camera.x = Math.max(-80, Math.min(game.world.width - game.view.w + 80, game.camera.x));
  game.camera.y = Math.max(-80, Math.min(game.world.height - game.view.h + 80, game.camera.y));

  updateHud(game);
  renderScene(game.ctx, game, nowMs);
  renderMinimap(game.minimapCtx, game);

  if (game.phase === 'won' || game.phase === 'lost') {
    fillEndOverlay(game);
    showOverlay(game, 'end-overlay');
  }
}

export { chartedCount };
