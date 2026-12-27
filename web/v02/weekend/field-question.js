// A short comparison task for each type of habitat, with explanatory feedback.
const exercises={
 crown:['Which change helps canopy travellers cross a clearing?', 'Keep linked crowns', 'Keep one tall tree', 'A chain of crowns lets an animal move without making a long crossing on the ground.'],
 wood:['Two plots have the same number of trees. What else matters?', 'Gaps between groves', 'The price of timber', 'A gap can isolate food and shelter. Look at the size of the largest connected patch.'],
 plain:['How could a village protect grassland specialists?', 'Retain native grassland', 'Plant a dense forest everywhere', 'Open habitats have their own food plants, burrows and nesting sites. More trees are not always better.'],
 bank:['What helps keep soil out of the river during rain?', 'A vegetated bank', 'Bare ground to the waterline', 'Roots hold soil and stems slow runoff, giving suspended sediment a chance to settle.'],
 river:['Where would you place a new animal pen?', 'Away from the bank', 'Beside a shallow pool', 'Manure can wash into streams. Decomposers use oxygen as they break down organic matter, leaving less for fish.'],
 sea:['Why can a healthy beach have fewer birds in May?', 'Seasonal migration', 'It must have lost all its food', 'A migrant can leave a healthy feeding ground for a distant breeding ground. Compare seasons before drawing conclusions.'],
 flower:['Which planting helps pollinators over a longer period?', 'Overlapping flowering seasons', 'One brief flowering period', 'A sequence of blooms provides pollen and nectar for more of the year. Insects also need nesting or larval habitat.'],
 air:['Does one flyover prove a bird nests here?', 'No, look for repeat use', 'Yes, a flight confirms breeding', 'Flying past, feeding and nesting are different observations. A sighting alone does not establish a breeding population.'],
 nest:['What can you learn by observing a nest from a distance?', 'When adults return with food', 'The size of the entire population', 'One nest reveals behaviour in one family. Population estimates need repeated observations across many sites.'],
 crop:['Why do leafcutters carry pieces of plants?', 'To grow food in the nest', 'To build a roof of dry leaves', 'The ants tend a fungus garden. Cutting leaves supplies fresh plant material to the fungus.']
};
// `saved` is the earlier answer (true, false or undefined); answered(right) records a new one.
export function fieldQuestion(host,f,saved,answered){
 const [question,right,other,answer]=exercises[f.habitat];
 const heading=document.createElement('summary');heading.textContent='Field question · '+question;
 const result=document.createElement('p');result.setAttribute('role','status');result.hidden=true;
 host.append(heading);
 let chosen;
 for(const candidate of (f.id.length%2?[right,other]:[other,right])){
  const button=document.createElement('button');
  button.textContent=candidate;
  const choose=()=>{
   result.hidden=false;
   result.textContent=(candidate===right?'Correct. ':'Consider this. ')+answer;
   for(const b of host.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
  };
  button.onclick=()=>{choose();answered(candidate===right);};
  host.append(button);
  if(saved===(candidate===right))chosen=choose;
 }
 host.append(result);
 chosen?.();
}
