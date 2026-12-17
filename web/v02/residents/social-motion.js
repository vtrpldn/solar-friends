import {MathUtils} from 'three';
import {plantFeet} from './stride.js';

// Individual pacing and gestures stay consistent between visits. The opening
// pose uses the same body anchor for the six outfits in the modelling tools.
const manner = {
  joana: {pace:0.88, reach:0.82, lead:0},
  davi: {pace:0.91, reach:0.95, lead:1},
  marina: {pace:1, reach:1.08, lead:0},
  rafael: {pace:1.09, reach:0.88, lead:1},
  teresa: {pace:0.94, reach:1.01, lead:0},
  miguel: {pace:0.86, reach:1.14, lead:1},
  camila: {pace:1.12, reach:0.94, lead:0},
  antonio: {pace:0.83, reach:1.07, lead:1},
  yara: {pace:0.9, reach:0.87, lead:0},
  gabriel: {pace:1.14, reach:1, lead:1},
  helena: {pace:0.96, reach:1.13, lead:0},
  pedro: {pace:1.06, reach:0.93, lead:1},
  rosa: {pace:1.1, reach:1.06, lead:0},
  mateus: {pace:0.95, reach:0.86, lead:1},
  beatriz: {pace:1.02, reach:0.99, lead:0},
  resident: {pace:1,    reach:1,    lead:0},
  iara:     {pace:.94,  reach:.92,  lead:1},
  bento:    {pace:.85,  reach:.73,  lead:0},
  luz:      {pace:1.09, reach:1.14, lead:0},
  caua:     {pace:1.04, reach:1.02, lead:1},
  nina:     {pace:.98,  reach:.89,  lead:0},
};

// Smooth endpoints let the hands rest between phrases. The first and last
// pose of every repeated gesture agree, including the velocity at the seam.
const {euclideanModulo:cycle,smoothstep:ease}=MathUtils;
const hold=(t,start,up,down,end)=>ease(t,start,up)-ease(t,down,end);

function glance(t) {
  const phase=cycle(t,10);
  return hold(phase,.38,.95,2.15,2.92)-.76*hold(phase,5.18,5.92,7.6,8.1);
}

function idle(rig,t,tilt,sway) {
  const {root,hips,head,arms}=rig;
  const looking=glance(t);
  hips.rotation.y=.064*glance(t-.26);
  head.rotation.z=tilt+.026*sway;
  head.rotation.y=.24*looking+.034*Math.sin(.91*t+tilt*18);
  head.rotation.x+=.05*looking;
  for(let i=0;i<2;i++) {
    const {shoulder,elbow}=arms[i], side=i?1:-1;
    if((root.name==='luz' && i===1) || (root.name==='iara' && i===0)) {
      // One hand on the hip, elbow out. Let the free arm balance the shift.
      shoulder.rotation.set(.12,0,side*(.68+.024*sway));
      elbow.rotation.set(-.45,0,-side*(1.68+.042*sway));
    } else if(root.name==='bento') {
      shoulder.rotation.set(-.27+.04*sway,0,side*.24);
      elbow.rotation.x=-.59-.06*sway;
    } else {
      shoulder.rotation.z+=tilt*.42;
      shoulder.rotation.x+=side*tilt;
      elbow.rotation.x-=side*tilt*1.45;
    }
  }
}

function speak({hips,head,arms},time,style) {
  // One speaker has 3.5 s. Open a hand to introduce the point, accent
  // two words, bring in the other hand, then settle before handing over.
  const t=cycle(time,3.5), hand=style.lead, side=hand?1:-1;
  const open=hold(t,.08,.66,1.42,2.24);
  const stress=hold(t,.55,.79,.81,1.13)+.72*hold(t,1.12,1.36,1.39,1.73);
  const reply=hold(t,1.68,2.24,2.56,3.24);
  const lead=arms[hand], other=arms[1-hand];
  hips.rotation.y+=side*(open-reply)*.104;
  hips.rotation.x+=.06*stress+.045*reply;
  head.rotation.y-=hips.rotation.y*.8;
  head.rotation.x+=.068*stress-.066*reply;
  lead.shoulder.rotation.x-=style.reach*(.83*open+.23*stress);
  lead.shoulder.rotation.z+=side*style.reach*(.32*open-.13*stress);
  lead.shoulder.rotation.y-=side*.28*open;
  lead.elbow.rotation.x-=1.08*open-.21*stress;
  other.shoulder.rotation.x-=style.reach*(.18*open+.69*reply);
  other.shoulder.rotation.z-=side*.26*reply;
  other.elbow.rotation.x-=.41*open+.85*reply;
}

