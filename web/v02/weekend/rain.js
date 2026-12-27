import * as THREE from 'three';
import {landRandom} from './land-layout.js';

const COLUMN = 20, SPLASH = .26;
// One falling drop per terrain cell. Both passes work out its height from the same clock, so
// a splash opens on the ground at the moment its drop arrives.
const FALL = `
  attribute vec4 drop;
  uniform float rainTime;
  float dropSpeed() { return 10.0 + 4.0 * fract(drop.x * 7.13 + drop.z * 2.37); }
  float dropHeight(float speed) { return mod(drop.w - rainTime * speed, ${COLUMN.toFixed(1)}); }`;

// A column of moving rain above each terrain cell. The drops stay in world
// space through pans and rotations, including at the widest zoom.
export function createRain(ground) {
  const {widthSegments:cols, heightSegments:rows} = ground.geometry.parameters;
  const surface = ground.geometry.attributes.position;
  const drops = new THREE.InstancedBufferAttribute(new Float32Array(cols * rows * 4), 4);
  function instances(corners) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.instanceCount = cols * rows;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    geometry.setAttribute('drop', drops);
    return geometry;
  }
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
        THREE.MathUtils.lerp(surface.getZ(a), surface.getZ(b), v), random() * COLUMN);
    }
    drops.needsUpdate = true;
    terrainVersion = surface.version;
  }

  const elapsed = {value:0}, streak = {value:new THREE.Vector2()};
  const daylit = new THREE.Color('#dbe8ec');
  const paint = () => new THREE.MeshBasicMaterial({
    color:daylit, transparent:true, opacity:.5, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true, fog:false,
  });
  // Each drop is a thin streak that tapers upwards and always faces the camera.
  // Animate all corners together so a wrapping drop never draws a tall line.
  const material = paint();
  material.onBeforeCompile = shader => {
    shader.uniforms.rainTime = elapsed;
    shader.uniforms.streak = streak;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${FALL}\nuniform vec2 streak;`)
      .replace('#include <begin_vertex>', `
        float speed = dropSpeed();
        float height = dropHeight(speed) + position.y * streak.y * speed / 12.0;
        vec3 transformed = drop.xyz + vec3(-.11, 1., .04) * height;
        vec3 across = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        // On foot, keep near drops fine and far ones just wide enough to see.
        float halfWidth = projectionMatrix[3][3] == 0.0
          ? clamp(distance(transformed, cameraPosition) * .0011, .003, .02) : streak.x;
        transformed += across * position.x * halfWidth;
      `);
  };
  const mesh = new THREE.Mesh(instances([-1,0,0, 1,0,0, 0,1,0]), material);
  // A ring that opens where each drop lands. The triangle encloses the unit circle.
  const splashMaterial = paint();
  splashMaterial.onBeforeCompile = shader => {
    shader.uniforms.rainTime = elapsed;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${FALL}\nvarying vec3 ring;`)
      .replace('#include <begin_vertex>', `
        float speed = dropSpeed();
        float age = (${COLUMN.toFixed(1)} - dropHeight(speed)) / speed / ${SPLASH};
        ring = vec3(position.xz, age);
        vec3 transformed = drop.xyz + vec3(0., .05, 0.) + position * (age < 1. ? .05 + .17 * age : 0.);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 ring;')
      .replace('#include <color_fragment>', `
        float rim = length(ring.xy);
        diffuseColor.a *= smoothstep(.55, .8, rim) * (1. - smoothstep(.85, 1., rim)) * (1. - ring.z);
      `);
  };
  const splashes = new THREE.Mesh(instances([0,0,2, 1.7321,0,-1, -1.7321,0,-1]), splashMaterial);
  for (const layer of [mesh, splashes]) {
    layer.frustumCulled = false; // The base geometry is just one drop.
    layer.visible = false;
  }
  function update(raining, dt, zoom, daylight = 1) {
    mesh.visible = raining;
    // Splashes are smaller than a pixel from high above the village.
    splashes.visible = raining && zoom > .8;
    if (!raining) return;
    if (terrainVersion !== surface.version) placeDrops();
    // The same area of screen holds many more drops at map scale.
    material.opacity = .5 * Math.min(1, Math.sqrt(zoom));
    // Streaks are longer and wider in metres from afar, so they never shrink to snowy specks.
    streak.value.set(THREE.MathUtils.clamp(.026 / zoom, .009, .05), THREE.MathUtils.clamp(.75 / Math.sqrt(zoom), .4, 1.3));
    // Drops catch the light of the sky, so they dim with it.
    for (const paint of [material, splashMaterial]) paint.color.copy(daylit).multiplyScalar(.3 + .7 * daylight);
    elapsed.value += dt;
  }
  return {mesh, splashes, update};
}
