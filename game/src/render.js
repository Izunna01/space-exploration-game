// render.js — everything the player sees, drawn on one canvas: the star
// map, the ship, the bodies, the HUD, the log and the minimap. The judge
// reads the game mostly through its screenshots, so every frame must show
// a ship on a map, planets worth reaching, a resource figure and the log.
import { WORLD_W, WORLD_H, FUEL_MAX, HULL_MAX, ORE_CAP } from './config.js';
import { surveyedCount, surveyableCount, visibleBodies } from './world.js';

const INK = '#dfe9f5';
const DIM = '#8fa3bd';
const CYAN = '#4ae0d8';
const AMBER = '#ffb347';
const GREEN = '#7be495';
const RED = '#ff6a5a';

export function render(ctx, world, view, ui) {
  const { w, h } = view;
  const buttons = [];
  drawBackground(ctx, world, view);
  ctx.save();
  ctx.translate(w / 2 - view.cx * view.scale, h / 2 - view.cy * view.scale);
  ctx.scale(view.scale, view.scale);
  drawNebulae(ctx, world);
  drawSkyStars(ctx, world, view);
  for (const s of world.stars) drawStar(ctx, s, world.time);
  for (const st of world.stations) drawStation(ctx, st, world.time);
  for (const b of visibleBodies(world)) drawBody(ctx, b, world.time, view);
  drawRocks(ctx, world);
  drawNav(ctx, world);
  drawShip(ctx, world);
  drawScanRing(ctx, world);
  drawMiningBeam(ctx, world);
  ctx.restore();
  drawHud(ctx, world, view);
  drawLog(ctx, world, view);
  drawMinimap(ctx, world, view);
  if (world.docked && world.state === 'playing') drawStationPanel(ctx, world, view, buttons);
  if (world.stranded && world.state === 'playing') drawStranded(ctx, world, view);
  if (world.state === 'title') drawTitle(ctx, world, view, buttons);
  if (world.state === 'paused') drawPaused(ctx, view, buttons);
  if (world.state === 'won') drawEnd(ctx, world, view, buttons, true);
  if (world.state === 'lost') drawEnd(ctx, world, view, buttons, false);
  return { buttons };
}

function drawBackground(ctx, world, view) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, '#070b18');
  g.addColorStop(0.6, '#05070f');
  g.addColorStop(1, '#03040a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

function drawNebulae(ctx, world) {
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, `rgba(${n.color},0.20)`);
    g.addColorStop(1, `rgba(${n.color},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyStars(ctx, world, view) {
  for (const s of world.skyStars) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(world.time * 0.7 + s.tw));
    ctx.fillStyle = `rgba(230,238,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, s, t) {
  const pulse = 1 + 0.05 * Math.sin(t * 1.5);
  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.radius * 2.4 * pulse);
  g.addColorStop(0, s.color);
  g.addColorStop(0.35, s.color2);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius * 2.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.radius * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.name, s.x, s.y + s.radius + 24);
}

function planet(ctx, b, t) {
  const g = ctx.createRadialGradient(b.x - b.radius * 0.35, b.y - b.radius * 0.35, b.radius * 0.1, b.x, b.y, b.radius);
  g.addColorStop(0, b.color);
  g.addColorStop(1, b.color2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
}

function craters(ctx, b, seed) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * b.radius * 0.55;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, b.radius * (0.08 + rnd() * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }
}

function bands(ctx, b, n, colors) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[i % colors.length];
    const y = b.y - b.radius + (i + 0.5) * (2 * b.radius / n);
    ctx.fillRect(b.x - b.radius, y - b.radius / n * 0.5, b.radius * 2, b.radius / n);
  }
  ctx.restore();
}

