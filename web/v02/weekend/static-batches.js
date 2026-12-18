// Draws everything that stands still in a few shared meshes.
//
// A grown village is a thousand trees, houses and road tiles made of several painted pieces
// each, and the renderer pays for every piece separately, twice a frame: once for the picture
// and once for the sun's shadow. Here the pieces are copied, already in place, into one shared
// mesh (a sheet) for each square of land and each finish: dozens of meshes instead of thousands.
//
// The models themselves are kept for clicks, outlines and measuring; only their drawing moves
// here. A piece moves only if it is painted in the plain village finish, is a window or lamp, or
// is a road tile, and hangs directly from the model. Everything else goes on drawing itself:
// clear glass, animals, wheels, fires, instanced crops, and whatever joins a model later.
//
//   place(root)    after a model is built, moved, turned or resized. Cheap when nothing changed.
//   takesAll(root) before a model is first placed: whether no piece of it will have to draw itself,
//                  so that it can stay out of the scene.
//   relight(root)  after its windows and lamps changed colour.
//   discard(root)  before a model is thrown away.
//   sync()         once per drawn frame. Also notices models shown or hidden through `visible`.
//
// A model's pieces are read when it is first placed. Apart from windows and lamps they must not
// be repainted or reshaped afterwards: the game builds a new model for every such change.
import * as THREE from 'three';
import {applyMatteFinish} from './painted-village.js';
import {crownWeight, windPhase} from './foliage-wind.js';
import {isRoadSurface} from './village-road.js';

// Metres. A square out of sight is skipped whole, so smaller squares draw less but cost more meshes.
const SQUARE = 32;

// Copied pieces of a model in the scene wait in here. The renderer passes over a hidden group
// whole, and sync() keeps the pieces in position, so they cost a frame nothing.
class Copied extends THREE.Group {
  constructor(pieces) {
    super();
    this.isCopied = true;
    this.visible = false;
    this.add(...pieces);
  }
  updateMatrixWorld() {}
}
// Whether a clicked piece is really on show: nothing it hangs from is hidden.
export function isShown(object) {
  for (; object; object = object.parent) if (!object.visible && !object.isCopied) return false;
  return true;
}

const {toHalfFloat} = THREE.DataUtils;
const standard = options => new THREE.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 1, ...options});
const reference = standard(), glazed = reference.customProgramCacheKey();
applyMatteFinish(reference);
const painted = reference.customProgramCacheKey();
// What a piece may choose for itself. Any other unusual setting leaves it out.
const CHOICES = new Set(['uuid', 'name', 'version', 'side', 'shadowSide', 'vertexColors', 'roughness', 'emissiveIntensity']);
const settings = Object.entries(reference).filter(([name, value]) =>
  !CHOICES.has(name) && (value === null || !['object', 'function'].includes(typeof value)));

