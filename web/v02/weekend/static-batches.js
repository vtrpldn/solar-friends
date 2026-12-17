// Draws everything that stands still in a few shared meshes.
//
// A grown village is a thousand trees, houses and road tiles made of several painted pieces
// each, and the renderer pays for every piece separately, twice a frame: once for the picture
// and once for the sun's shadow. Here the pieces are copied, already in place, into one shared
// mesh (a sheet) for each square of land and each finish: dozens of meshes instead of thousands.
//
// The models themselves are kept for clicks, outlines and measuring; only their drawing moves
// here. A piece moves only if it is painted in the plain village finish or is a road tile, and
// hangs directly from the model. Everything else goes on drawing itself: glass, lit windows,
// animals, wheels, fires, instanced crops, and whatever joins a model after it was placed.
//
//   place(root)    after a model is built, moved, turned or resized. Cheap when nothing changed.
//   discard(root)  before a model is thrown away.
//   sync()         once per drawn frame. Also notices models shown or hidden through `visible`.
//
// A model's pieces are read when it is first placed and must not be repainted or reshaped
// afterwards. The game already builds a new model for every such change.
import * as THREE from 'three';
import {applyMatteFinish} from './painted-village.js';
import {crownWeight, windPhase} from './foliage-wind.js';
import {isRoadSurface} from './village-road.js';

// Metres. A square out of sight is skipped whole, so smaller squares draw less but cost more meshes.
const SQUARE = 32;
// Cameras do not look at this layer. Clicks have to ask for it.
export const COPIED_LAYER = 1;

const {toHalfFloat} = THREE.DataUtils;
const painted = side => {
  const material = new THREE.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: 1, side});
  applyMatteFinish(material);
  return material;
};
const reference = painted(THREE.FrontSide), matte = reference.customProgramCacheKey();
// What a painted piece may choose for itself. Any other unusual setting leaves it out.
const CHOICES = new Set(['uuid', 'name', 'version', 'side', 'vertexColors', 'roughness']);
const settings = Object.entries(reference).filter(([name, value]) =>
  !CHOICES.has(name) && (value === null || !['object', 'function'].includes(typeof value)));
const plain = material => material.isMeshStandardMaterial && material.emissive.getHex() === 0 &&
  settings.every(([name, value]) => material[name] === value);

