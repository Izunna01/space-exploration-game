// scan.js — the surveyor's tools: hold scan near a body to chart it, and
// hold mine near a rock to pull ore from it. Both answer with a progress
// ring and a log line when they land.
import { SCAN_RANGE, SCAN_SECONDS, MINE_RANGE, ORE_CAP } from './config.js';
import { nearestBody, nearestRock, surveyBody, addLog } from './world.js';

export function updateScan(world, input, dt) {
  const ship = world.ship;
  const target = nearestBody(world, ship.x, ship.y, SCAN_RANGE);
  if (!target || target.surveyed) {
    // A surveyed body is charted: it is no longer a scan target, so the
    // beam — and anything steering by it — moves on to the next body.
    world.scan.target = null;
    world.scan.progress = 0;
  } else {
    world.scan.target = target;
    if (input.scan) {
      world.scan.progress += dt / SCAN_SECONDS;
      if (world.scan.progress >= 1) {
        world.scan.progress = 0;
        surveyBody(world, target);
      }
    } else {
      world.scan.progress = Math.max(0, world.scan.progress - dt * 0.8);
    }
  }
  // Mining: hold mine near a rock; the beam pulls ore into the hold.
  const rock = nearestRock(world, ship.x, ship.y, MINE_RANGE);
  if (!rock || world.ore >= ORE_CAP) {
    world.mining.rock = null;
    world.mining.progress = 0;
  } else {
    world.mining.rock = rock;
    if (input.mine) {
      world.mining.progress += dt / 0.8;
      if (world.mining.progress >= 1) {
        world.mining.progress = 0;
        rock.ore -= 1;
        world.ore += 1;
        world.stats.mined += 1;
        if (rock.ore <= 0) {
          addLog(world, 'Rock mined dry. ' + world.ore + ' ore in the hold.');
        }
      }
    } else {
      world.mining.progress = Math.max(0, world.mining.progress - dt);
    }
  }
  // Scooping: hold mine in Brumal's shadow and the tanks fill for free.
  // The log line fires when the fuel crosses a 10-unit mark, so a scoop
  // run writes a steady trail instead of a random sprinkle.
  const brumal = world.bodies.find((b) => b.id === 'brumal');
  if (brumal && !brumal.hidden) {
    const d = Math.hypot(brumal.x - ship.x, brumal.y - ship.y) - brumal.radius;
    if (d < 160 && input.mine && world.fuel < 100) {
      world.fuel = Math.min(100, world.fuel + 8 * dt);
      const band = Math.floor(world.fuel / 10);
      if (band !== world.scoopMark) {
        world.scoopMark = band;
        addLog(world, 'Scooping hydrogen from Brumal…');
      }
    }
  }
}
