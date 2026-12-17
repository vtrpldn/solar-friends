import * as THREE from 'three';
import {plantFeet} from '../residents/stride.js';
import {cargoGrip} from '../residents/work-motion.js';
import {applyMatteFinish} from './painted-village.js';

const {lerp, smoothstep, clamp} = THREE.MathUtils;
const down = new THREE.Vector3(0,-1,0);
const grip = .36, blade = 1.132;
const mounts = new WeakMap();

// One continuous carved spar, from the handgrip to the broad painted tip.
// Bands share their ring of vertices, so the blade can feather as one piece.
function oarGeometry() {
  const wood = '#cf8d44', bark = '#854733', red = '#db5026', cream = '#ffe3a1', iron = '#213055';
  const stations = [
    [-.43,0,0],[-.428,.035,.035,bark],[-.312,.035,.035,bark],
    [-.284,.026,.026,wood],[-.068,.028,.028,wood],[.068,.028,.028,iron],
    [.787,.023,.023,wood],[.978,.088,.023,red],[1.167,.093,.02,red],
    [1.241,.089,.019,cream],[1.33,.074,.017,red],[1.357,.048,.014,red],[1.361,0,0,red],
  ];
  const points = [], colors = [];
  const point = ([x,y,z], j) => [x,y*Math.cos(j*Math.PI/3),z*Math.sin(j*Math.PI/3)];
  for (let i=1; i<stations.length; i++) {
    const color = new THREE.Color(stations[i][3]);
    for (let j=0; j<6; j++) {
      const a = point(stations[i-1],j), b = point(stations[i],j);
      const c = point(stations[i-1],j+1), d = point(stations[i],j+1);
      if (i>1) points.push(...a,...c,...b);
      if (i<stations.length-1) points.push(...b,...c,...d);
    }
    while (colors.length<points.length) colors.push(color.r,color.g,color.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

function rigBoat(boat) {
  const wood = new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true});
  applyMatteFinish(wood);
  const iron = new THREE.MeshStandardMaterial({color:'#273451',roughness:.94});
  const oars = [-1,1].map(side => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(.031,.023,.20,7),iron);
    pin.position.set(side*.655,.386,.276);
    const oar = new THREE.Mesh(oarGeometry(),wood);
    oar.name = side<0 ? 'port-oar' : 'starboard-oar';
    for (const part of [pin,oar]) {
      part.userData.ownedMaterial = true;
      part.castShadow = part.receiveShadow = true;
      boat.add(part);
    }
    return oar;
  });
  const rig = {oars,left:new THREE.Vector3(),right:new THREE.Vector3()};
  mounts.set(boat,rig);
  return rig;
}

// A quicker drive under load followed by a longer recovery. Use the
// same changing phase for the blade, ripples and torso.
const strokePhase = stroke => stroke-.14*Math.cos(stroke);

// Facing the bow, the rower pushes both handles away while the blades
// sweep aft. Lift them clear and feather the broad faces on the return.
// Lift the stowed oars over the rails before swinging them into the pins.
function oarPoint(side,stroke,rowing,radius,out,oar) {
  const swing = smoothstep(rowing,.28,.87), dip = smoothstep(rowing,.66,1);
  stroke = strokePhase(stroke);
  const drive = Math.sin(stroke);
  const tilt = -Math.asin(dip*(.135+.066*drive)/grip);
  const yaw = lerp(-Math.PI/2,Math.asin(.164*Math.cos(stroke)/(grip*Math.cos(tilt))),swing);
  // Clear the knees on the way from the stowed shaft to the pin.
  const arc = Math.sin(Math.PI*swing);
  const lift = .165*smoothstep(rowing,.17,.43)+.125*arc;
  out.set(side*(lerp(.405,.655,swing)+.079*arc),.313+lift,lerp(-.06,.276,swing));
  if (oar) {
    oar.position.copy(out);
    const feather = 1-dip*smoothstep(drive,-.88,.12);
    oar.rotation.set(side*feather*Math.PI/2,side>0?-yaw:Math.PI+yaw,tilt,'YZX');
  }
  out.x += radius*side*Math.cos(tilt)*Math.cos(yaw);
  out.y += radius*Math.sin(tilt);
  out.z += radius*Math.cos(tilt)*Math.sin(yaw);
  return out;
}

// Surface effects sample the same rigid transform as the hands and blades.
export function canoeBlade(side,stroke,rowing,out=new THREE.Vector3()) {
  return oarPoint(side,stroke,rowing,blade,out);
}

