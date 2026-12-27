// Original procedural environmental effects. No samples, timers or simulation RNG.
import {isCoastal,shoreZ} from './coast-layout.js';
import {calendar} from './weather.js';

export function soundLevels(s,point,zoom,paused,defs,metres){
  const near=d=>Math.max(0,1-d/36);
  const hour=calendar(s.time).hour;
  const wind=hour<6||hour>=19?.025:.05;
  const rain=Math.min(.105,(s.weather?.rainMmPerHour||0)*.014);
  const shore=isCoastal(s.landSeed)?near(Math.abs(shoreZ(point.x,s.landSeed)-point.z))*.14:0;
  let work=0;
  if(!paused)for(const r of s.people){
    if(!r.operation||r.walk?.length||r.needTask)continue;
    const op=s.operations.find(o=>o.id===r.operation&&!o.done&&o.phase==='process');
    if(!op||op.status!=='Working'||defs[op.recipe]?.kind!=='kitchen')continue;
    const distance=Math.hypot(point.x-(r.x-32)*metres,point.z-(r.z-32)*metres);
    work=Math.max(work,near(distance)*Math.min(1,zoom)*.14);
  }
  return [wind,rain,shore,work];
}

export function ambientBus(ctx,output){
  const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.75+.25*Math.sin(2*Math.PI*i/data.length));
  const layers=[270,4700,620,2100].map((frequency,i)=>{
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=buffer;source.loop=true;
    filter.type=i?'bandpass':'lowpass';filter.frequency.value=frequency;
    gain.gain.value=0;
    source.connect(filter);filter.connect(gain);gain.connect(output);
    source.start(0,i*.83);
    return {source,filter,gain};
  });
  return {
    set(levels,volume){
      layers.forEach(({gain},i)=>gain.gain.setTargetAtTime((levels[i]||0)*volume,ctx.currentTime,.22));
    },
    close(){
      for(const {source,filter,gain} of layers){
        source.stop();source.disconnect();filter.disconnect();gain.disconnect();
      }
    }
  };
}
