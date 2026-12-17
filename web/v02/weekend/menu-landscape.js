import * as THREE from "three";

// Scenery for the Bosque das Letras title shot only. Offsets are in cells
// from its commons. The homes, paths and residents stay in the simulation.
export function dressMenuVillage(scenery, prop, stock, random) {
  const plant = (id, x, z, scale) => {
    const model = prop(id, stock.x + x, stock.z + z, random() * Math.PI * 2);
    model.scale.setScalar(scale);
    scenery.add(model);
  };
  // Shaded walks beside the school, kitchens and cottage gardens.
  for (const [x, z, species] of [
    [-12,-5,"jucara"], [-8,-3,"ipe_amarelo"], [-5,-9,"jucara"],
    [2,-9,"jequitiba"], [3,-6,"jucara"], [10,-8,"ipe_rosa"],
    [9,-2,"jucara"], [-12,1,"quaresmeira"],
    [-7,-12,"pau_brasil"], [2,-15,"jucara"], [10,-13,"pau_brasil"],
  ]) plant(species, x, z, 1.25 + random() * .65);
  for (const [x, z, count] of [
    [-11,-4,7], [-4,-6,4], [-1,-6,4], [5,-3,7], [5,1,5],
    [9,1,4], [-11,1,7], [-5,-12,9], [3,-12,9], [-4,3,6],
  ]) {
    for (let i = 0; i < count; i++) {
      const dx = x + i * .48;
      plant(i % 3 ? "campo" : "landscape-1", dx, z, 1.2 + random());
      plant("landscape-2", dx, z + .38, .8 + random() * .55);
    }
  }
}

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
