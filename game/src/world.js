// world.js — the state of the Reach and the rules that change it.
// Holds the ship, the bodies, the rocks, the stations, the log and the
// mission clock. Knows nothing about drawing or input: main.js wires those in.
import { BODIES, STATIONS, STARS, WORLD_W, WORLD_H, MISSION_SECONDS, FUEL_MAX, HULL_MAX, ORE_CAP, ORE_PRICE, RESCUE_COST, START_CREDITS, START_FUEL } from './config.js';
import { mulberry32, range } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const bodies = BODIES.map((b) => ({ ...b, surveyed: false, scanRadius: b.scanRadius ?? b.radius }));
  const rocks = [];
  for (const field of bodies.filter((b) => b.kind === 'field')) {
    const count = field.id === 'shatter' ? 42 : 36;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * (field.radius - 30);
      rocks.push({
        field: field.id,
        x: field.x + Math.cos(a) * d,
        y: field.y + Math.sin(a) * d,
        r: range(rng, 9, 26),
        ore: 5,
        vx: range(rng, -6, 6),
        vy: range(rng, -6, 6),
        spin: range(rng, -0.4, 0.4),
        rot: rng() * Math.PI * 2,
      });
    }
  }
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2) });
  }
  const nebulae = [
    { x: 1200, y: 1800, r: 900, color: '88,60,180' },
    { x: 4800, y: 3300, r: 1100, color: '20,90,110' },
    { x: 2800, y: 5200, r: 800, color: '150,60,70' },
  ];
  return {
    seed,
    time: 0,
    timeLeft: MISSION_SECONDS,
    credits: START_CREDITS,
    ore: 0,
    fuel: START_FUEL,
    hull: HULL_MAX,
    ship: { x: 3000, y: 1450, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, braking: false },
    bodies,
    rocks,
    stations: STATIONS.map((s) => ({ ...s })),
    stars: STARS.map((s) => ({ ...s })),
    skyStars: stars,
    nebulae,
    log: [],
    scan: { target: null, progress: 0 },
    mining: { rock: null, progress: 0 },
    scoopMark: Math.floor(START_FUEL / 10),
    nav: null,
    docked: null,
    stranded: false,
    state: 'title',
    loseReason: '',
    stats: { scanned: 0, mined: 0, earned: 0, refuelled: 0 },
  };
}

export function visibleBodies(world) {
  return world.bodies.filter((b) => !b.hidden);
}

export function surveyableCount(world) {
  return world.bodies.length;
}

export function surveyedCount(world) {
  return world.bodies.filter((b) => b.surveyed).length;
}

export function addLog(world, text) {
  const mins = Math.floor((MISSION_SECONDS - world.timeLeft) / 60);
  const secs = Math.floor((MISSION_SECONDS - world.timeLeft) % 60);
  const stamp = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  world.log.push({ stamp, text });
  if (world.log.length > 40) world.log.shift();
}

export function surveyBody(world, body) {
  if (body.surveyed) return;
  body.surveyed = true;
  world.credits += body.value;
  world.stats.scanned += 1;
  world.stats.earned += body.value;
  addLog(world, body.discovery + '  +' + body.value + 'cr');
  if (body.reveal) {
    const next = world.bodies.find((b) => b.id === body.reveal);
    if (next && next.hidden) {
      next.hidden = false;
      addLog(world, 'New contact on the map: ' + next.name + '.');
    }
  }
  if (surveyedCount(world) === surveyableCount(world)) {
    world.state = 'won';
    addLog(world, 'Survey complete. The Reach is charted.');
  }
}

export function damageHull(world, amount, what) {
  if (world.state !== 'playing') return;
  world.hull = Math.max(0, world.hull - amount);
  addLog(world, 'Hull hit' + (what ? ' — ' + what : '') + ': -' + amount + '%.');
  if (world.hull <= 0) {
    world.state = 'lost';
    world.loseReason = 'The Kestrel broke apart on the rocks.';
  }
}

export function refuelAt(world, station) {
  // Fuel is sold by the whole unit: a fractional top-up used to cost a
  // whole credit (the price was rounded up), so sitting at the dock with
  // the key held drained a credit a frame for a sip of fuel.
  const missing = Math.floor(FUEL_MAX - world.fuel);
  if (missing <= 0) return 'Tanks already full.';
  const affordable = Math.floor(world.credits / station.refuel);
  const amount = Math.min(missing, affordable);
  if (amount <= 0) return 'Not enough credits to refuel.';
  const cost = Math.round(amount * station.refuel * 100) / 100;
  world.fuel += amount;
  world.credits -= cost;
  world.stats.refuelled += amount;
  addLog(world, 'Refuelled +' + amount + ' fuel at ' + station.name + ' (-' + cost + 'cr).');
  return null;
}

export function repairAt(world, station) {
  const missing = HULL_MAX - world.hull;
  if (missing <= 0) return 'Hull already at full strength.';
  const affordable = Math.floor(world.credits / station.repair);
  const amount = Math.min(missing, affordable);
  if (amount <= 0) return 'Not enough credits for repairs.';
  const cost = amount * station.repair;
  world.hull += amount;
  world.credits -= cost;
  addLog(world, 'Repaired +' + amount + ' hull at ' + station.name + ' (-' + cost + 'cr).');
  return null;
}

export function sellOre(world) {
  if (world.ore <= 0) return 'Cargo hold is empty.';
  const value = world.ore * ORE_PRICE;
  addLog(world, 'Sold ' + world.ore + ' ore at ' + (world.docked ? world.docked.name : 'the station') + ' (+' + value + 'cr).');
  world.credits += value;
  world.stats.earned += value;
  world.ore = 0;
  return null;
}

export function callRescue(world) {
  if (!world.stranded) return;
  if (world.credits < RESCUE_COST) {
    world.state = 'lost';
    world.loseReason = 'Stranded with an empty tank and no credits for a rescue tug.';
    return;
  }
  world.credits -= RESCUE_COST;
  const harbor = world.stations.find((s) => s.id === 'harbor');
  world.ship.x = harbor.x + 140;
  world.ship.y = harbor.y;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.fuel = 20;
  world.stranded = false;
  addLog(world, 'Rescue tug towed the Kestrel to Harbor Station (-' + RESCUE_COST + 'cr, +20 fuel).');
}

export function nearestBody(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const b of visibleBodies(world)) {
    const d = Math.hypot(b.x - x, b.y - y) - b.scanRadius;
    if (d < bestD) { best = b; bestD = d; }
  }
  return best;
}

export function nearestRock(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const r of world.rocks) {
    if (r.ore <= 0) continue;
    const d = Math.hypot(r.x - x, r.y - y) - r.r;
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
}

export function nearestStation(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.stations) {
    const d = Math.hypot(s.x - x, s.y - y) - s.radius;
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

export function tickClock(world, dt) {
  if (world.state !== 'playing') return;
  world.time += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.state = 'lost';
    world.loseReason = 'The survey window closed with ' + surveyedCount(world) + ' of ' + surveyableCount(world) + ' bodies charted.';
  }
}