export function createStaticBatches(scene, foliageWind) {
  const finishes = new Map(), sheets = new Map(), placed = new Map(), changed = new Set(), waiting = new WeakMap();
  const normalMatrix = new THREE.Matrix3(), glow = new THREE.Color();
  const swaying = foliageWind.keyFor(painted);

  function kindOf(material) {
    if (isRoadSurface(material)) return 'road';
    if (!material.isMeshStandardMaterial || !settings.every(([name, value]) => material[name] === value)) return null;
    const program = material.customProgramCacheKey();
    if (material.userData.windowPane) return program === glazed ? 'pane' : null;
    if (material.emissive.getHex()) return null;
    return program === painted ? 'paint' : program === swaying ? 'crown' : null;
  }
  // Pieces with the same finish can share a mesh. Colour, roughness and glow travel with each vertex.
  // A hidden piece draws nothing and stays out. Whether the model itself is on show is sync()'s to
  // follow, though: a road tile is its own only piece, and one laid under a building starts hidden.
  function finishOf(mesh, root) {
    const {material, geometry, castShadow, receiveShadow, renderOrder} = mesh;
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || (!mesh.visible && mesh !== root) || geometry.index) return null;
    const kind = kindOf(material);
    if (!kind || renderOrder && kind !== 'road') return null;
    const {side} = material, shadowSide = castShadow ? material.shadowSide : null;
    const key = [kind === 'road' ? material.uuid : kind, side, shadowSide, castShadow, receiveShadow].join(':');
    if (!finishes.has(key)) {
      const finish = {key, kind, castShadow, receiveShadow, renderOrder, material, depthMaterial: undefined};
      if (kind !== 'road') Object.assign(finish, sharedMaterial(kind, side, shadowSide));
      finishes.set(key, finish);
    }
    return finishes.get(key);
  }
  function sharedMaterial(kind, side, shadowSide) {
    const material = standard({side, shadowSide});
    if (kind !== 'pane') applyMatteFinish(material);
    const compile = material.onBeforeCompile, program = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${program}|static-batch-${kind}`;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = vColor.a;');
      if (kind !== 'pane') return;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 paneGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\npaneGlow = glow;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 paneGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = paneGlow;');
    };
    return {material, depthMaterial: kind === 'crown' ? foliageWind.shared(material) : undefined};
  }

  function attributesFor({kind, material}, count) {
    const half = size => new THREE.Float16BufferAttribute(new Uint16Array(count * size), size), road = kind === 'road';
    const attributes = {
      position: new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      // A flat facet only needs its normal to nudge the shadow lookup; a road is shaded by it.
      normal: road ? new THREE.BufferAttribute(new Int16Array(count * 4), 4, true) : new THREE.BufferAttribute(new Int8Array(count * 4), 4, true),
      color: half(4),
      ...(road && material.map && {uv: new THREE.BufferAttribute(new Float32Array(count * 2), 2)}),
      ...(kind === 'crown' && {crownAcross: half(4), crownAlong: half(4)}),
      ...(kind === 'pane' && {glow: half(4)}),
    };
    // Three sends a new buffer whole and leaves its list as it was: without this the first change
    // to a sheet would send every place on it a second time.
    for (const attribute of Object.values(attributes)) attribute.onUpload(sentWhole);
    return attributes;
  }
  function sentWhole() {
    this.clearUpdateRanges();
  }
  function sheetAt(finish, x, z) {
    const key = `${finish.key}@${x},${z}`;
    if (!sheets.has(key)) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), finish.material);
      Object.assign(mesh, {castShadow: finish.castShadow, receiveShadow: finish.receiveShadow, renderOrder: finish.renderOrder, matrixAutoUpdate: false});
      // Vertices are stored from the middle of their square. Smaller numbers round less, which
      // keeps two faces in the same plane as steady as they were in their own model.
      mesh.position.set((x + .5) * SQUARE, 0, (z + .5) * SQUARE);
      mesh.updateMatrix();
      if (finish.depthMaterial) mesh.customDepthMaterial = finish.depthMaterial;
      scene.add(mesh);
      sheets.set(key, {mesh, finish, capacity: 0, used: 0, slots: new Set(), holes: []});
    }
    return sheets.get(key);
  }
  // A sheet that runs out of room moves to a larger one, leaving its holes behind.
  function repack(sheet, extra) {
    let live = 0;
    for (const slot of sheet.slots) live += slot.count;
    const before = sheet.mesh.geometry, geometry = new THREE.BufferGeometry();
    sheet.capacity = Math.ceil((live + extra) * (sheet.capacity ? 1.25 : 1));
    for (const [name, attribute] of Object.entries(attributesFor(sheet.finish, sheet.capacity))) geometry.setAttribute(name, attribute);
    sheet.used = 0;
    sheet.holes.length = 0;
    for (const slot of sheet.slots) {
      for (const [name, {array, itemSize}] of Object.entries(geometry.attributes))
        array.set(before.attributes[name].array.subarray(slot.start * itemSize, (slot.start + slot.count) * itemSize), sheet.used * itemSize);
      slot.start = sheet.used;
      sheet.used += slot.count;
    }
    before.dispose();
    sheet.mesh.geometry = geometry;
  }
  // Three sends the listed ranges to the card when it next draws the sheet, and only then empties
  // the list. A square out of sight is not drawn, so each place is listed once however often it is
  // repainted: a lit window is, on every frame of dusk and dawn.
  function touch(attribute, slot) {
    let listed = waiting.get(attribute);
    if (!listed) waiting.set(attribute, listed = new Set());
    if (!attribute.updateRanges.length) listed.clear();
    if (!listed.has(slot)) {
      listed.add(slot);
      attribute.addUpdateRange(slot.start * attribute.itemSize, slot.count * attribute.itemSize);
    }
    attribute.needsUpdate = true;
  }
  function claim(slot, stillToCome) {
    const {sheet, count} = slot, hole = sheet.holes.find(h => h.count >= count);
    if (hole) {
      slot.start = hole.start;
      hole.start += count;
      hole.count -= count;
      if (!hole.count) sheet.holes.splice(sheet.holes.indexOf(hole), 1);
    } else {
      if (sheet.used + count > sheet.capacity) repack(sheet, stillToCome);
      slot.start = sheet.used;
      sheet.used += count;
    }
    sheet.slots.add(slot);
  }
  // Triangles gathered into a single point draw nothing.
  function erase(slot) {
    const {sheet, start, count} = slot, {position} = sheet.mesh.geometry.attributes;
    position.array.fill(0, start * 3, (start + count) * 3);
    touch(position, slot);
    sheet.slots.delete(slot);
    sheet.holes.push({start, count});
  }
  function write(slot) {
    const {sheet, box} = slot, {kind} = sheet.finish, {attributes} = sheet.mesh.geometry;
    const positions = attributes.position.array, normals = attributes.normal.array;
    const uvs = attributes.uv?.array, across = attributes.crownAcross?.array, along = attributes.crownAlong?.array;
    const unit = kind === 'road' ? 32767 : 127, {x: ox, z: oz} = sheet.mesh.position;
    let at = slot.start;
    box.makeEmpty();
    for (const {geometry, matrixWorld} of slot.meshes) {
      const {position, normal, uv} = geometry.attributes, p = position.array, n = normal.array;
      const m = matrixWorld.elements, q = normalMatrix.getNormalMatrix(matrixWorld).elements;
      const phase = across && toHalfFloat(windPhase(m[12], m[14]));
      for (let i = 0; i < position.count; i++, at++) {
        const i3 = i * 3, at3 = at * 3, at4 = at * 4, x = p[i3], y = p[i3 + 1], z = p[i3 + 2];
        const wx = m[0] * x + m[4] * y + m[8] * z + m[12] - ox, wy = m[1] * x + m[5] * y + m[9] * z + m[13], wz = m[2] * x + m[6] * y + m[10] * z + m[14] - oz;
        positions[at3] = wx; positions[at3 + 1] = wy; positions[at3 + 2] = wz;
        if (wx < box.min.x) box.min.x = wx; if (wx > box.max.x) box.max.x = wx;
        if (wy < box.min.y) box.min.y = wy; if (wy > box.max.y) box.max.y = wy;
        if (wz < box.min.z) box.min.z = wz; if (wz > box.max.z) box.max.z = wz;
        const nx = n[i3], ny = n[i3 + 1], nz = n[i3 + 2];
        const ax = q[0] * nx + q[3] * ny + q[6] * nz, ay = q[1] * nx + q[4] * ny + q[7] * nz, az = q[2] * nx + q[5] * ny + q[8] * nz;
        const scale = unit / (Math.hypot(ax, ay, az) || 1);
        normals[at4] = Math.round(ax * scale); normals[at4 + 1] = Math.round(ay * scale); normals[at4 + 2] = Math.round(az * scale);
        if (uvs) { uvs[at * 2] = uv.array[i * 2]; uvs[at * 2 + 1] = uv.array[i * 2 + 1]; }
        if (across) {
          const weight = crownWeight(y);
          for (let axis = 0; axis < 3; axis++) {
            across[at4 + axis] = toHalfFloat(m[axis] * weight);
            along[at4 + axis] = toHalfFloat(m[8 + axis] * weight);
          }
          across[at4 + 3] = phase;
        }
      }
    }
    paint(slot);
    for (const attribute of Object.values(attributes)) touch(attribute, slot);
  }
  function paint({sheet, meshes, start}) {
    const {attributes} = sheet.mesh.geometry, colors = attributes.color.array, glows = attributes.glow?.array;
    let at = start * 4;
    for (const {geometry, material} of meshes) {
      const {position, color} = geometry.attributes, {r, g, b} = material.color;
      const red = toHalfFloat(r), green = toHalfFloat(g), blue = toHalfFloat(b), rough = toHalfFloat(material.roughness);
      const c = material.vertexColors ? color.array : null, size = c && color.itemSize, road = sheet.finish.kind === 'road';
      if (glows) glow.copy(material.emissive).multiplyScalar(material.emissiveIntensity);
      const glowRed = glows && toHalfFloat(glow.r), glowGreen = glows && toHalfFloat(glow.g), glowBlue = glows && toHalfFloat(glow.b);
      for (let i = 0; i < position.count; i++, at += 4) {
        if (c) {
          colors[at] = toHalfFloat(r * c[i * size]); colors[at + 1] = toHalfFloat(g * c[i * size + 1]); colors[at + 2] = toHalfFloat(b * c[i * size + 2]);
        } else { colors[at] = red; colors[at + 1] = green; colors[at + 2] = blue; }
        colors[at + 3] = road ? toHalfFloat(c[i * size + 3]) : rough;
        if (glows) { glows[at] = glowRed; glows[at + 1] = glowGreen; glows[at + 2] = glowBlue; }
      }
    }
  }
  // The sphere is kept by hand: working it out from the buffer would count the empty places too.
  function measure({mesh, finish, slots, used}) {
    const box = new THREE.Box3();
    for (const slot of slots) box.union(slot.box);
    const sphere = mesh.geometry.boundingSphere ??= new THREE.Sphere();
    box.getBoundingSphere(sphere);
    if (finish.kind === 'crown') sphere.radius += .2;
    mesh.geometry.setDrawRange(0, used);
    mesh.visible = slots.size > 0;
  }

  function takesAll(root) {
    let pieces = 0;
    root.traverse(o => { if (o.isMesh) pieces++; });
    return (root.isMesh ? [root] : root.children).filter(mesh => finishOf(mesh, root)).length === pieces;
  }
  function place(root, holder = root) {
    root.updateMatrix();
    let entry = placed.get(root);
    if (entry?.matrix.equals(root.matrix)) return;
    if (!entry) {
      const groups = new Map();
      for (const mesh of holder.isMesh ? [holder] : holder.children) {
        const finish = finishOf(mesh, root);
        if (!finish) continue;
        if (!groups.has(finish)) groups.set(finish, []);
        groups.get(finish).push(mesh);
      }
      // A model kept out of the scene, like a tree or a road tile, has nothing to hide.
      if (root.parent && groups.size) holder.add(new Copied([...groups.values()].flat()));
      // The renderer draws in order of material. Keep to it, so the same piece wins where two touch.
      for (const meshes of groups.values()) meshes.sort((a, b) => a.material.id - b.material.id);
      entry = {root, groups, matrix: new THREE.Matrix4(), slots: [], shown: false};
      placed.set(root, entry);
    }
    entry.matrix.copy(root.matrix);
    changed.add(entry);
  }
  function relight(root) {
    for (const slot of placed.get(root)?.slots || []) {
      const {color, glow} = slot.sheet.mesh.geometry.attributes;
      if (!glow) continue;
      paint(slot);
      touch(color, slot);
      touch(glow, slot);
    }
  }
  function discard(root) {
    const entry = placed.get(root);
    if (!entry) return;
    for (const slot of entry.slots) { erase(slot); measure(slot.sheet); }
    changed.delete(entry);
    placed.delete(root);
  }
  function sync() {
    for (const entry of placed.values()) if (entry.shown !== entry.root.visible) changed.add(entry);
    if (!changed.size) return;
    const arriving = new Map(), touched = new Set();
    for (const entry of changed) {
      const {root, matrix: {elements}} = entry;
      for (const slot of entry.slots) { erase(slot); touched.add(slot.sheet); }
      entry.slots = [];
      entry.shown = root.visible;
      // Clicks need this even for a model that is no longer part of the scene.
      root.updateWorldMatrix(true, true);
      if (!entry.shown) continue;
      for (const [finish, meshes] of entry.groups) {
        const sheet = sheetAt(finish, Math.floor(elements[12] / SQUARE), Math.floor(elements[14] / SQUARE));
        const slot = {sheet, meshes, start: 0, count: meshes.reduce((n, mesh) => n + mesh.geometry.attributes.position.count, 0), box: new THREE.Box3()};
        entry.slots.push(slot);
        if (!arriving.has(sheet)) arriving.set(sheet, []);
        arriving.get(sheet).push(slot);
        touched.add(sheet);
      }
    }
    changed.clear();
    for (const slots of arriving.values()) {
      let stillToCome = slots.reduce((n, slot) => n + slot.count, 0);
      for (const slot of slots) {
        claim(slot, stillToCome);
        write(slot);
        stillToCome -= slot.count;
      }
    }
    for (const sheet of touched) measure(sheet);
  }
  return {place, takesAll, relight, discard, sync, sheets};
}
