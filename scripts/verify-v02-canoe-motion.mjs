import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {village,addSite,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {launchCanoe,canoeTurn,canoePose} from '../web/v02/weekend/canoe.js';
import {pierRow} from '../web/v02/weekend/marine.js';
import {MOORING} from '../web/v02/weekend/sea-lane.js';
import {equipPier} from '../web/v02/weekend/marine-models.js';
import {animateResident,createResident} from '../web/v02/residents/rig.js';

// Exercise the real articulated rig and the hull at 60 Hz while the village
// advances at 10 Hz. The production and storage checks use a full workday.
for(const [id,recipe] of [['iara','tide_net'],['bento','line_fish']]){
  const {s}=village({seed:17,sandbox:true});
  applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
  const p=addSite(s,'fishing-pier',{x:16,z:pierRow(16,s.landSeed)});
  syncInfrastructure(s,PROJECTS);
  const r=s.people.find(r=>r.id===id);
  const op={id:1,recipe,site:p.id,work:0,phase:'process'};
  s.operations=[op];
  r.operation=op.id;
  const start=s.time=6*HOUR;
  r.needs={bladder:95,bowels:95};
  assert(launchCanoe(s,r,p,op));
  const root=new THREE.Group(),g=createResident(id),update=equipPier(root,p.id);
  const origin=new THREE.Vector3(0,.25,3);
  const previous=origin.clone(),rotation=new THREE.Quaternion();
  const oars=['port-oar','starboard-oar'].map(name=>root.getObjectByName(name));
  const boat=oars[0].parent;
  const stages=new Set();
  let fullStrokes=0,fullyCast=0;
  const catchFish=(_,person,dt,job)=>{job.work+=dt;if(job.work>=6)job.phase='return';};
  for(let frame=0;frame<60*90 && r.canoe;frame++){
    const time=start+frame/60;
    if(frame%6===0){
      s.time=time+.1;
      canoeTurn(s,r,.1,catchFish);
    }
    if(!r.canoe)break;
    const pose=canoePose(r.canoe,time);
    stages.add(pose.stage);
    update(s,time,1/60,{time});
    animateResident(g.rig,'idle',time,1/60);
    update.seatResident(g);
    assert(g.position.distanceTo(previous)<.06,pose.stage+' jumps in position');
    assert(g.quaternion.angleTo(rotation)<.10,pose.stage+' jumps in orientation');
    previous.copy(g.position);rotation.copy(g.quaternion);
    if(pose.seat===1){
      const relative=boat.worldToLocal(g.position.clone());
      assert(relative.distanceTo(new THREE.Vector3(0,0,-.04))<1e-6,'resident slips on the seat');
    }
    if(pose.rowing>.99){
      fullStrokes++;
      for(const [i,oar] of oars.entries()){
        const hand=g.rig.arms[i].elbow.localToWorld(new THREE.Vector3(0,-.25,0));
        const grip=oar.localToWorld(new THREE.Vector3(-.36,0,0));
        assert(hand.distanceTo(grip)<.002,'hand loses the oar');
      }
    }
    if(pose.cast===1)fullyCast++;
  }
  assert.deepEqual([...stages],['board','out','cast','fish','haul','turn','home','align','berth','land']);
  assert(fullStrokes>240 && fullyCast>300);
  assert(previous.distanceTo(origin)<.012 && !r.canoe && r.cargo);
  assert(Math.hypot(boat.position.x-MOORING.x,boat.position.z-MOORING.z)<.1);
}
console.log('PASS boarding, seated oar grips, casting, turning, reverse berthing and landing at 60 Hz');
