import * as THREE from "three";
import { createEntrancePortal, createUtilityPole } from "../library/entrance.js";
import { MAP_HALF } from "./map-size.js";
import { layoutOf, roadOf } from "./road-layout.js";
import { elevationAt } from "./elevation.js";
import { landWet } from "./land-surface.js";
import { useGroundLights } from "./ground-lights.js";
import { terrainNoise } from "./terrain-noise.js";
import { BIOMES, settingsFor } from "./world-settings.js";
import { GRAVEL_DEPTH, SECTION, freshSection, softness } from "./farm-track.js";

// What stands beside the farm track: the gate, its fence wings, the utility pole and loose stones.
export function createAccessRoad(s) {
  const road = roadOf(s), height = (x, z) => elevationAt(x, z, s.elevationSeed, s.terrainPads);
  const root = new THREE.Group();
  const materials = new Map();
  const mat = (color) => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
    return materials.get(color);
  };
  for (let i = 0; i < road.length / 1.6; i++) {
    const pick = terrainNoise(i * 3.7, 2.1, 0x51a), side = terrainNoise(i * 5.3, 8.4, 0x1c7) > .5 ? 1 : -1;
    if (pick < .5) continue;
    const p = road.along(i * 1.6), off = side * (1.7 + pick * 1.6);
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(.06 + pick * .1, 0), mat(i % 3 ? "#bbb397" : "#a69a7d"));
    rock.position.set(p.x + p.dz * off, 0, p.z - p.dx * off);
    rock.position.y = height(rock.position.x, rock.position.z) + .03;
    rock.scale.y = .5;
    root.add(rock);
  }
  // One vehicle fits through at a time, with room for a loaded truck.
  const z = -MAP_HALF + 5, x = road.along(5).x, OPENING = 3.5;
  for (const side of [-1, 1]) {
    for (const dx of [.6, 3.1, 5.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(.17, 1.4, .17), mat("#876749"));
      post.position.set(x + side * (OPENING + dx), .7, z);
      post.position.y += height(post.position.x, z);
      post.castShadow = true;
      root.add(post);
    }
    for (const y of [.5, 1]) for (const from of [.6, 3.1]) {
      const a = x + side * (OPENING + from), b = a + side * 2.5, ya = height(a, z), yb = height(b, z);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(2.5, yb - ya), .11, .09), mat("#b19a6a"));
      rail.position.set((a + b) / 2, y + (ya + yb) / 2, z);
      rail.rotation.z = Math.atan2((yb - ya) * side, 2.5);
      rail.castShadow = true;
      root.add(rail);
    }
  }
  const portal = createEntrancePortal();
  portal.scale.x = OPENING / 5.3;
  portal.position.set(x, height(x, z), z);
  root.add(portal);
  const pole = createUtilityPole();
  pole.position.set(x + 7.2, height(x + 7.2, z + 3), z + 3);
  root.add(pole);
  // External supply cables end at the map boundary, visibly connecting to town.
  for (const offset of [-.75, 0, .75]) {
    const a = new THREE.Vector3(pole.position.x + offset, pole.position.y + 6.55, pole.position.z);
    const b = new THREE.Vector3(pole.position.x + offset, height(pole.position.x, -MAP_HALF) + 6.55, -MAP_HALF);
    const mid = a.clone().lerp(b, .5); mid.y -= .4;
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 8, .018, 4, false), mat("#334f4e")));
  }
  return root;
}

const earth = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
earth.onBeforeCompile = (shader) => {
  useGroundLights(shader);
  shader.uniforms.roadWet = landWet;
  shader.fragmentShader = "uniform float roadWet;\n" + shader.fragmentShader.replace("#include <color_fragment>",
    "#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.),vec3(.62,.55,.5),roadWet);");
};
const tufts = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
export const isTrackSurface = (material) => material === earth || material === tufts;

const clay = new THREE.Color("#a5784f"), worn = new THREE.Color("#bf9766"), mud = new THREE.Color("#6d4a33"),
  lip = new THREE.Color("#94683f"), stone = new THREE.Color("#b7aa92"), paleStone = new THREE.Color("#d6cab2");
