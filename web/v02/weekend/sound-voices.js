// Every village sound is drawn here in code, sample by sample: nothing is downloaded or licensed.
// Plain arithmetic, no audio device, so the checks can measure the same waves the player hears.
export const RATE=32000;
const TAU=Math.PI*2, LOUD=.1;

function randomFrom(seed){
  let a=seed>>>0;
  return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
}

// A struck object rings at a few fixed pitches, each fading at its own pace: [hertz, seconds, strength].
function strike(out,at,modes,gain=1){
  const from=Math.round(at*RATE);
  for(const [hertz,fade,strength] of modes){
    const n=Math.min(out.length-from,Math.ceil(fade*6*RATE));
    for(let i=0;i<n;i++){
      const t=i/RATE;
      out[from+i]+=gain*strength*Math.sin(TAU*hertz*t)*Math.exp(-t/fade)*Math.min(1,i/16);
    }
  }
}
// Filtered noise with a shape. `to` slides the filter, `shape` takes 0..1 through the burst.
function noise(out,at,seconds,random,{hertz,to=hertz,width=1,gain=1,shape=u=>(1-u)**2,low=false}){
  const from=Math.round(at*RATE),n=Math.min(out.length-from,Math.round(seconds*RATE));
  let slow=0,band=0;
  for(let i=0;i<n;i++){
    const u=i/n,f=2*Math.sin(Math.PI*Math.min(6000,hertz+(to-hertz)*u)/RATE);
    slow+=f*band;
    band+=f*(random()*2-1-slow-width*band);
    out[from+i]+=gain*shape(u,i/RATE)*(low?slow:band*width)*Math.min(1,i/24);
  }
}
const between=(points,t)=>{
  let i=1;while(i<points.length-1&&points[i][0]<t)i++;
  const [a,x,p]=points[i-1],[b,y,q]=points[i],u=Math.max(0,Math.min(1,(t-a)/(b-a))),k=u*u*(3-2*u);
  return [x+(y-x)*k,p+(q-p)*k];
};
// A throat: a gliding pitch with overtones, coloured by formants. Points are [seconds, hertz, strength].
function sing(out,at,points,{overtones=1,formants=null,vibrato=0,speed=6,flutter=0,rough=0,random}={}){
  const from=Math.round(at*RATE),n=Math.min(out.length-from,Math.round(points.at(-1)[0]*RATE));
  let phase=0,grit=0;
  const weigh=hertz=>{
    if(!formants)return 1;
    let sum=.04;
    for(const [centre,spread,strength] of formants)sum+=strength*Math.exp(-(((hertz-centre)/spread)**2));
    return sum;
  };
  let weights=[];
  for(let i=0;i<n;i++){
    const t=i/RATE,[pitch,strength]=between(points,t),wobble=Math.sin(TAU*speed*t);
    const hertz=pitch*(1+vibrato*wobble);
    if(i%64===0){
      weights=[];
      for(let k=1;k<=overtones&&k*hertz<9000;k++)weights.push(weigh(k*hertz)/k**(formants?.45:1.6));
      if(rough)grit=random();
    }
    phase+=hertz/RATE;
    let v=0;for(let k=0;k<weights.length;k++)v+=weights[k]*Math.sin(TAU*phase*(k+1));
    out[from+i]+=v*strength*(1-flutter*(.5+.5*wobble))*(1-rough*grit);
  }
}
const hum=u=>Math.sin(Math.PI*u);

