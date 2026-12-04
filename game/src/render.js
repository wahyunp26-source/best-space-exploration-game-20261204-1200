// Astral Chart — everything the eye sees: the starfield, nebulae, planets,
// the ship, the scan effects and the minimap. Canvas 2D only, no images:
// every place is painted in code so the game stays a handful of files.

import { SHIP_TUNING } from './config.js';
import { shipSpeed } from './ship.js';

// --- background -----------------------------------------------------------

function drawStarLayers(ctx, world, camera, view, timeMs) {
  ctx.save();
  for (const layer of world.starLayers) {
    const tileW = 2560;
    const tileH = 1440;
    const ox = -((camera.x * layer.parallax) % tileW);
    const oy = -((camera.y * layer.parallax) % tileH);
    for (const star of layer.stars) {
      const twinkle = 0.75 + 0.25 * Math.sin(timeMs / 900 + star.twinkle);
      ctx.globalAlpha = star.bright * twinkle;
      ctx.fillStyle = `rgb(${star.tint})`;
      const sx = star.x + ox;
      const sy = star.y + oy;
      // Wrap the tile so the field never runs out.
      const wx = ((sx % tileW) + tileW) % tileW - 640;
      const wy = ((sy % tileH) + tileH) % tileH - 360;
      if (wx < -4 || wx > view.w + 4 || wy < -4 || wy > view.h + 4) continue;
      ctx.fillRect(wx, wy, star.size, star.size);
    }
  }
  ctx.restore();
}

function drawNebulae(ctx, world, camera, view) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const nebula of world.nebulae) {
    const sx = nebula.x - camera.x;
    const sy = nebula.y - camera.y;
    if (sx < -nebula.radius || sx > view.w + nebula.radius) continue;
    if (sy < -nebula.radius || sy > view.h + nebula.radius) continue;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
    grad.addColorStop(0, `rgba(${nebula.color}, 0.16)`);
    grad.addColorStop(0.6, `rgba(${nebula.color}, 0.07)`);
    grad.addColorStop(1, `rgba(${nebula.color}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- planets --------------------------------------------------------------

function sphereShade(ctx, x, y, radius) {
  const grad = ctx.createRadialGradient(x - radius * 0.4, y - radius * 0.45, radius * 0.1, x, y, radius);
  grad.addColorStop(0, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.02)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function atmosphere(ctx, x, y, radius, color, width) {
  const grad = ctx.createRadialGradient(x, y, radius * 0.85, x, y, radius * 1.35);
  grad.addColorStop(0, `rgba(${color}, 0.35)`);
  grad.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(${color}, 0.5)`;
  ctx.lineWidth = width || 1.5;
  ctx.beginPath();
  ctx.arc(x, y, radius + 1, 0, Math.PI * 2);
  ctx.stroke();
}

function clipped(ctx, x, y, radius, draw) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  draw();
  ctx.restore();
}

