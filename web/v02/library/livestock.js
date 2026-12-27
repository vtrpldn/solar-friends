import {createCapybara} from './capybara.js';
import * as THREE from 'three';
import {ball,cream,eyes,finish,foot,ink,joint,rod,sheet,sides,skin,tube} from './animal-builder.js';

// Farm animals. They are modelled nose to +Z like the wildlife and then turned to face +X,
// except for the hens. Goats and poultry are jointed for the pens; the others are still poses.
const hoof=0x4f4437,pink=0xc99384;
const under=(top,belly,edge=-.35)=>({up})=>up<edge?belly:top;
// Still legs in one piece, with a hock behind and a knee in front.
function stand(g,{front,hind,x,top,r,shin,coat,sock=coat,sole=hoof,size=shin*1.15,h=.07}){
  for(const s of sides)for(const rear of [false,true]){
    const z=rear?hind:front,px=s*x,k=rear?1:0;
    tube(g,[[top,z,r*1.05,r*(k?1.9:1.35),px],[top*.52,z+top*(k?.07:-.03),shin*1.2,shin*1.4,px],
      [top*.3,z-top*(k?.05:.02),shin*.95,shin*1.05,px],[h*.9,z,shin*.9,shin*.95,px]],({ring})=>ring?sock:coat,6);
    foot(g,sole,px,z,size,h,size,size*1.35,.85);
  }
}
// The pens rely on this rest pose: hooves and toes are flat on y=0, and each leg turns about its
// top. `reach` is the height of that joint, `front` and `back` how far the sole extends from it.
const rigged=(root,kind,{body,head,tail,legs,reach,front,back})=>{
  finish(root,{facing:kind==='goat'?'x':'z'});
  root.animalRig={kind,body,head,tail,legs,reach,front,back,neck:head.position.y};
  return root;
};

