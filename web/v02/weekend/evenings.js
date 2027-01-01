import {birthdayOf,isChild,parentsOf} from './family.js';
import {calendar} from './weather.js';
import {foodPortions} from './food-storage.js';

export const occasions={
  birthday:['Birthday picnic','I saved you a piece.','You remembered!','celebrated a birthday.',6],
  feast:['First harvest supper','We grew this.','Pass me a little more?','celebrated the first harvest.',6],
  supper:['Eating outside','Bring your plate out here.','Save me that seat.','had dinner outside.',5],
  stories:['Campfire stories','Did I ever tell you how I got home?','You left us at the bus stop last time.','told stories by the fire.',5],
  meteors:['Watching a meteor shower','There! Over the trees!','I saw it too.','saw a shooting star.',5],
  concert:['Acoustic concert','Remember this one?','Start in G.','played an acoustic set.',6],
};
export {birthdayOf};
export function evening(s,r,sites,invite,find){
  const {hour,absoluteDay:day}=calendar(s.time);
  if(hour<17.5||hour>=21||s.eveningDay===day||s.rain||day===0)return;
  const guest=s.people.find(p=>birthdayOf(p)===day%365);
  // A child's party is given by a parent.
  const host=guest&&isChild(s,guest)?parentsOf(s,guest)[0]:guest;
  const dinner=hour>=18 && hour<20 && foodPortions(s)>s.people.length*2;
  if(dinner && host===r)return invite('birthday',15);
  if(dinner && s.firstCropDay!=null && !s.harvestFeast && day-s.firstCropDay<=2)
    return invite('feast',14);
  if(day%7<4 && day%13!==0)return;
  if(day%13===0 && hour>=19 && s.weather?.cloudCover<.4)return invite('meteors',12);
  if(day%7===4 && find('fire-circle'))invite('stories',10,find('fire-circle'));
  if(day%7===5 && dinner && r.needs.hunger<85)invite('supper',10);
  if(day%7===6){
    const stage=sites.find(p=>['coreto','music-gazebo'].includes(p.key) && Math.hypot(p.x-r.x,p.z-r.z)<9);
    if(stage)invite('concert',10,stage);
  }
}
export function eveningVenue(s,key){
  const {hour,absoluteDay:day}=calendar(s.time);
  if(hour<18||hour>=21||day%7<4 || s.community?.events?.some(e=>e.phase==='running'))return 0;
  if(key==='cineclube' && !s.rain && day%7===4)return 7;
  if(key==='casa-jogos' && (s.rain||day%7===5))return 6;
  return 0;
}
