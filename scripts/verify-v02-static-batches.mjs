// Trees, buildings, roads and wild plants are drawn from shared meshes (static-batches.js). Every copied piece
// must land exactly where its own model stands, with its own colour, and follow the model when it
// moves, hides or goes away. Pieces that change or move by themselves must stay out.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createStaticBatches,isShown} from '../web/v02/weekend/static-batches.js';
import {createFoliageWind} from '../web/v02/weekend/foliage-wind.js';
import {paintVillageModel} from '../web/v02/weekend/painted-village.js';
import {villageRoad} from '../web/v02/weekend/village-road.js';
import {ROAD_FINISHES} from '../web/v02/weekend/road-finishes.js';
import {prepareHouseLighting,updateHouseLighting} from '../web/v02/weekend/house-lighting.js';
import {TREE_SPECIES} from '../web/v02/weekend/natural-resources.js';
import {natureScatter,mergeTreeColours} from '../web/v02/weekend/natural-look.js';
import {OPTIONS} from '../web/v02/weekend/world-settings.js';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {ASSETS,createAsset,compactModel} from '../web/v02/library/catalog.js';
import {village} from './fixtures.mjs';

const scene=new THREE.Scene(),wind=createFoliageWind(),shared=createStaticBatches(scene,wind);
// A stand-in for the graphics card. It is sent what Three sends when it draws a mesh
// (WebGLAttributes): a new buffer whole, after that only the ranges listed for upload, or the whole
// buffer again when a change lists none. Whatever changed in a sheet has to have reached it.
const card={held:new WeakMap(),away:false,sent:0,send(){
  if(this.away)return;
  for(const {mesh,finish} of shared.sheets.values())for(const [name,attribute] of Object.entries(mesh.geometry.attributes)){
    const held=this.held.get(attribute),{array}=attribute;
    if(!held){this.held.set(attribute,{array:array.slice(),version:attribute.version});attribute.onUploadCallback();continue;}
    if(held.version!==attribute.version){
      if(!attribute.updateRanges.length)held.array.set(array);
      else for(const {start,count} of attribute.updateRanges){held.array.set(array.subarray(start,start+count),start);this.sent+=count;}
      attribute.clearUpdateRanges();attribute.onUploadCallback();held.version=attribute.version;
    }
    const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
    assert(bytes(held.array).equals(bytes(array)),`a change to ${name} of a ${finish.kind} sheet was not sent to the graphics card`);
  }
}};
// Every change is followed by a drawing, as in a village in view.
const batches={...shared,sync(){shared.sync();card.send();},relight(root){shared.relight(root);card.send();},discard(root){shared.discard(root);card.send();}};
const build=(asset,x,z,turn=0,seed)=>{
  const root=compactModel(paintVillageModel(createAsset(asset,seed)));
  // As the game builds a tree: its colours go into the vertices, then its crown is given the wind.
  if(TREE_SPECIES[asset])wind.apply(mergeTreeColours(root));
  root.position.set(x,1.25,z);root.rotation.y=turn;root.scale.set(1.1,.9,1.1);
  return root;
};
const pieces=root=>root.isMesh?[root]:root.children.flatMap(o=>o.isMesh?[o]:o.isCopied?o.children:[]);
const copied=mesh=>[...batches.sheets.values()].some(({slots})=>[...slots].some(slot=>slot.meshes.includes(mesh)));
const drawn=()=>{
  let triangles=0;
  for(const {mesh,slots,capacity,used} of batches.sheets.values()){
    const p=mesh.geometry.attributes.position?.array;if(!p)continue;
    assert(used<=capacity);assert.equal(mesh.geometry.drawRange.count,used);
    assert.equal(mesh.visible,slots.size>0,'an empty square is not drawn');
    for(let i=0;i<used*3;i+=9)if(p[i]!==p[i+3]||p[i+1]!==p[i+4]||p[i+2]!==p[i+5]||p[i]!==p[i+6]||p[i+1]!==p[i+7]||p[i+2]!==p[i+8])triangles++;
  }
  return triangles;
};
const solid=root=>pieces(root).filter(copied).reduce((n,{geometry:{attributes:{position:{array:p}}}})=>{
  for(let i=0;i<p.length;i+=9)if(p[i]!==p[i+3]||p[i+1]!==p[i+4]||p[i+2]!==p[i+5]||p[i]!==p[i+6]||p[i+1]!==p[i+7]||p[i+2]!==p[i+8])n++;
  return n;
},0);
// Where a piece stands, worked out from the model alone: nothing here draws, so the matrices kept
// on the pieces are whatever the shared meshes last left there.
const own=o=>new THREE.Matrix4().compose(o.position,o.quaternion,o.scale);
const standing=o=>{const m=own(o);for(let p=o.parent;p;p=p.parent)m.premultiply(own(p));return m;};
// Compares every vertex of a model with its copy.
function matches(root,label){
  const point=new THREE.Vector3(),sphere=new THREE.Sphere(),mine=pieces(root);let seen=0;
  for(const {mesh,slots,finish} of batches.sheets.values())for(const slot of slots){
    if(!slot.meshes.some(m=>mine.includes(m)))continue;
    const {position,normal,color,uv,glow}=mesh.geometry.attributes;let at=slot.start;
    // Nothing is rounded on the way: a colour at half precision moved one pixel in twenty by a level.
    for(const [name,{array}] of Object.entries(mesh.geometry.attributes))assert(array instanceof Float32Array,`${label} keeps its ${name} in full precision`);
    sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrix);
    for(const axis of ['x','z'])assert.equal(mesh.position[axis],(Math.floor(root.position[axis]/32)+.5)*32,label+' is drawn with the square it stands on');
    for(const source of slot.meshes){
      const world=standing(source);
      assert(world.elements.every((n,i)=>Math.abs(n-source.matrixWorld.elements[i])<1e-9),label+' has its pieces where a click will look for them');
      assert.equal(mesh.castShadow,source.castShadow,label+' casts a shadow or not as its own piece does');
      assert.equal(mesh.receiveShadow,source.receiveShadow,label+' takes shadow or not as its own piece does');
      assert.equal(mesh.material.side,source.material.side,label+' shows the same faces');
      if(source.castShadow)assert.equal(mesh.material.shadowSide,source.material.shadowSide,label+' casts shadow from the same faces');
      const from=source.geometry.attributes,tint=source.material.color,facing=new THREE.Matrix3().getNormalMatrix(world);
      for(let i=0;i<from.position.count;i++,at++,seen++){
        point.fromBufferAttribute(from.position,i).applyMatrix4(world);
        // A crown sways up to 20 cm out of place.
        assert(sphere.distanceToPoint(point)<(finish.kind==='crown'?-.199:1e-3),label+' is inside the sphere that decides whether it is drawn');
        const x=position.getX(at)+mesh.position.x,y=position.getY(at)+mesh.position.y,z=position.getZ(at)+mesh.position.z;
        assert(Math.hypot(x-point.x,y-point.y,z-point.z)<1e-4,`${label} vertex ${i} stands where its model does`);
        const own=source.material.vertexColors?from.color:null;
        for(const [k,part] of ['r','g','b'].entries()){
          // What the card works out for a piece of its own: both numbers in single precision, and their product.
          const want=Math.fround(Math.fround(tint[part])*(own?own.array[i*own.itemSize+k]:1));
          assert.equal(color.array[at*4+k],want,label+' keeps its colour');
        }
        const road=finish.kind==='road',last=color.array[at*4+3],want=Math.fround(road?from.color.array[i*4+3]:source.material.roughness);
        assert.equal(last,want,label+(road?' fades at the verge':' keeps its roughness'));
        assert.equal(!!glow,!!source.material.userData.windowPane);
        for(const [k,part] of ['r','g','b'].entries())if(glow){
          const light=source.material.emissive[part]*source.material.emissiveIntensity;
          assert.equal(glow.array[at*3+k],Math.fround(light),label+' glows as its own window does');
        }
        if(uv)assert(uv.getX(at)===from.uv.getX(i)&&uv.getY(at)===from.uv.getY(i),label+' keeps its paving');
        point.fromBufferAttribute(from.normal,i).applyMatrix3(facing).normalize();
        if(point.lengthSq()>.5)assert(Math.hypot(point.x-normal.getX(at),point.y-normal.getY(at),point.z-normal.getZ(at))<1e-6,label+' faces the same way');
      }
    }
  }
  return seen;
}
// Every model placed so far is still whole and in place: what shares a sheet with a newcomer too.
function everything(when){
  for(const [name,root] of roots){
    const whole=pieces(root).filter(copied).reduce((n,m)=>n+m.geometry.attributes.position.count,0);
    assert.equal(matches(root,`${name} ${when}`),root.visible?whole:0,`${name} ${when} is whole`);
  }
}

