// main.js — the Kestrel's bridge: canvas, loop, state machine and wiring.
// Title -> playing -> paused / won / lost. Reads the URL for ?shot= staging
// and ?autodrive=1, a simple autopilot the maker uses to play-test headless.
import { createWorld, tickClock, nearestStation, refuelAt, repairAt, sellOre, callRescue, addLog } from './world.js';
import { updateShip } from './ship.js';
import { updateScan } from './scan.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autodrive = params.get('autodrive') === '1';

const world = createWorld(20261204);
const input = createInput(canvas);
const audio = createAudio();

let view = { w: 1280, h: 720, cx: world.ship.x, cy: world.ship.y, scale: 1 };
let buttons = [];
let pauseEdge = false;
let muteEdge = false;
let restartEdge = false;
let lastHull = world.hull;
let lastPingTenth = -1;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  view.w = w;
  view.h = h;
}
window.addEventListener('resize', resize);
resize();

if (shotName) {
  applyShot(world, shotName);
} else {
  world.state = 'title';
}

function screenToWorld(sx, sy) {
  return {
    x: view.cx + (sx - view.w / 2) / view.scale,
    y: view.cy + (sy - view.h / 2) / view.scale,
  };
}

function hitButton(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function autopilot(dt) {
  // Fly to the nearest unsurveyed body, scan it, then the next — diverting
  // to a station for fuel before the tanks run dry, or to Brumal's free
  // hydrogen when the credits run out. Headless play-test only; it proves
  // a full survey run works without a human hand.
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  inputOverride.mine = false;
  if (world.stranded) {
    if (world.credits >= 10) {
      callRescue(world);
      // The tug drops the ship at Harbor: any latched waypoint or scoop
      // run belongs to the old position, so drop them both.
      dodge = null;
      scoopLatch = false;
    }
    inputOverride.thrust = false;
    inputOverride.scan = false;
    return;
  }
  const lowFuel = world.fuel < 30;
  const broke = world.credits < 2; // cannot buy even a sip of fuel
  // Docked with business to do: refuel first, then repair, then sell ore.
  // Once the tanks are full, the hull is patched and the hold is empty,
  // fall through and fly on — never sit at the dock. Fuel counts as full
  // at 99: topping a fractional unit would only spam the log.
  const needsFuel = world.fuel < 99 && world.credits >= 1;
  const needsRepair = world.hull < 100 && world.credits >= 2;
  if (world.docked && (needsFuel || needsRepair || world.ore > 0)) {
    inputOverride.thrust = false;
    inputOverride.brake = true;
    inputOverride.scan = false;
    inputOverride.stationRefuel = needsFuel;
    inputOverride.stationRepair = needsRepair;
    inputOverride.stationSell = world.ore > 0;
    return;
  }
  inputOverride.stationRefuel = false;
  inputOverride.stationRepair = false;
  inputOverride.stationSell = false;
  // Hold the scan on the body under the beam. Scanning burns no fuel, so
  // it is worth doing even on an emptying tank — the payout buys fuel.
  const target = world.scan.target;
  if (target) {
    const d = Math.hypot(target.x - ship.x, target.y - ship.y);
    if (d < target.scanRadius + 120) {
      inputOverride.scan = true;
      inputOverride.thrust = false;
      inputOverride.brake = false;
      return;
    }
  }
  // Hold the scoop in Brumal's shadow: free hydrogen, 8 units a second.
  // The latch is the point: start scooping only below 70 fuel and hold
  // until nearly full, or the ship brakes back into the shadow every time
  // the tank dips under full and never leaves.
  const brumal = world.bodies.find((b) => b.id === 'brumal');
  if (brumal && !brumal.hidden) {
    const bd = Math.hypot(brumal.x - ship.x, brumal.y - ship.y) - brumal.radius;
    if (bd < 160 && world.fuel < 100 && (world.fuel < 70 || scoopLatch)) {
      scoopLatch = world.fuel < 98;
      inputOverride.mine = true;
      inputOverride.thrust = false;
      inputOverride.brake = true;
      inputOverride.scan = false;
      return;
    }
    if (bd >= 160) scoopLatch = false;
  }
  // Pick the goal. Low on fuel with credits: the nearest station. Low on
  // fuel and broke: the stations cannot help, so head for Brumal's free
  // hydrogen or the nearest uncharted body — its payout buys fuel.
  // Otherwise: the nearest body still uncharted.
  let goal;
  let docking = false;
  if (lowFuel && !broke) {
    goal = world.stations.reduce((a, s) => (Math.hypot(s.x - ship.x, s.y - ship.y) < Math.hypot(a.x - ship.x, a.y - ship.y) ? s : a));
    docking = true;
  } else if (lowFuel && broke) {
    const options = world.bodies.filter((b) => !b.hidden && !b.surveyed);
    // Brumal is worth flying to only when the tank actually needs the
    // free hydrogen — otherwise the ship would chase the gas giant it is
    // already sitting under.
    if (brumal && !brumal.hidden && world.fuel < 70) options.push(brumal);
    if (options.length === 0) { inputOverride.thrust = false; inputOverride.scan = false; return; }
    goal = options.reduce((a, b) => (Math.hypot(b.x - ship.x, b.y - ship.y) < Math.hypot(a.x - ship.x, a.y - ship.y) ? b : a));
  } else {
    const rest = world.bodies.filter((b) => !b.hidden && !b.surveyed);
    if (rest.length === 0) { inputOverride.thrust = false; inputOverride.scan = false; return; }
    goal = rest.reduce((a, b) => (Math.hypot(b.x - ship.x, b.y - ship.y) < Math.hypot(a.x - ship.x, a.y - ship.y) ? b : a));
  }
  const dx = goal.x - ship.x;
  const dy = goal.y - ship.y;
  const dist = Math.hypot(dx, dy);
  // Steer around a station that lies between the ship and the goal (any
  // station but the one being docked at). The shoulder waypoint is latched
  // until the ship reaches it: re-picking it every frame flips between
  // the two shoulders, and the ship grinds on the station hull instead.
  let aimX = goal.x;
  let aimY = goal.y;
  let aimDist = dist;
  if (dodge && dodge.goalId === goal.id) {
    const dd = Math.hypot(dodge.x - ship.x, dodge.y - ship.y);
    // Hold the latched shoulder until the direct way on is clear of the
    // station — or the ship is on the shoulder. Clearing it merely for
    // getting close re-picks the other shoulder and ping-pongs the ship
    // across the station's face.
    const st = world.stations.find((s) => s.id === dodge.stationId);
    let clear = dd < 60;
    if (st) {
      const gl = dist || 1;
      const sx = st.x - ship.x;
      const sy = st.y - ship.y;
      const along = (sx * dx + sy * dy) / gl;
      const px = sx - (dx / gl) * along;
      const py = sy - (dy / gl) * along;
      if (along <= 0 || along >= gl || Math.hypot(px, py) >= st.radius + 60) clear = true;
    }
    if (clear) dodge = null;
    else { aimX = dodge.x; aimY = dodge.y; aimDist = dd; }
  } else {
    dodge = null;
  }
  if (!dodge) {
    for (const st of world.stations) {
      if (docking && st.id === goal.id) continue;
      const gl = dist || 1;
      const sx = st.x - ship.x;
      const sy = st.y - ship.y;
      const along = (sx * dx + sy * dy) / gl;
      if (along <= 0 || along >= gl) continue; // station not between ship and goal
      const px = sx - (dx / gl) * along;
      const py = sy - (dy / gl) * along;
      if (Math.hypot(px, py) >= st.radius + 60) continue;
      const nx = -dy / gl;
      const ny = dx / gl;
      const off = st.radius + 150;
      const c1 = { x: st.x + nx * off, y: st.y + ny * off };
      const c2 = { x: st.x - nx * off, y: st.y - ny * off };
      const angTo = (p) => {
        let d = Math.atan2(p.y - ship.y, p.x - ship.x) - ship.angle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return Math.abs(d);
      };
      const pick = angTo(c1) <= angTo(c2) ? c1 : c2;
      dodge = { x: pick.x, y: pick.y, stationId: st.id, goalId: goal.id };
      aimX = pick.x;
      aimY = pick.y;
      aimDist = Math.hypot(aimX - ship.x, aimY - ship.y);
      break;
    }
  }
  const want = Math.atan2(aimY - ship.y, aimX - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  inputOverride.left = diff < -0.12;
  inputOverride.right = diff > 0.12;
  inputOverride.thrust = Math.abs(diff) < 0.6 && aimDist > 120;
  // Docking needs a gentle arrival: brake early so the speed is under 90
  // at the dock. Anywhere else, brake only when close and fast.
  inputOverride.brake = docking ? (dist < 320 && speed > 80) : (aimDist < 260 && speed > 160);
  inputOverride.scan = !!target;
}

const inputOverride = {
  thrust: false, brake: false, left: false, right: false, scan: false, mine: false,
  stationRefuel: false, stationRepair: false, stationSell: false,
  clearKey() { /* the autopilot recomputes its keys every frame */ },
};

// Autopilot memory, kept between frames so its choices do not flip-flop:
// scoopLatch holds a scoop run until the tank is nearly full, dodge holds
// the shoulder waypoint around a station until the ship reaches it.
let scoopLatch = false;
let dodge = null;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;

  // The autopilot writes its keys first, so the effective input below is
  // the one it just chose — never a frame behind.
  if (autodrive && world.state === 'playing') autopilot(dt);
  const eff = autodrive && world.state === 'playing' ? inputOverride : input;

  // Edge-triggered keys: pause, mute, restart.
  const pausePressed = input.paused;
  if (pausePressed && !pauseEdge) {
    if (world.state === 'playing') world.state = 'paused';
    else if (world.state === 'paused') world.state = 'playing';
  }
  pauseEdge = pausePressed;
  const mutePressed = input.mute;
  if (mutePressed && !muteEdge) {
    audio.setMuted(!audio.muted);
    addLog(world, audio.muted ? 'Audio muted.' : 'Audio on.');
  }
  muteEdge = mutePressed;
  const restartPressed = input.restart;
  if (restartPressed && !restartEdge) {
    if (world.state === 'won' || world.state === 'lost') restart();
    else if (world.stranded) callRescue(world);
  }
  restartEdge = restartPressed;

  // Clicks: buttons first, then the map.
  for (const click of input.takeClicks()) {
    audio.unlock();
    const hit = hitButton(click.x, click.y);
    if (hit === 'launch' && world.state === 'title') {
      world.state = 'playing';
      audio.unlock();
      addLog(world, 'Launched from Harbor Station. Survey the Reach.');
      continue;
    }
    if (hit === 'restart' && (world.state === 'won' || world.state === 'lost')) {
      restart();
      continue;
    }
    if (hit === 'refuel' && world.docked) { const m = refuelAt(world, world.docked); if (m) addLog(world, m); else audio.clunk(); continue; }
    if (hit === 'repair' && world.docked) { const m = repairAt(world, world.docked); if (m) addLog(world, m); else audio.clunk(); continue; }
    if (hit === 'sell' && world.docked) { const m = sellOre(world); if (m) addLog(world, m); else audio.clunk(); continue; }
    if (world.state === 'title' && input.enter) { world.state = 'playing'; continue; }
    if (world.state === 'playing') {
      const p = screenToWorld(click.x, click.y);
      const body = world.bodies.find((b) => !b.hidden && Math.hypot(b.x - p.x, b.y - p.y) < b.radius + 40);
      if (body) world.nav = { x: body.x, y: body.y, name: body.name };
      else world.nav = { x: p.x, y: p.y, name: 'Waypoint' };
    }
  }
  if (input.enter && world.state === 'title') {
    world.state = 'playing';
    audio.unlock();
    addLog(world, 'Launched from Harbor Station. Survey the Reach.');
    input.clearKey('enter');
  }

  if (world.state === 'playing') {
    tickClock(world, dt);
    updateShip(world, eff, dt);
    updateScan(world, eff, dt);
    // Docking: slow near a station and the services open.
    const st = nearestStation(world, world.ship.x, world.ship.y, 60);
    const speed = Math.hypot(world.ship.vx, world.ship.vy);
    world.docked = st && speed < 90 ? st : null;
    if (world.docked) {
      if (eff.stationRefuel) { const m = refuelAt(world, world.docked); if (m) addLog(world, m); eff.clearKey('1'); }
      if (eff.stationRepair) { const m = repairAt(world, world.docked); if (m) addLog(world, m); eff.clearKey('2'); }
      if (eff.stationSell) { const m = sellOre(world); if (m) addLog(world, m); eff.clearKey('3'); }
    }
    // Sound follows the ship.
    audio.engine(world.ship.thrusting, Math.hypot(world.ship.vx, world.ship.vy));
    if (world.hull < lastHull) audio.thud();
    const pingTenth = Math.floor(world.scan.progress * 10);
    if (world.scan.target && world.scan.progress > 0 && pingTenth !== lastPingTenth) audio.scanPing();
    lastPingTenth = pingTenth;
    lastHull = world.hull;
  } else {
    audio.engine(false, 0);
  }
  if (world.state === 'won' && !frame.wonPlayed) { frame.wonPlayed = true; audio.fanfare(); }
  if (world.state === 'lost' && !frame.lostPlayed) { frame.lostPlayed = true; audio.sad(); }

  // Camera follows the ship, clamped inside the Reach.
  const tx = Math.max(view.w / 2, Math.min(6000 - view.w / 2, world.ship.x));
  const ty = Math.max(view.h / 2, Math.min(6000 - view.h / 2, world.ship.y));
  view.cx += (tx - view.cx) * Math.min(1, dt * 5);
  view.cy += (ty - view.cy) * Math.min(1, dt * 5);

  const out = render(ctx, world, view, input);
  buttons = out.buttons;
  window.__game = { world, view, state: world.state };
  if (shotName) window.__shotReady = true;
}

function restart() {
  const fresh = createWorld(20261204);
  Object.assign(world, fresh);
  world.state = 'playing';
  frame.wonPlayed = false;
  frame.lostPlayed = false;
  lastHull = world.hull;
  // A fresh world means fresh autopilot memory too.
  dodge = null;
  scoopLatch = false;
  addLog(world, 'Launched from Harbor Station. Survey the Reach.');
}

requestAnimationFrame(frame);
