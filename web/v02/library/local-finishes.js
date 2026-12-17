import * as THREE from 'three';

// Shared materials keep the courses batchable. Each house owns its wall paint.
function finish(color) {
  const m = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true, roughness: 0.96 });
  m.userData.preserveColor = true;
  return m;
}
const straw = [finish('#b68b43'), finish('#d9ae5c'), finish('#c69c4a')];
const sheet = finish('#859fa1');
const tones = {
  adobe_bricks: '#cf9267',
  bricks: '#b76241',
  blocks: '#d9ae85',
  rammed: '#bf7957',
  lattice: '#d1b175',
};
export function applyLocalFinishes(root, bill) {
  if (!bill) return;
  const tone = tones[Object.keys(tones).find((id) => bill[id])];
  const wallColor = bill.plaster ? '#efdbb4' : tone;
  let course = 0;
  root.traverse((part) => {
    if (part.material?.userData.houseWall && wallColor) part.material.color.set(wallColor);
    if (!bill.roofing && !bill.thatch) return;
    if (part.roofMount) part.material = bill.thatch ? straw[0] : sheet;
    if (part.name !== 'roof-tile') return;
    part.material = bill.thatch ? straw[course++ % 3] : sheet;
    // Flatten the curved clay profile for a shallow corrugation.
    const attr = part.geometry.attributes.position;
    const start = new THREE.Vector3().fromBufferAttribute(attr, 0);
    const across = new THREE.Vector3().fromBufferAttribute(attr, attr.count - 1).sub(start);
    const slope = new THREE.Vector3().fromBufferAttribute(attr, 1).sub(start);
    const normal = across.cross(slope).normalize();
    const point = new THREE.Vector3();
    for (let i = 0; i < attr.count; i++) {
      point.fromBufferAttribute(attr, i).sub(start);
      point.addScaledVector(normal, -point.dot(normal) * (bill.thatch ? 0.6 : 0.86)).add(start);
      attr.setXYZ(i, point.x, point.y, point.z);
    }
    attr.needsUpdate = true;
    part.geometry.computeVertexNormals();
  });
}
