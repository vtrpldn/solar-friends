import * as THREE from "three";
import { box, cylinder, ball, beam } from "../workshop/models.js";
import { panel, rod } from "./camping.js";

// First-camp structures in metres, front towards +z. Same palette and canvas
// as the tents; nothing here is simulated.
const group = () => new THREE.Group();
const CANVAS = "#c8a069",
  ROPE = "#c4b99b";

// A tarp fly on six poles over a low camp table. People stand around the
// table, so the middle of each side stays open.
export function tableCanopy() {
  const g = group(),
    w = 1.8,
    d = 1.75,
    eave = 1.95,
    ridge = 2.45;
  for (const side of [-1, 1]) {
    panel(
      g,
      [
        [0, ridge, -d],
        [side * w, eave, -d],
        [side * w, eave, d],
        [0, ridge, -d],
        [side * w, eave, d],
        [0, ridge, d],
      ],
      CANVAS,
    );
    for (const z of [-d, d]) {
      cylinder(g, 0.035, 0.045, eave, "timber", side * w, eave / 2, z, 6);
      rod(g, [side * w, eave, z], [side * (w + 0.12), 0.03, z * 1.1], 0.009, ROPE);
    }
  }
  for (const z of [-d, d])
    cylinder(g, 0.035, 0.045, ridge, "timber", 0, ridge / 2, z, 6);
  beam(g, [0, ridge - 0.02, -d], [0, ridge - 0.02, d], 0.05);
  box(g, 0.8, 0.06, 0.8, "timberLight", 0, 0.72, 0);
  for (const x of [-0.33, 0.33])
    for (const z of [-0.33, 0.33]) box(g, 0.06, 0.7, 0.06, "timber", x, 0.35, z);
  // The lantern from the car, hung from the ridge.
  rod(g, [0, ridge - 0.05, 0], [0, 1.95, 0], 0.008, ROPE);
  cylinder(g, 0.07, 0.07, 0.16, "plaster", 0, 1.86, 0, 6);
  cylinder(g, 0.085, 0.085, 0.03, "hair", 0, 1.95, 0, 6);
  cylinder(g, 0.06, 0.05, 0.09, "teal", -0.2, 0.795, 0.12, 8);
  cylinder(g, 0.06, 0.05, 0.09, "tile", 0.18, 0.795, -0.15, 8);
  return g;
}

// A clay wood stove and a prep bench under a lean-to of roof sheets. The cook
// stands at the open front.
export function campKitchen() {
  const g = group(),
    w = 1.7,
    back = -0.8,
    front = 0.75;
  for (const x of [-w, w]) {
    cylinder(g, 0.05, 0.06, 1.85, "timber", x, 0.925, back, 6);
    cylinder(g, 0.05, 0.06, 2.3, "timber", x, 1.15, front, 6);
  }
  const roof = box(g, w * 2 + 0.3, 0.06, 1.95, "stone", 0, 2.12, -0.02);
  roof.rotation.x = -0.28;
  for (let i = 0; i < 9; i++)
    box(g, 0.025, 0.03, 1.95, "plaster", -w + i * (w / 4), 2.16, -0.02).rotation.x = -0.28;
  // Stove: a clay block with a firebox, two pot holes and a short flue.
  box(g, 1.3, 0.75, 0.75, "earth", -0.85, 0.375, -0.4);
  box(g, 1.36, 0.06, 0.8, "plaster", -0.85, 0.78, -0.4);
  box(g, 0.34, 0.3, 0.04, "hair", -0.85, 0.3, -0.01);
  cylinder(g, 0.2, 0.17, 0.2, "hair", -1.15, 0.91, -0.38, 10);
  cylinder(g, 0.21, 0.21, 0.025, "stone", -1.15, 1.02, -0.38, 10);
  cylinder(g, 0.16, 0.13, 0.13, "stone", -0.58, 0.875, -0.38, 10);
  cylinder(g, 0.06, 0.06, 1.25, "stone", -0.3, 1.43, -0.7, 6);
  // Bench with the camp kitchen box, a basin and a few things from the garden.
  box(g, 1.35, 0.07, 0.6, "timberLight", 0.85, 0.82, -0.45);
  for (const x of [0.25, 1.45])
    for (const z of [-0.68, -0.22]) box(g, 0.07, 0.8, 0.07, "timber", x, 0.4, z);
  box(g, 0.5, 0.26, 0.34, "teal", 1.15, 0.985, -0.48);
  box(g, 0.52, 0.03, 0.36, "timber", 1.15, 1.13, -0.48);
  cylinder(g, 0.19, 0.15, 0.1, "plaster", 0.52, 0.905, -0.42, 10);
  for (const [x, z, m] of [[0.47, -0.45, "tile"], [0.57, -0.38, "leafLight"], [0.5, -0.36, "tileLight"]])
    ball(g, 0.055, m, x, 0.97, z, [1, 1, 1], 0);
  // Firewood by the stove.
  for (let i = 0; i < 5; i++) {
    const log = cylinder(g, 0.06, 0.06, 0.5, i % 2 ? "timber" : "timberLight", -1.5 + (i % 3) * 0.13 + (i > 2 ? 0.065 : 0), 0.07 + (i > 2 ? 0.11 : 0), 0.25, 6);
    log.rotation.x = Math.PI / 2;
  }
  return g;
}

