import {isCoastal,shoreZ,BEACH} from './coast-layout.js';
import {reliefAt} from './landforms.js';
import { MAP_CELLS, MAP_HALF } from "./map-size.js";
import { landParameters } from "./land-layout.js";
import { settingsFor } from "./world-settings.js";
import { riverCenter, riverWidth, riverBankAt } from "./river-layout.js";
import { accessRoadAt } from "./road-layout.js";
const smooth = (n) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};
function naturalVertex(x, z, seed = 0) {
  if (!seed) return 0;
  const p = landParameters(seed);
  // Only the river carves a low corridor into natural relief.
  const river = smooth(
    (Math.abs(x - riverCenter(z, seed)) - riverWidth(z, seed) - 5) / 9,
  );
  const hills = reliefAt(x,z,seed,p.hillHeight);
  const inland = isCoastal(seed) ? smooth((shoreZ(x,seed)-z-BEACH-2)/18) : 1;
  return Math.max(0, hills) * river * inland;
}
// Pads cover whole mesh triangles beneath the foundation. Blended shoulders
// never override another pad's level interior.
const layers = new WeakMap(), NO_PADS = [];
function terrainLayers(pads) {
  let layer = layers.get(pads);
  if (!layer || layer.length !== pads.length) {
    layer = {length:pads.length, foundations:pads.filter(p=>!p.terraform), vertices:pads.find(p=>p.terraform)?.vertices || {}};
    layers.set(pads,layer);
  }
  return layer;
}
// Every roof, wheel and foot asks for its height many times a second, and working one out means
// weighing hills, river, coast and foundations. Remember each corner of the terrain grid until
// the pads or the world's settings change. Terrain tools also need the underlying editable height
// and its share of the visible surface, so a call with `edit` always works the corner out.
export function elevationVertex(x, z, seed = 0, pads = NO_PADS, edit = null) {
  const layer = terrainLayers(pads);
  if (edit || !Number.isInteger(x) || !Number.isInteger(z)) return cornerHeight(x, z, seed, layer, edit);
  const settings = settingsFor(seed);
  if (layer.seed !== seed || layer.settings !== settings) Object.assign(layer, {seed, settings, heights:new Map()});
  const corner = x * 65536 + z;
  let height = layer.heights.get(corner);
  if (height === undefined) layer.heights.set(corner, height = cornerHeight(x, z, seed, layer));
  return height;
}
function cornerHeight(x, z, seed, layer, edit = null) {
  const natural = layer.vertices[`${x},${z}`] ?? naturalVertex(x, z, seed);
  if (edit) {
    edit.base = natural;
    edit.share = 1;
  }
  let total = 0,
    height = 0,
    strongest = 0;
  for (const p of layer.foundations) {
    const distance = Math.hypot(
      Math.max(p.left - x, 0, x - p.right),
      Math.max(p.top - z, 0, z - p.bottom),
    );
    if (distance < 0.0001) {
      if (edit) edit.share = 0;
      return p.height;
    }
    const weight = 1 - smooth(distance / 8);
    total += weight;
    height += p.height * weight;
    strongest = Math.max(strongest, weight);
  }
  if (!total) return natural;
  // Keep the existing riverbed and access road intact outside foundations.
  if (
    (isCoastal(seed) && z >= shoreZ(x,seed)-BEACH) ||
    accessRoadAt(x / 2 + 32, z / 2 + 32, 1) ||
    riverBankAt(x / 2 + 32, z / 2 + 32, 1, seed)
  )
    return natural;
  if (edit) edit.share = 1 - strongest;
  return natural * (1 - strongest) + (height / total) * strongest;
}
export function foundationPad(x, z, w, d, seed = 0, pads = NO_PADS) {
  const pad = {
    left: Math.floor(((x - 32) * 2 - 1) / 2) * 2,
    right: Math.ceil(((x + w - 32) * 2 - 1) / 2) * 2,
    top: Math.floor(((z - 32) * 2 - 1) / 2) * 2,
    bottom: Math.ceil(((z + d - 32) * 2 - 1) / 2) * 2,
  };
  const touching = pads.filter(
    (p) =>
      !p.terraform && pad.left <= p.right &&
      pad.right >= p.left &&
      pad.top <= p.bottom &&
      pad.bottom >= p.top,
  );
  if (touching.some((p) => Math.abs(p.height - touching[0].height) > 0.001))
    return null;
  pad.height = touching.length
    ? touching[0].height
    : elevationAt(
        (pad.left + pad.right) / 2,
        (pad.top + pad.bottom) / 2,
        seed,
        pads,
      );
  return pad;
}
// Sample the same two triangles as the terrain mesh, avoiding floating feet.
export function elevationAt(x, z, seed = 0, pads = NO_PADS) {
  const ix = Math.max(
      0,
      Math.min(MAP_CELLS - 1, Math.floor((x + MAP_HALF) / 2)),
    ),
    iz = Math.max(0, Math.min(MAP_CELLS - 1, Math.floor((z + MAP_HALF) / 2)));
  const left = ix * 2 - MAP_HALF,
    top = iz * 2 - MAP_HALF;
  const u = Math.max(0, Math.min(1, (x - left) / 2)),
    v = Math.max(0, Math.min(1, (z - top) / 2));
  const a = elevationVertex(left, top, seed, pads),
    b = elevationVertex(left, top + 2, seed, pads),
    d = elevationVertex(left + 2, top, seed, pads);
  if (u + v <= 1) return a + (d - a) * u + (b - a) * v;
  const c = elevationVertex(left + 2, top + 2, seed, pads);
  return c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
export function footprintRelief(x, z, w, d, seed = 0, pads = NO_PADS) {
  let low = Infinity,
    high = -Infinity;
  for (let i = 0; i <= w; i++)
    for (let j = 0; j <= d; j++) {
      const y = elevationAt(
        (x - 32) * 2 - 1 + i * 2,
        (z - 32) * 2 - 1 + j * 2,
        seed,
        pads,
      );
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
  return high - low;
}
