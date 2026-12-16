import * as THREE from 'three';
import {MAP_HALF, CELL_MIN, CELL_MAX} from './map-size.js';
import {shoreZ, seaIntake, coastAt, BEACH} from './coast-layout.js';
import {riverCenter, riverWidth, riverBankAt} from './river-layout.js';
import {landRandom} from './land-layout.js';
import {CLOUD_GLSL, useVillageClouds, applyMatteFinish} from './painted-village.js';

// The two strips follow the high-water mark. Their UVs are signed distances
// in metres from the beach and from the nearest bank of the river mouth.
function strip(seed, y, offsets, beds=[]) {
  const positions = [], uv = [], indices = [], pools=[];
  for (let x = -MAP_HALF; x <= MAP_HALF; x++) {
    const coast = shoreZ(x,seed);
    // The flood washes around the bed but stops short of its dry approach.
    // Bake this distance into the strip once for all tides.
    let pool=0;
    for(const bed of beds){
      const distance=Math.abs(x-(bed.x+.5-32)*2);
      if(distance<4)pool=Math.max(pool,(coast-(bed.z-32)*2+.6)*(1-THREE.MathUtils.smoothstep(distance,1,4)));
    }
    for (const [j, d] of offsets.entries()) {
      const z = d === null ? MAP_HALF : coast + d;
      const i = positions.length / 3, a = i - offsets.length;
      positions.push(x, y, z);
      pools.push(pool);
      uv.push(z - coast, Math.abs(x - riverCenter(z,seed)) - riverWidth(z,seed));
      if (j && x > -MAP_HALF) indices.push(a-1,a,i, a-1,i,i-1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('pool',new THREE.Float32BufferAttribute(pools,1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Break up the expanse offshore with small groups of weathered basalt.
// Their footprints are shared with the water shader for shoals and foam.
const REEFS = 6;
function outcrops(seed, reefs) {
  const random = landRandom(seed ^ 0xa82035);
  const material = new THREE.MeshStandardMaterial({flatShading:true});
  applyMatteFinish(material);
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), material, REEFS*9);
  const transform = new THREE.Object3D(), color = new THREE.Color();
  rocks.name = 'Basalt skerries';
  rocks.castShadow = rocks.receiveShadow = true;
  for (let i = 0; i < REEFS; i++) {
    const x = MAP_HALF * ((i + .22 + random()*.56) * 2/REEFS - 1);
    const coast = shoreZ(x,seed);
    const distance=random();
    // Even at the shallowest setting keep a navigable strip beside the pier.
    const size = Math.min(1.15 + random()*1.8,(MAP_HALF-coast-6)/4);
    const z = THREE.MathUtils.lerp(coast + 6 + size*1.5, MAP_HALF - size*1.5, distance);
    reefs.push(new THREE.Vector4(x,z,size*1.18,size*.7));
    for (let j = 0; j < 9; j++) {
      const angle = j*2.4, distance = j === 0 ? 0 : size * (.48 + j*.14);
      const r = j === 0 ? size*.72 : size*(.64-j*.055);
      transform.position.set(x+Math.cos(angle)*distance, .035, z+Math.sin(angle)*distance*.62);
      transform.scale.set(r*1.21, r*(.55+random()*.55), r*.78);
      transform.rotation.set(random()*.6,random()*.78,random()*.5);
      transform.updateMatrix();
      rocks.setMatrixAt(i*9+j, transform.matrix);
      rocks.setColorAt(i*9+j, color.set(['#62636b','#757673','#9e9082','#464f59'][Math.floor(random()*4)]));
    }
  }
  return rocks;
}

const shoreGLSL = `
  varying vec4 shore;
  varying float bedPool;
  uniform float swellTime, ebb, coastSeed;

  float seaHash(vec2 p) {
    p = fract(p * vec2(.1031, .1030) + coastSeed);
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
  }
  float seaNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(seaHash(i),seaHash(i+vec2(1.,0.)),f.x),
               mix(seaHash(i+vec2(0.,1.)),seaHash(i+vec2(1.)),f.x),f.y);
  }
`;

const sandGLSL = `
  vec2 p = shore.xy;
  float dune = seaNoise(p*.32), grain = seaNoise(p*2.8);
  float closeUp = 1.-smoothstep(.12,.52,length(fwidth(p)));
  float edge = shore.z + 7.2 + (dune-.5)*2.6 + (grain-.5)*.84*closeUp;
  if (edge < 0.) discard;
  vec3 sand = mix(vec3(.68,.419,.181),vec3(.89,.674,.364),.25+.64*dune);
  // Uneven patches of sun-bleached turf running down into the dunes.
  sand = mix(vec3(.27,.31,.074), sand, smoothstep(.06,2.25,edge));
  float damp = smoothstep(-1.7,-.75,shore.z-ebb*.26+dune*.48);
  damp = max(damp,1.-smoothstep(.18,1.1,shore.w));
  sand = mix(sand,vec3(.47,.27,.127),damp*.69);
  vec2 grid = p*3.8;
  float chip = length((fract(grid)-.5)*vec2(.79,1.32));
  float speck = seaHash(floor(grid));
  sand += closeUp * ((grain-.5)*.055 + (1.-smoothstep(.08,.21,chip)) *
            (step(.92,speck)*.18 - step(speck,.15)*.17));
  diffuseColor.rgb *= sand;
`;

const seaGLSL = `
  vec2 p = shore.xy;
  float t = swellTime;
  float pixel = clamp(length(fwidth(p))*.48, .008, .22);
  float detail = 1.-smoothstep(.08,.33,pixel);
  float ridge = seaNoise(p*vec2(.21,.46)+vec2(t*.05,t*.21));
  float chop = seaNoise(p*vec2(.65,1.75)+vec2(.0,t*.46));
  float bay = seaNoise(p*.085);
  float wash = sin(t*1.75+p.x*.29+bay*5.)*.32 + (ridge-.5)*.54;
  float inlet = bedPool*(1.-smoothstep(.1,1.85,ebb))*(1.-smoothstep(.0,4.,shore.z));
  float d = shore.z - ebb + wash + (chop-.5)*.16 + inlet;
  if (d < 0.) discard;

  // Nested, deliberately distinct bands follow the sandbars. A tongue of
  // darker river water breaks through the surf where the streams meet.
  float depth = d + (bay-.5)*min(d*.86,7.) + (ridge-.5)*.43;
  vec3 sea = mix(vec3(.34,.71,.55), vec3(.063,.495,.424), smoothstep(.5,2.2,depth));
  sea = mix(sea,vec3(.021,.312,.362),smoothstep(3.75,4.65,depth)*.68+smoothstep(4.,8.,depth)*.32);
  sea = mix(sea,vec3(.009,.156,.27),smoothstep(8.65,9.8,depth)*.55+smoothstep(8.,15.,depth)*.45);
  sea = mix(sea,vec3(.008,.079,.165),smoothstep(15.,27.,depth));
  float edge = shore.w - d*.22 + (ridge-.5)*1.3;
  float mouth = (1.-smoothstep(-.85,1.4,edge))*(1.-smoothstep(.1,8.,d));
  vec3 channel = mix(vec3(.019,.268,.319),vec3(.16,.53,.44),smoothstep(-2.5,-.1,edge));
  sea = mix(sea,channel,mouth);
  sea *= .92+.17*ridge+.055*(chop-.5)*detail;

  // A scalloped strand of foam, a broken echo, and a second breaker rolling
  // toward shore. The fronts wash out in the calmer water of the estuary.
  float froth = (1.-smoothstep(.115,.19+pixel,d))*.94;
  froth += (1.-smoothstep(.022,.088+pixel,abs(d-.37-chop*.46)))*smoothstep(.30,.67,ridge)*.74;
  float curl = shore.z + t*.94 + (bay-.5)*2.5 + (ridge-.5)*.56;
  float breaker = abs(mod(curl,3.6)-1.8);
  froth += (1.-smoothstep(.035,.14+pixel,breaker))*smoothstep(.34,.73,chop)
         * smoothstep(.6,1.5,d)*(1.-smoothstep(3.,6.5,d))*.81;
  froth *= 1.-mouth;

  // Short, tapered brush strokes of reflected sky far from the breakers.
  vec2 cell = vec2(p.x*.41+sin(p.y*.47)*.24, p.y*1.35+t*.48);
  float pick = seaHash(floor(cell));
  vec2 q = fract(cell)-.5;
  q.y += q.x*q.x*.75 + (pick-.5)*.36;
  float flash = .5+.5*sin(t*1.85+pick*59.);
  float glint = (1.-smoothstep(.5,.94,length(q*vec2(3.4,19.)))) * step(.67,pick);
  froth += glint*flash*detail*.56*smoothstep(1.,4.,d);

  float shoal = 6.;
  for (int i=0;i<${REEFS};i++) {
    shoal = min(shoal,length((p-reefs[i].xy)/reefs[i].zw));
  }
  shoal += (ridge-.5)*.38 + (chop-.5)*.26;
  sea = mix(sea,vec3(.035,.41,.365),(1.-smoothstep(.84,1.96,shoal))*.69);
  froth += (1.-smoothstep(.024,.11+pixel,abs(shoal-.94)))*smoothstep(.21,.64,chop)*.72;
  diffuseColor.rgb *= mix(sea,vec3(.85,.948,.83),clamp(froth,0.,1.));
`;

function finish(mesh, uniforms, water) {
  mesh.receiveShadow = true;
  mesh.userData.ownedMaterial = true;
  const material = mesh.material;
  material.customProgramCacheKey = () => water ? 'solar-ocean' : 'solar-beach';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,uniforms);
    useVillageClouds(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 shore; attribute float pool; varying float bedPool;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nshore=vec4(position.xz, uv);bedPool=pool;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${CLOUD_GLSL}
        ${shoreGLSL}
        ${water ? 'uniform vec4 reefs['+REEFS+'];' : ''}
      `)
      .replace('#include <color_fragment>', '#include <color_fragment>\n'+(water ? seaGLSL : sandGLSL))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directDiffuse *= cloudLight(p);');
  };
}

// Show intake reach on the placement grid. The regular ghost still checks
// obstructions, access and foundations on the exact square under the cursor.
export function createIntakeGuide(seed, world, tidal=false) {
  const positions=[];
  for(let x=CELL_MIN+2;x<CELL_MAX-2;x++){
    const last=32+Math.floor((shoreZ((x-32)*2,seed)-BEACH)/2);
    for(let z=last-4;z<=last;z++){
      if(!seaIntake(x,z,seed) || riverBankAt(x,z,tidal?8:-1,seed))continue;
      // The generator occupies a 3x3 pad. Mark the anchor under the cursor.
      if(tidal && [-1,0,1].some(dx=>coastAt(x+dx,z+1,BEACH,seed)))continue;
      const inset=tidal?1:0;
      for(const [dx,dz] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
        const v=world(x-inset+dx*.46,z-inset+dz*.46);
        positions.push(v.x,v.y+.035,v.z);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const guide=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    color:'#5ce8da',transparent:true,opacity:.52,depthWrite:false
  }));
  guide.name='Seawater intake range';
  return guide;
}

export function createOcean(seed,beds=[]) {
  const root = new THREE.Group(), reefs = [];
  root.name = 'Atlantic shore';
  const rocks = outcrops(seed,reefs);
  const uniforms = {swellTime:{value:0}, ebb:{value:0}, coastSeed:{value:(seed%997)*.031}, reefs:{value:reefs}};
  const beach = new THREE.Mesh(strip(seed,.018,[-10,-6,-2,1,4]), new THREE.MeshStandardMaterial({roughness:1}));
  const ocean = new THREE.Mesh(strip(seed,.087,[-4,-1,1,3,6,7,null],beds), new THREE.MeshStandardMaterial({roughness:.66}));
  beach.name = 'Tidal sand';
  ocean.name = 'Atlantic surf';
  finish(beach,uniforms,false);
  finish(ocean,uniforms,true);
  root.add(beach,ocean,rocks);
  return {root,update(elapsedSeconds,tide) {
    uniforms.swellTime.value = elapsedSeconds;
    uniforms.ebb.value = 2.5*(1-tide);
  }};
}