// A screened larder on legs with a clay-pot cooler beside it.
export function foodSafe() {
  const g = group();
  for (const x of [-0.36, 0.36])
    for (const z of [-0.24, 0.24]) box(g, 0.06, 1.45, 0.06, "timber", x, 0.725, z);
  box(g, 0.8, 0.05, 0.56, "timberLight", 0, 0.55, 0);
  box(g, 0.8, 0.05, 0.56, "timberLight", 0, 1.0, 0);
  box(g, 0.72, 0.9, 0.03, "plaster", 0, 1.0, -0.26);
  for (const x of [-0.38, 0.38]) box(g, 0.03, 0.9, 0.5, "plaster", x, 1.0, 0);
  // Door frame and slats: air passes, flies and animals do not.
  for (const y of [0.57, 1.43]) box(g, 0.78, 0.05, 0.04, "timber", 0, y, 0.27);
  for (let i = 0; i < 7; i++) box(g, 0.025, 0.86, 0.02, "timberLight", -0.3 + i * 0.1, 1.0, 0.27);
  const roof = box(g, 1.0, 0.05, 0.78, "stone", 0, 1.52, 0);
  roof.rotation.x = 0.14;
  // Pot-in-pot cooler: damp sand between two clay pots, a cloth on top.
  cylinder(g, 0.2, 0.15, 0.36, "tileLight", 0.72, 0.18, 0.12, 10);
  cylinder(g, 0.21, 0.21, 0.035, "plaster", 0.72, 0.375, 0.12, 10);
  return g;
}

// Stack the parts, then raise the supports at their final heights and positions.
export function campAssembly(id, stage) {
  const g = group();
  if (!stage) {
    const width = { "table-canopy": 1.98, "camp-kitchen": 1.87, "food-safe": 0.8 }[id];
    for (let i = 0; i < 3; i++)
      box(g, width, 0.08, 0.1, "timberLight", 0, 0.04 + i * 0.08, -0.1 + i * 0.03);
    box(g, 0.55, 0.16, 0.42, id === "table-canopy" ? "plaster" : "stone", 0, 0.08, 0.4);
  } else if (id === "table-canopy") {
    for (const z of [-1.75, 1.75]) {
      for (const x of [-1.8, 1.8])
        cylinder(g, 0.035, 0.045, 1.95, "timber", x, 0.975, z, 6);
      cylinder(g, 0.035, 0.045, 2.45, "timber", 0, 1.225, z, 6);
    }
    beam(g, [0, 2.43, -1.75], [0, 2.43, 1.75], 0.05);
  } else if (id === "camp-kitchen") {
    for (const x of [-1.7, 1.7]) {
      cylinder(g, 0.05, 0.06, 1.85, "timber", x, 0.925, -0.8, 6);
      cylinder(g, 0.05, 0.06, 2.3, "timber", x, 1.15, 0.75, 6);
    }
    box(g, 1.3, 0.75, 0.75, "earth", -0.85, 0.375, -0.4);
  } else {
    for (const x of [-0.36, 0.36])
      for (const z of [-0.24, 0.24]) box(g, 0.06, 1.45, 0.06, "timber", x, 0.725, z);
    box(g, 0.8, 0.05, 0.56, "timberLight", 0, 0.55, 0);
  }
  return g;
}
