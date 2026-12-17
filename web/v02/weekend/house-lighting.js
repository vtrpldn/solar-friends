import * as THREE from "three";

// Every lit surface works through all eight lamps, plus any campfire, at every pixel.
// A lamp that is off or too far away adds nothing, so skip its share of the shading.
// By day that is all of them. The picture is the same either way, and unlike removing
// the lamps at dawn it never sends the village's materials back to the compiler.
export function skipDarkLamps(chunk) {
  const start = chunk.indexOf('getPointLightInfo('), shade = chunk.indexOf('RE_Direct(', start);
  const end = chunk.indexOf(';', shade) + 1;
  if (start < 0 || shade < 0) throw Error('The point light shading has changed: update skipDarkLamps');
  return `${chunk.slice(0, start)}if ( pointLight.color != vec3( 0.0 ) ) {
		${chunk.slice(start, shade)}if ( directLight.visible ) ${chunk.slice(shade, end)}
		}${chunk.slice(end)}`;
}
THREE.ShaderChunk.lights_fragment_begin = skipDarkLamps(THREE.ShaderChunk.lights_fragment_begin);

export function prepareHouseLighting(root) {
  const panes = [];
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert();
  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.material.userData.windowPane) return;
    mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld),
    );
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const outward = size.x < size.z
      ? new THREE.Vector3(Math.sign(center.x) || 1, 0, 0)
      : new THREE.Vector3(0, 0, Math.sign(center.z) || 1);
    const {streetLamp,fixtureLamp,porchLamp,paperLantern,indoor}=mesh.material.userData;
    // Slight changes in curtain colour and room brightness give the house
    // a consistent appearance from one evening to the next.
    const room=((root.userData.projectId||0)*31+panes.length*17)%23/22;
    const brightness=streetLamp || fixtureLamp || porchLamp ? 1 : .48+.52*room;
    const warm=new THREE.Color(streetLamp ? '#ffe2ae' : fixtureLamp || porchLamp ? '#ffcc84' : '#ffb268');
    if(paperLantern)warm.set('#ff972b');
    if(!streetLamp && !fixtureLamp && !porchLamp)warm.lerp(new THREE.Color('#ffdda6'),room).multiplyScalar(brightness);
    panes.push({
      material: mesh.material,
      lamp: !!streetLamp, fixture: !!fixtureLamp, porch: !!porchLamp,
      warm,brightness,paperLantern,indoor:!!indoor || !(streetLamp || fixtureLamp || porchLamp),width:Math.max(size.x,size.z),
      color: mesh.material.color.clone(),
      center,
      outward,
    });
  });
  // Each bulb competes for a nearby light. Averaging two lamps would
  // light the aisle between the tables, or the empty centre of a courtyard.
  const sources=[];
  for(const pane of panes){
    if(!pane.lamp && !pane.fixture && !pane.porch)continue;
    const spill=pane.center.clone();
    if(pane.porch)spill.addScaledVector(pane.outward,.45);
    spill.y-=pane.porch ? .26 : pane.indoor ? .19 : .35;
    const intensity=pane.paperLantern ? 4 : pane.lamp ? 7.5 : pane.porch ? 2.2 :
      pane.indoor ? 5.5 : 5;
    const range=pane.lamp ? 8 : pane.paperLantern ? 6 : pane.indoor ? 3.9 : 5;
    sources.push({spill,intensity,range,indoor:pane.indoor,worldPosition:new THREE.Vector3()});
  }
  return {panes,sources,fixture:panes.some(p=>p.fixture)};
}
// True when the windows and lamps changed colour.
export function updateHouseLighting(lighting, amount, exteriorOnly=false) {
  amount = Math.max(0, Math.min(1, amount));
  if(lighting.amount===amount && lighting.exteriorOnly===exteriorOnly)return false;
  lighting.amount=amount;
  lighting.exteriorOnly=exteriorOnly;
  for (const pane of lighting.panes) {
    // Diffuse glazing transmits a fraction of the brightness of a bare bulb.
    const transmission=pane.lamp || pane.fixture || pane.porch ? 1 : lighting.fixture ? .32 : .58;
    const level=exteriorOnly && pane.indoor ? 0 : amount*transmission;
    pane.material.color.copy(pane.color).lerp(pane.warm, level * 0.65);
    pane.material.emissive.copy(pane.warm);
    pane.material.emissiveIntensity = level * (pane.lamp ? 1.5 : pane.fixture ? 1.25 : .85);
  }
  return true;
}

// Only emitting buildings compete for the fixed pool of nearby light sources.
export function selectBuildingLights(nodes, buildings, target, limit=8, preview=false) {
  const active=[];
  for(const [id,{root,houseLighting:lights}] of buildings){
    const node=nodes[id];
    if(!node || !lights?.sources.length || !root.visible || !lights.amount ||
       (!preview && (!node.enabled || !node.power)))continue;
    root.updateWorldMatrix(true,false);
    for(const source of lights.sources){
      if(lights.exteriorOnly && source.indoor)continue;
      source.worldPosition.copy(source.spill).applyMatrix4(root.matrixWorld);
      source.distance=source.worldPosition.distanceTo(target);
      active.push(source);
    }
  }
  return active.sort((a,b)=>a.distance-b.distance).slice(0,limit);
}
