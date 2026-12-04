// ship.js — the survey ship Kestrel's Lantern, its flight model and its tank.
// One job: thrust, drift, gravity, docking and the fuel that every burn
// spends. It never draws and never decides what a discovery means.
import { GAME } from './config.js';

export function createShip(world) {
  const station = world.worlds.find((w) => w.refuel === 'station');
  return {
    // Parked at Kestrel Station, nose out, tank full.
    x: station.x + station.radius + 46,
    y: station.y,
    vx: 0,
    vy: 0,
    angle: 0, // nose bearing, radians
    fuel: GAME.fuelStart,
    thrusting: false,
    braking: false,
    docked: null, // world name while docked, else null
    stranded: false,
    trail: [], // recent positions for the engine trail
    speed: 0,
  };
}

// Nearest refuel world within docking distance, or null.
export function dockTarget(world, ship) {
  for (const w of world.worlds) {
    if (!w.refuel) continue;
    const d = Math.hypot(ship.x - w.x, ship.y - w.y);
    if (d < w.radius + 34) return w;
  }
  return null;
}

export function stepShip(world, ship, input, dt, onBurn) {
  if (ship.docked || ship.stranded) return;

  const tx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ty = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const thrusting = tx !== 0 || ty !== 0;
  const braking = input.brake && !thrusting;

  // Steer toward the thrust direction; the nose follows the burn.
  if (thrusting) {
    const want = Math.atan2(ty, tx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 10);
  }

  // Kestrel's pull: gentle far out, firm close in. The star is a hazard
  // as well as a landmark — falling in ends the run.
  const dxs = GAME.starX - ship.x;
  const dys = GAME.starY - ship.y;
  const ds = Math.hypot(dxs, dys) || 1;
  const pull = Math.min(GAME.starGravity / (ds * ds), GAME.gravityCap);
  ship.vx += (dxs / ds) * pull * dt;
  ship.vy += (dys / ds) * pull * dt;

  if (thrusting && ship.fuel > 0) {
    const mag = Math.hypot(tx, ty) || 1;
    ship.vx += (tx / mag) * GAME.thrustAccel * dt;
    ship.vy += (ty / mag) * GAME.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - GAME.burnRate * dt);
    ship.thrusting = true;
    if (onBurn) onBurn(GAME.burnRate * dt, 'main burn');
  } else {
    ship.thrusting = false;
  }

  if (braking && ship.fuel > 0) {
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
    ship.fuel = Math.max(0, ship.fuel - GAME.brakeRate * dt);
    ship.braking = true;
    if (onBurn) onBurn(GAME.brakeRate * dt, 'retro brake');
  } else {
    ship.braking = false;
  }

  // Drag keeps the top speed honest; the ship still drifts, it never stops.
  const drag = Math.max(0, 1 - GAME.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > GAME.maxSpeed) {
    ship.vx = (ship.vx / speed) * GAME.maxSpeed;
    ship.vy = (ship.vy / speed) * GAME.maxSpeed;
  }
  ship.speed = Math.hypot(ship.vx, ship.vy);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge. Bounce softly off it; the map is the game.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > GAME.worldWidth - 40) { ship.x = GAME.worldWidth - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > GAME.worldHeight - 40) { ship.y = GAME.worldHeight - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Burned into the star.
  if (ds < GAME.starRadius + 14) {
    ship.stranded = true;
    ship.strandedWhy = 'fell into Kestrel';
  }

  // Out of fuel and adrift: stranded unless a refuel world is in reach.
  // Docking range is generous — a dead stick can still coast home.
  if (ship.fuel <= 0 && ship.speed < 12) {
    const near = dockTarget(world, ship);
    if (!near) {
      ship.stranded = true;
      ship.strandedWhy = 'ran dry, adrift between worlds';
    }
  }

  // Engine trail: keep the last second of positions, fade with age.
  ship.trail.push({ x: ship.x, y: ship.y, a: ship.thrusting ? 0.9 : 0.25 });
  while (ship.trail.length > 40) ship.trail.shift();
  for (const p of ship.trail) p.a *= Math.max(0, 1 - dt * 1.6);
}

// Dock: hold still beside a station or derelict and the tank refills.
export function tryDock(world, ship) {
  const target = dockTarget(world, ship);
  if (!target) return null;
  if (ship.speed > 60) return { blocked: true, name: target.name };
  ship.docked = target.name;
  ship.vx = 0;
  ship.vy = 0;
  return { docked: true, name: target.name, kind: target.refuel };
}

export function refuelTick(ship, kind, dt) {
  const rate = kind === 'station' ? 55 : 22; // fuel per second while docked
  const before = ship.fuel;
  ship.fuel = Math.min(GAME.fuelMax, ship.fuel + rate * dt);
  return ship.fuel - before;
}

export function undock(ship) {
  ship.docked = null;
}