function greet({hips,head,arms},time,style) {
  const t=cycle(time,2.4), hand=style.lead, side=hand?1:-1;
  const raise=hold(t,.012,.56,1.09,1.595);
  const wave=Math.sin((t-.5)*13.7)*style.reach*raise;
  const {shoulder,elbow}=arms[hand];
  // The elbow moves first and the hand follows it through two small arcs.
  shoulder.rotation.z+=side*(1.81*raise+.09*wave);
  shoulder.rotation.x+=.19*raise;
  elbow.rotation.z=side*(.94*hold(t,.26,.66,1.13,1.57)+.36*wave);
  elbow.rotation.x-=.22*raise;
  hips.rotation.y-=side*.13*raise;
  head.rotation.y+=side*.12*raise;
  head.rotation.z-=side*.093*raise;
  head.rotation.x+=.10*hold(t,.24,.46,.51,.84);
}

function laugh({hips,head,arms},time,reach) {
  const t=cycle(time,2.45);
  const release=hold(t,0,.32,.5,1.02);
  const fold=hold(t,.41,.82,1.36,1.99);
  const bounce=fold*(.5+.5*Math.cos(16*(t-.8)));
  hips.rotation.x+=.16*fold-.095*release+.054*bounce;
  hips.position.y-=.014*fold+.014*bounce;
  head.rotation.x+=-.19*release-.07*fold+.065*bounce;
  head.rotation.z+=.089*fold;
  arms[0].shoulder.rotation.x-=.44*release+.24*fold;
  arms[0].elbow.rotation.x-=.51*release+.33*fold;
  // Catch a breath with the other hand over the stomach.
  const catchBreath=hold(t,.07,.58,1.45,2.06);
  arms[1].shoulder.rotation.z=0;
  reach(arms[1],-.14+.19*catchBreath,.16+.09*catchBreath,.29-.27*catchBreath);
}

function yawn({hips,head,arms},time,reach) {
  const t=cycle(time,4.1);
  const cover=hold(t,0,.76,2.01,2.84), inhale=hold(t,.55,1.39,1.68,2.47);
  const release=hold(t,2.11,2.52,2.59,2.99);
  hips.rotation.x+=-.064*inhale+.08*release;
  head.rotation.x+=-.19*inhale+.074*release;
  head.rotation.z-=.055*cover;
  // Arc the palm outside the chest before bringing it up to the mouth.
  arms[1].shoulder.rotation.z=0;
  reach(arms[1],-.148+.65*cover+.037*inhale,.15+.095*cover+.45*cover*(1-cover),.29-.247*cover);
  arms[0].shoulder.rotation.x+=.15*inhale;
  arms[0].shoulder.rotation.z-=.2*inhale;
}

function exercise({hips,head,arms},action,time) {
  if(action==='neck-stretch') {
    const t=cycle(time,7);
    const left=hold(t,.22,1.18,2.22,3.27), right=hold(t,3.55,4.62,5.85,6.84);
    head.rotation.z+=.34*(left-right);
    head.rotation.x+=.11*(left+right);
    head.rotation.y-=.12*(left-right);
    hips.rotation.z-=.041*(left-right);
    return;
  }
  if(action==='shoulder-roll') {
    const t=time*2.65;
    hips.rotation.x+=.047*Math.sin(t);
    head.rotation.x-=.04*Math.sin(t);
    for(let i=0;i<2;i++) {
      const {shoulder,elbow}=arms[i], side=i?1:-1, phase=t+i*.29;
      shoulder.rotation.x+=.3*Math.cos(phase);
      shoulder.rotation.z+=side*(.19+.15*Math.sin(phase));
      elbow.rotation.x-=.25+.18*Math.cos(phase-.55);
    }
    return;
  }
  const t=cycle(time,7.4);
  const lift=hold(t,.22,1.82,5.45,6.97);
  const lean=hold(t,1.81,2.56,2.94,3.66)-hold(t,3.71,4.46,4.86,5.51);
  hips.rotation.z+=.139*lean;
  hips.rotation.x-=.058*lift;
  head.rotation.z-=.095*lean;
  head.rotation.x-=.16*lift;
  for(let i=0;i<2;i++) {
    const {shoulder,elbow}=arms[i], side=i?1:-1;
    shoulder.rotation.z+=side*2.56*lift+.09*lean;
    shoulder.rotation.x-=.29*lift;
    elbow.rotation.x-=.26*Math.sin(lift*Math.PI);
  }
}

