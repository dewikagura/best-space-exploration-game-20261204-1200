// scan.js — the scan that answers.
// One job: the scan ring, the ping, and the resolution of an anomaly into
// a named discovery. A scan only answers when the ship is close enough to
// a site; the deep-range scanner doubles that reach.
import { GAME } from './config.js';

export function createScanner() {
  return {
    active: false,
    progress: 0, // 0..1 across the ring's travel
    target: null, // site being scanned, or null for an empty ping
    x: 0,
    y: 0,
    ring: 0, // current ring radius in world units
    lastPing: null, // { x, y, found, at } for the fading ping marker
  };
}

// The site nearest the ship within the current scan reach, if any.
// Only revealed anomalies can be scanned: uncharted space stays silent
// until the deep-range scanner (or the inner sector's start) reveals it.
export function scanTarget(world, ship, deepScanner) {
  const reach = deepScanner ? GAME.deepScanRange : GAME.scanRange;
  let best = null;
  let bestD = reach;
  for (const site of world.sites) {
    if (site.found || !site.revealed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

export function startScan(scanner, world, ship, deepScanner) {
  if (scanner.active || ship.docked || ship.stranded) return false;
  const target = scanTarget(world, ship, deepScanner);
  scanner.active = true;
  scanner.progress = 0;
  scanner.target = target;
  scanner.x = ship.x;
  scanner.y = ship.y;
  scanner.ring = 0;
  return true;
}

// Advance the ring. Returns the resolved site (or 'empty') when it lands.
export function stepScan(scanner, dt) {
  if (!scanner.active) return null;
  scanner.progress += dt / GAME.scanSeconds;
  const reach = scanner.target
    ? Math.hypot(scanner.target.x - scanner.x, scanner.target.y - scanner.y) + 30
    : GAME.scanRange;
  scanner.ring = reach * Math.min(1, scanner.progress);
  if (scanner.progress >= 1) {
    const target = scanner.target;
    scanner.active = false;
    scanner.progress = 0;
    scanner.lastPing = { x: scanner.x, y: scanner.y, found: !!target, at: 0 };
    return target || 'empty';
  }
  return null;
}

export function cancelScan(scanner) {
  scanner.active = false;
  scanner.progress = 0;
  scanner.target = null;
}
