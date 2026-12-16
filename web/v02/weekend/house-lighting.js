import * as THREE from "three";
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
    const {streetLamp,fixtureLamp,porchLamp,paperLantern}=mesh.material.userData;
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
      warm,brightness,paperLantern,width:Math.max(size.x,size.z),
      color: mesh.material.color.clone(),
      center,
      outward,
    });
  });
  // Keep the dynamic light over the entrance. Window projections on other
  // walls are independent of the camera and the nearest-light budget.
  const front=panes.find(p=>p.porch || p.lamp || p.fixture) ||
    panes.reduce((best,p)=>!best || p.center.z>best.center.z ? p : best,null);
  const spill=front?.center.clone();
  if(front?.fixture && panes.length>1){
    // One nearby light serves the floor under a group of lanterns.
    spill.set(0,0,0);
    for(const pane of panes)spill.add(pane.center);
    spill.divideScalar(panes.length);
    spill.y-=front.paperLantern ? .96 : .12;
  }else if(front?.lamp || front?.fixture)spill.y-=.35;
  else if(front){
    spill.addScaledVector(front.outward,.45);
    if(front.porch)spill.y-=.26;
  }
  return {panes,spill,lamp:!!front?.lamp,fixture:!!front?.fixture,porch:!!front?.porch,lanterns:!!front?.paperLantern};
}
export function updateHouseLighting(lighting, amount, porchOnly=false) {
  amount = Math.max(0, Math.min(1, amount));
  if(lighting.amount===amount && lighting.porchOnly===porchOnly)return;
  lighting.amount=amount;
  lighting.porchOnly=porchOnly;
  for (const pane of lighting.panes) {
    const level=porchOnly && !pane.porch ? 0 : amount;
    pane.material.color.copy(pane.color).lerp(pane.warm, level * 0.65);
    pane.material.emissive.copy(pane.warm);
    pane.material.emissiveIntensity = level * (pane.lamp ? 1.5 : pane.fixture ? 1.25 : .85);
  }
}

// Only emitting buildings compete for the fixed pool of nearby light sources.
export function selectBuildingLights(nodes, buildings, target, position, limit=8, preview=false) {
  const active=[];
  for(const [id,{root,houseLighting:lights}] of buildings){
    const node=nodes[id];
    if(!node || !lights?.panes.length || root?.visible===false ||
       (!preview && (!node.enabled || !node.power)))continue;
    const source=root ? root.localToWorld((lights.worldPosition??=new THREE.Vector3()).copy(lights.spill)) : position(node.x,node.z);
    lights.distance=source.distanceTo(target);
    active.push(node);
  }
  return active.sort((a,b)=>buildings.get(a.id).houseLighting.distance-buildings.get(b.id).houseLighting.distance).slice(0,limit);
}