const GOATS=[{coat:0xe0d2b4,dark:0x6d543e,belly:0xf0e6cf},{coat:0x9a6c45,dark:0x33281f,belly:0xdcc39c}];
export function goat(variant=0){
  const root=new THREE.Group(),body=joint(root),{coat,dark,belly}=GOATS[variant%2];
  tube(body,[[.66,-.52,.05,.07],[.69,-.45,.125,.155],[.67,-.26,.165,.195],[.65,-.02,.185,.215],[.665,.2,.15,.2],[.7,.34,.105,.15]],
    ({up})=>up>.85?dark:up<-.6?belly:coat);
  const head=joint(root,0,.52,.28);
  tube(head,[[.66,.24,.1,.155],[.82,.39,.07,.1],[.99,.49,.055,.072]],({up})=>up>.85?dark:coat);
  // A long straight face with a stripe down each side.
  tube(head,[[1.01,.42,.05,.055],[1.055,.5,.07,.076],[1.02,.61,.056,.064],[.965,.73,.042,.048],[.94,.805,.032,.036]],
    ({up,ring,x})=>ring>2?dark:up<-.5?belly:up<.8&&up>.3&&Math.abs(x)>.02?dark:coat);
  eyes(head,.06,1.068,.565,.0155,{iris:0xc79a3e});
  for(const s of sides){
    skin(head,s,coat,[[s*.05,1.07,.48],[s*.12,1.1,.5],[s*.225,1.03,.5],[s*.17,1.0,.46],[s*.08,1.035,.45]],pink);
    rod(head,0x9b8a6e,[s*.03,1.11,.5],[s*.045,1.24,.43],.022,.017);
    rod(head,0x8a795f,[s*.045,1.24,.43],[s*.065,1.29,.31],.017,.011);
    rod(head,0x7a6a53,[s*.065,1.29,.31],[s*.085,1.27,.21],.011,.002);
  }
  rod(head,dark,[0,.93,.7],[0,.8,.68],.024,.003,5);
  // The udder sits between the hind legs.
  ball(body,pink,[0,.47,-.27],[.085,.1,.095]);
  for(const s of sides)rod(body,pink,[s*.035,.42,-.26],[s*.04,.355,-.255],.016,.008,4);
  const legs=[];
  for(const z of [-.33,.31])for(const s of [1,-1]){
    const x=s*.11,rear=z<0,leg=joint(root,x,.6,z);
    tube(leg,[[.63,z,.05,rear?.095:.07,x],[.33,z+(rear?.035:-.015),.031,.037,x],[.19,z-(rear?.025:0),.024,.027,x],[.07,z,.024,.026,x]],({ring})=>ring>1?dark:coat,6);
    foot(leg,hoof,x,z,.034,.075,.05,.05,.7);
    legs.push(leg);
  }
  const tail=joint(root,0,.76,-.49);
  tube(tail,[[.88,-.6,.012,.012],[.83,-.56,.034,.026],[.75,-.49,.026,.024]],({up})=>up>0?dark:belly,6);
  return rigged(root,'goat',{body,head,tail,legs,reach:.6,front:.05,back:.05});
}
// Long legs, a short face and only the buds of its horns.
export function kid(variant=0){
  const root=new THREE.Group(),body=joint(root),{coat,dark,belly}=GOATS[(variant+1)%2];
  tube(body,[[.38,-.24,.03,.04],[.39,-.2,.07,.085],[.375,-.06,.082,.095],[.38,.08,.075,.095],[.4,.15,.052,.075]],
    ({up,ring})=>up<-.6?belly:ring===2&&variant%2===0?cream:coat);
  const head=joint(root,0,.33,.12);
  tube(head,[[.39,.1,.05,.075],[.48,.175,.037,.048],[.56,.21,.034,.04]],coat);
  tube(head,[[.57,.17,.036,.04],[.595,.22,.052,.053],[.575,.28,.04,.042],[.545,.335,.026,.028]],({up,ring})=>ring>1?dark:up<-.5?belly:coat);
  eyes(head,.044,.605,.25,.013);
  for(const s of sides){
    skin(head,s,coat,[[s*.035,.605,.2],[s*.08,.62,.215],[s*.155,.57,.21],[s*.11,.55,.19]],pink);
    rod(head,hoof,[s*.018,.635,.205],[s*.022,.66,.195],.009,.004,4);
  }
  const legs=[];
  for(const z of [-.15,.11])for(const s of [1,-1]){
    const x=s*.05,rear=z<0,leg=joint(root,x,.34,z);
    tube(leg,[[.36,z,.026,rear?.048:.034,x],[.19,z+(rear?.022:-.008),.018,.022,x],[.11,z-(rear?.014:0),.0145,.0165,x],[.045,z,.014,.016,x]],({ring})=>ring>1?belly:coat,6);
    foot(leg,hoof,x,z,.019,.045,.026,.026,.75);
    legs.push(leg);
  }
  const tail=joint(root,0,.42,-.22);
  tube(tail,[[.5,-.27,.006,.006],[.46,-.25,.018,.014],[.41,-.22,.014,.013]],coat,5);
  return rigged(root,'goat',{body,head,tail,legs,reach:.34,front:.026,back:.026});
}

