// shots.js — reproducible screenshot staging.
// One job: given ?shot=<name>&seed=<n>, put the game in one exact,
// deterministic state and raise window.__shotReady when the first frame
// is painted. Screenshots are real renders of the game's own code —
// staging only chooses the moment, never draws anything extra.
import { GAME } from './config.js';
import { logBurn, logDiscovery as ledgerLogDiscovery } from './ledger.js';
import { logDiscovery as surveyLogDiscovery, showToast } from './survey.js';

function setTime(state, secondsLeft) {
  state.timeLeft = secondsLeft;
  state.time = GAME.novaSeconds - secondsLeft;
}

// Seed two log entries so the cover shows a Survey Log with content.
function seedLogEntries(state, count) {
  const picks = state.world.sites.filter((s) => !s.found).slice(0, count);
  for (const site of picks) {
    surveyLogDiscovery(state.survey, state.world, site, state.time);
    ledgerLogDiscovery(state.ledger, site);
  }
}

function parkShipNear(state, worldName, dist, angle, vx, vy) {
  const w = state.world.worlds.find((planet) => planet.name === worldName);
  state.ship.x = w.x + Math.cos(angle) * (w.radius + dist);
  state.ship.y = w.y + Math.sin(angle) * (w.radius + dist);
  state.ship.vx = vx;
  state.ship.vy = vy;
  state.ship.angle = Math.atan2(vy, vx);
  state.ship.thrusting = vx !== 0 || vy !== 0;
  // Trail runs opposite the velocity: the wake behind the burn.
  state.ship.trail = [];
  for (let i = 0; i < 30; i++) {
    state.ship.trail.push({
      x: state.ship.x - vx * 0.022 * i,
      y: state.ship.y - vy * 0.022 * i,
      a: Math.max(0.05, 0.7 - i * 0.02),
    });
  }
}

export const SHOTS = ['cover', 'surface', 'map', 'discovery', 'fuel'];