export function createStaticBatches(scene, foliageWind) {
  const finishes = new Map(), sheets = new Map(), placed = new Map(), changed = new Set();
  const normalMatrix = new THREE.Matrix3();

  // Pieces with the same finish can share a mesh. Colour and roughness travel with each vertex.
  function finishOf(mesh) {
    const {material, geometry} = mesh;
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || !mesh.visible || geometry.index) return null;
    const road = isRoadSurface(material);
    if (!road && (mesh.renderOrder || !plain(material))) return null;
    const program = road ? '' : material.customProgramCacheKey(), sways = program === foliageWind.keyFor(matte);
    if (!road && !sways && program !== matte) return null;
    const key = `${road ? material.uuid : `${sways}:${material.side}`}:${mesh.castShadow}:${mesh.receiveShadow}`;
    if (!finishes.has(key)) {
      const finish = {key, road, sways, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder, material, depthMaterial: undefined};
      if (!road) Object.assign(finish, sharedMaterial(sways, material.side));
      finishes.set(key, finish);
    }
    return finishes.get(key);
  }
  const materials = new Map();
  function sharedMaterial(sways, side) {
    const key = `${sways}:${side}`;
    if (!materials.has(key)) {
      const material = painted(side), compile = material.onBeforeCompile, program = material.customProgramCacheKey();
      material.customProgramCacheKey = () => `${program}|static-batch`;
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = vColor.a;');
      };
      materials.set(key, {material, depthMaterial: sways ? foliageWind.shared(material) : undefined});
    }
    return materials.get(key);
  }

  function attributesFor({road, sways, material}, count) {
    const half = size => new THREE.Float16BufferAttribute(new Uint16Array(count * size), size);
    return {
      position: new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      // A flat facet only needs its normal to nudge the shadow lookup; a road is shaded by it.
      normal: road ? new THREE.BufferAttribute(new Int16Array(count * 4), 4, true) : new THREE.BufferAttribute(new Int8Array(count * 4), 4, true),
      color: half(4),
      ...(road && material.map && {uv: new THREE.BufferAttribute(new Float32Array(count * 2), 2)}),
      ...(sways && {crownAcross: half(4), crownAlong: half(4)}),
    };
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
  function touch(attribute, {start, count}) {
    attribute.addUpdateRange(start * attribute.itemSize, count * attribute.itemSize);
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
    const {sheet, box} = slot, {road, sways} = sheet.finish, {attributes} = sheet.mesh.geometry;
    const positions = attributes.position.array, normals = attributes.normal.array, colors = attributes.color.array;
    const uvs = attributes.uv?.array, across = attributes.crownAcross?.array, along = attributes.crownAlong?.array;
    const unit = road ? 32767 : 127, {x: ox, z: oz} = sheet.mesh.position;
    let at = slot.start;
    box.makeEmpty();
    for (const {geometry, material, matrixWorld} of slot.meshes) {
      const {position, normal, uv, color} = geometry.attributes, p = position.array, n = normal.array;
      const m = matrixWorld.elements, q = normalMatrix.getNormalMatrix(matrixWorld).elements;
      const c = material.vertexColors ? color.array : null, size = c && color.itemSize, {r, g, b} = material.color;
      const red = toHalfFloat(r), green = toHalfFloat(g), blue = toHalfFloat(b), rough = toHalfFloat(material.roughness);
      const phase = sways && toHalfFloat(windPhase(m[12], m[14]));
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
        if (c) {
          colors[at4] = toHalfFloat(r * c[i * size]); colors[at4 + 1] = toHalfFloat(g * c[i * size + 1]); colors[at4 + 2] = toHalfFloat(b * c[i * size + 2]);
        } else { colors[at4] = red; colors[at4 + 1] = green; colors[at4 + 2] = blue; }
        colors[at4 + 3] = road ? toHalfFloat(c[i * size + 3]) : rough;
        if (uvs) { uvs[at * 2] = uv.array[i * 2]; uvs[at * 2 + 1] = uv.array[i * 2 + 1]; }
        if (sways) {
          const weight = crownWeight(y);
          for (let axis = 0; axis < 3; axis++) {
            across[at4 + axis] = toHalfFloat(m[axis] * weight);
            along[at4 + axis] = toHalfFloat(m[8 + axis] * weight);
          }
          across[at4 + 3] = phase;
        }
      }
    }
    for (const attribute of Object.values(attributes)) touch(attribute, slot);
  }
  // The sphere is kept by hand: working it out from the buffer would count the empty places too.
  function measure({mesh, finish, slots, used}) {
    const box = new THREE.Box3();
    for (const slot of slots) box.union(slot.box);
    const sphere = mesh.geometry.boundingSphere ??= new THREE.Sphere();
    box.getBoundingSphere(sphere);
    if (finish.sways) sphere.radius += .2;
    mesh.geometry.setDrawRange(0, used);
    mesh.visible = slots.size > 0;
  }

  function place(root, holder = root) {
    root.updateMatrix();
    let entry = placed.get(root);
    if (entry?.matrix.equals(root.matrix)) return;
    if (!entry) {
      const groups = new Map();
      for (const mesh of holder.isMesh ? [holder] : holder.children) {
        const finish = finishOf(mesh);
        if (!finish) continue;
        if (!groups.has(finish)) groups.set(finish, []);
        groups.get(finish).push(mesh);
        mesh.layers.set(COPIED_LAYER);
      }
      // The renderer draws in order of material. Keep to it, so the same piece wins where two touch.
      for (const meshes of groups.values()) meshes.sort((a, b) => a.material.id - b.material.id);
      entry = {root, groups, matrix: new THREE.Matrix4(), slots: [], shown: false};
      placed.set(root, entry);
    }
    entry.matrix.copy(root.matrix);
    changed.add(entry);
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
  return {place, discard, sync, sheets};
}
