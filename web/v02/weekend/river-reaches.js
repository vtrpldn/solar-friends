// Sixteen metre reaches. These are simulation assumptions, not drinking-water standards.
// A dirty intake spends more of its pump cycle or carrying trip treating each litre.
export const reach=z=>Math.floor(z/8);
export function treatmentFactor(s,z){
 const local=s.nature?.reaches?.[reach(z)]?.clean??s.nature?.clean??1;
 return local>=.8?1:Math.max(.1,local/.8);
}
export function surveyReaches(s,trees,loads){
 const reaches=s.nature.reaches??={};
 for(let i=-4;i<12;i++){
  const current=reaches[i]??={clean:s.nature.clean??1,quality:s.nature.quality??1};
  const cover=trees.filter(p=>reach(p.z)===i).length;
  current.buffer=Math.min(1,cover/8);
  const load=loads.filter(p=>reach(p.z)===i).reduce((sum,p)=>sum+p.kg,0);
  current.load=load;
  current.clean=Math.max(0,Math.min(1,current.clean+(1-current.clean)*.048-load*(s.rain?.004:.00032)*(1-.67*current.buffer)));
  current.quality+=(current.clean-current.quality)/(24*(current.clean<current.quality?7:120));
 }
}
export function validReaches(s){
 return (!s.nature?.reaches||Object.entries(s.nature.reaches).every(([id,r])=>Number.isInteger(+id)&&+id>=-4&&+id<12&&r&&[r.clean,r.quality,r.buffer].every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&Number.isFinite(r.load)&&r.load>=0))&&
 (!s.disposal||Object.values(s.disposal).every(p=>p&&[p.x,p.z,p.since,p.litres].every(Number.isFinite)&&p.litres>=0&&p.litres<=p.capacity&&Number.isFinite(p.capacity)&&p.capacity>0));
}
