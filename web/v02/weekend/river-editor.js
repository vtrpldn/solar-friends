import {riverCenter,riverWidth,BEND_MIN,BEND_MAX} from './river-layout.js';
import {isCoastal,shoreZ} from './coast-layout.js';
import {MAP_HALF} from './map-size.js';

export function riverEditor(canvas,meter){
  const ctx=canvas.getContext('2d');
  let grab=null,hover=null;
  const limit=(n,min,max)=>Math.min(max,Math.max(min,n));
  function sample(point,seed){
    const {x,z}=point,center=riverCenter(z,seed),width=riverWidth(z,seed);
    if(isCoastal(seed)&&z>=shoreZ(center,seed))return null;
    if(Math.abs(x-center)>width+7)return null;
    return {x,z,center,width};
  }
  function draw(seed,brush,radius){
    canvas.hidden=brush<2;
    meter.hidden=true;
    if(canvas.hidden)return;
    const scale=canvas.width/(2*MAP_HALF);
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
    ctx.clearRect(-MAP_HALF,-MAP_HALF,MAP_HALF*2,MAP_HALF*2);
    const focus=grab||(hover&&sample(hover,seed));
    const coastal=isCoastal(seed);
    const rows=[];
    for(let z=-MAP_HALF;z<=MAP_HALF;z++){
      const x=riverCenter(z,seed);
      if(coastal&&z>=shoreZ(x,seed))break;
      rows.push({x,z,w:riverWidth(z,seed)});
    }
    function path(points,color,size,dash=[]){
      ctx.beginPath();
      for(const [x,z] of points)ctx.lineTo(x,z);
      ctx.strokeStyle=color;ctx.lineWidth=size;ctx.setLineDash(dash);ctx.stroke();
    }
    function handle(x,z,r){
      ctx.beginPath();ctx.arc(x,z,r,0,2*Math.PI);
      ctx.fillStyle='#fff7d8';ctx.fill();
      ctx.strokeStyle='#114b51';ctx.lineWidth=1;ctx.stroke();
    }
    if(grab){
      // Show the proposed footprint over the existing banks during a drag.
      ctx.beginPath();
      for(const {x,z,w} of rows)ctx.lineTo(x-w,z);
      for(let i=rows.length-1;i>=0;i--){
        const {x,z,w}=rows[i];ctx.lineTo(x+w,z);
      }
      ctx.fillStyle='#177f92ed';ctx.fill();
    }
    path(rows.map(({x,z})=>[x,z]),'#ecffdfbb',.9,[3,3]);
    ctx.setLineDash([]);
    for(const {x,z,w} of rows){
      if(z%32||focus&&Math.abs(focus.z-z)<14)continue;
      if(brush===3||brush===4){handle(x-w,z,2.1);handle(x+w,z,2.1);}
      else handle(x,z,2.5);
    }
    if(!focus)return;
    const {z}=focus,x=riverCenter(z,seed),w=riverWidth(z,seed);
    const section=rows.filter(row=>Math.abs(row.z-z)<=radius);
    for(const side of [-1,1]){
      path(section.map(row=>[row.x+side*row.w,row.z]),'#ffe590',1.6);
    }
    if(brush===2){
      path([[BEND_MIN,z],[BEND_MAX,z]],'#164940',2.6);
      path([[BEND_MIN,z],[BEND_MAX,z]],'#fff3b2',1.2);
      handle(x,z,4);
    }else{
      path([[x-w,z],[x+w,z]],'#fff3b2',1.5);
      handle(x-w,z,3);handle(x+w,z,3);
    }
    meter.textContent=(2*w).toFixed(1)+' m across';
    meter.hidden=false;
  }
  return {
    draw,
    hover(point){hover=point;},
    begin(point,seed){grab=sample(point,seed);return !!grab;},
    end(){grab=null;},
    stroke(point,brush,radius){
      const {x,z,center}=grab;
      if(brush===2){
        const target=limit(Math.round(center+point.x-x),BEND_MIN,BEND_MAX);
        return point.x===x?null:[target,z,2,radius];
      }
      if(brush===5)return [0,z,5,radius];
      const amount=limit(Math.abs(point.x-x)||4,1,12);
      return [amount,z,brush,radius];
    }
  };
}
