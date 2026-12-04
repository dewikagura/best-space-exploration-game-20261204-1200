// main.js — the game loop and the state machine.
// One job: own the state, step the systems once a frame, and hand the
// state to the renderer. Title → play → paused → over, and back with R.
import { GAME } from './config.js';
import { makeRng } from './rng.js';
import { buildWorld, stepWorld } from './world.js';
import { createShip, stepShip, tryDock, refuelTick, undock, dockTarget } from './ship.js';
import { createLedger, logBurn, logRefuel, logDiscovery as ledgerLogDiscovery, finalScore } from './ledger.js';
import { createSurvey, logDiscovery as surveyLogDiscovery, showToast, toastAlive } from './survey.js';
import { createScanner, startScan, stepScan, cancelScan, scanTarget } from './scan.js';
import { createAudio, unlockAudio, setMuted, playScanPing, playDiscovery, playDock, playUiBlip, playNovaDrone, startThrust, stopThrust } from './audio.js';
import { createInput, bindInput, consumeEdges } from './input.js';
import { createRenderer, render, drawStarfield } from './render.js';
import { applyShot, markShotReady, SHOTS } from './shots.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);

function buildStars(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const colors = ['#ffffff', '#cfe4ff', '#ffe9c8', '#ffc8c8'];
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: rng.range(0, GAME.worldWidth),
      y: rng.range(0, GAME.worldHeight),
      s: rng.next() < 0.85 ? 1 : 2,
      a: rng.range(0.35, 1),
      c: rng.pick(colors),
      p: rng.range(0.15, 0.6), // parallax factor
      tw: rng.range(0.5, 2.5),
      ph: rng.range(0, Math.PI * 2),
    });
  }
  return stars;
}

function createState(seed) {
  const world = buildWorld(seed);
  return {
    seed,
    screen: 'title',
    time: 0,
    timeLeft: GAME.novaSeconds,
    world,
    stars: buildStars(seed),
    ship: createShip(world),
    ledger: createLedger(),
    survey: createSurvey(world),
    scanner: createScanner(),
    camera: { x: 0, y: 0, zoom: 1 },
    chartZoom: false, // C toggles the wide star-chart framing
    navTarget: null,
    secondNavTarget: null, // the alternative leg, when the player weighs two routes
    scanCandidate: null,
    banner: null,
    won: false,
    overTitle: '',
    overLine: '',
    finalScore: 0,
    muted: false,
    shot: null,
    novaWarned: false,
  };
}

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '4242', 10) || 4242;
const shotName = params.get('shot');
const state = createState(seed);
const input = createInput();
const audio = createAudio();
bindInput(input, canvas, () => unlockAudio(audio));

// The debug handle the playtest script reads. It exposes state, never
// lets a page rewrite the game from outside.
window.KESTREL = {
  get screen() { return state.screen; },
  get timeLeft() { return state.timeLeft; },
  get fuel() { return state.ship.fuel; },
  get found() { return state.survey.found; },
  get salvage() { return state.ledger.salvage; },
  get ship() { return { x: state.ship.x, y: state.ship.y, speed: state.ship.speed }; },
  get docked() { return state.ship.docked; },
  state,
};

if (shotName && SHOTS.includes(shotName)) {
  applyShot(state, shotName);
} else {
  // Title screen orbits the camera slowly around the star.
  state.camera.x = GAME.starX;
  state.camera.y = GAME.starY;
}

function endRun(won, title, line) {
  state.screen = 'over';
  state.won = won;
  state.overTitle = title;
  state.overLine = line;
  state.finalScore = finalScore(state.ledger, state.ship.fuel, won);
  stopThrust(audio);
  if (!won) playNovaDrone(audio);
}

function resolveScan(resolved) {
  if (resolved === 'empty') {
    showToast(state.survey, 'Empty ping', 'Nothing here but cold static. Burn somewhere richer.', state.time);
    return;
  }
  const site = resolved;
  const event = surveyLogDiscovery(state.survey, state.world, site, state.time);
  ledgerLogDiscovery(state.ledger, site);
  playDiscovery(audio, site.rarity);
  showToast(state.survey, site.name, `${site.world} · +${site.salvage} cr · logged to the Survey Log`, state.time);
  if (event) {
    state.banner = {
      text: `${state.world.sectors[event.sector].name} PAGE COMPLETE — DEEP-RANGE SCANNER ONLINE`,
      sub: event.shortcut ? `Charted shortcut: ${event.shortcut}` : 'Next sector anomalies revealed on the chart.',
      until: state.time + 4.5,
    };
  }
  if (state.survey.found >= state.survey.total) {
    endRun(true, 'CHART COMPLETE', 'All 40 discoveries logged before the nova. The Reach is mapped — fly home, Lantern.');
  }
}

function updateCamera(dt) {
  const cam = state.camera;
  if (state.screen === 'title') {
    cam.x = GAME.starX + Math.cos(state.time * 0.05) * 260;
    cam.y = GAME.starY + Math.sin(state.time * 0.05) * 180;
    cam.zoom = 0.9;
    return;
  }
  // In play the camera follows the ship; in chart zoom it frames the star.
  const targetZoom = state.chartZoom ? 0.52 : 1;
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 4);
  const tx = state.chartZoom ? GAME.starX : state.ship.x;
  const ty = state.chartZoom ? GAME.starY : state.ship.y;
  cam.x += (tx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 5);
  const halfW = 640 / cam.zoom;
  const halfH = 360 / cam.zoom;
  cam.x = Math.max(halfW, Math.min(GAME.worldWidth - halfW, cam.x));
  cam.y = Math.max(halfH, Math.min(GAME.worldHeight - halfH, cam.y));
}