function drawLavaPlanet(ctx, site) {
  const { x, y, radius: r } = site;
  clipped(ctx, x, y, r, () => {
    const base = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    base.addColorStop(0, '#4a1a12');
    base.addColorStop(0.5, '#2c0f0b');
    base.addColorStop(1, '#1c0a08');
    ctx.fillStyle = base;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // Molten cracks.
    ctx.strokeStyle = '#ff7a26';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#ff5a00';
    ctx.shadowBlur = 14;
    for (const mark of site.marks) {
      const mx = x + Math.cos(mark.angle) * mark.dist * r;
      const my = y + Math.sin(mark.angle) * mark.dist * r;
      ctx.beginPath();
      ctx.moveTo(mx - r * mark.size, my);
      ctx.quadraticCurveTo(mx, my - r * mark.size * 0.7, mx + r * mark.size, my + r * mark.size * 0.4);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  });
  atmosphere(ctx, x, y, r, '255, 90, 30', 2);
  sphereShade(ctx, x, y, r);
}

function drawIcePlanet(ctx, site) {
  const { x, y, radius: r } = site;
  clipped(ctx, x, y, r, () => {
    const base = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    base.addColorStop(0, '#cfe8f5');
    base.addColorStop(0.5, '#8fbcd8');
    base.addColorStop(1, '#5d8fb0');
    ctx.fillStyle = base;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // Frozen ridges and craters.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    for (const mark of site.marks) {
      const mx = x + Math.cos(mark.angle) * mark.dist * r;
      const my = y + Math.sin(mark.angle) * mark.dist * r;
      ctx.beginPath();
      ctx.arc(mx, my, r * mark.size, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.82, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.85, r * 0.5, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  atmosphere(ctx, x, y, r, '170, 210, 255', 1.5);
  sphereShade(ctx, x, y, r);
}

function drawJunglePlanet(ctx, site, timeMs) {
  const { x, y, radius: r } = site;
  clipped(ctx, x, y, r, () => {
    const base = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    base.addColorStop(0, '#3f9e4d');
    base.addColorStop(0.5, '#22753a');
    base.addColorStop(1, '#144d26');
    ctx.fillStyle = base;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // Dark canopy patches.
    ctx.fillStyle = 'rgba(16, 70, 32, 0.7)';
    for (const mark of site.marks) {
      const mx = x + Math.cos(mark.angle) * mark.dist * r;
      const my = y + Math.sin(mark.angle) * mark.dist * r;
      ctx.beginPath();
      ctx.ellipse(mx, my, r * mark.size * 1.6, r * mark.size, mark.angle, 0, Math.PI * 2);
      ctx.fill();
    }
    // Drifting cloud swirls.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const drift = ((timeMs / 9000 + i * 0.33) % 1) * r * 2 - r;
      ctx.beginPath();
      ctx.moveTo(x - r, y - r * 0.45 + i * r * 0.4);
      ctx.quadraticCurveTo(x + drift * 0.4, y - r * 0.55 + i * r * 0.4, x + r, y - r * 0.35 + i * r * 0.4);
      ctx.stroke();
    }
  });
  atmosphere(ctx, x, y, r, '120, 220, 150', 1.5);
  sphereShade(ctx, x, y, r);
}

function drawGasGiant(ctx, site, timeMs) {
  const { x, y, radius: r } = site;
  // Rings behind the planet.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = 'rgba(210, 190, 150, 0.5)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230, 210, 170, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.65, r * 0.36, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  clipped(ctx, x, y, r, () => {
    const bands = ['#d8b078', '#b98a52', '#e8cfa0', '#a87a48', '#dcb98a', '#96703e'];
    const bandH = (r * 2) / bands.length;
    bands.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(x - r, y - r + i * bandH, r * 2, bandH + 1);
    });
    // A slow storm spot.
    const sx = x + Math.cos(timeMs / 6000 + site.bandPhase) * r * 0.45;
    const sy = y + r * 0.22;
    ctx.fillStyle = 'rgba(190, 80, 50, 0.85)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.2, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 50, 30, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.26, r * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Rings in front of the planet.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = 'rgba(210, 190, 150, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  atmosphere(ctx, x, y, r, '220, 190, 140', 1.5);
  sphereShade(ctx, x, y, r);
}

function drawWreck(ctx, site, timeMs) {
  const { x, y, radius: r } = site;
  // Debris field around the wreck.
  ctx.fillStyle = 'rgba(150, 150, 160, 0.8)';
  for (const mark of site.marks) {
    const mx = x + Math.cos(mark.angle) * (r * 1.15 + mark.dist * r * 0.4);
    const my = y + Math.sin(mark.angle) * (r * 1.15 + mark.dist * r * 0.4);
    ctx.fillRect(mx - 2, my - 2, 4, 4);
  }
  // Broken hull: two hull plates at an angle, torn apart.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#5a6068';
  ctx.strokeStyle = '#2c3138';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-r * 0.95, -r * 0.28, r * 0.8, r * 0.56, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(r * 0.2, -r * 0.2, r * 0.7, r * 0.4, 6);
  ctx.fill();
  ctx.stroke();
  // Torn spine between the plates.
  ctx.strokeStyle = '#3a4048';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.15, 0);
  ctx.lineTo(r * 0.2, 0);
  ctx.stroke();
  // Blinking distress light.
  const blink = Math.sin(timeMs / 280) > 0;
  ctx.fillStyle = blink ? '#ff4040' : '#701818';
  ctx.shadowColor = '#ff2020';
  ctx.shadowBlur = blink ? 16 : 0;
  ctx.beginPath();
  ctx.arc(-r * 0.55, -r * 0.28, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.shadowBlur = 0;
  atmosphere(ctx, x, y, r, '180, 180, 190', 1);
}

function drawCrystal(ctx, site, timeMs) {
  const { x, y, radius: r } = site;
  const pulse = 0.5 + 0.5 * Math.sin(timeMs / 700);
  ctx.save();
  ctx.shadowColor = '#b06cff';
  ctx.shadowBlur = 26 + pulse * 22;
  const core = ctx.createRadialGradient(x, y, 0, x, y, r);
  core.addColorStop(0, '#e8d4ff');
  core.addColorStop(0.5, '#9a5ce8');
  core.addColorStop(1, '#3d1a6e');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Facets: sharp shards catching the light.
  ctx.fillStyle = 'rgba(230, 200, 255, 0.85)';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - 0.22) * r * 0.85, y + Math.sin(a - 0.22) * r * 0.85);
    ctx.lineTo(x + Math.cos(a + 0.22) * r * 0.85, y + Math.sin(a + 0.22) * r * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  atmosphere(ctx, x, y, r, '176, 108, 255', 2);
}

const SITE_DRAWERS = {
  lava: drawLavaPlanet,
  ice: drawIcePlanet,
  jungle: drawJunglePlanet,
  gas: drawGasGiant,
  wreck: drawWreck,
  crystal: drawCrystal,
};

function drawSiteLabel(ctx, site, camera, view) {
  const sx = site.x - camera.x;
  const sy = site.y - camera.y;
  if (sx < -160 || sx > view.w + 160 || sy < -160 || sy > view.h + 160) return;
  ctx.save();
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = site.charted ? `✓ ${site.name}` : site.name;
  const sub = site.charted ? 'CHARTED' : 'UNCHARTED';
  const ly = sy + site.radius + 20;
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  const w = ctx.measureText(label).width + 16;
  ctx.beginPath();
  ctx.roundRect(sx - w / 2, ly - 12, w, 30, 6);
  ctx.fill();
  ctx.fillStyle = site.charted ? '#7dffb0' : '#ffd166';
  ctx.fillText(label, sx, ly + 2);
  ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200, 215, 235, 0.85)';
  ctx.fillText(sub, sx, ly + 13);
  ctx.restore();
}