const HENS=[{coat:0xeadfc4,wing:0xd9caa8,tail:0x4a443c},{coat:0xc58f48,wing:0xa87236,tail:0x5a4030},{coat:0x8e5a3a,wing:0x74462d,tail:0x2f2a26}];
export function hen(variant=0){
  const root=new THREE.Group(),body=joint(root),{coat,wing,tail:dark}=HENS[variant%3],red=0xbb4633,leg0=0xcf9a45;
  tube(body,[[.36,-.215,.045,.055],[.315,-.15,.105,.105],[.275,-.02,.135,.13],[.29,.085,.11,.12],[.35,.145,.07,.085]],
    ({up,ring})=>up<-.75&&ring<2?0xf0e8d4:coat);
  for(const s of sides)tube(body,[[.32,-.2,.01,.02,s*.08],[.315,-.1,.03,.07,s*.12],[.31,.02,.03,.075,s*.122],[.33,.1,.012,.04,s*.095]],({ring})=>ring?wing:dark,6);
  const head=joint(root,0,.34,.12);
  tube(head,[[.31,.08,.078,.09],[.43,.15,.05,.056],[.5,.18,.042,.045]],coat);
  tube(head,[[.505,.145,.035,.037],[.525,.185,.046,.046],[.515,.235,.028,.028]],coat);
  tube(head,[[.515,.225,.02,.021],[.505,.28,.012,.013],[.49,.325,.002,.002]],0xd9a64a,6);
  eyes(head,.036,.535,.205,.0105);
  // A comb of points over the crown and two wattles below the beak.
  for(const [z,h] of [[.135,.028],[.165,.045],[.195,.05],[.225,.036]])tube(head,[[.552,z,.01,.018],[.56+h,z-.008,.003,.003]],red,3);
  for(const s of sides)ball(head,red,[s*.014,.478,.232],[.009,.024,.012]);
  const tail=joint(root,0,.37,-.15);
  tube(tail,[[.45,-.26,.018,.05],[.36,-.16,.05,.075]],coat,6);
  for(const [a,long] of [[-.24,.2],[0,.25],[.24,.2]]){
    const x=Math.sin(a),at=(u,w)=>[x*u*.7+w,.36+u*.86,-.15-u*.6];
    sheet(tail,dark,[at(.05,-.014),at(.05,.014),at(long*.75,.03),at(long,0),at(long*.75,-.03)]);
  }
  const legs=[];
  for(const s of [-1,1]){
    const x=s*.06,leg=joint(root,x,.17,0);
    tube(leg,[[.22,-.005,.034,.045,x],[.125,-.008,.017,.019,x]],coat,6);
    rod(leg,leg0,[x,.14,-.008],[x,.012,0],.011,.009);
    for(const a of [-.6,0,.6])rod(leg,leg0,[x,.012,0],[x+Math.sin(a)*.055,.003,.055*Math.cos(a)],.009,.002,3);
    rod(leg,leg0,[x,.012,0],[x,.003,-.03],.008,.002,3);
    legs.push(leg);
  }
  return grounded(rigged(root,'chicken',{body,head,tail,legs,reach:.17,front:.055,back:.03}));
}
export function chick(variant=0){
  const root=new THREE.Group(),body=joint(root),down=[0xe8c65a,0xd9b45a,0xb98a4c][variant%3],shade=[0xd2a944,0xb98c3c,0x7d5735][variant%3];
  tube(body,[[.075,-.058,.012,.014],[.068,-.035,.036,.036],[.064,.005,.041,.041],[.075,.035,.028,.03]],({up})=>up>.6?shade:down,7);
  for(const s of sides)skin(body,s,shade,[[s*.036,.082,.02],[s*.046,.07,-.005],[s*.043,.06,-.035],[s*.037,.075,-.03]]);
  const head=joint(root,0,.08,.025);
  tube(head,[[.085,.01,.024,.027],[.108,.03,.031,.031],[.108,.055,.019,.02]],({up})=>up>.6?shade:down,7);
  rod(head,0xd48f3f,[0,.105,.056],[0,.099,.078],.0075,.002,4);
  eyes(head,.023,.114,.044,.0055);
  const tail=joint(root,0,.08,-.055);
  const legs=[];
  for(const s of [-1,1]){
    const x=s*.018,leg=joint(root,x,.04,0);
    rod(leg,0xd48f3f,[x,.042,0],[x,.005,0],.005,.004,4);
    for(const a of [-.55,0,.55])rod(leg,0xd48f3f,[x,.005,0],[x+Math.sin(a)*.018,.0012,.018*Math.cos(a)],.0035,.0012,3);
    legs.push(leg);
  }
  return grounded(rigged(root,'chicken',{body,head,tail,legs,reach:.04,front:.018,back:.006}));
}
// Thin round toes do not end exactly at the sole. Press the lowest of them onto the ground.
function grounded(root){
  for(const leg of root.animalRig.legs){
    const points=leg.children[0].geometry.attributes.position,floor=-root.animalRig.reach;
    for(let i=0;i<points.count;i++)if(points.getY(i)<floor+.0045)points.setY(i,floor);
    points.needsUpdate=true;
    leg.children[0].geometry.computeVertexNormals();
  }
  return root;
}

