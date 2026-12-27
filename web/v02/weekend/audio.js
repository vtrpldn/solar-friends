// Original, synthesized instrumental: "Sunday in the village" (92 BPM).
// A 16-bar samba arrangement, kept separate from simulation time and speed.
import {ambientBus,soundLevels} from './soundscape.js';
import {createVillageEar} from './village-sounds.js';
const KEY='solar-friends-audio';
export const CHORDS=[ [48,55,59,62,64], [48,55,59,62,64], [45,52,55,59,60], [45,52,55,59,60], [50,57,60,64,65], [43,53,57,59,62], [48,55,59,62,64], [48,55,59,62,64], [53,57,60,64,67], [53,57,60,64,67], [52,55,59,62,66], [45,55,59,61,64], [50,57,60,64,65], [43,53,57,59,62], [48,55,59,62,64], [43,53,57,59,62] ];
// Village sounds start at this volume until the player moves their slider. A saved 0 stays silent.
export const VILLAGE_VOLUME=.4;
const hz=n=>440*2**((n-69)/12);
function tone(ctx,bus,n,t,length,gain,type='sine'){
 const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=hz(n);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+length);
 o.connect(g);g.connect(bus);o.start(t);o.stop(t+length+.03);o.onended=()=>{o.disconnect();g.disconnect();};
}
export const clickTone=(ctx,bus,note=81)=>tone(ctx,bus,note,ctx.currentTime,.085,.065,'sine');
export function whistleTones(ctx,bus,index){
 const notes=index%2?[76,79,81,79]:[81,79,76,74];
 notes.forEach((n,i)=>tone(ctx,bus,n,ctx.currentTime+i*.18,i===3?.32:.15,.033));
}
export function installAudio(){
 let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{};}catch{}
 const volume=(v,f)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):f;
 // The soundtrack is opt-in each launch, including for returning players.
 const settings={music:0,ambience:volume(saved.ambience,VILLAGE_VOLUME),effects:volume(saved.effects,.45)};
 let master,bus,last=-Infinity,scene=[],sample;
 const listen=createVillageEar();
 function mix(){
  if(!settings.ambience||!ctx||ctx.state!=='running'||document.hidden)return;
  try{
    bus??=ambientBus(ctx,master,settings.ambience);
    bus.set(scene);
  }catch{
    fail();
  }
 }
 // Audio output is optional. A device failure must never interrupt a frame.
 function fail(){settings.ambience=0;dispose();}
 function dispose(){try{bus?.close();}catch{}bus=null;}
 let ctx,music,effects,timer,next=0,step=0,noise,bandUntil=0;
 function brush(t,gain,length,frequency){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();source.buffer=noise;
  filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.6;
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+length);
  source.connect(filter);filter.connect(g);g.connect(music);source.start(t);source.stop(t+length);source.onended=()=>{source.disconnect();filter.disconnect();g.disconnect();};
 }
 function schedule(){
  if(ctx.state!=='running'||ctx.currentTime<bandUntil)return;
  // A stalled render thread must not release a backlog of notes at once.
  if(next<ctx.currentTime-.12)next=ctx.currentTime+.02;
  while(next<ctx.currentTime+.12){
   const bar=Math.floor(step/16)%CHORDS.length,s=step%16,c=CHORDS[bar],t=next;
   // Surdo on the second beat; alternating bass and offbeat nylon-like chords.
   if(s===0||s===8){tone(ctx,music,c[0]-12,t,.32,.11);tone(ctx,music,31,t,.13,s===8?.055:.035);}
   if([0,3,6,10,13].includes(s))c.slice(1).forEach((n,i)=>tone(ctx,music,n,t+i*.009,.32,.021,'triangle'));
   if(s%2===0)brush(t,s%4===0?.021:.013,.045,5200);
   if(s===4||s===12)brush(t,.028,.07,1200);
   if(bar%4>=2&&[2,7,14].includes(s))tone(ctx,music,c[2+(s%3)]+12,t,.5,.019);
   next+=60/92/4;step++;
  }
 }
 function stopMusic(){
  if(timer!=null)clearInterval(timer);
  timer=null;
 }
 async function unlock(){
  if(document.hidden||(!settings.effects&&!settings.music&&!settings.ambience))return;
  if(!ctx){
   const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   ctx=new Audio();music=ctx.createGain();effects=ctx.createGain();
   master=ctx.createDynamicsCompressor();master.connect(ctx.destination);music.connect(master);effects.connect(master);
   music.gain.value=settings.music;effects.gain.value=settings.effects;
  }
  if(ctx.state!=='running')await ctx.resume();
  if(!bus)mix();
  if(document.hidden||!settings.music||timer!=null||ctx.state!=='running')return;
  if(!noise){
   noise=ctx.createBuffer(1,ctx.sampleRate*.15,ctx.sampleRate);
   const data=noise.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  next=ctx.currentTime+.04;timer=setInterval(schedule,40);schedule();
 }
 function click(event){
  if(settings.ambience&&!bus)void unlock().catch(()=>{});
  if(!settings.effects)return;
  const target=event.target.closest('button,summary,select');if(!target||target.disabled)return;
  void unlock().then(()=>{if(ctx?.state==='running')clickTone(ctx,effects,target.matches('summary')?76:81);}).catch(()=>{});
 }
 document.addEventListener('click',click);
 // Browsers allow sound only after the player acts. Someone who plays from the keyboard acts too.
 document.addEventListener('keydown',()=>{if(settings.ambience&&!bus)void unlock().catch(()=>{});});
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return;
  if(document.hidden){stopMusic();void ctx.suspend();}
  else if(settings.music||settings.ambience)void unlock().catch(()=>{});
 });
 for(const name of ['music','effects','ambience']){
  const input=document.querySelector(`#audio-${name}`);if(!input)continue;
  input.value=String(Math.round(settings[name]*100));
  input.addEventListener('input',()=>{
   settings[name]=Number(input.value)/100;
   if(name==='ambience'){
    if(!settings.ambience)dispose();
    else {
      if(sample)scene=soundLevels(...sample);
      bus?.volume(settings.ambience);
      void unlock().then(mix).catch(()=>{});
    }
   }else if(ctx)(name==='music'?music:effects).gain.setTargetAtTime(settings[name],ctx.currentTime,.04);
   if(name==='music'){
    if(settings.music)void unlock().catch(()=>{});
    else stopMusic();
   }else{
    try{localStorage.setItem(KEY,JSON.stringify({effects:settings.effects,ambience:settings.ambience}));}catch{}
   }
  });
 }
 // Brief nearby work whistles use the effects level and never start music.
 const whistle=index=>{
  if(!settings.effects || !ctx || ctx.state!=='running' || document.hidden)return;
  bus?.yield(.9);
  whistleTones(ctx,effects,index);
 };
 // A short, original accordion phrase at the dancers’ 100 bpm. Use the
 // music bus, and never start audio or replay missed beats on a camera cut.
 const phrase=[69,72,74,76,74,72,69,67,65,69,72,74,72,67,69,65];
 let band,previousBeat=-1;
 whistle.forro=(id,elapsed,level,count)=>{
  if(!settings.music || !ctx || ctx.state!=='running' || document.hidden)return;
  const beat=Math.floor(elapsed/.3);
  if(band===id && beat===previousBeat)return;
  band=id;previousBeat=beat;
  if(level<.16)return;
  bandUntil=ctx.currentTime+.42;
  bus?.yield(.4);
  const t=ctx.currentTime,n=phrase[beat%phrase.length];
  tone(ctx,music,n,t,.26,.045*level,'triangle');
  tone(ctx,music,n+.09,t,.235,.024*level,'triangle');
  if(beat%2===0)tone(ctx,music,beat%4?38:33,t,.17,.12*level);
  if(count>=3)tone(ctx,music,98,t,.09,.012*level);
 };
 // Single sounds, every drawn frame. See createVillageEar for the scene.
 whistle.village=(village,seconds)=>{
  if(!settings.ambience||!bus||ctx.state!=='running'||document.hidden)return;
  const heard=listen(village,seconds);
  try{for(const sound of heard)bus.play(sound);}catch{fail();}
 };
 whistle.environment=(now,s,point,zoom,paused,defs,metres,projects)=>{
  if(now-last<250&&sample?.[3]===paused)return;
  last=s?now:-Infinity;
  sample=s?[s,point,zoom,paused,defs,metres,projects]:null;
  if(!settings.ambience)return;
  scene=sample?soundLevels(...sample):[];
  mix();
 };
 window.addEventListener?.('pagehide',dispose);
 return whistle;
}
