import * as THREE from 'three';
import {useGroundLights} from './ground-lights.js';
import {MAP_HALF} from './map-size.js';
import {CLOUD_GLSL, useVillageClouds} from './painted-village.js';

// One small map grounds all projects without extra meshes or screen-space passes.
// RGBA stores contact shade, woodland floor, exposed earth and stone respectively.
const SIZE=256;
export function createLandSurface(){
 const data=new Uint8Array(SIZE*SIZE*4);
 const texture=new THREE.DataTexture(data,SIZE,SIZE);
 texture.minFilter=texture.magFilter=THREE.LinearFilter;
 texture.needsUpdate=true;
 let previous='';
 return {texture,update(projects,defs,footprint,stumps=false,treeOffset=null,treeSize=null){
  const signature=projects.map(p=>`${p.id}:${p.key}:${p.x}:${p.z}:${p.rotation||0}:${!!p.felled}:${p.young&&treeSize?Math.round(treeSize(p)*8):''}`).join('|');
  if(signature===previous)return false;
  previous=signature;data.fill(0);
  for(const p of projects){
   const tree=defs[p.key].kind==='wild-tree',stump=p.felled&&stumps&&tree;
   if(p.felled&&!stump)continue;
   // The woodland floor and the stump scar follow the actual trunk, which
   // can be almost a metre off the cell centre. Only sample on rebuild.
   const [w,d]=footprint(p),offset=tree&&stumps?treeOffset?.(p):null;
   const cx=(p.x+(w-1)/2-32)*2+(offset?.dx??0),cz=(p.z+(d-1)/2-32)*2+(offset?.dz??0);
   // A young tree shades only the ground its small crown covers.
   const size=p.young&&!stump&&treeSize?Math.max(.125,Math.round(treeSize(p)*8)/8):1;
   const radius=stump?2:3.2*Math.max(.4,size);
   const rx=tree?radius:w+1.4,rz=tree?radius:d+1.4;
   for(let z=Math.max(0,Math.floor(cz-rz+MAP_HALF));z<Math.min(SIZE,cz+rz+MAP_HALF);z++)
    for(let x=Math.max(0,Math.floor(cx-rx+MAP_HALF));x<Math.min(SIZE,cx+rx+MAP_HALF);x++){
     const dx=(x+.5-MAP_HALF-cx)/rx,dz=(z+.5-MAP_HALF-cz)/rz;
     const falloff=Math.max(0,1-dx*dx-dz*dz);
     const i=(z*SIZE+x)*4;
     if(stump){
      data[i+2]=Math.max(data[i+2],Math.round(falloff*150));
      continue;
     }
     // Concentrate tree shade at the roots. Let a wider, softer footprint
     // show under eaves and around the base of rocks.
     const contact=tree?falloff**4*255*size:falloff*155;
     data[i]=Math.max(data[i],Math.round(contact));
     const channel=tree?1:p.natural&&p.key==='supply-2'?2:p.natural&&p.key==='supply-3'?3:0;
     if(channel)data[i+channel]=Math.max(data[i+channel],Math.round(falloff*(tree?falloff*(3-2*falloff)*size:1)*255));
    }
  }
  texture.needsUpdate=true;return true;
 }};
}