// [seconds, draw(out, random)]. `random` differs between takes, so repeated blows are never identical.
const TAKES={
  hammer:[.5,(o,r)=>{const p=.94+.12*r();
    noise(o,0,.02,r,{hertz:3000,width:1.2,gain:1.1});
    strike(o,0,[[165*p,.035,.7],[430*p,.045,.8],[930*p,.032,.55],[1510*p,.022,.35],[3700*p,.012,.18]]);}],
  stone:[.4,(o,r)=>{const p=.93+.14*r();
    noise(o,0,.018,r,{hertz:2300,width:1,gain:1});
    strike(o,0,[[1180*p,.022,.4],[2140*p,.034,.5],[3390*p,.026,.35],[5080*p,.014,.16]]);
    noise(o,.05,.16,r,{hertz:2600,gain:.16,shape:u=>hum(u)*(.4+.6*r())});}],
  earth:[.45,(o,r)=>{
    noise(o,0,.09,r,{hertz:340,to:170,width:.9,gain:3.4,low:true});
    noise(o,0,.05,r,{hertz:1050,width:1.4,gain:.8});
    noise(o,.12+.03*r(),.13,r,{hertz:900,to:1500,width:1.3,gain:.22,shape:hum});}],
  tile:[.4,(o,r)=>{const p=.94+.12*r(),second=.06+.035*r();
    for(const [at,g] of [[0,1],[second,.55]]){
      strike(o,at,[[1270*p,.02,.7],[2630*p,.026,.5],[4150*p,.015,.25]],g);
      noise(o,at,.012,r,{hertz:3200,gain:.6*g});
    }}],
  shovel:[.75,(o,r)=>{
    noise(o,0,.24,r,{hertz:1700,to:3000,width:.8,gain:1,shape:u=>hum(u**.7)*(.35+.65*r())});
    noise(o,.40+.05*r(),.16,r,{hertz:420,to:200,width:1,gain:2.6,low:true});
    noise(o,.42,.2,r,{hertz:1500,width:1.4,gain:.3});}],
  saw:[.5,(o,r)=>{const teeth=74+14*r();
    noise(o,0,.4,r,{hertz:1500,to:2500,width:.55,gain:1,shape:(u,t)=>hum(u**.8)*(.45+.55*Math.abs(Math.sin(Math.PI*teeth*t)))});
    noise(o,0,.4,r,{hertz:520,width:.5,gain:.4,shape:hum});}],
  axe:[.6,(o,r)=>{const p=.93+.14*r();
    noise(o,0,.03,r,{hertz:1900,width:1.2,gain:1.4});
    strike(o,0,[[118*p,.06,.9],[262*p,.06,.9],[540*p,.045,.6],[1130*p,.025,.3]]);}],
  split:[.8,(o,r)=>{const p=.93+.14*r();
    noise(o,0,.05,r,{hertz:2500,to:1300,width:1.2,gain:1.7});
    strike(o,0,[[140*p,.05,.8],[390*p,.045,.8],[860*p,.03,.5]]);
    for(const at of [.21+.05*r(),.36+.08*r()])strike(o,at,[[510*p*(.9+.3*r()),.04,.32],[1210*p,.022,.2]]);}],
  ratchet:[.4,(o,r)=>{const p=.95+.1*r();
    for(let i=0;i<6;i++){const at=i*.041+.004*r();
      strike(o,at,[[2350*p,.006,.5],[3300*p,.008,.5],[5200*p,.005,.25]],.75+.25*r());
      noise(o,at,.006,r,{hertz:3800,gain:.7});}}],
  crate:[.6,(o,r)=>{const p=.93+.14*r();
    noise(o,0,.07,r,{hertz:300,to:160,width:1,gain:2.4,low:true});
    strike(o,0,[[122*p,.05,.9],[285*p,.045,.6],[610*p,.03,.3]]);
    for(const at of [.05,.1])strike(o,at+.02*r(),[[740*p,.02,.16],[1390*p,.014,.12]]);}],
  stir:[.7,(o,r)=>{const p=.95+.1*r();
    noise(o,0,.34,r,{hertz:1500,to:2100,width:.7,gain:.16,shape:hum});
    strike(o,.05+.05*r(),[[790*p,.09,.4],[1960*p,.08,.3],[3120*p,.045,.12]]);
    if(r()>.4)strike(o,.31+.08*r(),[[830*p,.07,.24],[2040*p,.06,.18]]);}],
  plate:[.55,(o,r)=>{const p=.93+.14*r();
    strike(o,0,[[2320*p,.05,.5],[4080*p,.04,.3],[6200*p,.02,.12],[930*p,.018,.22]]);
    noise(o,.03,.09,r,{hertz:3900,width:.6,gain:.09,shape:hum});
    if(r()>.35)strike(o,.13+.09*r(),[[2480*p,.04,.3],[4310*p,.03,.18]]);}],
  cup:[.4,(o,r)=>{const p=.94+.12*r();
    strike(o,0,[[1720*p,.03,.35],[3850*p,.022,.2],[410*p,.022,.55]]);
    noise(o,0,.02,r,{hertz:700,width:1.2,gain:.5});}],
  hen:[1.5,(o,r)=>{let at=0;const n=2+Math.floor(r()*3),p=.92+.16*r();
    for(let i=0;i<n;i++){
      const last=i===n-1&&r()>.5,len=last?.2:.075;
      sing(o,at,[[0,430*p,0],[len*.2,560*p,1],[len*.6,470*p,.8],[len,340*p,0]],{overtones:12,formants:[[1050,380,1],[2300,500,.4]],rough:.25,random:r});
      at+=len+.13+.14*r();
    }}],
  cackle:[2.6,(o,r)=>{const p=.95+.1*r();let at=0;
    for(let round=0;round<2;round++){
      for(let i=0;i<4-round;i++){
        sing(o,at,[[0,440*p,0],[.018,570*p,.8],[.05,480*p,.7],[.08,360*p,0]],{overtones:12,formants:[[1100,380,1],[2300,500,.4]],rough:.2,random:r});
        at+=.15+.03*r();
      }
      sing(o,at,[[0,450*p,0],[.06,760*p,1],[.2,880*p,1],[.38,590*p,0]],{overtones:10,formants:[[1300,480,1],[2700,600,.55]],rough:.3,random:r});
      at+=.55;
    }}],
  chicks:[1.1,(o,r)=>{let at=0;const n=3+Math.floor(r()*3);
    for(let i=0;i<n;i++){const p=.93+.14*r();
      sing(o,at,[[0,3700*p,0],[.02,3900*p,1],[.07,2900*p,0]],{overtones:2});at+=.12+.1*r();}}],
  goat:[1.2,(o,r)=>{const p=.9+.2*r(),len=.75+.25*r();
    sing(o,0,[[0,235*p,0],[.08,290*p,1],[len*.6,275*p,.9],[len,215*p,0]],
      {overtones:24,formants:[[720,230,1],[1650,320,.75],[2700,420,.3]],vibrato:.035,speed:9+2*r(),flutter:.55,rough:.15,random:r});}],
  kid:[.8,(o,r)=>{const p=.92+.16*r();
    sing(o,0,[[0,470*p,0],[.05,590*p,1],[.3,550*p,.9],[.5,420*p,0]],
      {overtones:14,formants:[[1000,300,1],[2150,420,.7]],vibrato:.03,speed:11,flutter:.5});}],
  songbird:[3.2,(o,r)=>{ // Clear, fluted phrases in the manner of a sabiá.
    let at=0;const home=1900+250*r();
    for(let i=0;i<7;i++){
      const a=home*[1,1.19,1.33,.89,1.5][Math.floor(r()*5)],b=home*[1,1.12,1.26,.94][Math.floor(r()*4)],len=.13+.2*r();
      sing(o,at,[[0,a,0],[.03,a,1],[len*.6,b,.85],[len,b*.97,0]],{overtones:2,vibrato:.008,speed:22});
      at+=len+.05+.11*r();
    }}],
  parrot:[1.5,(o,r)=>{let at=0;const n=2+Math.floor(r()*2),p=.9+.2*r();
    for(let i=0;i<n;i++){
      sing(o,at,[[0,680*p,0],[.03,930*p,1],[.15,860*p,.9],[.24,610*p,0]],
        {overtones:10,formants:[[1900,700,1],[3300,700,.6]],vibrato:.05,speed:62,flutter:.35,rough:.4,random:r});
      at+=.32+.12*r();
    }}],
  toucan:[3.2,(o,r)=>{const p=.94+.12*r();
    for(let i=0;i<6;i++)sing(o,i*.46+.03*r(),[[0,760*p,0],[.04,1080*p,1],[.14,980*p,.9],[.23,720*p,0]],
      {overtones:7,formants:[[1100,420,1],[2200,420,.45]],flutter:.25,speed:38});}],
  seriema:[3.6,(o,r)=>{const p=.95+.1*r();let at=0;
    for(let i=0;i<10;i++){const drop=1-.022*i,len=.2-.009*i;
      sing(o,at,[[0,900*p*drop,0],[.04,1380*p*drop,1],[len*.6,1240*p*drop,.9],[len,860*p*drop,0]],
        {overtones:6,formants:[[1450,480,1],[2850,600,.5]]});
      at+=len+.17-.009*i;}}],
  gull:[2.2,(o,r)=>{const p=.93+.14*r();
    for(let i=0;i<3;i++)sing(o,i*.6+.05*r(),[[0,880*p,0],[.06,1330*p,1],[.2,1180*p,.9],[.45,800*p,0]],
      {overtones:7,formants:[[1500,600,1],[2900,700,.5]],rough:.15,random:r});}],
  howler:[4,(o,r)=>{const p=.92+.16*r();
    sing(o,0,[[0,88*p,0],[.6,118*p,.8],[1.6,136*p,1],[2.8,124*p,.9],[3.8,84*p,0]],
      {overtones:18,formants:[[380,160,1],[820,220,.7],[1500,300,.2]],vibrato:.03,speed:5,flutter:.3,rough:.5,random:r});
    noise(o,.2,3.4,r,{hertz:480,width:.6,gain:.45,shape:u=>hum(u)*(.6+.4*r())});}],
  owl:[1.3,(o,r)=>{const p=.95+.1*r();
    sing(o,0,[[0,590*p,0],[.05,640*p,1],[.14,630*p,0]],{overtones:2});
    sing(o,.24,[[0,620*p,0],[.08,690*p,1],[.38,650*p,.8],[.52,600*p,0]],{overtones:2});}],
  frog:[1.6,(o,r)=>{const p=.9+.2*r();
    for(let i=0;i<3;i++)sing(o,i*.44+.05*r(),[[0,1150*p,0],[.03,1250*p,1],[.17,1300*p,.9],[.24,1200*p,0]],
      {overtones:5,formants:[[1300,300,.7],[2600,420,1]],flutter:1,speed:46});}],
  thunder:[5.5,(o,r)=>{
    noise(o,.05,.5,r,{hertz:900,to:240,width:.9,gain:.7});
    let at=0;
    for(let i=0;i<5;i++){noise(o,at,Math.min(5.4-at,1.5+1.4*r()),r,{hertz:230+90*r(),to:75,width:.8,gain:1.6*(1-i*.15),low:true,shape:u=>Math.min(1,u*9)*(1-u)**1.6});at+=.25+.65*r();}}],
};