function step(dt) {
  state.time += dt;
  if (state.screen === 'title') {
    stepWorld(state.world, dt);
    updateCamera(dt);
    // Launch from the title: Enter or a click anywhere.
    if (input.startPressed || input.clicked) {
      state.screen = 'play';
      playUiBlip(audio);
    }
    return;
  }
  if (state.screen === 'paused') {
    if (input.pausePressed) {
      state.screen = 'play';
      playUiBlip(audio);
    }
    return;
  }
  if (state.screen === 'over') {
    stepWorld(state.world, dt);
    return;
  }

  // Play.
  state.timeLeft = Math.max(0, GAME.novaSeconds - state.time);
  if (state.timeLeft <= 60 && !state.novaWarned) {
    state.novaWarned = true;
    playNovaDrone(audio);
  }
  if (state.timeLeft <= 0) {
    endRun(false, 'NOVA', 'Kestrel went nova with the chart unfinished. The light took the Reach — and the Lantern with it.');
    return;
  }

  stepWorld(state.world, dt);

  // Edge-triggered actions.
  if (input.pausePressed) {
    state.screen = 'paused';
    stopThrust(audio);
    playUiBlip(audio);
  }
  if (input.mutePressed) {
    state.muted = !state.muted;
    setMuted(audio, state.muted);
  }
  if (input.chartPressed) {
    state.chartZoom = !state.chartZoom;
    playUiBlip(audio);
  }
  if (input.scanPressed) {
    if (startScan(state.scanner, state.world, state.ship, state.survey.deepScanner)) {
      playScanPing(audio);
    }
  }
  if (input.dockPressed) {
    if (state.ship.docked) {
      undock(state.ship);
      playUiBlip(audio);
    } else {
      const res = tryDock(state.world, state.ship);
      if (res && res.docked) {
        playDock(audio);
        const gained = state.ship.fuel < GAME.fuelMax
          ? (res.kind === 'station' ? GAME.fuelMax - state.ship.fuel : Math.min(GAME.derelictRefuel, GAME.fuelMax - state.ship.fuel))
          : 0;
        if (gained > 0) logRefuel(state.ledger, gained, res.name);
      } else if (res && res.blocked) {
        showToast(state.survey, 'Too fast to dock', `Slow below 60 u/s beside ${res.name}.`, state.time, 2.2);
      }
    }
  }
  if (input.clicked && input.clickX !== null) {
    // Click a world to plot a route; click empty space to clear it.
    const wx = state.camera.x + (input.clickX - 640) / state.camera.zoom;
    const wy = state.camera.y + (input.clickY - 360) / state.camera.zoom;
    let best = null;
    let bestD = 60;
    for (const w of state.world.worlds) {
      const d = Math.hypot(w.x - wx, w.y - wy);
      if (d < bestD + w.radius) { bestD = d; best = w; }
    }
    if (best) {
      state.navTarget = best;
      playUiBlip(audio);
    } else {
      state.navTarget = null;
    }
    // Clicking the title's launch area also launches.
    if (state.screen === 'title') state.screen = 'play';
  }
  if (input.startPressed && state.screen === 'title') {
    state.screen = 'play';
    playUiBlip(audio);
  }

  // Docked: refuel over time, no flight.
  if (state.ship.docked) {
    const w = state.world.worlds.find((planet) => planet.name === state.ship.docked);
    if (w) {
      const gained = refuelTick(state.ship, w.refuel, dt);
      if (gained > 0) logRefuel(state.ledger, gained, w.name);
      if (state.ship.fuel >= GAME.fuelMax) {
        showToast(state.survey, 'Tank full', `${w.name} — burn wisely, Lantern.`, state.time, 2.0);
      }
    }
  } else {
    stepShip(state.world, state.ship, input, dt, (amount, reason) => logBurn(state.ledger, amount, reason));
    if (state.ship.thrusting) startThrust(audio);
    else stopThrust(audio);
  }

  // Scan resolution.
  const resolved = stepScan(state.scanner, dt);
  if (resolved) resolveScan(resolved);
  state.scanCandidate = state.ship.docked ? null
    : scanTarget(state.world, state.ship, state.survey.deepScanner);

  // Stranded or burned into the star.
  if (state.ship.stranded) {
    const why = state.ship.strandedWhy || 'ran dry, adrift between worlds';
    endRun(false, 'STRANDED', `The Lantern ${why}. No fuel, no rescue, no chart.`);
    return;
  }

  if (state.banner && state.time >= state.banner.until) state.banner = null;
  if (!toastAlive(state.survey, state.time)) state.survey.toast = null;

  updateCamera(dt);
}

let last = performance.now();
let firstFrame = true;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Staged screenshots freeze the simulation: the shot IS the state,
  // so the ship keeps its burn, the ring holds its radius, the toast
  // stays landed. Interactive play steps every frame as normal.
  if (!state.shot) step(dt);
  // Edge-triggered flags are read once per frame, then cleared — one
  // press never fires twice, whatever screen the game is on.
  consumeEdges(input);
  render(renderer, state);
  if (firstFrame) {
    firstFrame = false;
    if (state.shot) markShotReady();
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
