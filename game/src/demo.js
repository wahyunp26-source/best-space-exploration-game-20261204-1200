// Astral Chart — screenshot staging (?shot=1..4). This only runs when the page
// is opened with a shot parameter: it puts the ship and the log into a real,
// playable mid-game state using the game's own systems, then lets the normal
// loop render it. No shot parameter, no staging — a normal launch.

import { addLogEntry } from './log.js';

function stageLog(game, entries) {
  for (const [time, title, body, kind] of entries) {
    addLogEntry(game.log, time, title, body, kind);
  }
}

function placeShip(game, x, y, angle, vx, vy) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.angle = angle;
  game.ship.vx = vx;
  game.ship.vy = vy;
  game.camera.x = x - game.view.w / 2;
  game.camera.y = y - game.view.h / 2;
  game.camera.x = Math.max(-80, Math.min(game.world.width - game.view.w + 80, game.camera.x));
  game.camera.y = Math.max(-80, Math.min(game.world.height - game.view.h + 80, game.camera.y));
}

function chartSite(game, id) {
  const site = game.world.sites.find((s) => s.id === id);
  if (site) site.charted = true;
  return site;
}

const STAGES = {
  // Cover: mid-flight past the ringed giant, engine burning, two sites charted.
  1(game) {
    const ember = chartSite(game, 'ember');
    const glacies = chartSite(game, 'glacies');
    game.ship.fuel = 74;
    game.ship.credits = 92;
    game.missionTime = 192;
    placeShip(game, 4520, 2620, -0.5, 120, 60);
    game.navTarget = game.world.sites.find((s) => s.id === 'verdant');
    game.input.demoThrust = true;
    stageLog(game, [
      [41, '✓ Ember charted', 'Magma seas under a cracked basalt crust. Bounty +35 cr.', 'find'],
      [128, '✓ Glacies charted', 'Liquid water beneath the ice — and something moving. Bounty +40 cr.', 'find'],
      [190, 'Nav set', 'Course laid for Verdant, 1,240 km. Fuel watch: 74.', 'info'],
    ]);
  },
  // Scanning: locked onto Ember, the survey sweep half done.
  2(game) {
    game.ship.fuel = 88;
    game.ship.credits = 50;
    game.missionTime = 41;
    const ember = game.world.sites.find((s) => s.id === 'ember');
    placeShip(game, ember.x - 190, ember.y + 120, 0.4, 12, -8);
    game.scan = { active: true, target: ember, progress: 0.3 };
    game.ship.fuel -= 3;
    stageLog(game, [[38, 'Approach', 'Ember in range. Holding a scan lock — keep her slow and steady.', 'info']]);
  },
  // Refuelling: docked at Fuel Cache Alpha, tanks filling, three sites charted.
  3(game) {
    chartSite(game, 'ember');
    chartSite(game, 'glacies');
    chartSite(game, 'verdant');
    game.ship.fuel = 41;
    game.ship.credits = 118;
    game.missionTime = 344;
    const depot = game.world.depots[0];
    placeShip(game, depot.x - 60, depot.y + 40, 2.4, 0, 0);
    game.input.refuelHeld = true;
    game.refuelling = true;
    stageLog(game, [
      [41, '✓ Ember charted', 'Magma seas under a cracked basalt crust. Bounty +35 cr.', 'find'],
      [128, '✓ Glacies charted', 'Liquid water beneath the ice — and something moving. Bounty +40 cr.', 'find'],
      [290, '✓ Verdant charted', 'A green world breathing oxygen. Bounty +45 cr.', 'find'],
      [342, 'Refuel', 'Tanks at 41. Taking on fuel at Cache Alpha, 0.5 cr a unit.', 'info'],
    ]);
  },
  // Victory: every site charted, home at the beacon, mission complete.
  4(game) {
    for (const site of game.world.sites) site.charted = true;
    game.ship.fuel = 63;
    game.ship.hull = 88;
    game.ship.credits = 340;
    game.missionTime = 618;
    placeShip(game, 700, 1900, -Math.PI / 2, 0, 0);
    game.phase = 'won';
    game.endReason = 'Sector charted. The Kestrel came home.';
    game.endStats = {
      credits: 340,
      fuel: 63,
      hull: 88,
      time: 'T+10:18',
      timeBonus: 582,
      total: 340 + 63 * 2 + 88 + 582,
    };
    stageLog(game, [
      [41, '✓ Ember charted', 'Magma seas under a cracked basalt crust. Bounty +35 cr.', 'find'],
      [128, '✓ Glacies charted', 'Liquid water beneath the ice — and something moving. Bounty +40 cr.', 'find'],
      [290, '✓ Verdant charted', 'A green world breathing oxygen. Bounty +45 cr.', 'find'],
      [402, '✓ Aurelia charted', 'Helium-3 in harvestable bands. Bounty +55 cr.', 'find'],
      [511, '✓ Wreck of the Halcyon charted', 'Her databanks are intact — and her cargo holds are full. Bounty +60 cr.', 'find'],
      [589, '✓ The Shard charted', 'A crystal anomaly singing on a dead frequency. Bounty +70 cr.', 'find'],
      [615, 'Sector complete', 'All six sites charted. Bring her home to the beacon, pilot.', 'find'],
      [618, '★ Mission complete', 'Sector charted. The Kestrel came home.', 'find'],
    ]);
  },
};

export function applyShotStage(game, updateHud, renderLog, fillEndOverlay, showOverlay) {
  const params = new URLSearchParams(window.location.search);
  const shot = Number(params.get('shot'));
  if (!STAGES[shot]) return false;
  game.phase = 'playing';
  game.log.entries = [];
  STAGES[shot](game);
  updateHud(game);
  renderLog(game);
  if (game.phase === 'won') {
    fillEndOverlay(game);
    showOverlay('end-overlay');
  } else {
    // Hide the menu overlay: a staged frame is already mid-flight.
    showOverlay(null);
  }
  return true;
}