function still(build,scale=[1,1,1]){
  const root=new THREE.Group(),g=joint(root);
  build(g);
  finish(root,{facing:'x'});
  g.scale.set(...[scale].flat());
  return root;
}
const tassel=(g,coat,y,z,low,tip)=>{
  tube(g,[[y,z,.03,.03],[y-.16,z-.07,.02,.02],[low,z-.06,.012,.012]],coat,5);
  ball(g,tip,[0,low-.05,z-.06],[.035,.085,.035]);
};
function cow(coat,patch,young=false){
  return still(g=>{
    const k=young?.8:1,spots=({up,y,z,x})=>up<-.75?0xe6d4b0:Math.sin(z*5.3+(x>0?1.3:3.4))+Math.sin(y*7+z*3.1+(x>0?0:2))>.62?patch:coat;
    // Deep in the belly, straight along the back, with prominent hips.
    tube(g,[[1.09,-.86,.07,.1],[1.09,-.77,.21,.2],[1.03,-.55,.27,.29],[.97,-.2,.32*k,.37*k],[.98,.16,.31*k,.375*k],[1.03,.44,.23,.33],[1.09,.58,.15,.24]],spots,10);
    tube(g,[[1.08,.46,.16,.28],[1.2,.66,.115,.2],[1.31,.79,.095,.14]],coat);
    const head=joint(g);
    tube(head,[[1.42,.76,.075,.08],[1.42,.88,.115,.12],[1.33,1.03,.09,.1],[1.21,1.18,.072,.078],[1.17,1.26,.07,.066]],({ring,up})=>ring>2?0xd2a48c:up>.6?patch:coat);
    eyes(head,.1,1.42,.95,.024);
    for(const s of sides){
      skin(head,s,patch,[[s*.09,1.46,.85],[s*.17,1.5,.88],[s*.32,1.43,.86],[s*.25,1.37,.83],[s*.11,1.4,.82]],pink);
      ball(head,ink,[s*.034,1.18,1.265],[.013,.01,.008]);
      if(!young){
        rod(head,0xd8c9a2,[s*.07,1.51,.82],[s*.18,1.6,.85],.03,.02);
        rod(head,0xb9a67d,[s*.18,1.6,.85],[s*.2,1.72,.93],.02,.003);
      }
    }
    head.position.set(0,-.07,-.09);
    if(!young){
      ball(g,pink,[0,.64,-.42],[.17,.16,.2]);
      for(const s of sides)for(const z of [-.5,-.35])rod(g,pink,[s*.075,.56,z],[s*.08,.45,z],.022,.013,4);
    }
    stand(g,{front:.4,hind:-.66,x:.16,top:.95,r:.085,shin:.045,coat,h:.09});
    tassel(g,coat,1.2,-.84,.62,patch);
  },young?[.52,.62,.6]:undefined);
}
function sheep(){
  const wool=0xe9dfc6,shade=0xdacdb0,face=0xc6ae8c;
  return still(g=>{
    // Broad overlapping fleece folds, not separate curls.
    tube(g,[[.68,-.5,.12,.14],[.7,-.42,.22,.23],[.67,-.3,.25,.25],[.7,-.16,.27,.27],[.66,0,.265,.27],[.69,.15,.26,.265],[.67,.28,.215,.225],[.74,.38,.13,.15]],({ring,up})=>up<-.5||ring%2?shade:wool,9);
    tube(g,[[.74,.32,.14,.16],[.86,.42,.115,.125],[.95,.48,.1,.1]],wool);
    tube(g,[[.95,.4,.075,.075],[.96,.49,.09,.088],[.9,.6,.066,.07],[.83,.7,.042,.045]],({ring,up})=>ring?face:wool);
    ball(g,wool,[0,1.03,.46],[.075,.05,.075]);
    ball(g,ink,[0,.835,.705],[.024,.014,.01]);
    eyes(g,.075,.94,.56,.0155);
    for(const s of sides)skin(g,s,face,[[s*.08,.97,.45],[s*.13,.985,.47],[s*.21,.92,.46],[s*.15,.9,.44]],pink);
    stand(g,{front:.22,hind:-.32,x:.12,top:.52,r:.055,shin:.028,coat:face,h:.055});
    tube(g,[[.52,-.52,.02,.02],[.62,-.54,.045,.035],[.73,-.49,.05,.04]],wool,6);
  });
}
function lamb(){
  const wool=0xefe6cf,face=0xd3bd9b;
  return still(g=>{
    tube(g,[[.36,-.24,.05,.06],[.37,-.18,.095,.105],[.36,-.02,.105,.115],[.37,.12,.09,.1],[.4,.18,.06,.07]],({ring})=>ring%2?0xe2d6ba:wool);
    tube(g,[[.4,.13,.065,.08],[.5,.2,.052,.058],[.56,.23,.045,.045]],wool);
    tube(g,[[.56,.18,.045,.045],[.575,.235,.058,.057],[.54,.31,.043,.045],[.5,.365,.028,.03]],({ring})=>ring?face:wool);
    eyes(g,.049,.565,.28,.012);
    ball(g,ink,[0,.503,.368],[.015,.01,.007]);
    for(const s of sides)skin(g,s,face,[[s*.045,.585,.2],[s*.08,.6,.215],[s*.145,.555,.21],[s*.1,.545,.195]],pink);
    stand(g,{front:.1,hind:-.15,x:.055,top:.3,r:.03,shin:.0185,coat:wool,sock:face,h:.035});
    tube(g,[[.22,-.27,.014,.014],[.3,-.275,.024,.02],[.39,-.23,.024,.02]],wool,5);
  });
}
function pig(){
  const coat=0xd3a18d,dark=0x8f6a5c;
  return still(g=>{
    tube(g,[[.5,-.64,.08,.1],[.5,-.55,.19,.2],[.47,-.25,.23,.235],[.46,.08,.225,.235],[.5,.32,.18,.2],[.51,.46,.14,.155]],under(coat,0xc18f7d,-.6),9);
    tube(g,[[.52,.36,.155,.17],[.52,.5,.13,.14],[.47,.62,.085,.09],[.43,.73,.058,.058]],coat);
    tube(g,[[.43,.725,.066,.066],[.425,.755,.066,.064]],pink,7);
    for(const s of sides){
      ball(g,dark,[s*.024,.428,.757],[.012,.015,.005]);
      // Ears fold forward over the eyes.
      skin(g,s,coat,[[s*.05,.65,.46],[s*.13,.62,.47],[s*.17,.52,.585],[s*.09,.56,.6]],pink);
    }
    eyes(g,.1,.55,.6,.0135);
    stand(g,{front:.3,hind:-.42,x:.13,top:.36,r:.07,shin:.04,coat,sole:dark,h:.055});
    const curl=[[0,.58,-.66],[.03,.62,-.7],[0,.66,-.71],[-.03,.62,-.72],[0,.58,-.74]];
    for(let i=1;i<curl.length;i++)rod(g,coat,curl[i-1],curl[i],.013,.012,4);
  });
}
function piglet(){
  const coat=0xdcaf9b,dark=0x8f6a5c;
  return still(g=>{
    tube(g,[[.215,-.23,.035,.045],[.215,-.19,.08,.085],[.2,-.05,.092,.095],[.205,.08,.085,.09],[.22,.14,.06,.07]],({ring,up})=>up>.3&&ring===2?0x7a5a4c:coat);
    tube(g,[[.225,.1,.07,.08],[.235,.17,.066,.07],[.215,.23,.046,.048],[.2,.275,.034,.034]],coat);
    tube(g,[[.2,.272,.037,.037],[.198,.288,.037,.036]],pink,7);
    for(const s of sides){
      ball(g,dark,[s*.013,.199,.289],[.006,.008,.003]);
      skin(g,s,coat,[[s*.03,.29,.14],[s*.065,.275,.15],[s*.085,.25,.205],[s*.045,.265,.205]],pink);
    }
    eyes(g,.054,.247,.215,.009);
    stand(g,{front:.08,hind:-.15,x:.052,top:.155,r:.03,shin:.0185,coat,sole:dark,h:.026});
    const curl=[[0,.25,-.235],[.014,.27,-.255],[0,.288,-.258],[-.012,.27,-.265]];
    for(let i=1;i<curl.length;i++)rod(g,coat,curl[i-1],curl[i],.007,.006,4);
  });
}
function donkey(){
  const coat=0x938a7c,dark=0x443c36,pale=0xd9cfba;
  return still(g=>{
    // A dark cross follows the spine and drops over the shoulders.
    tube(g,[[.9,-.62,.06,.09],[.92,-.54,.17,.19],[.89,-.36,.195,.22],[.87,-.08,.21,.235],[.87,.16,.19,.235],[.89,.24,.18,.23],[.93,.4,.12,.18]],
      ({up,ring})=>up>.85||ring===4&&up>-.2?dark:up<-.6?pale:coat);
    tube(g,[[.92,.3,.11,.2],[1.08,.48,.075,.135],[1.22,.58,.065,.095]],coat);
    tube(g,[[1.25,.48,.055,.06],[1.27,.57,.082,.09],[1.18,.69,.066,.075],[1.05,.82,.052,.056],[.99,.88,.05,.05]],({ring,up})=>ring>1?pale:up<-.6?pale:coat);
    for(let i=0;i<6;i++){
      const u=i/5,y=1.09+u*.25,z=.3+u*.24;
      sheet(g,dark,[[0,y,z],[0,y+.02,z+.07],[0,y+.1,z+.035],[0,y+.085,z-.03]]);
    }
    eyes(g,.073,1.25,.64,.019,{ring:pale});
    for(const s of sides){
      skin(g,s,pale,[[s*.02,1.34,.535],[s*.075,1.325,.55],[s*.12,1.5,.54],[s*.095,1.63,.5],[s*.045,1.5,.52]],coat);
      skin(g,s,coat,[[s*.075,1.325,.55],[s*.05,1.33,.49],[s*.095,1.63,.5],[s*.12,1.5,.54]]);
      ball(g,ink,[s*.022,.995,.885],[.009,.012,.006]);
    }
    stand(g,{front:.3,hind:-.44,x:.115,top:.82,r:.062,shin:.034,coat,h:.075});
    tassel(g,coat,1.0,-.6,.55,dark);
  });
}
const DUCKS={
  cream:{coat:0xf0e8d2,wing:0xe2d6ba,head:0xf0e8d2,tail:0xf0e8d2},
  brown:{coat:0x9b7650,wing:0x775539,head:0x7b5b40,tail:0xc7ab82},
};
function waterfowl({coat,wing,head,tail},goose=false){
  const orange=0xd9913a;
  return still(g=>{
    const k=goose?1.2:1,up=goose?.1:0;
    tube(g,[[.26*k+up,-.31*k,.03,.02],[.215*k+up,-.22*k,.085*k,.07*k],[.17*k+up,-.05*k,.125*k,.11*k],[.17*k+up,.1*k,.115*k,.11*k],[.215*k+up,.2*k,.07*k,.08*k]],({up:u,ring})=>ring?u<-.6?tail:coat:tail,9);
    for(const s of sides)tube(g,[[.255*k+up,-.29*k,.008,.02,s*.05*k],[.22*k+up,-.14*k,.025,.07*k,s*.1*k],[.2*k+up,.02*k,.028,.075*k,s*.12*k],[.21*k+up,.12*k,.012,.04*k,s*.1*k]],({ring})=>ring===1?coat:wing,6);
    const top=goose?.72:.4,z=goose?.25:.25;
    tube(g,goose?[[.33,.17,.075,.09],[.45,.24,.046,.052],[.6,.235,.037,.039],[top,z-.015,.038,.04]]:[[.21,.15,.06,.075],[.31,.215,.042,.045],[top-.02,z-.02,.04,.042]],head);
    tube(g,[[top-.005,z-.05,.036,.037],[top+.02,z,.05,.048],[top+.01,z+.05,.032,.032]],head);
    // Flat and broad for a duck, deeper for a goose.
    tube(g,goose?[[top+.012,z+.04,.024,.03],[top,z+.09,.019,.02],[top-.012,z+.13,.011,.008]]:[[top+.006,z+.04,.023,.024],[top-.008,z+.09,.026,.012],[top-.01,z+.135,.022,.007]],orange,6);
    eyes(g,.04,top+.03,z+.022,.0095);
    for(const s of sides){
      const x=s*.05*k,h=.12*k+up;
      rod(g,orange,[x,h,-.01],[x,.02,.0],.014,.011);
      sheet(g,orange,[[x-.012,.02,-.025],[x+.012,.02,-.025],[x+.045,.006,.07],[x,.004,.085],[x-.045,.006,.07]]);
    }
  });
}
function rabbit(coat,pale){
  return still(g=>{
    // Sitting: a round rump over folded hind legs, and small forepaws.
    tube(g,[[.1,-.17,.045,.05],[.13,-.13,.09,.095],[.145,-.03,.098,.115],[.14,.07,.075,.09],[.17,.13,.05,.065]],({up})=>up<-.5?pale:coat);
    tube(g,[[.2,.09,.05,.055],[.235,.145,.06,.058],[.222,.2,.044,.045],[.208,.235,.024,.026]],({up,ring})=>ring>1||up<-.5?pale:coat);
    ball(g,0xb97f72,[0,.215,.24],[.009,.007,.006]);
    eyes(g,.053,.25,.165,.0115);
    for(const s of sides){
      skin(g,s,pink,[[s*.008,.28,.12],[s*.04,.275,.125],[s*.056,.37,.095],[s*.045,.45,.06],[s*.015,.37,.085]],coat);
      skin(g,s,coat,[[s*.04,.275,.125],[s*.03,.275,.09],[s*.045,.45,.06],[s*.056,.37,.095]]);
      tube(g,[[.085,-.13,.028,.05,s*.075],[.09,-.05,.042,.07,s*.08],[.065,.02,.022,.035,s*.078]],coat,6);
      foot(g,coat,s*.075,-.03,.024,.028,.07,.1,.8);
      tube(g,[[.13,.085,.026,.03,s*.036],[.02,.11,.016,.018,s*.034]],coat,6);
      foot(g,pale,s*.034,.115,.017,.022,.02,.04,.8);
    }
    ball(g,cream,[0,.135,-.185],[.038]);
  });
}
export const LIVESTOCK=[
  ['capybara','Capybara',createCapybara],
  ['cow-cream','Cream dairy cow',()=>cow(0xe9ddc2,0x6b4a38)],
  ['cow-brown','Brown dairy cow',()=>cow(0x95643f,0x7c5032)],
  ['calf','Calf',()=>cow(0xb4865a,0x9a6c45,true)],
  ['sheep','Sheep',sheep],
  ['lamb','Lamb',lamb],
  ['pig','Pig',pig],
  ['piglet','Piglet',piglet],
  ['donkey','Donkey',donkey],
  ['duck-cream','Cream duck',()=>waterfowl(DUCKS.cream)],
  ['duck-brown','Brown duck',()=>waterfowl(DUCKS.brown)],
  ['goose','Goose',()=>waterfowl(DUCKS.cream,true)],
  ['rabbit-cream','Cream rabbit',()=>rabbit(0xe6dabd,0xf5eedc)],
  ['rabbit-brown','Brown rabbit',()=>rabbit(0x94714f,0xdcc7a2)],
  ['kid','Goat kid',()=>kid()],
  ['chick','Chick',()=>chick()],
].map(([id,name,build])=>({id,name,build}));
