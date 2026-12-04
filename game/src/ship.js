// ship.js — how the Kestrel moves: thrust, turn, brake, drift, and what
// happens when it meets something solid. Pure motion, no drawing.
import { THRUST_ACCEL, TURN_RATE, BRAKE_ACCEL, DRAG, MAX_SPEED, WORLD_W, WORLD_H } from './config.js';
import { damageHull } from './world.js';

export function updateShip(world, input, dt) {
  const ship = world.ship;
  ship.thrusting = false;
  ship.braking = false;
  if (input.left) ship.angle -= TURN_RATE * dt;
  if (input.right) ship.angle += TURN_RATE * dt;
  if (input.thrust && world.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    world.fuel = Math.max(0, world.fuel - 6 * dt);
  }
  if (input.brake) {
    ship.braking = true;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const cut = Math.min(speed, BRAKE_ACCEL * dt);
      ship.vx -= nx * cut;
      ship.vy -= ny * cut;
    }
  }
  const drag = Math.exp(-DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce off it, gently.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
  collideShip(world);
  if (world.fuel <= 0 && !world.stranded && world.state === 'playing') {
    world.stranded = true;
    world.ship.vx *= 0.2;
    world.ship.vy *= 0.2;
  }
}

function collideShip(world) {
  const ship = world.ship;
  const SHIP_R = 16;
  const hit = (cx, cy, r, what) => {
    const dx = ship.x - cx;
    const dy = ship.y - cy;
    const d = Math.hypot(dx, dy);
    const min = r + SHIP_R;
    if (d >= min || d === 0) return;
    const nx = dx / d;
    const ny = dy / d;
    ship.x = cx + nx * min;
    ship.y = cy + ny * min;
    const into = ship.vx * nx + ship.vy * ny;
    if (into < 0) {
      ship.vx -= 2 * into * nx;
      ship.vy -= 2 * into * ny;
      ship.vx *= 0.6;
      ship.vy *= 0.6;
      if (-into > 140) damageHull(world, 8, what);
    }
  };
  for (const s of world.stars) hit(s.x, s.y, s.radius, s.name);
  for (const b of world.bodies) {
    if (b.hidden) continue;
    if (b.kind === 'field') continue; // fields are rock clouds, not solid
    hit(b.x, b.y, b.radius, b.name);
  }
  for (const st of world.stations) hit(st.x, st.y, st.radius, st.name);
  for (const r of world.rocks) {
    if (r.ore <= 0) continue;
    const dx = ship.x - r.x;
    const dy = ship.y - r.y;
    const d = Math.hypot(dx, dy);
    const min = r.r + SHIP_R;
    if (d >= min || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    ship.x = r.x + nx * min;
    ship.y = r.y + ny * min;
    const into = ship.vx * nx + ship.vy * ny;
    if (into < 0) {
      ship.vx -= 2 * into * nx;
      ship.vy -= 2 * into * ny;
      ship.vx *= 0.6;
      ship.vy *= 0.6;
      r.vx += nx * 30;
      r.vy += ny * 30;
      if (-into > 120) damageHull(world, 8, 'an asteroid');
    }
  }
}
