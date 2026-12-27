import {MAP_HALF} from './map-size.js';
import {elevationVertex} from './elevation.js';
import {BIOMES} from './world-settings.js';
import {layoutOf} from './road-layout.js';
import {trackForLand} from './road-planner.js';
import {riverCenter,riverWidth} from './river-layout.js';
import {shoreZ,BEACH} from './coast-layout.js';

let worker,timer,request=0;
const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
const side=MAP_HALF;
function terrain(ctx,seed,settings){
  const palette=BIOMES[settings.biome].colors;
  const base=rgb(palette[0]),high=rgb(palette[1]),valley=rgb(palette[2]);
  const tile=document.createElement('canvas');
  tile.width=tile.height=side;
  const t=tile.getContext('2d'),pixels=t.createImageData(side,side);
  const heights=new Float32Array(side*side),pads=[];
  let peak=0;
  for(let row=0;row<side;row++)for(let col=0;col<side;col++){
    const h=elevationVertex(col*2-side,row*2-side,seed,pads);
    heights[row*side+col]=h;
    peak=Math.max(peak,h);
  }
  for(let i=0;i<heights.length;i++){
    const h=heights[i],west=i%side?heights[i-1]:h,north=heights[i-side]??h;
    const light=Math.max(.55,Math.min(1.4,1.08+(h-west+h-north)*.37));
    const contour=Math.floor(h/2)!==Math.floor(west/2)||Math.floor(h/2)!==Math.floor(north/2);
    const blend=h<2?valley:high,weight=h<2?(2-h)*.23:h/13;
    for(let k=0;k<3;k++)pixels.data[i*4+k]=(base[k]*(1-weight)+blend[k]*weight)*light*(contour?.88:1);
    pixels.data[i*4+3]=255;
  }
  t.putImageData(pixels,0,0);
  ctx.drawImage(tile,-side,-side,2*side,2*side);
  return peak;
}

export function drawMap(canvas,seed,settings,village,center){
  const ctx=canvas.getContext('2d'),size=canvas.width,scale=size/(2*side);
  const point=(x,z)=>[(x-32)*2,(z-32)*2];
  function begin(){ctx.save();ctx.translate(size/2,size/2);ctx.scale(scale,scale);}
  begin();
  const peak=terrain(ctx,seed,settings);
  const coast=(offset,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-side,side);
    for(let x=-side;x<=side;x++)ctx.lineTo(x,shoreZ(x,seed)+offset);
    ctx.lineTo(side,side);ctx.fill();
  };
  const ocean=settings.coast==='ocean';
  if(ocean)coast(-BEACH,'#ead298');
  for(const [extra,fill] of [[1.8,'#80b99a'],[0,'#45a7ab'],[-.85,'#297b92']]){
    ctx.fillStyle=fill;ctx.beginPath();
    for(const direction of [1,-1])for(let j=-side;j<=side;j++){
      const z=j*direction;
      ctx.lineTo(riverCenter(z,seed)-direction*Math.max(.2,riverWidth(z,seed)+extra),z);
    }
    ctx.fill();
  }
  if(ocean)for(const [distance,color] of [[0,'#e0f5da'],[1.4,'#79cec1'],[6,'#46abae'],[16,'#297e97']])coast(distance,color);
  // Ready-made villages keep the original entrance.
  const track=village?null:trackForLand({landSeed:seed,elevationSeed:seed,worldSettings:settings});
  const road=layoutOf(track?.route,track?.park);
  ctx.strokeStyle='#efd49c';ctx.lineWidth=2.4;ctx.beginPath();
  for(const p of road.points)ctx.lineTo(p.x,p.z);
  ctx.stroke();
  if(track)center={x:32+road.centre.x/2,z:32+road.centre.z/2};
  const pin=()=>{
    ctx.fillStyle='#fff6da';ctx.strokeStyle='#344931';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(...point(center.x,center.z),3.5,0,2*Math.PI);ctx.fill();ctx.stroke();
  };
  pin();ctx.restore();
  clearTimeout(timer);
  const version=++request;
  if(village)return;
  const stats=document.getElementById('land-stats');
  stats.removeAttribute('title');
  stats.textContent='256 × 256 m  ·  Peak '+peak.toFixed(1)+' m';
  timer=setTimeout(()=>{
    worker??=new Worker(new URL('./map-groves.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.version!==request)return;
      begin();
      for(const [x,z] of data.trees){
        const [u,v]=point(x,z);
        for(const [offset,fill] of [[.7,'#263d29aa'],[0,BIOMES[settings.biome].colors[2]],[-.55,'#ffffff40']]){
          ctx.fillStyle=fill;ctx.beginPath();ctx.arc(u+offset,v+offset,offset<0?.74:1.55,0,Math.PI*2);ctx.fill();
        }
      }
      pin();ctx.restore();
      const counts=new Map();
      for(const [,,name] of data.trees)counts.set(name,(counts.get(name)||0)+1);
      stats.textContent+='  ·  '+data.trees.length+' trees  ·  '+counts.size+' species';
      stats.title=[...counts].sort((a,b)=>b[1]-a[1]).map(([name,n])=>name+' × '+n).join('\n');
    };
    worker.postMessage({seed,settings,version});
  },160);
}