const GAUGE = .74, STEPS = 10, surveys = new WeakMap();
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// Changes only when the track would look different, so the surface is rebuilt after a few passes and
// not on every one.
export function trackLook(s) {
  const t = s.mainRoad;
  const lines = [t.sections, t.former?.sections || [], t.plan ? cutSections(s) : []];
  return t.revision + "|" + joiningPaths(s, roadOf(s)).length + "|" + lines.map(sections => sections.map(q => [q.bare * 20, q.spread * 14, q.rut / 14, softness(q) * 4, q.gravel / 15, q.drained, q.wide].map(Math.round).join()).join(";")).join("|");
}
// Finished village paths that stop beside the track. Feet and barrows bare the last step between them.
function joiningPaths(s, road) {
  const joins = [];
  for (const p of s.projects) {
    if (p.key !== "road" || !p.work || p.felled) continue;
    const x = (p.x - 32) * 2, z = (p.z - 32) * 2, spot = road.locate(x, z);
    if (!spot || spot.off < .8 || spot.off > 4.4 || road.reserved(p.x, p.z)) continue;
    const to = road.along(spot.d);
    joins.push({ x, z, dx: to.x - x, dz: to.z - z });
  }
  return joins;
}
// What can already be seen of a line still being cut.
function cutSections(s) {
  const { plan, works } = s.mainRoad, left = new Set(works.find(j => j.kind === "build").steps);
  const old = roadOf(s), road = layoutOf(plan.route, plan.park);
  return Array.from({ length: Math.ceil(road.length / SECTION) }, (_, i) => {
    const p = road.along((i + .5) * SECTION), bare = !left.has(i) && !(old.locate(p.x, p.z)?.off < 1.6);
    return freshSection(bare ? .95 : 0, bare ? .3 : 0);
  });
}
// The track in use, one growing over and one being cut.
export function createTrackSurfaces(s) {
  const { former, plan } = s.mainRoad, group = createTrackSurface(s);
  if (former) group.add(...createTrackSurface(s, former).children);
  if (plan) group.add(...createTrackSurface(s, { ...plan, sections: cutSections(s) }).children, createPegs(s, plan));
  return group;
}
// Pegs and string mark out a line before it is cut.
export function createPegs(s, plan) {
  const road = layoutOf(plan.route, plan.park), { x, z } = road.centre, group = new THREE.Group(), string = [];
  const pegs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .04, .7, 5).translate(0, .3, 0), new THREE.MeshStandardMaterial({ color: "#e8d3a0", roughness: 1 }), 400);
  let count = 0;
  const peg = new THREE.Matrix4(), at = (a, b) => new THREE.Vector3(a, elevationAt(a, b, s.elevationSeed, s.terrainPads), b);
  const run = (points) => points.forEach(([a, b], i) => {
    const here = at(a, b);
    if (count < 400) pegs.setMatrixAt(count++, peg.makeTranslation(here.x, here.y, here.z));
    if (i) { const last = at(...points[i - 1]); string.push(last.x, last.y + .55, last.z, here.x, here.y + .55, here.z); }
  });
  for (const side of [-1.5, 1.5]) run(Array.from({ length: Math.floor((road.length - 6) / 4) + 1 }, (_, i) => { const p = road.along(i * 4); return [p.x + p.dz * side, p.z - p.dx * side]; }));
  run([[-1.5, -5], [-6.6, -5], [-6.6, 6], [0, 6], [6.6, 6], [6.6, -5], [1.5, -5]].map(([a, b]) => [x + a, z + b]));
  pegs.count = count;
  const line = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(string, 3));
  group.add(pegs, new THREE.LineSegments(line, new THREE.LineBasicMaterial({ color: "#f4e6c0" })));
  return group;
}

