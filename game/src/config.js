// config.js — every number and name that defines the Kestrel Reach.
// One job: the static data. No logic lives here, so tuning the game means
// editing this file and nothing else.
//
// The fiction: the red giant Kestrel is dying. In 3 days it goes nova.
// One survey ship, the Kestrel's Lantern, has 12 worlds to chart and
// 40 discoveries to log before the light runs out.
export const GAME = {
  title: 'KESTREL REACH',
  tagline: 'Kestrel Reach — every burn spends the light you need to get home: 12 worlds, 40 discoveries, 3 days to the nova, 1 ship',
  counts: '12 worlds · 40 discoveries · 3 days · 1 ship',
  // World-space size in game units. The canvas shows a 1280x720 window of it.
  worldWidth: 2600,
  worldHeight: 1800,
  starX: 1300,
  starY: 900,
  starRadius: 92,
  // The nova clock, in real seconds. A day is a third of the run.
  novaSeconds: 450,
  daySeconds: 150,
  daysTotal: 3,
  // The Burn Ledger: fuel is the scarce resource AND the threat.
  fuelMax: 100,
  fuelStart: 100,
  burnRate: 5, // fuel per second of main thrust
  brakeRate: 2, // fuel per second of retro braking
  stationRefuel: 100, // stations refill the tank
  derelictRefuel: 30, // derelicts give a partial top-up
  strandedFuel: 0, // at 0 fuel, adrift far from help, the run ends
  // Ship flight model.
  thrustAccel: 250,
  maxSpeed: 310,
  dragPerSecond: 0.35,
  starGravity: 52000, // pull toward Kestrel, capped below
  gravityCap: 130,
  // Scanning.
  scanRange: 250, // must be this close to a site to scan it
  deepScanRange: 520, // after a sector page is complete
  scanSeconds: 1.4, // ring travel time before the ping resolves
  // Scoring.
  scorePerDiscovery: 100,
  winFuelBonus: 5, // per unit of fuel left when the chart completes
};

// The four sectors of the Reach. Completing a sector's log page unlocks
// the deep-range scanner for the next sector and charts a shortcut.
export const SECTORS = [
  { id: 0, name: 'EMBER INNER', color: '#ff9a5c', blurb: 'Scorched by Kestrel’s last heat.' },
  { id: 1, name: 'ASHEN MIDDLE', color: '#e8c877', blurb: 'The old lanes, still patrolled by nothing.' },
  { id: 2, name: 'PALE OUTER', color: '#8fd0ff', blurb: 'Cold light, thin traffic, rich wrecks.' },
  { id: 3, name: 'DARK FAR', color: '#c9a7ff', blurb: 'Past the last beacon. Bring fuel.' },
];

// The 12 worlds. orbit = distance from Kestrel, angle = starting bearing,
// radius = drawn size, kind = how render.js paints it, sites = how many
// discoveries hide on it (4 x 4 + 3 x 8 = 40 in total).
export const WORLDS = [
  { name: 'Cinder', kind: 'scorched', sector: 0, orbit: 230, angle: 0.6, radius: 34, sites: 4 },
  { name: 'Veyle', kind: 'gasgiant', sector: 0, orbit: 300, angle: 2.7, radius: 58, sites: 4 },
  { name: 'Halcyon', kind: 'ocean', sector: 0, orbit: 380, angle: 4.6, radius: 42, sites: 4 },
  { name: 'Tarn', kind: 'cratered', sector: 1, orbit: 470, angle: 1.4, radius: 30, sites: 4 },
  { name: 'Brume', kind: 'ringed', sector: 1, orbit: 540, angle: 3.5, radius: 46, sites: 3 },
  { name: 'Kestrel Station', kind: 'station', sector: 1, orbit: 610, angle: 5.5, radius: 26, sites: 3, refuel: 'station' },
  { name: 'Solace', kind: 'ice', sector: 2, orbit: 680, angle: 0.2, radius: 38, sites: 3 },
  { name: 'Marrow', kind: 'desert', sector: 2, orbit: 740, angle: 2.2, radius: 36, sites: 3 },
  { name: 'Halcyon Dawn', kind: 'derelict', sector: 2, orbit: 800, angle: 4.1, radius: 30, sites: 3, refuel: 'derelict' },
  { name: 'Nadir', kind: 'darkrock', sector: 3, orbit: 850, angle: 1.0, radius: 32, sites: 3 },
  { name: 'Lumen', kind: 'crystal', sector: 3, orbit: 900, angle: 3.0, radius: 40, sites: 3 },
  { name: 'Vigil', kind: 'comet', sector: 3, orbit: 950, angle: 5.1, radius: 28, sites: 3 },
];

// Discovery names, grouped by world kind. A site takes the next unused
// name of its world's kind, so every discovery has a real name.
export const DISCOVERY_NAMES = {
  scorched: ['Glass Dune Choir', 'Magma Vein Choir', 'Obsidian Choir Spire', 'Ashfall Reliquary'],
  gasgiant: ['Storm Eye Archive', 'Helium Choir Buoy', 'Cloud-Deck Beacon', 'Lightning Choir Net'],
  ocean: ['Tide-Locked Library', 'Abyssal Choir Vent', 'Salt Choir Reef', 'Drowned Signal Mast'],
  cratered: ['Crater Choir Array', 'Regolith Choir Cache', 'Impact Glass Field', 'Buried Choir Vault'],
  ringed: ['Ring Shepherd Shrine', 'Ice Choir Shepherd', 'Shepherd Moon Cache', 'Ring-Gap Listening Post'],
  station: ['Dockmaster’s Ledger', 'Cold Storage Choir', 'Quarantine Choir Bay', 'Fuel Choir Manifold'],
  ice: ['Glacier Choir Organ', 'Frozen Choir Lake', 'Pressure Ridge Choir', 'Whiteout Choir Beacon'],
  desert: ['Dune Choir Obelisk', 'Salt-Flat Choir Mirror', 'Buried Choir Cistern', 'Wind Choir Canyon'],
  derelict: ['Captain’s Choir Log', 'Reactor Choir Core', 'Escape-Pod Choir', 'Cargo Choir Manifest'],
  darkrock: ['Shadow Choir Seam', 'Basalt Choir Monolith', 'Dark-Side Choir Relay', 'Hollow Choir Chamber'],
  crystal: ['Prism Choir Cathedral', 'Resonant Choir Spire', 'Choir Geode Field', 'Light Choir Lattice'],
  comet: ['Coma Choir Tail', 'Nucleus Choir Heart', 'Outgassing Choir Vent', 'Tail Choir Observatory'],
};

// Salvage value bands (credits) by discovery rarity, rolled per site.
export const SALVAGE = { common: [40, 120], rare: [130, 260], relic: [280, 420] };

// Shortcuts: when a sector page completes, the Survey Log charts one.
export const SHORTCUTS = [
  'EMBER CUT — Cinder → Tarn, 40% less burn',
  'ASHEN LANE — Brume → Solace, 35% less burn',
  'PALE THREAD — Marrow → Nadir, 45% less burn',
];