// Seamless beds. Grains that run past the end wrap round to the start.
function grains(seconds,perSecond,random,draw){
  const n=seconds*RATE,long=new Float32Array(n+RATE);
  for(let i=0;i<seconds*perSecond;i++)draw(long,random()*seconds);
  for(let i=0;i<RATE;i++)long[i]+=long[n+i];
  return long.slice(0,n);
}
function steady(seconds,random,options){
  const n=seconds*RATE,fade=RATE/2,long=new Float32Array(n+fade);
  noise(long,0,seconds+.5,random,{...options,shape:()=>1});
  for(let i=0;i<fade;i++){const u=i/fade;long[i]=long[i]*Math.sqrt(u)+long[n+i]*Math.sqrt(1-u);}
  return long.slice(0,n);
}
const add=(a,b,k)=>{for(let i=0;i<a.length;i++)a[i]+=b[i]*k;return a;};
const BEDS={
  rain:r=>add(grains(6,430,r,(o,at)=>noise(o,at,.004+.012*r(),r,{hertz:2200+3400*r(),width:.6,gain:.25+.9*r()**4})),
    steady(6,r,{hertz:4300,width:1.3}),.16),
  downpour:r=>add(steady(6,r,{hertz:900,width:1.5}),steady(6,r,{hertz:3200,width:1.5}),.45),
  roof:r=>add(grains(6,95,r,(o,at)=>{const p=.7+.7*r(),g=.2+.8*r()**3;
    strike(o,at,[[620*p,.012,.6],[1340*p,.008,.4]],g);noise(o,at,.008,r,{hertz:2100,gain:.5*g});}),
    steady(6,r,{hertz:1200,width:1.4}),.05),
  fire:r=>add(grains(6,13,r,(o,at)=>noise(o,at,.003+.012*r(),r,{hertz:1500+3000*r(),width:.8,gain:.3+1.6*r()**5})),
    steady(6,r,{hertz:330,width:1.2,low:true}),.12),
  simmer:r=>add(grains(5,24,r,(o,at)=>{const f=330+420*r(),len=.025+.03*r();
    sing(o,at,[[0,f,0],[len*.4,f*1.3,.3+.7*r()],[len,f*1.8,0]]);}),steady(5,r,{hertz:2600,width:1.2}),.07),
};

