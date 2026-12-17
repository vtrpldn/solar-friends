import {newcomers} from '../residents/newcomers.js';
import { equipmentSummary } from './equipment.js';
export const CRAFT_SKILLS = {woodworking:'Woodworking',basketry:'Basketry',repair:'Equipment repair'};
const thresholds=[0,2400,14400,48000];
const starting={iara:{basketry:14400},bento:{woodworking:14400,repair:14400},luz:{basketry:2400},caua:{repair:14400,woodworking:2400},nina:{woodworking:2400,repair:2400}};
for(const [id,n] of Object.entries(newcomers))starting[id]={[n.craft]:2400};
export function craftSkills(resident) {
 if(!resident.craftSkills)resident.craftSkills=Object.fromEntries(Object.keys(CRAFT_SKILLS).map(id=>[id,starting[resident.id]?.[id]||0]));
 if(!resident.craftSkillVersion) {
  for(const id of Object.keys(CRAFT_SKILLS))resident.craftSkills[id]=Math.max(resident.craftSkills[id],starting[resident.id]?.[id]||0);
  resident.craftSkillVersion=1;
 }
 return resident.craftSkills;
}
export function skillLevel(resident,skill) {
 const xp=craftSkills(resident)[skill]||0;
 return thresholds.filter(n=>xp>=n).length-1;
}
export function validCraftSkills(resident) {
 return resident.craftSkills===undefined || resident.craftSkills && !Array.isArray(resident.craftSkills) && Object.keys(CRAFT_SKILLS).every(id=>Number.isFinite(resident.craftSkills[id])&&resident.craftSkills[id]>=0&&resident.craftSkills[id]<=100000);
}
export const CRAFT_RULES={
 'craft_garden-tools':{motions:['saw', 'tighten', 'hammer'],skill:'woodworking',level:1,kind:'supply-5',tool:'carpentry-tools',work:180,stages:['Shape wooden handles','Fit purchased tool heads','Secure and inspect']},
 'craft_harvest-basket':{motions:['split', 'weave', 'braid'],skill:'basketry',level:0,kind:'supply-5',tool:'carpentry-tools',work:240,stages:['Split and prepare bamboo','Weave body and base','Bind rim and handles']},
 'craft_produce-crates':{motions:['saw', 'hammer', 'hammer'],skill:'woodworking',level:0,kind:'supply-5',tool:'carpentry-tools',work:120,stages:['Cut planks to length','Assemble and fasten','Smooth and inspect']},
 'craft_wheelbarrow':{motions:['hammer', 'tighten', 'tighten'],skill:'woodworking',level:2,kind:'workshop',tool:'carpentry-tools',work:360,stages:['Build frame and tray','Fit purchased axle and wheel','Balance and load-test']},
};
export function craftingRule(id,recipe) {
 if(CRAFT_RULES[id])return CRAFT_RULES[id];
 if(recipe?.equipmentRepair) {
  const woven=recipe.equipmentRepair==='harvest-basket';
  return {skill:woven?'basketry':'repair',level:1,kind:'supply-5',tool:recipe.equipmentRepair==='carpentry-tools'?null:'carpentry-tools',work:120,stages:woven?['Inspect damaged weave','Replace and bind fibers','Check handles']:['Inspect wear','Replace worn parts from repair kit','Test and service']};
 }
 return null;
}
export function craftStage(recipe,work) {
 const stages=recipe.craft.stages;
 return stages[Math.min(stages.length-1,Math.floor(work/recipe.work*stages.length))];
}
export function craftingBlocker(s,recipe,resident=null) {
 const rule=recipe.craft;
 if(!rule)return '';
 const workers=resident?[resident]:s.people;
 if(!workers.some(r=>skillLevel(r,rule.skill)>=rule.level))return `Needs ${CRAFT_SKILLS[rule.skill]} level ${rule.level}.`;
 if(rule.tool) {
  const tool=equipmentSummary(s,rule.tool);
  const held=resident && s.equipment?.loans[resident.id]?.item===rule.tool;
  if(!tool.available&&!held)return tool.broken>=tool.owned&&tool.owned>0?'Required hand tools need repair.':'Waiting for shared carpentry tools.';
 }
 return '';
}
export function practiceCraft(resident,recipe,dt) {
 const skills=craftSkills(resident),level=skillLevel(resident,recipe.craft.skill);
 skills[recipe.craft.skill]=Math.min(100000,skills[recipe.craft.skill]+dt);
 return .75+level*.15;
}

