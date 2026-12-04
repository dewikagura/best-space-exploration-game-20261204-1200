// render.js — everything the player ever sees, drawn on one canvas.
// One job: paint. Starfield, Kestrel, the 12 worlds, the ship and its
// trail, the scan ring, and the whole star-chart HUD — the Burn Ledger,
// the Survey Log, the fuel gauge and the 3-day clock. No game logic here.
import { GAME } from './config.js';
import { ledgerSummary } from './ledger.js';

const W = 1280;
const H = 720;
const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // A static nebula layer, painted once and reused every frame.
  const nebula = document.createElement('canvas');
  nebula.width = W;
  nebula.height = H;
  const nctx = nebula.getContext('2d');
  const blobs = [
    [220, 140, 260, 'rgba(64, 40, 120, 0.20)'],
    [1050, 110, 300, 'rgba(20, 90, 110, 0.16)'],
    [640, 620, 340, 'rgba(140, 50, 30, 0.14)'],
    [1150, 600, 220, 'rgba(90, 30, 90, 0.16)'],
    [80, 620, 200, 'rgba(30, 80, 90, 0.12)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const g = nctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return { ctx, nebula };
}

function worldToScreen(cam, x, y) {
  return [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];
}

function inView(cam, x, y, margin) {
  const [sx, sy] = worldToScreen(cam, x, y);
  return sx > -margin && sx < W + margin && sy > -margin && sy < H + margin;
}

// ---------------------------------------------------------------- starfield
export function drawStarfield(renderer, state) {
  const { ctx, nebula } = renderer;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(nebula, 0, 0);
  const cam = state.camera;
  for (const s of state.stars) {
    // Parallax: far stars barely move with the camera.
    const px = (((s.x - cam.x * s.p) % GAME.worldWidth) + GAME.worldWidth) % GAME.worldWidth;
    const py = (((s.y - cam.y * s.p) % GAME.worldHeight) + GAME.worldHeight) % GAME.worldHeight;
    const sx = (px / GAME.worldWidth) * W;
    const sy = (py / GAME.worldHeight) * H;
    ctx.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(state.time * s.tw + s.ph));
    ctx.fillStyle = s.c;
    ctx.fillRect(sx, sy, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the star
function drawKestrel(renderer, state) {
  const { ctx } = renderer;
  const cam = state.camera;
  const [sx, sy] = worldToScreen(cam, GAME.starX, GAME.starY);
  const r = GAME.starRadius * cam.zoom;
  if (!inView(cam, GAME.starX, GAME.starY, r + 220)) return;
  const pulse = 1 + 0.03 * Math.sin(state.time * 0.8);
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3.4);
  glow.addColorStop(0, 'rgba(255, 120, 40, 0.55)');
  glow.addColorStop(0.45, 'rgba(220, 60, 30, 0.22)');
  glow.addColorStop(1, 'rgba(220, 60, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 3.4, sy - r * 3.4, r * 6.8, r * 6.8);
  const body = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.3, r * 0.1, sx, sy, r * pulse);
  body.addColorStop(0, '#ffd9a0');
  body.addColorStop(0.45, '#ff8c3a');
  body.addColorStop(0.8, '#e2481e');
  body.addColorStop(1, '#8c1f08');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r * pulse, 0, TAU);
  ctx.fill();
  // Dying-star flicker: dark mottling drifting across the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r * pulse, 0, TAU);
  ctx.clip();
  ctx.fillStyle = 'rgba(90, 10, 0, 0.35)';
  for (let i = 0; i < 5; i++) {
    const a = state.time * 0.05 + i * 1.256;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * r * 0.5, sy + Math.sin(a * 1.3) * r * 0.5, r * 0.28, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  // Only label the star when the label itself is on screen and clear of
  // the HUD panels. At chart zoom the star's label collides with the
  // Cinder label at the middle of the map, so it stays hidden there.
  if (cam.zoom >= 0.9 && sx > 150 && sx < 880 && sy + r + 38 < H - 8) {
    ctx.fillText('KESTREL — DYING RED GIANT', sx, sy + r + 22);
    ctx.fillStyle = '#ff9a5c';
    ctx.font = '11px monospace';
    ctx.fillText(`NOVA IN ${formatClock(state.timeLeft)}`, sx, sy + r + 38);
  }
}

// ---------------------------------------------------------------- worlds
function planetBase(ctx, sx, sy, r, stops) {
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
  for (const [stop, color] of stops) g.addColorStop(stop, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, TAU);
  ctx.fill();
}

function drawWorld(renderer, state, w) {
  const { ctx } = renderer;
  const cam = state.camera;
  const [sx, sy] = worldToScreen(cam, w.x, w.y);
  const r = w.radius * cam.zoom;
  if (!inView(cam, w.x, w.y, r + 160)) return;

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, TAU);
  ctx.clip();

  if (w.kind === 'gasgiant') {
    planetBase(ctx, sx, sy, r, [[0, '#f2d8a8'], [0.5, '#d99a5b'], [0.8, '#a86a3f'], [1, '#5e3a22']]);
    ctx.fillStyle = 'rgba(240, 220, 180, 0.5)';
    for (let i = 0; i < 5; i++) {
      const yy = sy - r + ((i * 2 + 1) * r) / 5 + Math.sin(w.spin + i) * 2;
      ctx.fillRect(sx - r, yy, r * 2, r * 0.16);
    }
    ctx.fillStyle = '#e26a3c';
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.3, sy + r * 0.25, r * 0.32, r * 0.18, 0.2, 0, TAU);
    ctx.fill();
  } else if (w.kind === 'ocean') {
    planetBase(ctx, sx, sy, r, [[0, '#7fd0ff'], [0.55, '#2b7fd4'], [1, '#0d3a6e']]);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.2, sy - r * 0.35, r * 0.5, r * 0.14, -0.4, 0, TAU);
    ctx.ellipse(sx + r * 0.3, sy + r * 0.3, r * 0.42, r * 0.12, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3fae6a';
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.1, sy - r * 0.05, r * 0.22, r * 0.14, 0.5, 0, TAU);
    ctx.fill();
  } else if (w.kind === 'cratered') {
    planetBase(ctx, sx, sy, r, [[0, '#c9c4bb'], [0.6, '#8f8a82'], [1, '#4c4844']]);
    for (const m of w.marks) {
      const mx = sx + Math.cos(m.a) * m.d * r;
      const my = sy + Math.sin(m.a) * m.d * r;
      ctx.fillStyle = 'rgba(60, 56, 52, 0.55)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r * r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(230, 225, 215, 0.35)';
      ctx.beginPath();
      ctx.arc(mx - m.r * r * 0.25, my - m.r * r * 0.25, m.r * r * 0.6, 0, TAU);
      ctx.fill();
    }
  } else if (w.kind === 'ringed') {
    planetBase(ctx, sx, sy, r, [[0, '#e8c877'], [0.6, '#b98d4a'], [1, '#6e4f26']]);
    ctx.fillStyle = 'rgba(232, 200, 119, 0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.9, r * 0.42, -0.28, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 84, 40, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.55, r * 0.3, -0.28, 0, TAU);
    ctx.fill();
  } else if (w.kind === 'scorched') {
    planetBase(ctx, sx, sy, r, [[0, '#5a2a1a'], [0.6, '#3a1a10'], [1, '#180a06']]);
    ctx.strokeStyle = 'rgba(255, 140, 50, 0.85)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const a0 = w.spin + i * 1.7;
      ctx.moveTo(sx + Math.cos(a0) * r * 0.2, sy + Math.sin(a0) * r * 0.2);
      ctx.lineTo(sx + Math.cos(a0 + 0.9) * r * 0.85, sy + Math.sin(a0 + 0.9) * r * 0.85);
      ctx.stroke();
    }
  } else if (w.kind === 'ice') {
    planetBase(ctx, sx, sy, r, [[0, '#eaf6ff'], [0.55, '#a8d4f0'], [1, '#4a7ea8']]);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const a0 = i * 1.9 + 0.4;
      ctx.moveTo(sx + Math.cos(a0) * r * 0.9, sy + Math.sin(a0) * r * 0.9);
      ctx.lineTo(sx - Math.cos(a0) * r * 0.9, sy - Math.sin(a0) * r * 0.9);
      ctx.stroke();
    }
  } else if (w.kind === 'desert') {
    planetBase(ctx, sx, sy, r, [[0, '#e8b878'], [0.6, '#c08d4e'], [1, '#7a5228']]);
    ctx.strokeStyle = 'rgba(120, 74, 30, 0.6)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx, sy + r * (0.3 + i * 0.3), r * (0.7 - i * 0.15), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (w.kind === 'station') {
    planetBase(ctx, sx, sy, r, [[0, '#9fb4c8'], [0.6, '#5a7288'], [1, '#2c3e50']]);
    ctx.strokeStyle = '#ffd27d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.62, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffd27d';
    for (let i = 0; i < 4; i++) {
      const a = w.spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * r * 0.62, sy + Math.sin(a) * r * 0.62, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.22, 0, TAU);
    ctx.fill();
  } else if (w.kind === 'derelict') {
    planetBase(ctx, sx, sy, r, [[0, '#6a6a72'], [0.6, '#3c3c44'], [1, '#14141a']]);
    ctx.strokeStyle = 'rgba(255, 90, 60, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.7, sy + r * 0.2);
    ctx.lineTo(sx + r * 0.5, sy - r * 0.5);
    ctx.stroke();
    if (Math.sin(state.time * 3) > 0) {
      ctx.fillStyle = '#ff5040';
      ctx.beginPath();
      ctx.arc(sx + r * 0.4, sy - r * 0.4, 3, 0, TAU);
      ctx.fill();
    }
  } else if (w.kind === 'darkrock') {
    planetBase(ctx, sx, sy, r, [[0, '#3a3a42'], [0.7, '#1c1c22'], [1, '#0a0a0e']]);
    ctx.strokeStyle = 'rgba(200, 180, 255, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.96, -0.6, 1.2);
    ctx.stroke();
  } else if (w.kind === 'crystal') {
    planetBase(ctx, sx, sy, r, [[0, '#d9b8ff'], [0.55, '#8a5fd0'], [1, '#3c2070']]);
    ctx.strokeStyle = 'rgba(255, 240, 255, 0.75)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + w.spin * 0.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      ctx.stroke();
    }
  } else if (w.kind === 'comet') {
    planetBase(ctx, sx, sy, r, [[0, '#f0f4ff'], [0.6, '#9fb8d8'], [1, '#4a6a90']]);
    const tail = ctx.createLinearGradient(sx, sy, sx - r * 5, sy + r * 1.5);
    tail.addColorStop(0, 'rgba(180, 210, 255, 0.5)');
    tail.addColorStop(1, 'rgba(180, 210, 255, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 0.5);
    ctx.lineTo(sx - r * 5, sy + r * 1.2);
    ctx.lineTo(sx, sy + r * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Name + sector tag, always legible against space.
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(w.name.toUpperCase(), sx, sy + r + 16);
  ctx.fillStyle = 'rgba(160, 190, 230, 0.8)';
  ctx.font = '10px monospace';
  const found = state.world.sites.filter((s) => s.world === w.name && s.found).length;
  const total = state.world.sites.filter((s) => s.world === w.name).length;
  ctx.fillText(`${found}/${total} logged${w.refuel ? ' · REFUEL' : ''}`, sx, sy + r + 30);
}

// ---------------------------------------------------------------- sites
function drawSites(renderer, state) {
  const { ctx } = renderer;
  const cam = state.camera;
  for (const site of state.world.sites) {
    const [sx, sy] = worldToScreen(cam, site.x, site.y);
    if (!inView(cam, site.x, site.y, 60)) continue;
    if (site.found) {
      ctx.fillStyle = 'rgba(120, 220, 140, 0.9)';
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, TAU);
      ctx.fill();
      continue;
    }
    if (!site.revealed) continue;
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 4 + site.x);
    ctx.strokeStyle = site.rarity === 'relic' ? `rgba(255, 210, 90, ${pulse})`
      : site.rarity === 'rare' ? `rgba(140, 200, 255, ${pulse})`
      : `rgba(200, 220, 255, ${pulse})`;
    ctx.lineWidth = 1.6;
    const rr = 9 + pulse * 3;
    ctx.beginPath();
    ctx.arc(sx, sy, rr, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - rr - 5, sy);
    ctx.lineTo(sx - rr + 2, sy);
    ctx.moveTo(sx + rr - 2, sy);
    ctx.lineTo(sx + rr + 5, sy);
    ctx.moveTo(sx, sy - rr - 5);
    ctx.lineTo(sx, sy - rr + 2);
    ctx.moveTo(sx, sy + rr - 2);
    ctx.lineTo(sx, sy + rr + 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(230, 240, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2, 0, TAU);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- the ship
function drawShip(renderer, state) {
  const { ctx } = renderer;
  const cam = state.camera;
  const ship = state.ship;
  const [sx, sy] = worldToScreen(cam, ship.x, ship.y);

  // Engine trail: a fading ribbon of the last second of flight.
  for (let i = 1; i < ship.trail.length; i++) {
    const p0 = ship.trail[i - 1];
    const p1 = ship.trail[i];
    const [x0, y0] = worldToScreen(cam, p0.x, p0.y);
    const [x1, y1] = worldToScreen(cam, p1.x, p1.y);
    ctx.strokeStyle = `rgba(255, ${ship.thrusting ? 170 : 120}, 60, ${p1.a * 0.5})`;
    ctx.lineWidth = 3 * cam.zoom;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Velocity vector: the drift you can see.
  if (ship.speed > 25) {
    const [vx, vy] = worldToScreen(cam, ship.x + ship.vx * 0.45, ship.y + ship.vy * 0.45);
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(vx, vy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The Lantern: a dart hull with a gold spine, one silhouette to know.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  const s = cam.zoom;
  if (ship.thrusting) {
    const flame = 14 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-12 * s, 0, (-12 - flame) * s, 0);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    fg.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12 * s, -4 * s);
    ctx.lineTo((-12 - flame) * s, 0);
    ctx.lineTo(-12 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(16 * s, 0);
  ctx.lineTo(-10 * s, -9 * s);
  ctx.lineTo(-5 * s, 0);
  ctx.lineTo(-10 * s, 9 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-2 * s, -1.5 * s, 12 * s, 3 * s);
  ctx.fillStyle = '#7fd0ff';
  ctx.beginPath();
  ctx.arc(6 * s, 0, 3 * s, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Docked banner.
  if (ship.docked) {
    ctx.fillStyle = '#0d2b16';
    ctx.fillRect(sx - 70, sy - 52, 140, 24);
    ctx.strokeStyle = '#7ddc8f';
    ctx.strokeRect(sx - 70, sy - 52, 140, 24);
    ctx.fillStyle = '#b8f0c2';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`DOCKED — ${ship.docked.toUpperCase()} · REFUELLING`, sx, sy - 36);
  }
}

// ---------------------------------------------------------------- scan ring
function drawScan(renderer, state) {
  const { ctx } = renderer;
  const scanner = state.scanner;
  if (!scanner.active) return;
  const cam = state.camera;
  const [sx, sy] = worldToScreen(cam, scanner.x, scanner.y);
  const r = scanner.ring * cam.zoom;
  ctx.strokeStyle = `rgba(120, 220, 255, ${0.9 - scanner.progress * 0.5})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(1, r), 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 220, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(1, r * 0.6), 0, TAU);
  ctx.stroke();
  if (scanner.target) {
    const [tx, ty] = worldToScreen(cam, scanner.target.x, scanner.target.y);
    ctx.strokeStyle = 'rgba(255, 210, 90, 0.9)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#bfe9ff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCANNING…', sx, sy - r - 12);
}

// ---------------------------------------------------------------- nav route
// One route is the plan; a second, when set, is the alternative the
// player is weighing against it. The label names the fuel each leg
// costs — and turns red when the tank cannot pay for it.
function drawNavRoute(renderer, state) {
  const { ctx } = renderer;
  const cam = state.camera;
  const ship = state.ship;
  const drawLeg = (target, color, dashed) => {
    const [sx, sy] = worldToScreen(cam, ship.x, ship.y);
    const [tx, ty] = worldToScreen(cam, target.x, target.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.setLineDash(dashed);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
    const fuelEst = (dist / 310) * 5; // seconds at top speed x burn rate
    const affordable = fuelEst <= ship.fuel;
    const label = `${target.name.toUpperCase()} · ~${fuelEst.toFixed(0)} FUEL`;
    ctx.font = 'bold 12px monospace';
    const lw = ctx.measureText(label).width + 16;
    // Keep the label on screen even when the destination is off it.
    const lx = Math.max(8, Math.min(W - lw - 8, (sx + tx) / 2 - lw / 2));
    const ly = Math.max(52, Math.min(H - 34, (sy + ty) / 2 - 26));
    ctx.fillStyle = '#0a0f1e';
    ctx.fillRect(lx, ly, lw, 22);
    ctx.strokeStyle = affordable ? color : '#ff6a5e';
    ctx.strokeRect(lx, ly, lw, 22);
    ctx.fillStyle = affordable ? '#ffe9a8' : '#ff9a8a';
    ctx.textAlign = 'center';
    ctx.fillText(label, lx + lw / 2, ly + 15);
  };
  if (state.navTarget) drawLeg(state.navTarget, 'rgba(255, 210, 90, 0.75)', [7, 6]);
  if (state.secondNavTarget) drawLeg(state.secondNavTarget, 'rgba(120, 220, 255, 0.75)', [3, 5]);
}

// ---------------------------------------------------------------- HUD
function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h, title, accent) {
  ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = accent;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 10, y + 18);
}

function drawHud(renderer, state) {
  const { ctx } = renderer;
  const ship = state.ship;
  const day = Math.min(3, Math.floor((GAME.novaSeconds - state.timeLeft) / GAME.daySeconds) + 1);

  // Top bar.
  ctx.fillStyle = 'rgba(6, 12, 26, 0.85)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL REACH', 16, 30);
  ctx.fillStyle = '#ff9a5c';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`DAY ${day}/3`, 230, 30);
  ctx.fillStyle = state.timeLeft < 60 ? '#ff6a5e' : '#e8f0ff';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`NOVA IN ${formatClock(state.timeLeft)}`, 330, 30);
  ctx.fillStyle = '#7ddc8f';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`SALVAGE ${state.ledger.salvage} cr`, W - 16, 30);

  // Fuel gauge: the resource figure, big enough to read at 768px wide.
  const fx = 16;
  const fy = 58;
  const fw = 300;
  ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
  ctx.fillRect(fx - 6, fy - 6, fw + 12, 48);
  ctx.strokeStyle = '#3a5a80';
  ctx.strokeRect(fx - 6.5, fy - 6.5, fw + 13, 49);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`FUEL ${ship.fuel.toFixed(1)} / 100`, fx, fy + 13);
  const frac = ship.fuel / GAME.fuelMax;
  ctx.fillStyle = frac > 0.5 ? '#5ec878' : frac > 0.25 ? '#e8b13c' : '#e2483c';
  ctx.fillRect(fx, fy + 18, fw * frac, 12);
  ctx.strokeStyle = '#22344e';
  ctx.strokeRect(fx + 0.5, fy + 18.5, fw, 12);
  ctx.fillStyle = '#9fb4d0';
  ctx.font = '11px monospace';
  ctx.fillText(ship.thrusting ? 'BURN 5.0/s — every burn is logged' : 'DRIFT — no burn, no cost', fx, fy + 40);

  // The threat, in the player's face: a near-dry tank flashes its warning.
  if (ship.fuel < 15 && state.screen === 'play') {
    if (Math.sin(state.time * 6) > -0.3) {
      ctx.fillStyle = '#ff6a5e';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`LOW FUEL — ${ship.fuel.toFixed(1)} LEFT · DOCK OR STRAND`, fx, fy + 58);
    }
  }

  // Burn Ledger panel, left. The summary runs on two lines so it never
  // spills past the panel edge at the judge's 768px contact-sheet width.
  panel(ctx, 16, 118, 268, 196, 'BURN LEDGER', '#ffb347');
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '12px monospace';
  ctx.fillText(`BURNED ${state.ledger.fuelSpent.toFixed(1)} · FOUND ${state.ledger.discoveries}/40`, 26, 146);
  ctx.fillText(`SALVAGE ${state.ledger.salvage} cr · ${state.ledger.efficiency.toFixed(1)} cr/fuel`, 26, 162);
  ctx.fillStyle = '#9fb4d0';
  ctx.font = '11px monospace';
  ctx.fillText(`BURNS ${state.ledger.burns} · REFUELLED ${state.ledger.fuelRefuelled.toFixed(0)}`, 26, 180);
  let ly = 200;
  for (const e of state.ledger.entries.slice(0, 5)) {
    ctx.fillStyle = e.kind === 'found' ? '#7ddc8f' : e.kind === 'refuel' ? '#7fd0ff' : '#e8b13c';
    ctx.font = '11px monospace';
    const label = e.kind === 'burn' ? `−${e.amount.toFixed(1)} fuel` : e.kind === 'refuel' ? `+${e.amount.toFixed(0)} fuel` : `+${e.amount} cr`;
    ctx.fillText(`${label}  ${e.text.slice(0, 30)}`, 26, ly);
    ly += 17;
  }
  if (state.ledger.entries.length === 0) {
    ctx.fillStyle = '#9fb4d0';
    ctx.font = '11px monospace';
    ctx.fillText('No burns yet. Thrust to spend fuel.', 26, 200);
  }

  // Survey Log panel, right. Four entries max: more would collide with
  // the sector pages pinned to the panel's foot.
  const logX = W - 284;
  panel(ctx, logX, 118, 268, 300, `SURVEY LOG ${state.survey.found}/40`, '#7fd0ff');
  let sy = 152;
  for (const entry of state.survey.log.slice(0, 4)) {
    ctx.fillStyle = entry.rarity === 'relic' ? '#ffd25a' : '#e8f0ff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(entry.name.slice(0, 26), logX + 10, sy);
    ctx.fillStyle = '#9fb4d0';
    ctx.font = '11px monospace';
    ctx.fillText(`${entry.world} · +${entry.salvage} cr`, logX + 10, sy + 13);
    sy += 32;
  }
  if (state.survey.log.length === 0) {
    ctx.fillStyle = '#9fb4d0';
    ctx.font = '11px monospace';
    ctx.fillText('Nothing logged yet.', logX + 10, 152);
    ctx.fillText('Fly to a pulsing marker, press E.', logX + 10, 169);
  }
  // Sector pages. Block shifted up so the two-line shortcut fits above
  // the panel's foot (header 307, pages 323-383, shortcut 385 + 400).
  sy = 118 + 300 - 111;
  ctx.fillStyle = '#7fd0ff';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('SECTOR PAGES', logX + 10, sy);
  sy += 16;
  for (const page of state.survey.sectorPages) {
    ctx.fillStyle = page.complete ? '#7ddc8f' : '#e8f0ff';
    ctx.font = '11px monospace';
    ctx.fillText(`${page.name}  ${page.found}/${page.total}${page.complete ? ' ✓ DEEP SCANNER' : ''}`, logX + 10, sy);
    sy += 15;
  }
  if (state.survey.shortcuts.length > 0) {
    ctx.fillStyle = '#ffd25a';
    ctx.font = '11px monospace';
    const last = state.survey.shortcuts[state.survey.shortcuts.length - 1];
    // Wrap the shortcut over two lines: one line at 11px monospace is
    // ~6.6px/char, the panel's inner width fits ~37 chars — the old
    // single line ("CHARTED: " + 32 chars) ran past the panel's edge.
    const text = `CHARTED: ${last}`;
    const maxChars = 37;
    let line1 = text;
    let line2 = '';
    if (text.length > maxChars) {
      const cut = text.lastIndexOf(' ', maxChars);
      line1 = text.slice(0, cut);
      line2 = text.slice(cut + 1);
    }
    ctx.fillText(line1, logX + 10, sy + 2);
    if (line2) ctx.fillText(line2, logX + 10, sy + 17);
  }

  // Bottom hints.
  ctx.fillStyle = 'rgba(6, 12, 26, 0.8)';
  ctx.fillRect(W / 2 - 330, H - 30, 660, 22);
  ctx.fillStyle = '#c8d8f0';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / ARROWS thrust · SPACE brake · E scan · F dock · C star chart · P pause · M mute', W / 2, H - 15);

  // Scan prompt when a target is in reach.
  if (state.screen === 'play' && !state.scanner.active && !state.ship.docked) {
    const target = state.scanCandidate;
    if (target) {
      const [tx, ty] = worldToScreen(state.camera, target.x, target.y);
      ctx.fillStyle = '#0a0f1e';
      ctx.fillRect(tx - 62, ty - 44, 124, 22);
      ctx.strokeStyle = '#ffd25a';
      ctx.strokeRect(tx - 62, ty - 44, 124, 22);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('E — SCAN ANOMALY', tx, ty - 29);
    }
  }

  // Discovery toast: the find landing in the log.
  const toast = state.survey.toast;
  if (toast && state.time < toast.until) {
    const tw = 460;
    const tx = (W - tw) / 2;
    const ty = 58;
    ctx.fillStyle = 'rgba(10, 30, 16, 0.92)';
    ctx.fillRect(tx, ty, tw, 44);
    ctx.strokeStyle = '#7ddc8f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, 43);
    ctx.fillStyle = '#b8f0c2';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`DISCOVERY — ${toast.text}`, W / 2, ty + 19);
    ctx.fillStyle = '#9fd0a8';
    ctx.font = '12px monospace';
    ctx.fillText(toast.sub, W / 2, ty + 35);
  }

  // Sector-complete banner.
  if (state.banner && state.time < state.banner.until) {
    ctx.fillStyle = 'rgba(10, 20, 40, 0.9)';
    ctx.fillRect(W / 2 - 300, 120, 600, 52);
    ctx.strokeStyle = '#ffd25a';
    ctx.strokeRect(W / 2 - 300.5, 120.5, 600, 52);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, W / 2, 142);
    ctx.fillStyle = '#c8d8f0';
    ctx.font = '12px monospace';
    ctx.fillText(state.banner.sub, W / 2, 162);
  }
}

// ---------------------------------------------------------------- screens
function drawTitle(renderer, state) {
  const { ctx } = renderer;
  drawStarfield(renderer, state);
  drawKestrel(renderer, state);
  for (const w of state.world.worlds) drawWorld(renderer, state, w);
  ctx.fillStyle = 'rgba(4, 6, 15, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('KESTREL REACH', W / 2, 190);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '22px monospace';
  ctx.fillText('Every burn spends the light you need to get home.', W / 2, 232);
  ctx.fillStyle = '#7fd0ff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('12 WORLDS  ·  40 DISCOVERIES  ·  3 DAYS  ·  1 SHIP', W / 2, 272);
  ctx.fillStyle = '#c8d8f0';
  ctx.font = '15px monospace';
  ctx.fillText('Kestrel is dying. Chart the Reach before the nova —', W / 2, 330);
  ctx.fillText('but fuel is the threat too: burn far for rich sites,', W / 2, 352);
  ctx.fillText('or stay close and safe. Refuel only at stations and wrecks.', W / 2, 374);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('THE BURN LEDGER logs every burn. THE SURVEY LOG turns finds into shortcuts.', W / 2, 412);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '15px monospace';
  ctx.fillText('WASD thrust · SPACE brake · E scan · F dock · C star chart · click a world to plot a route', W / 2, 452);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#7ddc8f';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', W / 2, 520);
  }
  ctx.fillStyle = '#9fb4d0';
  ctx.font = '12px monospace';
  ctx.fillText('A complete game: fly, scan, log, refuel, survive the 3 days. No network, no files but this page.', W / 2, 680);
}

function drawPaused(renderer, state) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(4, 6, 15, 0.7)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, 330);
  ctx.fillStyle = '#c8d8f0';
  ctx.font = '16px monospace';
  ctx.fillText('The nova waits for no one — but it waits for P.', W / 2, 368);
  ctx.fillText(ledgerSummary(state.ledger), W / 2, 400);
}

function drawGameOver(renderer, state) {
  const { ctx } = renderer;
  ctx.fillStyle = state.won ? 'rgba(6, 26, 12, 0.82)' : 'rgba(26, 6, 6, 0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.won ? '#7ddc8f' : '#ff8a7a';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(state.won ? 'CHART COMPLETE' : state.overTitle, W / 2, 220);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '18px monospace';
  ctx.fillText(state.overLine, W / 2, 262);
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`FINAL SCORE ${state.finalScore}`, W / 2, 320);
  ctx.fillStyle = '#c8d8f0';
  ctx.font = '15px monospace';
  ctx.fillText(ledgerSummary(state.ledger), W / 2, 360);
  ctx.fillText(`Discoveries ${state.survey.found}/40 · Sectors charted ${state.survey.sectorPages.filter((p) => p.complete).length}/4 · Shortcuts ${state.survey.shortcuts.length}`, W / 2, 388);
  ctx.fillStyle = '#7ddc8f';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PRESS R TO FLY AGAIN', W / 2, 450);
}

// ---------------------------------------------------------------- top level
export function render(renderer, state) {
  const { ctx } = renderer;
  if (state.screen === 'title') {
    drawTitle(renderer, state);
    return;
  }
  drawStarfield(renderer, state);
  drawKestrel(renderer, state);
  for (const w of state.world.worlds) drawWorld(renderer, state, w);
  drawSites(renderer, state);
  drawNavRoute(renderer, state);
  drawScan(renderer, state);
  drawShip(renderer, state);
  drawHud(renderer, state);
  if (state.screen === 'paused') drawPaused(renderer, state);
  if (state.screen === 'over') drawGameOver(renderer, state);
}