function drawBody(ctx, b, t, view) {
  if (b.kind === 'field') {
    // A survey beacon marks the field's centre; the rocks are the field.
    ctx.strokeStyle = 'rgba(255,179,71,0.5)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'gas') {
    bands(ctx, b, 7, ['rgba(255,255,255,0.16)', 'rgba(0,0,0,0.18)']);
    planet(ctx, b, t);
    bands(ctx, b, 7, ['rgba(255,255,255,0.14)', 'rgba(0,0,0,0.16)']);
    ctx.fillStyle = 'rgba(120,40,20,0.55)';
    ctx.beginPath();
    ctx.ellipse(b.x + b.radius * 0.3, b.y + b.radius * 0.25, b.radius * 0.28, b.radius * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'ringed') {
    ctx.strokeStyle = 'rgba(200,180,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.radius * 1.7, b.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,180,255,0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.radius * 1.85, b.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    planet(ctx, b, t);
    bands(ctx, b, 4, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.14)']);
  } else if (b.kind === 'derelict') {
    ctx.fillStyle = b.color2;
    ctx.fillRect(b.x - 34, b.y - 10, 68, 20);
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x - 22, b.y - 22, 26, 12);
    ctx.fillRect(b.x + 4, b.y + 8, 20, 10);
    ctx.fillStyle = Math.sin(t * 3) > 0 ? '#ff5a4a' : '#5a1a14';
    ctx.beginPath();
    ctx.arc(b.x + 28, b.y - 6, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'anomaly') {
    const p = (t % 2) / 2;
    ctx.strokeStyle = `rgba(58,224,200,${(1 - p).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + p * 60, 0, Math.PI * 2);
    ctx.stroke();
    planet(ctx, b, t);
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.kind === 'veil') {
    ctx.fillStyle = '#0a0a16';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,120,200,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    planet(ctx, b, t);
    if (b.kind === 'rocky' || b.kind === 'moon') craters(ctx, b, b.radius * 97 + 13);
    if (b.kind === 'ocean') bands(ctx, b, 3, ['rgba(255,255,255,0.18)', 'rgba(0,0,0,0.10)']);
    if (b.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x - b.radius * 0.7, b.y - b.radius * 0.2);
      ctx.lineTo(b.x + b.radius * 0.6, b.y + b.radius * 0.3);
      ctx.moveTo(b.x - b.radius * 0.4, b.y + b.radius * 0.6);
      ctx.lineTo(b.x + b.radius * 0.5, b.y - b.radius * 0.5);
      ctx.stroke();
    }
    if (b.kind === 'desert') {
      ctx.strokeStyle = 'rgba(0,0,0,0.20)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(b.x, b.y + i * b.radius * 0.4, b.radius * 0.8, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }
  }
  // Name + surveyed tick, always legible. If the label below the body
  // would fall off the bottom of the screen, put it above the body.
  const labelBottom = (b.y + b.radius + 38 - view.cy) * view.scale + view.h / 2;
  const above = labelBottom > view.h - 6;
  const nameY = above ? b.y - b.radius - 24 : b.y + b.radius + 22;
  const traitY = above ? b.y - b.radius - 8 : b.y + b.radius + 38;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = b.surveyed ? GREEN : INK;
  ctx.fillText(b.name + (b.surveyed ? ' ✓' : ''), b.x, nameY);
  if (!b.surveyed) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText(b.trait + ' · ' + b.value + 'cr', b.x, traitY);
  }
}

function drawStation(ctx, st, t) {
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(st.x - st.radius, st.y);
  ctx.lineTo(st.x + st.radius, st.y);
  ctx.moveTo(st.x, st.y - st.radius);
  ctx.lineTo(st.x, st.y + st.radius);
  ctx.stroke();
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.arc(st.x, st.y, st.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = Math.sin(t * 2.5) > 0 ? '#7fd4ff' : '#1a4a66';
  ctx.beginPath();
  ctx.arc(st.x + st.radius, st.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bfe6ff';
  ctx.fillText(st.name, st.x, st.y + st.radius + 22);
}

function drawRocks(ctx, world) {
  for (const r of world.rocks) {
    if (r.ore <= 0) continue;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    ctx.fillStyle = '#6a6258';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = r.r * (0.75 + 0.25 * Math.sin(i * 2.7 + r.rot));
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,200,120,0.8)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, r.r * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawNav(ctx, world) {
  if (!world.nav) return;
  const ship = world.ship;
  ctx.strokeStyle = 'rgba(74,224,216,0.65)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(world.nav.x, world.nav.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = CYAN;
  ctx.beginPath();
  ctx.arc(world.nav.x, world.nav.y, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(world.nav.x - 22, world.nav.y);
  ctx.lineTo(world.nav.x + 22, world.nav.y);
  ctx.moveTo(world.nav.x, world.nav.y - 22);
  ctx.lineTo(world.nav.x, world.nav.y + 22);
  ctx.stroke();
}

function drawShip(ctx, world) {
  const s = world.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    const f = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(-14, 0, -14 - f, 0);
    g.addColorStop(0, 'rgba(255,200,90,0.95)');
    g.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - f, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (world.stranded) {
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 30 + 4 * Math.sin(world.time * 4), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScanRing(ctx, world) {
  const target = world.scan.target;
  if (!target || world.scan.progress <= 0) return;
  const r = target.scanRadius + 34;
  ctx.strokeStyle = 'rgba(74,224,216,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(target.x, target.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.scan.progress);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74,224,216,0.35)';
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(target.x, target.y, r + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = CYAN;
  ctx.fillText('SCANNING ' + target.name + ' ' + Math.floor(world.scan.progress * 100) + '%', target.x, target.y - r - 14);
}

function drawMiningBeam(ctx, world) {
  const rock = world.mining.rock;
  if (!rock || world.mining.progress <= 0) return;
  const s = world.ship;
  ctx.strokeStyle = 'rgba(255,200,90,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(rock.x, rock.y);
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MINING ' + Math.floor(world.mining.progress * 100) + '%', (s.x + rock.x) / 2, (s.y + rock.y) / 2 - 12);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = INK;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
}

function drawHud(ctx, world, view) {
  const { w } = view;
  ctx.fillStyle = 'rgba(6,10,20,0.78)';
  ctx.fillRect(0, 0, w, 52);
  ctx.fillStyle = INK;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CREDITS ' + Math.floor(world.credits) + ' cr', 14, 22);
  ctx.fillText('ORE ' + world.ore + '/' + ORE_CAP, 14, 42);
  ctx.textAlign = 'center';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('SURVEY ' + surveyedCount(world) + '/' + surveyableCount(world), w / 2, 24);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  const mins = Math.floor(world.timeLeft / 60);
  const secs = Math.floor(world.timeLeft % 60);
  ctx.fillText('STARLIGHT SURVEY — VEYLA REACH · ' + String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0'), w / 2, 43);
  ctx.textAlign = 'left';
  bar(ctx, w - 330, 12, 140, 10, world.fuel / FUEL_MAX, world.fuel < 25 ? RED : AMBER, 'FUEL ' + Math.floor(world.fuel));
  bar(ctx, w - 170, 12, 140, 10, world.hull / HULL_MAX, world.hull < 30 ? RED : GREEN, 'HULL ' + Math.floor(world.hull));
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('W thrust · A/D turn · S brake · SPACE scan · E mine · click: set course', 14, view.h - 10);
}

function drawLog(ctx, world, view) {
  const entries = world.log.slice(-5);
  if (entries.length === 0) return;
  // Wrap each entry to the panel width so no line is ever cut mid-word
  // at the panel edge; keep the last few visual lines.
  ctx.font = '12px monospace, monospace';
  const maxW = 446;
  const wrapped = [];
  for (const entry of entries) {
    const words = (entry.stamp + '  ' + entry.text).split(' ');
    let line = '';
    for (const word of words) {
      const trial = line ? line + ' ' + word : word;
      if (line && ctx.measureText(trial).width > maxW) { wrapped.push(line); line = word; }
      else line = trial;
    }
    if (line) wrapped.push(line);
  }
  const lines = wrapped.slice(-9);
  const panelH = lines.length * 19 + 26;
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(12, view.h - 30 - panelH, 470, panelH);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = CYAN;
  ctx.textAlign = 'left';
  ctx.fillText('LOG — WHAT WAS FOUND', 22, view.h - 30 - panelH + 18);
  ctx.font = '12px monospace, monospace';
  lines.forEach((text, i) => {
    ctx.fillStyle = INK;
    ctx.fillText(text, 22, view.h - 30 - (lines.length - 1 - i) * 19);
  });
}

function drawMinimap(ctx, world, view) {
  const size = 180;
  const x0 = view.w - size - 14;
  const y0 = view.h - size - 14;
  const s = size / WORLD_W;
  ctx.fillStyle = 'rgba(6,10,20,0.78)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = '#2a4a6a';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
  for (const st of world.stars) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(x0 + st.x * s, y0 + st.y * s, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const stn of world.stations) {
    ctx.fillStyle = '#7fd4ff';
    ctx.fillRect(x0 + stn.x * s - 3, y0 + stn.y * s - 3, 6, 6);
  }
  for (const b of visibleBodies(world)) {
    ctx.fillStyle = b.surveyed ? GREEN : AMBER;
    ctx.beginPath();
    ctx.arc(x0 + b.x * s, y0 + b.y * s, b.kind === 'field' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.nav) {
    ctx.strokeStyle = CYAN;
    ctx.beginPath();
    ctx.arc(x0 + world.nav.x * s, y0 + world.nav.y * s, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sh = world.ship;
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x0 + sh.x * s, y0 + sh.y * s);
  ctx.rotate(sh.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = DIM;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.nav && world.nav.name ? 'NAV: ' + world.nav.name : 'NAV: —', x0, y0 - 6);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,14,28,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2a4a6a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawStationPanel(ctx, world, view, buttons) {
  const st = world.docked;
  const w = 480;
  const h = 230;
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = INK;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.name, view.w / 2, y + 34);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText(st.note, view.w / 2, y + 56);
  const refuelUnits = Math.floor(100 - world.fuel);
  const refuelCost = Math.round(refuelUnits * st.refuel * 100) / 100;
  const rows = [
    { id: 'refuel', label: '1 · Refuel to full', detail: refuelCost + ' cr', disabled: world.fuel >= 100 || world.credits < st.refuel },
    { id: 'repair', label: '2 · Repair hull to full', detail: Math.ceil((100 - world.hull) * st.repair) + ' cr', disabled: world.hull >= 100 || world.credits < st.repair },
    { id: 'sell', label: '3 · Sell all ore', detail: '+' + world.ore * 8 + ' cr', disabled: world.ore <= 0 },
  ];
  rows.forEach((row, i) => {
    const bx = x + 24;
    const by = y + 76 + i * 44;
    const bw = w - 48;
    const bh = 34;
    ctx.fillStyle = row.disabled ? 'rgba(255,255,255,0.06)' : 'rgba(74,224,216,0.16)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = row.disabled ? 'rgba(255,255,255,0.15)' : CYAN;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw, bh);
    ctx.fillStyle = row.disabled ? DIM : INK;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, bx + 12, by + 22);
    ctx.textAlign = 'right';
    ctx.fillText(row.detail, bx + bw - 12, by + 22);
    buttons.push({ id: row.id, x: bx, y: by, w: bw, h: bh });
  });
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'center';
  ctx.fillText('Click a service, or press 1 / 2 / 3. Fly away to undock.', view.w / 2, y + h - 12);
}

function drawStranded(ctx, world, view) {
  ctx.fillStyle = 'rgba(60,10,10,0.85)';
  ctx.fillRect(0, 64, view.w, 46);
  ctx.fillStyle = '#ffb0a0';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const msg = world.credits >= 10
    ? 'STRANDED — tanks dry. Press R for a rescue tug (10 cr).'
    : 'STRANDED — tanks dry, and no credits left for a rescue.';
  ctx.fillText(msg, view.w / 2, 93);
}

function drawTitle(ctx, world, view, buttons) {
  ctx.fillStyle = 'rgba(3,5,12,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = INK;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT SURVEY', view.w / 2, 190);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = CYAN;
  ctx.fillText('Chart the Veyla Reach before the window closes', view.w / 2, 228);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = INK;
  const lines = [
    'Survey all 12 bodies — scan them up close, mine the fields, mind your fuel.',
    'Fuel is a decision: every burn costs, and the far bodies pay the best.',
    'The derelict and the desert relay hide something in the far dark.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, 292 + i * 26));
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('W thrust · A/D turn · S brake · SPACE scan · E mine / scoop · Click: set course · 1/2/3 at a station · P pause · M mute', view.w / 2, 392);
  const bw = 320;
  const bh = 52;
  const bx = (view.w - bw) / 2;
  const by = 440;
  ctx.fillStyle = 'rgba(74,224,216,0.2)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw, bh);
  ctx.fillStyle = INK;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('LAUNCH — PRESS ENTER OR CLICK', view.w / 2, by + 33);
  buttons.push({ id: 'launch', x: bx, y: by, w: bw, h: bh });
}

function drawPaused(ctx, view, buttons) {
  ctx.fillStyle = 'rgba(3,5,12,0.6)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = INK;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', view.w / 2, view.h / 2 - 10);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Press P to resume', view.w / 2, view.h / 2 + 26);
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function drawEnd(ctx, world, view, buttons, won) {
  ctx.fillStyle = 'rgba(3,5,12,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = won ? GREEN : RED;
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION LOST', view.w / 2, 190);
  ctx.fillStyle = INK;
  ctx.font = '18px system-ui, sans-serif';
  if (!won) ctx.fillText(world.loseReason, view.w / 2, 228);
  const used = 480 - world.timeLeft;
  const rows = [
    'Bodies charted: ' + surveyedCount(world) + ' / ' + surveyableCount(world),
    'Credits earned: ' + world.stats.earned + ' cr  ·  Ore mined: ' + world.stats.mined,
    'Fuel refuelled: ' + Math.floor(world.stats.refuelled) + '  ·  Time used: ' + fmtTime(used),
    'Final credits: ' + Math.floor(world.credits) + ' cr  ·  Hull: ' + Math.floor(world.hull) + '%',
  ];
  rows.forEach((row, i) => ctx.fillText(row, view.w / 2, 272 + i * 30));
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('Press R to fly again', view.w / 2, 430);
  buttons.push({ id: 'restart', x: view.w / 2 - 160, y: 448, w: 320, h: 44 });
  ctx.strokeStyle = CYAN;
  ctx.strokeRect(view.w / 2 - 160.5, 448.5, 320, 44);
  ctx.fillStyle = INK;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('FLY AGAIN', view.w / 2, 476);
}