// Small, hand-made alternatives to production at specialist buildings.
// These batches use village supplies only when explicitly ordered.
export const HAND_RECIPES={};
function hand(id,name,input,output,work,skill,level,tool,stages,motions,description){
  HAND_RECIPES['craft_'+id]={name,input,output,work,kind:'supply-5',requested:true,description,
    loss:'Trimming and fitting losses',craft:{kind:'supply-5',work,skill,level,tool,stages,motions}};
}
const saw='carpentry-tools';
hand('planks','Dress salvaged boards',{reclaimed:3},{planks:2,offcuts:1},165,'woodworking',0,saw,
  ['Pull old nails','Saw away damaged edges','Square the ends'],['tighten','saw','saw'],
  'Recover boards for crates and wheelbarrows. Keep the offcuts for tool handles.');
hand('handles','Carve tool handles',{offcuts:2},{handles:3,dust:1},95,'woodworking',0,saw,
  ['Select straight grain','Shape the grips','Check each fit'],['saw','saw','tighten'],
  'Turn short timber scraps into handles for brushes and garden tools.');
hand('strips','Split bamboo',{bamboo:1},{strips:3,dust:1},70,'basketry',0,null,
  ['Open the culm','Separate strips','Sort by width'],['split','braid','braid'],
  'Split one pole into flexible strips for woven panels and climbing supports.');
hand('rope','Twist fibre rope',{fibre:3},{rope:2},110,'basketry',0,null,
  ['Comb fibres','Twist strands','Splice the ends'],['braid','braid','braid'],
  'Bind trellises, tie roofing and lash together building frames.');
hand('bucket','Cooper a bucket',{planks:1,hardware:1},{bucket:1,offcuts:1},175,'woodworking',1,saw,
  ['Cut tapered staves','Drive the hoops','Fit a carrying bail'],['saw','hammer','tighten']);
hand('watering-can','Assemble a watering can',{plumbing:1,hardware:1},{'watering-can':1},140,'repair',1,saw,
  ['Shape the body','Fit a salvaged spout','Seal and test the joints'],['hammer','tighten','tighten']);
hand('cleaning-kit','Bind a brush set',{handles:2,fibre:1,rope:1},{'cleaning-kit':1},135,'basketry',0,null,
  ['Sort stiff fibres','Bind brush heads','Secure the grips'],['braid','weave','braid']);
hand('repair_supplies','Pack repair supplies',{hardware:1,offcuts:1},{repair_supplies:2},75,'repair',0,null,
  ['Sort fasteners','Pair wedges and pins','Bundle two repair packs'],['tighten','hammer','braid'],
  'Keep the village repairing its own tools, even if the last carpentry set breaks.');
hand('trellis','Lash a garden trellis',{strips:3,rope:1},{trellis:1},120,'basketry',0,null,
  ['Lay out bamboo','Tie the crossings','Tension the frame'],['weave','braid','braid'],
  'Support climbing crops with a lashed bamboo frame.');
hand('mats','Weave lining mats',{fibre:5},{mats:2},260,'basketry',1,null,
  ['Lay the warp','Interlace the fibres','Bind the edges'],['braid','weave','braid'],
  'Woven lining can replace a conventional finish in building plans.');
hand('lattice','Weave wall panels',{strips:6},{lattice:2},300,'basketry',1,null,
  ['Lay bamboo ribs','Weave the infill','Secure panel edges'],['braid','weave','braid'],
  'Use woven panels in pau a pique walls.');
export function nextCraftLevel(resident,skill){
  const level=skillLevel(resident,skill);
  return level===3 ? 'Mastered' : Math.ceil((thresholds[level+1]-craftSkills(resident)[skill])*.45/60)+' h to level '+(level+1);
}

// A broken saw can strand a partially assembled item at the only bench.
// Set it aside for a hand-packed repair kit and the tool repair itself.
export function stalledForTools(s,op,recipes){
  if(op.phase==='return'||recipes[op.recipe]?.craft?.tool!=='carpentry-tools')return false;
  const tools=equipmentSummary(s,'carpentry-tools');
  return tools.owned>0 && tools.broken>=tools.owned;
}
export const restoresTools=id=>id==='craft_repair_supplies'||id==='repair_carpentry-tools';