function clap({hips,head,arms},time,reach) {
  const t=cycle(time,2.36);
  const meet=hold(t,.14,.46,.51,.83)+hold(t,.83,1.11,1.15,1.55);
  const dip=hold(t,.03,.29,.36,.68)+hold(t,.73,.95,1.03,1.4);
  hips.position.y-=.033*dip;
  hips.rotation.x+=.077*dip;
  head.rotation.x-=.071*meet;
  head.rotation.y+=.18*hold(t,1.5,1.88,1.99,2.36);
  for(let i=0;i<2;i++) {
    arms[i].shoulder.rotation.z=0;
    reach(arms[i],.14+.13*meet,.32+.065*meet,(i?1:-1)*(.36-.3*meet));
  }
}

function bench({hips,head,legs,arms},t,reach,tilt) {
  // Keep the seat, knees and soles still while looking towards a neighbour.
  const turn=glance(t), lean=.099+.053*Math.sin(t*1.48);
  hips.position.y=.642;
  hips.rotation.x=lean;
  head.rotation.set(.21-lean-.13*Math.abs(turn),.37*turn,tilt*.63);
  for(let i=0;i<2;i++) {
    const {hip,knee}=legs[i];
    const shin=i ? .09 : -.05;
    const thigh=Math.acos((.642-.065-.455*Math.cos(shin)-.055*Math.sin(shin))/.38);
    hip.rotation.x=-thigh-lean;
    knee.rotation.x=thigh+shin;
    const raise=.062*turn*(i?1:-1);
    reach(arms[i],.116+Math.max(0,raise),.285+.03*turn,(i?1:-1)*.192);
  }
}

function onGround({hips,head,legs,arms},action,t,tilt,reach) {
  const fire=action==='fire-sit', relaxing=action==='ground-relax';
  const warmth=fire?hold(cycle(t,6.9),.23,1.74,4.91,6.5):0;
  const lean=(relaxing ? -.135 : .059)+.155*warmth+.02*Math.sin(t*1.43);
  hips.position.y=.16;
  hips.rotation.x=lean;
  head.rotation.set(.118-lean*.48,.29*glance(t),tilt*.5);
  for(let i=0;i<2;i++) {
    const {hip,knee,shoe}=legs[i], side=i?1:-1;
    // The bent leg props up one knee while the other leg extends. Turn
    // the toes up and let the heels sit on the grass as the torso leans.
    if(!shoe.geometry.boundingBox)shoe.geometry.computeBoundingBox();
    const toe=.825;
    const heel=.065*Math.cos(toe)-shoe.geometry.boundingBox.min.z*shoe.scale.z*Math.sin(toe);
    const lift=i ? (relaxing ? .67 : .43) : .105;
    const lower=Math.asin((hips.position.y+.38*Math.sin(lift)-heel)/Math.hypot(.455,.055))+Math.atan2(.055,.455);
    hip.rotateX(-lean).rotateY(side*.105).rotateX(-Math.PI/2-lift);
    knee.rotation.x=lift+lower;
    shoe.rotation.x=Math.PI/2-lower-toe;
    if(relaxing) {
      // Lean on one hand and drape the other over the raised knee.
      if(i)reach(arms[i],.333+.014*Math.sin(t),.362,.191);
      else {
        arms[i].shoulder.rotation.set(.84-lean,0,-.2);
        arms[i].elbow.rotation.x=-.29;
      }
    } else if(fire) {
      const drift=.024*Math.sin(1.72*t+i);
      reach(arms[i],.199+.107*warmth+drift,.268+.198*warmth,side*(.29-.091*warmth));
    }
  }
}