const direction = new THREE.Vector3(), elbowAim = new THREE.Vector3();
const rotation = new THREE.Quaternion(), inverse = new THREE.Quaternion();
// Solve in hip space: a .26 m upper arm and .25 m forearm meet at the
// elbow, which bends out beside the ribs on the close part of the stroke.
function reach({shoulder,elbow},side,target,weight) {
  direction.subVectors(target,shoulder.position);
  const d = clamp(direction.length(),.011,.50999);
  direction.normalize();
  const along = (.26**2-.25**2+d*d)/(2*d);
  elbowAim.set(.61*side,-.86,-.42);
  elbowAim.addScaledVector(direction,-elbowAim.dot(direction)).normalize()
    .multiplyScalar(Math.sqrt(.26**2-along**2)).addScaledVector(direction,along);
  direction.multiplyScalar(d).sub(elbowAim).normalize();
  rotation.setFromUnitVectors(down,elbowAim.normalize());
  shoulder.quaternion.slerp(rotation,weight);
  inverse.copy(rotation).invert();
  rotation.setFromUnitVectors(down,direction).premultiply(inverse);
  elbow.quaternion.slerp(rotation,weight);
}

// The resident and canoe are siblings in separate scene layers. Keep
// a foot planted on the pier until the other can step over the gunwale.
// All coordinates below are in metres relative to the pier or the hull.
const feet = [new THREE.Vector3(),new THREE.Vector3()];
const inverseRoot = new THREE.Quaternion(), landing = new THREE.Vector3();
function deckStep(foot,t,start,end,x,z) {
  const travel = smoothstep(t,start,end);
  foot.x = lerp(foot.x,x,travel);
  foot.z = lerp(foot.z,z,travel);
  foot.y += .092*Math.sin(Math.PI*travel);
}

function footing(g,boat,t,seat) {
  const [left,right]=feet;
  if (seat===1) {
    // Seated on the middle thwart. Both soles rest against the floorboards
    // throughout each stroke, regardless of how far the shoulders turn.
    left.set(-.125,.126,.573);
    right.set(.125,.126,.573);
  } else {
    left.set(-.125,.315,3.055);
    right.set(.125,.315,3.055);
    deckStep(left,t,0,.11,.219,3.503);
    deckStep(right,t,.11,.212,.682,3.733);
    deckStep(left,t,.212,.297,.779,4.03);
    inverseRoot.copy(g.quaternion).invert();
    for (let i=0;i<2;i++) {
      const foot=feet[i];
      const over = i ? smoothstep(t,.297,.463) : smoothstep(t,.463,.67);
      // Lower the forward foot first, then settle the other one beside it.
      const forward = i ? smoothstep(seat,0,.68) : smoothstep(seat,.16,.94);
      const down = smoothstep(forward,.46,1);
      landing.set(lerp(i ? .058 : -.19, i ? .125 : -.125,forward),
        .343+.086*Math.sin(Math.PI*forward)-.217*down,lerp(-.04,.533,forward));
      landing.applyQuaternion(boat.quaternion).add(boat.position);
      foot.lerp(landing,over);
      foot.y += .274*Math.sin(Math.PI*over);
      foot.add(boat.parent.position).sub(g.position).applyQuaternion(inverseRoot);
    }
  }
  plantFeet(g.rig,feet);
}