// Every model the game can build, spread over the whole plot so that squares are shared and crossed.
const assets=[...new Set(Object.values(PROJECTS).map(d=>d.asset))].filter(Boolean),roots=new Map();
let share=0,all=0;
assets.forEach((asset,i)=>{
  const root=build(asset,(i*37)%240-120,(i*71)%240-120,i*.7);
  // The game keeps standing trees and finished roads out of the scene.
  roots.set(asset,root);if(!TREE_SPECIES[asset])scene.add(root);batches.place(root);
});
for(const finish of ['earth','cobble'])for(let i=0;i<6;i++){
  const origin=new THREE.Vector3(i*2-1,0,40),root=villageRoad(origin,i,1,[],finish);
  root.position.copy(origin);roots.set(`${finish} road ${i}`,root);batches.place(root);
}
// Nothing else draws a standing tree or a finished road, so no piece of one may be left behind.
for(const [asset,root] of roots)if(!root.parent)assert(batches.takesAll(root),asset+' is drawn whole from the shared meshes');
for(const species of Object.keys(TREE_SPECIES))for(const seed of [1,2,3,977,123457])
  assert(batches.takesAll(build(species,0,0,0,seed)),`${species} grown from seed ${seed} is drawn whole from the shared meshes`);
for(const finish of Object.keys(ROAD_FINISHES))for(const joins of [0,5,15])
  assert(batches.takesAll(villageRoad(new THREE.Vector3(),joins,1,[],finish)),finish+' road is drawn whole from the shared meshes');
