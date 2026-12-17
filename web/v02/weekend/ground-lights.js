// One ground light map for the whole village. The eight nearby point lights
// model light on walls and moving people. Footprints on roads and soil stay
// put even when the camera passes a much busier part of the village.
import * as THREE from 'three';
import {MAP_HALF} from './map-size.js';

const SCALE=8, SIZE=MAP_HALF*2*SCALE;
const spillMap={value:null}, darkness={value:0};
export function useGroundLights(shader){
  shader.uniforms.spillMap=spillMap;
  shader.uniforms.darkness=darkness;
  shader.vertexShader='varying vec2 spillUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    spillUV=(modelMatrix*vec4(transformed,1.)).xz/${(MAP_HALF*2).toFixed(1)}+.5;`);
  shader.fragmentShader=`varying vec2 spillUV;
    uniform sampler2D spillMap;
    uniform float darkness;
  `+shader.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    if (darkness>0.) {
      float spill=texture2D(spillMap,spillUV).r*darkness;
      reflectedLight.indirectDiffuse += (diffuseColor.rgb+.036)*vec3(.63,.31,.105)*spill;
    }`);
}

// The miniature style has no full-screen bloom. Draw just the small glints
// around exposed bulbs in one depth-tested pass, behind intervening roofs.
const resolution=new THREE.Vector2();
export const lampGlints=new THREE.Points(new THREE.BufferGeometry(),new THREE.ShaderMaterial({
  uniforms:{darkness,resolution:{value:resolution}},
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`
    uniform vec2 resolution;
    attribute float diameter;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      eye.z+=.15;
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(diameter*.5*resolution.y*projectionMatrix[1][1],1.,128.);
    }`,
  fragmentShader:`
    uniform float darkness;
    void main(){
      vec2 offset=gl_PointCoord*2.-1.;
      float falloff=max(0.,1.-length(offset));
      gl_FragColor=vec4(1.,.54,.20,.45*darkness*pow(falloff,3.4));
    }`,
}));
lampGlints.visible=false;
lampGlints.frustumCulled=false;
lampGlints.onBeforeRender=renderer=>renderer.getDrawingBufferSize(resolution);

function placeGlints(bulbs){
  const count=bulbs.length/4;
  let geometry=lampGlints.geometry;
  if(!geometry.attributes.position || geometry.attributes.position.count<count){
    geometry.dispose();
    geometry=lampGlints.geometry=new THREE.BufferGeometry();
    const capacity=Math.max(32,count*2);
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(capacity*3),3));
    geometry.setAttribute('diameter',new THREE.BufferAttribute(new Float32Array(capacity),1));
  }
  geometry.setDrawRange(0,count);
  for(let i=0;i<count;i++){
    geometry.attributes.position.setXYZ(i,bulbs[i*4],bulbs[i*4+1],bulbs[i*4+2]);
    geometry.attributes.diameter.setX(i,bulbs[i*4+3]);
  }
  for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true;
}

const position=new THREE.Vector3(), normal=new THREE.Vector3();
function project(data,root,pane,bulbs){
  position.copy(pane.center).applyMatrix4(root.matrixWorld);
  if(pane.lamp || pane.fixture || pane.porch){
    bulbs.push(position.x,position.y,position.z,pane.lamp ? 2.25 : pane.paperLantern ? 1.85 : 1.25);
  }
  // The slab catches indoor light. Do not paint a circle through the walls.
  if(pane.fixture && pane.indoor)return;
  normal.copy(pane.outward).transformDirection(root.matrixWorld);
  const cx=(position.x+MAP_HALF)*SCALE, cz=(position.z+MAP_HALF)*SCALE;
  const radius=pane.lamp ? 6.3 : pane.fixture ? 4.1 : 3.5;
  const reach=radius*SCALE;
  for(let z=Math.max(0,Math.floor(cz-reach));z<Math.min(SIZE,cz+reach);z++){
    for(let x=Math.max(0,Math.floor(cx-reach));x<Math.min(SIZE,cx+reach);x++){
      const dx=(x+.5-cx)/SCALE,dz=(z+.5-cz)/SCALE;
      const fall=1-(dx*dx+dz*dz)/(radius*radius);
      if(fall<=0)continue;
      let strength;
      if(pane.lamp || pane.fixture || pane.porch){
        if(pane.porch && dx*normal.x+dz*normal.z<0)continue;
        strength=pane.lamp ? .89 : pane.paperLantern ? .34 : pane.fixture ? .68 : .52;
      }else{
        // A window throws a widening patch out from the sill, with softer
        // edges and less contrast the farther the light travels.
        const along=dx*normal.x+dz*normal.z;
        if(along<=0)continue;
        const across=Math.abs(dx*normal.z-dz*normal.x);
        const spread=pane.width*.5+along*.26;
        const penumbra=.12+along*.24;
        const beam=1-THREE.MathUtils.smoothstep(across,spread-penumbra,spread+penumbra);
        strength=pane.brightness*(.035+.30*beam)*THREE.MathUtils.smoothstep(along,0,.55);
      }
      const index=z*SIZE+x;
      data[index]=Math.min(255,data[index]+Math.round(255*strength*fall*fall*fall));
    }
  }
}

// Repaint only when a lamp moves or switches state. Dusk and dawn are one
// uniform change, with no canvas uploads or texture creation per frame.
let previousCount=0;
export function updateGroundLights(emitters,level){
  darkness.value=level;
  lampGlints.visible=level>0 && previousCount>0;
  if(!level)return;
  let dirty=false,count=0;
  for(const {root,houseLighting:lights} of emitters.values()){
    if(!lights.amount){lights.projection=null;continue;}
    count++;
    const {x,z}=root.position,yaw=root.rotation.y;
    const old=lights.projection;
    if(!old || old.x!==x || old.z!==z || old.yaw!==yaw || old.exteriorOnly!==lights.exteriorOnly){
      lights.projection={x,z,yaw,exteriorOnly:lights.exteriorOnly};
      dirty=true;
    }
  }
  if(!count)darkness.value=0;
  if(!dirty && count===previousCount)return;
  previousCount=count;
  lampGlints.visible=count>0;
  if(!count)return;
  if(!spillMap.value){
    const texture=new THREE.DataTexture(new Uint8Array(SIZE*SIZE),SIZE,SIZE,THREE.RedFormat);
    texture.minFilter=texture.magFilter=THREE.LinearFilter;
    spillMap.value=texture;
  }
  const data=spillMap.value.image.data,bulbs=[];
  data.fill(0);
  for(const {root,houseLighting:lights} of emitters.values()){
    if(!lights.amount)continue;
    root.updateWorldMatrix(true,false);
    for(const pane of lights.panes)if(!lights.exteriorOnly || !pane.indoor)project(data,root,pane,bulbs);
  }
  placeGlints(bulbs);
  spillMap.value.needsUpdate=true;
}
