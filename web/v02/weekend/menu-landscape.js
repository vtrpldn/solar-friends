import * as THREE from "three";

// Two continuous ridgelines beyond the plot. Vary the profile around
// the horizon and fade the slopes into the same haze as the distant trees.
export function menuHills(center, haze) {
  const group = new THREE.Group();
  group.position.copy(center);
  for (const [radius, height, tint] of [[125, 17, 0xbab6af], [89, 9, 0x819d95]]) {
    const points = [], colors = [], indices = [];
    const ridge = new THREE.Color(tint);
    for (let i = 0; i <= 512; i++) {
      const a = i * Math.PI / 256;
      const y = height + 4 * Math.sin(5*a + radius) + 2 * Math.cos(11*a)
        + Math.sin(27*a) + .4 * Math.sin(61*a) + .22 * Math.cos(143*a);
      for (const level of [-2, y]) points.push(radius * Math.sin(a), level, radius * Math.cos(a));
      colors.push(...haze.toArray(), ...ridge.toArray());
      const n = i * 2;
      if (i) indices.push(n-2, n-1, n, n, n-1, n+1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      vertexColors: true, fog: false, toneMapped: false, side: THREE.DoubleSide,
    })));
  }
  return group;
}
