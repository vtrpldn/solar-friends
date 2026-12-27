import {cycles} from '../library/local-industry.js';

// Bricks, blocks and clay need open floor only for their first days. Then
// residents set them on edge in loose stacks beside the site, where they
// finish while the next batch takes the floor. Each stage has its own limit:
// the floor holds one load, the stacks hold `batches`.
export const STACKS={
  sun_adobe:{floorDays:4,batches:100},
  roof_adobe:{floorDays:4,batches:40},
  air_clay:{floorDays:3,batches:24},
  compress:{floorDays:1,batches:600},
  walls:{floorDays:1,batches:600},
  tiles:{floorDays:1,batches:96},
};
export const onStack=op=>op.stacked===true;
// Whether this job keeps its workplace busy.
export const holdsSite=op=>!op.done&&!op.water&&!onStack(op);
const restDays=recipe=>cycles[recipe].days-STACKS[recipe].floorDays;

export function moveToStack(s,op,day){
  const stack=STACKS[op.recipe];
  if(!stack||op.stacked||op.phase!=='growing'||op.growthRemaining>restDays(op.recipe)*day)return;
  let used=0;
  for(const o of s.operations)if(!o.done&&o.stacked&&o.site===op.site)used+=o.load||1;
  if(used+(op.load||1)<=stack.batches)op.stacked=true;
}
// Days for `batches` at `sites` equal sites, each filling its floor in turn.
export function chainDays(recipe,days,batches,sites,load){
  const stack=STACKS[recipe],rounds=Math.ceil(batches/load/Math.max(1,sites));
  if(!stack)return rounds*days;
  const rest=restDays(recipe),filled=Math.ceil(rounds*load/stack.batches);
  return Math.max(rounds*stack.floorDays+rest,filled*rest+stack.floorDays);
}
export const validStacks=s=>(s.operations||[]).every(o=>o.stacked===undefined||
  o.stacked===true&&Object.hasOwn(STACKS,o.recipe)&&o.planted===true&&['growing','process','return'].includes(o.phase));