batches.sync();
// A new buffer goes to the card whole, so nothing on it still waits to be sent.
const listed=()=>[...batches.sheets.values()].reduce((n,{mesh})=>n+Object.values(mesh.geometry.attributes).reduce((m,a)=>m+a.updateRanges.length,0),0);
assert.equal(listed(),0,'a sheet sent whole would be sent a second time at its first change');
for(const [asset,root] of roots){
  const vertices=matches(root,asset),expected=pieces(root).filter(copied).reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  assert.equal(vertices,expected,asset+' is copied once, whole');
  if(!root.parent)assert(vertices>0,asset+' is drawn');
  for(const mesh of pieces(root)){
    all++;if(copied(mesh))share++;
    if(copied(mesh))assert(isShown(mesh),asset+' can be clicked');
    // Rounded leaves are shaded smoothly, unlike everything else in the village.
    assert(copied(mesh)||mesh.isInstancedMesh||mesh.material.transparent||!mesh.material.flatShading,asset+' leaves no ordinary piece behind');
  }
  root.traverse(o=>{if(o.animalRig||o.penRig||o.name==='waterwheel')o.traverse(m=>assert(!m.isMesh||!copied(m),asset+': moving parts draw themselves'));});
}
assert(share/all>.9,`${share} of ${all} pieces share a mesh`);
scene.traverseVisible(o=>assert(!o.isMesh||!copied(o),'a copied piece is not drawn twice'));
const total=()=>[...roots.values()].reduce((n,root)=>n+(root.visible?solid(root):0),0);
assert.equal(drawn(),total());

