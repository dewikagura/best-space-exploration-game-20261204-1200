// survey.js — the Survey Log, the game's feedback loop.
// One job: remember what was found, and turn found things into new moves.
// Every discovery is logged with its world and value; charting an anomaly
// marks a shortcut; completing a sector's log page unlocks the deep-range
// scanner for the next sector. Discoveries change the next move.
import { SHORTCUTS } from './config.js';
import { sitesOfSector } from './world.js';

export function createSurvey(world) {
  return {
    log: [], // discovered sites, newest first
    total: world.sites.length,
    found: 0,
    sectorPages: world.sectors.map((s) => ({
      id: s.id,
      name: s.name,
      total: s.total,
      found: 0,
      complete: false,
    })),
    shortcuts: [],
    deepScanner: false, // true once any sector page completes
    toast: null, // { text, sub, until } — the discovery that lands
  };
}

// Mark a site found. Returns the sector event, if this find completes one.
export function logDiscovery(survey, world, site, now) {
  if (site.found) return null;
  site.found = true;
  survey.found += 1;
  survey.log.unshift({
    name: site.name,
    world: site.world,
    sector: site.sector,
    salvage: site.salvage,
    rarity: site.rarity,
    at: now,
  });
  const page = survey.sectorPages[site.sector];
  page.found += 1;
  world.sectors[site.sector].found += 1;

  let sectorEvent = null;
  if (page.found >= page.total && !page.complete) {
    page.complete = true;
    world.sectors[site.sector].complete = true;
    survey.deepScanner = true;
    // The next sector's anomalies appear on the chart.
    const next = site.sector + 1;
    if (next < 4) {
      for (const s of sitesOfSector(world, next)) s.revealed = true;
      world.sectors[next].deepScanner = true;
    }
    // Chart a shortcut on the star map.
    const shortcut = SHORTCUTS[site.sector];
    if (shortcut && !survey.shortcuts.includes(shortcut)) {
      survey.shortcuts.push(shortcut);
      world.shortcuts.push(shortcut);
    }
    sectorEvent = { sector: site.sector, shortcut };
  }
  return sectorEvent;
}

export function surveyProgress(survey) {
  return `${survey.found}/${survey.total}`;
}

export function sectorProgress(survey, sectorId) {
  const page = survey.sectorPages[sectorId];
  return `${page.found}/${page.total}`;
}

// The discovery toast: a log entry popping into the Survey Log.
export function showToast(survey, text, sub, now, seconds = 3.2) {
  survey.toast = { text, sub, until: now + seconds };
}

export function toastAlive(survey, now) {
  return survey.toast && now < survey.toast.until;
}
