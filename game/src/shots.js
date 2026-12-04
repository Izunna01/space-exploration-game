// shots.js — deterministic stagings for the four screenshots. Each one puts
// the ship, the survey state and the log in a fixed place, so the same shot
// renders the same frame twice. Nothing here is random. The survey calls
// already write the log, so staging adds no duplicate lines.
import { surveyBody } from './world.js';

function setShip(world, x, y, angle) {
  world.ship.x = x;
  world.ship.y = y;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.ship.angle = angle;
  world.ship.thrusting = true;
}

function surveyIds(world, ids) {
  for (const id of ids) {
    const b = world.bodies.find((x) => x.id === id);
    if (b && !b.surveyed) surveyBody(world, b);
  }
}

export function applyShot(world, name) {
  world.log = [];
  if (name === 'title') {
    world.state = 'title';
    setShip(world, 3150, 1560, -0.6);
    world.fuel = 80;
    world.credits = 150;
    return;
  }
  if (name === 'scan') {
    world.state = 'playing';
    surveyIds(world, ['cinder', 'tethys', 'pale', 'karg']);
    const aurelia = world.bodies.find((b) => b.id === 'aurelia');
    setShip(world, aurelia.x - 190, aurelia.y + 60, 0.15);
    world.scan.target = aurelia;
    world.scan.progress = 0.62;
    world.fuel = 64;
    world.credits = 640;
    world.nav = { x: aurelia.x, y: aurelia.y, name: 'Aurelia' };
    return;
  }
  if (name === 'field') {
    world.state = 'playing';
    surveyIds(world, ['cinder', 'tethys', 'brumal', 'halcyon', 'shatter']);
    const rock = world.rocks.find((r) => r.field === 'shatter' && r.ore > 0);
    setShip(world, rock.x - 120, rock.y + 40, 0.1);
    world.mining.rock = rock;
    world.mining.progress = 0.45;
    world.fuel = 34;
    world.ore = 12;
    world.credits = 486;
    world.nav = { x: 900, y: 4300, name: 'The Shatter' };
    world.log.push({ stamp: '04:12', text: 'Rock mined dry. 12 ore in the hold.' });
    return;
  }
  if (name === 'complete') {
    world.state = 'won';
    world.timeLeft = 96;
    surveyIds(world, ['cinder', 'tethys', 'pale', 'karg', 'halcyon', 'brumal', 'aurelia', 'shatter', 'giants', 'meridian', 'anomaly', 'veil']);
    setShip(world, 5450, 1400, -2.2);
    world.fuel = 41;
    world.ore = 9;
    world.credits = 2410;
    world.stats.mined = 27;
    world.stats.refuelled = 132;
    return;
  }
}

export const SHOT_NAMES = ['title', 'scan', 'field', 'complete'];