// Moving within a square, to another one and back, hiding, showing and leaving.
const house=roots.get('home-lane'),tree=roots.get(Object.keys(TREE_SPECIES).find(id=>roots.has(id))),road=roots.get('earth road 2');
assert(house&&tree&&road);
for(const root of [house,tree,road]){
  for(const [x,z] of [[3,4],[-70,90],[3.5,4]]){
    root.position.set(x,2,z);batches.place(root);batches.sync();
    assert(matches(root,'a moved model')>0);assert.equal(drawn(),total(),'nothing is left behind');
  }
  const [any]=pieces(root).filter(copied);
  root.visible=false;batches.sync();assert.equal(drawn(),total(),'a hidden model is not drawn');
  assert(!isShown(any),'or clicked');
  root.position.x+=1;batches.place(root);batches.sync();assert.equal(drawn(),total(),'a model moved while hidden stays hidden');
  root.visible=true;batches.sync();assert(matches(root,'a model shown again')>0);assert.equal(drawn(),total());
}
everything('after its neighbours moved, hid and came back');
// A road tile laid under a building is hidden from the start and shows once the ground is clear.
const covered=villageRoad(new THREE.Vector3(9,0,44),3,1,[],'cobble');
covered.position.set(9,0,44);covered.visible=false;
assert(batches.takesAll(covered),'a covered road tile is still the shared meshes\' to draw');
roots.set('covered road',covered);batches.place(covered);batches.sync();
assert.equal(matches(covered,'a covered road'),0);assert.equal(drawn(),total(),'a road tile under a building is not drawn');
covered.visible=true;batches.sync();
assert.equal(matches(covered,'an uncovered road'),covered.geometry.attributes.position.count,'a road tile first placed under a building shows when it is gone');
assert.equal(drawn(),total());
covered.visible=false;batches.sync();assert.equal(matches(covered,'a road covered again'),0);assert.equal(drawn(),total());
// Wild plants, saplings, deadwood and loose stone never join the scene, so the shared meshes must
// take every piece of them. One under a new building starts out hidden and shows when it is gone.
const {s:land}=village(),known=new Set(ASSETS.map(a=>a.id)),wild=new Map();
for(const species of Object.keys(TREE_SPECIES))for(const age of [0,1])if(known.has(`${species}-young-${age}`))wild.set(`${species}-young-${age}`,null);
for(const biome of OPTIONS.biome)for(const item of natureScatter(land,PROJECTS,biome,id=>known.has(id))){
  const name=item.asset||`deadwood or stone ${wild.size}`;
  if(!wild.has(name)||!wild.get(name))wild.set(name,item);
}
assert(wild.size>20,'plants of every biome');
const settled=new Map([...batches.sheets.values()].filter(sheet=>sheet.slots.size).map(sheet=>[sheet,sheet.mesh.geometry]));
let hidden=0;
for(const [name,item] of wild){
  const root=item?.build?compactModel(paintVillageModel(item.build())):build(item?.asset||name,0,0);
  root.position.set((wild.size*53+hidden*29)%200-100,.4,(hidden*67)%200-100);root.rotation.y=item?.rotation||0;root.scale.setScalar(item?.scale||1);
  assert(batches.takesAll(root),name+' is drawn whole from the shared meshes');
  assert(pieces(root).length>0);
  root.visible=hidden++%3>0;
  roots.set(name,root);batches.place(root);
}
batches.sync();assert.equal(drawn(),total(),'a plant that starts out covered is not drawn');
// Sheets that were full had to move to larger ones, and took what they held with them.
assert([...settled].some(([sheet,geometry])=>sheet.mesh.geometry!==geometry),'plants arrive on sheets that were full');
everything('after plants arrived beside it');
for(const name of wild.keys()){
  const root=roots.get(name);
  if(root.visible)assert.equal(matches(root,name),pieces(root).reduce((n,m)=>n+m.geometry.attributes.position.count,0),name+' is copied whole');
  else assert.equal(matches(root,name),0);
  root.visible=!root.visible;
}
batches.sync();assert.equal(drawn(),total(),'plants come back when the ground is clear again');
for(const name of wild.keys())if(roots.get(name).visible)assert(matches(roots.get(name),name)>0);
// A model with a piece the shared meshes cannot take has to stay in the scene.
const mixed=build('home-lane',0,0);mixed.children[0].material=mixed.children[0].material.clone();mixed.children[0].material.polygonOffset=true;
assert(!batches.takesAll(mixed));
const nested=build('home-lane',0,0);nested.children[0].add(new THREE.Mesh(new THREE.BoxGeometry(),nested.children[0].material));
assert(!batches.takesAll(nested),'a piece inside another piece draws itself');
assert(batches.takesAll(roots.get('earth road 2')));
// Evening: only the windows of the house that lights up change, and they go out again.
const lighting=prepareHouseLighting(house),colours=()=>[...batches.sheets.values()].map(({mesh:{geometry:{attributes:{color,glow}}}})=>[[...color.array],[...glow?.array||[]]]);
assert(lighting.panes.length>1);
updateHouseLighting(lighting,0);batches.relight(house);matches(house,'an unlit house');
const day=colours();assert.equal(updateHouseLighting(lighting,0),false,'nothing to do twice');
assert(updateHouseLighting(lighting,1));batches.relight(house);matches(house,'a lit house');
const night=colours();let lit=0;
for(const [i,{finish}] of [...batches.sheets.values()].entries())for(const k of [0,1])for(let j=0;j<day[i][k].length;j++)
  if(day[i][k][j]!==night[i][k][j]){lit++;assert.equal(finish.kind,'pane','only windows and lamps change');}
