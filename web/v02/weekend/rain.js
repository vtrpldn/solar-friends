import * as THREE from 'three';
import {landRandom} from './land-layout.js';

// A column of moving rain above each terrain cell. The drops stay in world
// space through pans and rotations, including at the widest zoom.
export function createRain(ground) {
  const {widthSegments:cols, heightSegments:rows} = ground.geometry.parameters;
  const surface = ground.geometry.attributes.position;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = cols * rows;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 0,.18,0], 3));
  const drops = new THREE.InstancedBufferAttribute(new Float32Array(cols * rows * 4), 4);
  geometry.setAttribute('drop', drops);
  let terrainVersion = -1;
  function placeDrops() {
    const random = landRandom(0x71a19);
    for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
      const a = z * (cols + 1) + x, b = a + cols + 1;
      const u = random(), v = random();
      // Match the two triangles in the terrain. Starting at local ground
      // level gives hilltops the same amount of rain as the river valley.
      const y = u + v <= 1
        ? surface.getY(a) * (1-u-v) + surface.getY(a+1) * u + surface.getY(b) * v
        : surface.getY(b+1) * (u+v-1) + surface.getY(b) * (1-u) + surface.getY(a+1) * (1-v);
      drops.setXYZW(z * cols + x,
        THREE.MathUtils.lerp(surface.getX(a), surface.getX(a+1), u), y,
        THREE.MathUtils.lerp(surface.getZ(a), surface.getZ(b), v), random() * 20);
    }
    drops.needsUpdate = true;
    terrainVersion = surface.version;
  }

  const elapsed = {value:0};
  const material = new THREE.LineBasicMaterial({
    color:'#dbe8ec', transparent:true, opacity:.36, depthWrite:false,
  });
  // Animate both ends together so a wrapping drop never draws a tall line.
  material.onBeforeCompile = shader => {
    shader.uniforms.rainTime = elapsed;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 drop;\nuniform float rainTime;')
      .replace('#include <begin_vertex>', `
        float speed = 10.0 + 4.0 * fract(drop.x * 7.13 + drop.z * 2.37);
        float height = mod(drop.w - rainTime * speed, 20.0) + position.y * speed / 12.0;
        vec3 transformed = drop.xyz + vec3(-.035, 1., .012) * height;
      `);
  };
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false; // The base geometry is just one short stroke.
  mesh.visible = false;
  function update(raining, dt, zoom) {
    mesh.visible = raining;
    if (!raining) return;
    if (terrainVersion !== surface.version) placeDrops();
    // The same area of screen holds many more drops at map scale.
    material.opacity = .36 * Math.min(1, Math.sqrt(zoom));
    elapsed.value += dt;
  }
  return {mesh, update};
}
