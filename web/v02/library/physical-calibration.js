// SI inputs. Source keys resolve in the playable field guide. Values without
// a measurement are explicit scenario assumptions, including kiln performance.
export const shell = {
  masonHours: 1.61,
  helperHours: 0.805, // SINAPI 103329, see TRF2 p.55
  height: 2.6,
  openingFraction: 0.2,
  roofFactor: 1.2,
  baseStoneKg: 120,
  baseEarthKg: 40,
  tileKg: 40,
  standardWallKg: 80,
  // Installed thickness (m) and effective dry density (kg/m³).
  walls: { adobe_bricks: [0.2, 1750], blocks: [0.14, 1850], rammed: [0.3, 1900], bricks: [0.09, 900] },
  // Rammed sections already carry their tamping, so this covers forms and lifts.
  wallHours: { adobe_bricks: 3, blocks: 2.1, rammed: 1, lattice: 2.8 },
  // Rafters and battens 0.80 (SINAPI 92541), clay tiles 0.70 (SINAPI 94201).
  roofHours: 1.5,
};
export const masonryHours = shell.masonHours + shell.helperHours;
export const wallArea = ([x, z]) => 2 * (x + z) * 2 * shell.height * (1 - shell.openingFraction);
export function assemblyHours(def, bill) {
  const c = def.construction;
  if (!c?.wallArea || def.kind !== 'home') return (def.work * 0.45) / 60;
  const wall = Object.keys(shell.wallHours).find((k) => bill[k]);
  const rate = wall ? shell.wallHours[wall] : bill.bricks ? masonryHours : null;
  const difference = rate === null ? 0 : c.wallArea * rate - c.phases[1].hours;
  return c.hours + difference + (bill.plaster ? c.wallArea * 0.55 : 0);
}

export const kiln = {
  ambientC: 25,
  peakC: 950,
  clayHeatKJ: 1,
  waterMJ: 2.57,
  moisture: 0.04,
  // Equivalent refractory mass heated per firing and fraction of energy
  // reaching the load + lining. Wood NCV follows IPCC 2006 vol 2 table 1.2.
  liningKg: 35,
  efficiency: 0.34,
  woodMJ: 15.6,
  heatHours: 16,
  coolHours: 20,
};
export function firing(loadKg, fuelKg) {
  const k = kiln,
    delta = k.peakC - k.ambientC;
  const sensibleMJ = ((loadKg * (1 - k.moisture) + k.liningKg) * k.clayHeatKJ * delta) / 1000;
  const moistureMJ = loadKg * k.moisture * k.waterMJ;
  const requiredMJ = (sensibleMJ + moistureMJ) / k.efficiency;
  const packs = Math.ceil(requiredMJ / (fuelKg * k.woodMJ));
  return {
    loadKg,
    sensibleMJ,
    moistureMJ,
    requiredMJ,
    packs,
    suppliedMJ: packs * fuelKg * k.woodMJ,
    days: (k.heatHours + k.coolHours) / 24,
  };
}

// FAO-56 eq. 11. Saturation vapour pressure is a temperature proxy only.
// Actual humidity and wind are unavailable in the station data.
export const saturationKPa = (t) => 0.6108 * Math.exp((17.27 * t) / (t + 237.3));
export function airRate(weather, open, rain) {
  if (open && rain > 0) return 0;
  const temperature = saturationKPa(weather?.temperatureC ?? 25) / saturationKPa(25);
  const cloud = 1 - 0.35 * (weather?.cloudCover ?? 0);
  return Math.min(1.4, Math.max(0.25, temperature * cloud)) * (rain > 0 ? 0.55 : 1);
}
export const recovery = {
  stone: 0.9,
  earth: 0.85,
  adobe_bricks: 0.85,
  tiles: 0.75,
  hardware: 0.7,
  wood: 0.65,
  planks: 0.65,
  bamboo: 0.45,
  seasoned: 0.45,
  bricks: 0.3,
  walls: 0.3,
  rammed: 0.65,
  blocks: 0.55,
  thatch: 0.1,
  plaster: 0,
};
export function recoveryRate(id, condition = 100) {
  const durable = ['stone', 'earth', 'aggregate'].includes(id);
  return (recovery[id] ?? 0.5) * (durable ? 1 : Math.max(0, Math.min(1, condition / 100)));
}
