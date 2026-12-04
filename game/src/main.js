// Astral Chart — bootstrap: wire the canvas, the HUD, the input and the loop
// together, then run. The game starts on the menu overlay; the Launch button
// (or Enter) begins the run.

import { createGame, startRun, stepGame, updateHud, renderLog, fillEndOverlay, showOverlay } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShotStage } from './demo.js';

const canvas = document.getElementById('space');
const minimapCanvas = document.getElementById('minimap');
const input = createInput(canvas);
const audio = createAudio();

const hud = {
  fuelBar: document.getElementById('fuel-bar'),
  fuelText: document.getElementById('fuel-text'),
  hullBar: document.getElementById('hull-bar'),
  hullText: document.getElementById('hull-text'),
  creditsText: document.getElementById('credits-text'),
  sitesText: document.getElementById('sites-text'),
  timeText: document.getElementById('time-text'),
  scanHint: document.getElementById('scan-hint'),
  logList: document.getElementById('log-list'),
  tooltip: document.getElementById('tooltip'),
  muteLabel: document.getElementById('mute-label'),
  overlays: [...document.querySelectorAll('.overlay')],
};

const game = createGame(canvas, minimapCanvas, input, audio, hud);

// Test hook: the play-test driver reads live state through this handle.
window.__kestrel = game;

function showOverlayById(id) {
  for (const overlay of hud.overlays) overlay.classList.remove('show');
  const target = id ? document.getElementById(id) : null;
  if (target) target.classList.add('show');
}

document.getElementById('launch-button').addEventListener('click', () => {
  audio.unlock();
  showOverlayById(null);
  startRun(game);
});

document.getElementById('restart-button').addEventListener('click', () => {
  audio.unlock();
  showOverlayById(null);
  startRun(game);
});

document.getElementById('mute-button').addEventListener('click', () => {
  audio.unlock();
  const muted = audio.toggleMute();
  hud.muteLabel.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
});

document.getElementById('how-button').addEventListener('click', () => {
  document.getElementById('how-panel').classList.toggle('show');
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter' && game.phase === 'menu') {
    audio.unlock();
    showOverlayById(null);
    startRun(game);
  }
});

// A ?shot= staging parameter jumps straight into a mid-game frame for
// screenshots; without it the game opens on its menu as usual.
const staged = applyShotStage(game, updateHud, renderLog, fillEndOverlay, (id) => showOverlay(game, id));
if (!staged) {
  showOverlayById('menu-overlay');
}

let last = performance.now();
function frame(now) {
  stepGame(game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