function drawSite(ctx, site, camera, view, timeMs) {
  const sx = site.x - camera.x;
  const sy = site.y - camera.y;
  if (sx < -site.radius * 2.4 || sx > view.w + site.radius * 2.4) return;
  if (sy < -site.radius * 2.4 || sy > view.h + site.radius * 2.4) return;
  const drawn = { ...site, x: sx, y: sy };
  SITE_DRAWERS[site.kind](ctx, drawn, timeMs);
  // Charted sites wear a thin green ring.
  if (site.charted) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  drawSiteLabel(ctx, site, camera, view);
}

// --- stations, asteroids, ship --------------------------------------------

function drawBeacon(ctx, world, camera, view, timeMs) {
  const b = world.beacon;
  const sx = b.x - camera.x;
  const sy = b.y - camera.y;
  if (sx < -120 || sx > view.w + 120 || sy < -120 || sy > view.h + 120) return;
  const pulse = 0.5 + 0.5 * Math.sin(timeMs / 500);
  ctx.save();
  ctx.strokeStyle = `rgba(90, 255, 170, ${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, b.radius + 10 + pulse * 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#123527';
  ctx.strokeStyle = '#5affaa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Beacon spokes.
  ctx.strokeStyle = '#5affaa';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + timeMs / 4000;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * b.radius * 0.55, sy + Math.sin(a) * b.radius * 0.55);
    ctx.lineTo(sx + Math.cos(a) * b.radius * 0.95, sy + Math.sin(a) * b.radius * 0.95);
    ctx.stroke();
  }
  ctx.fillStyle = '#b8ffe0';
  ctx.beginPath();
  ctx.arc(sx, sy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  const label = 'HOME BEACON';
  const w = ctx.measureText(label).width + 16;
  ctx.beginPath();
  ctx.roundRect(sx - w / 2, sy + b.radius + 8, w, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#5affaa';
  ctx.fillText(label, sx, sy + b.radius + 21);
  ctx.restore();
}

function drawDepot(ctx, depot, camera, view, timeMs) {
  const sx = depot.x - camera.x;
  const sy = depot.y - camera.y;
  if (sx < -100 || sx > view.w + 100 || sy < -100 || sy > view.h + 100) return;
  const pulse = 0.5 + 0.5 * Math.sin(timeMs / 600 + depot.x);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 209, 102, ${0.3 + pulse * 0.35})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, depot.radius + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#2e2410';
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(sx, sy, depot.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tank and nozzle.
  ctx.fillStyle = '#8a6d1f';
  ctx.beginPath();
  ctx.roundRect(sx - 16, sy - 10, 32, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FUEL', sx, sy + 5);
  ctx.restore();
  ctx.save();
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  const w = ctx.measureText(depot.name).width + 16;
  ctx.beginPath();
  ctx.roundRect(sx - w / 2, sy + depot.radius + 8, w, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(depot.name, sx, sy + depot.radius + 21);
  ctx.restore();
}

function drawAsteroids(ctx, world, camera, view, timeMs) {
  ctx.save();
  ctx.fillStyle = '#6d6a63';
  ctx.strokeStyle = '#3d3a35';
  ctx.lineWidth = 1.5;
  for (const rock of world.asteroids) {
    const sx = rock.x - camera.x;
    const sy = rock.y - camera.y;
    if (sx < -40 || sx > view.w + 40 || sy < -40 || sy > view.h + 40) continue;
    ctx.beginPath();
    rock.vertices.forEach((v, i) => {
      const px = sx + Math.cos(v.angle + rock.angle) * rock.radius * v.r;
      const py = sy + Math.sin(v.angle + rock.angle) * rock.radius * v.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, ship, camera, timeMs) {
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame, flickering with thrust.
  if (ship.thrusting && ship.fuel > 0) {
    const len = 26 * ship.flameFlicker + 14;
    const grad = ctx.createLinearGradient(-12, 0, -12 - len, 0);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 120, 40, 0.8)');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - len, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek survey dart with swept wings.
  ctx.fillStyle = '#dfe8f2';
  ctx.strokeStyle = '#7c8a99';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-13, -5);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-13, 5);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit and stripe.
  ctx.fillStyle = '#37b6ff';
  ctx.beginPath();
  ctx.arc(7, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff9d2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -7);
  ctx.lineTo(10, 0);
  ctx.lineTo(-4, 7);
  ctx.stroke();
  ctx.restore();
  // Brief shield shimmer right after a hit.
  if (timeMs < ship.invulnerableUntil) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawScanEffect(ctx, ship, scan, camera) {
  if (!scan.active || !scan.target) return;
  const tx = scan.target.x - camera.x;
  const ty = scan.target.y - camera.y;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  // Tether line from ship to the scanned site.
  ctx.strokeStyle = 'rgba(80, 220, 255, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  // Expanding ring and progress arc around the site.
  const r = scan.target.radius;
  ctx.strokeStyle = 'rgba(80, 220, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(tx, ty, r + 14 + Math.sin(performance.now() / 160) * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(tx, ty, r + 24, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawNavLine(ctx, ship, navTarget, camera, view) {
  if (!navTarget) return;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  const tx = navTarget.x - camera.x;
  const ty = navTarget.y - camera.y;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  // Distance tag at the midpoint.
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const km = Math.round(Math.hypot(navTarget.x - ship.x, navTarget.y - ship.y) / 10);
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `${navTarget.name} · ${km} km`;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(6, 10, 18, 0.78)';
  ctx.beginPath();
  ctx.roundRect(mx - w / 2, my - 10, w, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(label, mx, my + 4);
  // Target marker.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx, ty, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// --- scene ----------------------------------------------------------------

export function renderScene(ctx, state, timeMs) {
  const { world, ship, camera, view, navTarget, scan } = state;
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, view.w, view.h);

  drawStarLayers(ctx, world, camera, view, timeMs);
  drawNebulae(ctx, world, camera, view);
  for (const site of world.sites) drawSite(ctx, site, camera, view, timeMs);
  drawBeacon(ctx, world, camera, view, timeMs);
  for (const depot of world.depots) drawDepot(ctx, depot, camera, view, timeMs);
  drawAsteroids(ctx, world, camera, view, timeMs);
  drawNavLine(ctx, ship, navTarget, camera, view);
  drawScanEffect(ctx, ship, scan, camera);
  drawShip(ctx, ship, camera, timeMs);

  // Low-fuel edge warning, painted on the frame itself.
  if (ship.fuel > 0 && ship.fuel < 20 && Math.sin(timeMs / 240) > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 70, 60, 0.85)';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, view.w - 6, view.h - 6);
    ctx.restore();
  }
}

// --- minimap ---------------------------------------------------------------

export function renderMinimap(ctx, state) {
  const { world, ship, navTarget } = state;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(8, 14, 24, 0.9)';
  ctx.fillRect(0, 0, w, h);
  const sx = w / world.width;
  const sy = h / world.height;
  // Sector edge.
  ctx.strokeStyle = 'rgba(140, 170, 210, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  // Asteroid belts as faint dust.
  ctx.fillStyle = 'rgba(120, 115, 105, 0.35)';
  for (const rock of world.asteroids) {
    ctx.fillRect(rock.x * sx - 1, rock.y * sy - 1, 2, 2);
  }
  // Depots.
  ctx.fillStyle = '#ffd166';
  for (const depot of world.depots) {
    ctx.beginPath();
    ctx.arc(depot.x * sx, depot.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Beacon.
  ctx.fillStyle = '#5affaa';
  ctx.beginPath();
  ctx.arc(world.beacon.x * sx, world.beacon.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Sites: green when charted, amber when not.
  for (const site of world.sites) {
    ctx.fillStyle = site.charted ? '#7dffb0' : '#ff9d2e';
    ctx.beginPath();
    ctx.arc(site.x * sx, site.y * sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Nav target ring.
  if (navTarget) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(navTarget.x * sx, navTarget.y * sy, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The ship, always on top.
  ctx.save();
  ctx.translate(ship.x * sx, ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4.5);
  ctx.lineTo(-5, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
