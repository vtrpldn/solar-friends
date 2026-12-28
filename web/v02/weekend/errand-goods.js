// Fetching goods from the shelves for an errand, and bringing back what is left. job.list holds
// what is still to be fetched, job.goods what the resident has in hand.
const HANDLING=5; // Seconds at a shelf, about two minutes of the day.

/** true while fetching, 'done' with something in hand, false when the shelves had nothing. */
export function gatherGoods(s,r,job,dt,api,reason){
 const {id,n}=job.list[0],{point,preferred}=api.shelfFor(r,{[id]:1});
 const next=()=>{job.list.shift();job.time=0;return job.list.length?true:job.goods?.length?'done':false;};
 r.action='collect';
 if(!api.go(s,r,point))return r.action==='blocked'?next():true;
 if((job.time=(job.time||0)+dt)<HANDLING)return true;
 r.work+=HANDLING;
 const got=Math.floor(Math.min(n,api.count(id)));
 if(got>0)(job.goods??=[]).push({id,n:got,lots:api.take(id,got,preferred,reason)});
 return next();
}
/** Put everything in hand back on a shelf. False once the hands are empty. */
export function carryHome(s,r,job,dt,api){
 const g=job.goods?.[0];
 if(!g)return false;
 const place=api.dest(r,{[g.id]:g.n});
 r.action='carry';
 if(!api.go(s,r,place.point)&&r.action!=='blocked')return true;
 api.put(r.action==='blocked'?null:place.site,g.id,g.n,g.lots,'brought back');
 job.goods.shift();
 return job.goods.length>0;
}