// `wear` (see ground-wear.js) switches on the lived-in ground: colour follows the
// lie of the land, and yards, footpaths and wildflowers replace the noise patches.
// How rain-soaked the ground is, from 0 (dry) to 1; game.js follows the weather.
export const landWet={value:0};
export function terrainMaterial(seed,palette,surface,wear=null){
 const material=new THREE.MeshStandardMaterial({roughness:1});
 material.customProgramCacheKey=()=> wear?'solar-land-surface-lived':'solar-land-surface-v1';
 material.onBeforeCompile=shader=>{
  if(wear){shader.uniforms.landWear={value:wear};shader.uniforms.landWet=landWet;useVillageClouds(shader);}
  Object.assign(shader.uniforms,{
   landSurface:{value:surface.texture},landSeed:{value:(seed%997)*.071},
   landGrass:{value:new THREE.Color(palette[0])},landDry:{value:new THREE.Color(palette[1])},
   landLush:{value:new THREE.Color(palette[2])},landSoil:{value:new THREE.Color('#c48272')},
   landRock:{value:new THREE.Color('#9f9889')},
  });
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute float bankDistance;
   varying vec3 landPosition;
   varying vec3 landNormal;
   varying float landBank;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   landPosition=position;landNormal=normal;landBank=bankDistance;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   uniform sampler2D landSurface;
   uniform sampler2D landWear;
   uniform float landSeed;
   uniform float landWet;
   ${wear?CLOUD_GLSL:''}
   uniform vec3 landGrass,landDry,landLush,landSoil,landRock;
   varying vec3 landPosition,landNormal;
   varying float landBank;
   float landHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+landSeed)*43758.5453);}
   float landNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
    return mix(mix(landHash(i),landHash(i+vec2(1,0)),f.x),mix(landHash(i+vec2(0,1)),landHash(i+vec2(1)),f.x),f.y);
   }
  `).replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=landPosition.xz;
   float broad=landNoise(p*.032);
   float mottle=landNoise(p*.084+vec2(broad*2.0));
   float fine=landNoise(p*.95);
   vec4 habitat=texture2D(landSurface,(p+${MAP_HALF.toFixed(1)})/${(MAP_HALF*2).toFixed(1)});
   float damp=1.0-smoothstep(2.0,13.0,landBank);
   vec3 turf=mix(landGrass,landLush,smoothstep(.22,.75,broad)*.8);
   turf=mix(turf,landDry,smoothstep(.48,.75,mottle)*(.65-damp*.4));
   float shore=(1.0-smoothstep(0.0,4.0,landBank))*(.65+mottle*.35);
   float wornGround = habitat.r * smoothstep(.15,.72,mottle);
   float soil=max(shore,max(habitat.b,max(habitat.g*.32,wornGround)))*(.75+mottle*.25);
   turf=mix(turf,landSoil,soil*.8);
   float slope=1.0-clamp(normalize(landNormal).y,0.0,1.0);
   float rock=max(habitat.a*.8,smoothstep(.06,.24,slope)*(.5+mottle*.5));
   turf=mix(turf,landRock,rock);
   // Fade tiny grain at distant zooms to prevent shimmering.
   float grain=1.0-smoothstep(.15,.8,length(fwidth(p)));
   float crest = smoothstep(-2.0,15.0,landPosition.y);
   turf*=mix(.87,1.16,crest)+(fine-.5)*.045*grain;
   ${wear?`
   // Hollows stay deep green and rises dry out, so colour describes the relief.
   float rise=smoothstep(-1.0,10.0,landPosition.y)+(broad-.5)*.22;
   // Leave open grass lighter than the crowns. A broad change of colour
   // describes a clearing even at a distance, without a coat of fine strokes.
   vec3 meadow=mix(landGrass,landDry,.22);
   vec3 lived=mix(mix(landLush,meadow,.36),meadow,smoothstep(.02,.55,rise));
   lived=mix(lived,landDry,smoothstep(.48,1.0,rise+(mottle-.5)*.26)*(.55-damp*.35));
   lived=mix(lived,landLush,habitat.g*.45);
   lived=mix(lived,landSoil,max(shore,max(habitat.b,habitat.g*.22))*(.75+mottle*.25)*.8);
   lived=mix(lived,landRock,rock);
   vec2 wobble=(vec2(landNoise(p*.45),landNoise(p*.45+31.7))-.5)*2.4;
   vec4 worn=texture2D(landWear,(p+wobble*.18+${MAP_HALF.toFixed(1)})/${(MAP_HALF*2).toFixed(1)});
   worn.g=texture2D(landWear,(p+wobble+${MAP_HALF.toFixed(1)})/${(MAP_HALF*2).toFixed(1)}).g;
   float tread=worn.r+(fine-.5)*.16;
   float yard=smoothstep(.31,.59,worn.g+(mottle-.5)*.45+(fine-.5)*.28*grain);
   float path=smoothstep(.26,.43,tread);
   // Cut-paper patches of new growth and straw, broken up at the edges.
   float openGrass=(1.0-smoothstep(.02,.32,worn.r+worn.g+habitat.g*.55+shore))*(1.0-rock);
   float field=mottle+.32*(fine-.5)*grain+.22*(broad-.5);
   float straw=smoothstep(.61,.66,field)*(1.0-damp);
   float clover=1.0-smoothstep(.34,.39,field);
   lived=mix(lived,lived*vec3(1.55,1.21,.85),straw*openGrass*.75);
   lived=mix(lived,lived*vec3(.54,.84,1.09),clover*openGrass*.86);

   // Half a pixel in metres, for the edges of leaves, petals and gravel.
   float aa=clamp(length(fwidth(p))*.42,.008,.085);
   // A pair of tapered leaves and a spray of little flowers share one cell.
   // Offset the rows and jitter the roots, keeping every tip inside its cell.
   // Every noise sample costs time on every pixel of land, so each detail below
   // is worked out only where it can show.
   if(openGrass*grain>0.0){
    vec2 bed=vec2(p.x+.38*p.y,p.y)*.78;
    vec2 cell=floor(bed);
    float pick=landHash(cell);
    vec2 root=vec2(landHash(cell+3.1),landHash(cell+5.7));
    vec2 sprig=fract(bed)-vec2(.5,.59)-(root-.5)*vec2(.42,.44);
    sprig.x*=pick<.5?-1.0:1.0;
    sprig*=.92+root.y*.65;
    float h=-sprig.y;
    float leaf=min(abs(sprig.x-.68*h)-.059+.26*h,
                   abs(sprig.x+.46*h)-.046+.19*h);
    float blades=1.0-smoothstep(-aa,aa,max(leaf,max(-h,h-.22)));
    float heads=min(length(sprig-vec2(.12,-.18))-.072,
                 min(length(sprig-vec2(-.09,-.13))-.055,length(sprig-vec2(.0,-.25))-.04));
    float petal=1.0-smoothstep(-aa,aa,heads);
    if(max(blades,petal)>0.0){
     float drift=smoothstep(.54,.81,landNoise(p*.067+7.3));
     float growth=openGrass*grain*step(.86-.46*drift-.25*clover,pick);
     lived=mix(lived,lived*vec3(.38,.57,.52),blades*growth);
     float flower=petal*step(1.0-drift*.20,pick);
     vec3 petals=mix(vec3(.94,.39,.045),vec3(.98,.88,.59),smoothstep(.4,.55,field));
     lived=mix(lived,petals*1.15,flower*growth);
    }
   }
   // Grass yellows beside a path before it gives way to packed earth.
   lived=mix(lived,landDry*.97,smoothstep(.05,.26,tread)*.55*(1.0-yard));
   // A compacted, pale tread inside a darker lip of loosened soil.
   float packedSoil=smoothstep(.38,.76,tread);
   float lip=smoothstep(.12,.30,tread)*(1.0-smoothstep(.30,.49,tread));
   lived*=1.0-.27*lip*(1.0-yard);
   // Linear-light values: red earth underfoot, paler where yards are swept daily.
   // Rain turns bare earth to dark mud and stands in the hollows of a path.
   float puddle=0.0;
   if(path>0.0){
    vec3 trodden=mix(vec3(.40,.13,.06),vec3(.50,.19,.09),mottle);
    trodden=mix(trodden,vec3(.2,.085,.05)*(.85+mottle*.3),landWet*.8);
    if(landWet>.45)puddle=smoothstep(.6,.72,landNoise(p*.85+11.3))*smoothstep(.45,.9,landWet)*path*(1.0-yard);
    // Broken gravel in world coordinates, fading to earth at distant zoom.
    vec2 gravelGrid=p*3.1;
    vec2 chip=fract(gravelGrid)-.5;
    float rockPick=landHash(floor(gravelGrid));
    chip+=vec2(rockPick-.5,landHash(floor(gravelGrid)+4.7)-.5)*.49;
    float gravel=1.0-smoothstep(.12,.17+aa*3.0,length(chip*vec2(.85,1.25)));
    float grit=landNoise(p*5.8);
    trodden*=.70+packedSoil*.5+fine*.19+(grit-.5)*.42*grain;
    trodden=mix(trodden,vec3(.58,.35,.17)*(1.0-landWet*.55),
                gravel*step(.71,rockPick)*grain);
    lived=mix(lived,trodden,path*.95*(1.0-yard));
   }
   if(yard>0.0){
    vec3 swept=mix(vec3(.62,.37,.2),vec3(.72,.47,.27),mottle);
    swept=mix(swept,swept*.6,landWet*.75);
    lived=mix(lived,swept*(.95+fine*.1),yard);
   }
   lived=mix(lived,vec3(.2,.25,.28),puddle*.85);
   lived*=mix(.9,1.1,crest);
   diffuseColor.rgb*=lived*(1.0-habitat.r*vec3(.31,.26,.20)-damp*.06);
   `:'diffuseColor.rgb*=turf*(1.0-habitat.r*.25-damp*.06);'}
  `);
  // Perturb the lighting normal from real foot traffic. The walking surface
  // itself stays fixed, and dormant tracks soften as the grass grows back.
  if(wear)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float hollow=-.095*smoothstep(.12,.85,worn.r)*(1.0-yard);
   vec3 dxLand=dFdx(-vViewPosition), dzLand=dFdy(-vViewPosition);
   vec3 across=cross(dzLand,normal), along=cross(normal,dxLand);
   float areaLand=dot(dxLand,across);
   vec3 slopeLand=dFdx(hollow)*across+dFdy(hollow)*along;
   normal=normalize(normal-slopeLand*sign(areaLand)/max(abs(areaLand),.000001));`).replace('#include <aomap_fragment>',`#include <aomap_fragment>
   reflectedLight.directDiffuse*=cloudLight(landPosition.xz);`);
  useGroundLights(shader);
 };
 return material;
}
