import * as THREE from "three";
import {binding,HELD,keyLabel} from "./keyboard-shortcuts.js";
import {METRES_PER_CELL} from "../library/scale.js";
import {beginWalk,endWalk,walkBy,campLocation} from "./simulation.js";

// Keep the orbit camera intact, including its saved framing and zoom.
export function firstPerson({state, ground, reducedMotion, onExit}) {
  const camera=new THREE.PerspectiveCamera(69,1,.055,340);
  const canvas=document.getElementById("world"), hud=document.getElementById("walk-hud");
  const villageLabel=canvas.getAttribute("aria-label");
  const heading=hud.querySelector(".walk-heading"), home=hud.querySelector(".walk-home");
  const arrow=home.querySelector("svg"), distance=home.querySelector("span");
  for(const slot of hud.querySelectorAll("[data-walk-key]")){
    slot.textContent=keyLabel(slot.dataset.walkKey);
  }
  hud.querySelector(".look-keys").textContent=binding("pan").alt;
  const keys=new Set(), directions=["N","NE","E","SE","S","SW","W","NW"];
  const velocity=new THREE.Vector2();
  let resident=null, yaw=0, pitch=0, stride=0, dragging=null, camp, session, eyeHeight;
  const clampPitch=value=>THREE.MathUtils.clamp(value,-1.28,1.22);
  const clear=()=>{
    keys.clear();
    velocity.set(0,0);
    dragging=null;
  };

  function leave(reason="") {
    if(!resident)return;
    const r=resident;
    session.abort();
    clear();
    endWalk(r);
    resident=null;
    hud.hidden=true;
    canvas.setAttribute("aria-label",villageLabel);
    canvas.removeAttribute("aria-describedby");
    delete document.body.dataset.walking;
    onExit(r,reason);
  }

  function key(event) {
    if(event.type==="keydown" && (event.altKey || event.ctrlKey || event.metaKey))return;
    if(event.code===keyLabel("tab") || ((binding("activate").code.includes(event.code) ||
      binding("pause").code.includes(event.code)) && event.target.closest?.("#walk-hud button")))return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if(event.type==="keyup")keys.delete(event.code);
    else if(binding("back").code.includes(event.code))leave();
    else keys.add(event.code);
  }

  function enter(r) {
    const s=state();
    if(resident || !beginWalk(s,r))return false;
    resident=r;
    camp=campLocation(s) || s.stock;
    yaw=Math.atan2(camp.x-r.x,r.z-camp.z);
    pitch=-.09;
    stride=0;
    hud.querySelector("strong").textContent=r.name;
    hud.querySelector(".walk-jog").hidden=!!r.cargo;
    hud.hidden=false;
    canvas.setAttribute("aria-label","First person · "+r.name);
    canvas.setAttribute("aria-describedby",hud.id);
    document.body.dataset.walking="";
    canvas.focus({preventScroll:true});
    session=new AbortController();
    const listen=(target,name,handler)=>target.addEventListener(name,handler,{capture:true,signal:session.signal});
    listen(window,"keydown",key);
    listen(window,"keyup",key);
    listen(window,"blur",clear);
    listen(document,"visibilitychange",()=>{if(document.hidden)leave();});
    listen(canvas,"pointerdown",event=>{
      event.stopImmediatePropagation();
      if(event.button!==0)return;
      canvas.setPointerCapture(event.pointerId);
      dragging=event.pointerId;
    });
    listen(canvas,"pointermove",event=>{
      event.stopImmediatePropagation();
      if(event.pointerId!==dragging)return;
      yaw+=event.movementX*.004;
      pitch=clampPitch(pitch-event.movementY*.004);
    });
    listen(canvas,"lostpointercapture",()=>{dragging=null;});
    listen(canvas,"click",event=>event.stopImmediatePropagation());
    update(0);
    return true;
  }

  function update(dt) {
    if(!resident)return;
    const s=state(),r=resident;
    if(s.stage!=="playing" || r.sleepUntil || r.energy<5 || r.outsideWork || r.canoe || r.action==="town"){
      leave(r.name+" is returning to their routine.");
      return;
    }
    // Split the map's two panning clusters into walking and looking.
    const held=(direction,cluster=0)=>Number(keys.has(HELD[direction][cluster]));
    yaw+=(held("right",1)-held("left",1))*dt*1.85;
    pitch=clampPitch(pitch+(held("forward",1)-held("back",1))*dt*1.25);
    const right=held("right")-held("left"), forward=held("forward")-held("back");
    const fast=HELD.fast.some(code=>keys.has(code));
    const pace=(r.cargo ? 1.35 : fast ? 3.85 : 1.85)/Math.max(1,Math.hypot(right,forward));
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const smooth=1-Math.exp(-dt*15);
    velocity.x+=((right*cos+forward*sin)*pace-velocity.x)*smooth;
    velocity.y+=((right*sin-forward*cos)*pace-velocity.y)*smooth;
    const x=r.x,z=r.z;
    if(velocity.lengthSq()>.0004)walkBy(s,r,velocity.x*dt/METRES_PER_CELL,velocity.y*dt/METRES_PER_CELL);
    const metres=Math.hypot(x-r.x,z-r.z)*METRES_PER_CELL;
    stride+=metres*4.2;
    const point=ground(r);
    const bounce=reducedMotion() ? 0 : .018*Math.sin(2*stride)*Math.min(1,metres/Math.max(.001,dt));
    eyeHeight=dt ? THREE.MathUtils.lerp(eyeHeight,point.y+1.5,1-Math.exp(-dt*20)) : point.y+1.5;
    const aspect=innerWidth/innerHeight;
    const changed=camera.aspect!==aspect || camera.rotation.x!==pitch || camera.rotation.y!==-yaw ||
      camera.position.x!==point.x || camera.position.z!==point.z || Math.abs(camera.position.y-eyeHeight-bounce)>.00001;
    if(!changed && dt)return false;
    camera.position.set(point.x,eyeHeight+bounce,point.z);
    camera.rotation.set(pitch,-yaw,0,"YXZ");
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const bearing=THREE.MathUtils.euclideanModulo(Math.round(THREE.MathUtils.radToDeg(yaw)),360);
    const label=directions[Math.round(bearing/45)%8]+" · "+bearing+"°";
    if(heading.textContent!==label)heading.textContent=label;
    const dx=camp.x-r.x,dz=camp.z-r.z;
    const range=Math.round(Math.hypot(dx,dz)*METRES_PER_CELL);
    const text=range<2 ? "At camp" : "Camp · "+range+" m";
    if(distance.textContent!==text)distance.textContent=text;
    arrow.style.transform="rotate("+(Math.atan2(dx,-dz)-yaw)+"rad)";
    return true;
  }

  hud.querySelector("button").onclick=()=>leave();
  return {camera,enter,update,get resident(){return resident;}};
}
