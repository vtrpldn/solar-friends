import {calendar} from './weather.js';

// A regular date grows out of visits on different days, never out of repeated ticks.
export function shareRitual(s,r,friend,kind,label,site,anchor){
  const {absoluteDay:day,hour}=calendar(s.time);
  const list=r.rituals??=[];
  const prior=list.find(v=>v.friend===friend.id && v.kind===kind && v.site===site);
  if(prior?.day===day)return;
  const record={friend:friend.id,kind,label,site,day,hour:Math.floor(hour),
    anchor:anchor && {x:anchor.x,z:anchor.z},count:(prior?.count||0)+1};
  if(prior)list.splice(list.indexOf(prior),1);
  list.unshift(record);
  list.sort((a,b)=>Math.min(3,b.count)-Math.min(3,a.count)||b.day-a.day);
  list.length=Math.min(10,list.length);
}
export function tradition(s,r,kind,friend,site){
  if(!r.rituals)return;
  const {absoluteDay:day,hour}=calendar(s.time);
  return r.rituals.find(v=>v.count>=2 && day>v.day && v.kind===kind &&
    (!friend||friend===v.friend) && (site==null||v.site===site) && Math.abs(hour-v.hour)<1.5);
}
export function familiarCompany(s,r,site){
  const habit=tradition(s,r,'venue',null,site);
  if(!habit)return 0;
  const p=s.people.find(p=>p.id===habit.friend);
  return p?.downtime?.site===site||p?.needTask?.site===site?5:1;
}
