// Orbit Ember renderer: one canvas, everything drawn by hand — the nebula sky,
// ringed planets with their gravity wells, the glowing ember ship, sparkling
// shards, spiky mines, tumbling asteroids, particles, and every screen.
import { FIELD, COLORS, SHIP, SCORING } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, world) {
  const s = world.state;
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of world.stars) {
    const alpha = 0.35 + 0.65 * Math.abs(Math.sin(s.time * star.speed + star.twinkle));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanets(ctx, world) {
  const s = world.state;
  for (const p of s.planets) {
    // Gravity well: a faint ring showing how far the pull reaches.
    const well = ctx.createRadialGradient(p.x, p.y, p.radius, p.x, p.y, p.radius * 2.6);
    well.addColorStop(0, p.color + '33');
    well.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.9, 0, Math.PI * 2);
    ctx.stroke();

    if (p.ring) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ringTilt);
      ctx.strokeStyle = COLORS.planetRing;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.65, p.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const body = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1, p.x, p.y, p.radius);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, p.color);
    body.addColorStop(1, '#1a1026');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface bands that slowly rotate with the planet.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * p.radius * 0.42, p.radius * 0.9, p.rot + i, p.rot + Math.PI * 0.9 + i);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.radius + 22);
  }
}

function drawShards(ctx, world) {
  const s = world.state;
  for (const shard of s.shards) {
    if (shard.taken) continue;
    const pulse = 1 + Math.sin(s.time * 3 + shard.phase) * 0.15;
    const r = 13 * pulse;
    const glow = ctx.createRadialGradient(shard.x, shard.y, 0, shard.x, shard.y, r * 2.4);
    glow.addColorStop(0, 'rgba(125,249,255,0.55)');
    glow.addColorStop(1, 'rgba(125,249,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(shard.x, shard.y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(s.time * shard.spin);
    ctx.fillStyle = COLORS.shard;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.62, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.62, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.28, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawMines(ctx, world) {
  const s = world.state;
  for (const m of s.mines) {
    const blink = 0.55 + 0.45 * Math.sin(m.blink * 4);
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(s.time * 0.6 + m.driftPhase);
    ctx.fillStyle = COLORS.mine;
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const rad = i % 2 === 0 ? m.r + 7 : m.r - 2;
      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a0a14';
    ctx.beginPath();
    ctx.arc(0, 0, m.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.arc(0, 0, m.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

function drawAsteroids(ctx, world) {
  const s = world.state;
  for (const a of s.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = COLORS.asteroid;
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i += 1) {
      const angle = (i / a.verts.length) * Math.PI * 2;
      const rad = a.r * a.verts[i];
      const x = Math.cos(angle) * rad;
      const y = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.3, -a.r * 0.2, a.r * 0.22, 0, Math.PI * 2);
    ctx.arc(a.r * 0.35, a.r * 0.3, a.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  const s = world.state;
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, world) {
  const s = world.state;
  const ship = s.ship;
  if (!ship.alive) return;
  if (ship.invuln > 0 && Math.floor(s.time * 12) % 2 === 0 && s.screen === 'play') {
    // Blink while invulnerable so the mercy window is visible.
    ctx.globalAlpha = 0.35;
  }
  const glow = ctx.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, 42);
  glow.addColorStop(0, 'rgba(255,179,71,0.55)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Flame tail, longer while thrusting.
  const flame = ship.thrusting ? 26 : 16;
  const flick = 1 + Math.sin(s.time * 28) * 0.18;
  const flameGrad = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flame * flick, 0);
  flameGrad.addColorStop(0, COLORS.flame);
  flameGrad.addColorStop(1, 'rgba(255,107,53,0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(-SHIP.radius + 2, -7);
  ctx.lineTo(-SHIP.radius - flame * flick, 0);
  ctx.lineTo(-SHIP.radius + 2, 7);
  ctx.closePath();
  ctx.fill();
  // Ember body: a teardrop pointing along the flight direction.
  const body = ctx.createLinearGradient(-SHIP.radius, 0, SHIP.radius, 0);
  body.addColorStop(0, COLORS.flame);
  body.addColorStop(0.55, COLORS.ember);
  body.addColorStop(1, COLORS.emberCore);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 6, 0);
  ctx.quadraticCurveTo(0, -SHIP.radius - 2, -SHIP.radius, 0);
  ctx.quadraticCurveTo(0, SHIP.radius + 2, SHIP.radius + 6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(3, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawSlingshot(ctx, world, aim) {
  const s = world.state;
  if (!aim || !aim.dragging) return;
  const ship = s.ship;
  const dx = aim.dragStart.x - aim.dragCurrent.x;
  const dy = aim.dragStart.y - aim.dragCurrent.y;
  const power = Math.min(Math.hypot(dx, dy) / 240, 1);
  // Rubber band from the ship to the pulled point.
  ctx.strokeStyle = `rgba(255, 209, 102, ${0.35 + power * 0.55})`;
  ctx.lineWidth = 3 + power * 3;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(aim.dragCurrent.x, aim.dragCurrent.y);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(aim.dragCurrent.x, aim.dragCurrent.y, 6, 0, Math.PI * 2);
  ctx.fill();
  // Predicted flight path, dotted, bending around the planets.
  if (aim.predicted) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const pt of aim.predicted) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(power > 0.85 ? 'MAX POWER — RELEASE!' : 'DRAG TO AIM — RELEASE TO FLY', FIELD.width / 2, FIELD.height - 26);
}

function drawHud(ctx, world) {
  const s = world.state;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('SCORE', FIELD.width / 2, 30);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(s.score).padStart(6, '0'), FIELD.width / 2, 64);

  // Lives: three hearts, top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('LIVES', 24, 30);
  for (let i = 0; i < 3; i += 1) {
    const x = 40 + i * 34;
    const y = 52;
    ctx.fillStyle = i < s.lives ? '#ff5c7a' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.bezierCurveTo(x - 12, y - 4, x - 6, y - 14, x, y - 6);
    ctx.bezierCurveTo(x + 6, y - 14, x + 12, y - 4, x, y + 8);
    ctx.fill();
  }

  // Wave number, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('WAVE', FIELD.width - 24, 30);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(s.wave), FIELD.width - 24, 64);

  // Shards left this wave, under the score.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.shard;
  ctx.font = '700 16px system-ui, sans-serif';
  const left = Math.max(0, s.shardsTarget - s.shardsTaken);
  ctx.fillText(`◆ ${s.shardsTaken}/${s.shardsTarget} SHARDS` + (left === 0 ? ' — CLEAR!' : ''), FIELD.width / 2, 92);

  if (s.combo > 1) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`COMBO x${s.combo}`, FIELD.width / 2, 122);
  }

  if (s.bannerTimer > 0) {
    ctx.globalAlpha = Math.min(1, s.bannerTimer);
    ctx.fillStyle = COLORS.banner;
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(s.banner, FIELD.width / 2, 170);
    ctx.globalAlpha = 1;
  }
}

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 6, 18, ${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 12, 32, 0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
}

function drawTitle(ctx, world) {
  const s = world.state;
  dimScreen(ctx, 0.45);
  panel(ctx, FIELD.width / 2 - 330, 150, 660, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ember;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('ORBIT EMBER', FIELD.width / 2, 240);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('A slingshot arcade in the gravity wells', FIELD.width / 2, 278);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('Drag from the ember to aim — release to fly.', FIELD.width / 2, 330);
  ctx.fillText('Planets bend your path. Grab every ◆ shard.', FIELD.width / 2, 358);
  ctx.fillText('Dodge void mines and tumbling asteroids.', FIELD.width / 2, 386);
  ctx.fillText('WASD / arrows nudge you mid-flight.', FIELD.width / 2, 414);
  const pulse = 0.6 + 0.4 * Math.sin(s.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO PLAY', FIELD.width / 2, 480);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText('P pause · M mute · best score ' + s.best, FIELD.width / 2, 540);
}

function drawPause(ctx, world) {
  dimScreen(ctx, 0.55);
  panel(ctx, FIELD.width / 2 - 240, FIELD.height / 2 - 90, 480, 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', FIELD.width / 2, FIELD.height / 2 + 38);
}

function drawOver(ctx, world) {
  const s = world.state;
  dimScreen(ctx, 0.6);
  panel(ctx, FIELD.width / 2 - 300, 160, 600, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5c7a';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('GAME OVER', FIELD.width / 2, 245);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(s.overReason || 'THE EMBER FADES', FIELD.width / 2, 285);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 340);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(String(s.score), FIELD.width / 2, 395);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 20px system-ui, sans-serif';
  const bestLine = s.score >= s.best && s.score > 0 ? `NEW BEST!  BEST ${s.best}` : `BEST ${s.best}`;
  ctx.fillText(bestLine, FIELD.width / 2, 440);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText(`You reached WAVE ${s.wave} · ${s.shardsTaken} shards this wave`, FIELD.width / 2, 478);
  const pulse = 0.6 + 0.4 * Math.sin(s.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', FIELD.width / 2, 535);
  ctx.globalAlpha = 1;
}

export function render(ctx, world, aim) {
  const s = world.state;
  ctx.save();
  if (s.shake > 0) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  drawBackground(ctx, world);
  drawPlanets(ctx, world);
  drawShards(ctx, world);
  drawMines(ctx, world);
  drawAsteroids(ctx, world);
  drawParticles(ctx, world);
  if (s.screen !== 'title') drawShip(ctx, world);
  if (s.screen === 'play' && aim) drawSlingshot(ctx, world, aim);
  ctx.restore();
  if (s.screen !== 'title') drawHud(ctx, world);
  if (s.screen === 'title') drawTitle(ctx, world);
  else if (s.screen === 'pause') drawPause(ctx, world);
  else if (s.screen === 'over') drawOver(ctx, world);
}
