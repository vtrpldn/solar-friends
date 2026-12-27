import {createCapybara,poseCapybara} from '../library/capybara.js';
import {ball,cream,eyes,finish,foot,ink,isSharedAnimalMaterial,joint,rod,sheet,sides,skin,tube} from '../library/animal-builder.js';
import * as THREE from 'three';

// One builder per species, in metres, nose towards +Z. The sizes in SCALE keep small animals
// large enough to notice in the field; larger ones stay near life size.
const pi=Math.PI,{abs,sin,cos,max,floor}=Math;
const SCALE={wolf:1.05,deer:1.05,anteater:1.05,armadillo:1.5,coati:1.2,cavy:1.55,sloth:1.35,howler:1.25,tamarin:2,
 otter:1.05,caiman:1,lizard:1.2,macaw:1.35,parakeet:1.35,toucan:1.5,jabiru:1.1,rhea:1.02,seriema:1.2,owl:1.75,
 hummer:1,nestbird:1.25,gull:1.15,sandpiper:1.6,fish:1.55,boto:1.05,frog:1,crab:1.1,bee:1,butterfly:1,dragonfly:1,firefly:1,ant:1};
// Strides a second, in radians. Short legs hurry to cover the same ground.
const RATE={wolf:5.2,deer:5.4,anteater:5.2,armadillo:11,coati:8.5,cavy:10,sloth:.8,howler:6,tamarin:8,lizard:8,
 jabiru:4.2,rhea:4.6,seriema:7,owl:9,sandpiper:15,crab:15,ant:18,frog:6};
const under=(top,belly,edge=-.3)=>({up})=>up<edge?belly:top;

// Jointed legs. The knee sits halfway, and a hind leg bends back again at the hock.
function legs(rig,{front,hind,top,back=top,r,shin=r*.6,coat,sock=coat,x=.09,toe,sole=ink,claws}){
 for(const s of sides)for(const rear of [false,true]){
  const z=rear?hind:front,h=rear?back:top,bend=(rear?.09:-.05)*h,px=s*x;
  const hip=joint(rig.body,px,h,z);
  tube(hip,[[h,z,r*(rear?1.1:.95),r*(rear?1.75:1.3),px],[h*.52,z+bend,shin*1.15,shin*1.3,px]],coat,6);
  const knee=joint(hip,px,h*.52,z+bend);
  tube(knee,rear?[[h*.54,z+bend,shin*1.15,shin*1.3,px],[h*.27,z-h*.07,shin*.85,shin,px],[.02,z,shin*.8,shin*.85,px]]:
   [[h*.54,z+bend,shin*1.1,shin*1.2,px],[.02,z,shin*.8,shin*.85,px]],sock,6);
  const [w,long]=toe||[shin*1.1,shin*2];
  foot(knee,sole,px,z,w,max(.018,shin*.8),w,long);
  if(claws)for(const k of [-1,0,1])rod(knee,claws,[px+k*w*.6,shin*.6,z+long*.8],[px+k*w*.7,.004,z+long+.035],.008,.002,3);
  rig.legs.push({hip,shin:knee,s,hind:rear,drop:h});
 }
}
// Sprawling legs of lizards and caimans swing around the shoulder instead of below it.
function sprawl(rig,{front,hind,y,x,reach,r,coat,claw=ink,ground=0}){
 for(const s of sides)for(const rear of [false,true]){
  const z=rear?hind:front,hip=joint(rig.body,s*x,y,z),k=rear?-1:1;
  const elbow=[s*(x+reach*.62),y-.004,z-k*reach*.22],paw=[s*(x+reach*.8),ground+r*.4,z+k*reach*.12];
  rod(hip,coat,[s*x*.7,y,z],elbow,r*1.25,r);
  rod(hip,coat,elbow,paw,r,r*.75);
  for(const j of [-1,0,1])rod(hip,claw,paw,[paw[0]+s*reach*.2+j*reach*.03,ground,paw[2]+reach*(.16+j*.13)],r*.42,.002,3);
  rig.legs.push({hip,s,hind:rear,sprawl:true});
 }
}
// A chain of joints that can sway. Radii run from the base to the tip.
function tail(rig,{y,z,length,radii,paint,pitch=0,curl=0,n=6}){
 const step=length/(radii.length-1);
 let parent=rig.body;
 for(let i=0;i<radii.length-1;i++){
  const part=joint(parent,0,y,z-i*step),[w,h=w]=[].concat(radii[i]),[tw,th=tw]=[].concat(radii[i+1]);
  tube(part,[[y,z-(i+1)*step,tw,th],[y,z-i*step+.004,w,h]],typeof paint==='function'?f=>paint({...f,part:i}):paint,n);
  rig.tail.push({part,pitch:i?curl:pitch});parent=part;
 }
 return parent;
}
// Outstretched wings: strips of feathers from the leading to the trailing edge. `shape` gives
// [x, front z, back z] at each step along the wing and `inkAt(step, strip)` its colour.
function wings(rig,{x=.05,y,z=0,shape,strips=[0,.45,1],inkAt,below,bow=.05}){
 for(const s of sides){
  const pivot=joint(rig.body,s*x,y,z);
  const at=(i,k)=>{
   const [out,lead,trail]=shape[i],u=out/shape.at(-1)[0];
   return [s*(x+out),y+bow*sin(u*pi*.8)*shape.at(-1)[0],z+lead+(trail-lead)*k];
  };
  for(let i=0;i<shape.length-1;i++)for(let j=0;j<strips.length-1;j++){
   const [a,b]=[strips[j],strips[j+1]],points=[at(i,a),at(i+1,a),at(i+1,b),at(i,b)];
   const top=inkAt(i,j),low=below?.(i,j)??top;
   skin(pivot,s,top,points,low);
  }
  rig.wings.push({pivot,s});
 }
}
// Wings folded along the flanks. Each ring of the pad is [y, z, height, distance from the spine].
function folded(rig,{y,z,x,pad,paint}){
 for(const s of sides){
  const pivot=joint(rig.body,s*x,y,z);
  tube(pivot,pad.map(([py,pz,h,px=x])=>[py,pz,.35*h,h,s*px]),paint,6);
  rig.wings.push({pivot,s,fold:true});
 }
}
function birdLegs(rig,{top,z=0,x,r,hex,toe=.05,thigh}){
 for(const s of sides){
  const px=s*x,hip=joint(rig.body,px,top,z),knee=top*.5,k=-top*.09;
  if(thigh)tube(hip,[[top+.02,z,r*2.6,r*3.4,px],[top*.72,z+k*.4,r*1.2,r*1.4,px]],thigh,6);
  rod(hip,hex,[px,top,z],[px,knee,z+k],r*1.15,r);
  const shin=joint(hip,px,knee,z+k);
  rod(shin,hex,[px,knee,z+k],[px,r*.8,z],r,r*.85);
  for(const a of [-.5,0,.5])rod(shin,hex,[px,r*.9,z],[px+sin(a)*toe,.003,z+cos(a)*toe],r*.7,.003,4);
  rod(shin,hex,[px,r*.9,z],[px,.003,z-toe*.45],r*.6,.003,4);
  rig.legs.push({hip,shin,s,bird:true,drop:top});
 }
}
function fanTail(g,{y,z,length,width,hexes,drop=0}){
 const n=hexes.length;
 for(let i=0;i<n;i++){
  const a=(i-(n-1)/2)/n,b=.5/n,x=k=>width*(a+k*b)*2;
  sheet(g,hexes[i],[[x(-1)*.35,y,z],[x(1)*.35,y,z],[x(1),y-drop,z-length*(1-abs(a)*.35)],[x(-1),y-drop,z-length*(1-abs(a)*.35)]]);
 }
}

