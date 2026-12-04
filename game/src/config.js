// Astral Chart — configuration: the sector, its sites, and the tuning numbers.
// Every value here is original to this game; nothing is copied from another game.

export const WORLD = {
  width: 5600,
  height: 3800,
  seed: 20261204,
};

export const SHIP_TUNING = {
  thrustAccel: 150, // px per second squared while the main engine burns
  rotateSpeed: 3.4, // radians per second
  brakeAccel: 110, // retro thrust against the current velocity
  maxSpeed: 360,
  drag: 0.10, // gentle space drag per second, keeps drift feeling alive
  radius: 13,
  fuelMax: 100,
  thrustDrain: 2.1, // fuel per second at full thrust
  scanCost: 3, // fuel spent to start a scan
  scanRange: 320, // px from a site's centre to hold a scan
  scanTime: 1.6, // seconds a scan takes to complete
  scanSpeedLimit: 90, // must be slower than this to hold a scan lock
  hullMax: 100,
  asteroidDamage: 14,
  dockRange: 210, // px from the Home Beacon to dock and finish
  refuelRange: 240, // px from a depot to take on fuel
  refuelRate: 15, // fuel per second while refuelling
  refuelPrice: 0.5, // credits per unit of fuel
  strandedGrace: 4, // seconds of drift on empty tanks before the run ends
};

export const START = {
  x: 700,
  y: 1900,
  angle: -Math.PI / 2,
  fuel: 100,
  hull: 100,
  credits: 50,
};

// The six chart sites. Each one is a place worth reaching: a scan pays a bounty
// in credits and writes a discovery into the ship's log.
export const SITES = [
  {
    id: 'ember',
    name: 'Ember',
    kind: 'lava',
    x: 1500,
    y: 900,
    radius: 74,
    bounty: 35,
    blurb: 'Magma seas under a cracked basalt crust. Thermal vents could power a colony for a century.',
  },
  {
    id: 'glacies',
    name: 'Glacies',
    kind: 'ice',
    x: 2950,
    y: 640,
    radius: 66,
    bounty: 40,
    blurb: 'A frozen ocean world. Deep radar shows liquid water — and something moving — beneath the ice.',
  },
  {
    id: 'verdant',
    name: 'Verdant',
    kind: 'jungle',
    x: 4350,
    y: 1080,
    radius: 80,
    bounty: 45,
    blurb: 'A green world breathing oxygen. Spore clouds drift for kilometres above the canopy.',
  },
  {
    id: 'aurelia',
    name: 'Aurelia',
    kind: 'gas',
    x: 4850,
    y: 2750,
    radius: 120,
    bounty: 55,
    blurb: 'A ringed giant humming with charged storms. Its upper clouds hide helium-3 in harvestable bands.',
  },
  {
    id: 'halcyon',
    name: 'Wreck of the Halcyon',
    kind: 'wreck',
    x: 2400,
    y: 3050,
    radius: 58,
    bounty: 60,
    blurb: 'A colony ship lost fifty years ago. Her databanks are intact — and her cargo holds are full.',
  },
  {
    id: 'shard',
    name: 'The Shard',
    kind: 'crystal',
    x: 3650,
    y: 2150,
    radius: 62,
    bounty: 70,
    blurb: 'A crystal anomaly singing on a dead frequency. It should not exist. It is worth a fortune.',
  },
];

export const DEPOTS = [
  { id: 'depot-alpha', name: 'Fuel Cache Alpha', x: 1950, y: 2150, radius: 46 },
  { id: 'depot-beta', name: 'Fuel Cache Beta', x: 4050, y: 2950, radius: 46 },
];

export const BEACON = { x: 700, y: 1900, radius: 52 };

// Two drifting asteroid belts the pilot must thread or avoid.
export const ASTEROID_BELTS = [
  { x: 3150, y: 1850, radius: 520, count: 26 },
  { x: 4600, y: 1950, radius: 420, count: 20 },
];

export const NEBULAE = [
  { x: 1200, y: 2900, radius: 700, color: '88, 60, 160' },
  { x: 4200, y: 600, radius: 620, color: '20, 110, 130' },
  { x: 3000, y: 1800, radius: 800, color: '150, 60, 70' },
  { x: 5100, y: 3400, radius: 560, color: '60, 90, 170' },
];

export const CONTROLS = [
  ['W / Up', 'Main engine thrust'],
  ['A D / Left Right', 'Turn the ship'],
  ['S / Down', 'Retro brake'],
  ['E', 'Scan a site / dock at the beacon'],
  ['F (hold)', 'Refuel at a fuel cache'],
  ['Click a planet', 'Set a nav target'],
  ['P', 'Pause'],
  ['M', 'Sound on / off'],
];
