// world.js — builds the Kestrel Reach from a seed.
// One job: turn config + seed into placed worlds, sites, stations and
// sectors. Nothing here draws or moves; it only lays out the map.
import { GAME, WORLDS, SECTORS, DISCOVERY_NAMES, SALVAGE } from './config.js';
import { makeRng } from './rng.js';

function rarityFor(rng) {
  const roll = rng.next();
  if (roll < 0.14) return 'relic';
  if (roll < 0.45) return 'rare';
  return 'common';
}

function salvageFor(rng, rarity) {
  const band = SALVAGE[rarity];
  return Math.round(rng.range(band[0], band[1]));
}

// Place a site on a ring around its world, spread by golden angle so no
// two sites of a world crowd each other.
function placeSites(rng, world, usedNames) {
  const names = DISCOVERY_NAMES[world.kind];
  const sites = [];
  const baseAngle = rng.range(0, Math.PI * 2);
  for (let i = 0; i < world.sites; i++) {
    const angle = baseAngle + i * 2.39996; // golden angle
    const dist = world.radius + rng.range(58, 120);
    const rarity = rarityFor(rng);
    const name = names[i % names.length];
    sites.push({
      id: `${world.name}:${i}`,
      world: world.name,
      sector: world.sector,
      name: usedNames.has(name) ? `${name} II` : name,
      x: world.x + Math.cos(angle) * dist,
      y: world.y + Math.sin(angle) * dist,
      rarity,
      salvage: salvageFor(rng, rarity),
      found: false,
      revealed: world.sector === 0, // inner sector anomalies show from the start
    });
    usedNames.add(name);
  }
  return sites;
}

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const usedNames = new Set();
  const worlds = WORLDS.map((def) => {
    const x = GAME.starX + Math.cos(def.angle) * def.orbit;
    const y = GAME.starY + Math.sin(def.angle) * def.orbit * 0.72;
    return {
      name: def.name,
      kind: def.kind,
      sector: def.sector,
      orbit: def.orbit,
      angle: def.angle,
      radius: def.radius,
      sites: def.sites, // how many discoveries hide on this world
      refuel: def.refuel || null,
      x,
      y,
      // Worlds drift slowly on their orbits; the angle is the live one.
      orbitSpeed: (0.02 + rng.range(0, 0.02)) * (def.orbit < 500 ? 1 : -1),
      spin: rng.range(0, Math.PI * 2),
      spinSpeed: rng.range(-0.08, 0.08),
      // Crater/band marks, seeded per world so each world keeps its face.
      marks: Array.from({ length: def.kind === 'cratered' ? 14 : 6 }, () => ({
        a: rng.range(0, Math.PI * 2),
        d: rng.range(0.15, 0.85),
        r: rng.range(0.06, 0.2),
      })),
    };
  });

  const sites = [];
  for (const world of worlds) sites.push(...placeSites(rng, world, usedNames));

  const sectors = SECTORS.map((s) => ({
    ...s,
    total: sites.filter((site) => site.sector === s.id).length,
    found: 0,
    complete: false,
    deepScanner: s.id === 0, // the inner sector starts scanned
  }));

  return {
    seed,
    worlds,
    sites,
    sectors,
    star: { x: GAME.starX, y: GAME.starY, radius: GAME.starRadius },
    shortcuts: [],
  };
}

// Advance the slow orbital drift. Worlds move; sites ride with them.
export function stepWorld(world, dt) {
  for (const w of world.worlds) {
    w.angle += w.orbitSpeed * dt * 0.01;
    w.spin += w.spinSpeed * dt;
    w.x = GAME.starX + Math.cos(w.angle) * w.orbit;
    w.y = GAME.starY + Math.sin(w.angle) * w.orbit * 0.72;
  }
  for (const site of world.sites) {
    const w = world.worlds.find((planet) => planet.name === site.world);
    if (!w) continue;
    const dx = site.x - w.x;
    const dy = site.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx) + w.orbitSpeed * dt * 0.01;
    site.x = w.x + Math.cos(angle) * dist;
    site.y = w.y + Math.sin(angle) * dist;
  }
}

export function worldByName(world, name) {
  return world.worlds.find((w) => w.name === name);
}

export function sitesOfWorld(world, name) {
  return world.sites.filter((s) => s.world === name);
}

export function sitesOfSector(world, sectorId) {
  return world.sites.filter((s) => s.sector === sectorId);
}