const hipSpace = new THREE.Matrix4(), hand = new THREE.Vector3();
const handCenter = new THREE.Vector3(0,-.25,0);
// The caller first poses idle, then moves the actor root into the boat.
// The fully seated root is at (0,0,-.04), facing +Z. Returned vectors are
// the current palms in boat space, usable directly as tackle anchors.
export function poseCanoeResident(g,boat,pose={}) {
  const mount = mounts.get(boat) || rigBoat(boat);
  const {seat=0,boarding=seat,stroke=0,rowing=0,fishing=0,cast=0,net=false,time=0,bite=0} = pose;
  const row = g ? rowing : 0;
  oarPoint(-1,stroke,row,-grip,mount.left,mount.oars[0]);
  oarPoint(1,stroke,row,-grip,mount.right,mount.oars[1]);
  if (!g) return;
  const {hips,head,arms,cargo} = g.rig;
  const balance = Math.max(boarding,seat);
  const step = Math.sin(Math.PI*(pose.across ?? boarding))*(1-seat);
  const stride = Math.sin(boarding*Math.PI*2)*(1-seat);
  const hold = smoothstep(row,0,.17), drive = smoothstep(row,.31,.88);
  const windup = Math.sin(Math.PI*cast);
  const sway = Math.sin(time*2.26);
  const pull = strokePhase(stroke);
  const hauling = pose.stage==='haul' ? Math.sin(Math.PI*pose.u) : 0;
  const gather = pose.stage==='land' && pose.caught ? smoothstep(pose.u,.06,.36) : 0;
  const scan = (pose.stage==='turn' || pose.stage==='align') ? Math.sin(Math.PI*pose.u) : 0;
  // Lead with the shoulders just ahead of the handles. Keep the gaze
  // level on a stroke, check the approaching pier before stepping off.
  const lean = lerp(.075+.19*hold,.072-.193*Math.cos(pull+.13),drive)
    + .102*step + fishing*(.14*cast-.16*windup+.037*sway-.066*bite);
  hips.position.x *= 1-balance;
  hips.position.z *= 1-balance;
  const crouch = .054*boarding+.061*Math.sin(Math.PI*boarding)+.093*step+.083*step**4;
  hips.position.y = lerp(hips.position.y-crouch,.396,seat);
  hips.rotation.x = lerp(hips.rotation.x,lean,balance);
  hips.rotation.z = lerp(hips.rotation.z,.082*step-.02*drive*Math.sin(pull),balance);
  hips.rotation.y = lerp(hips.rotation.y,.047*scan+fishing*(net ? .10*sway : .095+.12*windup),balance);
  const gaze=.105-.75*lean+.145*fishing*cast+.082*bite+.17*step+.075*hauling;
  head.rotation.x = lerp(head.rotation.x,gaze,balance);
  head.rotation.y = lerp(head.rotation.y,.038*Math.sin(time*.84)+.27*scan-.105*fishing*cast,balance);
  head.rotation.z *= 1-.77*balance;
  footing(g,boat,pose.step??1,seat);

  // Gather the landed catch into the same crate and side grips used
  // on shore. Keep it in the resident's hands all the way off the boat.
  if (gather>0) {
    cargo.position.set(0,.14,.42);
    cargo.quaternion.copy(hips.quaternion).invert();
    cargo.scale.setScalar(smoothstep(gather,.26,.95));
    cargo.visible=cargo.scale.x>0;
  }

  boat.updateWorldMatrix(true,false);
  hips.updateWorldMatrix(true,false);
  hipSpace.copy(hips.matrixWorld).invert().multiply(boat.matrixWorld);
  for (let i=0; i<2; i++) {
    const side = i?1:-1, target = i ? mount.right : mount.left;
    // Reach out for balance, rest on the knees, then grip both handles.
    hand.set(side*.253,.654,.284);
    hand.lerp(target,hold);
    if (fishing) {
      // Gather net cord hand over hand, or raise and flick the rod while
      // the other hand stays near the reel.
      if (net) {
        const loop = time*2.26;
        const draw = .031+.056*hauling;
        target.set(side*(.177+.171*windup+.062*cast),
          .678+.192*windup+side*draw*Math.cos(loop),
          .296+.11*cast+side*draw*Math.sin(loop));
      } else if (i) {
        target.set(.205,.693+.262*windup+.054*cast+.019*sway,
          .258-.11*windup+.182*cast);
      } else {
        const reel = time*6.87;
        target.set(.048,.654+.112*windup+.042*hauling*Math.cos(reel),
          .249+.087*cast+.042*hauling*Math.sin(reel));
      }
      // A tug on the float lifts the wrists and draws the elbows back.
      target.y += .042*bite;
      target.z -= .034*bite;
      hand.lerp(target,fishing);
    }
    hand.applyMatrix4(hipSpace);
    // In transit, hands balance beside the person rather than reaching
    // straight at the boat from the pier.
    const sit = smoothstep(seat,.18,.92);
    hand.x = lerp(side*(.355+.305*step),hand.x,sit);
    hand.y = lerp(-.104+.208*step,hand.y,sit);
    hand.z = lerp(.188+stride*side*.119,hand.z,sit);
    if (gather>0) hand.lerp(cargoGrip(cargo,side,target),gather);
    reach(arms[i],side,hand,Math.max(balance,gather));
  }
  hipSpace.invert();
  for (let i=0; i<2; i++) {
    const {shoulder,elbow} = arms[i];
    (i?mount.right:mount.left).copy(handCenter)
      .applyQuaternion(elbow.quaternion).add(elbow.position)
      .applyQuaternion(shoulder.quaternion).add(shoulder.position)
      .applyMatrix4(hipSpace);
  }
  mount.gather=gather;
  return mount;
}