export function applyShot(state, name) {
  state.shot = name;
  const ship = state.ship;
  if (name === 'cover') {
    // Ship mid-burn between Veyle and Halcyon: fuel mid-tank, day 1,
    // two discoveries logged, the ledger already counting burns.
    setTime(state, 402);
    ship.fuel = 61.4;
    state.ledger.fuelSpent = 38.6;
    state.ledger.burns = 3;
    state.ledger.fuelRefuelled = 0;
    seedLogEntries(state, 2);
    // Park on Veyle's far side from Kestrel (angle 2.81 points away from
    // the star) and burn toward Halcyon — mid-burn between two planets.
    parkShipNear(state, 'Veyle', 150, 2.81, 120, -190);
    state.navTarget = state.world.worlds.find((w) => w.name === 'Halcyon');
    state.screen = 'play';
  } else if (name === 'surface') {
    // Landed beside Tarn: a cratered moon, scan ring live on a site,
    // one discovery already in the log.
    setTime(state, 315);
    ship.fuel = 74.0;
    state.ledger.fuelSpent = 26.0;
    state.ledger.burns = 2;
    seedLogEntries(state, 1);
    parkShipNear(state, 'Tarn', 60, 2.4, 0, 0);
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    ship.trail = [];
    const site = state.world.sites.find((s) => s.world === 'Tarn' && !s.found);
    if (site) {
      site.revealed = true;
      state.scanner.active = true;
      state.scanner.progress = 0.55;
      state.scanner.target = site;
      state.scanner.x = ship.x;
      state.scanner.y = ship.y;
      state.scanner.ring = 90;
    }
    state.screen = 'play';
  } else if (name === 'map') {
    // The full star chart: zoomed out, one sector complete, a shortcut
    // charted, deep scanner unlocked, log half full.
    setTime(state, 240);
    ship.fuel = 48.2;
    state.ledger.fuelSpent = 51.8;
    state.ledger.burns = 5;
    // Complete the whole Ember Inner sector (11 sites) the honest way:
    // through the same functions play uses.
    for (const site of state.world.sites.filter((s) => s.sector === 0)) {
      surveyLogDiscovery(state.survey, state.world, site, state.time);
      ledgerLogDiscovery(state.ledger, site);
    }
    const station = state.world.worlds.find((w) => w.name === 'Kestrel Station');
    ship.x = station.x + 40;
    ship.y = station.y - 30;
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    ship.trail = [];
    state.camera.zoom = 0.52;
    state.chartZoom = true; // hold the wide chart framing for the shot
    state.navTarget = state.world.worlds.find((w) => w.name === 'Solace');
    state.screen = 'play';
  } else if (name === 'discovery') {
    // The scan answering: ring at the point of resolution, toast landing.
    setTime(state, 350);
    ship.fuel = 55.8;
    state.ledger.fuelSpent = 44.2;
    state.ledger.burns = 4;
    seedLogEntries(state, 3);
    parkShipNear(state, 'Solace', 120, 0.9, 70, -40);
    // The toast names a discovery already in the log; the ring is
    // answering on the NEXT anomaly, so the shot stays consistent.
    const logged = state.world.sites.find((s) => s.world === 'Solace' && !s.found);
    if (logged) {
      surveyLogDiscovery(state.survey, state.world, logged, state.time);
      ledgerLogDiscovery(state.ledger, logged);
      showToast(state.survey, logged.name, `${logged.world} · +${logged.salvage} cr · logged to the Survey Log`, state.time, 30);
    }
    const site = state.world.sites.find((s) => s.world === 'Solace' && !s.found);
    if (site) {
      site.revealed = true;
      state.scanner.active = true;
      state.scanner.progress = 0.92;
      state.scanner.target = site;
      state.scanner.x = ship.x;
      state.scanner.y = ship.y;
      state.scanner.ring = Math.hypot(site.x - ship.x, site.y - ship.y) * 0.92;
    }
    state.screen = 'play';
  } else if (name === 'fuel') {
    // The fuel decision, as a picture: DAY 3, tank at 9.2, the ledger
    // showing a long burn that cost more than its find returned, two
    // dashed legs — Solace at ~22 fuel (unaffordable, red) against the
    // Halcyon Dawn derelict at ~6 fuel (the lifeline, blue).
    setTime(state, 140);
    ship.fuel = 9.2;
    seedLogEntries(state, 5);
    // Three honest burn sessions through the real ledger functions:
    // 34.2 + 34.2 + 22.4 = 90.8 spent, 9.2 left — every burn a named row.
    logBurn(state.ledger, 34.2, 'burn to Veyle');
    logBurn(state.ledger, 34.2, 'burn to Brume');
    logBurn(state.ledger, 22.4, 'long burn to Marrow');
    parkShipNear(state, 'Brume', 120, 2.9, 40, 20);
    state.navTarget = state.world.worlds.find((w) => w.name === 'Solace');
    state.secondNavTarget = state.world.worlds.find((w) => w.name === 'Halcyon Dawn');
    state.screen = 'play';
  } else {
    state.screen = 'title';
  }
  // Frame the ship.
  if (state.screen === 'play' && name !== 'map') {
    state.camera.x = ship.x;
    state.camera.y = ship.y;
    state.camera.zoom = 1;
    // Per-shot framing offsets (duel fix, R193): nudge the camera so
    // every world disc and its label stays clear of the screen edges
    // and the HUD panels. Staged shots never step the simulation, so
    // the camera holds exactly where applyShot puts it.
    const offsets = { cover: [60, -159], surface: [58, -55], fuel: [44, 30] };
    const off = offsets[name];
    if (off) {
      state.camera.x += off[0];
      state.camera.y += off[1];
    }
  }
  if (name === 'map') {
    state.camera.x = GAME.starX;
    state.camera.y = GAME.starY;
  }
}

export function markShotReady() {
  window.__shotReady = true;
}
