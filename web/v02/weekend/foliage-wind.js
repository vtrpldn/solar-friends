import * as THREE from 'three';

// How far a crown has swung along its own two level axes, in metres.
const SWING=`
 uniform float windTime;
 vec2 crownSwing(float phase){
  float gust=.65+.35*sin(windTime*.37+phase*.6);
  float sway=sin(windTime*1.25+phase)*.10+sin(windTime*2.1+phase*1.7)*.025;
  return vec2(sway,sin(windTime*1.05+phase+.8)*.055)*gust;
 }`;
// Trunks stand still and the movement grows up the crown. Neighbours sway out of step.
export const crownWeight=y=>THREE.MathUtils.smoothstep(y,.6,4.5);
export const windPhase=(x,z)=>x*.14+z*.09;
const displacement=`
 float heightWeight=smoothstep(.6,4.5,position.y);
 transformed.xz+=heightWeight*crownSwing(dot(modelMatrix[3].xz,vec2(.14,.09)));
`;
const TREE_WIND='|solar-tree-wind';
export function createFoliageWind(){
 const time={value:0};
 return {
  update(dt){time.value+=Math.max(0,Math.min(dt,.1));},
  groundCover(material){
   // Phase follows the clump's world location. Taper movement down to zero
   // at the roots, and keep the same deformation in the shadow pass.
   const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
   for(const pass of [material,depth]){
    const compile=pass.onBeforeCompile, key=pass.customProgramCacheKey();
    pass.customProgramCacheKey=()=>key+'|meadow-wind';
    pass.onBeforeCompile=function(shader,renderer){
     compile.call(this,shader,renderer);
     shader.uniforms.windTime=time;
     shader.vertexShader=shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace('#include <project_vertex>',`
        float seedPhase = dot(instanceMatrix[3].xz,vec2(.32,.18));
        float bladeWeight = smoothstep(.18,1.55,position.y);
        float breeze = sin(windTime*1.35+seedPhase)*.071 + sin(windTime*2.08-seedPhase)*.018;
        // Convert the prevailing world wind into each rotated clump's axes.
        transformed.xz += vec2(instanceMatrix[0].x,instanceMatrix[2].x)*bladeWeight*breeze;
        #include <project_vertex>`);
    };
   }
   return depth;
  },
  // The program key apply() gives a material, for telling swaying pieces from still ones.
  keyFor:key=>key+TREE_WIND,
  // For trees that share one mesh, see static-batches.js. Each vertex brings the level axes of
  // its own tree, already shortened by its crown weight, and the tree's phase.
  shared(material){
   const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
   for(const pass of [material,depth]){
    const compile=pass.onBeforeCompile,key=pass.customProgramCacheKey();
    pass.customProgramCacheKey=()=>key+'|shared-tree-wind';
    pass.onBeforeCompile=function(shader,renderer){
     compile.call(this,shader,renderer);
     shader.uniforms.windTime=time;
     shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
       attribute vec4 crownAcross;
       attribute vec3 crownAlong;
       ${SWING}`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
       vec2 swing=crownSwing(crownAcross.w);
       transformed+=crownAcross.xyz*swing.x+crownAlong*swing.y;`);
    };
   }
   return depth;
  },
  apply(root){
   root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const original=mesh.material,material=original.clone();
    // Cloning does not copy shader hooks. Keep the village finish on the
    // visible pass, then bend both it and its shadow by the same amount.
    const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
    for(const target of [material,depth]){
     const source=target===material?original:depth;
     const compile=source.onBeforeCompile,key=source.customProgramCacheKey();
     target.customProgramCacheKey=()=> key+TREE_WIND;
     target.onBeforeCompile=(shader,renderer)=>{
      compile.call(target,shader,renderer);
      shader.uniforms.windTime=time;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+SWING)
       .replace('#include <begin_vertex>','#include <begin_vertex>\n'+displacement);
     };
    }
    material.addEventListener('dispose',()=>depth.dispose());
    if(mesh.userData.ownedMaterial)original.dispose();
    mesh.material=material;mesh.customDepthMaterial=depth;
    mesh.userData.ownedMaterial=true;
    // Culling includes the maximum crown displacement; picking keeps authored geometry.
    mesh.geometry.computeBoundingSphere();mesh.geometry.boundingSphere.radius+=.2;
   });
  },
 };
}