// The loudest twentieth of a second, without the bass that small speakers cannot play.
export function loudness(wave){
  const step=Math.round(RATE*.05),keep=Math.exp(-TAU*300/RATE);
  let held=0,last=0,sum=0,best=0;
  for(let i=0;i<wave.length;i++){
    held=keep*(held+wave[i]-last);last=wave[i];sum+=held*held;
    if((i+1)%step===0||i===wave.length-1){best=Math.max(best,sum/step);sum=0;}
  }
  return Math.sqrt(best);
}
// All waves leave here equally loud, so the catalogue's levels alone decide the mix.
function settle(wave){
  let peak=0;for(const v of wave)peak=Math.max(peak,Math.abs(v));
  const scale=Math.min(LOUD/loudness(wave),.95/peak);
  for(let i=0;i<wave.length;i++)wave[i]*=scale;
  return wave;
}
const seedOf=(id,take)=>[...id].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,take*7919+17);
export const VOICES=Object.keys(TAKES), BED_NAMES=Object.keys(BEDS), TAKE_COUNT=3;
export function voiceWave(id,take=0){
  const [seconds,draw]=TAKES[id],wave=new Float32Array(Math.round(seconds*RATE));
  draw(wave,randomFrom(seedOf(id,take)));
  for(let i=0,n=RATE*.02;i<n;i++)wave[wave.length-1-i]*=i/n;
  return settle(wave);
}
export const bedWave=id=>settle(BEDS[id](randomFrom(seedOf(id,0))));
