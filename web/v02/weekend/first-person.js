import * as THREE from "three";
import {binding,HELD,keyLabel} from "./keyboard-shortcuts.js";
import {METRES_PER_CELL} from "../library/scale.js";
import {ANIMAL_RATIONS} from "./animal-care.js";
import {fauna} from "./fauna.js";
import {needMeters} from "./resident-needs.js";
import {riverAccess} from "./river-layout.js";
import {residentProject} from "./project-ui.js";
import {projectLabel} from "./project-names.js";
import {walkTasks} from "./walk-tasks.js";
import {beginWalk,endWalk,walkBy,campLocation,carryingLoad,PROJECTS,footprint} from "./simulation.js";

// Keep the orbit camera intact, including its saved framing and zoom.
export function firstPerson({state, ground, mapPin, reducedMotion, onExit,paused,togglePause,urgent,showAlerts,wildlife,identify,profile,inspect}) {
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

  const picker=home.querySelector("select"), clock=hud.querySelector(".walk-clock");
  const speed=hud.querySelector(".walk-speed"), jog=hud.querySelector(".walk-jog");
  const speeds=Object.values(binding("speed").values);
  // Each walk starts at a stroll, whatever speed the village was watched at.
  let pace=1;
  const setPace=value=>{pace=value;refreshAt=0;};
  speed.onclick=()=>{setPace(speeds[(speeds.indexOf(pace)+1)%speeds.length]);canvas.focus();};
  const tasks=walkTasks(hud,{paused,refocus:()=>canvas.focus(),onChange(){
    if(!resident)return;
    // Point the compass at the job while there is one, then back where the player had it.
    const [name,,id]=destinations[picker.selectedIndex]||[];
    if(tasks.working && name!=="Work")before=id??name;
    landmarks(state(),resident,tasks.working?"Work":name==="Work"?before:id??name);
    refreshAt=0;
  }});
  let before;
  const bell=hud.querySelector(".walk-alert"), care=hud.querySelector(".walk-care");
  const meters=hud.querySelector(".walk-needs"), actions=hud.querySelector(".walk-actions");
  let destinations=[], sites=[], refreshAt=0, lastActions="";
  const point=p=>{
    const [w,d]=footprint(p);
    return {x:p.x+(w-1)/2,z:p.z+(d-1)/2};
  };
  let projectList, relocating;
  function landmarks(s,r,selection){
    projectList=s.projects;
    sites=s.projects.filter(p=>!p.felled && !p.natural && p.key!=="road" && PROJECTS[p.key].kind!=="wild-tree");
    relocating=sites.filter(p=>p.removal?.mode==="move");
    const house=sites.find(p=>p.id===r.home);
    const square=sites.find(p=>p.key==="square");
    const job=residentProject(s,r);
    destinations=[["Camp",camp],["Commons",square?point(square):s.stock],["River",riverAccess(s.landSeed)]];
    if(house)destinations.push(["Home",point(house)]);
    if(job || tasks.working)destinations.push(["Work",job?point(job):r]);
    const options=sites.map(p=>[projectLabel(p,PROJECTS,s),point(p),p.id]).sort(([a],[b])=>a.localeCompare(b));
    destinations.push(["Map pin",mapPin()],...options);
    picker.replaceChildren(...destinations.map(([name],i)=>new Option(name,i)));
    const index=destinations.findIndex(([name,,id])=>(id??name)===selection);
    picker.selectedIndex=index>=0?index:square?1:0;
  }
  // A job in hand moves its own destination: from the shelf to the site and back.
  const bound=()=>{
    const [name,place]=destinations[picker.selectedIndex];
    return name==="Work" && tasks.goal || place;
  };
  picker.onchange=()=>{refreshAt=0;canvas.focus();};
  const pause=()=>{togglePause();refreshAt=0;canvas.focus();};
  clock.onclick=pause;
  bell.onclick=()=>{leave();showAlerts();};
  care.onclick=()=>{leave();if(paused())togglePause();};
  function instruments(s,r){
    // Demolition replaces the project list. Relocation moves a site in place.
    if(projectList!==s.projects || relocating.some(p=>!p.removal)){
      const [name,,id]=destinations[picker.selectedIndex];
      landmarks(s,r,id??name);
      refreshAt=0;
    }
    const now=performance.now();
    if(now<refreshAt)return;
    refreshAt=now+200;
    const goal=bound();
    const dx=goal.x-r.x,dz=goal.z-r.z;
    const range=Math.round(Math.hypot(dx,dz)*METRES_PER_CELL);
    distance.textContent=range<2?"Here":range+" m";
    arrow.style.visibility=range<2?"hidden":"";
    const time=Math.floor(540+s.time*.45)%1440;
    clock.textContent=String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0")+(paused()?" · Paused · Resume":" · "+pace+"× · Pause");
    const issues=urgent();
    bell.hidden=!issues.length;
    if(issues.length)bell.textContent=issues.length+" urgent · "+issues[0].title;
    const values=needMeters(r);
    const low=values.slice(3).sort((a,b)=>a[1]-b[1])[0];
    const shown=values.slice(0,3);
    if(low[1]<35)shown.push(low);
    care.hidden=!shown.some(([,v])=>v<25);
    const labels=shown.map(([name,v])=>'<span class="'+(v<25?'low':'')+'">'+name+' '+Math.round(v)+'%</span>');
    if(carryingLoad(r))labels.push('<span>Carrying supplies</span>');
    if(meters.innerHTML!==labels.join(""))meters.innerHTML=labels.join("");
    // Use the closest edge of a footprint so large fields work from the gate.
    let nearest=null, best=2.7;
    for(const p of sites){
      const [w,d]=footprint(p);
      const gap=Math.hypot(Math.max(0,p.x-.5-r.x,r.x-p.x-w+.5),Math.max(0,p.z-.5-r.z,r.z-p.z-d+.5));
      if(gap<best){best=gap;nearest=p;}
    }
    const dist=p=>Math.hypot(r.x-p.x,r.z-p.z);
    const friend=s.people.filter(p=>p!==r && !p.tentPhase && !p.canoe && p.action!=="town" && !p.outsideWork &&
      !(p.needTask?.private && p.needTask.elapsed>0) && dist(p)<2.5).sort((a,b)=>dist(a)-dist(b))[0];
    jog.hidden=carryingLoad(r);
    tasks.update(friend);
    const species=wildlife().nearby(camera.position);
    const signature=[nearest?.id,friend?.id,species].join("/");
    if(lastActions===signature)return;
    lastActions=signature;
    actions.replaceChildren();
    const add=(label,fn)=>{
      const button=document.createElement("button");
      button.textContent=label;
      button.onclick=()=>{leave();fn();};
      actions.append(button);
    };
    if(species)add("Journal · "+fauna[species].name,()=>identify(species));
    if(friend)add("View "+friend.name,()=>profile(friend.id));
    if(nearest)add((ANIMAL_RATIONS[PROJECTS[nearest.key].kind]?"Animal care · ":"Inspect · ")+projectLabel(nearest,PROJECTS,s),()=>inspect(nearest));
  }

  function leave(reason="") {
    if(!resident)return;
    const r=resident;
    session.abort();
    clear();
    endWalk(r);
    tasks.end();
    resident=null;
    hud.hidden=true;
    canvas.setAttribute("aria-label",villageLabel);
    canvas.removeAttribute("aria-describedby");
    delete document.body.dataset.walking;
    onExit(r,reason);
  }

  function key(event) {
    if(event.type==="keydown" && (event.altKey || event.ctrlKey || event.metaKey))return;
    if(event.target===picker && !binding("back").code.includes(event.code)){
      event.stopImmediatePropagation();
      return;
    }
    if(event.code===keyLabel("tab") || ((binding("activate").code.includes(event.code) ||
      binding("pause").code.includes(event.code)) && event.target.closest?.("#walk-hud button")))return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if(event.type==="keyup")keys.delete(event.code);
    else if(binding("back").code.includes(event.code))leave();
    else if(binding("pause").code.includes(event.code)){if(!event.repeat)pause();}
    else if(event.code in binding("speed").values)setPace(binding("speed").values[event.code]);
    else if(binding("walk-act").walk.includes(event.code)){if(!event.repeat)tasks.press();}
    else keys.add(event.code);
  }

  function enter(r) {
    const s=state();
    if(resident || !beginWalk(s,r))return false;
    resident=r;
    lastActions='';refreshAt=0;
    camp=campLocation(s) || s.stock;
    tasks.begin(s,r);
    setPace(1);
    landmarks(s,r,tasks.working?"Work":undefined);
    yaw=Math.atan2(camp.x-r.x,r.z-camp.z);
    pitch=-.09;
    stride=0;
    hud.querySelector("strong").textContent=r.name;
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
    listen(picker,"focus",clear);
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
    // Turn to a friend as they come over. Once the talk begins the player may look around.
    const company=tasks.company;
    if(company && dragging===null && !(r.needTask?.elapsed>1)){
      const turn=Math.atan2(company.x-r.x,r.z-company.z)-yaw;
      yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*5));
    }
    pitch=clampPitch(pitch+(held("forward",1)-held("back",1))*dt*1.25);
    const right=held("right")-held("left"), forward=held("forward")-held("back");
    const fast=HELD.fast.some(code=>keys.has(code));
    const pace=(carryingLoad(r) ? 1.35 : fast ? 3.85 : 1.85)/Math.max(1,Math.hypot(right,forward));
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const smooth=1-Math.exp(-dt*15);
    velocity.x+=((right*cos+forward*sin)*pace-velocity.x)*smooth;
    velocity.y+=((right*sin-forward*cos)*pace-velocity.y)*smooth;
    const x=r.x,z=r.z;
    if(velocity.lengthSq()>.0004)walkBy(s,r,velocity.x*dt/METRES_PER_CELL,velocity.y*dt/METRES_PER_CELL,!paused(),fast);
    const metres=Math.hypot(x-r.x,z-r.z)*METRES_PER_CELL;
    stride+=metres*4.2;
    const point=ground(r);
    const bounce=reducedMotion() ? 0 : .018*Math.sin(2*stride)*Math.min(1,metres/Math.max(.001,dt));
    eyeHeight=dt ? THREE.MathUtils.lerp(eyeHeight,point.y+1.5,1-Math.exp(-dt*20)) : point.y+1.5;
    const aspect=innerWidth/innerHeight;
    const changed=camera.aspect!==aspect || camera.rotation.x!==pitch || camera.rotation.y!==-yaw ||
      camera.position.x!==point.x || camera.position.z!==point.z || Math.abs(camera.position.y-eyeHeight-bounce)>.00001;
    if(changed || !dt)camera.position.set(point.x,eyeHeight+bounce,point.z);
    instruments(s,r);
    const goal=bound();
    arrow.style.transform="rotate("+(Math.atan2(goal.x-r.x,r.z-goal.z)-yaw)+"rad)";
    if(!changed && dt)return false;
    camera.rotation.set(pitch,-yaw,0,"YXZ");
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    const bearing=THREE.MathUtils.euclideanModulo(Math.round(THREE.MathUtils.radToDeg(yaw)),360);
    const label=directions[Math.round(bearing/45)%8]+" · "+bearing+"°";
    if(heading.textContent!==label)heading.textContent=label;

    return true;
  }

  hud.querySelector(".walk-exit").onclick=()=>leave();
  return {camera,enter,update,get resident(){return resident;},get pace(){return pace;}};
}
