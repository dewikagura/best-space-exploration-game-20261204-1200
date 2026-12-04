// ledger.js — the Burn Ledger, the game's named core system.
// One job: account for every unit of fuel. Fuel is the scarce resource
// AND the threat, so the ledger is the score the player actually plays
// against: fuel spent vs discoveries found vs salvage banked.
import { GAME } from './config.js';

export function createLedger() {
  return {
    fuelSpent: 0,
    fuelRefuelled: 0,
    burns: 0, // counted burn events (thrust sessions), not frames
    salvage: 0,
    discoveries: 0,
    entries: [], // newest first, capped for the panel
    efficiency: 0, // salvage per unit of fuel spent
  };
}

function pushEntry(ledger, kind, text, amount) {
  ledger.entries.unshift({ kind, text, amount, at: ledger.entries.length });
  if (ledger.entries.length > 8) ledger.entries.length = 8;
}

// A frame of burning. Called from the flight step; coalesces into one
// ledger line per thrust session so the panel stays readable.
export function logBurn(ledger, amount, reason) {
  ledger.fuelSpent += amount;
  const last = ledger.entries[0];
  if (last && last.kind === 'burn' && last.reason === reason) {
    last.amount += amount;
  } else {
    ledger.burns += 1;
    pushEntry(ledger, 'burn', reason, amount);
    ledger.entries[0].reason = reason;
  }
  recompute(ledger);
}

export function logRefuel(ledger, amount, place) {
  if (amount <= 0) return;
  ledger.fuelRefuelled += amount;
  pushEntry(ledger, 'refuel', `Refuelled at ${place}`, amount);
  recompute(ledger);
}

export function logDiscovery(ledger, site) {
  ledger.discoveries += 1;
  ledger.salvage += site.salvage;
  pushEntry(ledger, 'found', `${site.name} — ${site.salvage} cr`, site.salvage);
  recompute(ledger);
}

function recompute(ledger) {
  ledger.efficiency = ledger.fuelSpent > 0
    ? ledger.salvage / ledger.fuelSpent
    : 0;
}

// The one-line verdict the HUD and the end screen quote.
export function ledgerSummary(ledger) {
  const spent = ledger.fuelSpent.toFixed(1);
  return `BURNED ${spent} · FOUND ${ledger.discoveries}/40 · SALVAGE ${ledger.salvage} cr · ${ledger.efficiency.toFixed(1)} cr/fuel`;
}

export function finalScore(ledger, fuelLeft, won) {
  return Math.round(
    ledger.discoveries * GAME.scorePerDiscovery
    + ledger.salvage
    + (won ? fuelLeft * GAME.winFuelBonus : 0),
  );
}
