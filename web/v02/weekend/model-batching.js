import * as THREE from 'three';

// Flat-coloured models are built from many small meshes that differ only in colour, and every
// mesh is a draw call (two for a shadow caster). These helpers bake the colours into the
// vertices so meshes that move together are drawn together. The picture does not change.

// What two materials must share, colour aside, to be drawn as one mesh; null for one that
// cannot be merged at all (glass, lamps and window panes are found again by their material).
const finish = m => m && !Array.isArray(m) && m.isMeshStandardMaterial && !m.transparent && !m.vertexColors && !m.map &&
  m.emissive.getHex() === 0 && Object.keys(m.userData).every(key => key === 'preserveColor')
  ? [m.roughness, m.metalness, m.flatShading, m.side, m.customProgramCacheKey()].join('|') : null;
const identity = new THREE.Matrix4();
const plain = mesh => mesh.isMesh && !mesh.isInstancedMesh && !mesh.isSkinnedMesh && mesh.visible && !mesh.name && !mesh.children.length &&
  mesh.renderOrder === 0 && mesh.frustumCulled && !mesh.customDepthMaterial &&
  Object.keys(mesh.userData).every(key => key === 'ownedMaterial') && mesh.geometry.getAttribute('normal') && !mesh.geometry.morphAttributes.position;

// Merges the plain meshes directly under `parent` that share a finish into one vertex-coloured
// mesh each. A mesh's own placement is baked into the result, so nothing may move, hide or look
// up those meshes one by one afterwards: animate their parent instead.
export function mergeColours(parent) {
  const batches = new Map();
  for (const mesh of parent.children) {
    const key = plain(mesh) ? finish(mesh.material) : null;
    if (key === null) continue;
    const batch = `${key}|${mesh.castShadow}|${mesh.receiveShadow}|${!!mesh.geometry.getAttribute('uv')}`;
    if (!batches.has(batch)) batches.set(batch, []);
    batches.get(batch).push(mesh);
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map(mesh => {
      mesh.updateMatrix();
      const still = mesh.matrix.equals(identity);
      if (still && !mesh.geometry.index) return mesh.geometry;
      const part = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      if (!still) {
        part.applyMatrix4(mesh.matrix);
        // A mirrored part would otherwise show its inside.
        if (mesh.matrix.determinant() < 0) for (const attribute of Object.values(part.attributes)) {
          const {array, itemSize} = attribute;
          for (let i = itemSize; i < array.length; i += itemSize * 3) for (let k = 0; k < itemSize; k++) {
            const held = array[i + k]; array[i + k] = array[i + itemSize + k]; array[i + itemSize + k] = held;
          }
        }
      }
      return part;
    });
    const first = meshes[0], geometry = new THREE.BufferGeometry();
    const count = parts.reduce((n, part) => n + part.getAttribute('position').count, 0);
    for (const name of ['position', 'normal', 'uv']) {
      const size = parts[0].getAttribute(name)?.itemSize;
      if (!size) continue;
      const array = new Float32Array(count * size);
      let offset = 0;
      for (const part of parts) { const from = part.getAttribute(name).array; array.set(from, offset); offset += from.length; }
      geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
    }
    const colours = new Float32Array(count * 3);
    let at = 0;
    meshes.forEach((mesh, index) => {
      const {r, g, b} = mesh.material.color;
      for (let i = parts[index].getAttribute('position').count; i > 0; i--) { colours[at++] = r; colours[at++] = g; colours[at++] = b; }
    });
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geometry.computeBoundingSphere();
    const material = first.material.clone();
    // Cloning does not copy shader hooks, and the finish lives in them.
    material.onBeforeCompile = first.material.onBeforeCompile;
    material.customProgramCacheKey = first.material.customProgramCacheKey;
    material.color.setRGB(1, 1, 1);
    material.vertexColors = true;
    const merged = new THREE.Mesh(geometry, material);
    merged.castShadow = first.castShadow; merged.receiveShadow = first.receiveShadow;
    merged.userData.ownedMaterial = true;
    meshes.forEach((mesh, index) => {
      parent.remove(mesh);
      if (parts[index] !== mesh.geometry) parts[index].dispose();
      mesh.geometry.dispose();
      if (mesh.userData.ownedMaterial) mesh.material.dispose();
    });
    parent.add(merged);
  }
  return parent;
}

// The same for a jointed figure: every group keeps its place and its motion, and the meshes
// hanging from each one become a single draw.
export function mergeRigColours(root) {
  const groups = [];
  root.traverse(o => { if (!o.isMesh && o.children.some(child => child.isMesh)) groups.push(o); });
  for (const group of groups) mergeColours(group);
  return root;
}