// Leave room for the two hat brims and Luz’s bun against the cloth.
const recline={resident:-.94,davi:-.94,iara:-.83,luz:-.92};
function hammock({root,hips,head,legs,arms},t,reach) {
  const breath=Math.sin(1.18*t);
  // Recline along the fabric's long axis. Roll the whole body onto its
  // back so the knees bend up and the hands can settle on the torso.
  hips.position.set(.15,.751+.005*breath,0);
  const pitch=recline[root.name] ?? -1.07;
  hips.rotateY(-Math.PI/2).rotateX(pitch+.01*breath);
  head.rotation.x=.27-.024*breath;
  head.rotation.z=.15*glance(t*.6);
  for(let i=0;i<2;i++) {
    legs[i].hip.rotation.x=(i ? -2.225 : -2.318)-pitch;
    legs[i].knee.rotation.x=i ? .29 : .49;
    legs[i].shoe.rotation.x=.27;
    reach(arms[i],.085+.066*i+.007*breath,.234,(i?1:-1)*.079);
  }
}

const upright=new Set([
  'idle','look','breathe','chat','listen','wave','laugh','yawn','play','neck-stretch','shoulder-roll','stretch',
]);

export function poseSocial(rig,action,time,reach,tilt) {
  const {hips,head,arms}=rig;
  const style=manner[rig.root.name] || manner.resident;
  const t=time*style.pace;
  switch(action) {
    case 'sit': return bench(rig,t,reach,tilt);
    case 'rest': return hammock(rig,t,reach);
    case 'fire-sit': case 'ground-read': case 'ground-relax': return onGround(rig,action,t,tilt,reach);
    default: if(!upright.has(action))return;
  }

  const breath=Math.sin(1.53*t)+.15*Math.sin(3.06*t);
  const sway=.69*Math.sin(.77*t)+.31*Math.sin(1.36*t);
  hips.position.set(.032*sway,.897+.002*breath,0);
  hips.rotation.set(.015-.012*breath,0,-.014*sway);
  head.rotation.set(.015*breath,.04*sway,tilt*.33);
  for(let i=0;i<2;i++) {
    const {shoulder,elbow}=arms[i], side=i?1:-1;
    shoulder.rotation.set(.094+.046*side*sway,0,side*(.128+.022*breath));
    elbow.rotation.x=-.329-.046*breath;
  }

  switch(action) {
    case 'idle': idle(rig,t,tilt,sway); break;
    case 'look':
      head.rotation.y+=.56*glance(t);
      hips.rotation.y+=.21*glance(t-.29);
      head.rotation.x+=.167*glance(t-.53);
      head.rotation.z+=.088*glance(t-.18);
      break;
    case 'breathe':
      hips.rotation.x-=.05*breath;
      head.rotation.x-=.093*breath;
      for(let i=0;i<2;i++) {
        arms[i].shoulder.rotation.z+=(i?1:-1)*(.205+.148*breath);
        arms[i].elbow.rotation.x-=.11*(1-breath);
      }
      break;
    case 'chat': speak(rig,time,style); break;
    case 'listen': {
      const tick=cycle(time,3.5);
      const nod=hold(tick,.48,.79,.84,1.21)+.49*hold(tick,1.16,1.4,1.43,1.76);
      hips.rotation.x+=.064*hold(tick,.17,.79,2.23,3.28);
      head.rotation.x+=.19*nod;
      head.rotation.z+=.11*hold(tick,1.67,2.21,2.79,3.37);
      break;
    }
    case 'wave': greet(rig,time,style); break;
    case 'laugh': laugh(rig,time,reach); break;
    case 'yawn': yawn(rig,time,reach); break;
    case 'play': clap(rig,t,reach); break;
    default: exercise(rig,action,t);
  }
  plantFeet(rig);
}