const species={
 wolf(rig){
  const coat=0xb0612f,b=rig.body;
  rig.head=joint(b,0,.93,.36);
  tube(b,[[.85,-.48,.04,.055],[.87,-.41,.095,.12],[.875,-.27,.108,.135],[.885,-.08,.1,.12],[.86,.14,.13,.185],[.875,.29,.122,.185],[.94,.43,.08,.125]],
   ({up,z})=>up>.6&&z>.1?ink:up<-.6?0xcf9560:coat);
  tube(rig.head,[[.92,.34,.095,.13],[1.04,.47,.075,.1],[1.15,.55,.07,.085]],({up})=>up>.45?ink:up<-.5?cream:coat);
  tube(rig.head,[[1.15,.5,.06,.065],[1.18,.57,.085,.08],[1.165,.66,.065,.06],[1.135,.77,.034,.036],[1.125,.85,.024,.026]],
   ({up,ring})=>ring>1?(up<-.3?cream:0x54382b):up<-.4?cream:coat);
  ball(rig.head,ink,[0,1.137,.855],[.022]);
  eyes(rig.head,.062,1.19,.655,.017);
  for(const s of sides){
   skin(rig.head,s,cream,[[s*.025,1.24,.55],[s*.095,1.21,.57],[s*.125,1.33,.55],[s*.085,1.43,.52]]);
   sheet(rig.head,coat,[[s*.025,1.24,.55],[s*.085,1.43,.52],[s*.06,1.25,.5]]);
   sheet(rig.head,coat,[[s*.095,1.21,.57],[s*.125,1.33,.55],[s*.085,1.43,.52],[s*.06,1.25,.5]]);
  }
  legs(rig,{front:.29,hind:-.35,top:.84,r:.055,shin:.026,coat,sock:ink,x:.075,toe:[.032,.07]});
  tail(rig,{y:.9,z:-.45,length:.42,radii:[.035,.06,.068,.055,.012],pitch:-.85,curl:.1,paint:({part})=>part>1?cream:coat});
 },
 deer(rig){
  const coat=0xb27a48,b=rig.body;
  rig.head=joint(b,0,.72,.32);
  tube(b,[[.66,-.46,.045,.07],[.675,-.39,.11,.135],[.67,-.26,.13,.155],[.67,-.06,.125,.145],[.645,.14,.125,.175],[.665,.28,.1,.155],[.73,.4,.06,.09]],
   ({up,ring})=>up<-.55||ring===0?cream:coat);
  tube(rig.head,[[.7,.3,.08,.115],[.86,.43,.055,.075],[1,.51,.048,.06]],({up})=>up<-.6?cream:coat);
  tube(rig.head,[[1,.47,.045,.05],[1.035,.54,.062,.064],[1.01,.64,.042,.046],[.975,.735,.026,.028]],({up,ring})=>up<-.4?cream:ring>1?0x8a5c39:coat);
  ball(rig.head,ink,[0,.98,.735],[.022,.018,.014]);
  eyes(rig.head,.052,1.045,.59,.016);
  for(const s of sides){
   skin(rig.head,s,cream,[[s*.04,1.07,.5],[s*.1,1.075,.52],[s*.19,1.15,.49],[s*.12,1.15,.47]],coat);
   const at=(u,v,w)=>[s*u,v,w];
   rod(rig.head,0x7d5a3a,at(.028,1.085,.52),at(.065,1.19,.47),.012,.01);
   rod(rig.head,0x7d5a3a,at(.065,1.19,.47),at(.085,1.3,.43),.01,.003);
   rod(rig.head,0x9a7650,at(.05,1.15,.485),at(.065,1.22,.55),.008,.003);
   rod(rig.head,0x9a7650,at(.076,1.25,.45),at(.062,1.3,.5),.007,.003);
   sheet(b,cream,[[s*.02,.8,-.44],[s*.095,.75,-.44],[s*.1,.6,-.44],[s*.02,.55,-.47]]);
  }
  legs(rig,{front:.26,hind:-.34,top:.64,r:.048,shin:.02,coat,x:.075,toe:[.02,.034]});
  tail(rig,{y:.77,z:-.44,length:.11,radii:[.022,.034,.006],pitch:-.9,paint:({up})=>up>0?0x6f4a30:cream});
 },
 anteater(rig){
  const coat=0x7d7264,dark=0x332e2b,b=rig.body;
  rig.head=joint(b,0,.6,.44);
  const rings=[[.5,-.55,.05,.07],[.545,-.46,.13,.15],[.56,-.3,.155,.17],[.565,-.08,.15,.165],[.575,.14,.16,.19],[.59,.3,.145,.185],[.6,.42,.105,.14],[.6,.5,.075,.1]];
  tube(b,rings,({up})=>up<-.6?0x5d544b:coat,8);
  // A black stripe edged in white narrows from the throat to the middle of the back.
  const flank=(along,angle,s)=>{
   const z=Math.min(along,.48);
   const i=max(1,rings.findIndex(q=>q[1]>=z)),[p,q]=[rings[i-1],rings[i]],u=(z-p[1])/(q[1]-p[1]);
   const [y,,w,h]=p.map((v,k)=>v+(q[k]-v)*u);
   return [s*cos(angle)*w*1.06,y+sin(angle)*h*1.06,z];
  };
  for(const s of sides)for(let i=0;i<5;i++)for(const [hex,from,to] of [[0xeee3cc,-1.35,-1],[dark,-1,1],[0xeee3cc,1,1.35]]){
   const at=(k,edge)=>{const u=k/5;return flank(.33-.5*u**1.2+edge*.15*(1-.8*u),-.95+1.95*u,s);};
   skin(b,s,hex,[at(i,to),at(i,from),at(i+1,from),at(i+1,to)]);
  }
  tube(rig.head,[[.6,.42,.08,.11],[.59,.58,.06,.075],[.575,.68,.052,.06],[.51,.88,.031,.034],[.445,1.04,.019,.021]],
   ({ring,up})=>ring<1&&up<0?dark:ring>2?0x5d544b:coat);
  eyes(rig.head,.045,.585,.71,.012);
  for(const s of sides)ball(rig.head,0x5d544b,[s*.055,.64,.61],[.02,.026,.012]);
  legs(rig,{front:.3,hind:-.36,top:.5,r:.075,shin:.048,coat:0xcabfa8,sock:0xcabfa8,x:.1,toe:[.045,.075],sole:dark,claws:0xd9cbad});
  // The tail is a long skirt of coarse hair that hangs almost to the ground.
  const y=.42;
  let parent=b;
  const drops=[.09,.22,.235,.2,.05];
  for(let i=0;i<4;i++){
   const z=-.5-i*.2,part=joint(parent,0,y,z),last=z-.2;
   tube(part,[[y-drops[i+1]*.55,last,i>2?.012:.06,drops[i+1]],[y-drops[i]*.55,z+.03,.065,drops[i]]],({up})=>up>.5?0x5b5148:up<-.6?0x292522:0x3d3732,8);
   rig.tail.push({part,pitch:i?-.03:.06});parent=part;
  }
 },
 armadillo(rig){
  const plate=0xb08d62,seam=0x7a5b41,b=rig.body;
  rig.head=joint(b,0,.13,.17);
  // Six movable bands between the solid shoulder and rump shields.
  const rings=Array.from({length:15},(_,i)=>{
   const u=i/14,z=-.235+u*.44,d=sin(pi*Math.min(1,.07+u*.9));
   return [.105+.035*d,z,.03+.115*d+(i>3&&i<12&&i%2?.004:0),.025+.095*d+(i>3&&i<12&&i%2?.006:0)];
  });
  tube(b,rings,({up,ring})=>up<-.45?0xcda184:ring>2&&ring<12&&ring%2?seam:plate,10);
  tube(rig.head,[[.13,.16,.05,.04],[.142,.24,.058,.04],[.118,.32,.032,.028],[.09,.385,.013,.013]],({up,ring})=>up<-.1?0xcda184:ring?plate:seam);
  ball(rig.head,ink,[0,.09,.388],[.011]);
  eyes(rig.head,.043,.128,.285,.009);
  for(const s of sides)sheet(rig.head,0x9a7455,[[s*.03,.17,.2],[s*.055,.16,.205],[s*.07,.205,.195],[s*.045,.215,.19]]);
  legs(rig,{front:.12,hind:-.13,top:.1,r:.035,shin:.024,coat:0xcda184,x:.085,toe:[.022,.045],sole:0x8c6a4d,claws:cream});
  tail(rig,{y:.1,z:-.22,length:.22,radii:[.026,.019,.012,.004],pitch:-.25,curl:.06,paint:seam});
 },
 coati(rig){
  const coat=0x8c5636,dark=0x33241d,b=rig.body;
  rig.head=joint(b,0,.29,.21);
  tube(b,[[.25,-.27,.035,.045],[.27,-.21,.08,.095],[.285,-.02,.078,.09],[.275,.14,.075,.09],[.285,.24,.05,.068]],under(coat,0xcf9c68));
  tube(rig.head,[[.28,.19,.055,.07],[.32,.27,.05,.06]],under(coat,0xcf9c68));
  tube(rig.head,[[.325,.24,.045,.048],[.345,.31,.06,.056],[.33,.375,.038,.038],[.315,.46,.021,.022],[.33,.515,.017,.017]],
   ({up,ring})=>ring>1?(up<-.3?cream:dark):up<-.4?cream:coat);
  ball(rig.head,ink,[0,.333,.518],[.018]);
  eyes(rig.head,.044,.355,.355,.012,{ring:cream});
  for(const s of sides)ball(rig.head,dark,[s*.05,.392,.29],[.018,.021,.011]);
  legs(rig,{front:.15,hind:-.17,top:.26,r:.038,shin:.023,coat,sock:dark,x:.055,toe:[.022,.055],claws:0x514137});
  tail(rig,{y:.29,z:-.25,length:.52,radii:[.036,.036,.034,.031,.027,.022,.008],pitch:1.15,curl:.055,paint:({part})=>part%2?dark:coat});
 },
 cavy(rig){
  const coat=0x857866,b=rig.body;
  rig.head=joint(b,0,.13,.1);
  tube(b,[[.075,-.17,.035,.045],[.1,-.13,.078,.082],[.115,-.03,.082,.088],[.108,.07,.068,.075],[.12,.13,.045,.055]],({up,ring})=>up<-.45?0xd9c9a6:ring<2?0x8c7055:coat);
  tube(rig.head,[[.125,.09,.045,.05],[.145,.15,.05,.05],[.135,.205,.036,.038],[.12,.24,.022,.026]],under(coat,cream,-.5));
  ball(rig.head,0x5d463b,[0,.128,.242],[.012,.009,.008]);
  eyes(rig.head,.043,.157,.18,.012);
  for(const s of sides)ball(rig.head,0xa8866b,[s*.04,.195,.135],[.018,.02,.01]);
  legs(rig,{front:.07,hind:-.1,top:.085,back:.1,r:.03,shin:.017,coat,x:.05,toe:[.017,.04],sole:0x5d463b});
 },
 // Hangs below a branch: the feet are at the top, and the spine is underneath.
 sloth(rig){
  const coat=0x8f8068,b=rig.body,y=.56;
  tube(b,[[.2,-.27,.04,.05],[.19,-.2,.1,.1],[.17,-.03,.125,.12],[.185,.12,.105,.1],[.21,.21,.065,.07]],({up,x})=>up<-.75&&abs(x)<.06?0x6c7a4c:coat);
  rig.head=joint(b,0,.24,.2);
  tube(rig.head,[[.225,.18,.055,.06],[.26,.25,.05,.055]],coat);
  tube(rig.head,[[.29,.2,.05,.055],[.295,.27,.085,.082],[.29,.325,.072,.068],[.283,.36,.034,.034]],({ring})=>ring>1?0xe6d3ab:ring?0xa9997c:coat);
  ball(rig.head,ink,[0,.283,.37],[.017,.013,.012]);
  for(const s of sides)rod(rig.head,0x4b3a2f,[s*.032,.305,.35],[s*.07,.285,.318],.015,.01);
  eyes(rig.head,.04,.306,.355,.01);
  for(const s of sides)for(const hind of [false,true]){
   const z=hind?-.2:.13,to=hind?-.25:.25,x=s*.085,hip=joint(b,x,.22,z);
   const elbow=[s*.12,hind?.33:.36,z+(to-z)*.75];
   rod(hip,coat,[x,.2,z],elbow,.042,.034,6);
   rod(hip,coat,elbow,[s*.03,y-.045,to],.034,.026,6);
   for(const k of [-1,0,1])rod(hip,cream,[s*.03,y-.05,to+k*.016],[s*-.012,y+.032,to+k*.018],.009,.004,4);
   rig.legs.push({hip,s,hind,hang:true});
  }
  rig.branch=joint(rig.root);
  tube(rig.branch,[[y,-.62,.02,.02],[y+.004,-.2,.028,.028],[y-.004,.2,.03,.03],[y,.6,.022,.022]],0x7c6446,6);
 },
 howler(rig){
  const coat=0x5a3220,gold=0x8f5327,b=rig.body;
  rig.head=joint(b,0,.47,.2);
  tube(b,[[.34,-.27,.04,.05],[.36,-.21,.085,.095],[.4,-.03,.09,.1],[.43,.12,.115,.13],[.46,.21,.09,.11]],({up})=>up>.35?gold:coat);
  // A deep jaw and beard cover the enlarged throat bone behind the call.
  tube(rig.head,[[.45,.18,.09,.105],[.48,.27,.085,.1],[.45,.36,.045,.05]],coat);
  tube(rig.head,[[.51,.2,.06,.065],[.535,.28,.085,.085],[.525,.345,.06,.06],[.505,.39,.034,.034]],({ring,up})=>ring>1||ring&&up<.2?0x2f211c:coat);
  eyes(rig.head,.034,.54,.35,.011,{iris:0xb5763a});
  for(const s of sides)ball(rig.head,0x2f211c,[s*.083,.535,.27],[.012,.02,.016]);
  legs(rig,{front:.14,hind:-.18,top:.38,back:.33,r:.04,shin:.026,coat,x:.07,toe:[.024,.07],sole:0x2f211c});
  tail(rig,{y:.36,z:-.25,length:.62,radii:[.035,.034,.031,.028,.025,.021,.012],pitch:.45,curl:.42,paint:coat});
 },
 tamarin(rig){
  const coat=0xd18a2c,mane=0xdd9a36,face=0x6b4b3d,b=rig.body;
  rig.head=joint(b,0,.185,.075);
  tube(b,[[.15,-.115,.018,.022],[.158,-.085,.037,.042],[.165,.01,.036,.04],[.175,.075,.042,.05]],coat);
  // Long silky hair is swept back from the bare face.
  tube(rig.head,[[.165,.03,.04,.05],[.19,.07,.074,.082],[.2,.105,.064,.07],[.203,.122,.036,.042]],mane);
  tube(rig.head,[[.203,.115,.037,.042],[.2,.138,.03,.034],[.192,.158,.014,.016]],face);
  eyes(rig.head,.021,.212,.142,.0075,{iris:0x3a241b});
  legs(rig,{front:.055,hind:-.075,top:.15,r:.017,shin:.0105,coat,x:.027,toe:[.01,.034],sole:0xa9682a});
  tail(rig,{y:.158,z:-.108,length:.3,radii:[.014,.014,.0135,.013,.012,.005],pitch:-.35,curl:.17,paint:coat});
 },
 // The two swimmers are modelled around the waterline at y=0.
 otter(rig){
  const coat=0x5c3b2a,b=rig.body;
  rig.swim=true;
  tube(b,[[0,-.6,.055,.05],[.01,-.5,.12,.105],[.02,-.15,.135,.115],[.025,.18,.12,.105],[.04,.36,.09,.09]],coat);
  rig.head=joint(b,0,.05,.32);
  tube(rig.head,[[.03,.3,.09,.09],[.065,.44,.08,.08],[.085,.52,.075,.07]],({up})=>up<.1?0xe8d3a6:coat);
  tube(rig.head,[[.09,.48,.06,.06],[.105,.56,.086,.07],[.095,.65,.072,.055],[.08,.71,.045,.036]],({up,ring})=>up<-.45?0xe8d3a6:coat);
  ball(rig.head,ink,[0,.098,.715],[.026,.017,.014]);
  eyes(rig.head,.062,.14,.63,.013);
  for(const s of sides)ball(rig.head,coat,[s*.075,.155,.54],[.02,.02,.013]);
  sprawl(rig,{front:.2,hind:-.42,y:-.03,x:.09,reach:.16,r:.032,coat,claw:0x3f281d,ground:-.11});
  tail(rig,{y:.01,z:-.58,length:.62,radii:[[.055,.045],[.075,.03],[.08,.022],[.07,.018],[.045,.014],[.01,.008]],paint:coat});
 },
 caiman(rig){
  const coat=0x5c6445,dark=0x3f4733,pale=0xc9bd8b,b=rig.body;
  rig.swim=true;
  tube(b,[[-.01,-.52,.1,.075],[0,-.36,.17,.1],[.005,0,.2,.11],[0,.3,.17,.1],[.01,.46,.115,.085]],({up,ring})=>up<-.4?pale:ring%2?coat:dark,8);
  rig.head=joint(b,0,.02,.43);
  tube(rig.head,[[.02,.4,.115,.085],[.035,.53,.13,.075],[.025,.66,.1,.05],[.015,.84,.078,.036],[.015,.93,.05,.026]],({up})=>up<-.2?pale:coat);
  for(const s of sides){
   ball(rig.head,dark,[s*.062,.1,.56],[.033,.028,.045]);
   ball(rig.head,0xc7a13c,[s*.08,.112,.578],[.015]);
   ball(rig.head,ink,[s*.09,.113,.585],[.008]);
   ball(rig.head,dark,[s*.022,.045,.91],[.016,.012,.02]);
   // Two rows of bony plates run from the neck onto the tail.
   for(let i=0;i<8;i++){
    const z=.38-i*.115,y=.095+.012*sin(i);
    sheet(b,dark,[[s*.05,y-.02,z+.045],[s*.055,y+.045,z-.02],[s*.05,y-.02,z-.05]]);
   }
  }
  sprawl(rig,{front:.27,hind:-.34,y:-.03,x:.12,reach:.24,r:.04,coat,ground:-.11});
  const radii=[[.1,.08],[.082,.085],[.06,.085],[.042,.075],[.026,.055],[.005,.02]];
  tail(rig,{y:-.005,z:-.5,length:1.05,radii,paint:({up,part})=>up<-.5?pale:part%2?coat:dark});
  for(let i=0;i<5;i++){
   const z=-.5-i*.21,h=[].concat(radii[i])[1];
   rig.tail[i].part.rest=[0,-.005,z];
   for(const k of [.03,.13])sheet(rig.tail[i].part,dark,[[0,h*.8,z-k],[0,h+.05,z-k-.055],[0,h*.75,z-k-.08]]);
  }
 },
 lizard(rig){
  const black=0x33342f,pale=0xd9d2b4,b=rig.body;
  const band=({up,z,x})=>up<-.45?pale:sin(z*58)+(abs(x)>.045?.55*sin(z*131):0)>.42?pale:black;
  tube(b,[[.055,-.24,.035,.035],[.065,-.18,.06,.052],[.07,-.09,.078,.062],[.07,0,.08,.064],[.07,.09,.068,.058],[.08,.16,.048,.046],[.085,.2,.046,.044]],band);
  rig.head=joint(b,0,.085,.18);
  tube(rig.head,[[.085,.17,.046,.044],[.092,.245,.054,.045],[.088,.31,.037,.032],[.08,.37,.017,.016]],({up,ring})=>up<-.2?pale:ring===1&&up<.4?pale:0x4a4b42);
  eyes(rig.head,.041,.108,.285,.0085,{iris:0xb0602c});
  for(const s of sides)rod(rig.head,0xb23c4a,[0,.076,.36],[s*.014,.07,.43],.004,.002,3);
  sprawl(rig,{front:.12,hind:-.16,y:.06,x:.05,reach:.12,r:.02,coat:0x45463e});
  tail(rig,{y:.055,z:-.22,length:.66,radii:[.036,.03,.024,.018,.013,.008,.002],pitch:-.09,curl:.014,paint:({up,part})=>up<-.5?pale:part%2?pale:black});
 },
 macaw:rig=>parrot(rig,{coat:0xc73528,belly:0xc73528,crown:0xc73528,cheek:0xefe0c8,bill:0xe9dcc0,flights:0x2b5f9e,band:0xe3ad33,tailLength:.5,size:1,tails:[0xc73528,0x2b5f9e]}),
 parakeet:rig=>parrot(rig,{coat:0x6fa044,belly:0xd79a45,crown:0x8d8a5e,cheek:0x9a9468,bill:0xd8cfb8,flights:0x3c6f8a,band:0x7fae4e,tailLength:.2,size:.62,tails:[0x5b8f3f,0x4a7d66]}),
 toucan(rig){
  const black=0x262527,b=rig.body;
  tube(b,[[.1,-.11,.03,.03],[.15,-.07,.065,.062],[.225,-.01,.08,.075],[.3,.045,.062,.06],[.335,.06,.05,.05]],({up,ring})=>up<-.25&&ring>1?cream:ring<1?0xb53a2e:black);
  rig.head=joint(b,0,.33,.055);
  tube(rig.head,[[.32,.03,.052,.055],[.36,.075,.06,.058],[.365,.13,.044,.046]],({up})=>up<-.1?cream:black);
  // The bill is as long as the body, deep and slightly hooked.
  tube(rig.head,[[.36,.12,.03,.044],[.37,.21,.03,.046],[.355,.31,.024,.038],[.32,.375,.013,.018],[.3,.385,.003,.004]],({ring,up})=>ring>1?0x2c2322:up<-.5?0xe07a2b:0xeda338);
  eyes(rig.head,.049,.382,.1,.011,{ring:0x3f7ea8});
  folded(rig,{y:.27,z:.01,x:.07,pad:[[.1,-.15,.012,.03],[.16,-.09,.05,.06],[.23,-.03,.07,.074],[.29,.02,.03,.058]],paint:0x1f1f22});
  sheet(b,black,[[-.026,.13,-.1],[.026,.13,-.1],[.045,-.045,-.225],[-.045,-.045,-.225]]);
  birdLegs(rig,{top:.12,z:-.02,x:.035,r:.011,hex:0x6f8aa0,toe:.045});
 },
 jabiru(rig){
  const white=0xf4eee0,b=rig.body;
  tube(b,[[.68,-.32,.04,.035],[.7,-.22,.105,.11],[.735,-.02,.14,.15],[.77,.14,.105,.13],[.82,.22,.065,.085]],white);
  rig.head=joint(b,0,.8,.17);
  tube(rig.head,[[.79,.15,.068,.09],[.9,.235,.062,.07],[1.02,.26,.052,.056],[1.12,.255,.046,.05]],({ring})=>ring?ink:0xc4392b);
  tube(rig.head,[[1.11,.21,.042,.045],[1.145,.27,.056,.053],[1.14,.33,.04,.04]],ink);
  tube(rig.head,[[1.135,.32,.028,.038],[1.115,.45,.021,.029],[1.125,.62,.005,.006]],0x35302f,6);
  eyes(rig.head,.047,1.16,.295,.0105);
  folded(rig,{y:.8,z:.02,x:.115,pad:[[.7,-.37,.02,.045],[.74,-.2,.1,.1],[.77,-.02,.13,.13],[.79,.12,.06,.095]],paint:0xe9e2d2});
  birdLegs(rig,{top:.64,z:-.02,x:.06,r:.016,hex:0x35302f,toe:.12});
 },
 rhea(rig){
  const grey=0x958a7a,brown=0x776c5e,b=rig.body;
  tube(b,[[.76,-.37,.06,.06],[.84,-.27,.18,.18],[.89,-.03,.22,.21],[.9,.17,.16,.165],[.93,.28,.08,.105]],({up})=>up<-.55?0xd2c8b4:grey);
  rig.head=joint(b,0,.93,.24);
  tube(rig.head,[[.9,.22,.075,.1],[1.05,.34,.045,.055],[1.22,.385,.034,.038],[1.36,.38,.031,.034]],({ring,up})=>!ring||up>.5?0x433b35:0xb3a894);
  tube(rig.head,[[1.355,.345,.03,.032],[1.385,.405,.041,.037],[1.375,.46,.03,.026]],({up})=>up>.6?0x433b35:0xb3a894);
  tube(rig.head,[[1.375,.45,.026,.018],[1.365,.53,.01,.007]],0x8a7a66,6);
  eyes(rig.head,.037,1.395,.43,.0115);
  // Loose plumes drape over the flanks; a rhea has no tail.
  folded(rig,{y:.96,z:.05,x:.17,pad:[[.8,-.34,.05,.09],[.87,-.16,.18,.17],[.92,.05,.17,.175],[.93,.17,.06,.13]],paint:({ring,up})=>up<-.4?0xb7ad9b:ring%2?grey:brown});
  for(const {pivot,s} of rig.wings)for(let i=0;i<5;i++){
   const z=-.3+i*.085;
   pivot.rest=[s*.17,.96,.05];
   sheet(pivot,i%2?brown:grey,[[s*.19,.92,z+.06],[s*.2,.9,z-.06],[s*.215,.7+.02*(i%2),z-.11]]);
  }
  birdLegs(rig,{top:.8,z:-.02,x:.08,r:.024,hex:0xa39783,toe:.12,thigh:0xb3a894});
 },
 seriema(rig){
  const grey=0xb5a68c,brown=0x7b634d,b=rig.body;
  tube(b,[[.45,-.2,.03,.032],[.465,-.13,.07,.075],[.49,0,.085,.092],[.52,.1,.058,.072],[.55,.14,.04,.05]],under(grey,0xe8dcc4));
  rig.head=joint(b,0,.54,.11);
  tube(rig.head,[[.53,.1,.045,.058],[.64,.165,.03,.034],[.745,.175,.027,.029]],under(grey,0xe0d3b8));
  tube(rig.head,[[.74,.15,.026,.028],[.77,.195,.038,.035],[.762,.235,.026,.024]],grey);
  tube(rig.head,[[.763,.23,.015,.018],[.755,.27,.011,.014],[.735,.292,.003,.004]],0xc8492f,6);
  eyes(rig.head,.034,.778,.213,.009,{ring:0x7fa0b0});
  for(let i=0;i<5;i++)rod(rig.head,0x4c3b30,[0,.785,.23],[(i-2)*.016,.875-abs(i-2)*.012,.235-i%2*.022],.004,.0015,3);
  folded(rig,{y:.52,z:.02,x:.068,pad:[[.45,-.2,.02,.035],[.475,-.1,.065,.065],[.5,.01,.08,.078],[.52,.085,.035,.052]],paint:({ring,up})=>up<-.3?ink:ring%2?brown:0x927a60});
  for(const [i,hex] of [0x8d7760,0x382d27,0xe6dac2].entries())
   fanTail(b,{y:.47-.004*i,z:-.17-.085*i,length:.1,width:.075+.012*i,hexes:[hex,hex,hex],drop:.012});
  birdLegs(rig,{top:.44,x:.042,r:.0115,hex:0xc85a3c,toe:.06,thigh:grey});
 },
 // Upright on long legs, unlike most owls.
 owl(rig){
  const brown=0x745a41,spot=0xe8d6b2,b=rig.body;
  tube(b,[[.075,-.03,.018,.02],[.095,-.012,.045,.042],[.135,.002,.057,.052],[.175,.006,.05,.046],[.195,.004,.038,.037]],({up,ring,x})=>up<-.2?(ring%2?spot:0xb59470):ring%2&&abs(x)>.03?0xa98a66:brown);
  rig.head=joint(b,0,.19,.004);
  tube(rig.head,[[.185,.002,.042,.04],[.205,.005,.055,.049],[.232,.004,.053,.046],[.25,0,.034,.03]],({up,ring})=>up<-.55?(ring?0xc7ab82:spot):brown);
  for(const s of sides){
   ball(rig.head,0xc7ab82,[s*.023,.222,.036],[.022,.024,.014]);
   ball(rig.head,0xe2b33a,[s*.024,.222,.045],[.0125,.0125,.007]);
   ball(rig.head,ink,[s*.024,.222,.05],[.0065,.0065,.005]);
   rod(rig.head,spot,[s*.006,.235,.046],[s*.044,.243,.032],.005,.003,4);
  }
  rod(rig.head,0xd8c489,[0,.215,.05],[0,.2,.064],.007,.001,4);
  folded(rig,{y:.18,z:0,x:.05,pad:[[.075,-.045,.014,.022],[.105,-.028,.034,.046],[.145,-.012,.042,.056],[.18,0,.018,.045]],paint:({ring,up})=>ring===1&&up<0?0xa98a66:0x725740});
  fanTail(b,{y:.095,z:-.025,length:.05,width:.024,hexes:[0x725740,0xa98a66,0x725740],drop:.05});
  birdLegs(rig,{top:.105,x:.023,r:.0065,hex:0xbfa883,toe:.026,thigh:0xcdb48c});
 },
 hummer(rig){
  const green=0x2f8a5e,b=rig.body;
  tube(b,[[-.012,-.1,.014,.013],[-.004,-.055,.034,.034],[0,0,.043,.045],[.012,.045,.035,.036],[.022,.065,.028,.029]],({up,ring})=>up<-.4&&ring<3?0xdcd9c4:green);
  rig.head=joint(b,0,.022,.06);
  tube(rig.head,[[.02,.05,.028,.029],[.03,.085,.034,.032],[.028,.115,.02,.019]],({up})=>up<0?0xa83262:green);
  rod(rig.head,ink,[0,.027,.11],[0,.02,.24],.0065,.003,4);
  eyes(rig.head,.029,.037,.095,.0068);
  wings(rig,{x:.025,y:.02,z:.01,shape:[[0,.022,-.03],[.07,.034,-.045],[.14,.012,-.05],[.19,-.035,-.052]],inkAt:(i,j)=>j?0x5a5a5c:0x47604f});
  for(const s of sides)sheet(b,0x25614d,[[0,-.012,-.09],[s*.014,-.012,-.09],[s*.045,-.016,-.2],[s*.018,-.014,-.15]]);
 },
 nestbird(rig){
  const back=0x74604a,b=rig.body;
  b.rest=[0,.1,0];b.position.y=.1;
  tube(b,[[.11,-.13,.018,.02],[.105,-.09,.05,.05],[.115,0,.066,.066],[.14,.07,.05,.054],[.155,.095,.04,.042]],({up,ring})=>up<-.05?(ring>2?0xd9c6a2:0xc76a30):back);
  rig.head=joint(b,0,.155,.085);
  tube(rig.head,[[.15,.075,.038,.042],[.172,.12,.041,.039],[.168,.16,.024,.022]],({up})=>up<-.45?0xd9c6a2:back);
  rod(rig.head,0xd9a63e,[0,.168,.155],[0,.163,.215],.011,.002,5);
  eyes(rig.head,.034,.182,.135,.0085,{ring:0xd9a63e});
  folded(rig,{y:.13,z:0,x:.055,pad:[[.108,-.16,.012,.03],[.115,-.08,.04,.05],[.128,0,.045,.058],[.135,.05,.02,.045]],paint:({ring})=>ring?0x66533f:0x4d3f32});
  fanTail(b,{y:.115,z:-.11,length:.12,width:.035,hexes:[0x5b4a39,0x66533f,0x5b4a39],drop:-.02});
  // A cup of twigs, moss and roots.
  for(const [layer,[radius,y]] of [[.115,.014],[.135,.045],[.128,.075]].entries())for(let i=0;i<9;i++){
   const a=(i+layer*.5)*2*pi/9,c=a+2.6*pi/9,p=(q,k)=>[radius*k*sin(q),y+.012*sin(q*3+layer),radius*k*cos(q)];
   rod(rig.root,[0x8a6a45,0x6f7a45,0xa68455][(i+layer)%3],p(a,1),p(c,1.06),.021,.013,4);
  }
  rig.level=.1;
 },
 gull(rig){
  const white=0xf6f1e4,grey=0xa9b3b8,b=rig.body;
  tube(b,[[.01,-.2,.018,.018],[.005,-.14,.05,.05],[0,0,.075,.078],[.015,.12,.055,.058],[.03,.165,.042,.043]],({up,z})=>up>.5&&z>-.1&&z<.1?grey:white);
  rig.head=joint(b,0,.03,.15);
  tube(rig.head,[[.028,.14,.042,.044],[.045,.195,.047,.044],[.038,.24,.026,.025]],white);
  tube(rig.head,[[.036,.235,.012,.017],[.03,.285,.009,.013],[.014,.305,.002,.003]],({ring})=>ring?0xc9512f:0xe8b13a,5);
  eyes(rig.head,.039,.056,.215,.0085);
  wings(rig,{x:.045,y:.035,z:.03,bow:.09,shape:[[0,.06,-.09],[.16,.085,-.09],[.33,.07,-.075],[.5,.015,-.085],[.62,-.07,-.1]],
   inkAt:(i,j)=>i>2?ink:j===1?0xdfe2df:grey,below:(i)=>i>2?ink:white});
  fanTail(b,{y:.01,z:-.17,length:.12,width:.05,hexes:[white,white,white]});
 },
 sandpiper(rig){
  const grey=0xbdb4a4,white=0xf6f0e2,b=rig.body;
  tube(b,[[.09,-.1,.014,.014],[.088,-.065,.034,.034],[.092,0,.042,.043],[.105,.05,.031,.033],[.115,.068,.024,.026]],under(grey,white,.15));
  rig.head=joint(b,0,.115,.055);
  tube(rig.head,[[.112,.05,.024,.027],[.13,.082,.028,.027],[.127,.11,.016,.015]],under(grey,white,.2));
  rod(rig.head,ink,[0,.126,.105],[0,.116,.158],.006,.0025,4);
  eyes(rig.head,.024,.135,.095,.0065);
  folded(rig,{y:.1,z:0,x:.034,pad:[[.092,-.13,.007,.018],[.09,-.06,.024,.032],[.098,0,.03,.037],[.105,.035,.014,.029]],paint:({ring})=>ring>1?0x4e463f:ring?0xa39785:0x5c534a});
  birdLegs(rig,{top:.07,x:.017,r:.0042,hex:ink,toe:.02});
 },
 // A lambari: deep, thin and silver with a yellow forked tail and a dark spot before it.
 fish(rig){
  const back=0x6d8472,side=0xc3cfca,b=rig.body;
  rig.swim=true;
  tube(b,[[0,-.13,.011,.03],[0,-.08,.026,.062],[-.004,.01,.037,.088],[0,.09,.034,.075],[.002,.135,.027,.05]],({up,ring})=>up>.6?back:!ring&&abs(up)<.75?0x3a3d3c:up<-.6?0xf0ead8:side);
  rig.head=joint(b,0,0,.13);
  tube(rig.head,[[.002,.125,.028,.052],[.006,.17,.018,.03],[.012,.192,.008,.011]],({up})=>up>.6?back:side,8);
  ball(rig.head,0xf1e3b0,[.021,.014,.156],[.008,.015,.015]);ball(rig.head,0xf1e3b0,[-.021,.014,.156],[.008,.015,.015]);
  eyes(rig.head,.024,.014,.157,.0085);
  sheet(b,0xd8a03f,[[0,.08,.02],[0,.15,-.025],[0,.12,-.05],[0,.07,-.05]]);
  sheet(b,0xd8a03f,[[0,-.07,-.02],[0,-.125,-.05],[0,-.06,-.12],[0,-.035,-.11]]);
  for(const s of sides){
   sheet(b,0xe2c27a,[[s*.03,-.03,.1],[s*.07,-.06,.05],[s*.055,-.035,.045]]);
   sheet(b,0xe2c27a,[[s*.015,-.075,.03],[s*.04,-.12,-.01],[s*.012,-.08,-.015]]);
  }
  tail(rig,{y:0,z:-.125,length:.05,radii:[[.012,.031],[.007,.024]],paint:0x3a3d3c});
  const last=rig.tail[0].part;
  last.rest=[0,0,-.125];
  for(const s of sides)sheet(last,s>0?0xdf8f3c:0xd8a03f,[[0,0,-.165],[0,s*.022,-.165],[0,s*.105,-.265],[0,s*.06,-.255],[0,0,-.205]]);
 },
 boto(rig){
  const pink=0xd3968b,pale=0xecc4b4,back=0xa98a88,b=rig.body;
  rig.swim=true;
  tube(b,[[0,-.6,.05,.065],[0,-.42,.12,.145],[0,-.1,.185,.195],[0,.2,.175,.185],[.005,.38,.13,.14]],({up})=>up>.75?back:up<-.4?pale:pink);
  rig.head=joint(b,0,0,.36);
  tube(rig.head,[[.005,.34,.13,.14],[.05,.46,.118,.13],[.055,.55,.095,.1],[0,.61,.05,.05]],({up})=>up<-.3?pale:pink);
  tube(rig.head,[[-.03,.56,.042,.04],[-.035,.72,.026,.024],[-.03,.88,.018,.017]],({up})=>up<0?pale:pink,6);
  eyes(rig.head,.103,.03,.53,.0105);
  // A long low ridge replaces the tall fin of an ocean dolphin.
  sheet(b,back,[[0,.17,.05],[0,.265,-.17],[0,.225,-.3],[0,.12,-.42]]);
  for(const s of sides)sheet(b,pink,[[s*.14,-.08,.28],[s*.33,-.17,.16],[s*.35,-.18,.03],[s*.22,-.13,.06],[s*.14,-.09,.12]]);
  tail(rig,{y:0,z:-.58,length:.42,radii:[[.052,.068],[.04,.05],[.03,.034],[.018,.018]],paint:({up})=>up>.6?back:pink});
  const last=rig.tail.at(-1).part;
  last.rest=[0,0,-.86];
  for(const s of sides)sheet(last,pink,[[0,0,-.94],[s*.12,0,-.98],[s*.25,0,-1.1],[s*.13,0,-1.08],[0,0,-1.05]]);
 },
 frog(rig){
  const green=0x77ad48,belly=0xeadfb4,b=rig.body;
  tube(b,[[.032,-.095,.022,.014],[.045,-.06,.05,.032],[.07,.01,.06,.042],[.08,.055,.058,.036]],under(green,belly));
  rig.head=joint(b,0,.08,.04);
  tube(rig.head,[[.08,.045,.058,.036],[.084,.085,.054,.028],[.08,.118,.026,.014]],under(green,belly,-.1));
  for(const s of sides){
   ball(rig.head,green,[s*.04,.108,.068],[.02,.021,.021]);
   ball(rig.head,0xd98a35,[s*.051,.113,.073],[.013,.0145,.0145]);
   ball(rig.head,ink,[s*.06,.113,.076],[.005,.011,.006]);
   const front=joint(b,s*.045,.065,.045);
   rod(front,green,[s*.045,.065,.045],[s*.085,.045,.05],.013,.01);
   rod(front,green,[s*.085,.045,.05],[s*.075,.006,.085],.01,.007);
   // The long hind leg folds flat along the body until the next leap.
   const back=joint(b,s*.035,.045,-.07);
   rod(back,green,[s*.035,.045,-.07],[s*.1,.065,-.005],.02,.014);
   rod(back,green,[s*.1,.065,-.005],[s*.075,.015,-.095],.014,.009);
   rod(back,green,[s*.075,.015,-.095],[s*.12,.007,-.035],.009,.007);
   for(const k of [-1,0,1]){
    const f=[s*(.078+k*.017),.004,.108-abs(k)*.008],h=[s*(.135+k*.012),.004,-.012+k*.02];
    rod(front,green,[s*.075,.006,.083],f,.005,.004,3);ball(front,0xe6a04b,f,[.008,.004,.008]);
    rod(back,green,[s*.12,.007,-.037],h,.005,.004,3);ball(back,0xe6a04b,h,[.008,.004,.008]);
   }
   rig.legs.push({hip:front,s,frog:true},{hip:back,s,hind:true,frog:true});
  }
 },
 crab(rig){
  const sand=0xe2cba0,pale=0xf3e9d2,shade=0xc4a87c,b=rig.body;
  tube(b,[[.062,-.055,.05,.014],[.07,-.035,.078,.03],[.074,.015,.09,.034],[.072,.05,.076,.024],[.07,.062,.06,.014]],({up,z})=>up<-.2?pale:up>.8&&z<0?shade:sand,8);
  rig.head=joint(b,0,.085,.05);
  for(const s of sides){
   rod(rig.head,sand,[s*.03,.085,.052],[s*.036,.125,.062],.008,.007,4);
   ball(rig.head,ink,[s*.037,.138,.064],[.011,.019,.011]);
   ball(rig.head,0xffffff,[s*.043,.147,.071],[.0035]);
   for(let i=0;i<4;i++){
    const z=.03-i*.026,out=(i-1.2)*-.035,leg=joint(b,s*.07,.062,z);
    rod(leg,sand,[s*.07,.062,z],[s*.135,.088,z+out*.8],.012,.009,4);
    rod(leg,shade,[s*.135,.088,z+out*.8],[s*.185,.002,z+out*1.7],.008,.002,4);
    rig.legs.push({hip:leg,s,hind:i%2===0,crab:true});
   }
   // One claw is always larger than the other.
   const k=s>0?1.25:.9,z=.105;
   rod(b,sand,[s*.06,.062,.045],[s*.09,.06,.075],.013,.012,5);
   tube(b,[[.06,.07,.012*k,.012*k,s*.09],[.062,.085,.024*k,.026*k,s*.08],[.062,z+.01*k,.018*k,.02*k,s*.066]],pale,6);
   rod(b,pale,[s*.07,.072,z],[s*.045,.066,z+.045*k],.01*k,.002,4);
   rod(b,pale,[s*.066,.05,z],[s*.045,.056,z+.04*k],.008*k,.002,4);
  }
 },
 bee(rig){
  const amber=0xc98a33,dark=0x37291f,b=rig.body;
  ball(b,0x6d4b2a,[0,.004,.012],[.028,.028,.03]);
  tube(b,[[-.012,-.092,.008,.008],[-.006,-.07,.02,.019],[0,-.042,.026,.025],[.003,-.014,.018,.018]],({ring,up})=>ring%2||up<-.6?amber:dark,7);
  rig.head=joint(b,0,.002,.038);
  tube(rig.head,[[.002,.034,.017,.018],[-.002,.05,.022,.021],[-.006,.06,.012,.013]],dark,6);
  for(const s of sides){
   ball(rig.head,ink,[s*.019,.003,.048],[.006,.012,.009]);
   rod(rig.head,dark,[s*.006,.012,.056],[s*.018,.022,.078],.0022,.0018,3);
   ball(b,0xe9b044,[s*.022,-.03,-.024],[.008,.011,.01]);
   for(const z of [.022,.004,-.016])rod(b,dark,[s*.015,-.014,z],[s*.026,-.036,z-.008],.0035,.002,3);
  }
  wings(rig,{x:.012,y:.024,z:.01,bow:.02,shape:[[0,.008,-.008],[.04,.012,-.022],[.078,-.002,-.032],[.095,-.018,-.032]],strips:[0,.3,1],inkAt:(i,j)=>j?0xe4dcc3:0xa98b5e});
  for(const {pivot,s} of rig.wings){pivot.rest=[s*.012,.024,.01];sheet(pivot,0xd8cfb5,[[s*.014,.022,0],[s*.06,.024,-.028],[s*.066,.024,-.044],[s*.03,.022,-.036]]);}
 },
 butterfly(rig){
  const blue=0x2f8fc4,deep=0x1f6a9e,edge=0x2a2224,brown=0x8b6b4e,b=rig.body;
  tube(b,[[-.008,-.085,.004,.004],[-.004,-.05,.0095,.01],[0,0,.012,.013],[.002,.03,.008,.008]],edge,6);
  rig.head=joint(b,0,.002,.03);
  ball(rig.head,edge,[0,.003,.036],[.01]);
  for(const s of sides){
   rod(rig.head,edge,[s*.004,.008,.042],[s*.03,.03,.095],.0018,.0015,3);
   ball(rig.head,edge,[s*.031,.031,.097],[.003]);
   const pivot=joint(b,s*.008,.004,0),y=.004;
   // Each wing is a coloured field with a dark rim on top and eyespots below.
   const wing=(points,root,hex)=>{
    const inner=points.map(([x,z])=>[root[0]+(x-root[0])*.8,root[1]+(z-root[1])*.8]);
    const p=([x,z],lift=0)=>[s*x,y+lift+x*.05,z],face=(c,ps,low)=>skin(pivot,s,c,ps,low);
    face(hex,[p(root),...inner.map(q=>p(q))],brown);
    for(let i=0;i<points.length-1;i++)face(edge,[p(inner[i]),p(points[i]),p(points[i+1]),p(inner[i+1])],0x6c523d);
   };
   wing([[.03,.045],[.12,.105],[.205,.115],[.215,.07],[.17,.005],[.05,-.012]],[.008,.012],blue);
   wing([[.06,-.005],[.165,-.005],[.175,-.07],[.13,-.125],[.07,-.12],[.012,-.05]],[.008,-.004],deep);
   const mark=(hex,x,z,r,lift)=>sheet(pivot,hex,[[x-r,z],[x,z+r],[x+r,z],[x,z-r]].map(([u,v])=>[s*u,y+u*.05+lift,v]));
   mark(cream,.178,.088,.009,.004);
   mark(cream,.12,-.07,.017,-.004);mark(edge,.12,-.07,.009,-.0065);
   rig.wings.push({pivot,s});
  }
 },
 dragonfly(rig){
  const teal=0x2c8c86,dark=0x1f4f55,b=rig.body;
  tube(b,[[.004,-.04,.013,.014],[.008,.005,.024,.029],[.004,.045,.014,.016]],teal,7);
  tube(b,[[-.004,-.235,.005,.005],[-.002,-.2,.0085,.008],[0,-.15,.006,.006],[.002,-.095,.0065,.0065],[.004,-.035,.011,.011]],({ring})=>ring%2?dark:0x4aaea0,6);
  rig.head=joint(b,0,.006,.05);
  for(const s of sides)ball(rig.head,0x7d3f35,[s*.014,.01,.06],[.018,.017,.016]);
  ball(rig.head,teal,[0,0,.066],[.009]);
  for(const s of sides){
   const pivot=joint(b,s*.01,.026,.005);
   for(const [z,sweep,wide,long] of [[.022,.03,.026,.245],[-.014,-.028,.036,.23]]){
    const at=(u,v)=>[s*(.01+long*u),.026+.01*u,z+sweep*u+v];
    sheet(pivot,0xcfe6da,[at(0,.006),at(.5,wide*.5),at(.93,wide*.42),at(1,0),at(.85,-wide*.6),at(.3,-wide*.6),at(0,-.006)]);
    sheet(pivot,0x3b332f,[at(.86,wide*.45),at(.95,wide*.42),at(.95,wide*.2),at(.86,wide*.2)].map(([x,yy,zz])=>[x,yy+.0025,zz]));
   }
   for(const z of [.03,.018,.006])rod(b,ink,[s*.01,-.012,z],[s*.026,-.036,z+.02],.0025,.0015,3);
   rig.wings.push({pivot,s});
  }
 },
 // A beetle: hard wing cases are held open over the beating wings.
 firefly(rig){
  const shell=0x3a2b24,rim=0xb98d4e,b=rig.body;
  tube(b,[[-.008,-.07,.012,.01],[-.006,-.05,.021,.017],[0,-.004,.021,.018],[.004,.024,.016,.014]],({ring})=>ring<1?0xe9f06f:shell,7);
  rig.head=joint(b,0,.006,.026);
  tube(rig.head,[[.006,.02,.021,.012],[.006,.038,.021,.012],[.002,.052,.01,.007]],({up,ring})=>up>.3&&!ring?0xc56a3c:rim,7);
  for(const s of sides){
   ball(rig.head,ink,[s*.012,0,.05],[.006]);
   rod(rig.head,shell,[s*.005,.004,.052],[s*.027,.018,.085],.002,.0015,3);
   skin(b,s,shell,[[s*.004,.017,.02],[s*.032,.03,.012],[s*.066,.04,-.028],[s*.056,.036,-.062],[s*.024,.024,-.04]],rim);
   for(const z of [.014,0,-.014])rod(b,ink,[s*.012,-.01,z],[s*.028,-.026,z-.006],.0025,.0015,3);
  }
  wings(rig,{x:.01,y:.012,z:-.004,bow:.02,shape:[[0,.004,-.012],[.05,.004,-.034],[.092,-.014,-.044]],strips:[0,1],inkAt:()=>0xd9cfb4});
  rig.lantern=[0,-.004,-.066];
 },
 ant(rig){
  const red=0x7d3f25,dark=0x5a2c1c,b=rig.body;
  tube(b,[[.035,-.062,.004,.004],[.038,-.05,.014,.013],[.036,-.032,.013,.012],[.031,-.021,.004,.004]],dark,6);
  tube(b,[[.031,-.022,.004,.004],[.034,-.012,.006,.007],[.037,.004,.0085,.009],[.037,.016,.005,.005]],red,6);
  rig.head=joint(b,0,.037,.016);
  tube(rig.head,[[.038,.014,.008,.007],[.041,.026,.0155,.012],[.036,.04,.011,.008]],red,6);
  for(const s of sides){
   rod(rig.head,dark,[s*.006,.034,.038],[s*.002,.033,.05],.0035,.001,3);
   rod(rig.head,dark,[s*.008,.044,.036],[s*.021,.056,.045],.002,.0016,3);
   rod(rig.head,dark,[s*.021,.056,.045],[s*.024,.048,.062],.0016,.0012,3);
   rod(b,red,[s*.004,.043,.006],[s*.006,.052,.003],.002,.0005,3);
   for(let i=0;i<3;i++){
    const z=.013-i*.011,out=[.02,-.004,-.028][i],leg=joint(b,s*.006,.033,z);
    rod(leg,red,[s*.006,.033,z],[s*.028,.047,z+out*.7],.0032,.0024,3);
    rod(leg,dark,[s*.028,.047,z+out*.7],[s*.045,.001,z+out*1.45],.0022,.001,3);
    rig.legs.push({hip:leg,s,hind:i===1,ant:true});
   }
  }
  // A freshly cut piece of leaf, carried over the back like a sail.
  const leaf=[[.034,.05],[.052,.028],[.09,.016],[.125,-.004],[.128,-.04],[.092,-.054],[.062,-.034],[.044,.012]];
  sheet(rig.head,0x7aa83c,leaf.map(([y,z])=>[.003+.1*(y-.05),y,z]),0x94b952);
  rod(rig.head,0xb9cb6a,[.004,.04,.046],[.011,.118,-.03],.0016,.001,3);
 }
};
function parrot(rig,{coat,belly,crown,cheek,bill,flights,band,tailLength,size:k,tails}){
 const b=rig.body,m=list=>list.map(([y,z,w,h])=>[y*k,z*k,w*k,h*k]);
 tube(b,m([[-.005,-.17,.022,.022],[0,-.11,.055,.055],[0,.01,.078,.078],[.015,.1,.062,.062]]),under(coat,belly));
 rig.head=joint(b,0,.03*k,.1*k);
 tube(rig.head,m([[.02,.085,.056,.058],[.045,.15,.06,.06],[.045,.2,.044,.046]]),({ring,up})=>ring&&up<.45?cheek:crown);
 tube(rig.head,m([[.05,.19,.026,.032],[.035,.235,.02,.026],[-.005,.25,.005,.007]]),bill,6);
 rod(rig.head,ink,[0,.012*k,.195*k],[0,-.004*k,.232*k],.018*k,.005*k,5);
 eyes(rig.head,.05*k,.062*k,.17*k,.0095*k);
 wings(rig,{x:.05*k,y:.035*k,z:.03*k,bow:.06,shape:[[0,.06,-.1],[.15,.085,-.15],[.31,.065,-.17],[.43,-.01,-.17],[.5,-.085,-.155]].map(p=>p.map(v=>v*k)),strips:[0,.34,.55,1],
  inkAt:(i,j)=>i>2?flights:[coat,band,flights][j],below:(i,j)=>i>2||j>1?flights:coat});
 // Long central feathers step out from under the shorter outer ones.
 for(const s of [-1,0,1]){
  const far=-.17-tailLength*(s?.72:1),x=s*.028;
  sheet(b,tails[s?1:0],[[(x-.014)*k,0,-.14*k],[(x+.014)*k,0,-.14*k],[(x*1.7+.016)*k,-.01*k,far*.75*k],[x*1.9*k,-.012*k,far*k],[(x*1.7-.016)*k,-.01*k,far*.75*k]]);
 }
}

