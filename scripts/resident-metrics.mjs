// Observe simulation ticks without putting telemetry into the game or its saves.
export function observeResidents(s){
  const stats=s.people.map(r=>({id:r.id,x:r.x,z:r.z,distance:0,emptyDistance:0,emptyTicks:0,
    working:0,idle:0,social:0,exhausted:0,unmet:0,wellbeing:0,interruptions:0,resumed:0,abandoned:0}));
  const started=new Map(),paused=new Map();
  let completed=0,duration=0,parallelHauls=0;
  function sample(){
    if(s.people.filter(p=>p.stockRun).length>1)parallelHauls++;
    for(const op of s.operations||[]){
      if(!op.done && !started.has(op.id))started.set(op.id,s.time);
      if(op.done && started.has(op.id)){
        completed++;duration+=s.time-started.get(op.id);
        started.delete(op.id);
      }
    }
    for(const [i,r] of s.people.entries()){
      const a=stats[i],d=Math.hypot(r.x-a.x,r.z-a.z);
      a.x=r.x;a.z=r.z;
      if(d>0 && d<=2 && !r.canoe && r.action!=='town' && r.outsideWork?.phase!=='away'){
        a.distance+=d;
        if(!r.cargo){a.emptyDistance+=d;a.emptyTicks++;}
      }
      if(['build','produce','service','install','carry','collect'].includes(r.action))a.working++;
      if(r.action==='idle')a.idle++;
      if(r.action==='chat'||r.needTask?.partner)a.social++;
      if(r.energy<25)a.exhausted++;
      if(Object.values(r.needs).some(n=>n<15))a.unmet++;
      a.wellbeing+=(r.needs.fun+r.needs.social)/2;
      const prev=paused.get(r.id);
      if(prev && (prev.kind==='operation'?r.operation:r.job)===prev.id){a.resumed++;paused.delete(r.id);}
      else if(prev && prev!==r.resumeWork){a.abandoned++;paused.delete(r.id);}
      if(r.resumeWork && r.resumeWork!==prev){a.interruptions++;paused.set(r.id,r.resumeWork);}
    }
  }
  function report(ticks){
    const pct=x=>+(100*x/ticks).toFixed(2);
    return {ticks,completed,meanOperationTicks:completed?Math.round(duration/completed):null,parallelHauls,
      residents:stats.map(({x,z,working,idle,social,exhausted,unmet,wellbeing,distance,emptyDistance,...a})=>({
        ...a,distance:Math.round(distance),emptyDistance:Math.round(emptyDistance),
        workingPct:pct(working),idlePct:pct(idle),socialPct:pct(social),exhaustedPct:pct(exhausted),unmetPct:pct(unmet),
        meanFunAndSocial:+(wellbeing/ticks).toFixed(2)}))};
  }
  return {sample,report};
}