// Two wheel lines with grass between them, drawn on the ground from the state of every section.
// Every triangle stays on one facet of the terrain, so nothing cuts through a slope.
export function createTrackSurface(s, track = s.mainRoad) {
  const road = layoutOf(track.route, track.park), { sections } = track, group = new THREE.Group();
  const height = (x, z) => elevationAt(x, z, s.elevationSeed, s.terrainPads);
  const state = (d) => {
    const at = Math.max(0, Math.min(sections.length - 1, d / SECTION - .5)), i = Math.floor(at), t = at - i;
    const a = sections[i], b = sections[Math.min(sections.length - 1, i + 1)], out = { soft: mix(softness(a), softness(b), t) };
    for (const key of ["bare", "spread", "rut", "gravel", "drained", "wide"]) out[key] = mix(a[key], b[key], t);
    return out;
  };
  const joins = joiningPaths(s, road);
  const cells = new Set(), centre = road.centre;
  for (const p of road.points) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) cells.add((Math.floor(p.x / 2) + i) + "," + (Math.floor(p.z / 2) + j));
  for (let x = -9; x <= 9; x += 2) for (let z = -8; z <= 9; z += 2) cells.add(Math.floor((centre.x + x) / 2) + "," + Math.floor((centre.z + z) / 2));
  // Where a spot lies along the line never changes, and is most of the work of a redraw.
  if (!surveys.has(road)) surveys.set(road, new Map());
  const survey = surveys.get(road);
  const positions = [], colors = [], index = [], color = new THREE.Color();
  const inspect = (x, z) => ({ spot: road.locate(x, z), rough: terrainNoise(x * 1.7, z * 1.7, 0x8a1), fine: terrainNoise(x * 6.1, z * 6.1, 0x31c) });
  function paint(x, z, { spot, rough, fine }) {
    if (z < -MAP_HALF) return null;
    let alpha = 0, lift = 0;
    color.copy(clay);
    if (spot && spot.off < 6) {
      const q = state(spot.d), off = spot.off * spot.side, gravel = Math.min(1, q.gravel / GRAVEL_DEPTH);
      const drift = .1 * Math.sin(spot.d * .43) + .05 * Math.sin(spot.d * 1.3);
      const line = Math.min(Math.abs(off - drift - GAUGE), Math.abs(off - drift + GAUGE));
      const width = .1 + .2 * q.bare + .12 * gravel + .1 * Math.min(1, q.rut / 120);
      const wheel = 1 - smooth(width - .06, width + .2, line + (rough - .5) * .22);
      // Beyond the wheel lines only wear, mud or made width bares the ground.
      const reach = .9 + 2 * Math.max(q.spread, q.wide * .4);
      const around = Math.max(q.spread, q.wide * .55, gravel * .3) * (1 - smooth(reach - .5, reach + .5, spot.off + (rough - .5) * 1.1));
      const patchy = smooth(.25, .7, around * 1.35 + (fine - .5) * .5 + (rough - .5) * .5) * smooth(.02, .3, around);
      alpha = Math.max(wheel * smooth(.05, .62, q.bare + gravel + (fine - .5) * .3), patchy * .92);
      const deep = Math.min(1, q.rut / 160);
      color.lerp(worn, wheel * (1 - deep) * (.35 + rough * .5));
      color.lerp(lip, deep * (1 - Math.abs(wheel * 2 - 1)) * .8);
      color.lerp(mud, Math.max(q.soft * (.45 + .45 * wheel), wheel * deep * .5));
      if (gravel) color.lerp(fine > .55 ? paleStone : stone, gravel * smooth(.2, .8, wheel + fine * .5));
      // Ditches of a drained track: a dark line of cut earth on both sides.
      if (q.drained > .05) {
        const ditch = 1 - smooth(.1, .42, Math.abs(spot.off - 2.05 - q.wide * .55) + (rough - .5) * .2);
        if (ditch * q.drained > .1) { color.lerp(lip, ditch * .85); alpha = Math.max(alpha, ditch * q.drained * .85); }
      }
      // Earth pushed out of the ruts stands up beside them. The floor of a rut stays just above the ground.
      lift = (1 - wheel) * Math.min(.13, q.rut * .0006) * smooth(.9, .3, Math.abs(spot.off - GAUGE));
    }
    for (const j of joins) {
      const t = Math.max(0, Math.min(1, ((x - j.x) * j.dx + (z - j.z) * j.dz) / (j.dx * j.dx + j.dz * j.dz)));
      const step = 1 - smooth(.45, .95, Math.hypot(x - j.x - j.dx * t, z - j.z - j.dz * t) + (rough - .5) * .35);
      if (step > alpha) { color.lerp(worn, .5 * step); alpha = step * .9; }
    }
    const ex = (x - centre.x) / 6.6, ez = (z - centre.z - .4) / 5.4;
    const yard = 1 - smooth(.62, 1.04, Math.hypot(ex, ez) + (rough - .5) * .34 + (fine - .5) * .1);
    if (yard > 0) {
      const last = sections.at(-1), soft = softness(last), bare = smooth(.1, .75, last.bare * .9 + (rough - .5) * .55 + (fine - .5) * .25);
      const cover = yard * bare * .94;
      if (cover > alpha * .8) {
        const share = Math.min(1, cover / (alpha + .001));
        const floor = clay.clone().lerp(worn, rough * .8).lerp(mud, soft * .7);
        if (last.gravel) floor.lerp(fine > .55 ? paleStone : stone, Math.min(1, last.gravel / GRAVEL_DEPTH));
        color.lerp(floor, share);
      }
      alpha = Math.max(alpha, cover);
    }
    if (alpha < .02) return null;
    color.multiplyScalar(.93 + fine * .14);
    return [color.r, color.g, color.b, alpha, lift];
  }
  for (const cell of cells) {
    const [a, b] = cell.split(",").map(Number), first = positions.length / 3, shown = [];
    let any = false;
    if (!survey.has(cell)) survey.set(cell, Array.from({ length: (STEPS + 1) ** 2 }, (_, k) => inspect(a * 2 + 2 * (k % (STEPS + 1)) / STEPS, b * 2 + 2 * Math.floor(k / (STEPS + 1)) / STEPS)));
    const ground = survey.get(cell);
    for (let j = 0; j <= STEPS; j++) for (let i = 0; i <= STEPS; i++) {
      const x = a * 2 + 2 * i / STEPS, z = b * 2 + 2 * j / STEPS, look = paint(x, z, ground[shown.length]);
      shown.push(!!look); any ||= !!look;
      positions.push(x, look ? height(x, z) + .03 + look[4] : 0, z);
      colors.push(...look ? look.slice(0, 4) : [clay.r, clay.g, clay.b, 0]);
    }
    if (!any) { positions.length = first * 3; colors.length = first * 4; continue; }
    for (let j = 0; j < STEPS; j++) for (let i = 0; i < STEPS; i++) {
      const p = j * (STEPS + 1) + i, corners = [p, p + 1, p + STEPS + 1, p + STEPS + 2];
      if (!corners.some(k => shown[k])) continue;
      for (const k of corners) if (!shown[k]) { const v = (first + k) * 3; positions[v + 1] = height(positions[v], positions[v + 2]) + .03; }
      index.push(first + p, first + p + STEPS + 1, first + p + 1, first + p + 1, first + p + STEPS + 1, first + p + STEPS + 2);
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  surface.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  surface.setIndex(index);
  surface.computeVertexNormals();
  const mesh = new THREE.Mesh(surface, earth);
  mesh.renderOrder = -1;
  mesh.receiveShadow = true;
  group.add(mesh);

  // The strip the tyres never touch keeps its grass, and it creeps in from the edges.
  const blades = [], shades = [], palette = BIOMES[settingsFor(s.landSeed).biome].colors.map(c => new THREE.Color(c));
  for (let k = 0; k < road.length * 9; k++) {
    const d = k / 9, q = state(d), pick = terrainNoise(k * 7.3, 1.7, 0x2b7), other = terrainNoise(k * 4.9, 6.2, 0x99d);
    const edge = k % 3 === 0, side = other > .5 ? 1 : -1;
    const off = edge ? side * (GAUGE + .42 + pick * .9 + q.spread * 1.2 + q.wide * .5) : (other - .5) * (.95 - q.bare * .25);
    if (pick < .18 + .75 * Math.max(edge ? 0 : q.spread, edge ? 0 : q.wide * .6, edge ? 0 : Math.min(1, q.gravel / GRAVEL_DEPTH) * .35)) continue;
    const p = road.along(d), x = p.x + p.dz * off, z = p.z - p.dx * off;
    if (Math.hypot((x - centre.x) / 6, (z - centre.z) / 5) < 1) continue;
    const y = height(x, z), tall = .1 + pick * .16;
    for (let leaf = 0; leaf < 3; leaf++) {
      const turn = (pick * 9 + leaf * 2.1), lean = .05 + .07 * other;
      const cx = Math.cos(turn), cz = Math.sin(turn);
      blades.push(x - cz * .022, y, z + cx * .022, x + cz * .022, y, z - cx * .022, x + cx * lean, y + tall, z + cz * lean);
      const c = palette[2].clone().lerp(palette[leaf === 1 ? 1 : 0], .35 + other * .5);
      for (const light of [.72, .72, 1.12]) shades.push(c.r * light, c.g * light, c.b * light);
    }
  }
  if (blades.length) {
    const grass = new THREE.BufferGeometry();
    grass.setAttribute("position", new THREE.Float32BufferAttribute(blades, 3));
    grass.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
    // Lit like the ground it grows from, so blades do not flicker dark and light.
    grass.setAttribute("normal", new THREE.Float32BufferAttribute(blades.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const mesh = new THREE.Mesh(grass, tufts);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