const bobs=new Set(['seriema','sandpiper','rhea','jabiru']);
const grazers=new Set(['deer','rhea','seriema','sandpiper','cavy','jabiru','anteater','armadillo','coati']);
// How far the head goes down to feed or sniff.
const REACH={deer:1.05,rhea:1.15,seriema:1.1,sandpiper:.75,jabiru:.75,anteater:.24,armadillo:.2,coati:.3,cavy:.2};
export function animalRig(id){
 if(id==='capybara'){
  const root=createCapybara();
  return {root,pose:(t,pace)=>poseCapybara(root,t,pace)};
 }
 const root=new THREE.Group(),rig={root,body:joint(root),legs:[],wings:[],tail:[],level:0};
 species[id](rig);
 const {body,head,legs:limbs,wings:pinions,tail:chain,level,swim,branch,lantern}=rig;
 for(const {part} of chain)delete part.rest;
 root.scale.setScalar(SCALE[id]);
 finish(root);
 const rate=RATE[id]||7,flutter=id==='hummer'?37:id==='gull'?3.7:id==='bee'||id==='dragonfly'||id==='firefly'?42:id==='butterfly'?17:8;
 const stretch=max(0,...limbs.map(leg=>leg.drop||0)),trot=id==='armadillo'||id==='cavy'||id==='sandpiper';
 const flying=pinions.length>0&&!pinions[0].fold;
 function pose(t,pace=1){
  const stride=t*rate,breath=sin(t*2.23);
  // Two steps a stride: the body is lowest while the legs are furthest apart.
  body.position.y=level+(swim?.006*breath:0)-(stretch?.045*stretch*pace*(.6+.4*cos(stride*2)):0);
  body.rotation.z=limbs.length&&!swim?.02*sin(stride)*pace:0;
  if(flying&&flutter<10)body.position.y-=.02*sin(t*flutter);
  if(head){
   const feed=grazers.has(id)?REACH[id]*THREE.MathUtils.smoothstep(1-pace,.25,.95):0;
   head.rotation.y=(id==='owl'?1.1:.16)*sin(t*(id==='sloth'?.43:1.24))*(1-.64*pace);
   head.rotation.x=feed*(.86+.14*sin(t*5.1))+.05*breath*(1-pace)+(bobs.has(id)?.13*sin(stride*2)*pace:.03*sin(stride*2)*pace);
  }
  for(const leg of limbs){
   const {hip,shin,s,hind}=leg;
   if(leg.sprawl){
    const phase=t*(swim?3.4:rate)+(s>0===!!hind?0:pi);
    hip.rotation.y=s*.42*sin(phase)*pace;
    hip.rotation.z=s*max(0,cos(phase))*.22*pace;
   }else if(leg.crab){
    // Sideways gait: the leading legs pull while the trailing ones push.
    const phase=stride+(hind?pi:0);
    hip.rotation.z=.26*sin(phase)*pace;hip.rotation.x=.1*cos(phase)*pace;
   }else if(leg.ant){
    const phase=stride+(s>0===hind?0:pi);
    hip.rotation.y=.34*sin(phase)*pace;hip.rotation.z=s*.12*max(0,cos(phase))*pace;
   }else if(leg.frog){
    const leap=max(0,sin(t*3))**3;
    hip.rotation.x=(hind?1.15:.5)*leap;hip.rotation.y=(hind?s*.5:0)*leap;
   }else if(leg.hang)hip.rotation.x=.13*sin(stride+(s>0===hind?0:pi))*pace;
   else{
    // Walkers move one foot at a time, hind then front on each side. Trotters pair them.
    const phase=stride-(leg.bird||trot?(s>0===!hind?pi:0):(s>0?pi:0)+(hind?0:pi/2));
    hip.rotation.x=.4*sin(phase)*pace;
    shin.rotation.x=max(0,-cos(phase))*(leg.bird?-.75:.8)*pace;
   }
  }
  for(let i=0;i<chain.length;i++){
   const {part,pitch}=chain[i],beat=id==='boto'?0:swim?.13+.02*i:id==='lizard'?.11:.08;
   part.rotation.y=sin(t*(id==='fish'?9:swim?3.4:1.62)-i*.62)*beat;
   part.rotation.x=pitch+(id==='boto'?.17*sin(t*3-i*.46):0);
  }
  for(const {pivot,s,fold} of pinions){
   const glide=id==='gull'||id==='macaw'?.4+.6*THREE.MathUtils.smoothstep(sin(t*.9),-.5,.3):1;
   pivot.rotation.z=s*(fold?.03*breath:(flutter>15?.17:.12)+sin(t*flutter)*glide*(flutter>15?.95:.6));
  }
 }
 pose(0,0);
 return {root,pose,branch,lantern};
}
export function releaseRig(rig){
 rig.root.removeFromParent();
 const materials=new Set(),geometries=new Set();
 rig.root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);if(!isSharedAnimalMaterial(o.material))materials.add(o.material);}});
 for(const geo of geometries)geo.dispose();
 for(const m of materials)m.dispose();
}
