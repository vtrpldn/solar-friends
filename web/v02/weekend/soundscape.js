// The sound of the place around the camera: steady beds of weather, water and fire, and single
// sounds from village-sounds.js, all through one volume. It never uses the simulation's RNG.
import {isCoastal,shoreZ} from './coast-layout.js';
import {calendar} from './weather.js';
import {stormNow} from './storms.js';
import {RATE,BED_NAMES,VOICES,bedWave,voiceWave,TAKE_COUNT} from './sound-voices.js';

// Order of the levels returned by soundLevels.
export const BEDS=['wind','rain','shore','simmer','downpour','roof','fire'];
const ROOFS=['tiles','roofing','tarp','covering'];
export function soundLevels(s,point,zoom,paused,defs,metres,projects={}){
  const near=(d,reach=36)=>Math.max(0,1-d/reach);
  const hour=calendar(s.time).hour,close=Math.min(1,zoom);
  const wind=(hour<6||hour>=19?.025:.05)+(stormNow(s)?.severity||0)*.22;
  const fall=s.weather?.rainMmPerHour||(s.rain?2:0); // lighting previews show rain without a rate
  // A drizzle is already audible; ten times the rain is about twice as loud.
  const rain=fall>.05?Math.min(.22,.07+.05*Math.log2(1+fall)):0;
  const downpour=Math.max(0,Math.min(.2,(fall-4)*.015));
  const shore=isCoastal(s.landSeed)?near(Math.abs(shoreZ(point.x,s.landSeed)-point.z))*.14:0;
  let simmer=0,roof=0,fire=0;
  if(!paused)for(const r of s.people){
    if(!r.operation||r.walk?.length||r.needTask)continue;
    const op=s.operations.find(o=>o.id===r.operation&&!o.done&&o.phase==='process');
    if(!op||op.status!=='Working'||defs[op.recipe]?.kind!=='kitchen')continue;
    const distance=Math.hypot(point.x-(r.x-32)*metres,point.z-(r.z-32)*metres);
    simmer=Math.max(simmer,near(distance,26)*close*.1);
  }
  for(const p of s.projects||[]){
    const def=projects[p.key],hearth=def?.asset==='fire-circle';
    if(!def||p.work<def.work||(hearth?paused:!rain||!ROOFS.some(id=>def.materials?.[id])))continue;
    const distance=Math.hypot(point.x-(p.x+(def.size[0]-1)/2-32)*metres,point.z-(p.z+(def.size[1]-1)/2-32)*metres);
    if(hearth)fire=Math.max(fire,near(distance,20)*close*.13);
    else roof=Math.max(roof,near(distance,18)*close*rain*.8);
  }
  return [wind,rain,shore,simmer,downpour,roof,fire];
}

const buffers=new WeakMap(); // waves are drawn once per audio device, the first time they are needed
function bufferOf(ctx,key,draw){
  let made=buffers.get(ctx);
  if(!made)buffers.set(ctx,made=new Map());
  if(!made.has(key)){
    const wave=draw(),buffer=ctx.createBuffer(1,wave.length,RATE);
    buffer.getChannelData(0).set(wave);
    made.set(key,buffer);
  }
  return made.get(key);
}
// Draw the rest between frames, one wave at a time, so the first rain or howl never costs a frame.
function drawAhead(ctx,stopped){
  const jobs=[...BED_NAMES.map(id=>[id,()=>bedWave(id)])];
  for(let take=0;take<TAKE_COUNT;take++)for(const id of VOICES)jobs.push([id+take,()=>voiceWave(id,take)]);
  const later=globalThis.requestIdleCallback||(run=>setTimeout(run,80));
  const next=()=>{
    if(stopped()||!jobs.length)return;
    bufferOf(ctx,...jobs.shift());
    later(next);
  };
  later(next);
}
function windAndSurf(ctx){
  const length=ctx.sampleRate*4,buffer=ctx.createBuffer(1,length,ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(.75+.25*Math.sin(2*Math.PI*i/length));
  return buffer;
}

const MOST_AT_ONCE=10;
export function ambientBus(ctx,output,volume=1){
  const bus=ctx.createGain(),duck=ctx.createGain();
  bus.gain.value=volume;duck.gain.value=1;
  duck.connect(bus);bus.connect(output);
  const beds=new Map(),playing=new Set();let air,closed=false;
  if(globalThis.window)drawAhead(ctx,()=>closed);
  function bed(name){
    const source=ctx.createBufferSource(),gain=ctx.createGain(),nodes=[source,gain];
    source.loop=true;gain.gain.value=0;
    if(name==='wind'||name==='shore'){
      const filter=ctx.createBiquadFilter();nodes.push(filter);
      filter.type=name==='wind'?'lowpass':'bandpass';filter.frequency.value=name==='wind'?270:620;
      source.buffer=air??=windAndSurf(ctx);
      source.connect(filter);filter.connect(gain);
    }else{
      source.buffer=bufferOf(ctx,name,()=>bedWave(name));
      source.connect(gain);
    }
    gain.connect(duck);source.start(0);
    return {gain,stop(){source.stop();nodes.forEach(n=>n.disconnect());}};
  }
  return {
    // Beds start when first heard, so a dry village never draws its rain.
    set(levels){
      BEDS.forEach((name,i)=>{
        const level=levels[i]||0;
        if(!level&&!beds.has(name))return;
        if(!beds.has(name))beds.set(name,bed(name));
        beds.get(name).gain.gain.setTargetAtTime(level,ctx.currentTime,.3);
      });
    },
    play({id,level,pan=0,far=0},take=Math.floor(Math.random()*TAKE_COUNT)){
      if(playing.size>=MOST_AT_ONCE)return false;
      const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
      const side=ctx.createStereoPanner?.(),nodes=[source,filter,gain];
      // Prefer a take that is already drawn over drawing one in the middle of a frame.
      const drawn=buffers.get(ctx);
      if(!drawn?.has(id+take)&&drawn?.has(id+0))take=0;
      source.buffer=bufferOf(ctx,id+take,()=>voiceWave(id,take));
      source.playbackRate.value=.97+Math.random()*.06;
      // Air dulls what is far away.
      filter.type='lowpass';filter.frequency.value=1400+11000*(1-Math.min(1,far))**2;
      gain.gain.value=level;
      source.connect(filter);filter.connect(gain);
      if(side){side.pan.value=pan;gain.connect(side);side.connect(duck);nodes.push(side);}else gain.connect(duck);
      playing.add(source);
      source.onended=()=>{playing.delete(source);nodes.forEach(n=>n.disconnect());};
      source.start(ctx.currentTime);
      return true;
    },
    volume(v){bus.gain.setTargetAtTime(v,ctx.currentTime,.04);},
    // Step back for a moment so a whistle or a tune nearby stays clear.
    yield(seconds){
      duck.gain.cancelScheduledValues?.(ctx.currentTime);
      duck.gain.setTargetAtTime(.55,ctx.currentTime,.05);
      duck.gain.setTargetAtTime(1,ctx.currentTime+seconds,.35);
    },
    close(){
      closed=true;
      for(const {stop} of beds.values())stop();
      for(const source of playing)source.stop();
      beds.clear();duck.disconnect();bus.disconnect();
    },
  };
}