assert(lit>0);
updateHouseLighting(lighting,.4);house.position.x+=2;batches.place(house);batches.relight(house);batches.sync();matches(house,'a house moved at dusk');
updateHouseLighting(lighting,0);house.position.x-=2;batches.place(house);batches.sync();batches.relight(house);matches(house,'a house moved back by day');
// Nothing draws these sheets here, as nothing draws a square out of sight, and only drawing empties
// the list of what to send to the card. A window relit on every frame of dusk is listed once.
card.away=true;
assert(updateHouseLighting(lighting,.5));batches.relight(house);
const waiting=listed();assert(waiting>0,'a window relit out of sight is listed for upload');
for(let i=0;i<60;i++){assert(updateHouseLighting(lighting,i%2?.3:.7));batches.relight(house);}
assert.equal(listed(),waiting,'relighting a window does not lengthen the list of uploads');
// Drawing sends the list and empties it: the next change is listed again.
const lamps=[...batches.sheets.values()].filter(({finish,slots})=>finish.kind==='pane'&&[...slots].some(slot=>slot.meshes.some(m=>pieces(house).includes(m))));
assert(lamps.length>0);
card.away=false;card.send();assert.equal(listed(),0,'looking at the square again sends everything that waited');
card.away=true;
const sent=new Map();
for(const {mesh} of lamps)for(const a of Object.values(mesh.geometry.attributes))sent.set(a,a.version);
assert(updateHouseLighting(lighting,1));batches.relight(house);batches.relight(house);matches(house,'a house lit after its sheet was drawn');
for(const {mesh,slots} of lamps){
  const slot=[...slots].find(slot=>slot.meshes.some(m=>pieces(house).includes(m))),{color,glow,position}=mesh.geometry.attributes;
  for(const a of [color,glow]){
    assert.deepEqual(a.updateRanges,[{start:slot.start*a.itemSize,count:slot.count*a.itemSize}],'a window relit after an upload is sent again, once');
    assert(a.version>sent.get(a),'and the card is told to fetch it');
  }
  assert.equal(position.updateRanges.length,0,'and nothing else is');
  assert.equal(position.version,sent.get(position));
}
card.away=false;
updateHouseLighting(lighting,0);batches.relight(house);
// A village that keeps rebuilding the same house must not keep growing its meshes.
const room=()=>[...batches.sheets.values()].reduce((n,s)=>n+s.capacity,0);
let before;
for(let i=0;i<40;i++){
  const again=build('home-lane',12,12);batches.place(again);batches.sync();
  assert(matches(again,'a rebuilt house')>0);
  batches.discard(again);assert.equal(drawn(),total());
  if(i===5)before=room();
}
assert.equal(room(),before,'the space of a removed house is used again');
everything('after a house beside it was rebuilt forty times');
batches.discard(house);roots.delete('home-lane');batches.sync();assert.equal(drawn(),total());
batches.discard(house);batches.relight(house);

// An unusual finish keeps drawing itself, and so does whatever joins a model later.
const odd=build('home-lane',0,0),first=pieces(odd).find(m=>!m.material.userData.windowPane&&!m.material.transparent);
first.material=first.material.clone();first.material.polygonOffset=true;
batches.place(odd);batches.sync();
assert(!copied(first));assert(pieces(odd).some(copied));
const late=new THREE.Mesh(new THREE.BoxGeometry(),first.material);odd.add(late);
odd.position.x+=1;batches.place(odd);batches.sync();assert(!copied(late));

// The shared trees must sway exactly as a tree with its own material does, in the picture and in
// the shadow. One shift of the crown in the tree's own axes equals the same shift in the world's.
const sheet=[...batches.sheets.values()].find(s=>s.finish.kind==='crown'&&[...s.slots].some(slot=>slot.meshes.some(m=>m.parent===tree)));
const slot=[...sheet.slots].find(slot=>slot.meshes.some(m=>m.parent===tree)),swing=[.11,-.04];
const {position,crownAcross,crownAlong}=sheet.mesh.geometry.attributes;let at=slot.start,moved=0;
for(const {geometry,matrixWorld} of slot.meshes)for(let i=0;i<geometry.attributes.position.count;i++,at++){
  const own=new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,i),weight=THREE.MathUtils.smoothstep(own.y,.6,4.5);
  own.x+=weight*swing[0];own.z+=weight*swing[1];own.applyMatrix4(matrixWorld);
  const shared=new THREE.Vector3(...[0,1,2].map(k=>position.array[at*3+k]+sheet.mesh.position.getComponent(k)+
    crownAcross.array[at*4+k]*swing[0]+crownAlong.array[at*3+k]*swing[1]));
  assert(own.distanceTo(shared)<2e-5,'the crown bends the same way');if(weight>.5)moved++;
  const phase=matrixWorld.elements[12]*.14+matrixWorld.elements[14]*.09;
  assert.equal(crownAcross.array[at*4+3],Math.fround(phase),'and at the same moment');
}
assert(moved>0);
const compile=(material,lib)=>{const shader={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};material.onBeforeCompile(shader);return shader;};
for(const {mesh,finish} of batches.sheets.values()){
  if(finish.kind==='road')continue;
  const shown=compile(mesh.material,THREE.ShaderLib.standard);
  assert(shown.fragmentShader.includes('roughnessFactor = vColor.a;'));
  assert.equal(shown.fragmentShader.includes('cloudLight(paintWorld.xz)'),finish.kind!=='pane','the village finish is kept, and glass keeps its own');
  assert.equal(shown.fragmentShader.includes('totalEmissiveRadiance = paneGlow;')&&shown.vertexShader.includes('paneGlow = glow;'),finish.kind==='pane');
  assert.equal(!!mesh.customDepthMaterial,finish.kind==='crown');
  if(finish.kind!=='crown')continue;
  const shadow=compile(mesh.customDepthMaterial,THREE.ShaderLib.depth),bend=s=>s.slice(s.indexOf('vec2 swing='),s.indexOf('#include <morphtarget_vertex>')).trim();
  assert(bend(shown.vertexShader).includes('transformed+=')&&bend(shown.vertexShader)===bend(shadow.vertexShader),'the shadow sways with its tree');
  assert.equal(shown.uniforms.windTime,shadow.uniforms.windTime);
}
console.log(`PASS ${share} of ${all} painted pieces from ${roots.size} models are drawn from ${[...batches.sheets.values()].filter(s=>s.slots.size).length} shared meshes, in place, and follow their model when it moves, hides or leaves.`);
